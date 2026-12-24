"""Package the same React UI as a self-contained file, without a Next server."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from subprocess import check_output
from zipfile import ZIP_DEFLATED, ZipFile

script = check_output([
    'node_modules/.bin/esbuild', 'src/offline.tsx', '--bundle', '--minify',
    '--define:process.env.NODE_ENV="production"', '--charset=utf8',
]).decode()
assert '</script' not in script.lower()
digest = b64encode(sha256(script.encode()).digest()).decode()
licenses = [Path('LICENSE').read_text(), Path('src/Icon.tsx').read_text().split('*/')[0][2:]]
for package in ['react', 'react-dom', 'scheduler']:
    licenses.append((Path('node_modules') / package / 'LICENSE').read_text())
notices = '\n'.join(licenses)
html = f"""<!doctype html>
<html lang="ja"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-{digest}'; base-uri 'none'; form-action 'none'">
<title>通勤ディスタンス</title>
<!--{notices}-->
<style>{Path('src/style.css').read_text()}</style></head>
<body><div id="root"></div><script>{script}</script></body></html>"""
Path('commute-distance.html').write_text(html, encoding='utf-8')
with ZipFile('commute-distance.zip', 'w', ZIP_DEFLATED) as archive:
    archive.writestr('commute-distance/index.html', html)
    archive.writestr('commute-distance/LICENSE', notices)
    archive.write('README.md','commute-distance/README.md')
