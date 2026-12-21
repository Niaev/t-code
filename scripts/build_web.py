"""Build the static T Code workshop and bundle its Python runtime."""

import argparse
import hashlib
import io
import json
from pathlib import Path
import shutil
import tarfile
from urllib.request import urlopen
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
VERSION = '314.0.8'
ARCHIVE_URL = f'https://registry.npmjs.org/pyodide/-/pyodide-{VERSION}.tgz'
ARCHIVE_SHA256 = '9a52704e0ae5b07aaacb8e4fed9f1658e8024694a078695ea45ac79dee4cefcb'
RUNTIME_FILES = (
    'pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm',
    'pyodide-lock.json', 'python_stdlib.zip',
)


def verified_bytes(path, url, expected_sha256):
    if path is None:
        with urlopen(url, timeout=45) as response:
            data = response.read()
    else:
        data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected_sha256:
        raise ValueError(f'Checksum mismatch for {path or url}.')
    return data


def build_site(output, runtime_archive, pillow_wheel):
    if output.exists() and any(output.iterdir()):
        raise ValueError('Use a new or empty output directory.')

    archive = verified_bytes(runtime_archive, ARCHIVE_URL, ARCHIVE_SHA256)
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:gz') as source:
        lock = json.load(source.extractfile('package/pyodide-lock.json'))
        pillow = lock['packages']['pillow']
        wheel_name = pillow['file_name']
        wheel_url = f'https://cdn.jsdelivr.net/pyodide/v{VERSION}/full/{wheel_name}'
        wheel = verified_bytes(pillow_wheel, wheel_url, pillow['sha256'])
        shutil.copytree(ROOT / 'web' / 'site', output, dirs_exist_ok=True)
        runtime = output / 'runtime'
        runtime.mkdir()
        for filename in RUNTIME_FILES:
            (runtime / filename).write_bytes(source.extractfile(f'package/{filename}').read())
        (runtime / wheel_name).write_bytes(wheel)

    assets = output / 'assets'
    shutil.copyfile(ROOT / 'imgs' / 'other' / 't-code-100x100.png', assets / 't-code.png')
    shutil.copyfile(ROOT / 'imgs' / 'examples' / 'fun.png', assets / 'example.png')
    with ZipFile(runtime / 't-code.zip', 'w', ZIP_DEFLATED) as bundle:
        for path in sorted((ROOT / 'utils').glob('*.py')):
            bundle.write(path, path.relative_to(ROOT))
        for path in sorted((ROOT / 'imgs' / 'alphabet').glob('*.png')):
            bundle.write(path, path.relative_to(ROOT))
        bundle.write(ROOT / 'imgs' / 'other' / 'border.png', 'imgs/other/border.png')
        bundle.write(ROOT / 'web' / 'bridge.py', 'tcode_web.py')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--runtime-archive', type=Path)
    parser.add_argument('--pillow-wheel', type=Path)
    args = parser.parse_args()
    try:
        build_site(args.output, args.runtime_archive, args.pillow_wheel)
    except (OSError, ValueError) as error:
        parser.exit(1, f'{error}\n')
    print(f'Built {args.output}')


if __name__ == '__main__':
    main()
