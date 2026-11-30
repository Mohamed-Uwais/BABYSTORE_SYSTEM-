const db = require('../config/db');
const fin = require('./financialEngine');

async function salesReport({ from, to }) {
  // All orders in range for the table (excluding cancelled)
  const [orders] = await db.query(`
    SELECT o.id, o.order_number, o.created_at, o.channel, o.status,
           o.fulfillment_type, o.delivery_fee, o.grand_total,
           ${fin.NET_REVENUE_SUBQUERY} AS item_revenue,
           COALESCE((SELECT SUM(r.refund_amount)
             FROM order_returns r JOIN order_items oi2 ON oi2.id = r.order_item_id
             WHERE r.order_id = o.id), 0) AS returned_revenue,
           c.full_name AS customer_name, c.phone AS customer_phone,
           u.full_name AS cashier_name,
           (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS items_count,
           (SELECT GROUP_CONCAT(DISTINCT op.payment_method) FROM order_payments op WHERE op.order_id = o.id) AS payment_methods
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN users u ON u.id = o.cashier_id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY)
      AND o.status NOT IN ('cancelled')
    ORDER BY o.created_at DESC
  `, [from, to]);

  const [[summary]] = await db.query(`
    SELECT COUNT(*) AS total_orders,
           COALESCE(SUM(sub.item_revenue), 0) AS total_revenue,
           COALESCE(SUM(CASE WHEN sub.fulfillment_type = 'self_delivery' THEN sub.delivery_fee ELSE 0 END), 0) AS delivery_own,
           COALESCE(SUM(CASE WHEN sub.fulfillment_type = 'courier_delivery' THEN sub.delivery_fee ELSE 0 END), 0) AS delivery_courier
    FROM (
      SELECT o.id, o.fulfillment_type, o.delivery_fee,
             ${fin.NET_REVENUE_SUBQUERY} AS item_revenue
      FROM orders o
      WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY)
        AND o.status IN ${fin.SETTLED}
    ) sub
  `, [from, to]);

  // Avg computed from the same settled set
  summary.avg_order_value = summary.total_orders > 0 ? summary.total_revenue / summary.total_orders : 0;

  const [[refundSummary]] = await db.query(`
    SELECT COUNT(DISTINCT r.order_id) AS refund_count,
           COALESCE(SUM(r.refund_amount), 0) AS refund_total
    FROM order_returns r
    JOIN orders o ON o.id = r.order_id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY)
      AND o.status IN ${fin.SETTLED}
  `, [from, to]);

  return { orders, summary: { ...summary, ...refundSummary } };
}

async function creditReport() {
  const [customers] = await db.query(`
    SELECT c.id, c.full_name, c.phone, c.loyalty_tier, c.credit_balance,
           (SELECT MAX(cl.created_at) FROM customer_ledger cl WHERE cl.customer_id = c.id AND cl.entry_type = 'credit_issued') AS last_credit_date,
           (SELECT MAX(r.business_receipt_date) FROM credit_receipts r WHERE r.customer_id = c.id AND NOT EXISTS(SELECT 1 FROM credit_receipt_reversals rev WHERE rev.receipt_id=r.id)) AS last_repayment_date
    FROM customers c
    WHERE c.credit_balance != 0
    ORDER BY c.credit_balance DESC
  `);

  const owe_us = customers.filter(c => Number(c.credit_balance) > 0);
  const we_hold = customers.filter(c => Number(c.credit_balance) < 0);

  const [[{ total_owed }]] = await db.query(
    'SELECT COALESCE(SUM(credit_balance), 0) AS total_owed FROM customers WHERE credit_balance > 0'
  );
  const [[{ total_held }]] = await db.query(
    'SELECT COALESCE(SUM(ABS(credit_balance)), 0) AS total_held FROM customers WHERE credit_balance < 0'
  );

  return {
    customers,
    owe_us,
    we_hold,
    total_outstanding: Number(total_owed),
    total_store_credit: Number(total_held),
  };
}

