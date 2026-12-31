(async () => {
  'use strict';
  const log = document.getElementById('log');
  let checks = 0;
  const check = (value, message) => { checks++; if (!value) throw new Error(message); };
  let seed = 852174;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const f = FebruaryEngine, s = SeptemberEngine;
  const cards = FEBRUARY_DATA.cards, cases = SeptemberCases;
  const plain = text => text.replace(/\u00a0/g, ' ');
  function tracker(size) {
    let cycle = new Set(), count = 0;
    return id => {
      if (cycle.size === size) cycle = new Set();
      check(!cycle.has(id), `Global cycle repeats ${id} at display ${count}`);
      cycle.add(id); count++;
    };
  }
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const html = {};
  async function fixture(month, saved = {}, denied = false) {
    const base = new URL(`../games/${month}/`, location.href).href;
    html[month] ||= await (await fetch(base + 'index.html')).text();
    const setup = `window.testMemory = new Map(Object.entries(${JSON.stringify(saved)}));
      Object.defineProperty(window,'localStorage',{value:{
        getItem(key){${denied ? "throw new Error('Denied');" : 'return testMemory.get(key)||null;'}},
        setItem(key,value){${denied ? "throw new Error('Denied');" : 'testMemory.set(key,value);'}}}});
      window.testReady = new Promise(resolve => addEventListener('february-ready',resolve,{once:true}));`;
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    frame.srcdoc = html[month].replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
    await loaded;
    const win = frame.contentWindow, doc = frame.contentDocument;
    if (!win.testMemory) throw new Error('Storage isolation did not initialize; refusing to start the game fixture');
    if (month === 'february') await win.testReady;
    await doc.fonts.ready;
    return {win, doc, get: id => doc.getElementById(id), saved: () => Object.fromEntries(win.testMemory)};
  }
  try {
    // A theme may be exhausted while other themes still contain new stories.
    const exhaustedTheme = cards[0].theme;
    const exhaustedIds = cards.filter(card => card.theme === exhaustedTheme).map(card => card.id);
    for (let i = 0; i < 100; i++) {
      const round = f.chooseRound(cards, exhaustedIds, random);
      check(round.length === 5 && round.every(card => !exhaustedIds.includes(card.id)), 'February never falls back to an exhausted theme');
    }
    check(f.replacement(cards, cards[0], [cards[0].id], exhaustedIds, random) === null, 'Skip stops instead of recycling an exhausted theme');
    let seen = [], observe = tracker(cards.length);
    for (let game = 0; game < 250; game++) {
      const used = [];
      for (let question = 0; question < 5; question++) {
        let card = f.nextCard(cards, seen, used, random);
        check(card && !used.some(old => old.id === card.id), 'February round excludes answered and skipped stories');
        observe(card.id); used.push(card);
        seen = JSON.parse(JSON.stringify(f.remember(cards, seen, card.id)));
        if ((game + question) % 3 === 0) {
          const other = f.replacement(cards, card, used.map(item => item.id), seen, random);
          if (other) {
            check(!used.some(old => old.id === other.id), 'Skipped story does not return');
            observe(other.id); used.push(other);
            seen = f.remember(cards, seen, other.id);
          }
        }
      }
    }
    // Force a round to straddle a global cycle boundary.
    seen = cards.slice(0, -2).map(card => card.id);
    const boundary = f.chooseRound(cards, seen, random);
    check(boundary.slice(0, 2).every(card => !seen.includes(card.id)), 'February finishes the old cycle before starting the next');
    check(new Set(boundary.map(card => card.id)).size === 5, 'February boundary round has five unique stories');
    seen = []; observe = tracker(cases.length);
    for (let day = 0; day < 350; day++) {
      const round = s.createRound(cases, seen, random);
      check(new Set(round.ids).size === 5 && s.validRound(round, cases), 'September preserves five unique valid cases');
      check(round.shown.length === 0, 'Reserved cases are not already marked shown');
      // Abandon some days early, preserving only actual displays across reloads.
      const opened = day % 3 === 0 ? 1 : 5;
      for (const id of round.ids.slice(0, opened)) {
        observe(id);
        seen = JSON.parse(JSON.stringify(s.remember(cases, seen, id)));
      }
    }
    seen = cases.slice(0, -2).map(item => item.id);
    const lastDay = s.createRound(cases, seen, random);
    check(lastDay.ids.slice(0, 2).every(id => !seen.includes(id)), 'September orders final unseen cases before next-cycle cases');
    for (let i = 0; i < 3; i++) seen = s.remember(cases, seen, lastDay.ids[i]);
    check(seen.length === 1 && seen[0] === lastDay.ids[2], 'September retains the new-cycle prefix, not a full reset at next day');
    log.textContent = 'PASS: pure engines, many cycles, skips, partial days and collection boundaries.\n';

    // Real February UI, isolated persisted history, including reload and skips.
    let ui = await fixture('february');
    let actualSeen = new Set(), trip = new Set();
    function februaryDisplay() {
      const card = cards.find(item => item.title === plain(ui.get('story-title').textContent));
      check(Boolean(card), 'February displays an authored card');
      if (actualSeen.size === cards.length) actualSeen.clear();
      check(!actualSeen.has(card.id) && !trip.has(card.id), 'Actual February UI respects global and round cycles');
      actualSeen.add(card.id); trip.add(card.id);
      const saved = JSON.parse(ui.win.testMemory.get('february-seen'));
      check(saved.includes(card.id), 'February persists the displayed story immediately');
      return card;
    }
    for (let game = 0; game < 23; game++) {
      ui.get('start').click(); trip = new Set();
      for (let question = 0; question < 5; question++) {
        const current = februaryDisplay();
        if (game % 4 === 0 && question === 0) {
          ui.get('skip').click();
          if (plain(ui.get('story-title').textContent) !== current.title) februaryDisplay();
        }
        if (!ui.get('read-answers').hidden) ui.get('read-answers').click();
        ui.doc.querySelector('.answer').click();
        let pages = 0;
        do {
          const more = ui.get('next').textContent === 'Продолжить →';
          ui.get('next').click();
          check(++pages < 50, 'February reflection pagination terminates');
          if (!more) break;
        } while (true);
      }
      check(!ui.get('finish-panel').hidden, 'February still finishes five answered stories');
      ui.get('home').click();
      if (game % 5 === 0) ui = await fixture('february', ui.saved());
    }
    // Returning home after one display must not consume four unread stories.
    ui = await fixture('february'); ui.get('start').click();
    check(JSON.parse(ui.win.testMemory.get('february-seen')).length === 1, 'February remembers one opened story, not five reserved stories');
    const firstFebruary = plain(ui.get('story-title').textContent);
    ui.get('pause').click(); ui.get('pause-home').click();
    ui = await fixture('february', ui.saved()); ui.get('start').click();
    check(plain(ui.get('story-title').textContent) !== firstFebruary, 'February preserves partial-trip history after reload');
    // Exhausted-theme migration from the previous history format.
    ui = await fixture('february', {'february-seen': JSON.stringify(exhaustedIds)});
    ui.get('start').click();
    check(!exhaustedIds.includes(cards.find(card => card.title === plain(ui.get('story-title').textContent)).id), 'February uses existing saved history without replaying exhausted themes');
    log.textContent += 'PASS: February real UI, over one full cycle, skips, reloads, partial trips and existing history.\n';

    const key = 'september-right-to-points-v1';
    ui = await fixture('september'); actualSeen = new Set();
    function septemberDisplay() {
      const value = JSON.parse(ui.win.testMemory.get(key));
      const id = value.round.ids[value.round.index];
      if (actualSeen.size === cases.length) actualSeen.clear();
      check(!actualSeen.has(id), 'Actual September UI never repeats before the complete collection');
      actualSeen.add(id);
      check(value.seen.includes(id) && value.round.shown.includes(id), 'September persists actual displays');
      return value;
    }
    for (let day = 0; day < 30; day++) {
      ui.get('start').click();
      if (ui.get('new-day').open) ui.get('new-day-confirm').click();
      let value = septemberDisplay();
      if (day === 0) {
        check(value.seen.length === 1, 'September does not consume four unopened cases');
        const snapshot = JSON.stringify(value);
        ui = await fixture('september', ui.saved()); ui.get('continue').click();
        check(JSON.stringify(JSON.parse(ui.win.testMemory.get(key))) === snapshot, 'Resume preserves exact case, progress and display history');
      }
      const opened = day % 4 === 0 ? 1 : 5;
      for (let position = 0; position < opened; position++) {
        if (position) value = septemberDisplay();
        ui.doc.querySelector('.choice').click();
        ui.get('next').click();
        if (position === opened - 1 && opened < 5) {
          // next opened one more case; count it before abandoning the day.
          septemberDisplay();
          ui.get('pause').click(); ui.get('leave').click();
        }
      }
      if (opened === 5) check(!ui.get('end').hidden, 'September still finishes a five-case day');
      if (day % 5 === 0) ui = await fixture('september', ui.saved());
    }
    const beforeCatalog = ui.win.testMemory.get(key);
    ui.get('catalog-open').click();
    ui.doc.querySelector('.catalog-case').click();
    check(ui.win.testMemory.get(key) === beforeCatalog, 'Explicit catalog practice keeps random-day history and progress independent');
    for (const month of ['february', 'september']) {
      ui = await fixture(month, {}, true); ui.get('start').click();
      check(!(month === 'february' ? ui.get('play-screen') : ui.get('play')).hidden, `${month} remains playable when storage is denied`);
    }
    log.textContent += `PASS: September real UI, over one full cycle, partial days, reload/continue, catalog isolation and denied storage.\nAll tests passed: ${checks} assertions.`;
  } catch (error) { log.textContent += `\nFAILED: ${error.stack}`; }
})();
