// Offline dictionary lookup: hand-written grammar-word glossary + WordNet 3.1.
// WordNet data is served by the local server from /dict/<letter>.json (built by
// scripts/build-dictionary.js); nothing is fetched from the internet.
import { GLOSSARY, IRREGULAR } from './glossary.js';

const base = `${import.meta.env.BASE_URL}dict/`;
const buckets = new Map(); // letter -> Promise<object>

function bucket(word) {
  const c = /[a-z]/.test(word[0]) ? word[0] : '_';
  if (!buckets.has(c)) {
    buckets.set(c, fetch(`${base}${c}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
  }
  return buckets.get(c);
}

async function wordnet(word) {
  const b = await bucket(word);
  return Object.hasOwn(b, word) ? b[word] : null;
}

// WordNet "morphy" detachment rules: inflected form -> candidate base forms.
const RULES = [
  ['ies', 'y'], ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'],
  ['men', 'man'], ['es', 'e'], ['es', ''], ['s', ''],
  ['ied', 'y'], ['ed', 'e'], ['ed', ''], ['ing', 'e'], ['ing', ''],
  ['est', 'e'], ['est', ''], ['er', 'e'], ['er', ''],
];
const FORM = { s: 'plural / -s form', es: 'plural / -s form', ies: 'plural / -s form', ed: 'past tense', ied: 'past tense', ing: '-ing form', er: 'comparative', est: 'superlative' };

function candidates(w) {
  const out = [];
  for (const [suffix, repl] of RULES) {
    if (w.length > suffix.length + 1 && w.endsWith(suffix)) {
      const stem = w.slice(0, -suffix.length);
      out.push([stem + repl, FORM[suffix] ?? 'inflected form']);
      // running -> run, stopped -> stop
      if (!repl && /([bdgklmnprt])\1$/.test(stem)) out.push([stem.slice(0, -1), FORM[suffix] ?? 'inflected form']);
    }
  }
  return out;
}

/** Normalise what the user clicked or typed into a lookup key. */
export function normalise(raw) {
  return raw.trim().toLowerCase().replace(/[’‘`]/g, "'").replace(/^[^a-z']+|[^a-z']+$/g, '');
}

/**
 * Look up a word. Returns { word, lemma, form, glossary, wordnet } or null if unknown.
 * `glossary` / `wordnet` are arrays of senses: { p, d, e?, s?, n? }.
 */
export async function lookup(raw) {
  const word = normalise(raw);
  if (!word) return null;
  let lemma = word;
  let form = null;

  let glossary = GLOSSARY[word] ?? null;
  let wn;

  if (IRREGULAR[word]) {
    // "gone" -> senses of "go" first, then any senses of "gone" itself (adjective).
    [lemma, form] = IRREGULAR[word];
    wn = [...((await wordnet(lemma)) ?? []), ...((await wordnet(word)) ?? []).slice(0, 2)];
    if (!wn.length) wn = null;
  } else {
    wn = await wordnet(word);
  }
  if (!wn && !glossary && word.endsWith("'s")) {
    lemma = word.slice(0, -2);
    form = 'possessive';
    wn = await wordnet(lemma);
  }
  if (!wn && !glossary) {
    for (const [cand, f] of candidates(word)) {
      wn = await wordnet(cand);
      if (wn) { lemma = cand; form = f; break; }
    }
  }
  if (!wn && !glossary) return null;
  // "running" is a WordNet entry itself, but it is also a form of "run": point to it.
  let also = null;
  if (lemma === word && !glossary) {
    for (const [cand, f] of candidates(word)) {
      if (cand !== word && (await wordnet(cand))) { also = { lemma: cand, form: f }; break; }
    }
  }
  // For grammar words WordNet only has odd noun senses (e.g. "a" = ampere); keep them last and few.
  if (glossary && wn) wn = wn.slice(0, 2);
  return { word, lemma, form, also, glossary, wordnet: wn };
}
