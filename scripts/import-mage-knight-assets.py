#!/usr/bin/env python3
"""Import a privately obtained SOS V1.2 Images folder; never downloads anything."""

import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DEST = Path('public/assets/mage-knight/local')
MODULE = ROOT / 'src/games/mage-knight-assets.js'
BASE = '/assets/mage-knight/local/'
VERSION = 1

# The four sheets are 10 × 7 TTS custom decks. Cell indices are zero-based
# row-major (the last two digits of CardID). Imgur names refer to local files only.
ATLAS = {
    'action': 'httpimagizerimageshackusaimg9213153plSHMajpg.jpg',
    'starter': 'httpimagizerimageshackusaimg9222194MqdUewjpg.jpg',
    'back': 'httpimagizerimageshackusaimg9233853ZBZlIsjpg.jpg',
    'table': 'httpimagizerimageshackusaimg92358162MfF3xjpg.jpg',
}


def imgur(key, crop='full'):
    ext = 'png' if key == 'gItpSuh' else 'jpg'
    return (f'httpiimgurcom{key}{ext}.{ext}', crop)


def card(sheet, cell):
    return (ATLAS[sheet], cell)


FILES = {}
CATALOG = {}


def file(category, key, source, ext='jpg'):
    relative = f'{category}/{key}.{ext}'
    if relative in FILES:
        raise ValueError(f'重复的输出路径：{relative}')
    FILES[relative] = source
    return BASE + relative


def add(category, key, name, source, back='', ext='jpg', **fields):
    CATALOG.setdefault(category, []).append(dict(
        id=key, name=name, image=file(category, key, source, ext), back=back, **fields,
    ))


ACTION_BACK = file('back', 'deed', imgur('EsA1nQt'))
HERO_BACK = file('back', 'hero', card('back', 43))
for key, name, cell, pawn, crystals, ref in [
    ('norowas', '诺罗瓦斯', 45, 'hyOVNOY', ['white', 'white', 'green'], 54),
    ('goldyx', '戈尔迪克斯', 44, 'KzqLCk6', ['green', 'green', 'blue'], 53),
    ('tovak', '托瓦克', 46, 'SzXX9LG', ['blue', 'blue', 'red'], 51),
    ('arythea', '阿瑞西娅', 43, 'Szzundz', ['red', 'red', 'white'], 52),
]:
    reference_back = file('back', f'{key}-reference', card('back', ref))
    figure = file('figure', key, imgur(pawn, 'pawn'), 'png')
    reference = file('reference', key, card('table', ref))
    add('hero', key, name, card('table', cell), HERO_BACK, crystals=crystals,
        figure=figure, reference=reference, referenceBack=reference_back)

# Max copy counts across the four Workshop hero decks give the original 16
# common deeds. A hero uses only one unique deed, replacing one common copy.
for cell, key, name, color, count, replacement in [
    (31, 'threaten', '恐吓', 'red', 1, None),
    (32, 'improvisation', '随机应变', 'red', 1, None),
    (34, 'promise', '盟约', 'white', 1, 'norowas'),
    (35, 'crystallize', '魔力抽取（蓝）', 'blue', 1, None),
    (36, 'concentration', '意念集中', 'green', 1, 'goldyx'),
    (37, 'rage', '狂暴', 'red', 2, 'arythea'),
    (38, 'stamina', '精力', 'blue', 2, None),
    (39, 'swiftness', '敏捷', 'white', 2, None),
    (40, 'march', '前进', 'green', 2, None),
    (41, 'tranquility', '宁静', 'green', 1, None),
    (42, 'mana-draw', '魔力抽取（白）', 'white', 1, None),
    (43, 'determination', '敏捷（蓝）', 'blue', 1, 'tovak'),
]:
    add('starter', key, name, card('starter', cell), ACTION_BACK, color=color, count=count,
        **({'replacedBy': replacement} if replacement else {}))
