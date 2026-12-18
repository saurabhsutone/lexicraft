// Hand-written entries for grammar ("function") words. WordNet only covers nouns, verbs,
// adjectives and adverbs, so words like "their", "she", "has" or "don't" are missing there,
// yet they are the words most grammar errors are about.
// Shape: word -> [{ p: part of speech, d: definition, e?: examples, n?: usage note }]

const g = {};
const add = (words, p, d, e = [], n) => {
  for (const w of [].concat(words)) (g[w] ??= []).push({ p, d, e, ...(n ? { n } : {}) });
};

// Articles
add('a', 'indefinite article', 'Used before a singular countable noun that is not specific. Use "a" before a consonant SOUND.',
  ['a book', 'a university (sounds like "yoo")'], 'Choose a/an by the sound of the next word, not its spelling: an hour, a one-way street.');
add('an', 'indefinite article', 'Form of "a" used before a vowel SOUND.',
  ['an example', 'an apple', 'an hour (silent h)'], 'Choose a/an by sound: an MBA ("em-bee-ay"), a European ("yoo-").');
add('the', 'definite article', 'Used before a noun when the listener knows which one is meant.', ['the market we visited']);

// Subject pronouns
add('i', 'pronoun (1st person singular, subject)', 'The speaker. Always capitalized.', ['I have a book.'],
  'Takes "have", "do", "am"/"was": I have, I do, I am.');
add('you', 'pronoun (2nd person, subject/object)', 'The person or people being spoken to.', ['You are right.']);
add('he', 'pronoun (3rd person singular, subject)', 'A male person or animal already mentioned.', ['He goes to school.'],
  'Third person singular: present-tense verbs add -s/-es (he goes, he has, he does, he doesn\'t).');
add('she', 'pronoun (3rd person singular, subject)', 'A female person or animal already mentioned.', ['She likes apples.'],
  'Third person singular: present-tense verbs add -s/-es (she likes, she has, she does, she doesn\'t).');
add('it', 'pronoun (3rd person singular, subject/object)', 'A thing, animal or idea already mentioned.', ['It works.'],
  'Third person singular: it works, it has, it doesn\'t.');
add('we', 'pronoun (1st person plural, subject)', 'The speaker and others.', ['We have finished.']);
add('they', 'pronoun (3rd person plural, subject)', 'People or things already mentioned.', ['They are going home.'],
  'Plural: they are, they have, they do, they don\'t.');

// Object pronouns
add('me', 'pronoun (1st person, object)', 'Object form of "I".', ['Give it to me.'], 'Use "I" as the subject: "My friend and I went", not "Me and my friend went".');
add('him', 'pronoun (3rd person, object)', 'Object form of "he".', ['I saw him.']);
add('her', 'pronoun / possessive determiner', 'Object form of "she"; also "belonging to her".', ['I called her.', 'her book']);
add('us', 'pronoun (1st person plural, object)', 'Object form of "we".', ['Join us.']);
add('them', 'pronoun (3rd person plural, object)', 'Object form of "they".', ['I met them.']);

// Possessives and the classic confusables
add('my', 'possessive determiner', 'Belonging to me.', ['my house']);
add('your', 'possessive determiner', 'Belonging to you.', ['your book', 'Is this your car?'],
  'Not the same as "you\'re" (= you are): "You\'re welcome", "your welcome" is wrong.');
add("you're", 'contraction', 'Short for "you are".', ["You're welcome.", "You're late."], 'Test: if "you are" fits, write "you\'re".');
add('his', 'possessive determiner/pronoun', 'Belonging to him.', ['his car']);
add('its', 'possessive determiner', 'Belonging to it (no apostrophe).', ['The dog wagged its tail.'],
  'Possessive pronouns never take an apostrophe: its, his, hers, ours, theirs.');
add("it's", 'contraction', 'Short for "it is" or "it has".', ["It's raining.", "It's been a long day."], 'Test: if "it is"/"it has" fits, write "it\'s".');
add('our', 'possessive determiner', 'Belonging to us.', ['our team']);
add('their', 'possessive determiner', 'Belonging to them.', ['their house', 'They lost their keys.'],
  'Followed by a noun (their + thing). Compare: there = place, they\'re = they are.');
add('there', 'adverb / pronoun', 'In or at that place; also introduces a sentence ("there is/are").', ['Put it over there.', 'There is a problem.'],
  'Think "here/there" (place). Compare: their = belonging to them, they\'re = they are.');
add("they're", 'contraction', 'Short for "they are".', ["They're going home."], 'Test: if "they are" fits, write "they\'re".');
add('whose', 'possessive determiner/pronoun', 'Belonging to which person.', ['Whose bag is this?']);
add("who's", 'contraction', 'Short for "who is" or "who has".', ["Who's there?"]);
add('then', 'adverb', 'At that time; next.', ['We ate, then left.'], 'Compare "than", which is used in comparisons.');
add('than', 'conjunction / preposition', 'Introduces the second part of a comparison.', ['She is taller than me.']);
add('to', 'preposition / infinitive marker', 'Toward; also marks a verb\'s base form (to go).', ['Go to school.', 'I want to eat.'],
  'Compare: too = also / excessively, two = the number 2.');
