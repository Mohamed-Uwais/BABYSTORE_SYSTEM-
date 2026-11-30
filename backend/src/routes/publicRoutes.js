const express = require('express');
const router = express.Router();
const pc = require('../controllers/publicController');
const promoCtrl = require('../controllers/promotionController');
const contentCtrl = require('../controllers/contentController');
const { upload } = require('../middleware/uploadMiddleware');

router.use(['/track','/repeat-order','/track-live','/unsubscribe'],require('../middleware/trackingLimiter')());
router.get('/unsubscribe',async(req,res)=>{try{require('jsonwebtoken').verify(req.query.token,process.env.JWT_SECRET,{audience:'message-unsubscribe'});res.type('html').send('<!doctype html><meta name="robots" content="noindex"><title>Unsubscribe</title><form method="post"><p>Confirm you want to stop automated WhatsApp messages.</p><button>Unsubscribe</button></form>')}catch{res.status(400).send('Invalid or expired unsubscribe link')}});
router.post('/unsubscribe',async(req,res)=>{try{res.json({data:await require('../models/reminders').unsubscribe(req.query.token)})}catch{res.status(400).json({message:'Invalid or expired unsubscribe link'})}});
router.get('/featured',async(req,res,next)=>{try{res.json({data:await require('../models/publicModel').getFeatured(await require('../services/publicContent')(req.query.preview))})}catch(e){next(e)}});
router.post('/repeat-order',pc.repeatOrder);
router.get('/products', pc.getProducts);
router.get('/products/:slug', pc.getProduct);
router.get('/categories', pc.getCategories);

router.get('/category-filters', async (req,res,next) => {
  try {
    if (typeof req.query.category !== 'string') return res.json({success:true,data:[]});
    const db = require('../config/db');
    const [[category]] = await db.query('SELECT id FROM categories WHERE name=?', [req.query.category]);
    if (!category) return res.json({success:true,data:[]});
    const {definitions} = await require('../models/catalogAttributesModel').read(category.id);
    const [rows] = await db.query(`SELECT va.attribute_values,pc.attribute_values AS product_values FROM product_variants pv
      LEFT JOIN website_variant_attributes va ON va.variant_id=pv.id
      JOIN products p ON p.id=pv.product_id LEFT JOIN website_product_content pc ON pc.product_id=p.id
      WHERE p.category_id=? AND p.is_active=1 AND p.show_on_website=1 AND pv.is_active=1 AND (${require('../services/inventoryBoundary').stockSQL('pv')}-COALESCE((SELECT SUM(quantity) FROM website_stock_reservations WHERE variant_id=pv.id AND state='active'),0))>0`, [category.id]);
    const decode=value=>typeof value==='string'?JSON.parse(value):value||{};
    res.json({success:true,data:definitions.map(def=>({...def,options:def.options.filter(option=>rows.some(row=>decode(def.scope==='product'?row.product_values:row.attribute_values)[def.key]?.includes(option)))})).filter(def=>def.options.length)});
  } catch(error) {next(error);}
});


// Featured product images for banners (one image per category)
router.get('/banner-images', async (req, res) => {
  try {
    const db = require('../config/db');
    const [rows] = await db.query(`
      SELECT c.name AS category_name, pv.image_url
      FROM product_variants pv
      JOIN products p ON p.id = pv.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE pv.is_active = 1 AND p.is_active = 1 AND pv.image_url IS NOT NULL AND pv.image_url != ''
      ORDER BY pv.current_stock DESC
      LIMIT 20
    `);
    res.json({ success: true, data: rows.map(r => r.image_url) });
  } catch (err) {
    res.json({ success: true, data: [] });
  }
});
router.get('/brands', pc.getBrands);
router.get('/best-sellers', pc.getBestSellers);
router.get('/new-arrivals', pc.getNewArrivals);
router.post('/cart/quote',pc.quoteCart);
router.post('/checkout', upload.single('payment_slip'), pc.checkout);
router.get('/track', pc.trackOrder);
router.get('/store-info', pc.getStoreInfo);
router.get('/delivery/zones', pc.getDeliveryZones);
router.get('/delivery/calculate-fee', pc.calculateDeliveryFee);
router.post('/contact', pc.submitContact);
router.get('/blog', pc.getBlogPosts);
router.get('/blog/:slug', pc.getBlogPost);

router.get('/promotions/active', promoCtrl.publicGetActive);
router.get('/promotions/banner', promoCtrl.publicGetBanner);
router.post('/promotions/validate', promoCtrl.publicValidateCoupon);
router.post('/promotions/calculate', promoCtrl.calculateCart);

router.get('/content', contentCtrl.publicGetAll);

// ── Public live tracking (Koombiyo API poll) ──
router.get('/track-live/:order_number', async (req, res) => {
  try {
    const db = require('../config/db');
    const { order_number } = req.params;
    const verified=await require('../models/publicModel').trackOrder(order_number,req.query.phone);
    if(!verified)return res.status(404).json({message:'Order and mobile number do not match'});
    const [[order]] = await db.query('SELECT id FROM orders WHERE order_number = ?', [order_number]);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const [[delivery]] = await db.query(
      `SELECT od.tracking_number, od.delivery_status, c.code AS courier_code, c.name AS courier_name, c.tracking_url_template
       FROM order_deliveries od LEFT JOIN couriers c ON c.id = od.courier_id WHERE od.order_id = ?`, [order.id]
    );
    if (!delivery || !delivery.tracking_number) {
      return res.json({ success: true, data: { status: 'processing', message: 'No tracking info yet' } });
    }

    if (delivery.courier_code === 'koombiyo') {
      return res.json({success:true,data:{...require('../services/publicTracking')(null,delivery.delivery_status,delivery.tracking_number),unavailable:true,message:'Live provider status is unavailable; store fulfilment remains authoritative.'}});
    }

    let trackingUrl=null;try{const u=new URL((delivery.tracking_url_template||'').replace('{tracking}',encodeURIComponent(delivery.tracking_number)));if(u.protocol==='https:')trackingUrl=u.href;}catch{}
    return res.json({ success: true, data: {
      status: delivery.delivery_status || 'unknown',
      courier: delivery.courier_name||'Assigned courier',
      tracking_number: delivery.tracking_number,
      tracking_url: trackingUrl,
    }});
  } catch (err) {
    res.status(500).json({ success: false, message: 'Tracking unavailable' });
  }
});

// ── Website live chat with Liya ──
const axios = require('axios');
const CHATBOT_URL = process.env.CHATBOT_URL || 'http://localhost:5002';

router.post('/chat', async (req, res) => {
  try {
    const { message, session_id } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ error: 'message is required' });

    const resp = await axios.post(`${CHATBOT_URL}/api/simulate`, {
      message: message.trim(),
      phone: session_id || `web_${Date.now()}`,
    }, { timeout: 30000 });

    res.json({
      reply: resp.data.reply,
      images: resp.data.images || [],
      session_id: session_id || resp.data.conversationId,
    });
  } catch (err) {
    res.status(502).json({ error: 'Chat service unavailable' });
  }
});

module.exports = router;
