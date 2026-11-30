const db = require('../config/db');
const imageModel = require('./productImageModel');
const {optionalNumber,validateVariant,discountType}=require('../utils/variantInput');

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function getAllProducts() {
  const [rows] = await db.query(`
    SELECT
      p.id, p.name, p.description, p.category_id, c.name AS category_name,
      p.brand_id, b.name AS brand_name, p.is_active, p.show_on_website,
      pv.id AS variant_id, pv.sku, pv.barcode, pv.variant_label,
      pv.retail_price, pv.wholesale_price, pv.cost_price, pv.mrp, pv.discount_type, pv.discount_value,
      pv.current_stock, pv.image_url, pv.low_stock_threshold,
      pv.weight_grams, pv.warranty_terms
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN brands b ON p.brand_id = b.id
    LEFT JOIN product_variants pv ON pv.product_id = p.id AND pv.is_active = TRUE
    WHERE p.is_active = TRUE
    ORDER BY p.name ASC
  `);

  const productIds = [...new Set(rows.map(r => r.id))];
  let tagMap = {};
  if (productIds.length) {
    const [tagRows] = await db.query(
      `SELECT pt.product_id, t.id AS tag_id, t.name AS tag_name
       FROM product_tags pt JOIN tags t ON t.id = pt.tag_id
       WHERE pt.product_id IN (?)`,
      [productIds]
    );
    for (const t of tagRows) {
      if (!tagMap[t.product_id]) tagMap[t.product_id] = [];
      tagMap[t.product_id].push({ id: t.tag_id, name: t.tag_name });
    }
  }

  // Fetch price tiers for all variants
  const variantIds = rows.map(r => r.variant_id).filter(Boolean);
  let tierMap = {};
  if (variantIds.length) {
    const [tierRows] = await db.query(
      `SELECT * FROM variant_price_tiers WHERE variant_id IN (?) ORDER BY min_quantity ASC`,
      [variantIds]
    );
    for (const t of tierRows) {
      if (!tierMap[t.variant_id]) tierMap[t.variant_id] = [];
      tierMap[t.variant_id].push(t);
    }
  }

  const imgMap = await imageModel.getImagesByProductIds(productIds);

  return (await require('../services/inventoryBoundary').decorate(db,rows)).map(r => ({ ...r, tags: tagMap[r.id] || [], price_tiers: tierMap[r.variant_id] || [], images: imgMap[r.id] || [] }));
}

// Get a single product with all its variants
async function getProductById(id) {
  const [rows] = await db.query(`
    SELECT p.*, pv.*, ${require('../services/inventoryBoundary').stockSQL('pv')} current_stock, CASE WHEN ${require('../services/inventoryBoundary').readySQL('pv')} THEN 'ready' ELSE 'awaiting_opening' END opening_state
    FROM products p
    LEFT JOIN product_variants pv ON pv.product_id = p.id
    WHERE p.id = ?
  `, [id]);
  return rows;
}

