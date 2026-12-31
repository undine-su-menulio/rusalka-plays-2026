/* Crossfade whole sprites while translating to their calibrated contact spots.
   Never interpolate scale, distort limbs or alter scoring. */
(function () {
  'use strict';
  function create(scene, actors) {
    let animations = [], ghost = null, generation = 0;
    function clear() {
      generation++;
      for (const animation of animations) animation.cancel();
      animations = [];
      ghost?.remove(); ghost = null;
    }
    async function run(change) {
      clear();
      const token = generation;
      const origin = actors.getBoundingClientRect();
      const before = [...actors.querySelectorAll('img')].map(image => ({
        image, copy: image.cloneNode(), rect: image.getBoundingClientRect()
      }));
      change();
      const layer = document.createElement('div');
      layer.className = 'actor-ghost'; layer.setAttribute('aria-hidden', 'true');
      ghost = layer;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const options = { duration: reduced ? 180 : 650, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'none' };
      for (const { image, copy, rect } of before) {
        const after = image.getBoundingClientRect();
        copy.removeAttribute('id'); copy.removeAttribute('class');
        copy.alt = '';
        Object.assign(copy.style, { position: 'absolute', left: `${rect.left - origin.left}px`,
          top: `${rect.top - origin.top}px`, bottom: 'auto', width: `${rect.width}px`,
          height: `${rect.height}px`, maxWidth: 'none', zIndex: getComputedStyle(image).zIndex });
        layer.append(copy);
        const dx = reduced ? 0 : rect.left - after.left;
        const dy = reduced ? 0 : rect.top - after.top;
        animations.push(image.animate([
          { opacity: 0, transform: `translate(${dx}px, ${dy}px)` },
          { opacity: 1, transform: 'translate(0px, 0px)' }
        ], options));
        animations.push(copy.animate([
          { opacity: 1, transform: 'translate(0px, 0px)' },
          { opacity: 0, transform: `translate(${-dx}px, ${-dy}px)` }
        ], options));
      }
      actors.after(layer);
      await Promise.all(animations.map(animation => animation.finished.catch(() => {})));
      if (token !== generation) return false;
      layer.remove(); ghost = null; animations = [];
      return true;
    }
    // Responsive relayout must not leave a ghost at the old viewport size.
    addEventListener('resize', clear);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
    return Object.freeze({ run, clear });
  }
  window.YilkiTransitions = Object.freeze({ create });
})();
