from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image

from utils.handle_decode import decode_matrix, trace_matrix
from utils.handle_images import image_to_matrix, matrix_to_image
from utils.handle_matrix import get_text_array


ROOT = Path(__file__).resolve().parent.parent


class DecodeTest(unittest.TestCase):
    def test_existing_pngs(self):
        examples = {
            'abc': 'abc',
            'fun': 't code is fun',
            'not-fun': 'hey bro..one . thats a really nice cryptography you got there... d',
        }
        for filename, expected in examples.items():
            with self.subTest(filename=filename):
                with Image.open(ROOT / 'imgs' / 'examples' / f'{filename}.png') as image:
                    self.assertEqual(decode_matrix(image_to_matrix(image)), expected)

    def test_trace_skips_visited_cells(self):
        self.assertEqual(
            trace_matrix([['a', '*a', 'u']]),
            [(0, 1, 'a'), (0, 2, 'u'), (0, 0, 'a')],
        )

    def test_round_trip_preserves_space_and_period(self):
        original = ' au. '
        with matrix_to_image(get_text_array(original)) as image:
            self.assertEqual(decode_matrix(image_to_matrix(image)), original)

    def test_invalid_grids(self):
        for matrix in ([[0]], [['*a', '*b']], [['*a', 0, 'b']], [['*a'], []]):
            with self.subTest(matrix=matrix), self.assertRaises(ValueError):
                decode_matrix(matrix)

    def test_invalid_image_tiles(self):
        for size in ((15, 16), (16, 16)):
            with self.subTest(size=size), Image.new('RGB', size, 'red') as image:
                with self.assertRaises(ValueError):
                    image_to_matrix(image)

    def test_cli_decode(self):
        with tempfile.TemporaryDirectory() as cwd:
            result = subprocess.run(
                [sys.executable, str(ROOT / 'index.py'), '--decode',
                 str(ROOT / 'imgs' / 'examples' / 'fun.png')],
                cwd=cwd, capture_output=True, text=True, check=True,
            )
        self.assertEqual(result.stdout, 't code is fun\n')


if __name__ == '__main__':
    unittest.main()
