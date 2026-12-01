#!/usr/bin/env python3
"""Extract the supplied eight-page Chinese Tin Realm print-and-play PDF.

    uv run --no-project --with pymupdf==1.26.7 --with pillow==12.1.1 \
        python scripts/extract-tin-realm.py /path/to/锡王国分享素材.pdf

The source is read-only. The default destination is public/assets/tin-realm.
Both sides are upright as printed; duplex reverses column order, not the art.
"""

from argparse import ArgumentParser
from collections import Counter
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import json

import pymupdf
from PIL import Image


DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / "public/assets/tin-realm"
SCALE = 3  # 216 dpi; source PDF coordinates are in points (72 per inch).
# Boundaries read from the PDF's printers' marks, not from raster edges.
X_LARGE = (4.25, 199.84, 395.43, 591.02)
Y_LARGE = (21.26, 287.72, 554.17, 820.63)
X_SMALL_ODD = (4.25, 145.98, 287.72, 429.45, 571.18)
X_SMALL_EVEN = (24.09, 165.83, 307.56, 449.29, 591.02)
Y_SMALL = (21.26, 216.85, 412.44, 608.03, 803.62)


def cell(page, row, col):
    """A sheet slot, given a one-based page and zero-based row/column."""
    if page <= 4:
        xs, ys = X_LARGE, Y_LARGE
        if page in (3, 4) and row == 2 and col != (0 if page == 3 else 2):
            xs = (199.84, 341.58, 483.31) if page == 3 else (111.97, 253.70, 395.43)
            col -= int(page == 3)
            return page, (xs[col], Y_LARGE[2], xs[col + 1], 749.76)
    else:
        xs = X_SMALL_ODD if page % 2 else X_SMALL_EVEN
        ys = Y_SMALL
    return page, (xs[col], ys[row], xs[col + 1], ys[row + 1])


def reverse(slot):
    page, row, col = slot
    return page + 1, row, (2 if page <= 4 else 3) - col


def source_face(slot):
    page, bounds = cell(*slot)
    return {"page": page, "row": slot[1] + 1, "column": slot[2] + 1, "cropPt": bounds}


