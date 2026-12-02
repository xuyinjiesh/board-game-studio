"""Extract local Traditional Chinese Kingdom Legacy: Feudal Kingdom artwork.

Usage: python scripts/extract-kingdom-legacy.py <pack-root-or-Mods-or-Images>
Requires Python 3.10+ and Pillow 9.1+. Reads the local source and Workshop save;
never downloads art.
Local use was requested; public redistribution rights have not been verified.
"""

import argparse
import json
from pathlib import Path
import re

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/kingdom-legacy'
MANIFEST = ROOT / 'src/games/kingdom-legacy-assets.js'
ASSET_BASE = '/assets/kingdom-legacy/'

# The source dimensions aren't always an exact multiple of the grid dimensions.
# These measured pitches are the *actual* sharp tile seams. Size the last row and
# column to the source edge, without cropping into or importing adjacent art.
# front, reverse, first serial, source image size and (x, y) pitch per side
ATLAS_PAIRS = (
    ('WGXWLC1Z.png', 'WGXWLC1F.png', 0, ((4060, 3960), (406, 566)), ((4060, 3996), (406, 571))),
    ('WGXWLC2Z.png', 'WGXWLC2F.png', 70, ((4060, 4036), (406, 576)), ((4028, 4060), (403, 580))),
)

# Rulebook and card appendix: https://www.kingdomlegacygame.com/expansions/FeudalKingdom
# 00 and 139 are bookends, not the parchment instructions discovered mid-game.
PARCHMENTS = {23, 24, 30, 37, 47, 68}
CHOOSE_SIDE = {13, 38, 39, 40, 41, 42, 55, 69, 70, 92, 94, 95, 100, 101, 102,
               107, 116, 121, 122, 126, 127}
GENERIC_BACKS = {24, 30, 37, 47, 87, 88, 90, 108, 113, 114, 115, 117}
# Only these early cards are flagged as known permanent on both faces; the play
# module can let players manage other permanent cards/stages manually.
PERMANENT_ON_BOTH_FACES = {25, 26, 27}
RULE_SOURCES = ('WGXWLGZ1.jpg', 'WGXWLGZ2.jpg')


def mods_directory(path):
    for mods in (path, path / 'Mods', path.parent):
        if (mods / 'Images').is_dir() and (mods / 'Workshop/WGXWL.json').is_file():
            return mods
    raise ValueError('Expected Mods/Images and Mods/Workshop/WGXWL.json in the local pack.')


def card_number(state):
    card_id = state.get('CardID')
    if not isinstance(card_id, int):
        return None
    deck_id, slot = divmod(card_id, 100)
    atlas = state.get('CustomDeck', {}).get(str(deck_id), {})
    for front, back, first, _, _ in ATLAS_PAIRS:
        if atlas.get('FaceURL') != front:
            continue
        if (atlas.get('BackURL'), atlas.get('NumWidth'), atlas.get('NumHeight'), atlas.get('UniqueBack')) != (
            back, 10, 7, True
        ) or not 0 <= slot < 70:
            raise ValueError(f'Unexpected face/back atlas or slot for TTS CardID {card_id}.')
        return first + slot
    return None


def read_card_names(workshop):
    # These are the named physical cards in the opening deck and the two bags.
    # The unnamed 70-card decks are templates for alternate TTS states, not
    # additional physical cards. Scan alternate states because #69's object was
    # saved on its F/Z state, with the canonical numbered Z face in state 1.
    names = {}
    for obj in workshop['ObjectStates']:
        for card in obj.get('ContainedObjects', []):
            if not card.get('Nickname'):
                continue
            for state in (card, *card.get('States', {}).values()):
                number = card_number(state)
                if number is None:
                    continue
                if number in names:
                    raise ValueError(f'Duplicate physical card #{number}.')
                label = state['Nickname']
                prefix = f'{number:02d} '
                if label.startswith(prefix):
                    label = label[len(prefix):]
                elif number == 139 and label.startswith('END '):
                    label = label[4:]
                elif number != 69:
                    raise ValueError(f'Nickname does not match slot #{number}: {label!r}.')
                names[number] = label
    if set(names) != set(range(140)):
        raise ValueError(f'Missing physical cards: {sorted(set(range(140)) - set(names))}.')
    return names


def card_face(number, side):
    return f'card-{number:02d}-{side}.webp'


def save_webp(image, name, quality):
    image.save(OUT / name, 'WEBP', quality=quality, method=6)


def crop_atlas(source, spec, first, side):
    filename, (size, (pitch_x, pitch_y)) = spec
    with Image.open(source / filename) as original:
        if original.size != size:
            raise ValueError(f'Unexpected atlas size for {filename}: {original.size}, expected {size}.')
        # Every pixel in the four card atlases is opaque. Keep the original
        # orientation, including stage pairs and single inverted reverse sides.
        image = original.convert('RGB')
    for slot in range(70):
        row, col = divmod(slot, 10)
        crop = image.crop((col * pitch_x, row * pitch_y,
                           (col + 1) * pitch_x if col < 9 else size[0],
                           (row + 1) * pitch_y if row < 6 else size[1]))
        save_webp(crop, card_face(first + slot, side), quality=91)


def registered_stickers(workshop):
    stickers = []
    for decal in workshop['DecalPallet']:
        filename = decal.get('ImageURL', '')
        match = re.fullmatch(r'WGXWLTZ(\d+K?|X[12])\.png', filename)
        if match:
            code = match[1]
            stickers.append((code, decal['Name'].partition('：')[2] or decal['Name'], filename))
    expected = {*(str(num) for num in [*range(1, 9), 10, 11, 16]), '13K', 'X1', 'X2'}
    if len(stickers) != len(expected) or {code for code, _, _ in stickers} != expected:
        raise ValueError('The Workshop save does not contain the expected sticker and marker palette.')
    return sorted(stickers, key=lambda item: (item[0].startswith('X'), item[0].rjust(2, '0')))


