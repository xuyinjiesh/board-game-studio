#!/usr/bin/env python3
"""Extract base Fields of Arle WebP artwork from a local TTS Images cache.

The source images and the Chinese localization are not licensed by this script.
Do not publicly redistribute outputs unless you have the necessary permission.
This script reads the explicit Images directory and, if available, checks the
texture mappings against the neighboring Workshop save. It does not use the network.
"""

import argparse
from dataclasses import dataclass
from io import BytesIO
import json
from pathlib import Path
import re

from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'public/assets/fields-of-arle'
MANIFEST = ROOT / 'src/games/fields-of-arle-assets.js'
PREFIX = 'httpcloud3steamusercontentcomugc'
IMAGE_SUFFIXES = {'.jpg', '.jpeg', '.png', '.webp'}


@dataclass(frozen=True)
class Artwork:
    file: str
    source: str
    size: int
    quality: int = 87
    crop: tuple[int, int, int, int] | None = None
    outline: tuple[tuple[int, int], ...] | None = None
    local_file: Path | None = None


@dataclass(frozen=True)
class Tile:
    art: Artwork
    name: str
    group: str
    count: int
    back: Artwork | None = None


BOARDS = {
    'action': Artwork('action-board', '2059883332599989751', 3000, 88),
    'home': Artwork('home-board', '2059883332599988731', 2400, 88),
    'travel': Artwork('travel-board', '2059883332599988965', 2400, 88),
    'supply': Artwork('supply-board', '2059883332599987306', 2400, 88),
}
# Without the Workshop thumbnail, fall back to the printed village illustration.
ARTWORK = (
    Artwork('cover', '2059883332599988965', 1200, 89, (700, 950, 1350, 1372)),
    Artwork('building-starter-back', '2059883332599992049', 650),
    Artwork('building-advanced-back', '2059883332599992509', 650),
    Artwork('building-minor-back', '2059883332599995205', 650),
    Artwork('building-major-back', '2059883332599993532', 650),
    Artwork('building-inn-back', '2059883332599990626', 650),
    Artwork('building-large-back', '2059883332599994542', 650),
)


def tile(file, name, group, count, source, back=None, *, size=650, back_file=None):
    art = Artwork(file, source, size)
    reverse = Artwork(back_file or f'{file}-back', back, size) if back else None
    return Tile(art, name, group, count, reverse)


def building(file, name, group, source):
    back = next(art for art in ARTWORK if art.file == f'building-{group}-back')
    return Tile(Artwork(f'building-{file}', source, 650), name, group, 1, back)


def token(file, name, group, count, source, crop, outline):
    return Tile(Artwork(f'resource-{file}', source, 180, 89, crop, outline), name, group, count)


