/* Visual fixtures only. Install memory storage before any game/preferences script. */
(async () => {
  'use strict';
  const frame = document.querySelector('iframe');
  const html = await (await fetch('../index.html', {cache: 'no-store'})).text();
  const base = new URL('../index.html', location.href).href;
  const key = 'september-right-to-points-v1';
  const bank = SeptemberCases;
  const paint = win => new Promise(resolve => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
  async function show(view = 'long', language = 'en', width = 1280) {
    const ids = [72, 96, 99, 62, 69];
    const finished = ['end', 'review', 'zero-end', 'perfect-end'].includes(view);
    const deltas = view === 'zero-end' ? [0, 0, 0, 0, 0] : view === 'perfect-end' ? [2, 2, 2, 2, 2] : [-2, 0, 2, 2, 2];
    const round = {version: 1, ids, orders: ids.map(() => [0, 1, 2]),
      portraits: ids.map(id => bank.find(item => item.id === id).portraits[0]),
      answers: finished ? ids.map((id, index) => bank.find(item => item.id === id).choices.find(choice => choice.delta === deltas[index]).id) : [],
      index: finished ? 5 : 0, shown: finished ? ids : [72]};
    const values = new Map([
      ['calendar-language-v1', language],
      [key, JSON.stringify({version: 1, dataRevision: 1, round, best: 10, seen: round.shown})],
      ['september-catalog-progress-v1', JSON.stringify({version: 1, completed: [72]})]
    ]);
    window.SeptemberFixture = {values, deny: false};
    frame.width = width; frame.height = width < 640 ? 844 : 900;
    await new Promise(resolve => {
      frame.onload = () => { if (frame.contentWindow.SeptemberI18n) resolve(); };
      frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script src="tests/integration-fixture.js?v=1"><\/script>`);
    });
    const win = frame.contentWindow, doc = frame.contentDocument;
    const click = id => doc.getElementById(id).click();
    const content = win.SeptemberI18n.content;
    if (finished) {
      click('continue');
      if (view === 'review') click('review-toggle');
    } else if (['catalog', 'search', 'empty', 'reset', 'long'].includes(view)) {
      click('catalog-open');
      if (view === 'reset') click('catalog-reset');
      else if (view === 'long') {
        const longest = bank.slice().sort((a, b) => b.uncredited.reduce((n, _, i) => n + content.field(b.id, 'uncredited', i).length, 0) -
          a.uncredited.reduce((n, _, i) => n + content.field(a.id, 'uncredited', i).length, 0))[0];
        doc.querySelector(`[data-case-id="${longest.id}"]`).click();
        click('uncredited-tab'); click('rules-tab');
      } else if (view === 'catalog') {
        const groups = [...doc.querySelectorAll('.catalog-group:not([hidden])')];
        groups[0].open = true;
      } else {
        const search = doc.getElementById('catalog-search');
        search.value = view === 'empty' ? 'xyz-no-such-case-000' : content.field(72, 'name');
        search.dispatchEvent(new win.Event('input'));
      }
    } else if (view === 'new-day') click('start');
    else {
      click('continue');
      if (view === 'pause') click('pause');
      else if (view === 'rules') click('play-rules');
      else {
        const delta = {positive: 2, neutral: 0, negative: -2}[view];
        if (delta === undefined) throw Error('Unknown visual state: ' + view);
        const choice = bank.find(item => item.id === 72).choices.find(choice => choice.delta === delta);
        doc.querySelector(`[data-choice-id="${choice.id}"]`).click();
        doc.querySelector('.selected-argument').open = true;
      }
    }
    await doc.fonts.ready; await paint(win);
    if (view !== 'review') win.scrollTo(0, 0);
    window.scrollTo(0, 0);
    const close = doc.querySelector('dialog[open] .dialog-close');
    const overlapsClose = close && [...doc.querySelectorAll('dialog[open] .languages button')].some(button => {
      const a = close.getBoundingClientRect(), b = button.getBoundingClientRect();
      return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    });
    const result = {view, language, width, case: doc.getElementById('case-number').textContent,
      overflow: doc.documentElement.scrollWidth > width + 1, errors: win.SeptemberStats.errors,
      missing: win.SeptemberI18n.missing, overlapsClose: !!overlapsClose,
      dialog: doc.querySelector('dialog[open]')?.id || null};
    if (result.errors.length || result.missing.length || result.overflow || result.overlapsClose) throw Error(JSON.stringify(result));
    return result;
  }
  const query = new URLSearchParams(location.search);
  let queue = show(query.get('view') || 'long', query.get('lang') || 'en', Number(query.get('w')) || 1280);
  window.SeptemberVisual = Object.freeze({show(...args) {
    queue = queue.catch(() => {}).then(() => show(...args));
    return queue;
  }});
  await queue;
})();