for cell, key, name, color, hero in [
    (30, 'noble-manners', '贵族礼仪', 'white', 'norowas'),
    (28, 'will-focus', '专注意志', 'green', 'goldyx'),
    (26, 'cold-toughness', '寒冬', 'blue', 'tovak'),
    (33, 'battle-versatility', '战争天才', 'red', 'arythea'),
]:
    add('starter', key, name, card('starter', cell), ACTION_BACK, color=color, hero=hero, count=1)


def add_atlas(category, sheet, rows, back=ACTION_BACK, colors=None):
    for cell, key, name in rows:
        fields = {'color': colors[cell]} if colors else {}
        add(category, key, name, card(sheet, cell), back, **fields)


# Printed mana medallions, not the palette of the illustration.
ADVANCED_COLORS = {
    cell: color
    for color, cells in {
        'green': (0, 5, 11, 13, 28, 30, 38),
        'red': (1, 7, 23, 25, 33, 36, 37),
        'blue': (2, 20, 24, 26, 31, 32, 34),
        'white': (3, 4, 12, 27, 29, 35, 39),
    }.items()
    for cell in cells
}
add_atlas('advanced', 'action', [
    (0, 'path-finding', '寻找出路'), (1, 'fire-bolt', '火焰霹雳'),
    (2, 'crystal-mastery', '魔晶行家'), (3, 'song-of-wind', '风之声'),
    (4, 'diplomacy', '外交手腕'), (5, 'training', '锻炼'), (7, 'blood-rite', '鲜血献祭'),
    (11, 'last-aid', '最后的援助'), (12, 'swift-bolt', '迅捷'), (13, 'walk', '散步'),
    (20, 'magic-talent', '魔法天赋'), (23, 'maximal-effect', '极限效率'),
    (24, 'pure-magic', '纯粹魔法'), (25, 'decompose', '分解'),
    (26, 'agility', '灵动袭击'), (27, 'learning', '学习'), (28, 'ambush', '伏兵'),
    (29, 'mana-storm', '魔力风暴'), (30, 'regeneration', '重生'), (31, 'ice-bridge', '霜冻之桥'),
    (32, 'ice-bolt', '冰霜霹雳'), (33, 'blood-rage', '血之狂暴'), (34, 'ice-shield', '冰盾'),
    (35, 'heroic-tale', '英雄传说'), (36, 'intimidate', '恐吓'),
    (37, 'shield-sacrifice', '以身作盾'), (38, 'green-bolt', '诅咒霹雳（绿）'),
    (39, 'white-bolt', '诅咒霹雳（白）'),
], colors=ADVANCED_COLORS)
for cell, key, name, color in [
    (0, 'demolish', '拆除', 'red'), (1, 'wings-of-wind', '风之翼', 'white'),
    (2, 'space-bending', '空间扭曲', 'blue'), (3, 'fireball', '火球', 'red'),
    (4, 'meditation', '冥想', 'green'), (5, 'burning-shield', '燃烧护盾', 'red'),
    (6, 'tremor', '地动', 'green'), (7, 'blizzard-white', '冰霜风暴（白）', 'white'),
    (8, 'chill', '凄冷', 'blue'), (9, 'stealth', '潜行术', 'green'),
    (10, 'mana-meltdown', '魔力损毁', 'red'), (11, 'whirlwind', '旋风', 'white'),
    (12, 'restoration', '治愈', 'green'), (13, 'call-to-arms', '请求援军', 'white'),
    (14, 'mana-bolt', '魔力箭', 'blue'), (15, 'mana-claim', '魔力宣言', 'blue'),
    (16, 'energy-flow', '能量流', 'green'), (17, 'mind-read', '读心术', 'white'),
    (18, 'flame-wall', '火焰之墙', 'red'), (19, 'blizzard', '冰霜风暴（蓝）', 'blue'),
]:
    add('spell', key, name, card('starter', cell), ACTION_BACK, color=color,
        kind='competitive' if cell in {10, 15, 16, 17} else 'standard')

