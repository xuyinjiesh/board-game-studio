"""Extract the Pocket Pokémon Chinese print-and-play fronts and backs.

Usage: python scripts/extract-pocket-pokemon.py path/to/source.pdf
Requires PyMuPDF and Pillow with WebP support. The source is read-only and is
never copied; the last two (rules) pages are not rendered or exported.
"""

import argparse
import json
from functools import lru_cache
from pathlib import Path

import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/pocket-pokemon'
ASSET_MODULE = ROOT / 'src/games/pocket-pokemon-assets.js'
WEB_ROOT = '/assets/pocket-pokemon'

# Grid edges are in PDF points, measured from the image placements and vector
# card rectangles. A cell is 50 × 50 mm for tiles, 50 × 70 mm for cards,
# 25 × 14 mm for tokens, and 35 × 35 mm for the player marker.
STEP = 50 * 72 / 25.4
MAP_ORIGIN = (14.173, 16.132)
MAP_BACK_ORIGIN = (15.517, 16.131)
CARD_ORIGIN = (14.174, 14.404)
CARD_BACK_ORIGIN = (15.394, 14.404)
ITEM_ORIGIN = (439.370, 583.061)
ITEM_BACK_ORIGIN = (15.517, 583.061)
TRACKER_Y = 583.062

TILE = (140, 140)
CARD = (140, 196)
TRACKER = (196, 140)
ITEM = (75, 42)
PLAYER = (56, 56)
GROUP_LABEL = {
    'town': '城镇', 'safari': '野生公园', 'event': '事件牌',
    'pokemon': '宝可梦牌', 'tracker': '数值牌', 'item': '道具指示物',
    'marker': '玩家指示物',
}

# Each row is in the original orientation, left to right. A path must reach
# the middle of a tile edge: the harbor dock and Safari gate are not exits.
MAP_ROWS = (
    (('hideout', '火箭队基地', 'S'), ('well', '许愿井', 'NES'),
     ('rocks', '岩柱山', 'NW'), ('lake', '睿智湖', 'NS')),
    (('coast', '阳光海岸', 'N'), ('entrance', '入口处', 'NE'),
     ('orchard', '树果果园', 'ESW'), ('tree', '永恒古树', 'NW')),
    (('port', '港口', 'S'), ('safari-gate', '野生狩猎区', 'ES'),
     ('fountain', '喷泉', 'NESW'), ('shop', '宝可梦商店', 'SW')),
    (('gym', '道馆', 'NE'), ('center', '宝可梦中心', 'NSW'),
     ('lab', '大木的实验室', 'N'), ('home', '家', 'N')),
)
ITEM_NAMES = {
    'liechi': '荔枝果', 'ball': '精灵球', 'magnet': '磁铁', 'potion': '好伤药',
    'cut': '秘技01-居合斩', 'dex': '图鉴', 'flute': '宝可梦之笛',
    'sitrus': '文柚果', 'uniform': '火箭队制服', 'egg': '大木博士的蛋',
}
EVENT_ROWS = (
    ('liechi', 'ball', 'magnet', 'potion'),
    ('cut', 'dex', 'flute', 'sitrus'),
    (None, None, None, 'uniform'),
)
POKEMON_ROWS = (
    (('blissey', '幸福蛋'), ('abra', '凯西'), ('charizard', '喷火龙')),
    (('kangaskhan', '袋兽'), ('electrode', '顽皮雷蛋'), ('lapras', '拉普拉斯')),
)
ITEM_ROWS = (
    ('liechi', 'sitrus'), ('magnet', 'potion'), ('cut', 'ball'),
    ('flute', 'uniform'), ('dex', 'egg'),
)


def box(origin, row, col, width=STEP, height=STEP):
    x, y = origin
    x += col * width
    y += row * height
    return x, y, x + width, y + height


