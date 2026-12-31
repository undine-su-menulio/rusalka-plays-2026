(async () => {
  'use strict';
  let checks = 0, frame;
  const log = text => { document.getElementById('log').textContent += text + '\n'; };
  const check = (condition, label) => { checks++; if (!condition) throw new Error(label); };
  async function load(url) {
      frame?.remove();
      frame = document.createElement('iframe');
      frame.width = 1280; frame.height = 900;
      return MemoryFrame.load(frame, url);
  }
  try {
    const doc = await load('../index.html');
    await doc.fonts.ready;
    const cards = Array.from(doc.querySelectorAll('.month-card'));
    check(cards.length === 12, 'Twelve months');
    check(new Set(cards.map(a => a.href)).size === 12, 'Twelve distinct game links');
    check(doc.querySelector('h1').textContent.replace(/\s+/g, ' ') === '2026 год Русалки с Луны', 'Requested main title');
    check(doc.querySelector('.subtitle').textContent === 'Проведи год с Марией Казаковой', 'Requested subtitle');
    for (const [width, columns] of [[280,2],[320,2],[390,2],[640,2],[768,3],[1024,4],[1280,4],[1920,4]]) {
      frame.width = width;
      void doc.documentElement.offsetWidth;
      check(doc.documentElement.scrollWidth <= width + 1, `No horizontal overflow at ${width}`);
      const grid = frame.contentWindow.getComputedStyle(doc.querySelector('.calendar-grid'));
      check(grid.gridTemplateColumns.split(' ').length === columns, `Expected ${columns} columns at ${width}`);
      for (const card of cards) {
        const box = card.getBoundingClientRect();
        check(box.left >= 0 && box.right <= width && box.width > 0, `Card fits at ${width}`);
        const caption = card.querySelector('h3');
        check(caption.scrollWidth <= caption.clientWidth + 1, `Title fits at ${width}`);
        check(frame.contentWindow.getComputedStyle(card).boxShadow !== 'none', 'Cards have depth');
      }
    }
    frame.width = 1280;
    for (const image of doc.querySelectorAll('.card-scene img')) {
      image.loading = 'eager';
      if (!image.complete) await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
      check(image.naturalWidth > 0, `Cover loads: ${image.src}`);
    }
    check(doc.querySelector('.page-footer').textContent.includes('Мария Казакова'), 'Shared footer author');
    check(doc.querySelector('a[href="mailto:marikasakowa@gmail.com"]') && doc.querySelector('a[href="https://t.me/oilunem"]'), 'Shared footer contacts');
    const paths = cards.map(a => a.href);
    for (const [language, path] of [['ru','index.html'],['en','index.en.html'],['el','index.el.html'],['tr','index.tr.html'],['zh','index.zh.html']]) {
      const home = await load('../' + path);
      await home.fonts.ready;
      check(home.documentElement.lang === language, `Document language: ${language}`);
      if(language==='tr')check(home.querySelector('.title-copy').innerHTML.split(/<br\s*\/?>/).map(line=>line.trim()).join('|')==='Ay’daki Su|Perisi’nin Yılı','Turkish title has the requested two lines');
      if(language==='zh')check(home.querySelector('.subtitle').textContent.includes('明月（Maria Kazakova）'),'Chinese homepage author');
      check(home.querySelectorAll('.language-switch a').length === 5, `Five language links: ${language}`);
      check(home.querySelector('.language-switch [aria-current="page"]').hreflang === language, `Current language: ${language}`);
      check(home.querySelectorAll('.game-description').length === 12, `Twelve descriptions: ${language}`);
      for (const [width,columns] of [[280,2],[320,2],[390,2],[640,2],[768,3],[1024,4],[1280,4],[1920,4]]) {
        frame.width = width; void home.documentElement.offsetWidth;
        if(language==='tr') {
          const title=home.querySelector('.title-copy'),style=frame.contentWindow.getComputedStyle(title);
          check(title.getBoundingClientRect().height<=2*parseFloat(style.lineHeight)+1,`Turkish title stays on two lines at ${width}`);
        }
        const decemberCover=home.querySelector('.month-card[href^="games/december/index.html"] .card-scene img');
        check(frame.contentWindow.getComputedStyle(decemberCover).objectPosition==='50% 85%',`December promenade crop survives language query: ${language} at ${width}`);
        check(home.documentElement.scrollWidth <= width + 1, `No overflow: ${language} at ${width}`);
        for (const a of home.querySelectorAll('.month-card')) {
          const title = a.querySelector('h3'), description = a.querySelector('.game-description');
          check(description.scrollWidth <= description.clientWidth + 1, `Description fits: ${language} at ${width}`);
          check(parseFloat(frame.contentWindow.getComputedStyle(description).fontSize) < parseFloat(frame.contentWindow.getComputedStyle(title).fontSize), `Description is smaller: ${language} at ${width}`);
        }
        for (const link of home.querySelectorAll('.language-switch a')) {
          const box = link.getBoundingClientRect();
          check(box.left >= 0 && box.right <= width + 1, `Language switch fits: ${language} at ${width}`);
        }
      }
      check(Array.from(home.querySelectorAll('.month-card')).every((a,i) => new URL(a.href).pathname === new URL(paths[i]).pathname), `Game destinations unchanged: ${language}`);
      for(const month of ['february','september']) {
        const card = home.querySelector(`.month-card[href^="games/${month}/index.html"]`);
        check(card && new URL(card.href).searchParams.get('lang') === language, `${month} receives homepage language: ${language}`);
      }
      for(const a of home.querySelectorAll('.month-card')) {
        const url=new URL(a.href);
        if(url.searchParams.has('lang')) check(url.searchParams.get('lang')===language, `Game receives homepage language: ${language}`);
      }
      log(`PASS: ${language}, 12 descriptions, language switch and eight responsive widths.`);
    }
    for (const url of paths) {
      const game = await load(url);
      const brand = game.querySelector('a.brand');
      check(brand && brand.href === new URL('../index.html', location.href).href, `Return to calendar: ${url}`);
      check(game.querySelector('h1'), `Game welcome exists: ${url}`);
      log(`PASS: ${game.title}`);
    }
    log(`PASS: ${checks} assertions; 12 game entry pages; eight viewport widths.`);
    document.getElementById('status').textContent = 'All tests passed.';
  } catch (error) {
    log(error.stack || String(error));
    document.getElementById('status').textContent = 'FAILED';
  } finally { frame?.remove(); }
})();
