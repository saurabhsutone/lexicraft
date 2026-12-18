// Converts the WordNet 3.1 database (npm package `wordnet-db`) into small JSON files
// the browser can load from the local server: public/dict/<first letter>.json
// Runs automatically after `npm install` (postinstall). Fully offline.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'dict');
const require = createRequire(import.meta.url);
const wnDir = join(dirname(require.resolve('wordnet-db/package.json')), 'dict');

const MAX_SENSES = 4; // per part of speech
const MAX_SYNONYMS = 5;
const POS = { noun: 'noun', verb: 'verb', adj: 'adjective', adv: 'adverb' };

if (existsSync(join(outDir, 'index.json')) && !process.argv.includes('--force')) {
  console.log('[dictionary] already built (use --force to rebuild)');
  process.exit(0);
}

/** data.<pos>: "offset lex ss_type w_cnt(hex) word lex_id ... | gloss" */
function readData(pos) {
  const map = new Map();
  for (const line of readFileSync(join(wnDir, `data.${pos}`), 'utf8').split('\n')) {
    if (!line || line.startsWith('  ')) continue; // license header lines start with two spaces
    const bar = line.indexOf(' | ');
    if (bar < 0) continue;
    const f = line.slice(0, bar).split(' ');
    const wCnt = parseInt(f[3], 16);
    const words = [];
    for (let i = 0; i < wCnt; i++) words.push(f[4 + i * 2].replace(/\(.*\)$/, '').replace(/_/g, ' '));
    const gloss = line.slice(bar + 3).trim();
    // Gloss = definition; "example"; "example"
    const parts = gloss.split(/;\s*(?=")/);
    const def = parts.shift().replace(/;\s*$/, '').trim();
    const examples = parts.map((p) => p.replace(/^"|"[;\s]*$/g, '').trim()).filter(Boolean).slice(0, 2);
    map.set(f[0], { words, def, examples });
  }
  return map;
}

/** index.<pos>: "lemma pos synset_cnt p_cnt [ptr...] sense_cnt tagsense_cnt offset..." */
const entries = new Map(); // lemma -> [{pos, def, ex, syn}]
for (const pos of Object.keys(POS)) {
  const data = readData(pos);
  for (const line of readFileSync(join(wnDir, `index.${pos}`), 'utf8').split('\n')) {
    if (!line || line.startsWith('  ')) continue;
    const f = line.trim().split(' ');
    const lemma = f[0].replace(/_/g, ' ');
    const synsetCnt = Number(f[2]);
    const pCnt = Number(f[3]);
    const freq = Number(f[5 + pCnt]); // tagsense_cnt: how often this lemma/POS appears in tagged text
    const offsets = f.slice(-synsetCnt).slice(0, MAX_SENSES);
    const list = [];
    for (const off of offsets) {
      const s = data.get(off);
      if (!s) continue;
      const sense = { p: POS[pos], d: s.def };
      if (s.examples.length) sense.e = s.examples;
      const syn = s.words.filter((w) => w.toLowerCase() !== lemma).slice(0, MAX_SYNONYMS);
      if (syn.length) sense.s = syn;
      list.push(sense);
    }
    const groups = entries.get(lemma) ?? [];
    groups.push({ freq, list });
    entries.set(lemma, groups);
  }
}
// Most frequent part of speech first (e.g. "go" the verb before "go" the noun).
for (const [lemma, groups] of entries) {
  entries.set(lemma, groups.sort((a, b) => b.freq - a.freq).flatMap((g) => g.list));
}

// Bucket by first character so the browser only loads what it needs.
const buckets = {};
for (const [lemma, senses] of entries) {
  const c = lemma[0];
  const key = /[a-z]/.test(c) ? c : '_';
  (buckets[key] ??= {})[lemma] = senses;
}
mkdirSync(outDir, { recursive: true });
let total = 0;
for (const [key, obj] of Object.entries(buckets)) {
  const json = JSON.stringify(obj);
  total += json.length;
  writeFileSync(join(outDir, `${key}.json`), json);
}
// The WordNet license requires its notice to accompany every copy of the data.
copyFileSync(join(dirname(wnDir), 'LICENSE'), join(outDir, 'WORDNET-LICENSE.txt'));
writeFileSync(join(outDir, 'index.json'), JSON.stringify({
  source: 'WordNet 3.1 (Princeton University), via npm wordnet-db@3.1.14',
  lemmas: entries.size,
  buckets: Object.keys(buckets).sort(),
}));
console.log(`[dictionary] ${entries.size} words -> ${Object.keys(buckets).length} files, ${(total / 1048576).toFixed(1)} MB in public/dict`);