# Exclude tea-symbol replacements, 3-player components, PDF scans and 3D textures.
# Indices and back associations were checked against the supplied TTS save 3046064881.
TILES = (
    building('novices-hut', '新手小屋', 'starter', '2059883332599991990'),
    building('farmers-house', '农夫小屋', 'starter', '2059883332599992122'),
    building('plow-makers-workshop', '耕犁工坊', 'starter', '2059883332599992230'),
    building('workshop', '工坊', 'starter', '2059883332599992312'),
    building('schnapps-distillery', '杜松子酒酿酒厂', 'advanced', '2059883332599992931'),
    building('colonists-house', '殖民屋', 'advanced', '2059883332599992991'),
    building('weaving-parlor', '织布室', 'advanced', '2059883332599993057'),
    building('wood-trade-station', '木材交易站', 'advanced', '2059883332599993123'),
    building('carpenters-workshop', '木匠工坊', 'advanced', '2059883332599993198'),
    building('loading-station', '装载站台', 'advanced', '2059883332599993266'),
    building('junkyard', '垃圾站', 'advanced', '2059883332599993340'),
    building('bakery', '面包房', 'minor', '2059883332599996427'),
    building('smithy', '铁匠铺', 'minor', '2059883332599996518'),
    building('cooperage', '制桶工厂', 'minor', '2059883332599996605'),
    building('turnery', '旋木工坊', 'minor', '2059883332599996672'),
    building('smokehouse', '烟熏小屋', 'minor', '2059883332599996734'),
    building('mill', '磨坊', 'major', '2059883332599994346'),
    building('weaving-mill', '织布厂', 'major', '2059883332599993965'),
    building('textile-house', '纺织厂', 'major', '2059883332599994272'),
    building('saddlery', '马具屋', 'major', '2059883332599994190'),
    building('waterfront-house', '海滨别墅', 'major', '2059883332599994097'),
    building('joinery', '细木工坊', 'major', '2059883332599994025'),
    building('farmers-inn', '农夫客栈', 'inn', '2059883332599991547'),
    building('dairy-inn', '牛奶小屋', 'inn', '2059883332599991638'),
    building('junk-dealers-inn', '垃圾清运客栈', 'inn', '2059883332599991699'),
    building('sluice-inn', '水闸客栈', 'inn', '2059883332599991773'),
    building('gulf-inn', '海湾客栈', 'inn', '2059883332599991846'),
    building('potters-inn', '陶人客栈', 'inn', '2059883332599991916'),
    building('berum-castle', '贝鲁姆城堡', 'large', '2059883332599994932'),
    building('lutetsburg-castle', '吕茨堡', 'large', '2059883332599995023'),
    building('village-church', '乡村教堂', 'large', '2059883332599994841'),
    tile('travel-norden', '诺登', 'travel', 2, '1617310718807388844', '1617310718807389395'),
    tile('travel-hage', '哈格', 'travel', 2, '1617310718807391144', '1617310718807391737'),
    tile('travel-berum', '比默', 'travel', 2, '1617310718807403696', '1617310718807403058'),
    tile('travel-dornum', '多尔努姆', 'travel', 2, '1617310718807406029', '1617310718807405612'),
    tile('travel-esens', '埃森', 'travel', 2, '1617310718807416324', '1617310718807415884'),
    tile('travel-emden', '埃姆登', 'travel', 2, '1617310718807409303', '1617310718807408695'),
    tile('travel-aurich', '奥里希', 'travel', 2, '1617310718807413900', '1617310718807412996'),
    tile('travel-leer', '莱尔', 'travel', 2, '1617310718807428783', '1617310718807428399'),
    tile('travel-bremen', '不莱梅', 'travel', 2, '1617310718807435752', '1617310718807435266'),
    tile('tile-stall', '畜棚', 'land', 7, '2059883332600000932', '2059883332600000992'),
    tile('tile-stable', '畜舍', 'land', 3, '2059883332600001170', '2059883332600001238'),
    tile('tile-forest', '森林', 'land', 5, '2059883332600001044', '2059883332600001113'),
    tile('tile-flax-field', '亚麻田', 'land', 14, '2059883332600001303', '2059883332600001371', back_file='tile-grain-field'),
    tile('tile-grain-field', '麦田', 'land', 0, '2059883332600001371'),
    tile('tile-small-moor', '小沼泽（木栈道）', 'land', 2, '2059883332600001448'),
    tile('tile-large-moor', '未排水沼泽', 'land', 6, '2059883332600332910', '2059883332600001744', size=1000),
    tile('tile-dike', '堤坝', 'land', 10, '2059883332600005047'),
    tile('vehicle-peat-boat', '泥炭船', 'vehicle', 6, '2059883332600004485', '2059883332600004567'),
    tile('vehicle-handcart', '手推车', 'vehicle', 2, '2059883332600004331', '2059883332600004415'),
    tile('vehicle-cart', '两轮马车', 'vehicle', 3, '2059883332600004134', '2059883332600004252'),
    tile('vehicle-carriage', '两轮车厢马车', 'vehicle', 3, '2059883332600003677', '2059883332600004055'),
    tile('resource-clay', '黏土', 'material', 24, '2059883332600004659', '2059883332600004725'),
    tile('resource-wood', '木材', 'material', 24, '2059883332600004790', '2059883332600004849'),
    tile('resource-linen', '亚麻布', 'clothing', 24, '2059883332600005107', '2059883332600005160'),
    tile('resource-woolen', '羊毛布', 'clothing', 24, '2059883332600005211', '2059883332600005268'),
    tile('resource-leather', '皮革', 'clothing', 24, '2059883332600005347', '2059883332600005422'),
    token('peat', '泥炭', 'fuel', 40, '2059883332599991445', (548, 612, 733, 794),
          ((8, 43), (94, 6), (177, 41), (177, 128), (99, 177), (11, 139))),
    token('horse', '马', 'animal', 20, '2059883332599991196', (360, 538, 573, 741),
          ((7, 29), (44, 6), (129, 45), (178, 24), (194, 49), (207, 87),
           (165, 109), (161, 175), (148, 184), (113, 196), (97, 186), (95, 140),
           (80, 141), (42, 163), (30, 152), (19, 108), (5, 101))),
    token('cattle', '牛', 'animal', 20, '2059883332599996605', (72, 202, 194, 309),
          ((5, 39), (6, 25), (12, 13), (24, 4), (39, 5), (72, 31),
           (87, 31), (98, 28), (109, 41), (118, 68), (114, 78), (96, 81),
           (78, 94), (64, 102), (48, 102), (44, 96), (42, 82), (32, 84),
           (23, 83), (14, 72), (15, 62), (8, 54))),
    token('sheep', '羊', 'animal', 20, '2059883332599996605', (194, 231, 283, 309),
          ((5, 23), (15, 13), (28, 9), (35, 5), (47, 8), (55, 8),
           (68, 17), (74, 27), (76, 36), (84, 43), (84, 54), (77, 63),
           (62, 67), (53, 73), (46, 70), (35, 69), (28, 64), (22, 65),
           (16, 57), (10, 58), (4, 47))),
)


