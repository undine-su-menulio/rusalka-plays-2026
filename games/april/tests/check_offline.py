"""Check the standalone April page and both languages in stock headless Edge."""
import json
from pathlib import Path
import subprocess
import tempfile

HERE = Path(__file__).resolve().parents[1]
TEMP = Path(r'C:\Users\User\AppData\Local\Temp\opencode')


def main():
    folder = Path(tempfile.mkdtemp(prefix='april-offline-', dir=TEMP))
    setup = """
    addEventListener('DOMContentLoaded',()=>{
      const $=id=>document.getElementById(id);
      const check=()=>{
        if($('start').disabled)return;
        observer.disconnect();
        try{
          $('lang-zh').click();
          if(document.documentElement.lang!=='zh-CN'||!$('start-title').textContent.includes('平衡'))throw Error('Chinese welcome');
          $('start').click();
          const tiles=[...document.querySelectorAll('.tile')];
          if(tiles.length!==32||!tiles[0].getAttribute('aria-label').includes('层'))throw Error('Chinese tiles');
          const layout=tiles.map(t=>t.getAttribute('style')+t.firstElementChild.src).join('|');
          $('lang-ru').click();$('lang-zh').click();
          if(tiles.map(t=>t.getAttribute('style')+t.firstElementChild.src).join('|')!==layout)throw Error('Language changed layout');
          $('pause').click();if($('pause-screen').hidden)throw Error('Pause');
          $('resume').click();if(!$('pause-screen').hidden)throw Error('Resume');
          document.body.dataset.offlineCheck='passed';
        }catch(error){document.body.dataset.offlineCheck='failed';document.body.dataset.offlineError=String(error.stack)}
      };
      const observer=new MutationObserver(check);observer.observe($('start'),{attributes:true});check();
    },{once:true});
    """
    html = (HERE / 'index.html').read_text(encoding='utf-8')
    html = html.replace('<head>', '<head><base href="' + HERE.as_uri() + '/"><script>' + setup + '</script>')
    fixture = folder / 'offline.html'
    fixture.write_text(html, encoding='utf-8')
    result = subprocess.run([
        r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
        '--headless', '--disable-gpu', '--no-first-run', '--user-data-dir=' + str(folder / 'profile'),
        '--virtual-time-budget=15000', '--dump-dom', fixture.as_uri()], capture_output=True, timeout=90)
    output = result.stdout.decode('utf-8', errors='replace')
    (folder / 'result.html').write_text(output, encoding='utf-8')
    passed = 'data-offline-check="passed"' in output
    print(json.dumps({'passed': passed, 'diagnostics': str(folder / 'result.html')}, ensure_ascii=False, indent=2))
    if not passed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