async function purchaseReport({ from, to, supplier_id, status }) {
  let query = `
    SELECT po.id, po.po_number, po.status, po.transport_charge, po.created_at, po.received_at,
           s.name AS supplier_name,
           (SELECT COUNT(*) FROM purchase_order_items poi WHERE poi.purchase_order_id = po.id) AS item_count,
           (SELECT COALESCE(SUM(poi.quantity * COALESCE(poi.landed_unit_cost, poi.unit_cost_price, 0)), 0)
            FROM purchase_order_items poi WHERE poi.purchase_order_id = po.id) AS total_cost
    FROM purchase_orders po
    JOIN suppliers s ON s.id = po.supplier_id
    WHERE po.created_at >= ? AND po.created_at < DATE_ADD(?, INTERVAL 1 DAY)
  `;
  const params = [from, to];

  if (supplier_id) { query += ' AND po.supplier_id = ?'; params.push(supplier_id); }
  if (status) { query += ' AND po.status = ?'; params.push(status); }
  query += ' ORDER BY po.created_at DESC';

  const [orders] = await db.query(query, params);

  const [[summary]] = await db.query(`
    SELECT COUNT(*) AS total_pos,
           COALESCE(SUM(sub.total_cost), 0) AS total_spent,
           COALESCE(AVG(sub.total_cost), 0) AS avg_po_value
    FROM (
      SELECT po.id,
             (SELECT COALESCE(SUM(poi.quantity * COALESCE(poi.landed_unit_cost, poi.unit_cost_price, 0)), 0)
              FROM purchase_order_items poi WHERE poi.purchase_order_id = po.id) AS total_cost
      FROM purchase_orders po
      WHERE po.created_at >= ? AND po.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        ${supplier_id ? 'AND po.supplier_id = ' + Number(supplier_id) : ''}
        ${status ? "AND po.status = '" + status.replace(/'/g, '') + "'" : ''}
    ) sub
  `, [from, to]);

  return { orders, summary };
}

async function stockReport({ low_only, category_id, brand_id, sort_by }) {
  let query = `
    SELECT pv.id AS variant_id, pv.sku, pv.variant_label, ${require('../services/inventoryBoundary').stockSQL('pv')} current_stock, pv.retail_price, pv.cost_price,
           pv.weight_grams,
           COALESCE(pv.low_stock_threshold, p.low_stock_threshold) AS threshold,
           p.id AS product_id, p.name AS product_name, p.category_id, p.brand_id,
           c.name AS category_name, b.name AS brand_name,
           (SELECT MAX(sm.created_at) FROM stock_movements sm WHERE sm.variant_id = pv.id) AS last_movement
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE pv.is_active = TRUE AND p.is_active = TRUE
  `;
  const params = [];

  if (low_only === 'true') {
    query += ` AND ${require('../services/inventoryBoundary').stockSQL('pv')} <= COALESCE(pv.low_stock_threshold, p.low_stock_threshold)`;
  }
  if (category_id) { query += ' AND p.category_id = ?'; params.push(category_id); }
  if (brand_id) { query += ' AND p.brand_id = ?'; params.push(brand_id); }

  if (sort_by === 'stock_asc') query += ' ORDER BY current_stock ASC';
  else if (sort_by === 'name') query += ' ORDER BY p.name ASC, pv.variant_label ASC';
  else if (sort_by === 'last_movement') query += ' ORDER BY last_movement DESC';
  else query += ' ORDER BY current_stock ASC';

  const [variants] = await db.query(query, params);

  const [[valuation]] = await db.query(`
    SELECT COALESCE(SUM(${require('../services/inventoryBoundary').stockSQL('pv')} * pv.retail_price), 0) AS total_retail_value,
           (SELECT COUNT(*) FROM product_variants pending WHERE pending.is_active=1 AND NOT ${require('../services/inventoryBoundary').readySQL('pending')}) AS inventory_opening_pending,
           IF(NOT EXISTS(SELECT 1 FROM product_variants v JOIN products p2 ON p2.id=v.product_id WHERE v.is_active=1 AND p2.is_active=1 AND ${require('../services/inventoryBoundary').readySQL('v')} AND v.current_stock<>(SELECT COALESCE(SUM(b.quantity_remaining),0) FROM stock_batches b WHERE b.variant_id=v.id AND ${require('../services/inventoryBoundary').batchSQL('b')})) AND NOT EXISTS(SELECT 1 FROM stock_batches b JOIN product_variants v ON v.id=b.variant_id JOIN products p2 ON p2.id=v.product_id WHERE v.is_active=1 AND p2.is_active=1 AND ${require('../services/inventoryBoundary').batchSQL('b')} AND b.quantity_remaining>0 AND b.unit_cost IS NULL),(SELECT COALESCE(SUM(b.quantity_remaining*b.unit_cost),0) FROM stock_batches b JOIN product_variants v ON v.id=b.variant_id JOIN products p2 ON p2.id=v.product_id WHERE v.is_active=1 AND p2.is_active=1 AND ${require('../services/inventoryBoundary').batchSQL('b')}),NULL) AS total_cost_value
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.is_active = TRUE AND p.is_active = TRUE
  `);

  return { variants:await require('../services/inventoryBoundary').decorate(db,variants), valuation, valuation_basis:'Remaining evidenced FIFO pool cost; excludes separately held quarantine. Missing costs or undocumented stock make cost valuation unresolved. Retail value uses current catalogue prices.' };
}

