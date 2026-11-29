const db = require('../config/db');

async function getCouriers() {
  const [rows] = await db.query('SELECT * FROM couriers WHERE is_active = TRUE ORDER BY name');
  return rows;
}

async function getCourierByCode(code) {
  const [[row]] = await db.query('SELECT * FROM couriers WHERE code = ?', [code]);
  return row;
}

async function assignDelivery(orderId, data) {
  await require('../services/historicalReconciliation').assertClear(db,{orderIds:[orderId]});
  const connection=await db.getConnection();
  try {
  await connection.beginTransaction();
  const [[order]]=await connection.query('SELECT fulfillment_type FROM orders WHERE id=? FOR UPDATE',[orderId]);if(!order||order.fulfillment_type==='pickup')throw Error('Pickup orders cannot be assigned a courier');
  const [rows]=await connection.query('SELECT * FROM order_deliveries WHERE order_id=? FOR UPDATE',[orderId]);if(rows.length>1)throw Error('Duplicate historical delivery records require reconciliation');
  const existing=rows[0],fields=['courier_id','tracking_number','receiver_name','receiver_phone','receiver_address'];
  const values=fields.map(k=>data[k]===undefined?(existing?.[k]??null):(data[k]||null));
  for(let i=1;i<values.length;i++)if(values[i]!=null&&(typeof values[i]!=='string'||values[i].length>(i===4?1000:200)))throw Error('Invalid delivery field');
  if(values[0]!=null){const [[courier]]=await connection.query('SELECT id FROM couriers WHERE id=? AND is_active=1',[values[0]]);if(!courier)throw Error('Select an active courier');}
  const changed=existing&&fields.some((k,i)=>String(existing[k]??'')!==String(values[i]??''));
  const correction=existing&&fields.some((k,i)=>existing[k]!=null&&String(existing[k])!==String(values[i]??''));
  if(existing?.courier_id&&String(existing.courier_id)!==String(values[0])){const [[evidence]]=await connection.query("SELECT COUNT(*) n FROM customer_ledger l WHERE l.reference_type='order' AND l.reference_id=? AND l.entry_type='credit_issued'",[orderId]);if(evidence.n)throw Error('Courier entitlement exists; reconcile that obligation before reassignment');}
  if(changed){const reason=data.reason||(correction?null:'Initial delivery details');require('../utils/cashReconciliation').reason(reason);await connection.query("INSERT INTO inventory_operations(operation,request_key,request_hash,reason,staff_id,evidence) VALUES('delivery_correction',?,?,?, ?,?)",[require('crypto').randomUUID(),require('../utils/cashReconciliation').hash({orderId,values}),reason,data.staff_id,JSON.stringify({order_id:Number(orderId),previous:existing,next:Object.fromEntries(fields.map((k,i)=>[k,values[i]]))})]);}
  if(existing)await connection.query('UPDATE order_deliveries SET courier_id=?,tracking_number=?,receiver_name=?,receiver_phone=?,receiver_address=? WHERE id=?',[...values,existing.id]);
  else await connection.query('INSERT INTO order_deliveries(order_id,courier_id,tracking_number,receiver_name,receiver_phone,receiver_address) VALUES(?,?,?,?,?,?)',[orderId,...values]);
  if(values[0])await connection.query("UPDATE orders SET fulfillment_type='courier_delivery' WHERE id=?",[orderId]);
  await require('../services/courierEntitlement')(connection,orderId,data.staff_id);
  const [[row]] = await connection.query(
    `SELECT od.*, c.code AS courier_code, c.name AS courier_name, c.tracking_url_template, c.has_api
     FROM order_deliveries od LEFT JOIN couriers c ON c.id = od.courier_id WHERE od.order_id = ?`,
    [orderId]
  );
  await connection.commit();return row;
  }catch(e){await connection.rollback();throw e}finally{connection.release();}
}

async function getDelivery(orderId) {
  const [[row]] = await db.query(
    `SELECT od.*, c.code AS courier_code, c.name AS courier_name, c.tracking_url_template, c.has_api
     FROM order_deliveries od LEFT JOIN couriers c ON c.id = od.courier_id WHERE od.order_id = ?`,
    [orderId]
  );
  return row || null;
}

async function getTracking(orderId) {
  const delivery = await getDelivery(orderId);
  if (!delivery) return null;

  if (!delivery.courier_code) {
    return { ...delivery, tracking_info: { status: 'Self-delivery', message: 'No courier assigned' } };
  }

  let url=null;try{const link=new URL((delivery.tracking_url_template||'').replace(/\{tracking(?:_number)?\}/g,encodeURIComponent(delivery.tracking_number||'')));if(link.protocol==='https:')url=link.href;}catch{}
  return {...delivery,tracking_info:{status:delivery.delivery_status||'unknown',tracking_number:delivery.tracking_number,tracking_url:url,unavailable:true,message:'Live provider status unavailable; use the assigned courier link where configured.'}};
}

async function getDeliveryOrders({ status, method, tab = 'active' } = {}) {
  let where = "o.fulfillment_type IN ('self_delivery','courier_delivery')";
  if (tab === 'active') {
    where += " AND COALESCE(o.fulfilment_status,o.status) NOT IN ('delivered','cancelled','refunded')";
  } else {
    where += " AND COALESCE(o.fulfilment_status,o.status) = 'delivered'";
  }
  if (status) where += ` AND o.status = ${db.escape(status)}`;
  if (method === 'our_delivery') where += " AND o.fulfillment_type = 'self_delivery'";
  else if (method) where += ` AND c.code = ${db.escape(method)}`;

  const [rows] = await db.query(`
    SELECT o.id, o.order_number, o.created_at, o.status, o.grand_total, o.delivery_fee,
           o.fulfillment_type, o.delivery_address, o.customer_id,
           cust.full_name AS customer_name, cust.phone AS customer_phone,
           od.tracking_number, od.receiver_name, od.receiver_phone, od.receiver_address,
           od.courier_id, c.code AS courier_code, c.name AS courier_name, c.tracking_url_template
    FROM orders o
    LEFT JOIN customers cust ON cust.id = o.customer_id
    LEFT JOIN order_deliveries od ON od.order_id = o.id
    LEFT JOIN couriers c ON c.id = od.courier_id
    WHERE o.fulfillment_type <> 'pickup' AND ${where}
    ORDER BY o.created_at DESC
    LIMIT 200
  `);

  await require('../services/orderProgress').decorate(db,rows);
  for (const row of rows) {
    const [items] = await db.query(
      `SELECT p.name AS product_name, pv.variant_label, oi.quantity
       FROM order_items oi
       JOIN product_variants pv ON pv.id = oi.variant_id
       JOIN products p ON p.id = pv.product_id
       WHERE oi.order_id = ?`, [row.id]
    );
    row.items = items;
  }
  return rows;
}

async function updateTracking(orderId, trackingNumber, staff, reason) {
  return assignDelivery(orderId,{tracking_number:trackingNumber,staff_id:staff,reason});
}

module.exports = { getCouriers, getCourierByCode, assignDelivery, getDelivery, getTracking, getDeliveryOrders, updateTracking };
