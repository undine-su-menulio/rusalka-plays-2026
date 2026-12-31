(async function () {
  'use strict';
  let assertions = 0;
  function check(condition, message) { assertions++; if (!condition) throw new Error(message); }
  const text = window.FebruaryText;
  const closing = /^[，。、；：？！）》」』】〕”’…,.!?;:)\]]/u;
  const opening = /[（［｛〈《「『【〔“‘(\[]$/u;
  try {
    const samples = ['中文没有空格也需要正确分页。', '他说：“请（先核实）再帮助。”',
      '中文与 English words、Mt 7:12 混排。', '帮助 e\u0301 与𠀀，不拆组合字符。',
      '中文\u00a0不可断开', '连续标点……以及括号《书名》。'];
    const narrative = await fetch('../games/february/editorial/narratives.zh.json').then(response => response.json());
    for (const story of narrative.stories) samples.push(story.title, story.situation,
      story.gospel_context, story.comment, ...Object.values(story.answers));
    for (const source of samples) {
      const { units, separator } = text.segments(source);
      check(units.join(separator) === text.format(source), 'Segmentation changed text');
      units.forEach((unit, index) => {
        if (index) check(!closing.test(unit), 'Orphan closing punctuation: ' + unit);
        if (index < units.length - 1) check(!opening.test(unit), 'Orphan opening punctuation: ' + unit);
        check(!/^\p{M}/u.test(unit), 'Detached combining mark');
        check(!/^[\uDC00-\uDFFF]/u.test(unit), 'Detached surrogate');
      });
      for (const width of [8, 20, 40]) {
        const lines = text.wrap(source, value => [...value].length, width);
        check(lines.join(separator) === text.format(source), 'Wrapping changed text');
        check(lines.length > 0, 'Missing lines');
        check(lines.every(line => [...line].length <= width || units.includes(line)), 'Avoidable overflow');
      }
    }
    for (const source of ['В начале было слово и ещё одно слово.', 'A long English sentence with punctuation.',
      'Türkçe sözcükler ve boşluklar', 'Ελληνικές λέξεις και κενά', '', 'два  пробела']) {
      check(JSON.stringify(text.segments(source)) === JSON.stringify({ units: text.format(source).split(' '), separator: ' ' }),
        'Non-CJK segmentation changed');
      function legacy(width) {
        const lines = []; let line = '';
        for (const word of text.format(source).split(' ')) {
          if (line && (line + ' ' + word).length > width) { lines.push(line); line = word; }
          else line += (line ? ' ' : '') + word;
        }
        if (line) lines.push(line);
        return lines;
      }
      for (const width of [8, 20, 40]) check(JSON.stringify(text.wrap(source, value => value.length, width)) === JSON.stringify(legacy(width)),
        'Non-CJK export wrapping changed');
    }
    const long = '这是一段不含空格的很长的中文文字。'.repeat(50);
    check(text.wrap(long, value => value.length, 40).length > 20, 'CJK remained a single line');
    document.getElementById('results').textContent = `PASS: ${assertions} assertions; 100 Chinese stories and legacy wrapping`;
    window.testResults = { passed: true, assertions };
  } catch (error) {
    document.getElementById('results').textContent = 'FAIL: ' + error.stack;
    window.testResults = { passed: false, assertions, error: error.message };
  }
})();
