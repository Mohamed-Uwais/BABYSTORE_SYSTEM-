const db = require('../config/db');

async function getZones() {
  const [rows] = await db.query('SELECT * FROM delivery_zones ORDER BY zone_name');
  return rows;
}

async function createZone({ zone_name, base_fee, per_additional_pack_fee }) {
  const [result] = await db.query(
    'INSERT INTO delivery_zones (zone_name, base_fee, per_additional_pack_fee) VALUES (?, ?, ?)',
    [zone_name, base_fee, per_additional_pack_fee ?? 100]
  );
  return { id: result.insertId, zone_name, base_fee, per_additional_pack_fee: per_additional_pack_fee ?? 100, is_active: true };
}

async function updateZone(id, { zone_name, base_fee, per_additional_pack_fee }) {
  await db.query(
    'UPDATE delivery_zones SET zone_name = ?, base_fee = ?, per_additional_pack_fee = ? WHERE id = ?',
    [zone_name, base_fee, per_additional_pack_fee ?? 100, id]
  );
  const [[row]] = await db.query('SELECT * FROM delivery_zones WHERE id = ?', [id]);
  return row;
}

async function deleteZone(id) {
  await db.query('DELETE FROM delivery_zones WHERE id = ?', [id]);
}

async function getWeightTiers() {
  const [rows] = await db.query('SELECT * FROM delivery_weight_tiers ORDER BY min_weight_grams');
  return rows;
}

async function createWeightTier({ min_weight_grams, max_weight_grams, surcharge }) {
  const [result] = await db.query(
    'INSERT INTO delivery_weight_tiers (min_weight_grams, max_weight_grams, surcharge) VALUES (?, ?, ?)',
    [min_weight_grams, max_weight_grams || null, surcharge]
  );
  return { id: result.insertId, min_weight_grams, max_weight_grams, surcharge };
}

async function updateWeightTier(id, { min_weight_grams, max_weight_grams, surcharge }) {
  await db.query(
    'UPDATE delivery_weight_tiers SET min_weight_grams = ?, max_weight_grams = ?, surcharge = ? WHERE id = ?',
    [min_weight_grams, max_weight_grams || null, surcharge, id]
  );
  const [[row]] = await db.query('SELECT * FROM delivery_weight_tiers WHERE id = ?', [id]);
  return row;
}

async function deleteWeightTier(id) {
  await db.query('DELETE FROM delivery_weight_tiers WHERE id = ?', [id]);
}

async function calculateFee(input){
 let items=input.items;if(typeof items==='string')items=JSON.parse(items);
 return require('../services/deliveryQuote')(db,{...input,items});
}
async function calculateSelfDeliveryFee(input){return calculateFee(input);}

module.exports = { getZones, createZone, updateZone, deleteZone, getWeightTiers, createWeightTier, updateWeightTier, deleteWeightTier, calculateFee, calculateSelfDeliveryFee };
