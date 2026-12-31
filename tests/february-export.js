(async function () {
  'use strict';
  let assertions = 0;
  function check(value, message) { assertions++; if (!value) throw new Error(message); }
  const log = document.getElementById('log');
  const frame = document.createElement('iframe');
  document.body.append(frame);
  try {
    const base = new URL('../games/february/', location.href).href;
    const html = await (await fetch(base + 'index.html')).text();
    // Never modify the user's actual February history or start a real download.
    const setup = `Object.defineProperty(window,'localStorage',{value:{getItem(){return null},setItem(){}}});
      window.ready=new Promise(resolve=>addEventListener('february-ready',resolve,{once:true}));
      window.testPNG=[];window.testNames=[];HTMLAnchorElement.prototype.click=function(){testPNG.push(this.href);testNames.push(this.download)};`;
    const loaded = new Promise(resolve => { frame.onload = resolve; });
    frame.srcdoc = html.replace('<head>', `<head><base href="${base}"><script>${setup}<\/script>`);
    await loaded;
    const win = frame.contentWindow, doc = frame.contentDocument;
    await win.ready;
    await doc.fonts.ready;
    check(!win.FEBRUARY_EXPORT_CJK, 'CJK font loaded before export');
    const cards = win.FEBRUARY_DATA.cards.slice(0, 5);
    const answers = cards.map(card => ({ id: card.id, kind: card.answers[0].kind, text: card.answers[0].text }));
    const interior = win.FEBRUARY_INTERIORS[0];
    async function png(switchDuringExport) {
      const language = win.FebruaryI18n.lang;
      const translate = win.FebruaryI18n.translator();
      win.FebruaryResults.render(answers, cards, interior);
      const written = [];
      const fillText = win.CanvasRenderingContext2D.prototype.fillText;
      win.CanvasRenderingContext2D.prototype.fillText = function (value, ...rest) {
        written.push(String(value)); return fillText.call(this, value, ...rest);
      };
      doc.getElementById('download-result').click();
      if (switchDuringExport) win.FebruaryI18n.setLanguage(switchDuringExport);
      await new Promise((resolve, reject) => {
        const status = doc.getElementById('download-status');
        const inspect = () => {
          if (!doc.getElementById('download-result').disabled) {
            observer.disconnect();
            if (status.textContent === win.FebruaryText.format(win.FebruaryI18n.t('Картинка подготовлена. Если загрузка не началась, проверьте разрешение браузера на скачивание.'))) resolve();
            else reject(new Error(status.textContent));
          }
        };
        const observer = new MutationObserver(inspect);
        observer.observe(doc.getElementById('finish-panel'), { subtree: true, childList: true, attributes: true, characterData: true });
        inspect();
      });
      win.CanvasRenderingContext2D.prototype.fillText = fillText;
      check(written.length > 20, 'PNG has no report text');
      if (language !== 'ru') check(written.every(value => !/[А-Яа-яЁё]/u.test(value)), 'Russian text in non-Russian PNG');
      check(win.testNames.at(-1) === translate('На-месте-другого-мои-решения.png'), 'Filename language changed during export');
      const url = win.testPNG.at(-1);
      check(!!url, 'No PNG produced');
      const blob = await (await win.fetch(url)).blob();
      check(blob.type === 'image/png' && blob.size > 10000, 'Invalid PNG');
      const bitmap = await win.createImageBitmap(blob);
      check(bitmap.width === 1800 && bitmap.height > 1000 && bitmap.height <= 6000, 'Invalid PNG dimensions');
      bitmap.close();
      return { bytes: blob.size };
    }
    const russian = await png();
    check(!win.FEBRUARY_EXPORT_CJK, 'Russian export loaded CJK font');
    const append = doc.head.append;
    let failedOnce = false;
    doc.head.append = function (...nodes) {
      if (!failedOnce && nodes.some(node => node.src?.includes('export-cjk-font.js'))) {
        failedOnce = true;
        win.queueMicrotask(() => nodes[0].onerror(new win.Event('error')));
        return;
      }
      return append.apply(this, nodes);
    };
    let rejected = false;
    try { await win.FebruaryExportFonts.load(win.FEBRUARY_EXPORT_ASSETS.font, '中文'); }
    catch { rejected = true; }
    finally { doc.head.append = append; }
    check(failedOnce && rejected, 'Missing font was silently ignored');
    win.FebruaryI18n.setLanguage('zh');
    const chinese = await png('en');
    for (const language of ['en', 'el', 'tr']) {
      win.FebruaryI18n.setLanguage(language);
      await png();
    }
    check(!!win.FEBRUARY_EXPORT_CJK, 'Chinese export did not load local CJK font');
    check([...doc.fonts].some(font => font.family === 'FebruaryExportCJK' && font.status === 'loaded'), 'CJK FontFace not ready');
    const assets = win.FEBRUARY_EXPORT_ASSETS;
    const fonts = await win.FebruaryExportFonts.load(assets.font, '中文');
    check(fonts.svgStyle.includes('data:font/otf;base64,'), 'SVG lacks embedded CJK font');
    const context = doc.createElement('canvas').getContext('2d');
    context.font = '32px FebruaryExportCJK';
    check(context.measureText('中').width !== context.measureText('A').width, 'CJK font has unexpected metrics');
    const loadedCount = [...doc.fonts].length;
    await Promise.all([win.FebruaryExportFonts.load(assets.font, '再次导出中文'),
      win.FebruaryExportFonts.load(assets.font, '同时导出中文')]);
    check([...doc.fonts].length === loadedCount, 'Repeated export duplicated FontFace');
    // An SVG image is a separate font context: verify it contains real glyph
    // shapes rather than same-shaped missing-character boxes.
    async function glyph(character) {
      const image = new win.Image();
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">${fonts.svgStyle}<text x="0" y="45" font-family="FebruaryExportCJK" font-size="40">${character}</text></svg>`;
      await new Promise((resolve, reject) => {
        image.onload = resolve; image.onerror = reject;
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
      const canvas = doc.createElement('canvas'); canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, 64, 64).data;
      check(pixels.some((value, index) => index % 4 === 3 && value > 0), 'Blank embedded glyph');
      return Array.from(pixels).join(',');
    }
    check(await glyph('中') !== await glyph('文'), 'Embedded CJK glyphs are indistinguishable');
    log.textContent = `PASS: ${assertions} assertions; RU PNG ${russian.bytes} bytes; CJK PNG ${chinese.bytes} bytes; no real download or user-storage writes`;
    window.testResults = { passed: true, assertions, russian, chinese };
  } catch (error) {
    log.textContent = 'FAIL: ' + error.stack;
    window.testResults = { passed: false, assertions, error: error.message };
  }
})();