def extract(document):
    scale = 4

    @lru_cache(maxsize=4)
    def page_image(page):
        pixels = document[page - 1].get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
        return Image.frombytes('RGB', (pixels.width, pixels.height), pixels.samples)

    def crop(slug, page, bounds, size, rotate=None):
        width, height = size
        if rotate is not None:
            width, height = height, width
        x0, y0, x1, y1 = bounds
        # Trim a fraction of a point to avoid paper or adjacent-card slivers
        # along the printed cut lines; keep the original printed border.
        inset = 0.25
        region = tuple(v * scale for v in (x0 + inset, y0 + inset, x1 - inset, y1 - inset))
        image = page_image(page).resize((width * scale, height * scale), Image.Resampling.LANCZOS, box=region)
        if rotate is not None:
            image = image.transpose(rotate)
        image.save(OUT / f'{slug}.webp', lossless=True, method=6)
        return f'{WEB_ROOT}/{slug}.webp'

    assets = []

    def add(slug, name, group, size, front, back, **metadata):
        assets.append(dict(
            id=f'pp-{slug}', type='card', name=name, group=group,
            groupLabel=GROUP_LABEL[group], width=size[0], height=size[1],
            front=front, back=back, **metadata,
        ))

    map_backs = {
        group: crop(f'{group}-back', 3, box(MAP_BACK_ORIGIN, row, 0), TILE)
        for group, row in [('town', 2), ('safari', 0)]
    }
    for row, tiles in enumerate(MAP_ROWS):
        group = 'safari' if row < 2 else 'town'
        for col, (slug, name, exits) in enumerate(tiles):
            front = crop(slug, 1, box(MAP_ORIGIN, row, col), TILE)
            # The tree lies at the bend between the west trail and its northern branch.
            extra = {'cutExit': 'N'} if slug == 'tree' else {}
            add(slug, name, group, TILE, front, map_backs[group], exits=list(exits), **extra)

    card_height = STEP * 1.4
    event_back = crop('event-back', 4, box(CARD_BACK_ORIGIN, 0, 0, height=card_height), CARD)
    for row, cards in enumerate(EVENT_ROWS):
        for col, slug in enumerate(cards):
            if slug:
                front = crop(slug, 2, box(CARD_ORIGIN, row, col, height=card_height), CARD)
                add(slug, ITEM_NAMES[slug], 'event', CARD, front, event_back)

    pokemon_back_origin = (157.127, 411.229)
    pokemon_back = crop('pokemon-back', 4, box(pokemon_back_origin, 0, 0, height=card_height), CARD)
    for row, cards in enumerate(POKEMON_ROWS, start=2):
        for col, (slug, name) in enumerate(cards):
            front = crop(slug, 2, box(CARD_ORIGIN, row, col, height=card_height), CARD)
            add(slug, name, 'pokemon', CARD, front, pokemon_back)

    for slug, name, front_col, back_col in [('hp', '血量卡', 0, 3), ('attack', '攻击卡', 2, 1), ('bag', '背包卡', 1, 2)]:
        front = crop(slug, 1, box((MAP_ORIGIN[0], TRACKER_Y), 0, front_col, height=card_height),
                     TRACKER, Image.Transpose.ROTATE_270)
        back = crop(f'{slug}-back', 3, box((MAP_BACK_ORIGIN[0], TRACKER_Y), 0, back_col, height=card_height),
                    TRACKER, Image.Transpose.ROTATE_90)
        add(slug, name, 'tracker', TRACKER, front, back)

    token_cell = dict(width=STEP * 0.5, height=STEP * 0.28)
    item_back = crop('item-back', 3, box(ITEM_BACK_ORIGIN, 0, 0, **token_cell), ITEM)
    for row, tokens in enumerate(ITEM_ROWS):
        for col, slug in enumerate(tokens):
            front = crop(f'item-{slug}', 1, box(ITEM_ORIGIN, row, col, **token_cell), ITEM)
            add(f'item-{slug}', ITEM_NAMES[slug], 'item', ITEM, front, item_back)

    marker = dict(width=STEP * 0.7, height=STEP * 0.7)
    player = crop('player', 2, box((439.370, 609.735), 0, 0, **marker), PLAYER)
    player_back = crop('player-back', 4, box((57.913, 609.653), 0, 0, **marker), PLAYER)
    add('player', '玩家指示物', 'marker', PLAYER, player, player_back)
    return assets


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Path to the original six-page PnP PDF')
    args = parser.parse_args()
    with pymupdf.open(args.source) as document:
        if not document.is_pdf or len(document) != 6 or any(
            abs(document[i].rect.width - 595.276) > 0.1 or abs(document[i].rect.height - 841.890) > 0.1
            for i in range(4)
        ):
            parser.error('expected the original six-page A4 print-and-play PDF')
        OUT.mkdir(parents=True, exist_ok=True)
        assets = extract(document)
    ASSET_MODULE.write_text(
        '// Generated by scripts/extract-pocket-pokemon.py\nexport const pocketPokemonAssets = '
        + json.dumps(assets, ensure_ascii=False, indent=2) + ';\n',
        encoding='utf-8',
    )
    print(f'Extracted {len(assets)} double-sided components; the rules pages were not exported.')


if __name__ == '__main__':
    main()
