"""Create a source release and Hostinger archives without local configuration/data."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / 'package.json').read_text())['version']
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT.parent / ('CoffeeCODEHub-' + VERSION + '-deliverables')
OUT.mkdir(parents=True, exist_ok=True)
SKIP_DIRS = {'node_modules', '.next', '.git', 'uploads', 'release-checks', 'verification-reports', 'hostinger-upload', '__pycache__', '.pytest_cache', 'coverage'}
SKIP_SUFFIXES = {'.log', '.pem', '.key', '.bak', '.backup', '.zip', '.pyc'}
SKIP_NAMES = {'release-manifest.json', 'BUILD-FIX-VALIDATION.json', 'COMPLETION-VALIDATION.json', 'PHASE3-VALIDATION.json'}


def include(file):
    rel = file.relative_to(ROOT)
    if any(part in SKIP_DIRS for part in rel.parts) or not file.is_file() or file.is_symlink():
        return False
    if file.name in SKIP_NAMES or file.suffix.lower() in SKIP_SUFFIXES:
        return False
    if '.env' in file.name and not file.name.endswith('.env.example'):
        return False
    if file.name.startswith('.') and file.name not in {'.gitignore', '.env.example', '.npmrc'}:
        return False
    if file.name == '.npmrc':  # private registry configuration is not a release asset
        return False
    if any(part.startswith('.') and part not in {'.gitignore', '.env.example'} for part in rel.parts):
        return False
    return True


files = sorted(p for p in ROOT.rglob('*') if include(p))
manifest = {'version': VERSION, 'algorithm': 'sha256', 'files': [
    {'path': p.relative_to(ROOT).as_posix(), 'size': p.stat().st_size, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()}
    for p in files
]}
(ROOT / 'release-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
archive = OUT / ('CoffeeCODEHub-' + VERSION + '-Complete.zip')
with ZipFile(archive, 'w', ZIP_DEFLATED, compresslevel=6) as z:
    prefix = 'CoffeeCODEHub-' + VERSION + '/'
    for p in files + [ROOT / 'release-manifest.json']:
        z.write(p, prefix + p.relative_to(ROOT).as_posix())
subprocess.run([sys.executable, str(ROOT / 'deploy/build_archives.py'), str(OUT)], check=True)
for old, new in [('01-Frontend.zip', 'Frontend'), ('02-API.zip', 'API')]:
    (OUT / old).replace(OUT / ('CoffeeCODEHub-' + VERSION + '-' + new + '.zip'))
hashes = []
for p in sorted(OUT.glob('*.zip')):
    digest = hashlib.sha256(p.read_bytes()).hexdigest()
    hashes.append(digest + '  ' + p.name)
    print(p.name, p.stat().st_size, digest)
(OUT / 'SHA256SUMS.txt').write_text('\n'.join(hashes) + '\n')
print('Source files:', len(files) + 1)
