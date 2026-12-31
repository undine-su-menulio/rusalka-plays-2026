(async () => {
  const frame=document.getElementById('game'),log=document.getElementById('log');
  const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
  // August and September have not yet completed localization.
  const translated=['january','february','march','april','may','june','july','october','november','december'];
  let checks=0;
  const check=(value,message)=>{checks++;if(!value)throw new Error(message);};
  try {
    log.textContent='';
    for(const month of months) {
      for(const language of translated.includes(month)?['ru','en','el','tr','zh']:['ru']) {
        await new Promise(resolve=>{frame.onload=resolve;frame.src=`../games/${month}/index.html?lang=${language}`;});
        const doc=frame.contentDocument,win=frame.contentWindow;
        await doc.fonts.ready;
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
