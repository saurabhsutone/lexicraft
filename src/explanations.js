// Plain-English grammar explanations shown under each issue.
// Harper supplies a short message and a rule description; these add the "why".
// Written by hand for this app: rule-based, no AI.

const lc = (s) => (s ?? '').toLowerCase().replace(/[’‘]/g, "'");
const q = (s) => `“${s}”`;

function context(text, issue) {
  const chars = Array.from(text);
  const before = chars.slice(0, issue.start).join('').match(/([A-Za-z’']+)\W*$/);
  const after = chars.slice(issue.end).join('').match(/^\W*([A-Za-z’']+)/);
  return { prev: before?.[1] ?? '', next: after?.[1] ?? '' };
}

const PERSON = {
  i: 'first person singular', you: 'second person', we: 'first person plural', they: 'third person plural',
  he: 'third person singular', she: 'third person singular', it: 'third person singular',
};

// Groups of words that sound alike (or nearly) but mean different things.
const CONFUSABLES = [
  { words: ['their', 'there', "they're"], why: [
    `${q('their')} shows possession: belonging to them (their house).`,
    `${q('there')} is about place or existence (over there, there is…).`,
    `${q("they're")} is a contraction of “they are” (they're going).`,
    'Test: if you can say “they are”, write “they’re”. If it is followed by a thing they own, write “their”.',
  ] },
  { words: ['its', "it's"], why: [
    `${q("it's")} = “it is” or “it has”; the apostrophe marks missing letters.`,
    `${q('its')} = belonging to it. Possessive pronouns (its, his, hers, ours, theirs) never take an apostrophe.`,
  ] },
  { words: ['your', "you're"], why: [
    `${q("you're")} = “you are”. ${q('your')} = belonging to you.`,
    'Test: if “you are” fits, write “you’re” (You’re welcome).',
  ] },
  { words: ['whose', "who's"], why: [`${q("who's")} = “who is / who has”. ${q('whose')} asks or tells who owns something.`] },
  { words: ['to', 'too', 'two'], why: [
    `${q('to')}: direction or before a verb (go to school, to eat).`,
    `${q('too')}: also, or more than enough (too hot). ${q('two')}: the number 2.`,
  ] },
  { words: ['then', 'than'], why: [`${q('than')} compares (taller than). ${q('then')} is about time or sequence (and then…).`] },
  { words: ['a', 'an'], why: [] }, // handled by the AnA rule below
  { words: ['of', 'have'], why: [
    'After could, should, would, must, might, write “have”: could have, should have.',
    '“could’ve” sounds like “could of”, but “of” is a preposition, not a verb, so it is never correct there.',
  ] },
  { words: ['affect', 'effect'], why: [`Usually ${q('affect')} is the verb (it affects me) and ${q('effect')} is the noun (the effect on me).`] },
  { words: ['lose', 'loose'], why: [`${q('lose')} = fail to keep (lose a game). ${q('loose')} = not tight.`] },
];

function confusableWhy(problem, fix) {
  const a = lc(problem), b = lc(fix);
  const group = CONFUSABLES.find((c) => c.words.includes(a) && c.words.includes(b) && c.why.length);
  return group ? [`${q(problem)} and ${q(fix)} sound alike but are different words.`, ...group.why] : null;
}

const FINISHED_TIME = /\b(yesterday|ago|last (night|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|in (19|20)\d\d)\b/i;

/** Explanations for specific Harper rules. Each returns an array of sentences. */
const BY_RULE = {
  PronounVerbAgreement(issue, text, fix) {
    const { prev } = context(text, issue);
    const p = lc(prev);
    const out = [
      'Subject–verb agreement: in the present tense the verb must match its subject.',
      'He, she, it and singular nouns take the -s form: she likes, he goes, it has, she doesn’t.',
      'I, you, we and they take the base form: I have, they go, we don’t.',
    ];
    if (PERSON[p]) out.push(`Here the subject ${q(prev)} is ${PERSON[p]}, so ${q(issue.problem)} must be ${q(fix)}.`);
    return out;
  },
  SimplePastToPastParticiple(issue, text, fix) {
    const out = [
      'After have / has / had (perfect tenses) and after be (passive voice), English uses the past participle, not the simple past.',
      `For irregular verbs these are different words: go → went → gone, see → saw → seen, eat → ate → eaten. So ${q(issue.problem)} becomes ${q(fix || 'the participle')}.`,
    ];
    if (FINISHED_TIME.test(text)) {
      out.push('Note: this sentence also names a finished time (e.g. “yesterday”, “last week”, “… ago”). The present perfect (have/has + participle) is not used with finished times; the simple past usually reads better: “I went to the market yesterday.” (This note is the app’s own hint, not a Harper rule.)');
    }
    return out;
  },
  AnA(issue, text, fix) {
    const { next } = context(text, issue);
    return [
      'Use “a” before a consonant SOUND and “an” before a vowel SOUND.',
      `The next word ${q(next)} ${lc(fix) === 'an' ? 'starts with a vowel sound' : 'starts with a consonant sound'}, so it needs ${q(fix)}.`,
      'It is the sound that counts, not the letter: an hour, a university, an MBA.',
    ];
  },
  SpellCheck(issue, _text, fix, all) {
    const out = [`${q(issue.problem)} is not in the built-in English word list, so it is probably misspelled.`];
    if (!issue.problem.includes("'") && /['’]/.test(fix) && fix.replace(/['’]/g, '').toLowerCase() === lc(issue.problem)) {
      out.push(`It looks like a contraction with the apostrophe missing. The apostrophe replaces the dropped letters: ${q(fix)} = ${expandContraction(fix)}.`);
    } else if (all.length) {
      out.push(`Closest words in the dictionary: ${all.slice(0, 4).map(q).join(', ')}.`);
    }
    out.push('If it is a name or a technical term, choose Ignore.');
    return out;
  },
  RepeatedWords: () => ['The same word appears twice in a row, which is usually a typing slip. Remove one copy.'],
  CapitalizePersonalPronouns: () => ['The pronoun “I” (and I’m, I’ve, I’ll, I’d) is always written with a capital letter, wherever it appears in the sentence.'],
  ModalOf: (issue, text, fix) => confusableWhy('of', 'have'),
};

const CONTRACTIONS = {
  "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'cannot', "won't": 'will not',
  "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not', "haven't": 'have not',
  "hasn't": 'has not', "wouldn't": 'would not', "shouldn't": 'should not', "couldn't": 'could not',
  "it's": 'it is', "i'm": 'I am', "you're": 'you are', "they're": 'they are', "we're": 'we are',
};
const expandContraction = (w) => (CONTRACTIONS[lc(w)] ? `“${CONTRACTIONS[lc(w)]}”` : 'the full words');

/** General explanation per Harper lint kind, used when no specific rule text exists. */
const BY_KIND = {
  Agreement: 'Words that belong together must agree in number and person, e.g. a singular subject takes a singular verb (she runs), a plural subject a plural verb (they run).',
  BoundaryError: 'A word boundary is wrong: two words written as one, or one word split in two (e.g. “alot” → “a lot”, “any more” vs “anymore”).',
  Capitalization: 'Capital letters are required at the start of a sentence, for the pronoun “I”, and for proper nouns (names of people, places, days, months).',
  Eggcorn: 'This phrase is a common mishearing of a fixed expression; the words sound right but are not the standard idiom.',
  Enhancement: 'Not strictly an error, but the suggested wording is clearer or more standard.',
  Formatting: 'Spacing or formatting is off, e.g. a double space or a space before punctuation.',
  Grammar: 'The sentence breaks a grammar rule about how words combine (verb forms, word types, or word order).',
  Malapropism: 'A word was used in place of a similar-sounding word with a different meaning.',
  Miscellaneous: 'The wording does not follow standard English usage.',
  Nonstandard: 'This form is informal or nonstandard; in formal writing the standard form is preferred.',
  Punctuation: 'Punctuation (apostrophes, commas, periods, hyphens) is missing or misplaced. Apostrophes mark contractions (it’s = it is) and possession (Sam’s).',
  Readability: 'The text is hard to read, often because a sentence is very long. Consider splitting it.',
  Redundancy: 'Some words repeat meaning that is already there (e.g. “free gift”, “return back”). Remove the extra word.',
  Regionalism: 'This spelling or word belongs to a different variety of English than the one selected (American).',
  Repetition: 'A word is repeated unnecessarily.',
  Spelling: 'The word is not in the dictionary and is probably misspelled.',
  Style: 'A style suggestion: the text is correct, but the alternative is more concise or conventional.',
  Typo: 'This looks like a typing mistake.',
  Usage: 'This word or phrase is commonly misused in this context.',
  WordChoice: 'A different word fits this context; the current one has a different meaning or does not fit the construction.',
  WordOrder: 'The words are in an unusual order for English.',
};

/** Human-readable rule name: "PronounVerbAgreement" -> "Pronoun verb agreement". */
const RULE_NAMES = { AnA: 'A vs. an', TheirToTheyre: 'their → they’re', ThereToTheir: 'there → their', SpellCheck: 'Spell check' };
export function ruleTitle(rule) {
  if (!rule) return '';
  if (RULE_NAMES[rule]) return RULE_NAMES[rule];
  const words = (r) => r.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').toLowerCase();
  const m = rule.match(/^([A-Z][A-Za-z]*?[a-z])To([A-Z][A-Za-z]*)$/); // "SimplePastToPastParticiple"
  const s = m ? `${words(m[1])} → ${words(m[2])}` : words(rule);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Returns an array of explanation sentences for one issue. */
export function explain(issue, text) {
  const fix = issue.suggestions[0]?.text?.trim() ?? '';
  const alts = issue.suggestions.map((s) => s.text.trim()).filter(Boolean);
  const specific = BY_RULE[issue.rule]?.(issue, text, fix, alts) ?? confusableWhy(issue.problem, fix);
  if (specific?.length) return specific;
  const kind = issue.kindKey ?? '';
  return BY_KIND[kind] ? [BY_KIND[kind]] : [];
}