add_atlas('artifact', 'action', [
    (40, 'banner-of-glory', '荣誉之旗'), (41, 'banner-of-courage', '义勇之旗'),
    (42, 'diamond-ring', '钻石灵戒'), (43, 'endless-purse', '无尽黄金袋'),
    (44, 'ruby-ring', '红石灵戒'), (45, 'banner-of-protection', '守护之旗'),
    (46, 'sapphire-ring', '蓝玉灵戒'), (48, 'horn-of-wrath', '愤怒号角'),
    (49, 'banner-of-fear', '恐惧之旗'), (57, 'book-of-wisdom', '智慧之书'),
    (58, 'sword-of-justice', '正义之剑'), (59, 'sun-amulet', '太阳护符'),
    (60, 'black-amulet', '漆黑护符'), (61, 'emerald-ring', '绿石灵戒'),
    (62, 'golden-grail', '黄金圣杯'), (63, 'endless-gem-pouch', '无尽宝石袋'),
])
# The physical base game has 40 identical wounds; this saved table contains 36.
add('wound', 'wound', '伤害', card('action', 64), ACTION_BACK, count=40, sourceCount=36)

for phase, offset, tactics in [
    ('day', 30, [(1, 6, '淬毒之时'), (2, 1, '早起的鸟儿有虫吃'), (3, 5, '不错的开局'),
                 (4, 3, '魔力窃取'), (5, 2, '深思熟虑'), (6, 4, '长远计划')]),
    ('night', 36, [(1, 4, '午夜冥想'), (2, 6, '节制之力'), (3, 2, '长夜漫漫'),
                   (4, 1, '黑夜将至'), (5, 5, '整装待发'), (6, 3, '魔力搜寻')]),
]:
    back = file('back', f'{phase}-tactic', card('back', offset))
    for position, number, name in sorted(tactics, key=lambda item: item[1]):
        add('tactic', f'{phase}-{number}', name, card('table', offset + position - 1),
            back, kind=phase, number=number)

for kind, back_cell, units in [
    ('regular', 15, [
        (15, 'swordsmen', '剑士', 2), (16, 'foresters', '林中人', 2),
        (17, 'crossbowmen', '十字弓箭队', 2), (18, 'illusionists', '幻术师', 2),
        (20, 'guardsmen', '护卫', 2), (24, 'forest-monks', '原始僧', 1),
        (25, 'red-monks', '红帽僧', 1), (26, 'northern-monks', '北方僧', 1),
        (27, 'peasants', '农民', 3), (28, 'herbalists', '药剂师', 2),
        (29, 'guardian-golems', '巨人守卫', 2),
    ]),
    ('elite', 6, [
        (6, 'utem-guard', '大护卫', 3), (7, 'ice-golems', '冰霜巨人', 2),
        (8, 'fire-golems', '火焰巨人', 2), (9, 'ice-mages', '冰霜魔法师', 2),
        (10, 'thugs', '火枪手', 2), (11, 'ice-mages-veteran', '冰霜魔法师（双色）', 2),
        (12, 'siege-engineers', '攻城车', 3), (13, 'ice-swordsmen', '冰霜剑客', 2),
        (14, 'fire-mages', '火焰魔法师', 2),
    ]),
]:
    back = file('back', f'{kind}-unit', card('back', back_cell))
    for cell, key, name, count in units:
        add('unit', key, name, card('table', cell), back, kind=kind, count=count)

# The alternate texture has B only in the mirrored top-left mesh slot.
for key, label, face in [('a', 'A', '1wy5z5h'), ('b', 'B', 'k6L7yDA')]:
    add('tile', f'portal-{key}', f'传送门 {label}', imgur(face, f'portal-{key}'),
        f'{BASE}tile/portal-{"b" if key == "a" else "a"}.png', 'png', kind='portal', side=label)
COUNTRYSIDE_BACK = file('back', 'countryside-tile', imgur('UpzrgcU', 'tile-back'), 'png')
CORE_BACK = file('back', 'core-tile', imgur('dIdcwmb', 'tile-back'), 'png')
for number, slug in enumerate('7zJ8Fyu kKGE9We QpLd230 drcyrhD wrixDh9 5tIKLSm p6EFPjA wUjKlDu qnrZELJ F5d4nsX pV99GNb'.split(), 1):
    add('tile', f'countryside-{number}', f'郊野 {number}', imgur(slug, 'tile'),
        COUNTRYSIDE_BACK, 'png', kind='countryside', number=number)
