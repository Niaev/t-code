"""Prepare the browser runtime and serve the current T Code workshop."""

from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from os import environ
from pathlib import Path
import tarfile
from tempfile import TemporaryDirectory
from threading import Thread
import webbrowser

from scripts.build_web import (
    ARCHIVE_NAME, ARCHIVE_SHA256, ARCHIVE_URL, build_site, pillow_release, verified_bytes,
)


def runtime_paths(*, setup):
    cache = Path(environ.get('XDG_CACHE_HOME') or Path.home() / '.cache') / 't-code'

    def load(path, url, checksum):
        try:
            return verified_bytes(path, url, checksum)
        except (FileNotFoundError, ValueError) as error:
            if not setup:
                raise ValueError(
                    'Run python3 index.py web --setup while online to prepare the runtime.'
                ) from error
        data = verified_bytes(None, url, checksum)
        cache.mkdir(parents=True, exist_ok=True)
        # Publish only a verified, complete download to the shared cache.
        with TemporaryDirectory(dir=cache) as scratch:
            pending = Path(scratch) / path.name
            pending.write_bytes(data)
            pending.replace(path)
        return data

    archive = cache / ARCHIVE_NAME
    data = load(archive, ARCHIVE_URL, ARCHIVE_SHA256)
    with tarfile.open(fileobj=BytesIO(data), mode='r:gz') as source:
        wheel_name, wheel_url, wheel_checksum = pillow_release(source)
    wheel = cache / wheel_name
    load(wheel, wheel_url, wheel_checksum)
    return archive, wheel


def launch(archive, wheel, port, open_browser):
    with TemporaryDirectory(prefix='t-code-web-') as scratch:
        build_site(Path(scratch), archive, wheel)
        handler = partial(SimpleHTTPRequestHandler, directory=scratch)
        with ThreadingHTTPServer(('127.0.0.1', port), handler) as server:
            url = f'http://127.0.0.1:{server.server_port}/'
            print(f'T Code is running at {url} (Ctrl+C to stop).', flush=True)
            if open_browser:
                Thread(target=webbrowser.open, args=(url,), daemon=True).start()
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


def run_web(args):
    parser = ArgumentParser(prog='index.py web', description=__doc__)
    parser.add_argument('--setup', action='store_true', help='Download and verify the runtime.')
    parser.add_argument('--port', type=int, default=0, help='Local port (default: automatically selected).')
    parser.add_argument('--no-browser', action='store_true', help='Print the address without opening a browser.')
    options = parser.parse_args(args)
    if not 0 <= options.port <= 65535:
        parser.error('Choose a port between 0 and 65535.')
    try:
        archive, wheel = runtime_paths(setup=options.setup)
        if options.setup:
            print('Runtime ready. Run python3 index.py web to launch T Code.')
        else:
            launch(archive, wheel, options.port, not options.no_browser)
    except (OSError, ValueError) as error:
        parser.exit(1, f'{error}\n')
