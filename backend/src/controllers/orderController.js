const orderModel = require('../models/orderModel');
const db = require('../config/db');
const notifier = require('../utils/orderNotifier');
const { requestHash } = require('../utils/checkoutRequest');

async function checkout(req, res) {
  try {
    
    // Validate required fields before processing
    const { channel, items, payments, customer_id } = req.body || {};
    
    if (!channel) {
      return res.status(400).json({ success: false, message: 'Missing required field: channel' });
    }
    if (!items || !Array.isArray(items)) {
      return res.status(400).json({ success: false, message: 'Missing required field: items (must be array)' });
    }
    if (items.length === 0) {
      return res.status(400).json({ success: false, message: 'Order must contain at least one item' });
    }
    if (!payments || !Array.isArray(payments)) {
      return res.status(400).json({ success: false, message: 'Missing required field: payments (must be array)' });
    }
    if (payments.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one payment method is required' });
    }
    
    // Validate items structure
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item?.variant_id) return res.status(400).json({ success: false, message: `Item ${i}: missing variant_id` });
      const qty = Number(item.quantity);
      if (!qty || qty <= 0 || !Number.isSafeInteger(qty)) {
        return res.status(400).json({ success: false, message: `Item ${i}: quantity must be a positive number (got: ${item.quantity})` });
      }
      item.quantity = qty;
      const price = Number(item.unit_price);
      if (item.unit_price == null || item.unit_price === '' || !Number.isFinite(price) || price < 0) {
        return res.status(400).json({ success: false, message: `Item ${i}: unit_price must be a valid number >= 0 (got: ${item.unit_price})` });
      }
      const discount = Number(item.discount_amount ?? 0);
      if (!Number.isFinite(discount) || discount < 0 || discount > qty*price) {
        return res.status(400).json({success:false,message:'Line discount exceeds the line value or is invalid'});
      }
      item.discount_amount=discount;
    }
    
    // Validate payments structure
    for (let i = 0; i < payments.length; i++) {
      const payment = payments[i];
      if (!payment?.payment_method) return res.status(400).json({ success: false, message: `Payment ${i}: missing payment_method` });
      const amount = Number(payment.amount);
      if (amount === undefined || amount === null || !Number.isFinite(amount) || amount < 0) {
        return res.status(400).json({ success: false, message: `Payment ${i}: amount must be a non-negative number (got: ${payment.amount})` });
      }
    }
    
    // Clean payload - remove fields the model doesn't expect
    const cleanPayload = {
      channel,
      customer_id: customer_id || null,
      cashier_id: req.user.id,
      enforce_catalog_price: req.user.role !== 'owner' && !req.user.permissions?.includes('settings'),
      items,
      payments,
      fulfillment_type: req.body.fulfillment_type || 'pickup',
      delivery_address: req.body.delivery_address || null,
      delivery_zone_id: req.body.delivery_zone_id || null,
      delivery: req.body.delivery || null,
      discount_total: Number(req.body.discount_total) || 0,
      delivery_fee: Number(req.body.delivery_fee) || 0,
      delivery_override:req.body.delivery_override,
      allow_delivery_override:['owner','admin'].includes(req.user.role),
      notes: req.body.notes || null,
      redeem_points:req.body.redeem_points, wholesale:req.body.wholesale===true,
      coupon_code: req.body.coupon_code || null,
      request_key: req.headers['idempotency-key'] ? `pos:${req.user.id}:${req.headers['idempotency-key']}` : null,
      request_hash: requestHash({ userId: req.user.id, body: req.body })
    };
    
    
    const result = await orderModel.createOrder(cleanPayload);
    res.status(201).json({ success: true, message: 'Order completed', data: result });
  } catch (error) {
    console.error('[CHECKOUT_ERROR]', { requestId: req.requestId, code: error.code || error.name });
    // Business-rule errors (stock, credit eligibility, payment mismatch) are safe to show the cashier directly
    res.status(error.status || (error.code ? 500 : 400)).json({ success: false, message: error.code ? 'Unable to complete checkout. Please retry using the same cart.' : error.message, requestId: req.requestId });
  }
}

async function getOrder(req, res) {
  try {
    const order = await orderModel.getOrderById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if(!require('../middleware/salesScope').unrestricted(req.user)){
      for(const line of order.items){delete line.cost_price_snapshot;delete line.fifo_cost_total}
      for(const ret of order.returns)delete ret.fifo_cost_total;
    }
    res.json({ success: true, data: order });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch order' });
  }
}