async function customerReport() {
  const [[totals]] = await db.query(`
    SELECT COUNT(*) AS total_customers,
           SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS new_this_month,
           SUM(CASE WHEN customer_type = 'loyalty' THEN 1 ELSE 0 END) AS loyalty_count,
           SUM(CASE WHEN customer_type = 'walk_in' THEN 1 ELSE 0 END) AS walkin_count
    FROM customers
  `);

  const [tiers] = await db.query(`
    SELECT loyalty_tier, COUNT(*) AS count FROM customers
    WHERE customer_type = 'loyalty'
    GROUP BY loyalty_tier
  `);

  const [topBySpend] = await db.query(`
    SELECT c.id, c.full_name, c.phone, c.loyalty_tier,
           COALESCE(SUM(${fin.NET_REVENUE_SUBQUERY}), 0) AS total_spend,
           COUNT(DISTINCT o.id) AS order_count
    FROM customers c
    JOIN orders o ON o.customer_id = c.id AND o.status IN ${fin.SETTLED}
    GROUP BY c.id
    ORDER BY total_spend DESC LIMIT 10
  `);

  const [topByFrequency] = await db.query(`
    SELECT c.id, c.full_name, c.phone, c.loyalty_tier,
           COUNT(DISTINCT o.id) AS order_count,
           COALESCE(SUM(${fin.NET_REVENUE_SUBQUERY}), 0) AS total_spend
    FROM customers c
    JOIN orders o ON o.customer_id = c.id AND o.status IN ${fin.SETTLED}
    GROUP BY c.id
    ORDER BY order_count DESC LIMIT 10
  `);

  const [churnRisk] = await db.query(`
    SELECT c.id, c.full_name, c.phone, c.loyalty_tier, c.customer_type,
           MAX(o.created_at) AS last_order_date,
           DATEDIFF(NOW(), MAX(o.created_at)) AS days_since_last_order
    FROM customers c
    JOIN orders o ON o.customer_id = c.id AND o.status IN ${fin.SETTLED}
    GROUP BY c.id
    HAVING days_since_last_order > 30
    ORDER BY days_since_last_order DESC
  `);

  return { totals, tiers, topBySpend, topByFrequency, churnRisk };
}