for number, slug in enumerate('U9GI4l1 RppXetP tlBhT0N dIdcwmb'.split(), 1):
    add('tile', f'core-noncity-{number}', f'核心非城市 {number}', imgur(slug, 'tile'),
        CORE_BACK, 'png', kind='noncity', number=number)
for number, (slug, color, name) in enumerate([
    ('YNXbjJC', 'green', '绿色城市'), ('DK48kgQ', 'blue', '蓝色城市'),
    ('nkwg7Ud', 'white', '白色城市'), ('tNcx3EN', 'red', '红色城市'),
], 5):
    add('tile', f'core-city-{number}', name, imgur(slug, 'tile'),
        CORE_BACK, 'png', kind='city', color=color, number=number)

# These counters have no printed name. Use descriptive labels and their printed
# attack/armor/fame; summoners have no attack number of their own.
for kind, color, back_src, enemies in [
    ('orc', 'green', 'hrDJ2Nf', [
        ('0Wx6VH1', '兽人萨满', 2, 3, 5, 3, 'physical', '毒素'),
        ('t7o7akE', '兽人狼骑兵', 2, 3, 4, 3, 'physical', '迅捷'),
        ('2LUKGD4', '兽人召唤师', 2, None, 4, 4, 'summon', '召唤棕色敌人'),
        ('7gUN6KB', '兽人掘土兵', 2, 3, 3, 2, 'physical', '筑防'),
        ('A79g6V9', '兽人重兵', 2, 4, 3, 4, 'physical', '物理抗性、残暴'),
        ('8QHAe9S', '兽人步兵', 2, 4, 3, 2, 'physical', ''),
    ]),
    ('keep', 'gray', 'GaOkgJP', [
        ('f7mzxGi', '要塞骑士', 3, 3, 7, 3, 'physical', '筑防'),
        ('Eixbuju', '要塞傀儡', 2, 2, 5, 4, 'physical', '物理抗性'),
        ('hSY2YTi', '要塞剑士', 2, 6, 5, 4, 'physical', ''),
        ('9r3EEUw', '要塞弓手', 3, 4, 4, 3, 'physical', '迅捷'),
    ]),
    ('mage', 'purple', '3XFFAeJ', [
        ('ZnUnkBI', '冰霜法师', 2, 5, 6, 5, 'ice', '冰霜抗性'),
        ('4JE9cP8', '火焰法师', 2, 6, 5, 5, 'fire', '火焰抗性'),
        ('S4svcyc', '毒素法师', 2, 5, 5, 4, 'physical', '毒素'),
        ('gMgCrIE', '冰霜傀儡', 1, 2, 4, 5, 'ice', '冰霜和物理抗性、麻痹'),
        ('y3BXxAh', '火焰傀儡', 1, 3, 4, 5, 'fire', '火焰和物理抗性、残暴'),
        ('T2Iz3pB', '召唤法师', 2, None, 3, 4, 'summon', '物理抗性、召唤棕色敌人'),
    ]),
    ('dungeon', 'brown', '7DNBnUj', [
        ('lKdShJt', '地城巨虫', 2, 6, 6, 5, 'physical', '筑防'),
        ('J1hhWN4', '地城牛头怪', 2, 5, 5, 4, 'physical', '残暴'),
        ('VNh3ysu', '地城翼兽', 2, 7, 5, 5, 'physical', '迅捷'),
        ('GbWym5s', '地城美杜莎', 2, 6, 4, 5, 'physical', '麻痹'),
        ('jUW6TKs', '地城巨魔', 2, 5, 4, 4, 'physical', '物理抗性'),
    ]),
    ('draconum', 'red', 'fzQEQop', [
        ('rYDoLaO', '金龙', 2, 6, 9, 9, 'cold-fire', '火焰和冰霜抗性、残暴'),
        ('KHH5RiP', '绿龙', 2, 5, 9, 7, 'physical', '迅捷、毒素'),
        ('wfxXRa5', '冰龙', 2, 6, 7, 8, 'ice', '冰霜和物理抗性、麻痹'),
        ('Xy78R0s', '火龙', 2, 9, 7, 8, 'fire', '火焰和物理抗性'),
    ]),
    ('city', 'white', 'vtRJLUv', [
        ('SwH44gs', '城市黑暗法师', 2, 4, 8, 8, 'cold-fire', '筑防、物理抗性、残暴、毒素'),
        ('bB3xhXs', '城市重甲兵', 2, 5, 7, 8, 'physical', '筑防、火焰、冰霜和物理抗性'),
        ('WIdAGRZ', '城市冰霜法师', 3, 3, 7, 7, 'ice', '火焰抗性、迅捷、麻痹'),
        ('Vu9EL4G', '城市火焰法师', 3, 6, 6, 7, 'fire', '冰霜抗性、残暴'),
    ]),
]:
    back = file('back', f'{kind}-enemy', imgur(back_src, 'city-back' if kind == 'city' else 'round-back'), 'png')
    for i, (source, name, count, attack, armor, fame, element, traits) in enumerate(enemies, 1):
        add('enemy', f'{kind}-{i}', name, imgur(source, 'city-front' if kind == 'city' else 'round'), back, 'png', kind=kind,
            color=color, count=count, attack=attack, armor=armor, fame=fame, element=element, traits=traits)

