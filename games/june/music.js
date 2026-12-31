(() => {
  'use strict';
  const KEY='june-bosphorus-music-v1';
  const audio=document.getElementById('background-music');
  const toggle=document.getElementById('music-toggle');
  const slider=document.getElementById('music-volume');
  let started=false,volume=.2,muted=false,pending=false;
  try {
    const settings=JSON.parse(localStorage.getItem(KEY));
    if(typeof settings?.volume==='number' && Number.isFinite(settings.volume))volume=Math.max(0,Math.min(1,settings.volume));
    if(typeof settings?.muted==='boolean')muted=settings.muted;
  } catch { /* Defaults work without storage. */ }
  function update() {
    audio.volume=volume;
    audio.muted=muted || volume===0;
    slider.value=String(Math.round(volume*100));
    slider.setAttribute('aria-valuetext',`${slider.value}%`);
    const off=muted || volume===0;
    toggle.textContent=window.JuneI18n.t(off ? 'musicOff' : 'musicOn');
    toggle.setAttribute('aria-pressed',String(off));
    toggle.setAttribute('aria-label',window.JuneI18n.t(off ? 'musicEnable' : 'musicDisable'));
  }
  window.addEventListener('june-language-change',update);
  function save() {
    try { localStorage.setItem(KEY,JSON.stringify({volume,muted})); } catch { /* Optional preferences. */ }
  }
  function play() {
    if(!started || muted || volume===0 || !audio.paused || pending)return;
    pending=true;
    try {
      Promise.resolve(audio.play()).catch(()=>{
        // A blocked/failed play must not break the game or claim music is on.
        muted=true;
        update();
      }).finally(()=>{pending=false;});
    } catch {
      pending=false;
      muted=true;
      update();
    }
  }
  toggle.addEventListener('click',()=>{
    muted=!(muted || volume===0);
    if(!muted && volume===0)volume=.2;
    update();save();play();
  });
  slider.addEventListener('input',()=>{
    volume=Number(slider.value)/100;
    muted=volume===0;
    update();save();play();
  });
  // A single audio element survives restarts, levels, pause/help and results.
  // Muting is silent playback, so switching sound back on never rewinds it.
  window.JuneMusic={start(){started=true;play();}};
  update();
})();
