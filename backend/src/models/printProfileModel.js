const db = require('../config/db');

const parse = row => row && { id: row.id, type: row.type, name: row.name, is_default: !!row.is_default,
  settings: typeof row.settings === 'string' ? JSON.parse(row.settings) : row.settings };

async function list() {
  const [rows] = await db.query('SELECT * FROM print_profiles ORDER BY type, is_default DESC, name');
  return rows.map(parse);
}

async function get(id) {
  const [[row]] = await db.query('SELECT * FROM print_profiles WHERE id=?', [id]);
  return parse(row);
}

async function create({ type, name, settings }) {
  const [r] = await db.query('INSERT INTO print_profiles(type,name,settings) VALUES(?,?,?)', [type, name, JSON.stringify(settings)]);
  return get(r.insertId);
}

async function update(id, { name, settings }) {
  await db.query('UPDATE print_profiles SET name=?, settings=? WHERE id=?', [name, JSON.stringify(settings), id]);
  return get(id);
}

async function remove(id) {
  await db.query('DELETE FROM print_profiles WHERE id=? AND is_default=0', [id]);
}

async function setDefault(id, type) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE print_profiles SET is_default=0 WHERE type=?', [type]);
    await conn.query('UPDATE print_profiles SET is_default=1 WHERE id=?', [id]);
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  return get(id);
}

module.exports = { list, get, create, update, remove, setDefault };
