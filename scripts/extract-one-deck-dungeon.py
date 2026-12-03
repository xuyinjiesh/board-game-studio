"""Extract Chinese One Deck Dungeon card art from the local TTS cache.

Requires Pillow with WebP support. Run from any directory:
  python -B scripts/extract-one-deck-dungeon.py [<source-package-or-Mods-directory>]
  python -B scripts/extract-one-deck-dungeon.py --check [<source-package-or-Mods-directory>]

Source: Thels' Tabletop Simulator Workshop item 674962747
(https://steamcommunity.com/sharedfiles/filedetails/?id=674962747), with the
local Chinese image replacements credited to 无痕. No downloads are performed.
"""
import argparse
from collections import Counter, defaultdict
from dataclasses import dataclass
from functools import lru_cache
from io import BytesIO
import json
from pathlib import Path
import re

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MODS = Path(r'D:\Art\PNP\迷你地下城基础+扩展 个人汉化by无痕\Mods')
ASSET_DIR = ROOT / 'public/assets/one-deck-dungeon'
MODULE = ROOT / 'src/games/one-deck-dungeon-assets.js'
ASSET_URL = '/assets/one-deck-dungeon/'

LABELS = {
    'dungeon': '地城 / 首领', 'dungeon-floor': '地城楼层', 'hero': '英雄',
    'dungeon-table': '完整地城', 'dungeon-marker': '地城标记',
    'encounter': '遭遇', 'level': '等级', 'stairs': '楼梯', 'reference': '参考',
    'basic-skill': '基础技能', 'basic-potion': '基础药剂', 'campaign': '战役',
}
HEROES = {
    'base': [('Rogue', '盗贼'), ('Warrior', '战士'), ('Archer', '弓箭手'),
             ('Mage', '法师'), ('Paladin', '圣骑士')],
    'forest': [('Hunter', '猎人'), ('Warden', '守望者'), ('Slayer', '屠戮者'),
               ('Druid', '德鲁伊'), ('Alchemist', '炼金术师')],
    'promo': [('Caliana', '卡莲娜')],
}
DUNGEONS = {
    'base': [("Dragon's Cave", '龙穴', 'Dragon'), ("Hydra's Reef", '九头蛇矿洞', 'Hydra'),
             ("Yeti's Cavern", '雪人洞穴', 'Yeti'), ("Lich's Tomb", '巫妖墓穴', 'Lich'),
             ("Minotaur's Maze", '米诺陶的迷宫', 'Minotaur')],
    'forest': [('The Mudlands', '泥岸地', 'Mud Golem'), ('Realm of Venom', '毒液国度', 'Poison Elemental'),
               ('The Vile Roots', '邪恶根须', 'Corrupted Tree'), ('Lair of Indrax', '毒龙巢穴', 'Indrax'),
               ('Smoldering Ruins', '闷烧废墟', 'Fire Giant')],
    'promo': [("Phoenix's Den", '凤凰之巢', 'Phoenix')],
}
# The first and second copies of each title have different loot. Match the
# exact TTS slot, not the nickname alone. The order/labels below were checked
# against the two 9×5 Chinese sheets (the last cell is not an encounter).
ENCOUNTERS = {
    'base': ('dungeon cards (base game)', [
        ('Arrow Wall', '箭墙'), ('Bandit', '强盗'), ('Bear Traps', '捕熊陷阱'), ('Beetle', '甲虫'),
        ('Boulder', '滚石'), ('Cave-in', '塌方'), ('Fire Elemental', '火元素'), ('Flame Statues', '喷火雕像'),
        ('Force Wall', '原力墙'), ('Glooping Ooze', '软泥怪'), ('Goblin', '哥布林'), ('Ice Elemental', '冰元素'),
        ('Locked Door', '上锁的门'), ('Ogre', '食人魔'), ('Phantom', '幻影'), ('Pit of Spikes', '尖刺陷阱'),
        ('Plague Rat', '瘟疫鼠'), ('Rune Puzzle', '符文拼图'), ('Shadow', '阴影'), ('Skeleton', '骷髅'),
        ('Spiked Log', '钉木'), ('Wraith', '幽灵'),
    ]),
    'forest': ('dungeon cards (forest of shadows)', [
        ('Bramble Field', '荆棘荒野'), ('Dire Boar', '凶暴野猪'), ('Eyeshroom', '眼蘑'), ('Forest Wyrm', '岩石亚龙'),
        ('Giant Spider', '巨型蜘蛛'), ('Gnoll', '豺狼人'), ('Great Spirit', '伟大神灵'), ('Gublin', '古布林'),
        ('Moss Golem', '苔藓魔像'), ('Panther', '黑豹'), ('Poison Cloud', '毒雾'), ('Razorbark', '剃刀皮'),
        ('Rope Bridge', '绳桥'), ('Rune Circle', '符文石环'), ('Shadowstalker', '暗影猎手'), ('Sharp Cliffs', '尖锐悬崖'),
        ('Spikalon', '刺针怪'), ('Thornspitter', '棘刺喷射者'), ('Trickster', '诈术师'), ('Vine Trap', '藤蔓陷阱'),
        ('Vortex Stone', '漩涡石'), ('Wisp', '小精灵'),
    ]),
}
POTIONS = [('Aid', '援助'), ('Antidote', '解毒剂'), ('Experience', '经验'), ('Imagination', '想象力')]
SKILLS = [('True Strike', '真实打击'), ('Precision', '精准'), ('Force Bolt', '力场箭'), ('Ingenuity', '精巧'),
          ('Double Strike', '双重打击'), ('Recovery', '恢复'), ('Piercing Bolt', '穿刺暴击'), ('Luck', '幸运')]
