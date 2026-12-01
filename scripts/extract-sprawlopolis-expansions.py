"""Crop the four supplied Chinese expansion sheets into paired landscape cards."""

import argparse
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'assets' / 'sprawlopolis'
# A-face order, left to right by row. The B sheets mirror the columns for duplex printing.
SHEETS = {
    '建筑工地怪兽挑战': (
        'construction-bulldozed', 'construction-business', 'construction-neighbors',
        'construction-demolition', 'wrecktar', 'roadwork-3',
        'roadwork-1', 'roadwork-2a', 'roadwork-2b',
    ),
    '海滩助手国道': (
        'beach-waterfront', 'beach-lookout', 'beach-scenic',
        'beach-peninsula', 'points-of-interest', 'interstate-valley',
        'interstate-mountainside', 'interstate-central', 'interstate-main',
    ),
}


def extract(directory):
    OUT.mkdir(parents=True, exist_ok=True)
    for sheet, names in SHEETS.items():
        for side, suffix in [('front', 'A'), ('back', 'B')]:
            with Image.open(directory / f'无限都市扩{sheet}{suffix}.png') as image:
                for index, name in enumerate(names):
                    row, col = divmod(index, 3)
                    if side == 'back':
                        col = 2 - col
                    w, h = image.size
                    box = (round(col*w/3), round(row*h/3), round((col+1)*w/3), round((row+1)*h/3))
                    # Beach backs and numeric penalty backs run opposite to the contract text.
                    flip_direction = name.startswith('beach-') or side == 'back' and name.startswith('roadwork-')
                    direction = Image.Transpose.ROTATE_270 if flip_direction else Image.Transpose.ROTATE_90
                    face = image.crop(box).transpose(direction).convert('RGB')
                    face.resize((800, 575), Image.Resampling.LANCZOS).save(OUT / f'{name}-{side}.webp', quality=90, method=6)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='directory containing the Chinese PnP sheets')
    extract(parser.parse_args().directory)
