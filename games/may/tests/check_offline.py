"""Exercise May as a real file:// page in stock Edge without security overrides."""
import json
from pathlib import Path
import subprocess
import tempfile

HERE = Path(__file__).resolve().parents[1]
TEMP = Path(r'C:\Users\User\AppData\Local\Temp\opencode')


def main():
    folder = Path(tempfile.mkdtemp(prefix='may-offline-', dir=TEMP))
    setup = """
    addEventListener('may-ready',async()=>{
      try{
        const $=id=>document.getElementById(id);
        document.body.dataset.engineTests=JSON.stringify(testMayEngine());
        document.body.dataset.findsTests=JSON.stringify(testMayFinds());
        if($('welcome').hidden||!$('play').hidden)throw Error('Welcome first');
        $('lang-el').click();
        if(document.documentElement.lang!=='el'||!$('welcome-title').textContent.includes('γάτας'))throw Error('Greek welcome');
        const started=new Promise(resolve=>addEventListener('may-started',resolve,{once:true}));
        $('start').click();await started;
        if(!MayGame.ready()||MayGame.snapshot().loaded!==62)throw Error('Local artwork failed');
        if($('play').hidden||MayGame.snapshot().x!==110)throw Error('Game start');
        if(!document.getElementById('place').textContent.includes('Πλάκας'))throw Error('Greek place');
        $('lang-ru').click();
        if(MayGame.snapshot().x!==110)throw Error('Language reset');
        $('pause').click();if(!$('pause-dialog').open)throw Error('Pause');
        $('resume').click();if($('pause-dialog').open)throw Error('Resume');
        $('pause').click();$('home').click();
        if($('welcome').hidden||document.body.classList.contains('modal-open'))throw Error('Home');
        document.body.dataset.offlineCheck='passed';
      }catch(error){document.body.dataset.offlineCheck='failed';document.body.dataset.offlineError=String(error.stack)}
    },{once:true});
    """
    html = (HERE / 'index.html').read_text(encoding='utf-8')
    html = html.replace('<head>', '<head><base href="' + HERE.as_uri() + '/"><script src="tests/engine-tests.js"></script><script src="tests/finds-tests.js"></script><script>' + setup + '</script>')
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
