/* Run await testFebruaryTypography() in the February browser page. */
async function testFebruaryTypography() {
  const assert = (value, label) => { if (!value) throw new Error(label); };
  const plain = text => text.replace(/\u00a0/g, ' ');
  const html = await (await fetch('index.html')).text();
  const base = new URL('./', location.href).href;
  const results = [];
  for (const [width, height] of [[320,568], [375,667], [797,838], [1024,600], [1280,720]]) {
    const frame = document.createElement('iframe');
    frame.style.cssText = `position:fixed;inset:0;width:${width}px;height:${height}px;border:0`;
    const setup = `Object.defineProperty(window,'localStorage',{value:{getItem:()=>null,setItem:()=>{}}});
      window.ready=new Promise(resolve=>addEventListener('february-ready',resolve,{once:true}));`;
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
    const loaded = new Promise(resolve => frame.onload = resolve);
    document.body.append(frame);
    try {
      await loaded;
      const w = frame.contentWindow, d = w.document, $ = id => d.getElementById(id);
      await w.ready;
      await d.fonts.ready;
      const { format } = w.FebruaryText;
      assert(format('И не в доме, а у реки') === 'И\u00a0не\u00a0в\u00a0доме, а\u00a0у\u00a0реки', 'Consecutive short words');
      assert(format('слово и\nдругое') === 'слово и\nдругое', 'Explicit line breaks preserved');
      assert(format('За «дверью»') === 'За\u00a0«дверью»', 'Opening quotes');
      assert(format('Слово — продолжение') === 'Слово\u00a0— продолжение', 'Em dash binds to preceding word');
      assert(format('Слово\t— продолжение') === 'Слово\u00a0— продолжение', 'Tab before em dash becomes nonbreaking');
      assert(format('Слово\n— новая строка') === 'Слово\n— новая строка', 'Explicit line break before dash preserved');
      assert(format(format('В доме и на улице')) === format('В доме и на улице'), 'Idempotent formatting');
      assert(!$('welcome-screen').textContent.includes('100 ситуаций'), 'Removed welcome line');
      const sourceCards = [...w.FEBRUARY_DATA.cards];
      const snapshot = JSON.stringify(sourceCards);
      const strings = value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
      for (const value of strings([sourceCards, w.FEBRUARY_INTERIORS, w.FEBRUARY_PATTERNS])) {
        assert(!/[ \t]—/.test(format(value)), 'Every data string binds the em dash');
      }
      function fit(label) {
        if (width >= 760) {
          assert(d.documentElement.scrollHeight <= height + 1, `${label}: desktop page fits`);
          assert($('reading-pane').scrollHeight <= $('reading-pane').clientHeight + 1, `${label} at ${width}×${height}: reading area fits (overflow ${$('reading-pane').scrollHeight - $('reading-pane').clientHeight})`);
        }
        assert(d.documentElement.scrollWidth <= width + 1, `${label}: no horizontal overflow`);
      }
      for (const card of sourceCards) {
        // Restrict only this isolated fixture's draw pool to cover every card.
        w.FEBRUARY_DATA.cards = [card];
        $('start').click();
        assert($('role').textContent === format(card.player_role || card.audience), `Role ${card.id}`);
        assert($('situation').textContent === format(card.situation), `Situation ${card.id}`);
        fit(`Story ${card.id}`);
        if (!$('read-answers').hidden) $('read-answers').click();
        for (const button of $('answers').children) {
          const text = button.querySelector('span').textContent;
          assert(card.answers.some(answer => text === format(answer.text)), `Answer ${card.id}`);
        }
        fit(`Answers ${card.id}`);
        $('answers').firstElementChild.click();
        const quote = [], comment = [], context = [];
        let pages = 0;
        do {
          assert(++pages < 50, 'Pagination terminates');
          fit(`Reflection ${card.id}/${pages}`);
          const button = $('next').getBoundingClientRect(), panel = $('reflection').getBoundingClientRect();
          assert(Math.abs((button.left + button.right - panel.left - panel.right) / 2) < 1,
            `Next button centered ${card.id}/${pages}`);
          if (!$('gospel-block').hidden) quote.push($('gospel-text').textContent);
          if (!$('comment').hidden) comment.push($('comment').textContent);
          if (!$('gospel-context').hidden) context.push($('gospel-context').textContent);
          if ($('next').textContent !== 'Продолжить →') break;
          $('next').click();
        } while (true);
        assert(quote.join(' ') === format(card.gospel.text), `Full formatted quote ${card.id}`);
        assert(comment.join(' ') === format(card.comment), `Full formatted comment ${card.id}`);
        assert(context.join(' ') === format(card.gospel.context), `Full formatted editorial context ${card.id}`);
        assert(plain($('gospel-reference').textContent) === card.gospel.label, `Full Gospel name ${card.id}`);
        assert(plain(quote.join(' ')) === card.gospel.text, `Original quote words ${card.id}`);
        $('pause').click(); $('pause-home').click();
      }
      for (let score = -5; score <= 5; score++) {
        const result = w.FebruaryEngine.outcome(score);
        assert(plain(format(result.text)) === result.text, `Final words preserved ${score}`);
      }
      assert(JSON.stringify(sourceCards) === snapshot, 'Source data unchanged');
      const walker = d.createTreeWalker(d.body, w.NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (!walker.currentNode.parentElement.closest('script,style,pre,code'))
          assert(!/[ \t]—/.test(walker.currentNode.nodeValue), 'Displayed em dashes use nonbreaking spaces');
      }
      results.push({ width, height, cards: sourceCards.length, passed: true });
    } finally { frame.remove(); }
  }
  return results;
}
window.testFebruaryTypography = testFebruaryTypography;
