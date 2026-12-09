/**
 * Generador QR 100% offline (ISO/IEC 18004, modo Byte, corrección L, versiones 1–10)
 * sin dependencias externas para mostrar resúmenes médicos escaneables sin internet.
 */

// [version, dataCodewords, ecCodewordsPerBlock, numBlocks, alignmentCoords]
const QR_SPECS = [
  null,
  [1, 19, 7, 1, []],
  [2, 34, 10, 1, [6, 18]],
  [3, 55, 15, 1, [6, 22]],
  [4, 80, 20, 1, [6, 26]],
  [5, 108, 26, 1, [6, 30]],
  [6, 136, 18, 2, [6, 34]],
  [7, 156, 20, 2, [6, 22, 38]],
  [8, 194, 24, 2, [6, 24, 42]],
  [9, 232, 30, 2, [6, 26, 46]],
  [10, 274, 18, 4, [6, 28, 50]]
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

function colocarPatronBusqueda(grid, reserved, r0, c0) {
  const size = grid.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      reserved[r][c] = 1;
      const esBorde = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const esCentro = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      const fuera = dr === -1 || dr === 7 || dc === -1 || dc === 7;
      grid[r][c] = !fuera && (esBorde || esCentro) ? 1 : 0;
    }
  }
}

function colocarAlineacion(grid, reserved, r0, c0) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      reserved[r][c] = 1;
      grid[r][c] = Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0;
    }
  }
}

function construirCodewords(bytes, spec) {
  const [, totalData, ecPerBlock, numBlocks] = spec;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Modo Byte
  pushBits(bytes.length, 8); // Longitud para versiones 1-9 (10 también soporta <=255 con 8 o 16; cap <=250)
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, totalData * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i + b];
    data.push(v);
  }
  const pads = [0xec, 0x11];
  for (let p = 0; data.length < totalData; p++) data.push(pads[p % 2]);

  const baseSize = Math.floor(totalData / numBlocks);
  const extra = totalData % numBlocks;
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const len = baseSize + (b >= numBlocks - extra ? 1 : 0);
    const slice = data.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, ecPerBlock));
  }

  const out = [];
  const maxD = Math.max(...dataBlocks.map(x => x.length));
  for (let i = 0; i < maxD; i++) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const ec of ecBlocks) out.push(ec[i]);
  }
  return out;
}

function escribirFormato(grid, mask) {
  const size = grid.length;
  // ECC L (01) + mask -> 5 bits + BCH(15,5) XOR 0x5412
  let val = (0b01 << 3) | mask;
  let rem = val << 10;
  const gen = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= gen << (i - 10);
  }
  const bits = ((val << 10) | rem) ^ 0x5412;

  for (let i = 0; i <= 5; i++) grid[8][i] = (bits >> (14 - i)) & 1;
  grid[8][7] = (bits >> 8) & 1;
  grid[8][8] = (bits >> 7) & 1;
  grid[7][8] = (bits >> 6) & 1;
  for (let i = 9; i < 15; i++) grid[14 - i][8] = (bits >> (14 - i)) & 1;

  for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = (bits >> i) & 1;
  for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = (bits >> (14 - i)) & 1;
  grid[size - 8][8] = 1;
}

/**
 * Codifica texto UTF-8 (acotado automáticamente a <=240 bytes) en matriz QR binaria [0|1][].
 */
export function generarMatrizQR(texto) {
  let bytes = Array.from(new TextEncoder().encode(String(texto || '')));
  if (bytes.length > 240) bytes = bytes.slice(0, 240);

  // Versiones 1-9 usan contador de 8 bits en Byte mode (máx 232 bytes en v9)
  if (bytes.length > 230) bytes = bytes.slice(0, 230);
  const spec = QR_SPECS.slice(1, 10).find(s => bytes.length <= s[1] - 2) || QR_SPECS[9];
  const version = spec[0];
  const size = 17 + version * 4;
  const grid = Array.from({ length: size }, () => new Uint8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  colocarPatronBusqueda(grid, reserved, 0, 0);
  colocarPatronBusqueda(grid, reserved, 0, size - 7);
  colocarPatronBusqueda(grid, reserved, size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = 1;
    reserved[i][6] = 1;
    grid[6][i] = i % 2 === 0 ? 1 : 0;
    grid[i][6] = i % 2 === 0 ? 1 : 0;
  }

  const coords = spec[4];
  for (const r of coords) {
    for (const c of coords) {
      if (!reserved[r][c]) colocarAlineacion(grid, reserved, r, c);
    }
  }

  for (let i = 0; i < 9; i++) {
    reserved[8][i] = 1;
    reserved[i][8] = 1;
    if (i < 8) {
      reserved[8][size - 1 - i] = 1;
      reserved[size - 1 - i][8] = 1;
    }
  }
  reserved[size - 8][8] = 1;

  const codewords = construirCodewords(bytes, spec);
  const stream = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) stream.push((cw >> b) & 1);
  }

  let bitIdx = 0;
  let subir = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = subir ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < stream.length ? stream[bitIdx++] : 0;
          grid[r][c] = ((r + c) % 2 === 0 ? bit ^ 1 : bit); // Máscara 0 ((r+c)%2===0)
        }
      }
    }
    subir = !subir;
  }

  escribirFormato(grid, 0);
  return { size, grid: grid.map(row => Array.from(row)) };
}