add('too', 'adverb', 'Also; more than enough.', ['Me too.', 'It is too hot.']);
add('two', 'number', 'The number 2.', ['two apples']);
add('of', 'preposition', 'Belonging to; part of.', ['a cup of tea'],
  'After could/should/would/must, write "have" (could have), not "of": they only sound alike.');

// be / have / do
const verb = (forms, base, d, note) => add(forms, `verb (form of "${base}")`, d, [], note);
verb('be', 'be', 'Base form of the verb "be".');
verb('am', 'be', 'Present tense of "be" with "I".', 'I am.');
verb('is', 'be', 'Present tense of "be" with he/she/it and singular nouns.', 'She is, it is, the book is.');
verb('are', 'be', 'Present tense of "be" with you/we/they and plural nouns.', 'They are, we are.');
verb('was', 'be', 'Past tense of "be" with I/he/she/it.', 'I was, she was.');
verb('were', 'be', 'Past tense of "be" with you/we/they.', 'They were.');
verb('been', 'be', 'Past participle of "be", used after have/has/had.', 'I have been.');
verb('have', 'have', 'Present tense of "have" with I/you/we/they; also forms perfect tenses (have + past participle).',
  'I have gone, they have eaten. With he/she/it use "has".');
verb('has', 'have', 'Present tense of "have" with he/she/it and singular nouns.', 'She has gone. With I/you/we/they use "have".');
verb('had', 'have', 'Past tense and past participle of "have".');
verb('do', 'do', 'Present tense of "do" with I/you/we/they; also used to form questions and negatives.', 'I do, they don\'t.');
verb('does', 'do', 'Present tense of "do" with he/she/it.', 'She does, she doesn\'t.');
verb('did', 'do', 'Past tense of "do".');
add("don't", 'contraction', 'Short for "do not". Used with I/you/we/they.', ["I don't know.", "They don't like it."],
  'With he/she/it use "doesn\'t": she doesn\'t like apples.');
add("doesn't", 'contraction', 'Short for "does not". Used with he/she/it and singular nouns.', ["She doesn't like apples."]);
add("didn't", 'contraction', 'Short for "did not". Same form for every subject.', ["He didn't go."]);
add("isn't", 'contraction', 'Short for "is not".', ["It isn't ready."]);
add("aren't", 'contraction', 'Short for "are not".', ["They aren't here."]);
add("can't", 'contraction', 'Short for "cannot".', ["I can't swim."]);
add("won't", 'contraction', 'Short for "will not".', ["It won't work."]);
add("i'm", 'contraction', 'Short for "I am".', ["I'm ready."]);
add("we're", 'contraction', 'Short for "we are".', ["We're late."]);

// Common irregular verb forms (WordNet stores only the base form)
const irregular = {
  went: ['go', 'past tense'], gone: ['go', 'past participle'], goes: ['go', 'present, he/she/it'],
  saw: ['see', 'past tense'], seen: ['see', 'past participle'],
  did: ['do', 'past tense'], done: ['do', 'past participle'],
  ate: ['eat', 'past tense'], eaten: ['eat', 'past participle'],
  came: ['come', 'past tense'], took: ['take', 'past tense'], taken: ['take', 'past participle'],
  gave: ['give', 'past tense'], given: ['give', 'past participle'],
  wrote: ['write', 'past tense'], written: ['write', 'past participle'],
  knew: ['know', 'past tense'], known: ['know', 'past participle'],
  began: ['begin', 'past tense'], begun: ['begin', 'past participle'],
  ran: ['run', 'past tense'], spoke: ['speak', 'past tense'], spoken: ['speak', 'past participle'],
  broke: ['break', 'past tense'], broken: ['break', 'past participle'],
  chose: ['choose', 'past tense'], chosen: ['choose', 'past participle'],
  drove: ['drive', 'past tense'], driven: ['drive', 'past participle'],
  made: ['make', 'past tense / participle'], said: ['say', 'past tense / participle'],
  got: ['get', 'past tense / participle'], gotten: ['get', 'past participle (US)'],
  bought: ['buy', 'past tense / participle'], brought: ['bring', 'past tense / participle'],
  thought: ['think', 'past tense / participle'], taught: ['teach', 'past tense / participle'],
  found: ['find', 'past tense / participle'], left: ['leave', 'past tense / participle'],
  felt: ['feel', 'past tense / participle'], kept: ['keep', 'past tense / participle'],
  told: ['tell', 'past tense / participle'], sold: ['sell', 'past tense / participle'],
  men: ['man', 'plural'], women: ['woman', 'plural'], children: ['child', 'plural'],
  people: ['person', 'plural'], feet: ['foot', 'plural'], teeth: ['tooth', 'plural'], mice: ['mouse', 'plural'],
  better: ['good', 'comparative'], best: ['good', 'superlative'], worse: ['bad', 'comparative'], worst: ['bad', 'superlative'],
};

export const GLOSSARY = g;
export const IRREGULAR = irregular;
