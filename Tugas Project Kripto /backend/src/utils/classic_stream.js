import { Transform } from 'stream';
import fs from 'fs';

// ---------- INI METODE : Vigenere Extended (byte-wise 0..255) ----------
function vigEnc(buf, key) {
  const k = Buffer.from(key, 'utf8');
  const out = Buffer.allocUnsafe(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = (buf[i] + k[i % k.length]) & 0xff;
  return out;
}
function vigDec(buf, key) {
  const k = Buffer.from(key, 'utf8');
  const out = Buffer.allocUnsafe(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = (buf[i] - k[i % k.length] + 256) & 0xff;
  return out;
}

// ---------- INI METODE : Myszkowski Columnar Transposition ----------
function ranks(keyword) {
  const arr = keyword.toLowerCase().split('');
  const uniq = [...new Set(arr)].sort();
  const map = new Map(uniq.map((c, i) => [c, i]));
  return arr.map(c => map.get(c));
}
function mzEnc(buf, keyword) {
  const cols = keyword.length;
  const rs = ranks(keyword);
  const rows = Math.ceil(buf.length / cols);
  const matrix = Array.from({ length: cols }, () => []);
  let t = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) if (t < buf.length) matrix[c].push(buf[t++]);
  }
  const order = [...Array(cols).keys()].sort((a, b) => (rs[a] - rs[b]) || (a - b));
  const out = [];
  for (const c of order) {
    const col = matrix[c];
    for (let i = 0; i < col.length; i++) {
      out.push(col[i]);
    }
  }

  return Buffer.from(out);
}
function mzDec(buf, keyword) {
  const cols = keyword.length;
  const rs = ranks(keyword);
  const order = [...Array(cols).keys()].sort((a, b) => (rs[a] - rs[b]) || (a - b));
  const rows = Math.ceil(buf.length / cols);
  const rem = buf.length % cols;
  const heights = Array(cols).fill(rows);
  if (rem !== 0) for (let c = rem; c < cols; c++) heights[c] = rows - 1; // kolom >= rem berkurang satu
  const colsData = Array(cols).fill(null);
  let off = 0;
  for (const c of order) {
    const h = heights[c];
    colsData[c] = buf.subarray(off, off + h);
    off += h;
  }
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) if (r < colsData[c].length) out.push(colsData[c][r]);
  }
  return Buffer.from(out.slice(0, buf.length));
}

export function buildHeader(ext = '', blockSize = 1048576) {
  const e = Buffer.from(ext, 'utf8');
  if (e.length > 255) throw new Error('ext too long');
  const head = Buffer.alloc(5 + 1 + e.length + 4); // 'CLSC2'(5) + elen(1) + ext + blockSize(4)
  head.write('CLSC2', 0, 5, 'ascii');
  head.writeUInt8(e.length, 5);
  e.copy(head, 6);
  head.writeUInt32LE(blockSize, 6 + e.length);
  return head;
}
export function parseHeader(buf) {
  if (buf.length < 6) throw new Error('Header too short');
  const magic = buf.subarray(0, 5).toString('ascii');
  if (magic !== 'CLSC2') throw new Error('Not CLSC2');
  const elen = buf.readUInt8(5);
  const need = 5 + 1 + elen + 4;
  if (buf.length < need) throw new Error('Header incomplete');
  const ext = buf.subarray(6, 6 + elen).toString('utf8');
  const blockSize = buf.readUInt32LE(6 + elen);
  return { headerLen: need, ext, blockSize };
}

function makeBlockTransform(processBlock, blockSize = 1048576) {
  let pending = Buffer.alloc(0);
  return new Transform({
    transform(chunk, _enc, cb) {
      pending = Buffer.concat([pending, chunk]);
      const outChunks = [];
      while (pending.length >= blockSize) {
        const part = pending.subarray(0, blockSize);
        pending = pending.subarray(blockSize);
        outChunks.push(processBlock(part));
      }
      this.push(Buffer.concat(outChunks));
      cb();
    },
    flush(cb) {
      if (pending.length) this.push(processBlock(pending));
      cb();
    }
  });
}

export function createEncryptStream(pass1, pass2, blockSize) {
  return makeBlockTransform((part) => mzEnc(vigEnc(part, pass1), pass2), blockSize);
}
export function createDecryptStream(pass1, pass2, blockSize) {
  return makeBlockTransform((part) => vigDec(mzDec(part, pass2), pass1), blockSize);
}

export function readHeaderSync(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const probe = Buffer.alloc(512);
  const { bytesRead } = fs.readSync(fd, probe, 0, 512, 0);
  fs.closeSync(fd);
  return parseHeader(probe.subarray(0, bytesRead));
}
