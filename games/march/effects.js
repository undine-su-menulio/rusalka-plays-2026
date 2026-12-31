/* Brief, horse-local feedback. No score logic, screen shake, strobing or audio. */
(function () {
  'use strict';
  function create(scene, canvas, horse) {
    const context = canvas.getContext('2d');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, fadeTimer = 0;
    let event = null;
    const colors = ['#ef8fa5', '#efb96c', '#e0d777', '#93c99f', '#8dbfdf', '#b3a1dc'];

    function clear() {
      cancelAnimationFrame(frame);
      clearTimeout(fadeTimer);
      frame = 0; event = null;
      context?.clearRect(0, 0, canvas.width, canvas.height);
      canvas.dataset.active = 'false';
    }

    function resize() {
      const rectangle = scene.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rectangle.width * ratio));
      canvas.height = Math.max(1, Math.round(rectangle.height * ratio));
      context?.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (event) draw(performance.now());
    }

    function star(x, y, radius, color, alpha) {
      context.save(); context.translate(x, y);
      context.globalAlpha = alpha;
      context.fillStyle = color;
      context.shadowColor = color; context.shadowBlur = radius * 1.1;
      context.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const r = i % 2 ? radius * .23 : radius;
        context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      context.closePath(); context.fill();
      context.restore();
    }

    function lightning(x, y, size, alpha, mirrored) {
      context.save(); context.translate(x, y); context.scale(mirrored ? -1 : 1, 1);
      context.globalAlpha = alpha;
      context.strokeStyle = '#f6d9a2'; context.lineWidth = 1.6;
      context.lineJoin = 'round'; context.lineCap = 'round';
      context.shadowColor = '#c2b3ec'; context.shadowBlur = 5;
      context.beginPath();
      context.moveTo(0, -size * .5); context.lineTo(-size * .24, -size * .02);
      context.lineTo(size * .1, -size * .08); context.lineTo(-size * .14, size * .5);
      context.strokeStyle = '#927bad'; context.lineWidth = 3.5;
      context.globalAlpha = alpha * .4; context.stroke();
      context.strokeStyle = '#ffe5b7'; context.lineWidth = 1.5;
      context.globalAlpha = alpha; context.stroke(); context.restore();
    }

    function draw(now) {
      if (!event || !context) return;
      cancelAnimationFrame(frame);
      const sceneRect = scene.getBoundingClientRect();
      const horseRect = horse.getBoundingClientRect();
      if (!sceneRect.width || !sceneRect.height || document.hidden) { clear(); return; }
      const progress = reducedMotion.matches ? .42 : Math.min(1, (now - event.started) / event.duration);
      context.clearRect(0, 0, sceneRect.width, sceneRect.height);
      if (progress >= 1) { clear(); return; }
      const fade = reducedMotion.matches ? .72 : Math.min(1, progress / .12) * Math.pow(1 - progress, .65);
      // The transparent 800x540 sprite has generous margins. Effects orbit the
      // actual upper-body region, not the whole picture or the name label.
      const cx = horseRect.left - sceneRect.left + horseRect.width * .5;
      const cy = horseRect.top - sceneRect.top + horseRect.height * .46;
      const rx = Math.min(horseRect.width * .33, sceneRect.width * .26);
      const ry = horseRect.height * .32;
      const travel = reducedMotion.matches ? .45 : progress;
      for (let i = 0; i < event.count; i++) {
        const angle = (i / event.count) * Math.PI * 2 + event.offset;
        const spread = .68 + travel * (event.strong ? .51 : .36);
        const x = cx + Math.cos(angle) * rx * spread;
        const y = cy + Math.sin(angle) * ry * spread - travel * 10;
        const size = (event.strong ? 5.4 : 3.8) * Math.max(.7, Math.min(1.2, sceneRect.width / 800));
        if (event.mood === 'happy') {
          star(x, y, size * (.8 + .2 * Math.sin(i * 3)), colors[i % colors.length], fade * .94);
        } else {
          lightning(x, y, size * 3.2, fade * .9, i % 2 === 0);
        }
      }
      if (!reducedMotion.matches) frame = requestAnimationFrame(draw);
    }

    function react(mood, delta) {
      clear();
      if (!context || !['happy', 'angry'].includes(mood) || document.hidden) return;
      const strong = Math.abs(delta) >= 2;
      event = { mood, strong, count: mood === 'happy' ? (strong ? 19 : 11) : (strong ? 7 : 4),
        duration: strong ? 1600 : 1250, started: performance.now(), offset: Math.random() * .45 };
      canvas.dataset.active = 'true'; canvas.dataset.mood = mood;
      canvas.dataset.intensity = strong ? '2' : '1'; canvas.dataset.particles = String(event.count);
      canvas.dataset.reducedMotion = String(reducedMotion.matches);
      resize();
      // A still constellation replaces outward movement for reduced motion.
      if (reducedMotion.matches) fadeTimer = setTimeout(clear, 1300);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(scene);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
    reducedMotion.addEventListener('change', clear);
    return Object.freeze({ react, clear });
  }
  window.YilkiEffects = Object.freeze({ create });
})();
