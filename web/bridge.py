"""Adapt the T Code Python functions for the browser workshop."""

from base64 import b64encode
from io import BytesIO
import json

from PIL import Image

from utils.handle_decode import STEPS, trace_matrix
from utils.handle_images import border_image, get_image, image_to_matrix, matrix_to_image
from utils.handle_matrix import get_direction, get_text_array
from utils.handle_text import clear_text


def ink_path(image):
    pixels = image.load()
    return ''.join(
        f'M{x},{y}h1v1h-1z'
        for y in range(image.height)
        for x in range(image.width)
        if pixels[x, y] == (0, 0, 0, 255)
    )


def glyph_paths():
    """Trace the source tiles as SVG paths on the original pixel grid."""
    paths = {}
    for char in ' abcdefghijklmnopqrstuvwxyz.':
        with get_image(char) as image:
            paths[char] = ink_path(image)
    with border_image() as image:
        paths['border'] = ink_path(image)
    return json.dumps(paths)


def sheet(matrix):
    reading = trace_matrix(matrix)
    row, column, char = reading[-1]
    row_step, column_step = STEPS[get_direction(char)]
    visited = {(y, x) for y, x, _ in reading}
    row += row_step
    column += column_step
    while (row, column) in visited:
        row += row_step
        column += column_step
    return {
        'width': len(matrix[0]),
        'height': len(matrix),
        'cells': [(x, y, symbol) for y, x, symbol in reading],
        'end': (column, row),
        'text': ''.join(char for _, _, char in reading),
    }


def encode(text):
    normalized = clear_text(text)
    if len(normalized) > 512:
        raise ValueError('Use up to 512 characters after normalization.')
    return json.dumps(sheet(get_text_array(normalized)) if normalized else None)


def read_png(path):
    with Image.open(path, formats=['PNG']) as image:
        if image.width * image.height > 32_000_000:
            raise ValueError('This image is too large for the workshop.')
        return json.dumps(sheet(image_to_matrix(image)))


def save_png(text):
    with matrix_to_image(get_text_array(text)) as image, BytesIO() as file:
        image.save(file, format='PNG')
        return b64encode(file.getvalue()).decode('ascii')
