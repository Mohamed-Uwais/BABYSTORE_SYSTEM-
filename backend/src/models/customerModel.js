const db = require('../config/db');
const fin = require('./financialEngine');

async function getAllCustomers() {
  const [rows] = await db.query(`
    SELECT c.*,
           COUNT(DISTINCT o.id) AS total_orders,
           COALESCE(SUM(${fin.NET_REVENUE_SUBQUERY}), 0) AS total_spent
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id AND o.status IN ${fin.SETTLED}
    WHERE c.customer_type<>'courier'
    GROUP BY c.id
    ORDER BY c.created_at DESC
  `);
  return rows.map(r => ({ ...r, total_spent: Number(r.total_spent), credit_balance: Number(r.credit_balance) }));
}

async function getCustomerById(id) {
  const [[customer]] = await db.query('SELECT * FROM customers WHERE id = ?', [id]);
  if (!customer) return null;

  const [[stats]] = await db.query(`
    SELECT COUNT(*) AS total_orders,
           COALESCE(SUM(sub.net_rev), 0) AS total_spent
    FROM (
      SELECT o.id,
        ${fin.NET_REVENUE_SUBQUERY} AS net_rev
      FROM orders o
      WHERE o.customer_id = ? AND o.status IN ${fin.SETTLED}
    ) sub
  `, [id]);

  const [orders] = await db.query(`
    SELECT id, order_number, status, grand_total, created_at
    FROM orders WHERE customer_id = ? ORDER BY created_at DESC
  `, [id]);

  await require('../services/orderProgress').decorate(db,orders);
  const [ledger] = await db.query(`
    SELECT cl.*, u.full_name AS created_by_name
    FROM customer_ledger cl
    LEFT JOIN users u ON u.id = cl.created_by
    WHERE cl.customer_id = ? ORDER BY cl.created_at DESC
  `, [id]);

  return {
    ...customer,
    credit_balance: Number(customer.credit_balance),
    total_orders: stats.total_orders,
    total_spent: Number(stats.total_spent),
    orders: orders.map(o => ({ ...o, grand_total: Number(o.grand_total) })),
    ledger: ledger.map(l => ({ ...l, credit_delta: Number(l.credit_delta) })),
  };
}

async function getCustomerByPhone(phone) {
  const [rows] = await db.query("SELECT * FROM customers WHERE REPLACE(REPLACE(REPLACE(REPLACE(phone,' ',''),'-',''),'(',''),')','') IN (?)", [require('../utils/phone').mobileAliases(phone)]);
  if(rows.length>1)throw Object.assign(Error('Multiple historical profiles use this mobile number; owner reconciliation is required'),{status:409});
  return rows[0] || null;
}

async function findOrCreateCustomer({ phone, full_name, email, address, city, customer_type, source_channel }) {
  phone=require('../utils/phone').normalizeMobile(phone);
  const existing = await getCustomerByPhone(phone);
  if (existing) {await require('../services/historicalReconciliation').assertClear(db,{customerIds:[existing.id]});return existing;}

  const [result] = await db.query(
    `INSERT INTO customers (phone, full_name, email, address, city, customer_type, source_channel)
     VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`,
    [phone, full_name || null, email || null, address || null, city || null,
     'loyalty', source_channel || 'pos']
  );

  return getCustomerByPhone(phone) ?? { id: result.insertId, phone };
}

async function updateCustomer(id, data) {
  await require('../services/historicalReconciliation').assertClear(db,{customerIds:[id]});
  const { full_name, phone, email, address, city } = data;
  await db.query(
    `UPDATE customers SET full_name = ?, phone = ?, email = ?, address = ?, city = ? WHERE id = ?`,
    [full_name || null, require('../utils/phone').normalizeMobile(phone), email || null, address || null, city || null, id]
  );
  return getCustomerById(id);
}

async function convertToLoyalty(id) {
  await require('../services/historicalReconciliation').assertClear(db,{customerIds:[id]});
  const [[customer]] = await db.query('SELECT customer_type FROM customers WHERE id = ?', [id]);
  if (!customer) throw new Error('Customer not found');
  if (customer.customer_type === 'loyalty') throw new Error('Customer is already a loyalty member');

  await db.query(
    `UPDATE customers SET customer_type = 'loyalty', loyalty_tier = 'silver' WHERE id = ?`,
    [id]
  );
  return getCustomerById(id);
}

