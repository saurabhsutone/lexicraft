// Thin wrapper around Harper (rule-based grammar checker compiled to WebAssembly).
// Everything runs in this browser tab; the .wasm file is served by the local Vite server.
import { LocalLinter, Dialect, SuggestionKind } from 'harper.js';
import { binary } from 'harper.js/binary';

const linter = new LocalLinter({ binary, dialect: Dialect.American });

/** Load and compile the WebAssembly module ahead of the first check. */
export function warmUp() {
  return linter.setup();
}

const KIND = {
  [SuggestionKind.Replace]: 'replace',
  [SuggestionKind.Remove]: 'remove',
  [SuggestionKind.InsertAfter]: 'insertAfter',
};

/**
 * Check `text` and return plain, serialisable issues.
 * Spans are in Unicode code points (Harper counts chars, not UTF-16 units).
 */
let descriptions;
async function ruleDescriptions() {
  descriptions ??= await linter.getLintDescriptions();
  return descriptions;
}

export async function check(text) {
  const [organized, desc] = await Promise.all([
    linter.organizedLints(text, { language: 'plaintext' }),
    ruleDescriptions(),
  ]);
  const lints = Object.entries(organized).flatMap(([rule, list]) => list.map((lint) => ({ rule, lint })));
  const issues = lints.map(({ rule, lint }) => {
    const span = lint.span();
    const issue = {
      start: span.start,
      end: span.end,
      problem: lint.get_problem_text(),
      rule,
      ruleDescription: desc[rule] ?? '',
      kindKey: lint.lint_kind(),
      kind: lint.lint_kind_pretty(),
      message: lint.message(),
      suggestions: dedupe(lint.suggestions().map((s) => ({
        kind: KIND[s.kind()] ?? 'replace',
        text: s.get_replacement_text(),
      }))),
    };
    lint.free();
    return issue;
  });
  return issues.sort((a, b) => a.start - b.start);
}

function dedupe(suggestions) {
  const seen = new Set();
  return suggestions.filter((s) => {
    // Harper sometimes offers the same word twice, once with a trailing space.
    const key = `${s.kind}:${s.text.trim()}`;
    return seen.has(key) ? false : seen.add(key);
  });
}

/**
 * Build the corrected text from the original and the issues the user kept.
 * `choice` on each issue is the index of the chosen suggestion, or -1 if ignored.
 * Returns segments so the UI can highlight what changed.
 */
export function applyChoices(text, issues) {
  const chars = Array.from(text);
  const segments = [];
  let pos = 0;
  for (const issue of issues) {
    const s = issue.suggestions[issue.choice];
    if (!s || issue.start < pos) continue; // ignored, or overlaps an earlier fix
    segments.push({ text: chars.slice(pos, issue.start).join('') });
    const problem = chars.slice(issue.start, issue.end).join('');
    if (s.kind === 'remove') {
      segments.push({ text: '', changed: true, removed: problem });
    } else if (s.kind === 'insertAfter') {
      segments.push({ text: problem });
      segments.push({ text: s.text, changed: true });
    } else {
      segments.push({ text: s.text, changed: true, removed: problem });
    }
    pos = issue.end;
  }
  segments.push({ text: chars.slice(pos).join('') });
  return segments;
}
