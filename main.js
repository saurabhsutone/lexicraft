import './style.css';
import { warmUp, check, applyChoices } from './checker.js';
import { explain, ruleTitle } from './explanations.js';
import { lookup, normalise } from './dictionary.js';

const STORAGE_KEY = 'grammar-check-history-v2'; // v2: issues carry rule names

const $ = (id) => document.getElementById(id);
const chat = $('chat');
const input = $('input');
const checkBtn = $('check');
const statusEl = $('status');

/** @type {{id:number, text:string, issues:any[]}[]} */
let history = load();
let ready = false;

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}

function setStatus(text, kind = '') {
  statusEl.textContent = text;
  statusEl.className = `status ${kind}`;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c != null) node.append(c);
  }
  return node;
}

function correctedText(entry) {
  return applyChoices(entry.text, entry.issues).map((s) => s.text).join('');
}

/** Original text with each issue underlined and numbered. */
function renderOriginal(entry) {
  const chars = Array.from(entry.text);
  const out = [];
  let pos = 0;
  entry.issues.forEach((issue, i) => {
    if (issue.start < pos) return; // overlapping issue: listed below, not underlined twice
    out.push(chars.slice(pos, issue.start).join(''));
    const cls = `issue ${issue.choice === -1 ? 'ignored' : ''}`;
    out.push(
      el('mark', { class: cls, title: issue.message },
        chars.slice(issue.start, issue.end).join('') || ' ',
        el('sup', {}, String(i + 1)))
    );
    pos = issue.end;
  });
  out.push(chars.slice(pos).join(''));
  return out;
}

function renderCorrected(entry) {
  return applyChoices(entry.text, entry.issues).map((seg) => {
    if (!seg.changed) return seg.text;
    return el('ins', { title: seg.removed != null ? `was: “${seg.removed}”` : 'inserted' },
      seg.text || '∅');
  });
}

function renderIssue(entry, issue, i) {
  const pick = (choice) => () => {
    issue.choice = choice;
    save();
    rerender(entry);
    secondPass(entry);
  };
  const buttons = issue.suggestions.map((s, si) => {
    const label =
      s.kind === 'remove' ? `Remove “${issue.problem}”` :
      s.kind === 'insertAfter' ? `Insert “${s.text}”` :
      `→ ${s.text}`;
    return el('button', {
      type: 'button',
      class: `chip ${issue.choice === si ? 'on' : ''}`,
      'aria-pressed': String(issue.choice === si),
      onclick: pick(si),
    }, label);
  });
  buttons.push(el('button', {
    type: 'button',
    class: `chip ignore ${issue.choice === -1 ? 'on' : ''}`,
    'aria-pressed': String(issue.choice === -1),
    onclick: pick(-1),
  }, 'Ignore'));

  const why = explain(issue, entry.text);
  const fix = issue.suggestions[0]?.text?.trim();

  return el('li', { class: issue.choice === -1 ? 'ignored' : '' },
    el('div', { class: 'issue-head' },
      el('span', { class: 'num' }, String(i + 1)),
      el('span', { class: 'kind' }, issue.kind),
      el('q', {}, issue.problem)),
    el('p', { class: 'msg' }, fmt(issue.message)),
    issue.suggestions.length ? null : el('p', { class: 'hint' }, 'No automatic fix — review manually.'),
    el('div', { class: 'chips' }, buttons),
    why.length || issue.rule
      ? el('details', { class: 'why', open: '' },
        el('summary', {}, 'Why is this wrong?'),
        why.length ? el('ul', {}, why.map((s) => el('li', {}, fmt(s)))) : null,
        issue.rule
          ? el('p', { class: 'rule' }, 'Harper rule: ', el('b', {}, ruleTitle(issue.rule)),
            issue.ruleDescription ? [' — ', ...fmt(issue.ruleDescription)] : null)
          : null)
      : null,
    meaningsBlock(issue.problem, fix));
}

