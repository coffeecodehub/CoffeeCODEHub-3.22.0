"""Build the two Hostinger upload archives from the full CoffeeCODEHub source."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'hostinger-upload'
OUTPUT.mkdir(parents=True, exist_ok=True)
IGNORED = {'node_modules', '.next', '.git', 'uploads', 'release-checks', '__pycache__'}


def add_tree(archive, directory, base):
    for item in sorted(directory.rglob('*')):
        relative = item.relative_to(base)
        if set(relative.parts) & IGNORED or not item.is_file() or item.is_symlink():
            continue
        if item.name.startswith('.') or '.env' in item.name or item.suffix.lower() in {'.log', '.pem', '.key', '.bak', '.backup', '.zip', '.pfx', '.p12', '.pyc'}:
            continue
        archive.write(item, relative.as_posix())


def encode(data):
    return json.dumps(data, indent=2) + '\n'


front = ROOT / 'frontend'
with ZipFile(OUTPUT / '01-Frontend.zip', 'w', ZIP_DEFLATED, compresslevel=6) as archive:
    for name in ('app', 'public', 'src', 'scripts'):
        add_tree(archive, front / name, front)
    for pattern in ('package.json', 'package-lock.json', 'next.config.*', 'postcss.config.*',
                    'tailwind.config.*', 'jsconfig.json', 'tsconfig.json'):
        for item in front.glob(pattern):
            archive.write(item, item.name)

back = ROOT / 'backend'
with ZipFile(OUTPUT / '02-API.zip', 'w', ZIP_DEFLATED, compresslevel=6) as archive:
    # Keep the API and its published knowledge at the same relative paths as the full source.
    for name in ('assets', 'config', 'controllers', 'middleware', 'models', 'models-ai', 'routes',
                 'scripts', 'seed-assets', 'services', 'testing', 'utils'):
        add_tree(archive, back / name, ROOT)
    add_tree(archive, ROOT / 'knowledge', ROOT)
    archive.write(back / 'server.js', 'backend/server.js')
    archive.write(back / 'package.json', 'backend/package.json')
    manifest = json.loads((back / 'package.json').read_text())
    manifest['main'] = 'backend/server.js'
    manifest['scripts'] = {
        'start': 'node backend/server.js', 'doctor': 'node backend/scripts/doctor.js',
        'ai:check': 'node backend/scripts/ai-doctor.js',
        'ai:diagnose': 'node backend/scripts/ai-doctor.js --generate',
        'website:train': 'node backend/scripts/train-website-retrieval.js',
        'sales:check': 'node backend/scripts/sales-agent-preflight.js',
        'deploy:check': 'node backend/scripts/sales-agent-preflight.js --target=website',
        'sales:simulate': 'node backend/scripts/sales-agent-simulate.js',
        'sales:missions': 'node backend/scripts/sales-mission-once.js',
        'jobs:once': 'node backend/scripts/managed-jobs.js'
    }
    archive.writestr('package.json', encode(manifest))
    archive.write(back / 'package-lock.json', 'package-lock.json')

print('Created', OUTPUT / '01-Frontend.zip', 'and', OUTPUT / '02-API.zip')