for hero, back_src, skills in [
    ('norowas', 'P4KgZsS', [
        ('VwKjWpM', 'motivation', '鼓舞人心'), ('uWp7W3y', 'inspiration', '振作'),
        ('n6s4t2U', 'bonds-of-loyalty', '忠诚之谊'), ('BDvCtE0', 'forward-march', '勇往直前'),
        ('8bJGD6U', 'whisper-in-the-treetops', '树梢低语'), ('qTMAQ18', 'bright-negotiation', '光明谈判'),
        ('kggbSNX', 'leadership', '领导力'), ('hOyHejD', 'leaves-in-the-wind', '随风而去'),
        ('1lxjAir', 'day-sharpshooting', '昼间射击'), ('o3EC0Mm', 'prayer-of-weather', '气象祈祷', 'interaction'),
        ('XvXvYZZ', 'calming-the-weather', '风调雨顺', 'cooperative'),
    ]),
    ('goldyx', 'vO4mReS', [
        ('kGGN9u7', 'white-crystal-craft', '魔晶工坊（白）'), ('AF5tBvU', 'red-crystal-craft', '魔晶工坊（红）'),
        ('DV3Djdm', 'flight', '飞行'), ('a0X7Ul3', 'glittering-fortune', '珠光宝气'),
        ('ZB0Es6u', 'universal-power', '原力'), ('dYBFFrs', 'green-crystal-craft', '魔晶工坊（绿）'),
        ('dhOdZkZ', 'motivation', '鼓舞人心'), ('na6zg3e', 'freezing-power', '冰冻力量'),
        ('0QGy01r', 'potion-making', '治疗药剂'), ('LUzJgcs', 'source-freeze', '魔力冻结', 'interaction'),
        ('wOgomGC', 'source-opening', '源泉开放', 'cooperative'),
    ]),
    ('tovak', 'PGhLFfL', [
        ('LhHB2No', 'shield-mastery', '盾术精通'), ('I1iRdL2', 'i-feel-no-pain', '不觉疼痛'),
        ('FGnCyxv', 'resistance-break', '突破抗性'), ('oGpccAv', 'cold-swordsmanship', '冰冷剑术'),
        ('9fp5yO6', 'double-time', '两次移动'), ('IxYhG7D', 'night-sharpshooting', '黑夜狙击'),
        ('xmkEbdv', 'i-dont-give-a-damn', '我才不在乎'), ('88cOoGI', 'motivation', '鼓舞人心'),
        ('snTpkdQ', 'who-needs-magic', '抗拒咒语'), ('6O8HiFN', 'mana-exploit', '魔力剥削', 'interaction'),
        ('A8PhuzQ', 'mana-overload', '魔力过载', 'cooperative'),
    ]),
    ('arythea', '0WZg3XT', [
        ('OPCnqUL', 'power-of-pain', '痛苦的力量'), ('LqVSilH', 'hot-swordsmanship', '激斗的剑法'),
        ('rEe6BBm', 'dark-negotiation', '黑暗交易'), ('0T4QieQ', 'burning-power', '燃烧的力量'),
        ('A6WrtSb', 'dark-fire-magic', '黑暗火焰魔法'), ('DjpCIJN', 'invocation', '祈求神力'),
        ('6knWrOj', 'motivation', '鼓舞人心'), ('hsaWUP0', 'dark-paths', '暗影之路'),
        ('oTNZ6I0', 'polarization', '两极转移'), ('x2S2he9', 'healing-ritual', '治疗仪式', 'interaction'),
        ('8rztk4N', 'ritual-of-pain', '痛苦仪式', 'cooperative'),
    ]),
]:
    back = file('back', f'{hero}-skill', imgur(back_src, 'skill'), 'png')
    for source, key, name, *kinds in skills:
        add('skill', f'{hero}-{key}', name, imgur(source, 'skill'), back, 'png',
            hero=hero, kind=kinds[0] if kinds else 'competitive')

