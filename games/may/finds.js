/* Optional discoveries. No score requirement, penalties, or changes to physics. */
(function (root) {
  'use strict';
  const kinds = ['pigeon', 'butterfly', 'feather', 'sunlight'];
  const labels = { pigeon: 'Вспорхнул голубь', butterfly: 'Бабочка коснулась лапки',
    feather: 'Найдено пёрышко', sunlight: 'Пойман солнечный зайчик' };
  // Authored sparse candidate locations, with a freshly shuffled species pool
  // and small positional variations for every walk. Fractional slots are gaps.
  const layout = [
    [['pigeon', 0, 230, 0], ['feather', 1.5, 0, -75]],
    [],
    [['butterfly', 2, 100, -150], ['feather', 2, 160, -55]],
    [['sunlight', 3, 125, -2]],
    [['pigeon', 0, 180, 0], ['pigeon', 0, 250, 0]],
    [['feather', 1.5, 0, -75], ['butterfly', 0, 210, -165]],
    [],
    [['sunlight', 2, 185, -2], ['feather', 2, 80, -60], ['feather', 2, 155, -105]],
    [['butterfly', 1, 175, -160], ['sunlight', 0, 185, -2]],
    [['pigeon', 3, 70, 0], ['pigeon', 3, 145, 0]],
    [],
    [['pigeon', 0, 230, 0], ['butterfly', 2.5, 0, -115], ['feather', 3, 145, -55]],
    [['feather', 1, 70, -80], ['feather', 1, 145, -130], ['sunlight', 3, 145, -2]],
    [['butterfly', 0, 200, -135], ['sunlight', 1, 160, -2]],
    [['pigeon', 2, 130, 0], ['feather', .5, 0, -75], ['sunlight', 0, 225, -2]]
  ];
  function create(platforms, seed = Math.floor(Math.random() * 4294967296)) {
    let randomState = seed >>> 0;
    const random = () => { randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0; return randomState / 4294967296; };
    const pool = layout.flatMap(district => district.map(([kind]) => kind));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const slots = layout.flatMap(district => district);
    const gaps = slots.map((entry, i) => Number.isInteger(entry[1]) ? -1 : i).filter(i => i >= 0);
    if (!gaps.some(i => pool[i] === 'butterfly' || pool[i] === 'feather')) {
      const at = gaps[Math.floor(random() * gaps.length)];
      const air = pool.findIndex(kind => kind === 'butterfly' || kind === 'feather');
      [pool[at], pool[air]] = [pool[air], pool[at]];
    }
    const items = [];
    const groundY = (p, x) => root.MayEngine.surfaces(p).find(top => x >= top.x && x <= top.x + top.width)?.y ?? p.y;
    for (let scene = 0; scene < 15; scene++) {
      const local = platforms.filter(p => p.scene === scene).slice(0, 4);
      for (const [hint, slot, dx, dy] of layout[scene]) {
        const kind = pool[items.length];
        let p = local[Math.floor(slot)];
        const gap = !Number.isInteger(slot), grounded = kind === 'pigeon' || kind === 'sunlight';
        const next = gap ? local[Math.floor(slot) + 1] : p;
        let x = (gap ? (p.x + p.width + next.x) / 2 : p.x) + dx + (random() - .5) * 28;
        let y;
        if (grounded) {
          if (gap && random() > .5) p = next;
          x = Math.max(p.x + 28, Math.min(p.x + p.width - 28, x));
          y = groundY(p, x) - (kind === 'sunlight' ? 2 : 0);
        } else {
          const altitude = kind === hint ? dy : kind === 'butterfly' ? -140 : -65;
          y = (gap ? Math.min(p.y, next.y) : groundY(p, x)) + altitude;
        }
        items.push({ id: items.length, kind, scene, x, y, platformId: p.id,
          collected: false, collectedAt: -1, direction: 1, facing: random() < .5 ? -1 : 1,
          phase: random() * Math.PI * 2 });
      }
    }
    // One small flock and one butterfly group per walk. A group always
    // includes opposite-facing members, without crowding the starting roof.
    for (const kind of ['pigeon', 'butterfly']) {
      const candidates = items.filter(i => i.kind === kind && i.scene !== 0);
      const parent = candidates[Math.floor(random() * candidates.length)];
      const support = platforms.find(p => p.id === parent.platformId);
      if (kind === 'pigeon') {
        parent.x = support.x + support.width / 2;
        parent.y = groundY(support, parent.x);
      }
      const additional = 1 + Math.floor(random() * 2);
      for (let n = 0; n < additional; n++) {
        const x = parent.x + (n === 0 ? -42 : 42);
        items.push({ ...parent, id: items.length, x,
          y: kind === 'pigeon' ? groundY(support, x) : parent.y + (n === 0 ? -24 : 24),
          facing: n === 0 ? -parent.facing : parent.facing, phase: random() * Math.PI * 2 });
      }
    }
    return { items, counts: { pigeon: 0, butterfly: 0, feather: 0, sunlight: 0 },
      total: 0, time: 0, notice: '', noticeUntil: 0, lastKind: '', seed: seed >>> 0 };
  }
  function position(item, time) {
    if (item.kind === 'pigeon' && item.collected) {
      const t = time - item.collectedAt;
      return { x: item.x + item.direction * (150 * t + 20 * t * t), y: item.y - 55 * t - 50 * t * t };
    }
    if (item.kind === 'butterfly') return { x: item.x + Math.sin(time * 1.3 + item.phase) * 12,
      y: item.y + Math.sin(time * 1.7 + item.phase) * 10 - (item.collected ? (time - item.collectedAt) * 90 : 0) };
    if (item.kind === 'feather') return { x: item.x, y: item.y + Math.sin(time * 1.4 + item.phase) * 5
      - (item.collected ? (time - item.collectedAt) * 28 : 0) };
    return { x: item.x, y: item.y };
  }
  function update(finds, cat, dt) {
    finds.time += dt;
    if (cat.won || cat.mishap > 0) return;
    for (const item of finds.items) {
      if (item.collected) continue;
      const p = position(item, finds.time), dx = Math.abs(cat.x - p.x);
      let hit;
      if (item.kind === 'pigeon') hit = dx < 100 && Math.abs(cat.y - p.y) < 115;
      else if (item.kind === 'sunlight') hit = dx < 26 && Math.abs(cat.y - p.y) < 24;
      else hit = (dx / 43) ** 2 + ((cat.y - 62 - p.y) / 78) ** 2 < 1;
      if (!hit) continue;
      item.collected = true; item.collectedAt = finds.time;
      item.direction = cat.x <= item.x ? 1 : -1;
      finds.counts[item.kind]++; finds.total++;
      finds.lastKind = item.kind; finds.notice = labels[item.kind]; finds.noticeUntil = finds.time + 2;
    }
  }
  function appearance(item, time, reduced) {
    const elapsed = item.collected ? time - item.collectedAt : 0;
    const lifetime = item.kind === 'pigeon' ? 2 : .65;
    if (item.collected && elapsed >= lifetime) return null;
    let frame;
    if (item.kind === 'pigeon') {
      frame = !item.collected ? Math.floor((time + item.phase) / 1.4) % 2
        : elapsed < .16 ? 2 : elapsed < .32 ? 3 : 4 + Math.floor((elapsed - .32) * 6) % 2;
    } else frame = reduced ? 0 : Math.floor((time + item.phase) * (item.kind === 'butterfly' ? 7 : 4)) % 6;
    return { ...position(item, time), frame, alpha: item.collected
      ? item.kind === 'pigeon' ? Math.min(1, (2 - elapsed) / .4) : 1 - elapsed / lifetime : 1 };
  }
  root.MayFinds = Object.freeze({ kinds, labels, create, position, update, appearance });
})(typeof window === 'undefined' ? globalThis : window);
