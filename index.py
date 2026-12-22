"""Encode and decode T Code images."""

# General Imports
import sys
from argparse import ArgumentParser, REMAINDER, SUPPRESS
from datetime import datetime

# Project Imports
from utils.handle_text import clear_text
from utils.handle_matrix import get_text_array
from utils.handle_decode import decode_matrix

HELP_INVOCATIONS = (['-h'], ['--help'])
LITERAL_TEXT = ('-h', '--help', '--decode', 'web')
WEB_FLAGS = ('-h', '--help', '--setup', '--port', '--no-browser')

def handle_options() -> tuple[str, int, str]:
    """Read the text, save mode, and output name from the command line."""
    parser = ArgumentParser(
        description=__doc__,
        epilog='Decode a PNG with --decode IMAGE or start the workshop with web.',
    )
    parser.add_argument('text', nargs='?', help='Text to encode')
    parser.add_argument('mode', metavar='save', nargs='?', help='Save the image')
    parser.add_argument('output', nargs='?', help='Output path without the .png suffix')
    parser.add_argument('extra', nargs=REMAINDER, help=SUPPRESS)

    args = sys.argv[1:]
    if args not in HELP_INVOCATIONS:
        # Keep dash-prefixed values positional, including filenames.
        if not (len(args) > 1 and args[0] == '--' and args[1] in LITERAL_TEXT):
            args = ['--', *args]
    options = parser.parse_args(args)
    if options.text is None:
        print('[-] You need to provide a text to be encoded!')
        print('[-] Shutting down algorithm')
        sys.exit()

    print('[+] Got user given text:')
    print(f'    "{options.text}"')

    save = int(options.mode == 'save')
    outname = datetime.now().strftime('%Y%m%d%H%M%S%f')
    if options.output is not None and not options.extra:
        if save:
            outname = options.output
        else:
            print('[+] Ignoring useless given options')

    if save:
        print('[+] Going to save the output to file:')
        print(f'    {outname}\n')
    else:
        print('[+] Going to show image at the end\n')

    return options.text, save, outname

def run_decode(args):
    """Decode one PNG and print its text."""
    from PIL import Image

    from utils.handle_images import image_to_matrix

    parser = ArgumentParser(description='Decode an original-size T Code PNG.')
    parser.add_argument('--decode', required=True, metavar='IMAGE')
    options = parser.parse_args(args)
    try:
        with Image.open(options.decode, formats=['PNG']) as image:
            text = decode_matrix(image_to_matrix(image))
    except (OSError, ValueError, Image.DecompressionBombError) as error:
        parser.error(str(error))
    print(text)


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['web'] and (len(args) == 1 or args[1].split('=', 1)[0] in WEB_FLAGS):
        from scripts.launch_web import run_web

        run_web(args[1:])
        sys.exit()
    if args[:1] == ['--decode']:
        run_decode(args)
        sys.exit()

    if args not in HELP_INVOCATIONS:
        print(sys.argv)
        print()

    text, save, output_file = handle_options()

    from utils.handle_images import matrix_to_image

    print('[+] Processing text')
    text = clear_text(text)
    print('[+] Processed text:')
    print(f'    "{text}"')

    print('[+] Generating matrix')
    matrix = get_text_array(text)

    print('[+] Generating image')
    img = matrix_to_image(matrix)

    if not save:
        img.show()
        print('\n[+] Shutting down algorithm')
        sys.exit()

    img.save(f'{output_file}.png')
    print('[+] Image saved')
    print('\n[+] Shutting down algorithm')
    sys.exit()
