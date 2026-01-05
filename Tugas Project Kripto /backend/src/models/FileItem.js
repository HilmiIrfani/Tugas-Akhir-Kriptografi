import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const FileItem = sequelize.define('FileItem', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  originalName: { type: DataTypes.STRING, allowNull: false },
  storedName:   { type: DataTypes.STRING, allowNull: false },
  size:         { type: DataTypes.BIGINT, allowNull: false },
  mimeType:     { type: DataTypes.STRING, allowNull: false },
  algoChain:    { type: DataTypes.STRING, defaultValue: 'vigenere+mz' },
  ext:          { type: DataTypes.STRING }, 
  blockSize:    { type: DataTypes.INTEGER } 
}, { tableName: 'files' });
