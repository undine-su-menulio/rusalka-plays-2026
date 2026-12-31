/* One user-supplied track, continuous across walks, pause and results. */
(function () {
  'use strict';
  const KEY = 'may-music-v1';
  const audio = document.getElementById('background-music');
  const toggle = document.getElementById('music-toggle');
  const slider = document.getElementById('music-volume');
  let started = false, volume = .2, muted = false, pending = false;
  try {
    const settings = JSON.parse(localStorage.getItem(KEY));
    if (typeof settings?.volume === 'number' && Number.isFinite(settings.volume)) volume = Math.max(0, Math.min(1, settings.volume));
    if (typeof settings?.muted === 'boolean') muted = settings.muted;
  } catch { /* Preferences are optional, including for file:// play. */ }
  function update() {
    const off = muted || volume === 0;
    audio.volume = volume; audio.muted = off;
    slider.value = String(Math.round(volume * 100));
    slider.setAttribute('aria-valuetext', `${slider.value}%`);
    toggle.textContent = window.MayI18n.t(off ? 'Музыка: выкл.' : 'Музыка: вкл.');
    toggle.setAttribute('aria-label', window.MayI18n.t(off ? 'Включить музыку' : 'Выключить музыку'));
    toggle.setAttribute('aria-pressed', String(off));
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ volume, muted })); } catch { /* Optional. */ }
  }
  function play() {
    if (!started || muted || volume === 0 || !audio.paused || pending) return;
    pending = true;
    try {
      Promise.resolve(audio.play()).catch(() => { muted = true; update(); }).finally(() => { pending = false; });
    } catch { pending = false; muted = true; update(); }
  }
  toggle.addEventListener('click', () => {
    muted = !(muted || volume === 0);
    if (!muted && volume === 0) volume = .2;
    update(); save(); play();
  });
  slider.addEventListener('input', () => {
    volume = Number(slider.value) / 100; muted = volume === 0;
    update(); save(); play();
  });
  window.MayMusic = Object.freeze({ start() { started = true; play(); } });
  window.addEventListener('may-language-change', update);
  update();
})();
