import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const load = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('SOA includes all 219 source numbers and trilingual stems, choices and explanations', async () => {
  const pages = JSON.parse(await load('question-banks/aws-soa/pages.json'));
  assert.deepEqual(pages.map(page => page.questions.length), [0, 50, 50, 50, 50, 19]);
  const questions = pages.flatMap(page => page.questions);
  assert.equal(questions.filter(question => question.answer.includes(',')).length, 18);
  for (const [index, q] of questions.entries()) {
    const sourceNumber = String(index + 1).padStart(3, '0');
    assert.ok(q.content.qhead.includes('SOA #' + sourceNumber));
    const options = q.choices.map(choice => choice.letter).join('');
    assert.ok(['ABCD', 'ABCDE', 'ABCDEF'].includes(options));
    const key = q.answer.split(',');
    assert.equal(new Set(key).size, key.length);
    assert.ok(key.every(letter => options.includes(letter)));
    for (const html of [q.content.stem, ...q.choices.map(choice => choice.content['text.0']), q.content.expl]) {
      const langs = [...html.matchAll(/<p class="(?:en|zh|ja) i18n-noloc" lang="([^"]+)">[^<]/g)];
      assert.deepEqual(langs.map(match => match[1]), ['en', 'zh-CN', 'ja'], sourceNumber);
    }
  }
});
