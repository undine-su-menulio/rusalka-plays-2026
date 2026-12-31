"""Verify real file:// export in stock headless Edge; no security flags changed."""
from pathlib import Path
import json
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent.parent
TEMP = Path(r'C:\Users\User\AppData\Local\Temp\opencode')


def main():
    folder = Path(tempfile.mkdtemp(prefix='february-export-', dir=TEMP))
    html = (HERE / 'index.html').read_text(encoding='utf-8')
    setup = """
    Object.defineProperty(window,'localStorage',{value:{getItem:()=>null,setItem:()=>{}}});
    addEventListener('february-ready', async () => {
      try {
        const cards=FEBRUARY_DATA.cards.slice(0,5);
        const answers=cards.map(c=>({id:c.id,kind:c.answers[0].kind,text:c.answers[0].text}));
        const original=URL.createObjectURL.bind(URL);
        let png, dimensions;
        const toBlob=HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob=function(callback,...args){
          dimensions=[this.width,this.height];
          return toBlob.call(this,callback,...args);
        };
        URL.createObjectURL=value=>{if(value.type==='image/png')png=value;return original(value)};
        HTMLAnchorElement.prototype.click=function(){};
        window.fetch=()=>Promise.reject(new Error('No fetch on file://'));
        for(const interior of FEBRUARY_INTERIORS){
          FebruaryResults.render(answers,cards,interior);
          const result=new Promise((resolve,reject)=>{
            const status=document.getElementById('download-status');
            const observer=new MutationObserver(()=>{
              const text=status.textContent.replace(/\u00a0/g,' ');
              if(text.startsWith('Картинка подготовлена')){observer.disconnect();resolve()}
              if(text.startsWith('Не удалось')){observer.disconnect();reject(new Error(text))}
            });
            observer.observe(status,{childList:true,subtree:true});
          });
          document.getElementById('download-result').click();
          await result;
          if(!png || png.size<10000)throw new Error('Empty PNG');
          const p=document.createElement('p');
          p.className='file-export-pass';
          p.textContent=JSON.stringify({interior:interior.id,bytes:png.size,width:dimensions[0],height:dimensions[1]});
          document.body.append(p);
        }
        document.body.dataset.fileExport='passed';
      }catch(error){document.body.dataset.fileExport='failed';document.body.dataset.error=String(error.stack)}
    },{once:true});
    """
    html = html.replace('<head>', '<head><base href="' + HERE.as_uri() + '/"><script>' + setup + '</script>')
    fixture = folder / 'file-export.html'
    fixture.write_text(html, encoding='utf-8')
    edge = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
    result = subprocess.run([edge, '--headless', '--disable-gpu', '--no-first-run',
                             '--user-data-dir=' + str(folder / 'profile'),
                             '--virtual-time-budget=30000', '--dump-dom', fixture.as_uri()],
                            capture_output=True, timeout=90)
    output = result.stdout.decode('utf-8', errors='replace')
    (folder / 'result.html').write_text(output, encoding='utf-8')
    import re
    passes = re.findall(r'<p class="file-export-pass">(.*?)</p>', output)
    print(json.dumps({'passed': 'data-file-export="passed"' in output,
                      'exports': [json.loads(item) for item in passes],
                      'diagnostics': str(folder / 'result.html')}, ensure_ascii=False, indent=2))
    if 'data-file-export="passed"' not in output:
        print(result.stderr.decode('utf-8', errors='replace')[-4000:])
        raise SystemExit(1)


if __name__ == '__main__':
    main()