RUIN_BACK = file('back', 'ruin', imgur('UfFGzkV', 'ruin-back'), 'png')
for i, (src, name) in enumerate([
    ('Jsz1GFU', '祭坛：红'), ('OQqUXvh', '祭坛：绿'), ('DPmycZm', '祭坛：蓝'), ('X6E3IwQ', '祭坛：白'),
    ('VMw5XNy', '遗迹：两名兽人'), ('i290nUp', '遗迹：地城与法师塔'),
    ('u2cEpVf', '遗迹：地城与龙族'), ('71CCPHv', '遗迹：要塞与城市'),
    ('Fb400Yg', '遗迹：兽人与龙族'), ('v33TPvy', '遗迹：兽人与地城'),
    ('zeu4dZi', '遗迹：要塞与地城'), ('fvelL8y', '遗迹：要塞与法师塔'),
], 1):
    # Unlike enemy tokens, the illustrated face on ruin tokens is top-right.
    add('ruin', f'ruin-{i}', name, imgur(src, 'ruin'), RUIN_BACK, 'png',
        kind='altar' if i <= 4 else 'site')

for phase, name, src, reverse in [('day', '白昼', 'tya5DBQ', 'night'), ('night', '黑夜', '1Jm7D1y', 'day')]:
    add('board', phase, name, imgur(src), f'{BASE}board/{reverse}.jpg', kind=phase)
add('board', 'fame-reputation', '声望与名望记录板', imgur('gItpSuh'), ext='png')
add('board', 'enemy-abilities', '敌人能力参考', imgur('icdW2sz'))


def json_line(value):
    return json.dumps(value, ensure_ascii=False, separators=(', ', ': '))


def render_catalog():
    return '\n'.join([
        '/* Generated catalog data: python scripts/import-mage-knight-assets.py --write-catalog. */',
        f'const LOCAL_BASE = {json_line(BASE)};',
        f'const MANIFEST_VERSION = {VERSION};',
        'const catalog = {',
        *[line for category, rows in CATALOG.items() for line in [
            f'  {category}: [', *[f'    {json_line(row).replace(BASE, "")},' for row in rows], '  ],',
        ]],
        '};',
    ])


