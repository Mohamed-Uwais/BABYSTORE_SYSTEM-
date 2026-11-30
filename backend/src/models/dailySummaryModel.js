const db = require('../config/db');
const fin = require('./financialEngine');

async function getDailySummary(date) {
  const dateStr = date || new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date());
  require('../utils/cashReconciliation').date(dateStr);
  const nextDate = new Date(new Date(dateStr).getTime() + 86400000).toISOString().split('T')[0];

  // Yesterday for comparison
  const yesterday = new Date(new Date(dateStr).getTime() - 86400000).toISOString().split('T')[0];

  // 1. Sales overview — item-level revenue, settled statuses only
  const [[todayStats]] = await db.query(`
    SELECT COUNT(*) AS total_orders,
           COALESCE(SUM(${fin.NET_REVENUE_SUBQUERY}), 0) AS total_revenue,
           COALESCE(SUM(o.delivery_fee), 0) AS delivery_collected
    FROM orders o
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < ? AND o.status IN ${fin.SETTLED}
  `, [dateStr, nextDate]);
  todayStats.avg_order_value = todayStats.total_orders > 0 ? todayStats.total_revenue / todayStats.total_orders : 0;

  const [[yesterdayStats]] = await db.query(`
    SELECT COUNT(*) AS total_orders,
           COALESCE(SUM(${fin.NET_REVENUE_SUBQUERY}), 0) AS total_revenue
    FROM orders o
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < ? AND o.status IN ${fin.SETTLED}
  `, [yesterday, dateStr]);

  // 2. Payment breakdown
  const [paymentBreakdown] = await db.query(`
    SELECT op.payment_method, COUNT(*) AS count, COALESCE(SUM(op.amount), 0) AS total
    FROM order_payments op
    JOIN orders o ON o.id = op.order_id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < ? AND o.status IN ${fin.SETTLED}
    GROUP BY op.payment_method
  `, [dateStr, nextDate]);

  // 3. Top items sold
  const [itemsSold] = await db.query(`
    SELECT p.name AS product_name, pv.variant_label, pv.sku,
           SUM(oi.quantity) AS qty_sold,
           IF(COUNT(*)=COUNT(oi.refund_paid_amount),SUM(oi.refund_paid_amount-COALESCE((SELECT SUM(r.refund_amount) FROM order_returns r WHERE r.order_item_id=oi.id),0)),NULL) AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN product_variants pv ON pv.id = oi.variant_id
    JOIN products p ON p.id = pv.product_id
    WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < ? AND o.status IN ${fin.SETTLED}
    GROUP BY pv.id
    ORDER BY qty_sold DESC
    LIMIT 10
  `, [dateStr, nextDate]);

  // 4. New customers
  const [newCustomers] = await db.query(`
    SELECT id, full_name, phone, customer_type
    FROM customers
    WHERE created_at >= ? AND created_at < ?
  `, [dateStr, nextDate]);

  // 5. Returns/refunds
  const [[refundStats]] = await db.query(`
    SELECT COUNT(*) AS count, COALESCE(SUM(refund_amount), 0) AS total
    FROM order_returns
    WHERE created_at >= ? AND created_at < ?
  `, [dateStr, nextDate]);

  // 6. Credit activity
  const [[creditIssued]] = await db.query(`
    SELECT COALESCE(SUM(credit_delta), 0) AS total
    FROM customer_ledger
    WHERE entry_type = 'credit_issued' AND COALESCE(reference_type,'') <> 'credit_receipt_reversal' AND created_at >= ? AND created_at < ?
  `, [dateStr, nextDate]);

  const [[creditRepaid]] = await db.query(`
    SELECT COALESCE(SUM(amount), 0) AS total FROM (
      SELECT amount FROM credit_receipts WHERE business_receipt_date >= ? AND business_receipt_date < ?
      UNION ALL
      SELECT -r.amount FROM credit_receipt_reversals rev JOIN credit_receipts r ON r.id=rev.receipt_id
      WHERE rev.business_date >= ? AND rev.business_date < ?
    ) receipts
  `, [dateStr, nextDate,dateStr,nextDate]);

  // 7. Stock alerts (items that crossed threshold today)
  const [stockAlerts] = await db.query(`
    SELECT pv.id, pv.sku, pv.variant_label, ${require('../services/inventoryBoundary').stockSQL('pv')} current_stock, pv.low_stock_threshold,
           p.name AS product_name
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.is_active = 1 AND pv.low_stock_threshold IS NOT NULL
      AND pv.current_stock <= pv.low_stock_threshold
    ORDER BY pv.current_stock ASC
    LIMIT 20
  `);

  // 8. Staff activity
  const staffActivity = await fin.staffSalesQuery(
    `DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) >= ? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) < ?`, [dateStr, nextDate]
  );

  const revenueChange = Number(yesterdayStats.total_revenue) > 0
    ? ((Number(todayStats.total_revenue) - Number(yesterdayStats.total_revenue)) / Number(yesterdayStats.total_revenue) * 100)
    : null;

  const collected=await require('./collectionModel').report({from:dateStr,to:dateStr});
  return {
    collection:collected.days[0]||{business_received:0,merchandise_settled:0,gross_profit:0,net_after_recorded_expenses:0,reconciliation_entries:0,unknown_cost_entries:0},
    collection_basis:collected.basis,
    date: dateStr,
    sales: {
      total_orders: todayStats.total_orders,
      total_revenue: Number(todayStats.total_revenue),
      delivery_collected: Number(todayStats.delivery_collected),
      avg_order_value: Number(todayStats.avg_order_value),
      yesterday_orders: yesterdayStats.total_orders,
      yesterday_revenue: Number(yesterdayStats.total_revenue),
      revenue_change: revenueChange !== null ? Number(revenueChange.toFixed(1)) : null,
    },
    payments: paymentBreakdown.map(p => ({ ...p, total: Number(p.total) })),
    items_sold: itemsSold.map(i => ({ ...i, revenue: Number(i.revenue) })),
    new_customers: newCustomers,
    refunds: { count: refundStats.count, total: Number(refundStats.total) },
    credit: {
      issued: Number(creditIssued.total),
      repaid: Number(creditRepaid.total),
      net_change: Number(creditIssued.total) - Number(creditRepaid.total),
    },
    stock_alerts: stockAlerts,
    staff: staffActivity.map(s => ({ ...s, total_sales: Number(s.total_sales) })),
  };
}

module.exports = { getDailySummary };
