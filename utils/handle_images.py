from pathlib import Path

from PIL import Image

IMAGE_DIR = Path(__file__).resolve().parent.parent / 'imgs'
TILE_SIZE = 16

def get_image(char: str) -> 'PIL.Image.Image':
    """Get correspondent image object of the given single char

    Arguments:
        char {str} -- Single character

    Returns:
        {PIL.Image.Image} -- Image of the given char
    """

    ch = char
    if ch == '.':
        ch = 'period'
    elif ch == ' ':
        ch = 'space'

    img_file = IMAGE_DIR / 'alphabet' / (ch + '.png')
    img = Image.open(img_file)

    return img

def border_image() -> 'PIL.Image.Image':
    """Get image object of the border"""
    return Image.open(IMAGE_DIR / 'other' / 'border.png')

def matrix_to_image(l: list) -> 'PIL.Image.Image':
    """Get text matrix and transform it to encoded image

    Arguments:
        l {list} -- Bidimentional array with zeros and single char 
                    strings

    Returns:
        PIL.Image.Image: Image that represents the encoded text in
                         T Code :)
    """

    h = len(l) * TILE_SIZE
    w = len(l[0]) * TILE_SIZE

    img = Image.new('RGBA', (w, h), 'WHITE')

    border_img = border_image()

    x_offset = 0
    y_offset = 0
    for i in range(len(l)):
        for j in range(len(l[i])):
            oc = l[i][j]
            if oc == 0:
                x_offset += TILE_SIZE
                continue
                
            c = oc.lower()[-1]

            char_img = get_image(c)
            img.paste(char_img, (x_offset, y_offset))

            if len(oc) == 2 and oc[0] == '*':
                img.paste(border_img, (x_offset, y_offset), border_img)

            x_offset += TILE_SIZE
        
        x_offset = 0
        y_offset += TILE_SIZE

    return img


def image_to_matrix(image):
    """Read the tiles of an original-size T Code image."""
    if not all(size and size % TILE_SIZE == 0 for size in image.size):
        raise ValueError('Image dimensions must be multiples of 16 pixels.')

    blank = Image.new('RGBA', (TILE_SIZE, TILE_SIZE), 'WHITE')
    tiles = {blank.tobytes(): 0}
    with border_image() as border:
        for char in ' abcdefghijklmnopqrstuvwxyz.':
            with get_image(char) as original:
                tile = original.convert('RGBA')
            tiles[tile.tobytes()] = char
            tile.paste(border, (0, 0), border)
            tiles[tile.tobytes()] = '*' + char

    pixels = image.convert('RGBA')
    matrix = []
    for top in range(0, pixels.height, TILE_SIZE):
        row = []
        for left in range(0, pixels.width, TILE_SIZE):
            tile = pixels.crop((left, top, left + TILE_SIZE, top + TILE_SIZE))
            try:
                row.append(tiles[tile.tobytes()])
            except KeyError:
                row_number = top // TILE_SIZE + 1
                column_number = left // TILE_SIZE + 1
                raise ValueError(
                    f'Unknown tile at row {row_number}, column {column_number}.'
                ) from None
        matrix.append(row)
    return matrix

if __name__ == '__main__':
    from utils.handle_text import clear_text
    from utils.handle_matrix import get_text_array

    t = input('Text: ')
    t = clear_text(t)
    l = get_text_array(t)
    img = matrix_to_image(l)
    img.save('Test.png')
