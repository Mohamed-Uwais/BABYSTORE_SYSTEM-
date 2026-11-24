const contentModel = require('../models/contentModel');

async function publicGetAll(req, res) {
  try {
    const data = await require('../services/publicContent')(req.query.preview);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

async function updateSection(req, res) {
  return res.status(409).json({success:false,message:'Use Website Studio to save a draft and publish it explicitly.'});
}

module.exports = { publicGetAll, updateSection };
