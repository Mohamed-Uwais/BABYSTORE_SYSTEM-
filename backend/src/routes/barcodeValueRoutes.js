// Mounted under /api/products/variants; both writes require the inventory permission.
const router = require('express').Router();
const db = require('../config/db');
const { reserveNext } = require('../models/barcodeValueModel');

// POST because it reserves the number; an unsaved reservation only leaves a harmless gap.
const canEdit = require('../middleware/authMiddleware').requirePermission('inventory');

router.post('/barcode-value/next', canEdit, async (req, res) => {
  try { res.json({ success: true, data: await reserveNext() }); }
  catch (e) { console.error(e); res.status(500).json({ success: false, message: 'Could not generate a number' }); }
});

router.put('/:variantId/barcode-value', canEdit, async (req, res) => {
  const raw = String(req.body.barcode_value ?? '').trim();
  if (raw && !/^[1-9]\d{0,13}$/.test(raw)) return res.status(400).json({ success: false, message: 'Use up to 14 digits, not starting with 0' });
  try {
    const id = Number(req.params.variantId);
    if (raw) {
      const [[clash]] = await db.query('SELECT sku FROM product_variants WHERE id<>? AND (sku=? OR barcode=? OR barcode_value=?) LIMIT 1', [id, raw, raw, raw]);
      if (clash) return res.status(409).json({ success: false, message: `That number is already used by ${clash.sku}` });
    }
    const [result] = await db.query('UPDATE product_variants SET barcode_value=? WHERE id=?', [raw || null, id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Variant not found' });
    res.json({ success: true, data: raw || null });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'That number is already used' });
    console.error(e); res.status(500).json({ success: false, message: 'Could not save the barcode number' });
  }
});

module.exports = router;