# Ground truth for all 50 physical cards. Shared deck patterns have a single
# image, but every physical back keeps its own duplex page/row/column in JSON.
EVENTS = (
    ("altar", "祭坛", "camp", "营地", (1, 0, 0)),
    ("crossroads", "十字路口", "mushrooms", "蘑菇林", (1, 0, 1)),
    ("oak-guardian", "橡木守护者", "maze", "迷宫", (1, 0, 2)),
    ("wanderer", "流浪者", "water", "水源", (1, 1, 0)),
)
HEROES = (
    ("dwarf", "矮人", "ranger", "游侠", (1, 1, 1), (8, 8, 1), (4, 3, (2, 5, 7), ("shortbow", "raven"))),
    ("caveman", "穴居人", "sentry", "哨兵", (1, 1, 2), (7, 7, 0), (5, 2, (2, 5, 8), ("helmet", "longsword"))),
    ("elf", "森林精灵", "wizard", "巫师", (1, 2, 0), (7, 9, 1), (2, 4, (2, 4, 6), ("staff", "charm"))),
    ("satyr", "半羊人", "ratcatcher", "捕鼠人", (1, 2, 1), (7, 8, 2), (2, 3, (2, 4, 6), ("staff", "toolkit", "charm"))),
)
GEAR = (
    ("shortbow", "短弓", "staff", "法杖", (5, 2, 2)),
    ("helmet", "铁盔", "raven", "乌鸦", (5, 2, 3)),
    ("charm", "护身符", "longsword", "长剑", (5, 3, 0)),
)
ENEMIES = (
    ("spider", "灾厄蜘蛛", (5, 3, 1), 4, 1, 0, 1, False),
    ("crawler", "爬行骨", (5, 3, 2), 4, 0, 2, 1, True),
    ("bandit", "强盗", (5, 3, 3), 4, 1, 1, 1, False),
    ("wolf", "恐狼", (7, 0, 0), 4, 2, 0, 1, False),
    ("hunter", "骸骨猎人", (7, 0, 1), 4, 1, 1, 1, True),
    ("golem", "颅骨魔像", (7, 0, 2), 5, 3, 3, 2, True),
    ("bloodcap", "血冠菇", (7, 0, 3), 5, 0, 1, 2, False),
    ("lich", "巫妖", (7, 1, 0), 5, 2, 0, 2, False),
    ("rat", "暗黑鼠", (7, 1, 1), 2, 0, 0, 1, False),
)
LOOT = (
    ("leaf", "烟叶", (7, 1, 2)),
    ("heart", "树之心", (7, 1, 3)),
    ("elixir", "灵药", (7, 2, 0)),
    ("dust", "烟尘粉", (7, 2, 1)),
    ("axe", "战斧", (7, 2, 2)),
    ("sunblade", "日曜之刃", (7, 2, 3)),
    ("path-map", "路径图", (7, 3, 0)),
    ("antidote", "解毒剂", (7, 3, 1)),
    ("redemption", "救赎", (7, 3, 2)),
)
# Each results tuple is the printed enemy/trap/encounter/loot on the REVERSE.
# These results are used with a different exploration card during play.
EXPLORATION = (
    ("obelisk", "方尖碑", (3, 2, 1), "water skull", "trap loot", ("hunter", ("health", 1), "mushrooms", "elixir")),
    ("old-ferry", "古渡口", (3, 2, 2), "water water", "enemy encounter", ("rat", ("health", 2), "oak-guardian", "elixir")),
    ("dead-coast", "亡者海岸", (5, 0, 0), "mountain water", "trap enemy", ("random", ("energy", 2), "crossroads", "random")),
    ("bone-rock", "白骨岩", (5, 0, 1), "forest skull", "enemy loot", ("lich", ("poison", 1), "oak-guardian", "leaf")),
    ("dark-pool", "黑暗深潭", (5, 0, 2), "mountain mountain", "enemy water", ("bloodcap", ("poison", 1), "rat", "heart")),
    ("dead-oak", "枯亡橡树", (5, 0, 3), "skull forest", "encounter camp", ("crawler", None, "wanderer", "path-map")),
    ("dark-forest", "幽暗森林", (5, 1, 0), "forest forest", "enemy", ("golem", ("energy", 2), "maze", "empty")),
    ("fear-pyramid", "恐惧金字塔", (5, 1, 1), "skull skull", "loot", ("wolf", None, "altar", "sunblade")),
    ("mountain-nest", "山巅巢穴", (5, 1, 2), "mountain forest", "enemy camp", ("rat", ("health", 2), "maze", "antidote")),
    ("lakeshore", "湖岸", (5, 1, 3), "water mountain", "trap encounter", ("bandit", ("energy", 1), "mushrooms", "dust")),
    ("lost-spring", "失落之泉", (5, 2, 0), "forest mountain", "encounter water camp", ("random", ("energy", 2), "wanderer", "random")),
    ("lovers-harbor", "情人港湾", (5, 2, 1), "skull water", "encounter water", ("spider", ("health", 1), "altar", "axe")),
    ("dead-zone", "死寂地带", (7, 3, 3), "skull skull", "trap loot", ("random", ("poison", 2), "wanderer", "random")),
)

# Measured at 124 DPI; output JSON converts these to image-local fractions.
# The sequence always goes from Start to Finish, regardless of a card's side.
MAPS = (
    ("start", "起点地图", (3, 1, 0),
     (("start", 195, 565), ("space", 62, 652), ("space", 246, 855)),
     (("start", 869, 565), ("space", 738, 652), ("space", 747, 822), ("space", 923, 855))),
    ("central", "中部地图", (3, 1, 1),
     (("space", 431, 861), ("camp", 478, 692), ("space", 550, 569)),
     (("space", 431, 861), ("space", 594, 880), ("camp", 478, 692), ("space", 550, 569))),
    ("lake", "湖区地图", (3, 1, 2),
     (("space", 805, 577), ("water", 790, 797), ("space", 924, 895)),
     (("space", 130, 577), ("space", 234, 689), ("water", 116, 797), ("space", 250, 895))),
    ("finish", "终点地图", (3, 2, 0),
     (("camp", 174, 1258), ("space", 237, 1136), ("finish", 258, 1003)),
     (("camp", 850, 1258), ("space", 942, 1338), ("space", 914, 1136), ("finish", 934, 1003))),
)


def columns(ys, columns_top_to_bottom):
    return {value: (x, y) for x, values in columns_top_to_bottom for value, y in zip(values, ys, strict=True)}


