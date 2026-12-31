"""Create game-sized copies; never change the supplied artwork."""
from pathlib import Path
from PIL import Image
import shutil
import json
from prepare_background import prepare_background

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'assets'

def prepare():
    lights = Image.open(ROOT.parent / 'Январь_Светофор.png').convert('RGBA')
    for name, shift in [('green',0),('red',887)]:
        light = lights.crop((332+shift,0,555+shift,887))
        light.thumbnail((112,444),Image.Resampling.LANCZOS)
        light.save(ASSETS/f'signal-{name}.png')
    car = Image.open(ROOT.parent / 'Январь_Машина.png').convert('RGBA')
    car = car.crop((160,125,1615,805))
    car.thumbnail((1100,520),Image.Resampling.LANCZOS)
    car.save(ASSETS/'car.png')
    prepare_background()
    books = [('onegin','Евгений Онегин.png'),('monday','Чистый понедельник.jpeg'),
             ('master','Мастер и маргарита.jpeg'),('moscow','Москва и москвичи.jpeg'),
             ('sisters','Три сестры.jpeg')]
    for key,name in books:
        image = Image.open(ASSETS/name).convert('RGB')
        image.thumbnail((560,315),Image.Resampling.LANCZOS)
        image.save(ASSETS/f'book-{key}.webp',quality=91)
    fonts = ASSETS/'fonts'
    fonts.mkdir(exist_ok=True)
    for name in ['regular','semibold','bold']:
        shutil.copy2(ROOT.parent/'Апрель'/'assets'/'fonts'/f'comfortaa-{name}.ttf',fonts/f'comfortaa-{name}.ttf')
    prepare_quote_data()
    print('Prepared car, matching signals, seamless background, 5 book cards, fonts and quotation data.')


def prepare_quote_data():
    # Script data supports both a static server and direct file:// opening.
    data = json.loads((ROOT/'quotes.json').read_text(encoding='utf-8'))
    compact = {'works':data['works'],'quotes':[
        {k:q[k] for k in ['id','workId','text','displayText','pool','readingSeconds']} for q in data['quotes']]}
    (ROOT/'quotes-data.js').write_text('window.JANUARY_QUOTES = '+json.dumps(compact,ensure_ascii=False)+';\n',encoding='utf-8')

if __name__=='__main__':
    prepare()
