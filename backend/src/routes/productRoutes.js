const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { upload } = require('../middleware/uploadMiddleware');
router.use(require('../utils/financialVisibility').hideCosts);
router.use((req,res,next)=>req.method==='GET' ? next() : require('../middleware/authMiddleware').requirePermission('inventory')(req,res,next));

router.get('/billing-variants', async (req, res) => {
  const db = require('../config/db');
  const [rows] = await db.query(`SELECT v.id AS variant_id, v.sku, v.barcode, v.variant_label, v.mrp,
    v.retail_price, v.discount_type, v.discount_value, v.wholesale_price, ${require('../services/inventoryBoundary').stockSQL('v')} AS saleable_pool_stock,
    COALESCE((SELECT SUM(r.quantity) FROM website_stock_reservations r WHERE r.variant_id=v.id AND r.state='active'),0) reserved_stock,
    ${require('../services/inventoryBoundary').stockSQL('v')}-COALESCE((SELECT SUM(r.quantity) FROM website_stock_reservations r WHERE r.variant_id=v.id AND r.state='active'),0)-COALESCE((SELECT SUM(b.quantity_remaining) FROM stock_batches b WHERE b.variant_id=v.id AND ${require('../services/inventoryBoundary').batchSQL('b')} AND b.expires_on<DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE)),0) current_stock,
    v.warranty_terms, p.name, t.min_quantity, t.tier_price, t.label
    FROM product_variants v JOIN products p ON p.id=v.product_id
    LEFT JOIN variant_price_tiers t ON t.variant_id=v.id
    WHERE p.is_active AND v.is_active ORDER BY p.name,v.id,t.min_quantity`);
  const variants = new Map();
  for (const {min_quantity,tier_price,label,...variant} of rows) {
    if (!variants.has(variant.variant_id)) variants.set(variant.variant_id,{...variant,current_stock:Number(variant.current_stock),saleable_pool_stock:Number(variant.saleable_pool_stock),reserved_stock:Number(variant.reserved_stock),discounted_price:require('../utils/variantInput').sellingPrice(variant),price_tiers:[]});
    if (min_quantity) variants.get(variant.variant_id).price_tiers.push({min_quantity,tier_price,label});
  }
  res.json({success:true,data:await require('../services/inventoryBoundary').decorate(db,[...variants.values()])});
});
router.get('/low-stock', productController.lowStock);
router.get('/', productController.listProducts);
router.get('/:id', productController.getProduct);
router.post('/', productController.addProduct);
router.post('/full', productController.addProductWithVariants);
router.put('/:id', productController.editProduct);
router.put('/variants/:variantId', productController.editVariant);
router.get('/variants/:variantId/price-tiers', productController.getPriceTiers);
router.put('/variants/:variantId/price-tiers', productController.savePriceTiers);
router.delete('/variants/:variantId', require('../middleware/authMiddleware').restrictTo('owner'), productController.deleteVariant);
router.patch('/:id/website-visibility', productController.toggleWebsiteVisibility);
router.delete('/:id', require('../middleware/authMiddleware').restrictTo('owner'), productController.deleteProduct);
router.get('/:id/has-orders', productController.checkOrderHistory);
router.post('/upload-image', upload.single('image'), productController.uploadImage);

// Product images CRUD
router.get('/:id/images', productController.getProductImages);
router.post('/:id/images', upload.single('image'), productController.addProductImage);
router.post('/:id/images/url', productController.addProductImageByUrl);
router.put('/:id/images/reorder', productController.reorderImages);
router.put('/images/:imageId/primary', productController.setImagePrimary);
router.delete('/images/:imageId', productController.deleteProductImage);

module.exports = router;