TRACKS = (
    ("health", "生命值／毒素指示卡", (3, 0, 0), {
        "healthPoison": columns((144, 199, 255, 310, 365), (
            (86, (14, 13, 12, 11, 10)), (175, (9, 8, 7, 6, 5)), (263, (4, 3, 2, 1, 0))))}),
    ("energy-food", "能量值／食物指示卡", (3, 0, 1), {
        "energy": {0: (498, 470), 7: (498, 99), **columns((155, 210, 265, 321, 376, 431), (
            (435, (13, 12, 11, 10, 9, 8)), (498, (6, 5, 4, 3, 2, 1))))},
        "food": {0: (598, 426), **columns((155, 210, 265, 321, 376), ((598, (5, 4, 3, 2, 1)),))}}),
    ("favor", "声望指示卡", (3, 0, 2), {
        "favor": {0: (937, 423), **columns((142, 198, 253, 309, 364), (
            (760, (15, 14, 13, 12, 11)), (849, (10, 9, 8, 7, 6)), (937, (5, 4, 3, 2, 1))))}}),
    ("time-enemy", "日晷／敌人生命值指示卡", (1, 2, 2), {
        "day": dict(enumerate(((758, 1142), (750, 1078), (786, 1025), (848, 1003),
                               (910, 1025), (945, 1078), (939, 1142)), 1)),
        "enemyHealth": columns((1195, 1250, 1305, 1361), (
            (765, (12, 11, 10, 9)), (850, (8, 7, 6, 5)), (933, (4, 3, 2, 1))))}),
)


def normalized(box, x, y):
    left, top, right, bottom = box
    # 124-DPI measurement coordinates to PDF points.
    xy = ((x * 72 / 124 - left) / (right - left), (y * 72 / 124 - top) / (bottom - top))
    if not all(0 <= v <= 1 for v in xy):
        raise ValueError(f"Point ({x}, {y}) is outside {box}")
    return [round(v, 4) for v in xy]


def join_horizontally(images):
    if len({image.height for image in images}) != 1:
        raise ValueError("Cannot align images of different heights")
    result = Image.new("L", (sum(image.width for image in images), images[0].height))
    x = 0
    for image in images:
        result.paste(image, (x, 0))
        x += image.width
    return result


class Extraction:
    def __init__(self, doc):
        self.doc = doc
        self.cards = []
        self.files = {}
        self.images = {}
        self.pages = {}
        self.slots = set()

    def raster(self, slot):
        page, box = cell(*slot)
        if page not in self.pages:
            pix = self.doc[page - 1].get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE),
                                               colorspace=pymupdf.csGRAY, alpha=False)
            self.pages[page] = Image.frombytes("L", (pix.width, pix.height), pix.samples)
        bounds = tuple(coord * SCALE for coord in box)
        size = (round(bounds[2] - bounds[0]), round(bounds[3] - bounds[1]))
        return self.pages[page].transform(size, Image.Transform.EXTENT, bounds, Image.Resampling.BICUBIC)

    def write_image(self, path, image):
        if path in self.images:
            raise ValueError(f"Duplicate image name: {path}")
        encoded = BytesIO()
        image.save(encoded, "WEBP", quality=92, method=6)
        # Decode every delivered image before publishing.
        with Image.open(encoded) as decoded:
            decoded.load()
            lo, hi = decoded.convert("L").getextrema()
            if decoded.size != image.size or lo == hi:
                raise ValueError(f"Invalid or empty image: {path}")
        self.files[path] = encoded.getvalue()
        self.images[path] = {"width": image.width, "height": image.height}
        return path

    def add(self, group, id_, name, slot, back_id=None, back_name=None, **data):
        id_ = f"{group}-{id_}"
        back_slot = reverse(slot)
        for claimed in (slot, back_slot):
            if claimed in self.slots:
                raise ValueError(f"Physical sheet slot assigned twice: {claimed}")
            self.slots.add(claimed)
        front = self.write_image(f"cards/{id_}-front.webp", self.raster(slot))
        back = f"cards/{group}-back.webp" if group in ("enemy", "loot") else f"cards/{id_}-back.webp"
        if back not in self.images:
            self.write_image(back, self.raster(back_slot))
        asset = dict(id=id_, group=group, name=name, front=front, back=back,
                     **self.images[front], frontSource=source_face(slot), backSource=source_face(back_slot), **data)
        if back_id is not None:
            asset["backId"] = back_id
        if back_name is not None:
            asset["backName"] = back_name
        self.cards.append(asset)
        return asset

    def map_fan(self, face):
        return join_horizontally([self.raster(slot if face == "front" else reverse(slot)) for _, _, slot, *_ in MAPS])


