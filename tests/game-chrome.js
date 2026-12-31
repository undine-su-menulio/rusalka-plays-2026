(async () => {
  const frame=document.getElementById('game'),log=document.getElementById('log');
  const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
  let checks=0;
  const check=(value,message)=>{checks++;if(!value)throw new Error(message);};
  try {
    log.textContent='';
    for(const month of months) {
      for(const language of ['ru','en','el','tr','zh']) {
        await MemoryFrame.load(frame, `../games/${month}/index.html`, language);
        const doc=frame.contentDocument,win=frame.contentWindow;
        await doc.fonts.ready;
        check(doc.documentElement.lang===language,`${month}: ${language} actually active`);
        const priority={march:'tr',june:'tr',july:'tr',april:'zh',may:'el'}[month]||'en';
        const expected=month==='april'?['ru','zh','en','el','tr']:['ru',priority,...['en','el','tr','zh'].filter(code=>code!==priority)];
        check([...doc.querySelectorAll('.page-header .languages button')].map(button=>button.lang).join(',')===expected.join(','),`${month}: requested language order`);
        if(language==='zh')check(doc.querySelector('.page-footer').textContent.includes('明月（Maria Kazakova）'),`${month}: Chinese author`);
        const term={en:'Undine from the Moon',tr:'Su Perisi',zh:'水仙女'}[language];
        if(term)check(doc.querySelector('.brand').textContent.replace(/\s+/g,' ').includes(term),`${month}: authorial brand (${language})`);
        for(const width of [320,360,390,640,768,1024,1280,1600]) {
          frame.width=width;
          const header=doc.querySelector('.page-header'),chapter=doc.querySelector('.chapter');
          const h=header.getBoundingClientRect(),c=chapter.getBoundingClientRect();
          check(chapter.textContent.includes('·')&&!chapter.textContent.includes('—'),`${month}: shared month separator`);
          const style=element=>win.getComputedStyle(element);
          check(Math.abs(c.left+c.width/2-h.left-h.width/2)<1,`${month}/${language}/${width}: month centered`);
          check(style(doc.querySelector('.brand')).fontSize===(width<=640?'12px':'14px'),`${month}: brand font`);
          check(style(chapter).fontSize===(width<=640?'10px':'11px'),`${month}: month font`);
          for(const element of doc.querySelectorAll('.page-footer p'))check(style(element).fontSize===(width<=640?'10.5px':'12px'),`${month}: footer font`);
          for(const element of doc.querySelectorAll('.page-header .brand,.page-header .chapter,.page-header button,.page-header input')) {
            const box=element.getBoundingClientRect();
            check(box.left>=-1&&box.right<=width+1&&box.top>=h.top-1&&box.bottom<=h.bottom+1,`${month}/${language}/${width}: header item fits: ${element.id||element.className}`);
          }
          const languages=header.querySelector('.languages'),music=header.querySelector('.music-controls,#sound');
          if(width<=640) {
            let previous=c;
            for(const element of [music,languages].filter(Boolean)) {
              const box=element.getBoundingClientRect();
              check(Math.abs(box.left+box.width/2-h.left-h.width/2)<1,`${month}/${language}/${width}: ${element.className||element.id} centered`);
              check(box.top>=previous.bottom-1,`${month}/${language}/${width}: separate rows: month, music, languages`);
              previous=box;
            }
            check(doc.documentElement.scrollWidth<=width,`${month}/${language}/${width}: no horizontal overflow`);
          }
          if(languages) {
            check(style(languages).borderTopWidth==='0px',`${month}: no language panel border`);
            if(music) {
              const a=music.getBoundingClientRect(),b=languages.getBoundingClientRect();
              check(a.right<=b.left+1||a.bottom<=b.top+1,`${month}: music before languages without overlap`);
            }
          }
        }
      }
      log.textContent+=`PASS: ${month}\n`;
    }
    log.textContent+=`All tests passed: ${checks} assertions. Initial screens, available languages, eight widths.\n`;
  } catch(error) {log.textContent+=`FAILED: ${error.stack}`;}
})();