/** Render `code` spans from Harper's markdown-ish messages. */
function fmt(str) {
  return String(str).split(/`([^`]+)`/).map((part, i) => (i % 2 ? el('code', {}, part) : part));
}

/** "Meanings" box comparing the flagged word with the suggested word. */
function meaningsBlock(problem, fix) {
  // Compare only the words that differ: "could of" vs "could have" -> "of" vs "have".
  let a = (problem ?? '').trim().split(/\s+/), b = (fix ?? '').trim().split(/\s+/);
  while (a.length > 1 && b.length > 1 && a[0].toLowerCase() === b[0].toLowerCase()) { a.shift(); b.shift(); }
  while (a.length > 1 && b.length > 1 && a.at(-1).toLowerCase() === b.at(-1).toLowerCase()) { a.pop(); b.pop(); }
  const words = [];
  for (const w of [a.join(' '), b.join(' ')]) {
    if (w && /[a-z]/i.test(w) && w.split(' ').length === 1 && !words.some((x) => x.toLowerCase() === w.toLowerCase())) words.push(w);
  }
  const sameWord = fix && problem.trim().toLowerCase() === fix.trim().toLowerCase(); // "i" -> "I": nothing to compare
  if (!words.length || sameWord) return null;
  const body = el('div', { class: 'meanings' }, el('p', { class: 'hint' }, 'Looking up…'));
  Promise.all(words.map(lookup)).then((results) => {
    body.replaceChildren(...results.map((r, i) => el('div', { class: 'meaning' },
      el('button', { type: 'button', class: 'linkish', onclick: () => openDictionary(words[i]) }, words[i]),
      r ? defLines(r, 2) : el('p', { class: 'hint' }, 'Not in the dictionary (likely a misspelling).'))));
  });
  return el('details', { class: 'why', open: '' },
    el('summary', {}, words.length > 1 ? `Dictionary: “${words[0]}” vs “${words[1]}”` : `Dictionary: “${words[0]}”`),
    body);
}

/** Compact definition lines for a lookup result. */
function defLines(r, max) {
  // For grammar words the glossary is the relevant meaning; WordNet's senses (e.g. "a" = ångström) only add noise here.
  const senses = (r.glossary ?? r.wordnet ?? []).slice(0, max);
  return [
    r.form ? el('p', { class: 'form' }, `${r.form} of `, el('b', {}, r.lemma)) : null,
    ...senses.map((s) => el('p', { class: 'def' }, el('i', {}, s.p), ' ', s.d, s.n ? el('span', { class: 'note' }, ` ${s.n}`) : null)),
  ];
}

/* ---------- Dictionary panel ---------- */
const dict = $('dict');
const dictInput = $('dict-input');
const dictResult = $('dict-result');

async function openDictionary(word) {
  dict.hidden = false;
  document.body.classList.add('dict-open');
  if (word != null) dictInput.value = word;
  const q = dictInput.value;
  if (!normalise(q)) {
    dictResult.replaceChildren(el('p', { class: 'hint' }, 'Type a word, or click any word in the conversation.'));
    dictInput.focus();
    return;
  }
  dictResult.replaceChildren(el('p', { class: 'hint' }, 'Looking up…'));
  const r = await lookup(q);
  if (dictInput.value !== q) return; // a newer lookup started
  if (!r) {
    dictResult.replaceChildren(el('p', { class: 'hint' }, `“${q}” is not in the offline dictionary.`));
    return;
  }
  const section = (title, senses, cls) => senses?.length
    ? el('section', { class: `senses ${cls}` }, el('h3', {}, title),
      el('ol', {}, senses.map((s) => el('li', {},
        el('i', { class: 'pos' }, s.p), ' ', s.d,
        s.n ? el('p', { class: 'note' }, s.n) : null,
        s.e?.length ? el('p', { class: 'ex' }, s.e.map((x) => `“${x}”`).join('  ·  ')) : null,
        s.s?.length ? el('p', { class: 'syn' }, 'Synonyms: ',
          s.s.map((w, k) => [k ? ', ' : '', el('button', { type: 'button', class: 'linkish', onclick: () => openDictionary(w) }, w)])) : null))))
    : null;
  dictResult.replaceChildren(...[
    el('h2', { class: 'headword' }, r.word),
    r.form ? el('p', { class: 'form' }, `${r.form} of `,
      el('button', { type: 'button', class: 'linkish', onclick: () => openDictionary(r.lemma) }, r.lemma)) : null,
    r.also ? el('p', { class: 'form' }, `May also be the ${r.also.form} of `,
      el('button', { type: 'button', class: 'linkish', onclick: () => openDictionary(r.also.lemma) }, r.also.lemma)) : null,
    section('Grammar word', r.glossary, 'gloss'),
    section(r.glossary ? 'Other senses (WordNet)' : 'Meanings (WordNet)', r.wordnet, 'wn'),
  ].filter(Boolean));
}

function closeDictionary() {
  dict.hidden = true;
  document.body.classList.remove('dict-open');
}

$('dict-open').addEventListener('click', () => (dict.hidden ? openDictionary() : closeDictionary()));
$('dict-close').addEventListener('click', closeDictionary);
$('dict-form').addEventListener('submit', (e) => { e.preventDefault(); openDictionary(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dict.hidden) closeDictionary(); });

/** Click any word in the conversation text to look it up. */
chat.addEventListener('click', (e) => {
  if (!e.target.closest('.bubble.user, .text') || window.getSelection()?.toString()) return;
  const pos = document.caretPositionFromPoint?.(e.clientX, e.clientY)
    ?? (() => { const r = document.caretRangeFromPoint?.(e.clientX, e.clientY); return r && { offsetNode: r.startContainer, offset: r.startOffset }; })();
  const node = pos?.offsetNode;
  if (!node || node.nodeType !== Node.TEXT_NODE) return;
  const s = node.textContent;
  let a = pos.offset, b = pos.offset;
  const isWord = (c) => /[A-Za-z'’-]/.test(c ?? '');
  while (a > 0 && isWord(s[a - 1])) a--;
  while (b < s.length && isWord(s[b])) b++;
  const word = s.slice(a, b).replace(/^['’-]+|['’-]+$/g, '');
  if (word) openDictionary(word);
});

function renderEntry(entry) {
  const n = entry.issues.length;
  const copyBtn = el('button', { type: 'button', class: 'btn small' }, 'Copy corrected text');
  copyBtn.addEventListener('click', async () => {
    const text = correctedText(entry);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for browsers that block the async clipboard API.
      const ta = el('textarea', {}, text);
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    copyBtn.textContent = 'Copied ✓';
    setTimeout(() => (copyBtn.textContent = 'Copy corrected text'), 1500);
  });
  const recheckBtn = el('button', {
    type: 'button',
    class: 'btn small ghost',
    onclick: () => { input.value = correctedText(entry); input.focus(); },
  }, 'Edit & re-check');

  return el('section', { class: 'entry', 'data-id': String(entry.id) },
    el('div', { class: 'bubble user' }, entry.text),
    el('div', { class: 'bubble bot' },
      n === 0
        ? el('p', { class: 'ok' }, '✓ No issues found by the rule set.')
        : [
          el('h2', {}, `${n} issue${n === 1 ? '' : 's'} found`),
          el('div', { class: 'label' }, 'Your text'),
          el('p', { class: 'text original' }, renderOriginal(entry)),
          el('ol', { class: 'issues' }, entry.issues.map((iss, i) => renderIssue(entry, iss, i))),
        ],
      el('div', { class: 'label' }, 'Corrected'),
      el('p', { class: 'text corrected' }, renderCorrected(entry)),
      entry.followUp
        ? el('p', { class: 'hint followup' },
          `A second pass on the corrected text finds ${entry.followUp} more issue${entry.followUp === 1 ? '' : 's'} — use “Edit & re-check”.`)
        : null,
      el('div', { class: 'actions' }, copyBtn, recheckBtn)));
}

/** Fixing one error can reveal another (e.g. "dont" → "don't" → "doesn't"), so lint the result again. */
async function secondPass(entry) {
  const corrected = correctedText(entry);
  const followUp = corrected === entry.text ? 0 : (await check(corrected)).length;
  if (followUp !== (entry.followUp ?? 0)) {
    entry.followUp = followUp;
    save();
    rerender(entry);
  }
}

function rerender(entry) {
  const old = chat.querySelector(`[data-id="${entry.id}"]`);
  if (old) old.replaceWith(renderEntry(entry));
}

function renderAll() {
  chat.querySelectorAll('.entry').forEach((n) => n.remove());
  $('empty').hidden = history.length > 0;
  for (const entry of history) chat.append(renderEntry(entry));
  chat.scrollTop = chat.scrollHeight;
}

async function onCheck(e) {
  e?.preventDefault();
  const text = input.value.trim();
  if (!text || !ready) return;
  checkBtn.disabled = true;
  setStatus('Checking…');
  try {
    const t0 = performance.now();
    const issues = await check(text);
    // Default: accept the first suggestion of every issue that has one.
    for (const iss of issues) iss.choice = iss.suggestions.length ? 0 : -1;
    const entry = { id: Date.now(), text, issues };
    history.push(entry);
    save();
    $('empty').hidden = true;
    chat.append(renderEntry(entry));
    chat.scrollTop = chat.scrollHeight;
    input.value = '';
    await secondPass(entry);
    setStatus(`Checked in ${Math.round(performance.now() - t0)} ms`, 'ok');
  } catch (err) {
    console.error(err);
    setStatus('Check failed — see console', 'err');
  } finally {
    checkBtn.disabled = false;
    input.focus();
  }
}

$('composer').addEventListener('submit', onCheck);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onCheck(e);
});
$('clear').addEventListener('click', () => {
  if (history.length && !confirm('Clear the whole conversation?')) return;
  history = [];
  save();
  renderAll();
  input.focus();
});

renderAll();
const t0 = performance.now();
warmUp()
  .then(() => {
    ready = true;
    checkBtn.disabled = false;
    setStatus(`Ready (loaded in ${Math.round(performance.now() - t0)} ms)`, 'ok');
    input.focus();
  })
  .catch((err) => {
    console.error(err);
    setStatus('Failed to load checker', 'err');
  });