async function profitReport({ from, to }) {
  const [orders] = await db.query(`
    SELECT o.id, o.order_number, o.created_at, o.grand_total, o.status,
           o.fulfillment_type, o.delivery_fee,
           c.full_name AS customer_name,
           ${fin.ITEM_REVENUE} AS revenue,
           ${fin.ITEM_COGS} AS gross_cogs
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN product_variants pv ON pv.id = oi.variant_id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY)
      AND o.status IN ${fin.SETTLED}
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `, [from, to]);

  const [transitOrders] = await db.query(`
    SELECT o.id, o.order_number, o.created_at, o.grand_total, o.status,
           o.fulfillment_type, o.delivery_fee,
           c.full_name AS customer_name,
           ${fin.ITEM_REVENUE} AS revenue,
           ${fin.ITEM_COGS} AS gross_cogs
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN product_variants pv ON pv.id = oi.variant_id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY)
      AND o.status IN ${fin.IN_TRANSIT}
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `, [from, to]);

  for (const o of orders) {
    o.revenue = Number(o.revenue);
    o.cogs = o.gross_cogs==null?null:Number(o.gross_cogs);
    o.profit = o.cogs==null?null:o.revenue - o.cogs;
  }

  const [byProduct] = await db.query(`
    SELECT p.name AS product_name, pv.variant_label, pv.id AS variant_id,
           SUM(oi.quantity) AS units_sold,
           IF(COUNT(*)=COUNT(oi.refund_paid_amount),SUM(oi.refund_paid_amount-COALESCE((SELECT SUM(r.refund_amount) FROM order_returns r WHERE r.order_item_id=oi.id),0)),NULL) AS revenue,
           IF(COUNT(*)=COUNT(oi.fifo_cost_total),SUM(oi.fifo_cost_total-COALESCE((SELECT SUM(r.fifo_cost_total) FROM order_returns r WHERE r.order_item_id=oi.id AND r.restock=1),0)),NULL) AS cogs
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN product_variants pv ON pv.id = oi.variant_id
    JOIN products p ON p.id = pv.product_id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY)
      AND o.status IN ${fin.SETTLED}
    GROUP BY pv.id
    ORDER BY revenue DESC
  `, [from, to]);

  const byProductFinal = byProduct.map(r => ({
    product_name: r.product_name,
    variant_label: r.variant_label,
    units_sold: Number(r.units_sold),
    revenue: r.revenue==null?null:Number(r.revenue),
    cogs: r.cogs==null?null:Number(r.cogs),
    profit: r.revenue==null||r.cogs==null?null:Number(r.revenue) - Number(r.cogs),
  })).filter(v => v.units_sold > 0).sort((a, b) => b.profit - a.profit);

  const total_revenue = orders.reduce((s, o) => s + o.revenue, 0);
  const total_cogs = orders.reduce((s, o) => s + o.cogs, 0);
  const grossProfit = total_revenue - total_cogs;
  const margin = total_revenue > 0 ? (grossProfit / total_revenue * 100) : 0;
  const delivery_own = orders.filter(o => o.fulfillment_type === 'self_delivery').reduce((s, o) => s + Number(o.delivery_fee || 0), 0);
  const delivery_courier = orders.filter(o => o.fulfillment_type === 'courier_delivery').reduce((s, o) => s + Number(o.delivery_fee || 0), 0);

  // In-transit totals
  const transit_revenue = transitOrders.reduce((s, o) => s + Number(o.revenue), 0);
  const transit_cogs = transitOrders.reduce((s, o) => s + Number(o.gross_cogs), 0);
  const transit_count = transitOrders.length;

  // Daily trend from settled orders
  const trendMap = {};
  for (const o of orders) {
    const d = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date(o.created_at));
    if (!trendMap[d]) trendMap[d] = { date: d, revenue: 0, cogs: 0 };
    trendMap[d].revenue += o.revenue;
    trendMap[d].cogs += o.cogs;
  }
  const dailyTrend = Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date));

  return {
    orders: orders.map(o => ({ id: o.id, order_number: o.order_number, created_at: o.created_at, grand_total: o.grand_total, status: o.status, customer_name: o.customer_name, revenue: o.revenue, cogs: o.cogs, profit: o.profit })),
    summary: { total_revenue, total_cogs, gross_profit: grossProfit, margin: Math.round(margin * 100) / 100, delivery_own, delivery_courier, transit_revenue, transit_cogs, transit_count },
    dailyTrend,
    byProduct: byProductFinal,
  };
}

