const db = require('../config/db');

// The row lock taken by UPDATE serialises callers; LAST_INSERT_ID returns each caller its own number.
async function reserveNext() {
  for (;;) {
    const [result] = await db.query(`UPDATE barcode_sequence
      SET last_issued = LAST_INSERT_ID(GREATEST(last_issued, (SELECT COALESCE(MAX(barcode_value),0) FROM product_variants)) + 1)
      WHERE id = 1`);
    if (!result.affectedRows) throw Error('Barcode counter is missing; apply 018_print_labels.sql');
    const number = result.insertId;
    const [[clash]] = await db.query('SELECT id FROM product_variants WHERE sku=? OR barcode=? LIMIT 1', [String(number), String(number)]);
    if (!clash) return number;
  }
}

module.exports = { reserveNext };
