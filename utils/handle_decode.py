from utils.handle_matrix import get_direction

STEPS = {1: (1, 0), 2: (0, -1), 3: (-1, 0), 4: (0, 1)}


def trace_matrix(matrix):
    """Return (row, column, character) for each symbol in reading order."""
    if not matrix or not matrix[0] or any(len(row) != len(matrix[0]) for row in matrix):
        raise ValueError('Expected a non-empty rectangular grid.')

    symbols = {}
    starts = []
    for row_index, row in enumerate(matrix):
        for column_index, tile in enumerate(row):
            if tile == 0:
                continue
            position = (row_index, column_index)
            marked = tile.startswith('*')
            char = tile[1:] if marked else tile
            try:
                direction = get_direction(char)
            except KeyError:
                raise ValueError(f'Unknown symbol {char!r} at {position}.') from None
            symbols[position] = (char, direction)
            if marked:
                starts.append(position)

    if len(starts) != 1:
        raise ValueError('Expected exactly one boxed starting symbol.')

    row, column = starts[0]
    visited = set()
    trace = []
    while (row, column) in symbols:
        char, direction = symbols[row, column]
        visited.add((row, column))
        trace.append((row, column, char))
        row_step, column_step = STEPS[direction]
        row += row_step
        column += column_step
        # The encoder placed the next symbol in the first cell that was free.
        while (row, column) in visited:
            row += row_step
            column += column_step

    if len(trace) != len(symbols):
        raise ValueError('Some symbols cannot be reached from the starting symbol.')
    return trace


def decode_matrix(matrix):
    """Recover the normalized text represented by a T Code grid."""
    return ''.join(char for _, _, char in trace_matrix(matrix))
