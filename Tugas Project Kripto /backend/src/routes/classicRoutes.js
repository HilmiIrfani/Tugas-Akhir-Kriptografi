import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { FileItem } from '../models/FileItem.js';
import { buildHeader, readHeaderSync, createEncryptStream, createDecryptStream } from '../utils/classic_stream.js';
const router = express.Router();
const upload = multer({ dest: process.env.UPLOAD_DIR || 'src/uploads' });
const storageDir = process.env.STORAGE_DIR || 'src/storage';
const storagePath = (...p) => path.join(process.cwd(), storageDir, ...p);
function sanitizeBaseName(name) {
  const base = path.basename(name).replace(/[^\w\s.\-()]/g, ' ').replace(/\s+/g, ' ').trim();
  return base.slice(0, 120) || 'file';
}
function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}
function ensureUniqueName(dir, desiredName) {
  ensureDir(dir);
  let name = desiredName;
  const ext = path.extname(desiredName);
  const stem = path.basename(desiredName, ext);
  let i = 1;
  while (fs.existsSync(path.join(dir, name))) {
    name = `${stem} (${i++})${ext}`;
  }
  return name;
}

router.post('/encrypt', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Missing file' });
    const { pass1, pass2 } = req.body;
    if (!pass1 || !pass2) return res.status(400).json({ error: 'Need pass1 & pass2' });

    const blockSize = Math.max(4096, parseInt(req.body.blockSize || '1048576', 10));
    const ext = path.extname(req.file.originalname) || '';
    const base = sanitizeBaseName(req.file.originalname);
    const desiredOutName = `${base}.enc`;

    const storageAbs = storagePath();
    const outName = ensureUniqueName(storageAbs, desiredOutName);
    const outFull = path.join(storageAbs, outName);
    const header = buildHeader(ext, blockSize);
    ensureDir(path.dirname(outFull));
    const out = fs.createWriteStream(outFull);
    out.write(header);
    const encTf = createEncryptStream(pass1, pass2, blockSize);
    const read = fs.createReadStream(req.file.path);
    await new Promise((resolve, reject) => {
      read.pipe(encTf).pipe(out);
      [read, encTf, out].forEach(s => s.on('error', reject));
      out.on('finish', resolve);
    });
    await FileItem.create({
      id: uuidv4(),
      originalName: req.file.originalname,
      storedName: outName,
      size: req.file.size,
      mimeType: req.file.mimetype,
      algoChain: 'vigenere+mz',
      ext,
      blockSize
    });

    fs.unlink(req.file.path, () => {});
    res.json({
      download: `/files/${encodeURIComponent(outName)}`,
      algo: 'vigenere+mz',
      blockSize
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});


router.post('/decrypt', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Missing file' });
    const { pass1, pass2 } = req.body;
    if (!pass1 || !pass2) return res.status(400).json({ error: 'Need pass1 & pass2' });
    const info = readHeaderSync(req.file.path);
    const finalExt = info.ext && info.ext.length ? info.ext : '.bin';
    const uploadedName = sanitizeBaseName(req.file.originalname || 'file.enc');
    const baseFromEnc = uploadedName.replace(/\.enc$/i, '');
    const preferredName = (baseFromEnc || 'decrypted') + finalExt;

    const storageAbs = storagePath();
    const outName = ensureUniqueName(storageAbs, preferredName);
    const outFull = path.join(storageAbs, outName);
    const read = fs.createReadStream(req.file.path, { start: info.headerLen });
    const decTf = createDecryptStream(pass1, pass2, info.blockSize);
    const out = fs.createWriteStream(outFull);

    await new Promise((resolve, reject) => {
      read.pipe(decTf).pipe(out);
      [read, decTf, out].forEach(s => s.on('error', reject));
      out.on('finish', resolve);
    });

    fs.unlink(req.file.path, () => {});
    res.json({ download: `/files/${encodeURIComponent(outName)}` });
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: e.message });
  }
});

export default router;