async function recordCreditRepayment(customerId, amount, notes, createdBy, options={}) {
  await require('../services/historicalReconciliation').assertClear(db,{customerIds:[customerId],orderIds:[options.order_id]});
  const {moneyCents}=require('../utils/settlementAllocation');
  const cents=moneyCents(amount,'repayment');
  const {order_id,method,account,business_receipt_date,key}=options;
  if(!cents||!Number.isSafeInteger(order_id)||!['cash','card','bank_transfer'].includes(method)||typeof account!=='string'||!account.trim()||account.length>100)throw Error('Choose an original bill, payment method and receiving account');
  if(typeof key!=='string'||!/^[-\w]{8,80}$/.test(key))throw Error('Repayment submission key required');
  const date=business_receipt_date;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Enter the business receipt date');
  const hash=require('../utils/checkoutRequest').requestHash({customerId,cents,notes,order_id,method,account,date});
  const connection=await db.getConnection();
  try{
    await connection.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await connection.beginTransaction();
    await connection.query('SELECT id FROM orders WHERE id=? AND customer_id=? FOR UPDATE',[order_id,customerId]);
    const [[customer]]=await connection.query('SELECT credit_balance FROM customers WHERE id=? FOR UPDATE',[customerId]);
    if(!customer)throw Error('Customer not found');
    const requestKey=createdBy+':'+key;
    const [[prior]]=await connection.query('SELECT payload_hash FROM credit_receipts WHERE request_key=?',[requestKey]);
    if(prior){
      if(prior.payload_hash!==hash)throw Error('Repayment changed on retry');
      await connection.commit();return getCustomerById(customerId);
    }
    if(cents>moneyCents(customer.credit_balance,'outstanding balance'))throw Error('Repayment exceeds remaining customer debt');
    const [[order]]=await connection.query(`SELECT o.*,
      (SELECT SUM(amount) FROM order_payments WHERE order_id=o.id AND payment_method='pay_later') AS credit,
      (SELECT COALESCE(SUM(amount),0) FROM credit_receipts r WHERE order_id=o.id AND NOT EXISTS(SELECT 1 FROM credit_receipt_reversals rev WHERE rev.receipt_id=r.id)) AS repaid,
      (SELECT IF(COUNT(*)=COUNT(fifo_cost_total),SUM(fifo_cost_total),NULL) FROM order_items WHERE order_id=o.id) AS fifo
      FROM orders o WHERE o.id=? AND o.customer_id=? FOR UPDATE`,[order_id,customerId]);
    if(!order||!order.credit||order.status==='cancelled')throw Error('Select an outstanding original credit bill');
    const returnFunding=await require('./creditReturnFunding').journals(connection,order_id);
    if(['refunded','partially_refunded'].includes(order.status)&&!returnFunding.length)throw Error('Historical credit returns require original paid/debt allocation reconciliation');
    const [[legacy]]=await connection.query("SELECT id FROM customer_ledger WHERE customer_id=? AND entry_type='credit_repaid' AND reference_type='manual' LIMIT 1",[customerId]);
    if(legacy)throw Error('Historical repayments need bill allocation reconciliation before collecting against this bill');
    if(cents>moneyCents(order.credit,'bill credit')-moneyCents(order.repaid,'prior payments')-returnFunding.reduce((n,r)=>n+moneyCents(r.debt_relief,'return debt relief'),0))throw Error('Repayment exceeds remaining bill debt');
    let merchandise=Math.max(0,Math.round((Number(order.grand_total)-Number(order.delivery_fee))*100)),allocated,recognizedCost;
    const snapshot=typeof order.credit_balance_snapshot==='string'?JSON.parse(order.credit_balance_snapshot):order.credit_balance_snapshot;
    if(returnFunding.length){const state=await require('./creditReturnFunding').state(connection,order_id),next=require('../utils/creditReturnMath').receipt(state,cents/100);allocated=moneyCents(next.merchandise_amount,'collected merchandise');recognizedCost=next.recognized_fifo_cost;merchandise=moneyCents(state.remaining_merchandise,'remaining merchandise');order.fifo=state.remaining_fifo;}
    else if(Number(snapshot?.courier_return_credit?.customer_credit?.amount)>0){const source=snapshot.courier_return_credit.customer_credit;merchandise=moneyCents(source.merchandise_amount,'original credit merchandise');const [previous]=await connection.query('SELECT merchandise_amount AS amount,recognized_fifo_cost FROM credit_receipts r WHERE order_id=? AND NOT EXISTS(SELECT 1 FROM credit_receipt_reversals v WHERE v.receipt_id=r.id)',[order_id]);allocated=Math.round((moneyCents(order.repaid,'prior receipt')+cents)*merchandise/moneyCents(source.amount,'credit entitlement'))-previous.reduce((n,p)=>n+moneyCents(p.amount,'prior merchandise'),0);order.fifo=source.recognized_fifo_cost;recognizedCost=merchandise?require('../utils/collectionCost')(order.fifo,merchandise/100,allocated/100,previous):order.fifo===0?0:null;}
    else {
    const gross=moneyCents(order.grand_total,'bill total');
    const [initialPayments]=await connection.query('SELECT id,payment_method,amount FROM order_payments WHERE order_id=? ORDER BY id',[order_id]);
    const [appliedReturns]=await connection.query('SELECT id,applied_amount FROM return_transactions WHERE replacement_order_id=? AND applied_amount>0',[order_id]);
    for(const applied of appliedReturns)initialPayments.push({id:'return-credit-'+applied.id,payment_method:'return_credit',amount:applied.applied_amount});
    const initialCollections=require('../utils/counterCollections').counterCollections({...order,fifo_cost_total:order.fifo},initialPayments);
    const initialReceived=initialCollections.reduce((n,p)=>n+moneyCents(p.amount,'initial receipt'),0);
    const previous=moneyCents(order.repaid,'prior payments')+initialReceived;
    allocated=Math.round((previous+cents)*merchandise/gross)-Math.round(previous*merchandise/gross);
      const [priorCosts]=await connection.query('SELECT merchandise_amount AS amount,recognized_fifo_cost FROM credit_receipts r WHERE order_id=? AND NOT EXISTS(SELECT 1 FROM credit_receipt_reversals rev WHERE rev.receipt_id=r.id)',[order_id]);
        recognizedCost=require('../utils/collectionCost')(order.fifo,merchandise/100,allocated/100,[...initialCollections.map(p=>({amount:p.merchandise_amount,recognized_fifo_cost:p.recognized_fifo_cost})),...priorCosts]);
    }
    const [receipt]=await connection.query(`INSERT INTO credit_receipts(customer_id,order_id,amount,method,receiving_account,business_receipt_date,staff_id,notes,request_key,payload_hash,merchandise_amount,merchandise_total,fifo_cost_total)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,[customerId,order_id,cents/100,method,account.trim(),date,createdBy,notes||null,requestKey,hash,allocated/100,merchandise/100,order.fifo]);
      await connection.query('UPDATE credit_receipts SET recognized_fifo_cost=? WHERE id=?',[recognizedCost,receipt.insertId]);
    await addLedgerEntry(connection,{customer_id:customerId,entry_type:'credit_repaid',credit_delta:-cents/100,reference_type:'credit_receipt',reference_id:receipt.insertId,notes,created_by:createdBy});
    await connection.commit();return getCustomerById(customerId);
  }catch(error){await connection.rollback();throw error}finally{connection.release()}
}

async function reverseCreditReceipt(customerId,receiptId,reason,staffId,businessDate=null) {
  await require('../services/historicalReconciliation').assertClear(db,{customerIds:[customerId]});
  if(typeof reason!=='string'||!reason.trim()||reason.length>500)throw Error('A reversal reason is required');
  const connection=await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[customer]]=await connection.query('SELECT id FROM customers WHERE id=? FOR UPDATE',[customerId]);
    if(!customer)throw Error('Customer not found');
    const [[receipt]]=await connection.query("SELECT *,DATE_FORMAT(business_receipt_date,'%Y-%m-%d') original_date FROM credit_receipts WHERE id=? AND customer_id=? FOR UPDATE",[receiptId,customerId]);
    if(!receipt)throw Error('Receipt not found');
    const date=require('../utils/cashReconciliation').date(businessDate||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date()));if(receipt.original_date&&date<receipt.original_date)throw Error('Credit reversal date precedes the original business receipt');
    const [[prior]]=await connection.query("SELECT reason,staff_id,DATE_FORMAT(business_date,'%Y-%m-%d') date FROM credit_receipt_reversals WHERE receipt_id=?",[receiptId]);
    if(prior){
      if(prior.reason!==reason.trim()||prior.staff_id!==staffId||prior.date!==date)throw Error('Receipt already reversed with different evidence');
      await connection.commit();return {success:true};
    }
    await connection.query('INSERT INTO credit_receipt_reversals(receipt_id,reason,staff_id,business_date) VALUES(?,?,?,?)',[receiptId,reason.trim(),staffId,date]);
    await addLedgerEntry(connection,{customer_id:customerId,entry_type:'credit_issued',credit_delta:Number(receipt.amount),reference_type:'credit_receipt_reversal',reference_id:receiptId,notes:reason.trim(),created_by:staffId});
    await connection.commit();return {success:true};
  }catch(error){await connection.rollback();throw error}finally{connection.release()}
}

async function addLedgerEntry(connection, {
  customer_id, entry_type, points_delta = 0, credit_delta = 0,
  reference_type, reference_id, notes, created_by
}) {
  await require('../services/historicalReconciliation').assertClear(connection,{customerIds:[customer_id],orderIds:reference_type==='order'?[reference_id]:[]});
  const [inserted] = await connection.query(
    `INSERT INTO customer_ledger
      (customer_id, entry_type, points_delta, credit_delta, reference_type, reference_id, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [customer_id, entry_type, points_delta, credit_delta, reference_type || null,
     reference_id || null, notes || null, created_by || null]
  );

  await connection.query(
    `UPDATE customers
     SET loyalty_points_balance = loyalty_points_balance + ?,
         credit_balance = credit_balance + ?
     WHERE id = ?`,
    [points_delta, credit_delta, customer_id]
  );
  return inserted.insertId;
}

module.exports = {
  getAllCustomers, getCustomerById, getCustomerByPhone,
  findOrCreateCustomer, updateCustomer, convertToLoyalty,
  recordCreditRepayment, reverseCreditReceipt, addLedgerEntry,
};
for(const name of ['getAllCustomers','getCustomerById','getCustomerByPhone']){const read=module.exports[name];module.exports[name]=async(...args)=>{const result=await read(...args);await require('../services/historicalReconciliation').decorate(db,Array.isArray(result)?result:[result],'customer');return result;};}