CROPS = {
    'portal-a': (478, 466, 1009, 1009),
    'portal-b': (23, 17, 561, 559),
    'tile': (478, 466, 1009, 1009),
    'tile-back': (21, 0, 651, 621),
    'round': (10, 435, 625, 1024),
    'round-back': (422, 0, 1024, 590),
    'city-front': (43, 460, 590, 1001),
    'city-back': (450, 7, 1016, 550),
    'ruin': (471, 41, 979, 608),
    'ruin-back': (12, 557, 551, 1024),
    'skill': (0, 0, 925, 451),
    'pawn': (0, 0, 515, 775),
}


def isolate(image):
    """Cut one TTS sprite from white; retain its largest shape around the center."""
    from PIL import ImageChops, ImageDraw

    red, green, blue = image.convert('RGB').split()
    mask = ImageChops.darker(ImageChops.darker(red, green), blue).point(lambda x: 255 if x < 237 else 0)
    # The center may be on white artwork disconnected from the rest of the
    # silhouette. Try several internal points before rejecting the scan.
    for x, y in [(0.5, 0.5), (0.68, 0.5), (0.32, 0.5), (0.5, 0.68), (0.5, 0.32)]:
        point = (round(x * mask.width), round(y * mask.height))
        if mask.getpixel(point) == 0:
            continue
        component = mask.copy()
        ImageDraw.floodfill(component, point, 128)
        component = component.point(lambda value: 255 if value == 128 else 0)
        box = component.getbbox()
        if box and (box[2] - box[0]) * (box[3] - box[1]) >= 0.15 * image.width * image.height:
            mask = component
            break
    else:
        raise ValueError('独立图形的识别范围过小')
    # Make background transparent without punching holes into light artwork.
    mask = mask.crop(box)
    from PIL import ImageOps
    mask = ImageOps.expand(mask, 1)
    ImageDraw.floodfill(mask, (0, 0), 128)
    mask = mask.point(lambda value: 0 if value == 128 else 255).crop((1, 1, mask.width - 1, mask.height - 1))
    image = image.crop(box).convert('RGBA')
    image.putalpha(mask)
    return image


def crop(image, mode):
    if isinstance(mode, int):
        if image.size != (4096, 4096):
            raise ValueError(f'牌图集尺寸不符：预期 4096×4096，实际 {image.size}')
        x, y = mode % 10, mode // 10
        w, h = image.size
        return image.crop((round(x*w/10), round(y*h/7), round((x+1)*w/10), round((y+1)*h/7)))
    if mode == 'full':
        return image.copy()
    if image.size != (1024, 1024):
        raise ValueError(f'棋子图集尺寸不符：预期 1024×1024，实际 {image.size}')
    selected = image.crop(CROPS[mode])
    if mode.startswith('city-'):
        # White city counters are almost the same tone as the scan backdrop.
        from PIL import Image, ImageDraw
        result = selected.convert('RGBA')
        mask = Image.new('L', result.size)
        ImageDraw.Draw(mask).ellipse((0, 0, result.width - 1, result.height - 1), fill=255)
        result.putalpha(mask)
        return result
    selected = isolate(selected)
    if mode == 'portal-b':
        from PIL import ImageOps
        return ImageOps.mirror(selected)
    return selected


def find_source(argument):
    source = Path(argument).expanduser().resolve()
    if not source.is_dir():
        raise ValueError(f'素材目录不存在：{source}')
    first = ATLAS['action']
    candidates = [source, source / 'Images', *source.glob('*/Images')]
    matches = list(dict.fromkeys(folder for folder in candidates if (folder / first).is_file()))
    if len(matches) != 1:
        raise ValueError('请明确指定 SOS V1.2 素材包的 Images 目录（含四个 4096×4096 牌图集）。')
    return matches[0]


def verify_destination():
    # Refuse to write to a path that can be accidentally committed, including
    # an already tracked file even if a broad ignore rule also matches it.
    for rel in (DEST, *[DEST / file for file in FILES], DEST / 'manifest.json'):
        path = ROOT / rel
        for part in (path, *path.parents):
            if part == ROOT:
                break
            if part.is_symlink() or getattr(part, 'is_junction', lambda: False)():
                raise ValueError(f'不向目录联接或符号链接写入：{part}')
    ignored = subprocess.run(['git', 'check-ignore', '-q', '--', DEST.as_posix() + '/'], cwd=ROOT)
    tracked = subprocess.run(['git', 'ls-files', '-z', '--', DEST.as_posix()], cwd=ROOT,
                             check=True, capture_output=True)
    if ignored.returncode != 0 or tracked.stdout:
        raise ValueError(f'导入前必须忽略 {DEST.as_posix()}/，且此目录不能有已跟踪文件。')