MARKERS = [
    ('potion', '药剂', 'Potions (shared by the heroes)'),
    ('stairs', '时间', 'Time (placed on the stairs)'),
    ('poison-1', '中毒', 'Poison (dealt to the heroes)'),
    ('wounds-1', '英雄伤害', 'Wounds (dealt to the heroes)'),
    ('boss', '首领伤害', 'Damage (dealt to the boss)'),
]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower().replace("'", '')).strip('-')


def cache_key(url):
    # TTS strips punctuation from the URL when naming a local cached image.
    return re.sub(r'[^A-Za-z0-9]', '', url).casefold()


def same_multiset(left, right):
    return Counter(left) == Counter(right)


@lru_cache(maxsize=None)
def image_size(path):
    with Image.open(path) as image:
        return image.size


@dataclass(frozen=True)
class Face:
    path: Path
    box: tuple[int, int, int, int] | None = None

    @property
    def size(self):
        if self.box is None:
            return image_size(self.path)
        x0, y0, x1, y1 = self.box
        return x1 - x0, y1 - y0

    @property
    def output_size(self):
        w, h = self.size
        # Keep atlas crops at native resolution; only cap larger single tiles.
        scale = min(1, 1200 / max(w, h))
        return round(w * scale), round(h * scale)


class Extractor:
    def __init__(self, mods):
        self.cache = {}
        for path in sorted((mods / 'Images').iterdir()):
            if path.is_file():
                key = path.stem.casefold()
                require(key not in self.cache, f'Duplicate TTS image cache key: {path.name}')
                self.cache[key] = path
        data = json.loads((mods / 'Workshop/674962747.json').read_text(encoding='utf-8-sig'))
        require(data['SaveName'] == 'One Deck Dungeon & Forest of Shadows', 'Unexpected TTS save name')
        self.objects = defaultdict(list)
        for obj in data['ObjectStates']:
            self.objects[obj['Nickname']].append(obj)
        self.exports = {}
        self.face_urls = {}
        self.assets = []

    def lookup(self, nickname):
        matches = self.objects[nickname]
        require(len(matches) == 1, f'Expected one TTS object named {nickname!r}, got {len(matches)}')
        return matches[0]

    def source_image(self, url):
        path = self.cache.get(cache_key(url))
        require(path is not None, f'Local image missing for TTS URL: {url}')
        return Face(path)

    def tile(self, obj):
        images = obj['CustomImage']
        return (self.source_image(images['ImageURL']),
                self.source_image(images['ImageSecondaryURL']) if images['ImageSecondaryURL'] else None)

    def card(self, card, owner=None):
        deck_key, slot = divmod(card['CardID'], 100)
        deck = (owner if owner is not None else card)['CustomDeck'][str(deck_key)]
        cols, rows = deck['NumWidth'], deck['NumHeight']
        require(cols > 0 and rows > 0 and 0 <= slot < cols * rows, f'Invalid CardID {card["CardID"]}')

        def cell(url):
            source = self.source_image(url)
            w, h = source.size
            require(w % cols == 0 and h % rows == 0, f'Sheet size {w}×{h} does not fit {cols}×{rows}: {source.path.name}')
            row, col = divmod(slot, cols)
            cw, ch = w // cols, h // rows
            require((cw, ch) == (1027, 727), f'Unexpected TTS card cell size {cw}×{ch}: {source.path.name}')
            return Face(source.path, (col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))

        front = cell(deck['FaceURL'])
        back = cell(deck['BackURL']) if deck['UniqueBack'] else self.source_image(deck['BackURL'])
        return front, back

    def image_url(self, face, key):
        if face is None:
            return None
        if face not in self.face_urls:
            filename = f'{key}.webp'
            require(filename not in self.exports, f'Duplicate output filename: {filename}')
            self.exports[filename] = face
            self.face_urls[face] = ASSET_URL + filename
        return self.face_urls[face]

    def add(self, key, name, group, set_id, faces, *, back_key=None, asset_type='card', **extra):
        front, back = faces
        w, h = front.size
        if back is not None:
            bw, bh = back.size
            require(abs(w / h - bw / bh) < 0.02, f'Front and back proportions differ for {key}')
        scale = 200 / max(w, h)
        self.assets.append(dict(
            id=key, type=asset_type, name=name, group=group, groupLabel=LABELS[group], setId=set_id,
            width=round(w * scale), height=round(h * scale),
            front=self.image_url(front, key), back=self.image_url(back, back_key or f'{key}-back'), **extra,
        ))

    def plan(self):
        for set_id, heroes in HEROES.items():
            for nickname, name in heroes:
                # TTS ImageURL is the 1P card, ImageSecondaryURL the 2P card.
                faces = self.tile(self.lookup(nickname))
                require(faces[1] is not None and faces[0].size[0] < faces[0].size[1], f'Unexpected hero art: {nickname}')
                self.add(f'odd-{set_id}-hero-{slug(nickname)}', name, 'hero', set_id, faces)

        for set_id, dungeons in DUNGEONS.items():
            for nickname, name, boss in dungeons:
                obj = self.lookup(f'{nickname} - Floor 1')
                states = obj['States']
                require([states[str(n)]['Nickname'] for n in (2, 3, 4)] == [
                    f'{nickname} - Floor 2', f'{nickname} - Floor 3', boss,
                ], f'Unexpected dungeon states: {nickname}')
                key = f'odd-{set_id}-dungeon-{slug(nickname)}'
                floor_ids = [key, f'{key}-floor-2', f'{key}-floor-3']
                # In TTS the boss is another state, not the atlas's shared back.
                self.add(key, name, 'dungeon', set_id, (self.card(obj)[0], self.card(states['4'])[0]),
                         back_key=f'{key}-boss', floorIds=floor_ids)
                for n in (2, 3):
                    self.add(floor_ids[n - 1], f'{name} · 第 {n} 层', 'dungeon-floor', set_id,
                             self.card(states[str(n)]), back_key='odd-dungeon-back')
                self.add(f'{key}-table', name, 'dungeon-table', set_id,
                         (self.card(states['3'])[0], self.card(states['4'])[0]), dungeonId=key)

        mixed = self.lookup('dungeon cards (mixed game)')
        mixed_cards = mixed['ContainedObjects']
        require(len(mixed_cards) == 44 and same_multiset(mixed['DeckIDs'], [c['CardID'] for c in mixed_cards]),
                'The TTS mixed deck must contain 44 cards matching its DeckIDs')
        for set_id, (nickname, titles) in ENCOUNTERS.items():
            deck = self.lookup(nickname)
            cards = sorted(deck['ContainedObjects'], key=lambda c: c['CardID'] % 100)
            require([c['CardID'] % 100 for c in cards] == list(range(44)) and
                    same_multiset(deck['DeckIDs'], [c['CardID'] for c in cards]), f'Unexpected card slots: {nickname}')
            expected_names = [english for english, _ in titles] * 2
            require([c['Nickname'] for c in cards] == expected_names, f'Unexpected card order: {nickname}')
            # DeckIDs use different numeric prefixes in the mixed deck, so
            # compare cards by atlas/slot & door art rather than by CardID.
            faces = [self.card(card, deck) for card in cards]
            mixed_faces = Counter(self.card(card, mixed) for card in mixed_cards if card['Nickname'] in expected_names)
            require(mixed_faces == Counter(faces[:22]), f'Unexpected mixed-deck selection: {nickname}')
            for slot, card_faces in enumerate(faces):
                _, name = titles[slot % 22]
                self.add(f'odd-{set_id}-encounter-{slot + 1:02d}', name, 'encounter', set_id,
                         card_faces, back_key=f'odd-{set_id}-door', mixed=slot < 22)

        for four_player in (False, True):
            suffix = '-4p' if four_player else ''
            tts_suffix = ' (4 players)' if four_player else ''
            label_suffix = ' · 4 人' if four_player else ''
            extra = {'fourPlayer': True} if four_player else {}
            for key, name, nickname in [('stairs', '楼梯', 'Stairs'), ('reference', '回合参考', 'Turn Reference')]:
                self.add(f'odd-{key}{suffix}', name + label_suffix, key, 'base',
                         self.tile(self.lookup(nickname + tts_suffix)), **extra)
            first = self.lookup('Level 1' + tts_suffix)
            for n in range(1, 5):
                obj = first if n == 1 else first['States'][str(n)]
                require(obj['Nickname'] == f'Level {n}{tts_suffix}', f'Unexpected level {n}{tts_suffix}')
                self.add(f'odd-level-{n}{suffix}', f'等级 {n}{label_suffix}', 'level', 'base',
                         self.tile(obj), number=n, **extra)

        campaign = [self.tile(obj) for obj in self.objects['Campaign Sheet']]
        require(len(campaign) == 4 and len(set(campaign)) == 1, 'Expected four copies of the same campaign sheet')
        self.add('odd-campaign', '战役记录表', 'campaign', 'base', campaign[0])
        for nickname, name in POTIONS:
            obj = self.lookup(nickname + ' (basic potion)')
            key = 'odd-antidote' if nickname == 'Antidote' else f'odd-basic-potion-{slug(nickname)}'
            self.add(key, name, 'basic-potion', 'forest', self.card(obj), back_key='odd-basic-potion-back')
        for nickname, name in SKILLS:
            deck = self.lookup(nickname + ' (basic skill)')
            cards = deck['ContainedObjects']
            ids = [card['CardID'] for card in cards]
            require(len(ids) == 4 and len(set(ids)) == 1 and ids == deck['DeckIDs'],
                    f'Expected four identical basic skills: {nickname}')
            self.add(f'odd-basic-skill-{slug(nickname)}', name, 'basic-skill', 'base',
                     self.card(cards[0], deck), back_key='odd-basic-skill-back')
        for key, name, nickname in MARKERS:
            token = self.lookup(nickname)['ContainedObjects'][0]
            front, _ = self.tile(token)
            self.add(f'odd-marker-{key}', name, 'dungeon-marker', 'forest' if key == 'poison-1' else 'base',
                     (front, front), asset_type='token')
        self.validate()

    def validate(self):
        cards = {asset['id']: asset for asset in self.assets}
        require(len(cards) == len(self.assets), 'Duplicate asset IDs')
        expected = {'base': (44, 5, 5), 'forest': (44, 5, 5), 'promo': (0, 1, 1)}
        for set_id, counts in expected.items():
            grouped = Counter(a['group'] for a in self.assets if a['setId'] == set_id)
            require(tuple(grouped[group] for group in ('encounter', 'hero', 'dungeon')) == counts,
                    f'Wrong encounter, hero, or dungeon counts: {set_id}')
            flags = [a['mixed'] for a in self.assets if a['setId'] == set_id and a['group'] == 'encounter']
            require(flags == ([True] * 22 + [False] * 22 if set_id != 'promo' else []), f'Wrong mixed flags: {set_id}')
        for asset in self.assets:
            if asset['group'] == 'dungeon':
                a, b, c = asset['floorIds']
                require(a == asset['id'] and cards[b]['group'] == cards[c]['group'] == 'dungeon-floor' and
                        cards[b]['setId'] == cards[c]['setId'] == asset['setId'] and asset['back'],
                        f'Invalid dungeon faces: {asset["id"]}')
        for key in ('odd-base-dungeon-dragons-cave', 'odd-base-hero-warrior', 'odd-forest-hero-hunter',
                    'odd-reference', 'odd-stairs', 'odd-antidote', 'odd-campaign',
                    *(f'odd-level-{n}' for n in range(1, 5))):
            require(key in cards, f'Missing required asset {key}')
        require(Counter(a['group'] for a in self.assets) == {
            'encounter': 88, 'hero': 11, 'dungeon': 11, 'dungeon-floor': 22, 'level': 8,
            'stairs': 2, 'reference': 2, 'basic-potion': 4, 'basic-skill': 8, 'campaign': 1,
            'dungeon-table': 11, 'dungeon-marker': 5,
        }, 'Unexpected asset totals')
        require(len(self.exports) == 197, 'Expected 197 unique images, including shared card backs and markers')

    def render(self):
        by_image = defaultdict(list)
        for filename, face in self.exports.items():
            by_image[face.path].append((filename, face))
        # Decode a large atlas only once, but don't keep multiple atlases in RAM.
        for path, targets in by_image.items():
            with Image.open(path) as source:
                for filename, face in targets:
                    cropped = source.crop(face.box) if face.box else source
                    image = cropped.convert('RGBA' if 'A' in cropped.getbands() else 'RGB')
                    if image.size != face.output_size:
                        image = image.resize(face.output_size, Image.Resampling.LANCZOS)
                    data = BytesIO()
                    image.save(data, 'WEBP', quality=92, method=4)
                    yield ASSET_DIR / filename, data.getvalue()

    def module(self):
        data = json.dumps(self.assets, ensure_ascii=False, indent=2)
        return ('// Generated by scripts/extract-one-deck-dungeon.py.\n'
                '// TTS Workshop 674962747 (Thels); local Chinese art by 无痕.\n'
                'export const oneDeckDungeonAssets = ' + data + ';\n').encode('utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('source', type=Path, nargs='?', default=DEFAULT_MODS,
                        help='source package root, Mods directory, or Mods/Images directory')
    parser.add_argument('--check', action='store_true', help='compare generated bytes to existing files without writing')
    args = parser.parse_args()
    mods = args.source
    if mods.name.casefold() == 'images':
        mods = mods.parent
    if (mods / 'Mods').is_dir():
        mods /= 'Mods'
    try:
        extractor = Extractor(mods)
        extractor.plan()
        rendered = dict(extractor.render())
        rendered[MODULE] = extractor.module()
        changes = [target for target, data in rendered.items() if not target.is_file() or target.read_bytes() != data]
        if args.check:
            require(not changes, f'{len(changes)} generated files are missing or differ; first: '
                    f'{changes[0].relative_to(ROOT) if changes else "none"}. Run without --check to update.')
        else:
            ASSET_DIR.mkdir(parents=True, exist_ok=True)
            for target in changes:
                target.write_bytes(rendered[target])
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f'One Deck Dungeon extraction failed: {error}\n')
    print(f'{"Verified" if args.check else "Prepared"} {len(extractor.assets)} assets and {len(extractor.exports)} WebP images; '
          f'{len(changes)} files changed.')


if __name__ == '__main__':
    main()
