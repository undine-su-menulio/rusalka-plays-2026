(() => {
  'use strict';
  const KEY='july-music-v1';
  const audio=document.getElementById('background-music');
  const toggle=document.getElementById('music-toggle');
  const slider=document.getElementById('music-volume');
  let started=false,volume=.2,muted=false,pending=false,lang='ru';
  try {
    const settings=JSON.parse(localStorage.getItem(KEY));
    if(typeof settings?.volume==='number' && Number.isFinite(settings.volume))volume=Math.max(0,Math.min(1,settings.volume));
    if(typeof settings?.muted==='boolean')muted=settings.muted;
  } catch { /* Optional preferences. */ }
  function update(){
    audio.volume=volume;audio.muted=muted || volume===0;
    slider.value=String(Math.round(volume*100));
    slider.setAttribute('aria-valuetext',`${slider.value}%`);
    const off=muted || volume===0,text=window.JULY_I18N[lang];
    toggle.textContent=text[off?'musicOff':'musicOn'];
    toggle.setAttribute('aria-label',text[off?'musicEnable':'musicDisable']);
    toggle.setAttribute('aria-pressed',String(off));
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify({volume,muted}));}catch{}}
  function play(){
    if(!started || muted || volume===0 || !audio.paused || pending)return;
    pending=true;
    try{
      Promise.resolve(audio.play()).catch(()=>{muted=true;update();}).finally(()=>{pending=false;});
    }catch{pending=false;muted=true;update();}
  }
  toggle.addEventListener('click',()=>{
    muted=!(muted || volume===0);
    if(!muted && volume===0)volume=.2;
    update();save();play();
  });
  slider.addEventListener('input',()=>{
    volume=Number(slider.value)/100;muted=volume===0;
    update();save();play();
  });
  // One looping element survives matches, pause, results and setup. Never seek
  // or pause it on game-state changes; muting preserves continuous playback.
  window.JulyMusic={start(){started=true;play();},localize(value){lang=value;update();}};
  update();
})();