def workshop_textures(save: Path) -> dict[str, set[str | None]]:
    """Index front/back associations for tiles at any nesting level in TTS."""
    def steam_id(url):
        match = re.search(r'/ugc/(\d+)/', url or '')
        return match.group(1) if match else None

    association = {}
    pending = [json.loads(save.read_text(encoding='utf-8-sig'))]
    while pending:
        node = pending.pop()
        if isinstance(node, dict):
            pending.extend(node.values())
            front = steam_id(node.get('ImageURL'))
            if front:
                association.setdefault(front, set()).add(steam_id(node.get('ImageSecondaryURL')))
        elif isinstance(node, list):
            pending.extend(node)
    return association


def check_workshop(save: Path) -> None:
    textures = workshop_textures(save)
    for tile in TILES:
        source = tile.art.source
        back = tile.back.source if tile.back else None
        if source not in textures and tile.art.file != 'tile-grain-field':
            raise ValueError(f'{tile.art.file}: front {source} missing from {save.name}')
        if back and back not in textures.get(source, ()):
            raise ValueError(f'{tile.art.file}: {source} / {back} pairing missing from {save.name}')


def source_image(source: Path, key: str) -> Path:
    matches = [p for p in source.glob(f'{PREFIX}{key}*')
               if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES]
    if len(matches) != 1:
        raise ValueError(f'Expected exactly one local image for ID {key}; found {len(matches)}')
    return matches[0]


