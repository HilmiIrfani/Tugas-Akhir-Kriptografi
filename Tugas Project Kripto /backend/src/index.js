import { config } from 'dotenv';
config();
import app from './app.js';
import { sequelize } from './config/db.js';
import './models/FileItem.js';

const PORT = process.env.PORT || 4000;

(async () => {
  await sequelize.sync();
  app.listen(PORT, () => console.log(`Classic crypto API running on :${PORT}`));
})();
