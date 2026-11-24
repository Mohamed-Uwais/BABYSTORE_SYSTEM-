const express = require('express');
const router = express.Router();
const c = require('../controllers/deliveryController');
const db=require('../config/db');
router.get('/kg-rates',async(req,res,next)=>{try{const [data]=await db.query('SELECT r.*,z.zone_name,c.name courier_name FROM delivery_kg_rates r JOIN delivery_zones z ON z.id=r.zone_id LEFT JOIN couriers c ON c.id=r.courier_id ORDER BY r.id DESC');res.json({data})}catch(e){next(e)}});
router.post('/kg-rates',require('../middleware/authMiddleware').requirePermission('settings'),async(req,res)=>{
 try{const v=req.body;require('../utils/deliveryKg').calculate(1000,v.packaging_grams,v.first_kg,v.additional_kg);
 for(const key of ['effective_from','effective_to'])if((key==='effective_from'||v[key])&&(!/^\d{4}-\d{2}-\d{2}$/.test(v[key])||!Number.isFinite(Date.parse(v[key]))||new Date(v[key]).toISOString().slice(0,10)!==v[key]))throw Error('Enter valid effective dates');
 if(v.effective_to&&v.effective_to<v.effective_from)throw Error('End date precedes start');
 const [r]=await db.query('INSERT INTO delivery_kg_rates(zone_id,courier_id,first_kg,additional_kg,packaging_grams,effective_from,effective_to,created_by) VALUES(?,?,?,?,?,?,?,?)',[v.zone_id,v.courier_id||null,v.first_kg,v.additional_kg,v.packaging_grams,v.effective_from,v.effective_to||null,req.user.id]);res.status(201).json({data:{id:r.insertId}});
 }catch(e){res.status(400).json({message:e.message})}
});
router.post('/quote',async(req,res)=>{try{res.json({data:await require('../services/deliveryQuote')(db,req.body)})}catch(e){res.status(400).json({message:e.message})}});

router.get('/zones', c.getZones);
router.post('/zones', c.createZone);
router.put('/zones/:id', c.updateZone);
router.delete('/zones/:id', c.deleteZone);

router.get('/weight-tiers', c.getWeightTiers);
router.post('/weight-tiers', c.createWeightTier);
router.put('/weight-tiers/:id', c.updateWeightTier);
router.delete('/weight-tiers/:id', c.deleteWeightTier);

router.get('/calculate-fee', c.calculateFee);

module.exports = router;
