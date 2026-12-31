(function () {
  'use strict';
  const meta = window.FEBRUARY_PATTERNS;
  const $ = id => document.getElementById(id);
  const set = window.FebruaryText.set;
  const locale = window.FebruaryI18n;
  const t = locale.t;
  const kinds = { harm: 'harm', 'secular-ethical': 'fair', 'gospel-oriented': 'gospel' };
  let model = null;
  let exportAssetsPromise = null;
  function exportAssets() {
    if (window.FEBRUARY_EXPORT_ASSETS) return Promise.resolve(window.FEBRUARY_EXPORT_ASSETS);
    if (!exportAssetsPromise) exportAssetsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'export-assets.js?v=1';
      script.onload = () => window.FEBRUARY_EXPORT_ASSETS ? resolve(window.FEBRUARY_EXPORT_ASSETS) : reject(new Error('Export assets missing'));
      script.onerror = () => reject(new Error('Export assets unavailable'));
      document.head.append(script);
    }).catch(error => { exportAssetsPromise = null; throw error; });
    return exportAssetsPromise;
  }
  function valueNames(story, translate = t, language = locale.lang) {
    const labels = [...meta.support, ...meta.counter].filter(axis => story.patterns.includes(axis.id)).map(axis => axis.label);
    return ([...labels, ...story.other].map(value => translate(value)).join('; ') || translate('по этому ответу не удалось определить')).toLocaleLowerCase(language);
  }
  const groups = [
    { title: 'Поддержка и сотрудничество', axes: meta.support, color: '#46665b' },
    { title: 'Преимущество и противодействие', axes: meta.counter, color: '#805d79' }
  ];

  function summarize(answers, cards) {
    const stories = answers.map(answer => {
      const card = cards.find(card => card.id === answer.id);
      const entry = meta.answers[`${answer.id}/${kinds[answer.kind]}`];
      if (!card || !entry) throw new Error('Нет разметки выбранного ответа');
      return { title: locale.card(card).title, answer: locale.lang === 'ru' ? answer.text : locale.answer(card, answer.kind), ...entry };
    });
    const axes = groups.map(group => group.axes.map(axis => ({ ...axis,
      count: stories.filter(story => story.patterns.includes(axis.id)).length,
      opportunities: cards.filter(card => card.answers.some(answer =>
        meta.answers[`${card.id}/${kinds[answer.kind]}`].patterns.includes(axis.id))).length
    })));
    return { stories, axes };
  }

  function radar(axes, color, width = 560, fontFamily = 'Comfortaa, GamesCJK, sans-serif', translate = t, language = locale.lang) {
    const n = axes.length, cx = width / 2, cy = 200;
    const radius = Math.min(125, width * .23);
    const escape = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));
    const lines = {
      autonomy: ['Свобода', 'и согласие'], benefit: ['Выгода', 'и удобство'],
      recognition: ['Признание', 'и статус'], avoidance: ['Избегание', 'исправления'],
      favoritism: ['Преимущество', 'своим']
    };
    const point = (i, value) => {
      const angle = -Math.PI / 2 + i * Math.PI * 2 / n;
      return [cx + Math.cos(angle) * radius * value / 5, cy + Math.sin(angle) * radius * value / 5];
    };
    const polygon = value => axes.map((_, i) => point(i, value).join(',')).join(' ');
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = `400 15px ${fontFamily}`;
    const labelBoxes = [];
    let body = '';
    for (let level = 1; level <= 5; level++) body += `<polygon points="${polygon(level)}" fill="none" stroke="#d8d1c5"/>`;
    axes.forEach((axis, i) => {
      const [x, y] = point(i, 5);
      const angle = -Math.PI / 2 + i * Math.PI * 2 / n;
      const words = (lines[axis.id] || [axis.label]).flatMap(line => {
        const label = window.FebruaryText.format(translate(line));
        return language === 'ru' ? [label] : window.FebruaryText.wrap(label,
          value => measure.measureText(value).width, Math.min(150, width * .34));
      });
      const halfWidth = Math.max(...words.map(line => measure.measureText(line).width)) / 2 + 2;
      const tx = Math.max(halfWidth + 8, Math.min(width - halfWidth - 8, cx + Math.cos(angle) * (radius + 65)));
      let ty = cy + Math.sin(angle) * (radius + 36) - (words.length - 1) * 9;
      const box = { left: tx - halfWidth, right: tx + halfWidth, top: ty - 16, bottom: ty + (words.length - 1) * 20 + 4 };
      for (let pass = 0; pass < n; pass++) {
        const collision = labelBoxes.find(other => box.left < other.right + 8 && box.right + 8 > other.left && box.top < other.bottom + 8 && box.bottom + 8 > other.top);
        if (!collision) break;
        const shift = collision.bottom + 8 - box.top;
        ty += shift; box.top += shift; box.bottom += shift;
      }
      labelBoxes.push(box);
      body += `<path d="M${cx},${cy}L${x},${y}" stroke="#d8d1c5"/>`;
      body += `<text x="${tx}" y="${ty}" text-anchor="middle" font-family="${escape(fontFamily)}" font-size="15" font-weight="400" fill="#303d37">${words.map((line, index) => `<tspan x="${tx}" dy="${index ? 20 : 0}">${escape(line)}</tspan>`).join('')}</text>`;
    });
    body += `<polygon points="${axes.map((axis, i) => point(i, axis.count).join(',')).join(' ')}" fill="${color}" fill-opacity=".18" stroke="${color}" stroke-width="2.5"/>`;
    axes.forEach((axis, i) => {
      const [x, y] = point(i, axis.count);
      body += `<circle cx="${x}" cy="${y}" r="3.5" fill="${color}"/>`;
    });
    const description = axes.map(axis => translate('{label}: {count} из 5', { label: translate(axis.label), count: axis.count })).join('; ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 400" role="img" aria-label="${escape(description)}"><title>${escape(description)}</title>${body}</svg>`;
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) set(node, text);
    if (className) node.className = className;
    return node;
  }

  function paint() {
    const view = $('result-view');
    view.replaceChildren();
    const charts = element('div', '', 'result-charts');
    groups.forEach((group, index) => {
      const section = element('section', '', 'radar-card');
      section.append(element('h3', group.title));
      const art = element('div', '', 'radar-art');
      art.dataset.group = index;
      section.append(art);
      charts.append(section);
    });
    view.append(charts);
    const heading = element('h3', 'Ваши решения', 'decisions-heading');
    const list = element('ol', '', 'result-decisions');
    model.stories.forEach(story => {
      const item = element('li');
      item.append(element('h4', story.title), element('p', story.answer, 'result-answer'));
      const values = element('p', '', 'result-values');
      values.append(element('strong', 'Ценности:'));
      values.append(document.createTextNode(` ${valueNames(story)}.`));
      item.append(values);
      if (story.risks.length) item.append(element('p', t('В этом действии отмечено: {risks}.',
        { risks: story.risks.map(value => t(value)).join('; ').toLocaleLowerCase(locale.lang) }), 'result-consequences'));
      list.append(item);
    });
    view.append(heading, list);
    resizeRadars();
    window.FebruaryText.formatTree(view);
  }

  function resizeRadars() {
    if (!model) return;
    document.querySelectorAll('.radar-art[data-group]').forEach(art => {
      const index = Number(art.dataset.group);
      const width = Math.max(260, Math.round(art.getBoundingClientRect().width));
      if (art.dataset.width === String(width) && art.childElementCount) return;
      art.dataset.width = width;
      art.innerHTML = radar(model.axes[index], groups[index].color, width);
    });
  }

  function render(answers, cards, interior = null) {
    model = summarize(answers, cards);
    model.interior = interior;
    $('download-status').textContent = '';
    paint();
  }

  async function download() {
    if (!model) return;
    $('download-result').disabled = true;
    const report = model;
    const translate = locale.translator();
    const language = locale.lang;
    set($('download-status'), 'Готовим картинку…');
    try {
      await document.fonts.ready;
      const assets = await exportAssets();
      const fontData = assets.font;
      const fonts = await window.FebruaryExportFonts.load(fontData, JSON.stringify([report, groups, language === 'zh' ? '中文' : '']));
      const canvas = document.createElement('canvas');
      canvas.width = 1800;
      canvas.height = 6000;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#f6f1e7'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#293d32';
      let y = 95;
      function text(value, size = 28, width = 1610, x = 95) {
        value = translate(value);
        ctx.font = `${size}px ${fonts.canvasFamily}`;
        ctx.fillStyle = '#293d32';
        for (const line of window.FebruaryText.wrap(value, line => ctx.measureText(line).width, width)) {
          ctx.fillText(line, x, y); y += size * 1.6;
        }
      }
      text('НА МЕСТЕ ДРУГОГО · ПЯТЬ ИСТОРИЙ', 24);
      if (report.interior) {
        const image = new Image();
        const source = assets.images[report.interior.src];
        if (!source) throw new Error('Unknown export interior');
        await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = source; });
        const height = 1610 * image.naturalHeight / image.naturalWidth;
        ctx.drawImage(image, 95, y, 1610, height);
        y += height + 65;
        text(report.interior.title, 38);
        text(report.interior.welcome, 28);
        text('Это место сегодняшней встречи, а не награда или оценка решений.', 24);
        y += 45;
      }
      text('Что для вас значимо', 52);
      text('Диаграммы отражают ваши выборы в этих пяти историях, а не личность в целом.');
      text('Чем дальше от центра, тем чаще эта ценность проявлялась в выбранных ответах.');
      const chartTop = y + 40;
      for (let i = 0; i < groups.length; i++) {
        const x = 80 + i * 830;
        y = chartTop;
        text(groups[i].title, 27, 790, x);
        const top = y + 12;
        const image = new Image();
        const svg = radar(report.axes[i], groups[i].color, 560, fonts.radarFamily, translate, language).replace('<title>', fonts.svgStyle + '<title>');
        await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
        ctx.drawImage(image, x, top, 810, 579);
      }
      y = chartTop + 700;
      text('Это не тест личности и не оценка веры. Ноль не означает, что ценность вам в принципе не важна.', 25);
      text('Выгода сама по себе не означает вред; последствия названы отдельно.', 25);
      y += 25; text('Ваши решения', 38);
      report.stories.forEach((story, index) => {
        y += 28; text(`${index + 1}. ${story.title}`, 32);
        text(translate('Ваш выбор: {answer}', { answer: story.answer }), 25);
        text(translate('Ценности: {values}.', { values: valueNames(story, translate, language) }), 24);
        if (story.risks.length) text(translate('Отмеченные действия и риски: {risks}.',
          { risks: story.risks.map(value => translate(value)).join('; ') }), 24);
      });
      if (y + 70 > canvas.height) throw new Error('Report exceeds export canvas');
      const cropped = document.createElement('canvas');
      cropped.width = canvas.width; cropped.height = Math.ceil(y + 70);
      cropped.getContext('2d').drawImage(canvas, 0, 0);
      const blob = await new Promise(resolve => cropped.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG unavailable');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = translate('На-месте-другого-мои-решения.png');
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      set($('download-status'), 'Картинка подготовлена. Если загрузка не началась, проверьте разрешение браузера на скачивание.');
    } catch (error) {
      console.error(error);
      set($('download-status'), 'Не удалось сохранить картинку. Попробуйте ещё раз.');
    } finally { $('download-result').disabled = false; }
  }

  new ResizeObserver(resizeRadars).observe($('result-view'));
  $('download-result').addEventListener('click', download);
  window.FebruaryResults = Object.freeze({ render, summarize, radar });
})();
