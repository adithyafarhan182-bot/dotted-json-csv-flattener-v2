// Fastest Nested JSON Flattener to Dotted CSV.
// One run, one test: read the only /input/<id>.in, write /output/<id>.out.
// Strategy: JSON.parse once, one recursive walk that interns every dotted
// column name (null-prototype maps, so __proto__/constructor are plain keys),
// caches dotted names per prefix so repeated shapes reuse hashed strings,
// stores each row as a flat [columnIndex, escapedCell, ...] list, then emits
// rows in sorted-column order: native fill/join for dense rows, sorted cells
// plus comma runs for sparse ones. Output pieces are joined once at the end.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const files = readdirSync(inDir);
let name = files[0];
for (let i = 0; i < files.length; i++) {
  if (files[i].endsWith('.in')) { name = files[i]; break; }
}
const rows = JSON.parse(readFileSync(inDir + '/' + name, 'utf8'));
const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';

// Quote exactly when the field holds a comma, a double quote, LF or CR;
// inner quotes are doubled. Native indexOf scans beat a regex here: most
// fields are short, and fields that need quoting usually hit a comma early.
function esc(s) {
  if (s.indexOf(',') < 0 && s.indexOf('"') < 0 &&
      s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
  return '"' + (s.indexOf('"') < 0 ? s : s.replaceAll('"', '""')) + '"';
}

const colIndex = Object.create(null); // dotted name -> first-seen index
const names = [];                     // first-seen index -> dotted name
const prefixCache = Object.create(null); // prefix -> { key -> dotted }
const flatRows = new Array(rows.length);

function walk(obj, prefix, out) {
  const keys = Object.keys(obj);
  let cache = null;
  if (prefix !== '') {
    cache = prefixCache[prefix];
    if (cache === undefined) cache = prefixCache[prefix] = Object.create(null);
  }
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    let dotted;
    if (cache === null) {
      dotted = key;
    } else {
      dotted = cache[key];
      if (dotted === undefined) dotted = cache[key] = prefix + '.' + key;
    }
    const v = obj[key];
    const t = typeof v;
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      walk(v, dotted, out); // nested plain object: flatten; {} adds nothing
      continue;
    }
    let idx = colIndex[dotted];
    if (idx === undefined) {
      idx = names.length;
      colIndex[dotted] = idx;
      names.push(dotted);
    }
    // null -> empty cell (column still named); array -> its JSON text;
    // number/boolean -> String(v), which is JSON.stringify's form for them.
    out.push(idx, v === null ? '' :
      t === 'string' ? esc(v) :
      t === 'object' ? esc(JSON.stringify(v)) : String(v));
  }
}

for (let r = 0; r < rows.length; r++) {
  const out = [];
  walk(rows[r], '', out);
  flatRows[r] = out;
}

names.sort(); // default JS order: UTF-16 code units, whole dotted names
const ncols = names.length;
const perm = new Array(ncols); // first-seen index -> sorted position
const headerCells = new Array(ncols);
for (let p = 0; p < ncols; p++) {
  perm[colIndex[names[p]]] = p;
  headerCells[p] = esc(names[p]);
}

const pieces = [headerCells.join(','), '\n'];
for (let r = 0; r < flatRows.length; r++) {
  const flat = flatRows[r];
  if (ncols === 0) {
    pieces.push('\n'); // no columns: empty header (above) + empty row lines
    continue;
  }
  const n = flat.length / 2;
  if (n * 2 < ncols) {
    // Sparse row: sort its few cells into column order and let native
    // repeat() emit the comma runs instead of filling a wide array.
    for (let i = 0; i < flat.length; i += 2) flat[i] = perm[flat[i]];
    for (let i = 1; i < n; i++) {
      const pos = flat[i * 2], cell = flat[i * 2 + 1];
      let j = i - 1;
      while (j >= 0 && flat[j * 2] > pos) {
        flat[(j + 1) * 2] = flat[j * 2];
        flat[(j + 1) * 2 + 1] = flat[j * 2 + 1];
        j--;
      }
      flat[(j + 1) * 2] = pos;
      flat[(j + 1) * 2 + 1] = cell;
    }
    let line = '';
    let prev = -1;
    for (let i = 0; i < n; i++) {
      const pos = flat[i * 2];
      line += ','.repeat(pos - prev) + flat[i * 2 + 1];
      prev = pos;
    }
    line += ','.repeat(ncols - 1 - prev) + '\n';
    pieces.push(line.slice(1)); // drop the one leading comma too many
  } else {
    const cells = new Array(ncols).fill('');
    for (let i = 0; i < flat.length; i += 2) cells[perm[flat[i]]] = flat[i + 1];
    pieces.push(cells.join(','), '\n');
  }
}
writeFileSync(outDir + '/' + outName, pieces.join(''));