def import_files(source, check_only):
    try:
        from PIL import Image
    except ImportError:
        raise ValueError('导入需要 Pillow：请先运行 python -m pip install Pillow') from None

    missing = sorted({name for name, _ in FILES.values() if not (source / name).is_file()})
    if missing:
        raise ValueError(f'缺少 {len(missing)} 个源图：' + ', '.join(missing[:10]))
    if not check_only:
        verify_destination()

    # Stage all crops outside public before making any of them visible to the server.
    stage_root = ROOT / 'tmp'
    stage_root.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='mage-knight-', dir=stage_root) as temp:
        stage = Path(temp)
        # Process by source; keep only the current decoded sheet in memory.
        for name in sorted({name for name, _ in FILES.values()}):
            with Image.open(source / name) as source_image:
                for relative, (_, mode) in ((p, recipe) for p, recipe in FILES.items() if recipe[0] == name):
                    target = stage / relative
                    target.parent.mkdir(parents=True, exist_ok=True)
                    try:
                        output = crop(source_image, mode)
                        if target.suffix == '.jpg':
                            output.convert('RGB').save(target, quality=90, optimize=True)
                        else:
                            if output.mode == 'RGBA':
                                # Discard colored pixels hidden under zero alpha, too.
                                transparent = Image.new('RGBA', output.size)
                                transparent.alpha_composite(output)
                                output = transparent
                            output.save(target)
                    except (OSError, ValueError) as exc:
                        raise ValueError(f'{name} → {relative}：{exc}') from exc
        if not check_only:
            (stage / 'manifest.json').write_text(json.dumps({
                'version': VERSION, 'files': sorted(BASE + name for name in FILES),
            }, indent=2) + '\n', encoding='utf-8')
            verify_destination()
            for relative in (*FILES.keys(), 'manifest.json'):
                target = ROOT / DEST / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                os.replace(stage / relative, target)
    print(('验证' if check_only else '导入') + f' {len(FILES)} 张图片（{sum(map(len, CATALOG.values()))} 个素材条目）')
    if not check_only:
        print(f'仅存放在此工作区的 {DEST.as_posix()}/，不要重新分发。')


def main():
    parser = argparse.ArgumentParser(description='本地导入《魔法骑士》SOS V1.2；不联网、不复制原始图集。')
    parser.add_argument('images', nargs='?', default=os.environ.get('MAGE_KNIGHT_IMAGES'),
                        help='素材包的 Images 目录（或包根目录）；也可用 MAGE_KNIGHT_IMAGES 指定')
    flags = parser.add_mutually_exclusive_group()
    flags.add_argument('--check', action='store_true', help='验证源文件与裁切，不写入 public')
    flags.add_argument('--write-catalog', action='store_true', help='开发用：仅重生成 JS 内的文本清单')
    args = parser.parse_args()
    try:
        if args.write_catalog:
            sentinel = '// BEGIN MAGE KNIGHT ASSET API\n'
            text = MODULE.read_text(encoding='utf-8')
            _, sep, code = text.partition(sentinel)
            if not sep:
                raise ValueError('找不到 JS 接口分界，未改写文件。')
            MODULE.write_text(render_catalog() + '\n' + sep + code, encoding='utf-8')
        elif not args.images:
            parser.error('请提供 Images 目录或设置 MAGE_KNIGHT_IMAGES')
        else:
            import_files(find_source(args.images), args.check)
    except (OSError, subprocess.CalledProcessError, ValueError) as exc:
        parser.exit(1, f'导入失败：{exc}\n')


if __name__ == '__main__':
    main()
