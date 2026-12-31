/* A memory-only localStorage is installed before any game script runs. */
(async () => {
  'use strict';
  const log=document.getElementById('log'), languages=['ru','en','el','tr','zh'], KEY='august-maiolica-v1';
  const originalStorage=Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]);
  let checks=0, frame, scriptURL;
  const check=(value,message)=>{checks++;if(!value)throw new Error(message);};
  const equal=(a,b,message)=>check(JSON.stringify(a)===JSON.stringify(b),message);
  const base=new URL('../games/august/',location.href).href;
  try {
    const [html,source]=await Promise.all([fetch(base+'index.html',{cache:'no-store'}).then(r=>r.text()),fetch(base+'game.js',{cache:'no-store'}).then(r=>r.text())]);
    // Read state only; every actual move below goes through the original UI.
    const instrumented=source.replace(/\}\)\(\);\s*$/, `window.testGame={snapshot:()=>JSON.parse(JSON.stringify({state,selected,selection:[...selection],multiSelect,placingSelection})),showFinish:()=>{finishPending=true;showFinish();}};})();`);
    scriptURL=URL.createObjectURL(new Blob([instrumented],{type:'text/javascript'}));
    async function fixture(language,deny=false,seed=null) {
      frame?.remove(); frame=document.createElement('iframe');frame.width=1280;frame.height=900;
      const boot=`window.testMemory=new Map([['calendar-language-v1',${JSON.stringify(language)}],['${KEY}',${JSON.stringify(JSON.stringify(seed||{}))}]]);window.testDeny=${deny};Object.defineProperty(window,'localStorage',{value:{getItem:k=>{if(window.testDeny)throw new Error('denied');return window.testMemory.get(k)??null},setItem:(k,v)=>{if(window.testDeny)throw new Error('denied');window.testMemory.set(k,String(v))}}});`;
      const loaded=new Promise(resolve=>{frame.onload=resolve;});
      frame.srcdoc=html.replace('<head>',`<head><base href="${base}"><script>${boot}<\/script>`)
        .replace(/<script src="game\.js[^>]*><\/script>/,`<script defer src="${scriptURL}"><\/script>`);
      document.body.append(frame);await loaded;
      const win=frame.contentWindow,doc=frame.contentDocument,get=id=>doc.getElementById(id);
      await doc.fonts.ready;
      check(Boolean(win.testGame),'Game initialises');
      return {win,doc,get,ui:win.AugustI18n};
    }
    function noRussian(doc,language) {
      if(language==='ru')return;
      const walker=doc.createTreeWalker(doc.body,NodeFilter.SHOW_TEXT);let node;
      while((node=walker.nextNode())) {
        if(node.parentElement.closest('script,style,.languages')||!node.parentElement.getClientRects().length)continue;
        check(!/[А-Яа-яЁё]/.test(node.nodeValue),`Translated text ${language}: ${node.nodeValue}`);
      }
      for(const el of doc.querySelectorAll('[aria-label],[title],[alt],[placeholder]')) {
        for(const attr of ['aria-label','title','alt','placeholder']) check(!/[А-Яа-яЁё]/.test(el.getAttribute(attr)||''),`Translated ${attr}: ${language}/${el.id}`);
      }
    }
    function retained(win,doc,ui,get,context) {
      const snapshot=win.testGame.snapshot(),save=win.testMemory.get(KEY),board=[...get('board').children],tray=[...get('tray').children];
      for(const language of languages) {
        // Use the real button: document click handlers must not clear selection.
        doc.querySelector(`.page-header [data-language="${language}"]`).click();
        equal(win.testGame.snapshot(),snapshot,`State/selection retained: ${context}/${language}`);
        check(win.testMemory.get(KEY)===save,`No puzzle save on language change: ${context}/${language}`);
        check([...get('board').children].every((node,index)=>node===board[index]),`Board DOM retained: ${context}/${language}`);
        check([...get('tray').children].every((node,index)=>node===tray[index]),`Tray DOM retained: ${context}/${language}`);
        noRussian(doc,language);
      }
    }
    for(const initial of languages) {
      const {win,doc,get,ui}=await fixture(initial);
      check(doc.documentElement.lang===initial,`Initial locale ${initial}`);
      equal([...doc.querySelectorAll('.page-header [data-language]')].map(el=>el.dataset.language),languages,'Language order');
      for(const modal of doc.querySelectorAll('dialog')) {
        check(modal.querySelectorAll('.languages button').length===5,'Modal language controls');
        check(!modal.querySelector('.dialog-close .languages'),'Controls outside close button');
      }
      const placeholders=value=>[...value.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort();
      for(const [language,dictionary] of Object.entries(win.AUGUST_TRANSLATIONS)) {
        for(const [key,value] of Object.entries(dictionary)) {
          check(typeof value==='string'&&value.trim(),'Nonempty translation');
          equal(placeholders(value),placeholders(key),`Placeholders ${language}/${key}`);
        }
      }
      noRussian(doc,initial);
      get('welcome-start').click();
      check(doc.querySelectorAll('.art-card').length===10,'Ten gallery artworks');
      check(doc.querySelectorAll('.mode-button').length===30,'Three grids per artwork');
      retained(win,doc,ui,get,'gallery');
      for(const art of [win.AugustArt[0],win.AugustArt[3]])for(const mode of ['simple','easy','detailed']) {
        doc.querySelector(`[data-art="${art.id}"][data-mode="${mode}"]`).click();
        const E=win.AugustEngine,round=()=>win.testGame.snapshot().state,n={simple:12,easy:48,detailed:108}[mode];
        equal([round().cols,round().rows],E.dimensions(mode,art.portrait),'Grid orientation');
        check(get('board').children.length===n&&get('tray').children.length===n,'Board and tray size');
        const id=round().tray[0];
        doc.querySelector(`#tray [data-tile="${id}"]`).click();
        retained(win,doc,ui,get,`${initial}/${art.id}/${mode}/single`);
        const before=round().tiles[id].rotation;get('rotate').click();
        check(round().tiles[id].rotation===(before+1)%4,'Rotation retained');
        get('flip').click();
        const cell=(id+1)%n;doc.querySelector(`[data-cell="${cell}"]`).click();
        check(round().board[cell]===id,'Tile placement');
        retained(win,doc,ui,get,`${initial}/${art.id}/${mode}/placed`);
        // An empty cell must clear selection, not implicitly move a board tile.
        const empty=round().board.findIndex(value=>value===null);
        doc.querySelector(`[data-cell="${empty}"]`).click();
        check(win.testGame.snapshot().selection.length===0&&round().board[cell]===id,'Empty click only deselects board tile');
        doc.querySelector(`[data-cell="${cell}"]`).click();get('return').click();
        check(round().tray.includes(id),'Return tile to tray');
        get('multi-select').click();
        const ids=round().tray.filter(value=>value!==id).slice(0,2);
        // Selection survived the return; clear it before choosing a new group.
        get('selection-clear').click();
        for(const value of ids)doc.querySelector(`#tray [data-tile="${value}"]`).click();
        check(win.testGame.snapshot().selection.length===2,'Group selected');
        get('selection-move').click();
        retained(win,doc,ui,get,`${initial}/${art.id}/${mode}/placing-group`);
        doc.querySelector('[data-cell="0"]').click();
        equal(round().board.slice(0,2),ids,'Tray group placed in selection order');
        retained(win,doc,ui,get,`${initial}/${art.id}/${mode}/group-placed`);
        get('pause').click();check(get('pause-dialog').open,'Pause opens');
        const paused=JSON.stringify(win.testGame.snapshot());
        for(const language of languages) {
          get('pause-dialog').querySelector(`[data-language="${language}"]`).click();
          check(get('pause-dialog').open,'Language switch keeps pause open');
          check(JSON.stringify(win.testGame.snapshot())===paused,'Pause selection retained');
          noRussian(doc,language);
        }
        get('pause-dialog').querySelector('[data-close]').click();
        get('reference-large').click();
        for(const language of languages){ui.setLanguage(language);check(get('reference-title').textContent===ui.title(art),'Reference title projection');}
        get('reference-dialog').querySelector('[data-close]').click();
        get('game-rules').click();
        for(const language of languages){ui.setLanguage(language);noRussian(doc,language);}
        get('rules-dialog').querySelector('[data-close]').click();
        get('back').click();
      }
      check(ui.missing.length===0,`No untranslated encountered keys: ${ui.missing.join(' | ')}`);
    }
    for(const language of languages){
      const E=frame.contentWindow.AugustEngine,s=E.create(1,'simple',false,()=>0);
      for(const tile of s.tiles)tile.rotation=1;
      s.tiles[0].rotation=0;s.tiles[0].flipped=false;s.tiles[0].locked=true;
      s.board[0]=0;s.board[1]=8;s.board[5]=9;s.tray=s.tray.filter(id=>![0,8,9].includes(id));
      check(E.valid(s,1,'simple',false),'Valid board-relative group fixture');
      const {win,doc,get,ui}=await fixture(language,false,{'1:simple':s});
      get('welcome-start').click();doc.querySelector('[data-art="1"][data-mode="simple"]').click();
      get('multi-select').click();for(const cell of [1,5])doc.querySelector(`[data-cell="${cell}"]`).click();
      equal(win.testGame.snapshot().selection,[8,9],'Board group selected in anchor order');
      const before=win.testGame.snapshot().state,saved=win.testMemory.get(KEY);
      get('selection-move').click();
      for(const [cell,message] of [[10,'Группа выходит за край поля. Выбери другое место.'],[0,'В этом месте есть закреплённая плитка. Выбери свободный участок.'],[1,'Плитки уже находятся здесь.']]){
        doc.querySelector(`[data-cell="${cell}"]`).click();
        equal(win.testGame.snapshot().state,before,'Rejected group move is atomic');
        equal(win.testGame.snapshot().selection,[8,9],'Rejected group retains selection');
        check(win.testMemory.get(KEY)===saved,'Rejected group move does not save');
        check(get('live').textContent===ui.t(message),'Group error translated');
        retained(win,doc,ui,get,`group-rejection/${language}/${cell}`);
      }
      get('selection-move').click();check(!win.testGame.snapshot().placingSelection,'Cancel transfer without movement');
      equal(win.testGame.snapshot().state,before,'Cancellation leaves board intact');
      get('selection-move').click();doc.querySelector('[data-cell="2"]').click();
      const moved=win.testGame.snapshot().state;
      check(moved.board[2]===8&&moved.board[6]===9&&moved.board[1]===null&&moved.board[5]===null,'Board-relative vertical layout preserved, not packed');
      check(moved.tiles[0].locked&&moved.board[0]===0,'Locked tile untouched by group transfer');
    }
    const {doc,get,ui}=await fixture('en',true);
    check(!get('notice').hidden,'Storage denial warning');
    for(const language of languages){ui.setLanguage(language);noRussian(doc,language);}
    get('welcome-start').click();doc.querySelector('[data-art="2"][data-mode="simple"]').click();
    for(const language of languages){ui.setLanguage(language);noRussian(doc,language);}
    equal(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]),originalStorage,'Real player storage untouched');
    log.textContent=`PASS: ${checks} assertions; five languages, ten titles, all six grids/orientations, single/group movement, atomic bounds/locked/same-position rejection, cancellation and board-relative layout, live button switching without state/save/DOM replacement, pause/reference/rules, storage denial; isolated storage. PNG/finish and final layout review tracked separately. Automated checks do not certify linguistic quality.`;
  } catch(error){log.textContent=`FAIL after ${checks}: ${error.stack}`;console.error(error);}
  finally {if(scriptURL)URL.revokeObjectURL(scriptURL);}
})();
