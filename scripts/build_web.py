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
ARCHIVE_NAME = f'pyodide-{VERSION}.tgz'
ARCHIVE_URL = f'https://registry.npmjs.org/pyodide/-/{ARCHIVE_NAME}'
ARCHIVE_SHA256 = '9a52704e0ae5b07aaacb8e4fed9f1658e8024694a078695ea45ac79dee4cefcb'
RUNTIME_FILES = (
    'pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm',
    'pyodide-lock.json', 'python_stdlib.zip',
)
PAGES = {
    'workshop': ('index.html', 'T Code', 'A text to image cryptography'),
    'alphabet': ('alphabet.html', 'Alphabet', 'Find the dot patterns down the rows and the side lines across the columns.'),
    'docs': ('docs.html', 'Docs', ''),
}


def write_pages(output):
    templates = ROOT / 'web' / 'templates'
    shell = (templates / 'page.html').read_text(encoding='utf-8')
    for page, (filename, heading, subtitle) in PAGES.items():
        values = {
            'page': page,
            'title': heading if page == 'workshop' else f'{heading} · T Code',
            'heading': heading,
            'subtitle': f'<p>{subtitle}</p>' if subtitle else '',
            'head': '<script defer src="./assets/marked.umd.js"></script>' if page == 'docs' else '',
            'content': (templates / f'{page}.html').read_text(encoding='utf-8'),
            **{f'{name}_current': ' aria-current="page"' if name == page else '' for name in PAGES},
        }
        content = shell
        for key, value in values.items():
            content = content.replace('{{' + key + '}}', value)
        (output / filename).write_text(content, encoding='utf-8')


def write_logo(assets):
    rectangles = json.loads((assets / 'logo.json').read_text(encoding='utf-8'))
    shapes = ''.join(
        f'<rect x="{x}" y="{y}" width="{width}" height="{height}"/>'
        for x, y, width, height in rectangles
    )
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" '
        f'fill="#8bccf4" shape-rendering="crispEdges">{shapes}</svg>\n'
    )
    (assets / 't-code.svg').write_text(svg, encoding='utf-8')


def write_download(output):
    files = sorted(path for path in output.rglob('*') if path.is_file())
    pages = {filename for filename, _, _ in PAGES.values()}
    with ZipFile(output / 't-code-workshop.zip', 'w', ZIP_DEFLATED) as archive:
        for path in files:
            name = path.relative_to(output).as_posix()
            if name in pages:
                html = path.read_text(encoding='utf-8')
                archive.writestr(name, html.replace('data-vhs="off"', 'data-vhs="off" data-offline'))
            else:
                archive.write(path, name)


def verified_bytes(path, url, expected_sha256):
    if path is None:
        with urlopen(url, timeout=45) as response:
            data = response.read()
    else:
        data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected_sha256:
        raise ValueError(f'Checksum mismatch for {path or url}.')
    return data


def pillow_release(source):
    lock = json.load(source.extractfile('package/pyodide-lock.json'))
    pillow = lock['packages']['pillow']
    name = pillow['file_name']
    return name, f'https://cdn.jsdelivr.net/pyodide/v{VERSION}/full/{name}', pillow['sha256']


def build_site(output, runtime_archive, pillow_wheel):
    if output.exists() and any(output.iterdir()):
        raise ValueError('Use a new or empty output directory.')

    archive = verified_bytes(runtime_archive, ARCHIVE_URL, ARCHIVE_SHA256)
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:gz') as source:
        wheel_name, wheel_url, wheel_checksum = pillow_release(source)
        wheel = verified_bytes(pillow_wheel, wheel_url, wheel_checksum)
        shutil.copytree(ROOT / 'web' / 'site', output, dirs_exist_ok=True)
        runtime = output / 'runtime'
        runtime.mkdir()
        for filename in RUNTIME_FILES:
            (runtime / filename).write_bytes(source.extractfile(f'package/{filename}').read())
        (runtime / wheel_name).write_bytes(wheel)

    write_pages(output)
    write_logo(output / 'assets')
    shutil.copyfile(ROOT / 'README.md', output / 'README.md')
    for folder in ('alphabet', 'examples'):
        shutil.copytree(ROOT / 'imgs' / folder, output / 'imgs' / folder)
    (output / 'imgs' / 'other').mkdir()
    shutil.copyfile(ROOT / 'imgs/other/t-code-100x100.png', output / 'imgs/other/t-code-100x100.png')
    with ZipFile(runtime / 't-code.zip', 'w', ZIP_DEFLATED) as bundle:
        for path in sorted((ROOT / 'utils').glob('*.py')):
            bundle.write(path, path.relative_to(ROOT))
        for path in sorted((ROOT / 'imgs' / 'alphabet').glob('*.png')):
            bundle.write(path, path.relative_to(ROOT))
        bundle.write(ROOT / 'imgs' / 'other' / 'border.png', 'imgs/other/border.png')
        bundle.write(ROOT / 'web' / 'bridge.py', 'tcode_web.py')
    write_download(output)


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
