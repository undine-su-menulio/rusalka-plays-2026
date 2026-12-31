"""Functional and scoring checks from file:// in stock Edge."""
from pathlib import Path
import json
import subprocess
import tempfile

HERE = Path(__file__).resolve().parents[1]
TEMP = Path(r'C:\Users\User\AppData\Local\Temp\opencode')


def main():
    folder = Path(tempfile.mkdtemp(prefix='march-offline-', dir=TEMP))
    setup = """
    addEventListener('yilki-ready',async()=>{
      try{
        const $=id=>document.getElementById(id);
        if($('welcome-screen').hidden||!$('setup').hidden)throw Error('Entrance order');
        $('welcome-start').click();
        document.querySelector('[name=horse][value="3"]').click();
        Math.random=()=>.21;
        $('horse-name').value='İnci — Искра';
        $('name-form').requestSubmit();
        document.querySelector('[data-action="carrot"]').click();
        document.body.dataset.scoringTests=JSON.stringify(testMarchScoring());
        // Return to the original carrot smoke scene after isolated scoring checks.
        document.querySelector('[name=horse][value="3"]').click();
        $('horse-name').value='İnci — Искра';
        $('name-form').requestSubmit();
        document.querySelector('[data-action="carrot"]').click();
        if($('landscape').getAttribute('src').split('?')[0]!=='assets/background-2.webp')throw Error('Background tied to horse');
        if($('name-above').textContent!=='İnci\u00a0— Искра')throw Error('Name lost');
        const visible=[...document.images].filter(image=>image.getClientRects().length);
        await Promise.all(visible.map(image=>image.complete?
          (image.naturalWidth?Promise.resolve():Promise.reject(Error(image.src))):
          new Promise((resolve,reject)=>{image.addEventListener('load',resolve,{once:true});image.addEventListener('error',reject,{once:true})})));
        document.body.dataset.offlineCheck='passed';
        document.body.dataset.imageCount=visible.length;
      }catch(error){document.body.dataset.offlineCheck='failed';document.body.dataset.offlineError=String(error.stack)}
    },{once:true});
    """
    html = (HERE / 'index.html').read_text(encoding='utf-8')
    html = html.replace('<head>', '<head><base href="' + HERE.as_uri() + '/"><script src="tests/scoring-tests.js"></script><script>' + setup + '</script>')
    fixture = folder / 'offline.html'
    fixture.write_text(html, encoding='utf-8')
    edge = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
    result = subprocess.run([edge, '--headless', '--disable-gpu', '--no-first-run',
                             '--user-data-dir=' + str(folder / 'profile'),
                             '--virtual-time-budget=10000', '--dump-dom', fixture.as_uri()],
                            capture_output=True, timeout=90)
    output = result.stdout.decode('utf-8', errors='replace')
    (folder / 'result.html').write_text(output, encoding='utf-8')
    passed = 'data-offline-check="passed"' in output
    print(json.dumps({'passed': passed, 'diagnostics': str(folder / 'result.html')}, ensure_ascii=False, indent=2))
    if not passed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