def render_manifest(names, stickers):
    def encode(value):
        return json.dumps(value, ensure_ascii=False)

    # Store names by number in groups of ten and compute the stable paths in JS.
    name_lines = ''.join(f'  {encode([names[n] for n in range(i, i + 10)])[1:-1]},\n'
                         for i in range(0, len(names), 10))
    front_grids = [front_grid for _, _, _, front_grid, _ in ATLAS_PAIRS]
    grid_sizes = [[pitch_y, height - 6 * pitch_y] for (_, height), (_, pitch_y) in front_grids]
    flag_sets = ''.join(f'const {flag} = new Set({encode(sorted(numbers))});\n' for flag, numbers in (
        ('parchment', PARCHMENTS), ('chooseSide', CHOOSE_SIDE), ('genericBack', GENERIC_BACKS),
        ('permanent', PERMANENT_ON_BOTH_FACES),
    ))
    sticker_lines = ''.join(f'  {encode(item)},\n' for item in stickers)
    rule_names = [f'rules-{i:02d}.webp' for i in range(1, len(RULE_SOURCES) + 1)]
    return (
        '// Generated by scripts/extract-kingdom-legacy.py; do not edit by hand.\n'
        '// Artwork is from a locally supplied Traditional Chinese pack; public redistribution rights unverified.\n'
        f'export const KINGDOM_LEGACY_ASSET_BASE = {encode(ASSET_BASE)};\n\n'
        'const path = (filename) => KINGDOM_LEGACY_ASSET_BASE + filename;\n'
        'const serial = (number) => String(number).padStart(2, "0");\n'
        f'const cardNames = [\n{name_lines}];\n'
        f'const frontHeights = {encode(grid_sizes)};\n'
        f'{flag_sets}\n'
        'const kind = (number) => number === 0 ? "intro" : number <= 10 ? "starter"\n'
        '  : number <= 70 ? "round" : number <= 135 ? "effect" : number <= 138 ? "expansion" : "end";\n'
        'const cards = cardNames.map((name, number) => ({\n'
        '  number, name, kind: kind(number),\n'
        '  front: path(`card-${serial(number)}-front.webp`),\n'
        '  back: path(`card-${serial(number)}-back.webp`),\n'
        '  width: 406, height: frontHeights[Math.floor(number / 70)][number % 70 >= 60 ? 1 : 0],\n'
        '  parchment: parchment.has(number), chooseSide: chooseSide.has(number), genericBack: genericBack.has(number),\n'
        '  ...(permanent.has(number) ? { permanent: true } : {}),\n'
        '}));\n\n'
        f'const stickerAssets = [\n{sticker_lines}]\n'
        '  .map(([code, name, width, height]) => ({\n'
        '    code, name, width, height, src: path(`sticker-${serial(code.toLowerCase())}.webp`),\n'
        '  }));\n\n'
        'export const kingdomLegacyAssets = {\n'
        '  basePath: KINGDOM_LEGACY_ASSET_BASE,\n'
        '  commonBack: path("card-24-back.webp"),\n'
        '  cards,\n'
        f'  rules: {encode(rule_names)}.map(path),\n'
        '  stickers: stickerAssets.map(({ src }) => src),\n'
        '  stickerAssets,\n'
        '};\n'
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='root of the local Traditional Chinese pack, Mods, or Mods/Images')
    args = parser.parse_args()
    mods = mods_directory(args.source.resolve())
    source = mods / 'Images'
    workshop = json.loads((mods / 'Workshop/WGXWL.json').read_text(encoding='utf-8-sig'))
    names = read_card_names(workshop)
    decal_sources = registered_stickers(workshop)
    rule_images = {obj.get('CustomImage', {}).get('ImageURL') for obj in workshop['ObjectStates']}
    if not set(RULE_SOURCES).issubset(rule_images):
        raise ValueError('The Workshop save does not reference both rule scans.')
    inputs = {filename for front, back, *_ in ATLAS_PAIRS for filename in (front, back)}
    inputs.update(RULE_SOURCES)
    inputs.update(filename for _, _, filename in decal_sources)
    missing = sorted(filename for filename in inputs if not (source / filename).is_file())
    if missing:
        raise ValueError(f'Missing source images: {", ".join(missing)}.')

    OUT.mkdir(parents=True, exist_ok=True)
    for front, back, first, front_grid, back_grid in ATLAS_PAIRS:
        crop_atlas(source, (front, front_grid), first, 'front')
        crop_atlas(source, (back, back_grid), first, 'back')
    for index, filename in enumerate(RULE_SOURCES, 1):
        with Image.open(source / filename) as original:
            image = original.convert('RGB')
            image.thumbnail((3400, 3400), Image.Resampling.LANCZOS)
            save_webp(image, f'rules-{index:02d}.webp', quality=92)
    stickers = []
    for code, name, filename in decal_sources:
        with Image.open(source / filename) as original:
            image = original.convert('RGBA')
            save_webp(image, f'sticker-{code.lower().zfill(2)}.webp', quality=92)
            stickers.append((code, name, image.width, image.height))
    MANIFEST.write_text(render_manifest(names, stickers), encoding='utf-8', newline='\n')
    print(f'Prepared {len(names)} double-sided cards, {len(RULE_SOURCES)} rule pages and {len(stickers)} stickers/markers.')


if __name__ == '__main__':
    main()
