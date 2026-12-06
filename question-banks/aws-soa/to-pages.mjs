// Convert the reviewed trilingual import into the site's editable page data.
import { readFile, writeFile } from 'node:fs/promises';

const input = process.argv[2];
if (!input) throw new Error('Usage: node question-banks/aws-soa/to-pages.mjs <translated-questions.json>');
const questions = JSON.parse(await readFile(input, 'utf8'));
const title = 'AWS SOA-C03 · CloudOps Engineer';
const languageTags = { en: 'en', zh: 'zh-CN', ja: 'ja' };
const escape = text => text.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]));

function paragraphs(field, number) {
  return Object.entries(languageTags).map(([language, tag]) => {
    const text = field[language];
    if (typeof text !== 'string' || !text.trim()) throw new Error(`Missing ${language} text for Q${number}`);
    return `<p class="${language} i18n-noloc" lang="${tag}">${escape(text).replace(/\r?\n/g, '<br>')}</p>`;
  }).join('');
}

if (questions.length !== 219 || !questions.every((question, i) => question.number === i + 1)) {
  throw new Error('Expected questions 1–219 in the source order');
}
const papers = [];
const cards = [];
for (const start of [1, 51, 101, 151, 201]) {
  const batch = questions.slice(start - 1, start + 49);
  const part = String(papers.length + 1).padStart(2, '0');
  const label = `SOA-C03 · ${start}–${batch.at(-1).number}`;
  const file = `part${part}.html`;
  const storage = `aws:soa:${part}`;
  cards.push(`<a class="card" href="${file}" data-quiz-key="${storage}" data-quiz-total="${batch.length}"><div class="n">${label}</div><div class="pg"><i></i><span>未开始</span></div></a>`);
  papers.push({
    path: `aws-soa/${file}`,
    layout: `soa-paper-${batch.length}`,
    content: {
      'title.0': `AWS ${label}`,
      'h1.1': `AWS ${label}`,
      'p.2': '英文原题与中日文翻译，含单选、多选及参考解析。',
      'h3.3': '本份成绩',
      'table.4': [
        ['已作答', 'done', 0], ['答对', 'ok', 0], ['答错', 'bad', 0],
        ['未作答', 'left', 0], ['用时', 'time', '—'],
      ].map(([name, id, value]) => `<tr><td>${name}</td><td id="rp-${id}">${value}</td></tr>`).join('\n'),
      'script.0.KEY': `quiz:${storage}`,
      'script.1.TOTAL': String(batch.length),
      'script.2.REL': '../',
    },
    questions: batch.map(({ number, category, answer, question, options, explanation }, i) => {
      const allowed = options.map(option => option.letter).join('');
      if (!['ABCD', 'ABCDE', 'ABCDEF'].includes(allowed) || !answer.length ||
          new Set(answer).size !== answer.length || !answer.every(letter => allowed.includes(letter))) {
        throw new Error(`Invalid choices or key for Q${number}`);
      }
      const select = answer.length > 1 ? `<span class="badge">Select ${answer.length}</span>` : '';
      return {
        id: `q${i + 1}`, number: String(i + 1), answer: answer.join(','), kind: '',
        layout: options.length === 4 ? 'question-3e46fad86092fd4129c5' : `soa-question-${options.length}`,
        content: {
          qhead: `<span class="qno">Question ${i + 1}</span><span class="badge i18n-noloc" title="${escape(category)}">SOA #${String(number).padStart(3, '0')}</span>${select}`,
          stem: paragraphs(question, number),
          expl: paragraphs(explanation, number),
        },
        choices: options.map(option => ({
          letter: option.letter, layout: 'choice-c7c7ed2d90f1ba3c1f47',
          content: { 'text.0': paragraphs(option, number) },
        })),
        answerLabels: {},
      };
    }),
  });
}

const index = {
  path: 'aws-soa/index.html',
  layout: 'aib-index',
  content: {
    'title.0': title,
    'h1.1': title,
    'p.2': '219 道练习题 · 英文原题 · 中文与日文翻译',
    'script.0.REL': '../',
    resources: [
      '<div class="random-entry"><strong>随机练习与考试</strong><div class="aws-random-actions"><a href="../random.html?pool=aws-soa&amp;size=50">随机考试 50 题</a><a href="../random.html?pool=aws-soa&amp;size=10">随机刷 10 题</a></div></div>',
      `<div class="grp">${cards.join('\n')}</div>`,
      '<div class="note"><p>题目来源：ExamsVCE · 经授权转载与翻译</p><p><a href="https://docs.aws.amazon.com/ja_jp/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html">AWS 日文考试指南</a></p></div>',
    ].join('\n'),
  },
  questions: [],
};
await writeFile(new URL('./pages.json', import.meta.url), JSON.stringify([index, ...papers], null, 2) + '\n');
