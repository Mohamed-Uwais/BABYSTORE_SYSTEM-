const router = require('express').Router();
const model = require('../models/printProfileModel');
const { validateProfile } = require('../utils/printProfile');
const { restrictTo } = require('../middleware/authMiddleware');

const handle = fn => async (req, res) => {
  try { res.json({ success: true, data: await fn(req) }); }
  catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'A profile with that name already exists' });
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({ success: false, message: e.status ? e.message : 'Print profile request failed' });
  }
};
async function existing(req) {
  const profile = await model.get(Number(req.params.id));
  if (!profile) throw Object.assign(Error('Profile not found'), { status: 404 });
  return profile;
}

// Every signed-in staff member may read (cashiers print with these); only owner/admin may write.
router.get('/', handle(() => model.list()));
router.post('/', restrictTo('owner'), handle(req => model.create(validateProfile(req.body))));
router.put('/:id', restrictTo('owner'), handle(async req => {
  const current = await existing(req);
  return model.update(current.id, validateProfile({ ...req.body, type: current.type }));
}));
router.post('/:id/default', restrictTo('owner'), handle(async req => {
  const current = await existing(req);
  return model.setDefault(current.id, current.type);
}));
router.delete('/:id', restrictTo('owner'), handle(async req => {
  const current = await existing(req);
  if (current.is_default) throw Object.assign(Error('Set another default before deleting this profile'), { status: 409 });
  await model.remove(current.id);
  return null;
}));

module.exports = router;
