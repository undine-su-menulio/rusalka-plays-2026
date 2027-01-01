/* Test pages only: replace storage before any application or preference script. */
globalThis.MemoryFrame = Object.freeze({async load(frame, path, language = 'ru', options = {}) {
  const url = new URL(path, location.href);
  const response = await fetch(url, {cache: 'no-store'});
  if (!response.ok) throw Error(`Fixture HTML: ${response.status} ${url}`);
  const html = await response.text();
  const boot = `window.testMemory=new Map([['calendar-language-v1',${JSON.stringify(language)}]]);
    window.fixtureStats={reads:[],writes:[],random:0,errors:[]};
    addEventListener('error',e=>fixtureStats.errors.push(e.message));
    addEventListener('unhandledrejection',e=>fixtureStats.errors.push(String(e.reason)));
    Object.defineProperty(window,'localStorage',{value:{
      getItem:k=>{fixtureStats.reads.push(k);return testMemory.get(k)??null},
      setItem:(k,v)=>{fixtureStats.writes.push(k);testMemory.set(k,String(v))},
      removeItem:k=>{fixtureStats.writes.push(k);testMemory.delete(k)},
      clear:()=>{fixtureStats.writes.push('*');testMemory.clear()},
      key:i=>[...testMemory.keys()][i]??null,get length(){return testMemory.size}
    }});
    ${Number.isFinite(options.randomValue) ? `Math.random=()=>{fixtureStats.random++;return ${JSON.stringify(options.randomValue)}};` : ''}
    ${Number.isInteger(options.randomSeed) ? `{
      let seed=${options.randomSeed >>> 0};
      Math.random=()=>{fixtureStats.random++;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    }` : ''}
    ${options.clock ? `{
      let offset=0; const now=performance.now.bind(performance),raf=requestAnimationFrame.bind(window);
      Object.defineProperty(performance,'now',{value:()=>now()+offset});
      window.requestAnimationFrame=callback=>raf(time=>callback(time+offset));
      window.fixtureClock=Object.freeze({advance:milliseconds=>{offset+=milliseconds}});
    }` : ''}
    ${options.silentAudio ? `HTMLMediaElement.prototype.play=function(){return Promise.resolve()};` : ''}
    ${options.manualMedia ? `{
      const records=new Map();let frozen=false;
      const record=media=>{if(!records.has(media))records.set(media,{time:0,paused:true});return records.get(media)};
      Object.defineProperties(HTMLMediaElement.prototype,{
        currentTime:{configurable:true,get(){return record(this).time},set(value){record(this).time=Number(value)}},
        paused:{configurable:true,get(){return record(this).paused}},
        duration:{configurable:true,get(){return NaN}}
      });
      HTMLMediaElement.prototype.play=function(){record(this).paused=false;return Promise.resolve()};
      HTMLMediaElement.prototype.pause=function(){record(this).paused=true};
      window.fixtureMedia=Object.freeze({
        advance:seconds=>{if(!frozen)for(const item of records.values())if(!item.paused)item.time+=seconds},
        seek:seconds=>{for(const item of records.values())item.time=seconds},
        freeze:value=>{frozen=!!value},
        snapshot:()=>[...records].map(([media,item])=>({src:media.getAttribute('src'),time:item.time,paused:item.paused,volume:media.volume,muted:media.muted}))
      });
    }` : ''}
    ${options.manualFrames ? `{
      let clock=0,next=0; const queue=new Map(),paint=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=callback=>{queue.set(++next,callback);return next};
      window.cancelAnimationFrame=id=>queue.delete(id);
      window.fixtureFrames=Object.freeze({paint,repaint:()=>{
        const work=[...queue.values()];queue.clear();for(const callback of work)callback(clock);
      },advance:(seconds,step=1/120)=>{
        for(let elapsed=0;elapsed<seconds-1e-9;elapsed+=step){
           const delta=Math.min(step,seconds-elapsed);clock+=delta*1000;
           window.fixtureMedia?.advance(delta);
          const work=[...queue.values()];queue.clear();for(const callback of work)callback(clock);
        }
      }});
    }` : ''}
    window.memoryFixtureReady=true;`;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(`Fixture load timeout: ${url}`)), 30000);
    frame.onload = () => {
      if (!frame.contentWindow.memoryFixtureReady) return;
      clearTimeout(timer); resolve();
    };
    frame.onerror = () => { clearTimeout(timer); reject(Error(`Fixture load failed: ${url}`)); };
    frame.srcdoc = html.replace('<head>', `<head><base href="${url.href}"><script>${boot}<\/script>`);
    if (!frame.isConnected) document.body.append(frame);
  });
  return frame.contentDocument;
}});