def extract(doc, source, include_source):
    if len(doc) != 8 or any(p.rotation != 0 or abs(p.rect.width - 595.276) > .1 or
                            abs(p.rect.height - 841.89) > .1 for p in doc):
        raise ValueError("Expected the eight portrait A4 sheets of 锡王国分享素材.pdf")
    e = Extraction(doc)
    for id_, name, back_id, back_name, slot in EVENTS:
        e.add("event", id_, name, slot, back_id, back_name)
    for id_, name, back_id, back_name, slot, starting, bonus in HEROES:
        e.add("hero", id_, name, slot, back_id, back_name, promo=id_ == "satyr",
              race=dict(zip(("health", "energy", "food"), starting)),
              job=dict(zip(("health", "energy", "damage", "gear"), bonus)))
    for id_, name, back_id, back_name, slot in GEAR:
        e.add("gear", id_, name, slot, back_id, back_name)
    for id_, name, slot, hp, attack, defense, favor, undead in ENEMIES:
        e.add("enemy", id_, name, slot, back_name="敌人牌库",
              health=hp, attack=attack, defense=defense, favor=favor, undead=undead)
    for id_, name, slot in LOOT:
        e.add("loot", id_, name, slot, back_name="战利品牌库", promo=id_ == "redemption")
    for id_, name, slot, edges, icons, (enemy, trap, encounter, loot) in EXPLORATION:
        e.add("explore", id_, name, slot, back_name="探索结果", promo=id_ == "dead-zone",
              edges=dict(zip(("left", "right"), edges.split())), icons=icons.split(),
              results=dict(enemy=enemy, trap=dict(stat=trap[0], amount=trap[1]) if trap else None,
                           encounter=encounter, loot=loot))

    route_cards = []
    for id_, name, slot, front_nodes, back_nodes in MAPS:
        card = e.add("map", id_, name, slot, back_name=f"{name}（困难面）")
        route_cards.append(card["id"])
        card["nodes"] = {face: [dict(kind=kind, xy=normalized(card[f"{face}Source"]["cropPt"], x, y))
                                for kind, x, y in nodes]
                         for face, nodes in (("front", front_nodes), ("back", back_nodes))}
    map_front = e.write_image("map.webp", e.map_fan("front"))
    map_back = e.write_image("map-alt.webp", e.map_fan("back"))

    track_cards = []
    for id_, name, slot, tracks in TRACKS:
        card = e.add("track", id_, name, slot, back_name="装饰插画")
        track_cards.append(card["id"])
        box = card["frontSource"]["cropPt"]
        card["centers"] = {key: {n: normalized(box, *points[n]) for n in sorted(points)}
                           for key, points in tracks.items()}
        # No zero glyph is printed on these three tracks; these are off-grid resting points.
        if id_ == "energy-food":
            card["unprintedValues"] = {"energy": [0], "food": [0]}
        if id_ == "favor":
            card["unprintedValues"] = {"favor": [0]}
    tracks = e.write_image("tracks.webp", join_horizontally([e.raster(slot) for _, _, slot, _ in TRACKS[:3]]))

    page_counts = dict(sorted(Counter(page for page, _, _ in e.slots).items()))
    if list(page_counts.values()) != [9, 9, 9, 9, 16, 16, 16, 16]:
        raise ValueError(f"Unexpected duplex coverage: {page_counts}")
    source_bytes = source.read_bytes()
    source_info = {"filename": source.name, "pages": len(doc), "sha256": sha256(source_bytes).hexdigest(),
                   "slotsPerPage": page_counts}
    if include_source:
        e.files["sheets-zh.pdf"] = source_bytes
        source_info["pdf"] = "sheets-zh.pdf"
    manifest = {"version": 1, "source": source_info, "assetBase": "/assets/tin-realm/",
                "coordinateSystem": "Image-local [x, y] fractions from the upper-left; x right, y down.",
                "cards": e.cards, "images": e.images,
                "map": {"cardOrder": route_cards, "front": map_front, "back": map_back},
                "tracks": {"cardOrder": track_cards, "threeCardFront": tracks}}
    e.files["manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    return e.files, len(e.cards), len(e.images)


def publish(staged, output, source, force):
    updates = []
    for relative, data in staged.items():
        target = output / relative
        exists = target.exists()
        if target.resolve() == source or (exists and target.samefile(source)):
            raise ValueError(f"Output would overwrite the input PDF: {target}")
        if exists:
            if target.read_bytes() == data:
                continue
            if not force:
                raise ValueError(f"Output already exists and differs: {target} (use --force to replace)")
        updates.append((target, data, exists))
    # Publish the manifest last, so newly generated references never point to missing assets.
    for target, data, exists in updates:
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("wb" if exists else "xb") as output_file:
            output_file.write(data)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, help="Path to the original eight-page Chinese PNP PDF")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--include-source", action="store_true", help="Also copy the source PDF as sheets-zh.pdf")
    parser.add_argument("--force", action="store_true", help="Replace generated files that differ")
    args = parser.parse_args()
    source, output = args.pdf.resolve(), args.output.resolve()
    try:
        with pymupdf.open(source) as doc:
            staged, cards, images = extract(doc, source, args.include_source)
        publish(staged, output, source, args.force)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"Extraction failed: {exc}\n")
    print(f"Extracted {cards} cards ({images} WebP images) to {output}")


if __name__ == "__main__":
    main()
