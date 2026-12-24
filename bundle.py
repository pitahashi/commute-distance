from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
app=Path('app')
html=(app/'index.html').read_text()
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(app/'style.css').read_text()+'</style>')
for js in app.glob('*.js'):
 html=html.replace(f'<script src="{js.name}"></script>','<script>'+js.read_text()+'</script>')
html=html.replace('<title>','<!--\n'+Path('LICENSE').read_text()+'-->\n<title>')
Path('commute-distance.html').write_text(html)
with ZipFile('commute-distance.zip','w',ZIP_DEFLATED) as z:
 for f in [*app.iterdir(),Path('LICENSE'),Path('README.md')]:
  z.write(f,'commute-distance/'+f.name)
with ZipFile('commute-distance.zip') as z:
 assert not z.testzip()
 print(z.namelist())
