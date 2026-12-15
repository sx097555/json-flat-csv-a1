// Fastest Nested JSON Flattener to Dotted CSV.
// Native JSON.parse, then one walk that interns every dotted column name in
// a path trie (each distinct name is built and hashed once, however many
// rows use it), records leaves in flat parallel arrays, sorts the column
// names once with JavaScript's default string order, and joins each row
// exactly once. Sparse rows are built by comma gaps instead of filling a
// full-width array.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.INPUT_DIR || '/input';
const outDir = process.env.OUTPUT_DIR || '/output';
let file = '';
for (const name of readdirSync(inDir)) {
  if (name.endsWith('.in')) { file = name; break; }
  if (!file) file = name;
}
const rows = JSON.parse(readFileSync(inDir + '/' + file, 'utf8'));

// Trie of dotted paths. Node 0 is the root (name ''). byName merges paths
// that spell the same column differently, e.g. {"a.b":1} and {"a":{"b":1}}.
const names = [''];
const children = [new Map()];
const colOf = [-1]; // node -> column id, -1 until the node is seen as a leaf
const byName = new Map([['', 0]]);
const colNames = [];

function child(parent, key) {
  const m = children[parent];
  let c = m.get(key);
  if (c !== undefined) return c;
  const nm = parent === 0 ? key : names[parent] + '.' + key;
  c = byName.get(nm);
  if (c === undefined) {
    c = names.length;
    names.push(nm);
    children.push(new Map());
    colOf.push(-1);
    byName.set(nm, c);
  }
  m.set(key, c);
  return c;
}

function esc(s) {
  if (s.indexOf(',') < 0 && s.indexOf('"') < 0 &&
      s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
  return s.indexOf('"') < 0
    ? '"' + s + '"'
    : '"' + s.replaceAll('"', '""') + '"';
}

const cellCol = [];
const cellVal = [];
const rowStart = [0];

function leaf(node, text) {
  let id = colOf[node];
  if (id < 0) {
    id = colNames.length;
    colOf[node] = id;
    colNames.push(names[node]);
  }
  cellCol.push(id);
  cellVal.push(text);
}

function walk(obj, node) {
  // for-in avoids allocating a keys array per object (measured ~9% faster
  // on the practice example); key order does not matter, columns are sorted.
  for (const k in obj) {
    const v = obj[k];
    const c = child(node, k);
    if (v !== null && typeof v === 'object') {
      if (Array.isArray(v)) leaf(c, esc(JSON.stringify(v)));
      else walk(v, c); // plain object: flatten; {} names no column
    } else if (v === null) {
      leaf(c, '');
    } else if (typeof v === 'string') {
      leaf(c, esc(v));
    } else if (typeof v === 'number') {
      leaf(c, String(v)); // same text as JSON.stringify for finite numbers
    } else {
      leaf(c, v ? 'true' : 'false');
    }
  }
}

for (let r = 0; r < rows.length; r++) {
  walk(rows[r], 0);
  rowStart.push(cellCol.length);
}

const nCols = colNames.length;
const sorted = colNames.slice().sort(); // default UTF-16 code-unit order
const pos = new Array(nCols);
{
  const at = new Map();
  for (let i = 0; i < nCols; i++) at.set(sorted[i], i);
  for (let i = 0; i < nCols; i++) pos[i] = at.get(colNames[i]);
}

const lines = new Array(rows.length + 1);
lines[0] = sorted.map(esc).join(',');
for (let r = 0; r < rows.length; r++) {
  const start = rowStart[r];
  const end = rowStart[r + 1];
  const k = end - start;
  if (nCols === 0) {
    lines[r + 1] = '';
  } else if (k * 8 < nCols) {
    // Sparse row: sort its few cells by column and bridge gaps with commas.
    const pairs = new Array(k);
    for (let i = 0; i < k; i++) pairs[i] = [pos[cellCol[start + i]], cellVal[start + i]];
    pairs.sort((a, b) => a[0] - b[0]);
    let line = '';
    let cur = 0; // fields already emitted
    for (let i = 0; i < k; i++) {
      const p = pairs[i][0];
      // Leading empties take p commas; after a value, the separator plus
      // the empty fields between take p - cur + 1.
      line += ','.repeat(i === 0 ? p : p - cur + 1) + pairs[i][1];
      cur = p + 1;
    }
    // k === 0 (an all-empty-objects row) still needs nCols - 1 commas.
    lines[r + 1] = line + ','.repeat(k === 0 ? nCols - 1 : nCols - cur);
  } else {
    const cells = new Array(nCols).fill('');
    for (let i = start; i < end; i++) cells[pos[cellCol[i]]] = cellVal[i];
    lines[r + 1] = cells.join(',');
  }
}

writeFileSync(outDir + '/' + file.slice(0, -3) + '.out', lines.join('\n') + '\n');