def encode(source: Path, spec: Artwork) -> tuple[bytes, tuple[int, int]]:
    with Image.open(spec.local_file or source_image(source, spec.source)) as original:
        image = ImageOps.exif_transpose(original)
        if spec.crop:
            x0, y0, x1, y1 = spec.crop
            if not (0 <= x0 < x1 <= image.width and 0 <= y0 < y1 <= image.height):
                raise ValueError(f'{spec.file}: crop outside source image {image.size}')
            image = image.crop(spec.crop)
        if spec.file == 'cover' and spec.local_file:
            # Preserve the complete square Workshop cover in the table's wide frame.
            image = image.convert('RGB')
            frame = (round(image.height * 280 / 182), image.height)
            background = ImageOps.fit(image, frame).filter(ImageFilter.GaussianBlur(14))
            background.paste(image, ((frame[0] - image.width) // 2, 0))
            image = background
        alpha = 'A' in image.getbands() or 'transparency' in image.info
        image = image.convert('RGBA' if spec.outline or alpha else 'RGB')
        if spec.outline:
            mask = Image.new('L', image.size)
            ImageDraw.Draw(mask).polygon(spec.outline, fill=255)
            image.putalpha(mask.filter(ImageFilter.GaussianBlur(.6)))
        image.thumbnail((spec.size, spec.size), Image.Resampling.LANCZOS)
        buffer = BytesIO()
        image.save(buffer, format='WEBP', quality=spec.quality, method=6)
        return buffer.getvalue(), image.size


def manifest_text(dimensions: dict[str, tuple[int, int]]) -> str:
    def dims(file: str):
        width, height = dimensions[file]
        return dict(width=width, height=height)

    boards = {key: dict(file=art.file, **dims(art.file)) for key, art in BOARDS.items()}
    tiles = []
    for tile in TILES:
        row = dict(id=tile.art.file, name=tile.name, group=tile.group,
                   **dims(tile.art.file), count=tile.count)
        if tile.back:
            row['back'] = tile.back.file
        tiles.append(row)
    return (
        '// Generated by scripts/extract-fields-of-arle.py.\n'
        '// Source scans and translation are not represented as licensed for redistribution.\n'
        f"export const arleBoards = {json.dumps(boards, ensure_ascii=False, indent=2)};\n\n"
        f"export const arleTiles = {json.dumps(tiles, ensure_ascii=False, indent=2)};\n"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', type=Path, help='Explicit local TTS Mods/Images directory')
    parser.add_argument('--workshop', type=Path, help='TTS save; defaults to neighboring Workshop/3046064881.json when present')
    parser.add_argument('--check', action='store_true', help='Verify generated images and metadata without writing')
    parser.add_argument('--list', action='store_true', help='Print generated metadata without writing')
    args = parser.parse_args()
    if not args.images.is_dir():
        parser.error(f'Images directory not found: {args.images}')

    specs = [*BOARDS.values(), *ARTWORK]
    for tile in TILES:
        specs.append(tile.art)
        if tile.back:
            specs.append(tile.back)
    workshop = args.workshop or args.images.parent / 'Workshop' / '3046064881.json'
    if args.workshop or workshop.is_file():
        check_workshop(workshop)

    unique = {}
    for spec in specs:
        if unique.setdefault(spec.file, spec) != spec:
            raise ValueError(f'Conflicting artwork for output name: {spec.file}')
    thumbnail = workshop.parent / 'Thumbnails' / f'{workshop.stem}.png'
    if thumbnail.is_file():
        unique['cover'] = Artwork('cover', '', 1200, 89, local_file=thumbnail)
    encoded = {file: encode(args.images, spec) for file, spec in unique.items()}
    manifest = manifest_text({file: size for file, (_, size) in encoded.items()}).encode('utf-8')
    if args.list:
        print(manifest.decode('utf-8'), end='')
        return
    outputs = {ASSETS / f'{file}.webp': data for file, (data, _) in encoded.items()}
    outputs[MANIFEST] = manifest
    if args.check:
        stale = [str(path.relative_to(ROOT)) for path, data in outputs.items()
                 if not path.is_file() or path.read_bytes() != data]
        if stale:
            parser.exit(1, 'Missing or changed outputs:\n' + '\n'.join(stale) + '\n')
    else:
        ASSETS.mkdir(exist_ok=True, parents=True)
        for path, data in outputs.items():
            if not path.is_file() or path.read_bytes() != data:
                path.write_bytes(data)
    total = sum(len(data) for data, _ in encoded.values())
    print(f"{'Checked' if args.check else 'Generated'} {len(encoded)} WebP images ({total:,} bytes) and the asset manifest.")


if __name__ == '__main__':
    main()
