const insightModel = require('../models/insightModel');
const dailySummaryModel = require('../models/dailySummaryModel');
const db = require('../config/db');

async function reorderPredictions(req, res) {
  try {
    const data = await insightModel.getReorderPredictions();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function deadStock(req, res) {
  try {
    const data = await insightModel.getDeadStock();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function lowStockWithSupplier(req, res) {
  try {
    const data = await insightModel.getLowStockWithSupplier();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function dailySummary(req, res) {
  try {
    const data = await dailySummaryModel.getDailySummary(req.query.date);
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function getOrderTimeline(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT osh.*, u.full_name AS changed_by_name
       FROM order_status_history osh
       LEFT JOIN users u ON u.id = osh.changed_by
       WHERE osh.order_id = ?
       ORDER BY osh.created_at DESC`,
      [req.params.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function updateOrderStatus(req, res) {
  try {
    await require('../services/orderProgress').transition(db,req.params.id,req.body.status,req.user,{reason:req.body.notes,correction:req.body.correction===true});
    res.json({ success: true });
  } catch (err) { res.status(400).json({ success: false, message: err.message }); }
}

async function getPackingQueue(req, res) {
  try {
    const [rows] = await db.query(`
      SELECT o.id, o.order_number, o.status, o.grand_total, o.fulfillment_type,
             o.delivery_address, o.created_at,
             c.full_name AS customer_name, c.phone AS customer_phone,
             TIMESTAMPDIFF(MINUTE, o.created_at, NOW()) AS minutes_ago
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      WHERE o.status IN ('confirmed', 'processing', 'completed')
        AND o.fulfillment_type != 'pickup'
      ORDER BY o.created_at ASC
    `);

    await require('../services/orderProgress').decorate(db,rows);
    for (const order of rows) {
      const [items] = await db.query(
        `SELECT oi.quantity, pv.variant_label, pv.sku, p.name AS product_name
         FROM order_items oi
         JOIN product_variants pv ON pv.id = oi.variant_id
         JOIN products p ON p.id = pv.product_id
         WHERE oi.order_id = ?`, [order.id]
      );
      order.items = items;
      if (require('../middleware/salesScope').unrestricted(req.user)) order.grand_total = Number(order.grand_total);
      else delete order.grand_total;
    }

    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function exportProducts(req, res) {
  try {
    const [rows] = await db.query(`
      SELECT p.name AS product_name, pv.variant_label, pv.sku, pv.barcode,
             c.name AS category, b.name AS brand,
             pv.cost_price, pv.wholesale_price, pv.retail_price, pv.mrp,
             pv.current_stock, pv.low_stock_threshold
      FROM product_variants pv
      JOIN products p ON p.id = pv.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN brands b ON b.id = p.brand_id
      WHERE pv.is_active = 1
      ORDER BY p.name, pv.variant_label
    `);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function exportCustomers(req, res) {
  try {
    const [rows] = await db.query(`
      SELECT c.full_name, c.phone, c.email, c.address, c.customer_type, c.loyalty_tier AS tier,
             c.loyalty_points_balance AS loyalty_points, c.credit_balance,
             COUNT(o.id) AS total_orders,
             COALESCE(SUM(o.grand_total), 0) AS total_spent
      FROM customers c
      LEFT JOIN orders o ON o.customer_id = c.id AND o.status NOT IN ('cancelled')
      GROUP BY c.id
      ORDER BY c.full_name
    `);
    res.json({ success: true, data: rows.map(r => ({ ...r, total_spent: Number(r.total_spent) })) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function exportOrders(req, res) {
  try {
    const [rows] = await db.query(`
      SELECT o.order_number, o.created_at AS date, c.full_name AS customer_name,
             o.channel, o.status, o.subtotal, o.discount_total, o.delivery_fee, o.grand_total,
             o.fulfillment_type
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      ORDER BY o.created_at DESC
    `);
    res.json({ success: true, data: rows.map(r => ({
      ...r, subtotal: Number(r.subtotal), discount_total: Number(r.discount_total),
      delivery_fee: Number(r.delivery_fee), grand_total: Number(r.grand_total),
    })) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function importProducts(req,res){try{const data=await require('../models/productImport').commit(req.body,req.user.id,req.get('Idempotency-Key'));res.json({success:true,data})}catch(e){res.status(400).json({message:e.message})}}

module.exports = {
  reorderPredictions, deadStock, lowStockWithSupplier, dailySummary,
  getOrderTimeline, updateOrderStatus, getPackingQueue,
  exportProducts, exportCustomers, exportOrders, importProducts,
};
