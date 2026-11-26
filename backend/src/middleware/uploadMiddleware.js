const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = {'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','application/pdf':'.pdf'}[file.mimetype]||'';
    const name = `${require('crypto').randomUUID()}${ext}`;
    cb(null, name);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.mimetype);
    cb(ok ? null : new Error('Only JPEG, PNG, WebP, or PDF files are allowed'), ok);
  },
});

const safeUpload={single(field){const receive=upload.single(field);return (req,res,next)=>receive(req,res,async error=>{if(error)return next(error);if(!req.file)return next();const created=req.file.path;try{const bytes=fs.readFileSync(created);if(req.file.mimetype==='application/pdf'){if(['image','logo'].includes(field)||bytes.toString('ascii',0,5)!=='%PDF-'||!bytes.subarray(-2048).includes(Buffer.from('%%EOF')))throw Error('A valid image or PDF is required');}
 else{const name=path.parse(req.file.filename).name,ext=path.extname(req.file.filename).slice(1);const result=await require('../services/websiteImage').save(bytes,name,ext,uploadDir,path.resolve(__dirname,'../../storage/website-originals'));fs.unlinkSync(created);req.file.filename=path.basename(result.url);req.file.path=path.join(uploadDir,req.file.filename);req.file.mimetype='image/webp';}
 next();}catch(e){if(path.dirname(path.resolve(created))===path.resolve(uploadDir)&&fs.existsSync(created))fs.unlinkSync(created);next(Object.assign(Error('Upload could not be decoded safely. Use a valid JPG, PNG, WebP or PDF.'),{status:400}));}})}};
module.exports = { upload:safeUpload, uploadDir };
