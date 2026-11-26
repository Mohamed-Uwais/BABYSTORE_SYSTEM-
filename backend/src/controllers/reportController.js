const reportModel = require('../models/reportModel');

function dateOrDefault(val, fallbackDaysAgo) {
  if (val) return val;
  const d = new Date();
  d.setDate(d.getDate() - fallbackDaysAgo);
  return d.toISOString().slice(0, 10);
}

async function salesReport(req, res) {
  try {
    if(!require('../middleware/salesScope').unrestricted(req.user)){
      const orders=await require('../utils/salesAccess').cashierBills(require('../config/db'));
      const total=orders.reduce((n,o)=>n+Number(o.grand_total),0);
      return res.json({success:true,data:{orders:require('../middleware/salesScope').visibleBills(orders,req.query),summary:{total_orders:orders.length,total_revenue:total,avg_order_value:orders.length?total/orders.length:0},restricted:true}});
    }
    const from = dateOrDefault(req.query.from, 30);
    const to = dateOrDefault(req.query.to, 0);
    const data = await reportModel.salesReport({ from, to });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function creditReport(req, res) {
  try {
    const data = await reportModel.creditReport();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function purchaseReport(req, res) {
  try {
    const from = dateOrDefault(req.query.from, 90);
    const to = dateOrDefault(req.query.to, 0);
    const data = await reportModel.purchaseReport({ from, to, supplier_id: req.query.supplier_id, status: req.query.status });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function stockReport(req, res) {
  try {
    const data = await reportModel.stockReport(req.query);
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function customerReport(req, res) {
  try {
    const data = await reportModel.customerReport();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function profitReport(req, res) {
  try {
    const from = dateOrDefault(req.query.from, 30);
    const to = dateOrDefault(req.query.to, 0);
    const data = await reportModel.profitReport({ from, to });
    const expenseModel = require('../models/expenseModel');
    const [expenseTotal, expenseBreakdown] = await Promise.all([
      expenseModel.getExpensesForDateRange(from, to),
      expenseModel.getExpenseBreakdownForDateRange(from, to),
    ]);
    data.expenses = { total: expenseTotal, breakdown: expenseBreakdown };
    data.summary.total_expenses = expenseTotal;
    data.summary.net_profit = data.summary.gross_profit - expenseTotal;
    data.summary.net_margin = data.summary.total_revenue > 0
      ? Math.round(data.summary.net_profit / data.summary.total_revenue * 10000) / 100
      : 0;
    data.basis='Transaction-based historical view; use Collections for business receipt dates and daily cash';
    const [[quality]]=await require('../config/db').query(`SELECT COUNT(*) missing FROM order_items i JOIN orders o ON o.id=i.order_id WHERE DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30'))>=? AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30'))<DATE_ADD(?,INTERVAL 1 DAY) AND (i.fifo_cost_total IS NULL OR EXISTS(SELECT 1 FROM order_returns r WHERE r.order_item_id=i.id AND r.restock=1 AND r.fifo_cost_total IS NULL))`,[from,to]);
    data.unknown_fifo_items=Number(quality.missing);
    if(data.unknown_fifo_items){for(const key of ['total_cogs','gross_profit','margin','net_profit','net_margin','transit_cogs'])data.summary[key]=null;for(const row of [...data.orders,...data.dailyTrend,...data.byProduct]){row.cogs=null;row.profit=null;row.margin=null;}data.cost_limitation='This period contains unsupported historical FIFO costs. Complete cost/profit totals remain unresolved; current inventory costs are not substituted.';}
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function dataHealthCheck(req, res) {
  try {
    const data = await reportModel.dataHealthCheck();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function fixCreditBalances(req, res) {
  try {
    const data = await reportModel.fixCreditBalances();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function fixPointsBalances(req, res) {
  try {
    const data = await reportModel.fixPointsBalances();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

async function fixStockBalances(req, res) {
  try {
    const data = await reportModel.fixStockBalances();
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
}

module.exports = { salesReport, creditReport, purchaseReport, stockReport, customerReport, profitReport, dataHealthCheck, fixCreditBalances, fixPointsBalances, fixStockBalances };