async function listOrders(req, res) {
  try {
    const orders = require('../middleware/salesScope').unrestricted(req.user) ? await orderModel.getAllOrders(req.query) : require('../middleware/salesScope').visibleBills(req.salesBills,req.query);
    await require('../services/orderProgress').decorate(require('../config/db'),orders);
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch orders' });
  }
}

async function bestSellers(req, res) {
  try {
    if(!require('../middleware/salesScope').unrestricted(req.user))return res.status(403).json({message:'Owner or administrator access required for historical best sellers'});
    const products = await orderModel.getBestSellers();
    res.json({ success: true, data: products });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch best sellers' });
  }
}

async function refundOrder(req, res) {
  try {
    if(typeof req.body.restock!=='boolean'||(!req.body.restock&&!['quarantine','disposed'].includes(req.body.disposition)))return res.status(400).json({message:'Choose saleable restock or an explicit quarantine/disposed return disposition'});
    const key=req.headers['idempotency-key'];
    if(typeof key!=='string'||!/^[-\w]{8,80}$/.test(key))return res.status(400).json({message:'A refund submission key is required'});
    const result = await orderModel.processRefund(
      parseInt(req.params.id), {...req.body,submission_key:'refund:'+req.user.id+':'+key}, req.user.id
    );
    res.json({ success: true, data: result });
  } catch (error) {
    console.error(error);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function getReturns(req, res) {
  try {
    const returns = await orderModel.getOrderReturns(parseInt(req.params.id));
    if(!require('../middleware/salesScope').unrestricted(req.user))for(const row of returns)delete row.fifo_cost_total;
    res.json({ success: true, data: returns });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch returns' });
  }
}

async function searchForReturn(req, res) {
  try {
    const orders = require('../middleware/salesScope').unrestricted(req.user) ? await orderModel.searchOrderForReturn(req.query.q || '') : require('../middleware/salesScope').visibleBills(req.salesBills,req.query);
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Search failed' });
  }
}

async function getReturnItems(req, res) {
  try {
    const items = await orderModel.getOrderItemsForReturn(parseInt(req.params.id));
    res.json({ success: true, data: items });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch return items' });
  }
}

async function returnExchange(req, res) {
  try {
    const key=req.headers['idempotency-key'];
      if(typeof key!=='string'||!/^[A-Za-z0-9_-]{8,80}$/.test(key))return res.status(400).json({success:false,message:'A return submission key is required'});
      const result = await orderModel.processExchange({...req.body,submission_key:'return:'+req.user.id+':'+key,allow_delivery_override:['owner','admin'].includes(req.user.role),enforce_catalog_price:req.user.role!=='owner'&&!req.user.permissions.includes('settings')}, req.user.id);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error(error);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function getPendingOrders(req, res) {
  try {
    const orders = await orderModel.getPendingOrders();
    res.json({ success: true, data: orders });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending orders' });
  }
}

async function acceptOrder(req, res) {
  try {
    await orderModel.acceptOrder(parseInt(req.params.id), req.user?.id);
    notifier.notifyConfirmed(parseInt(req.params.id));
    res.json({ success: true, message: 'Order accepted' });
  } catch (error) {
    console.error(error);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function rejectOrder(req, res) {
  try {
    await orderModel.rejectOrder(parseInt(req.params.id), req.user?.id, req.body.reason);
    notifier.notifyRejected(parseInt(req.params.id), req.body.reason);
    res.json({ success: true, message: 'Order rejected' });
  } catch (error) {
    console.error(error);
    res.status(400).json({ success: false, message: error.message });
  }
}

async function adjustTotal(req, res) {
  try {
    const { id } = req.params;
    const { grand_total, reason } = req.body;
    if (grand_total == null || !reason?.trim()) {
      return res.status(400).json({ success: false, message: 'New total and reason are required' });
    }
    const [[order]] = await db.query('SELECT id, grand_total FROM orders WHERE id = ?', [id]);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const oldTotal = Number(order.grand_total);
    const newTotal = Number(grand_total);
    await db.query('UPDATE orders SET grand_total = ? WHERE id = ?', [newTotal, id]);
    await db.query(
      'INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)',
      [id, 'amount_adjusted', req.user.id, `Total changed from Rs.${oldTotal.toFixed(2)} to Rs.${newTotal.toFixed(2)}. Reason: ${reason.trim()}`]
    );
    res.json({ success: true, message: 'Order total updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = { checkout, getOrder, listOrders, bestSellers, refundOrder, getReturns, searchForReturn, getReturnItems, returnExchange, getPendingOrders, acceptOrder, rejectOrder, adjustTotal };