// Create a new product (parent record only, variants added separately)
async function createProduct({ category_id, brand_id, name, slug, description, low_stock_threshold }) {
  const [result] = await db.query(`
    INSERT INTO products (category_id, brand_id, name, slug, description, low_stock_threshold)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [category_id, brand_id, name, slug || slugify(name), description, low_stock_threshold || 5]);
  return result.insertId;
}

// Create a product together with its variants in one transaction.
// variants: [{ sku, barcode, variant_label, cost_price, wholesale_price, retail_price, mrp,
//              discount_type, discount_value, current_stock, low_stock_threshold, image_url }]
async function createProductWithVariants({ category_id, brand_id, name, slug, description, low_stock_threshold, variants, created_by },externalConnection=null) {
  if (!variants || !variants.length) throw new Error('Product must have at least one variant');
  variants.forEach(validateVariant);
  name=typeof name==='string'&&name.trim()?name.trim():variants[0].sku.trim();
  category_id=category_id||null;

  const connection = externalConnection||await db.getConnection();
  try {
    if(!externalConnection)await connection.beginTransaction(); await require('../services/inventoryBoundary').lock(connection);

    const [result] = await connection.query(`
      INSERT INTO products (category_id, brand_id, name, slug, description, low_stock_threshold)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [category_id, brand_id || null, name, slug || slugify(name)+'-'+require('crypto').randomUUID().slice(0,8), description || null, low_stock_threshold || 5]);
    const productId = result.insertId;

    for (const v of variants) {
      const warranty=require('../utils/warranty').terms(v.warranty_terms);
      const [vResult] = await connection.query(`
        INSERT INTO product_variants
          (product_id, sku, barcode, variant_label, image_url, cost_price, wholesale_price,
           retail_price, mrp, discount_type, discount_value, current_stock, low_stock_threshold)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [productId, v.sku, v.barcode || null, v.variant_label || '', v.image_url || null,
          optionalNumber(v.cost_price,'Cost'), v.wholesale_price || 0, Number(v.retail_price), v.mrp || null,
          discountType(v.discount_type), v.discount_value || 0,
          v.current_stock || 0, v.low_stock_threshold || null]);
      if(v.weight_grams!==undefined)await connection.query('UPDATE product_variants SET weight_grams=? WHERE id=?',[optionalNumber(v.weight_grams,'Weight',{integer:true}),vResult.insertId]);
      if(warranty)await connection.query('UPDATE product_variants SET warranty_terms=? WHERE id=?',[JSON.stringify(warranty),vResult.insertId]);

      // Opening stock is a real stock event - keep the audit trail complete from day one
      if ((await require('../services/inventoryBoundary').state(connection)).activated_at && v.current_stock>0)throw Error('Create the variant with no stock, then enter audited opening inventory');
      if (v.current_stock > 0) {
        await connection.query('INSERT INTO stock_batches(variant_id,quantity_received,quantity_remaining,unit_cost) VALUES(?,?,?,?)',[vResult.insertId,Number(v.current_stock),Number(v.current_stock),optionalNumber(v.cost_price,'Cost')]);
        await connection.query(`
          INSERT INTO stock_movements (variant_id, change_qty, reason, reference_type, created_by)
          VALUES (?, ?, 'manual_adjustment', 'opening_stock', ?)
        `, [vResult.insertId, v.current_stock, created_by || null]);
      }

      if (v.price_tiers?.length) {
        for (const tier of v.price_tiers) {
          await connection.query(
            `INSERT INTO variant_price_tiers (variant_id, min_quantity, tier_price, label) VALUES (?, ?, ?, ?)`,
            [vResult.insertId, tier.min_quantity, tier.tier_price, tier.label || null]
          );
        }
      }
    }

    if(!externalConnection)await connection.commit();
    return productId;
  } catch (error) {
    if(!externalConnection)await connection.rollback();
    throw error;
  } finally {
    if(!externalConnection)connection.release();
  }
}

async function updateProduct(id, { category_id, brand_id, name, description, low_stock_threshold, is_active }) {
  await db.query(`
    UPDATE products
    SET category_id = ?, brand_id = ?, name = ?, description = ?, low_stock_threshold = ?, is_active = ?
    WHERE id = ?
  `, [category_id, brand_id || null, name, description || null, low_stock_threshold || 5, is_active !== false, id]);
}

async function updateVariant(variantId, {
  sku, barcode, variant_label, image_url, cost_price, wholesale_price,
  retail_price, mrp, discount_type, discount_value, low_stock_threshold, is_active, weight_grams, warranty_terms,
}) {
  const warranty=warranty_terms===undefined?undefined:require('../utils/warranty').terms(warranty_terms);
  validateVariant({sku,retail_price,cost_price,wholesale_price,mrp,discount_type,discount_value,low_stock_threshold,weight_grams});
  await db.query(`
    UPDATE product_variants
    SET sku = ?, barcode = ?, variant_label = ?, image_url = COALESCE(?, image_url),
        cost_price = CASE WHEN ? THEN cost_price ELSE ? END, wholesale_price = ?, retail_price = ?, mrp = ?, weight_grams = ?,
        discount_type = ?, discount_value = ?, low_stock_threshold = ?, is_active = ?,
        warranty_terms = CASE WHEN ? THEN warranty_terms ELSE ? END
    WHERE id = ?
  `, [sku, barcode || null, variant_label || '', image_url || null,
      cost_price===undefined, optionalNumber(cost_price,'Cost'), wholesale_price || 0, Number(retail_price), mrp || null, optionalNumber(weight_grams,'Weight',{integer:true}),
      discountType(discount_type), discount_value || 0, low_stock_threshold || null,
      is_active !== false, warranty===undefined, warranty?JSON.stringify(warranty):null, variantId]);
}

// Variants at or below their effective low-stock threshold (variant override, falling back to product default)
async function getLowStockVariants() {
  const [rows] = await db.query(`
    SELECT
      pv.id AS variant_id, pv.sku, pv.variant_label, ${require('../services/inventoryBoundary').stockSQL('pv')} AS saleable_pool_stock,
      GREATEST(0,${require('../services/inventoryBoundary').stockSQL('pv')}-COALESCE(holds.reserved,0)-COALESCE(expired.quantity,0)) AS current_stock,
      COALESCE(pv.low_stock_threshold, p.low_stock_threshold) AS effective_threshold,
      COALESCE(pv.reorder_suggestion_qty, GREATEST(COALESCE(pv.low_stock_threshold, p.low_stock_threshold) * 2 - (GREATEST(0,${require('../services/inventoryBoundary').stockSQL('pv')}-COALESCE(holds.reserved,0)-COALESCE(expired.quantity,0))), 0)) AS suggested_reorder_qty,
      p.name AS product_name
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    LEFT JOIN (SELECT variant_id,SUM(quantity) reserved FROM website_stock_reservations WHERE state='active' GROUP BY variant_id) holds ON holds.variant_id=pv.id
    LEFT JOIN (SELECT variant_id,SUM(quantity_remaining) quantity FROM stock_batches WHERE ${require('../services/inventoryBoundary').batchSQL()} AND expires_on<DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE) GROUP BY variant_id) expired ON expired.variant_id=pv.id
    WHERE pv.is_active = TRUE AND p.is_active = TRUE
      AND GREATEST(0,${require('../services/inventoryBoundary').stockSQL('pv')}-COALESCE(holds.reserved,0)-COALESCE(expired.quantity,0)) <= COALESCE(pv.low_stock_threshold, p.low_stock_threshold)
    ORDER BY pv.current_stock ASC
  `);
  return rows;
}

async function hasOrderHistory(productId) {
  const [rows] = await db.query(
    `SELECT 1 FROM order_items oi JOIN product_variants pv ON pv.id = oi.variant_id WHERE pv.product_id = ? LIMIT 1`,
    [productId]
  );
  return rows.length > 0;
}

async function hasPurchaseHistory(productId) {
  const [rows] = await db.query(
    `SELECT 1 FROM purchase_order_items poi JOIN product_variants pv ON pv.id = poi.variant_id WHERE pv.product_id = ? LIMIT 1`,
    [productId]
  );
  return rows.length > 0;
}

async function variantHasOrderHistory(variantId) {
  const [rows] = await db.query(
    `SELECT 1 FROM order_items WHERE variant_id = ? LIMIT 1`,
    [variantId]
  );
  return rows.length > 0;
}

async function variantHasPurchaseHistory(variantId) {
  const [rows] = await db.query(
    `SELECT 1 FROM purchase_order_items WHERE variant_id = ? LIMIT 1`,
    [variantId]
  );
  return rows.length > 0;
}

async function deleteProduct(id,staff=0,key){await require('./archiveControls').change({product_id:Number(id),action:'archive',reason:'Owner archived product from Inventory'},staff,key||require('crypto').randomUUID());return 'deactivated';}
async function deleteVariant(id,staff=0,key){await require('./archiveControls').change({variant_id:Number(id),action:'archive',reason:'Owner archived variant from Inventory'},staff,key||require('crypto').randomUUID());return 'deactivated';}

async function getPriceTiers(variantId) {
  const [rows] = await db.query(
    'SELECT * FROM variant_price_tiers WHERE variant_id = ? ORDER BY min_quantity ASC',
    [variantId]
  );
  return rows;
}

async function savePriceTiers(variantId, tiers) {
  await db.query('DELETE FROM variant_price_tiers WHERE variant_id = ?', [variantId]);
  if (tiers?.length) {
    for (const t of tiers) {
      await db.query(
        'INSERT INTO variant_price_tiers (variant_id, min_quantity, tier_price, label) VALUES (?, ?, ?, ?)',
        [variantId, t.min_quantity, t.tier_price, t.label || null]
      );
    }
  }
}

module.exports = {
  getAllProducts, getProductById, createProduct, createProductWithVariants,
  updateProduct, updateVariant, getLowStockVariants,
  hasOrderHistory, variantHasOrderHistory, deleteProduct, deleteVariant,
  getPriceTiers, savePriceTiers,
};
