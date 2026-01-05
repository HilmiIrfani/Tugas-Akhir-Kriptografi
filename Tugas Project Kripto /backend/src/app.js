import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import classicRoutes from './routes/classicRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const ensure = (d) => {
  const p = path.join(__dirname, '..', d);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
};
ensure(process.env.STORAGE_DIR || 'src/storage');
ensure(process.env.UPLOAD_DIR || 'src/uploads');
ensure('src/data');

app.use('/files', express.static(path.join(__dirname, '..', process.env.STORAGE_DIR || 'src/storage')));
app.get('/', (_req, res) => res.json({
  ok: true,
  classic_endpoints: [
    'POST /api/classic/encrypt (file, pass1, pass2, [blockSize])',
    'POST /api/classic/decrypt (file, pass1, pass2)'
  ]
}));

app.use('/api/classic', classicRoutes);

export default app;