async function dataHealthCheck() {
  const results = {};

  // 1. Credit balance vs ledger
  const [creditMismatches] = await db.query(`
    SELECT c.id, c.full_name, c.phone, c.credit_balance AS stored_balance,
           COALESCE(SUM(cl.credit_delta), 0) AS ledger_balance,
           c.credit_balance - COALESCE(SUM(cl.credit_delta), 0) AS drift
    FROM customers c LEFT JOIN customer_ledger cl ON cl.customer_id = c.id
    GROUP BY c.id
    HAVING ABS(c.credit_balance - COALESCE(SUM(cl.credit_delta), 0)) > 0.01
    ORDER BY ABS(drift) DESC
  `);
  results.credit_balance = {
    name: 'Credit Balance vs Ledger',
    fixable: false,
    rows: creditMismatches.map(r => ({ ...r, stored_balance: Number(r.stored_balance), ledger_balance: Number(r.ledger_balance), drift: Number(r.drift) })),
  };

  // 2. Loyalty points vs ledger
  const [pointsMismatches] = await db.query(`
    SELECT c.id, c.full_name, c.phone, c.loyalty_points_balance AS stored_points,
           COALESCE(SUM(cl.points_delta), 0) AS ledger_points,
           c.loyalty_points_balance - COALESCE(SUM(cl.points_delta), 0) AS drift
    FROM customers c LEFT JOIN customer_ledger cl ON cl.customer_id = c.id
    GROUP BY c.id
    HAVING ABS(c.loyalty_points_balance - COALESCE(SUM(cl.points_delta), 0)) > 0.5
    ORDER BY ABS(drift) DESC
  `);
  results.points_balance = {
    name: 'Loyalty Points vs Ledger',
    fixable: false,
    rows: pointsMismatches.map(r => ({ ...r, stored_points: Number(r.stored_points), ledger_points: Number(r.ledger_points), drift: Number(r.drift) })),
  };

  // 3. Stock vs stock_movements
  const [stockMismatches] = await db.query(`
    SELECT pv.id, p.name AS product_name, pv.variant_label, pv.sku,
           pv.current_stock AS stored_stock,
           COALESCE(SUM(sm.change_qty), 0) AS movement_stock,
           pv.current_stock - COALESCE(SUM(sm.change_qty), 0) AS drift
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    LEFT JOIN stock_movements sm ON sm.variant_id = pv.id
    GROUP BY pv.id
    HAVING ABS(pv.current_stock - COALESCE(SUM(sm.change_qty), 0)) > 0
    ORDER BY ABS(drift) DESC
    LIMIT 50
  `);
  results.stock_balance = {
    name: 'Stock vs Movements',
    fixable: false,
    rows: stockMismatches.map(r => ({ ...r, stored_stock: Number(r.stored_stock), movement_stock: Number(r.movement_stock), drift: Number(r.drift) })),
  };

  // 4. Payment total vs grand_total
  const [paymentMismatches] = await db.query(`
    SELECT o.id, o.order_number, o.grand_total, o.status,
           COALESCE(SUM(op.amount), 0) AS paid_total,
           o.grand_total - COALESCE(SUM(op.amount), 0) AS diff
    FROM orders o
    LEFT JOIN order_payments op ON op.order_id = o.id
    WHERE o.status NOT IN ('cancelled', 'pending')
    GROUP BY o.id
    HAVING ABS(o.grand_total - COALESCE(SUM(op.amount), 0)) > 0.01
    ORDER BY ABS(diff) DESC
    LIMIT 50
  `);
  results.payment_mismatch = {
    name: 'Payment Total vs Order Grand Total',
    fixable: false,
    rows: paymentMismatches.map(r => ({ ...r, grand_total: Number(r.grand_total), paid_total: Number(r.paid_total), diff: Number(r.diff) })),
  };

  // 5. Sales revenue vs Profit revenue consistency
  const thirtyDaysAgo = new Date(); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const from = thirtyDaysAgo.toISOString().slice(0, 10);
  const to = new Date().toISOString().slice(0, 10);
  const [[salesRev]] = await db.query(`
    SELECT COALESCE(SUM(oi.quantity * oi.unit_price - COALESCE(oi.discount_amount, 0)), 0) AS revenue
    FROM orders o JOIN order_items oi ON oi.order_id = o.id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY) AND o.status IN ${fin.SETTLED}
  `, [from, to]);
  const [[profitRev]] = await db.query(`
    SELECT COALESCE(SUM(sub.revenue), 0) AS revenue FROM (
      SELECT o.id,
        COALESCE(SUM(oi.quantity * oi.unit_price - COALESCE(oi.discount_amount, 0)), 0) AS revenue
      FROM orders o JOIN order_items oi ON oi.order_id = o.id
      WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < DATE_ADD(?, INTERVAL 1 DAY) AND o.status IN ${fin.SETTLED}
      GROUP BY o.id
    ) sub
  `, [from, to]);
  const revDrift = Math.abs(Number(salesRev?.revenue || 0) - Number(profitRev?.revenue || 0));
  results.revenue_consistency = {
    name: 'Sales vs Profit Revenue (last 30 days)',
    fixable: false,
    rows: revDrift > 0.01 ? [{ sales_revenue: Number(salesRev?.revenue || 0), profit_revenue: Number(profitRev?.revenue || 0), drift: revDrift }] : [],
  };

  // 6. Active variants where retail_price <= cost_price
  const [underpriced] = await db.query(`
    SELECT pv.id, p.name AS product_name, pv.variant_label, pv.sku,
           pv.cost_price, pv.retail_price, pv.retail_price - pv.cost_price AS margin
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.is_active = 1 AND p.is_active = 1 AND pv.retail_price <= pv.cost_price AND pv.cost_price > 0
    ORDER BY margin ASC
  `);
  results.underpriced = {
    name: 'Active Variants: Retail ≤ Cost',
    fixable: false,
    rows: underpriced.map(r => ({ ...r, cost_price: Number(r.cost_price), retail_price: Number(r.retail_price), margin: Number(r.margin) })),
  };

  // 7. Refunded orders with no points reversal
  const [noPointsReversal] = await db.query(`
    SELECT o.id, o.order_number, o.status, o.created_at,
           c.full_name, c.phone,
           (SELECT SUM(cl.points_delta) FROM customer_ledger cl WHERE cl.reference_type = 'order' AND cl.reference_id = o.id AND cl.entry_type = 'points_earned') AS points_earned,
           (SELECT SUM(cl.points_delta) FROM customer_ledger cl WHERE cl.reference_type = 'order' AND cl.reference_id = o.id AND cl.entry_type = 'points_redeemed') AS points_reversed
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    WHERE o.status IN ('refunded', 'partially_refunded')
    HAVING points_earned > 0 AND (points_reversed IS NULL OR points_reversed = 0)
    ORDER BY o.created_at DESC
    LIMIT 50
  `);
  results.points_reversal = {
    name: 'Refunds Missing Points Reversal',
    fixable: false,
    rows: noPointsReversal.map(r => ({ ...r, points_earned: Number(r.points_earned || 0), points_reversed: Number(r.points_reversed || 0) })),
  };

  // 8. Order numbers not matching ORD-YYYY-NNNNNN
  const [badOrderNumbers] = await db.query(`
    SELECT id, order_number, status, created_at
    FROM orders
    WHERE order_number NOT REGEXP '^ORD-[0-9]{4}-[0-9]{6}$'
    ORDER BY id DESC
    LIMIT 50
  `);
  results.order_number_format = {
    name: 'Order Number Format (ORD-YYYY-NNNNNN)',
    fixable: false,
    rows: badOrderNumbers,
  };

  // 9. Malformed data: negative stock, NULL cost snapshots, orphaned records
  const [negativeStock] = await db.query(`
    SELECT pv.id, p.name AS product_name, pv.variant_label, pv.sku, pv.current_stock
    FROM product_variants pv JOIN products p ON p.id = pv.product_id
    WHERE pv.current_stock < 0
  `);
  const [nullCostSnapshots] = await db.query(`
    SELECT oi.id, o.order_number, oi.variant_id, oi.unit_price, oi.quantity
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE oi.cost_price_snapshot IS NULL AND o.status IN ${fin.SETTLED}
    LIMIT 50
  `);
  const [orphanedPayments] = await db.query(`
    SELECT op.id, op.order_id, op.payment_method, op.amount
    FROM order_payments op LEFT JOIN orders o ON o.id = op.order_id WHERE o.id IS NULL LIMIT 20
  `);
  const [orphanedItems] = await db.query(`
    SELECT oi.id, oi.order_id, oi.variant_id, oi.quantity
    FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL LIMIT 20
  `);
  results.malformed_data = {
    name: 'Malformed Data (negative stock, NULL costs, orphans)',
    fixable: false,
    rows: [
      ...negativeStock.map(r => ({ type: 'negative_stock', ...r, current_stock: Number(r.current_stock) })),
      ...nullCostSnapshots.map(r => ({ type: 'null_cost_snapshot', ...r, unit_price: Number(r.unit_price) })),
      ...orphanedPayments.map(r => ({ type: 'orphaned_payment', ...r, amount: Number(r.amount) })),
      ...orphanedItems.map(r => ({ type: 'orphaned_item', ...r })),
    ],
  };

  return results;
}

// A mismatch does not prove that the historical ledger is complete. Never zero
// balances or stock by treating missing opening evidence as a known zero.
async function fixCreditBalances(){throw Error('Bulk credit rewriting is disabled. Reconcile original opening balances and receipt evidence individually.');}
async function fixPointsBalances(){throw Error('Bulk loyalty rewriting is disabled. Preserve existing balances and reconcile original ledger evidence individually.');}
async function fixStockBalances(){throw Error('Bulk stock rewriting is disabled. Use audited physical counts and original FIFO receipt reconciliation in Inventory.');}
module.exports = { salesReport, creditReport, purchaseReport, stockReport, customerReport, profitReport, dataHealthCheck, fixCreditBalances, fixPointsBalances, fixStockBalances };
