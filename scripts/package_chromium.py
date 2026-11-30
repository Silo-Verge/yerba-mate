"""Build the Chromium distribution, checking shared file consistency."""
from pathlib import Path
import json, zipfile, re
root = Path(__file__).resolve().parents[1]
source = root / 'platforms/chromium'
for local, shared in [('LICENSE','LICENSE'), ('PRIVACY.md','PRIVACY.md'), ('yerba-mate-leaf.png','assets/yerba-mate-leaf.png')]:
    if (source/local).read_bytes() != (root/shared).read_bytes():
        raise SystemExit(f'Shared file mismatch: {local}')
version = json.loads((source/'manifest.json').read_text())['version']
# Check version references in the product and Chromium READMEs.
for doc in [root/'README.md', source/'README.md']:
    versions = set(re.findall(r'(?<![\d.])v?(\d+\.\d+\.\d+)(?!\d|\.\d)', doc.read_text()))
    if versions != {version}:
        raise SystemExit(f'Version mismatch: {doc.relative_to(root)}: {versions}, expected {version}')
if not re.search(r'^## Changes in '+re.escape(version)+r'\b', (source/'CHANGELOG.md').read_text(), re.M):
    raise SystemExit('Missing current changelog entry')
out = root/'dist'/f'yerba-mate-chromium-v{version}-store.zip'
out.parent.mkdir(exist_ok=True)
files = ['manifest.json','popup.html','popup.js','style.css','background.js','offscreen.html','offscreen.js','LICENSE','PRIVACY.md','README.md','CHANGELOG.md','yerba-mate-leaf.png']
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
    for f in [*(source/n for n in files), *sorted((source/'icons').glob('*.png'))]:
        z.write(f,f.relative_to(source))
print(out)
