/* Pure round transitions. Each contribution is retained for visible feedback. */
(function () {
  'use strict';
  const initial = () => ({ trust: 0, step: 0, lastAction: null, streak: 0, won: false });
  function personality(actions, random = Math.random) {
    const favorite = actions[Math.floor(random() * actions.length)].id;
    const others = actions.filter(action => action.id !== favorite);
    const hated = others[Math.floor(random() * others.length)].id;
    return Object.freeze({ favorite, hated });
  }
  function play(state, horse, action, target = 10) {
    if (state.won) return null;
    const step = state.step + 1;
    const streak = state.lastAction === action.id ? state.streak + 1 : 1;
    const favorite = horse.favorite === action.id;
    const hated = horse.hated === action.id;
    const early = action.close && step < 3;
    const reasons = [];
    const add = (code, points) => reasons.push({ code, points });
    if (hated) add('hated', -2);
    if (early) add('early', -2);
    if (streak === 2) add('repeat', 0);
    if (streak >= 3) add('repeated', -1);
    if (favorite) add('favorite', !early && streak === 1 ? 2 : 0);
    if (!hated && !favorite && !early && streak === 1) add('ordinary', 1);
    const delta = reasons.reduce((total, reason) => total + reason.points, 0);
    const trust = state.trust + delta;
    return { state: { trust, step, lastAction: action.id, streak, won: trust >= target },
      delta, reasons, early, favorite, hated };
  }
  window.YilkiEngine = Object.freeze({ initial, play, personality });
})();
