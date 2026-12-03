/* Generated catalog data: python scripts/import-mage-knight-assets.py --write-catalog. */
const LOCAL_BASE = "/assets/mage-knight/local/";
const MANIFEST_VERSION = 1;
const catalog = {
  hero: [
    {"id": "norowas", "name": "诺罗瓦斯", "image": "hero/norowas.jpg", "back": "back/hero.jpg", "crystals": ["white", "white", "green"], "figure": "figure/norowas.png", "reference": "reference/norowas.jpg", "referenceBack": "back/norowas-reference.jpg"},
    {"id": "goldyx", "name": "戈尔迪克斯", "image": "hero/goldyx.jpg", "back": "back/hero.jpg", "crystals": ["green", "green", "blue"], "figure": "figure/goldyx.png", "reference": "reference/goldyx.jpg", "referenceBack": "back/goldyx-reference.jpg"},
    {"id": "tovak", "name": "托瓦克", "image": "hero/tovak.jpg", "back": "back/hero.jpg", "crystals": ["blue", "blue", "red"], "figure": "figure/tovak.png", "reference": "reference/tovak.jpg", "referenceBack": "back/tovak-reference.jpg"},
    {"id": "arythea", "name": "阿瑞西娅", "image": "hero/arythea.jpg", "back": "back/hero.jpg", "crystals": ["red", "red", "white"], "figure": "figure/arythea.png", "reference": "reference/arythea.jpg", "referenceBack": "back/arythea-reference.jpg"},
  ],
  starter: [
    {"id": "threaten", "name": "恐吓", "image": "starter/threaten.jpg", "back": "back/deed.jpg", "color": "red", "count": 1},
    {"id": "improvisation", "name": "随机应变", "image": "starter/improvisation.jpg", "back": "back/deed.jpg", "color": "red", "count": 1},
    {"id": "promise", "name": "盟约", "image": "starter/promise.jpg", "back": "back/deed.jpg", "color": "white", "count": 1, "replacedBy": "norowas"},
    {"id": "crystallize", "name": "魔力抽取（蓝）", "image": "starter/crystallize.jpg", "back": "back/deed.jpg", "color": "blue", "count": 1},
    {"id": "concentration", "name": "意念集中", "image": "starter/concentration.jpg", "back": "back/deed.jpg", "color": "green", "count": 1, "replacedBy": "goldyx"},
    {"id": "rage", "name": "狂暴", "image": "starter/rage.jpg", "back": "back/deed.jpg", "color": "red", "count": 2, "replacedBy": "arythea"},
    {"id": "stamina", "name": "精力", "image": "starter/stamina.jpg", "back": "back/deed.jpg", "color": "blue", "count": 2},
    {"id": "swiftness", "name": "敏捷", "image": "starter/swiftness.jpg", "back": "back/deed.jpg", "color": "white", "count": 2},
    {"id": "march", "name": "前进", "image": "starter/march.jpg", "back": "back/deed.jpg", "color": "green", "count": 2},
    {"id": "tranquility", "name": "宁静", "image": "starter/tranquility.jpg", "back": "back/deed.jpg", "color": "green", "count": 1},
    {"id": "mana-draw", "name": "魔力抽取（白）", "image": "starter/mana-draw.jpg", "back": "back/deed.jpg", "color": "white", "count": 1},
    {"id": "determination", "name": "敏捷（蓝）", "image": "starter/determination.jpg", "back": "back/deed.jpg", "color": "blue", "count": 1, "replacedBy": "tovak"},
    {"id": "noble-manners", "name": "贵族礼仪", "image": "starter/noble-manners.jpg", "back": "back/deed.jpg", "color": "white", "hero": "norowas", "count": 1},
    {"id": "will-focus", "name": "专注意志", "image": "starter/will-focus.jpg", "back": "back/deed.jpg", "color": "green", "hero": "goldyx", "count": 1},
    {"id": "cold-toughness", "name": "寒冬", "image": "starter/cold-toughness.jpg", "back": "back/deed.jpg", "color": "blue", "hero": "tovak", "count": 1},
    {"id": "battle-versatility", "name": "战争天才", "image": "starter/battle-versatility.jpg", "back": "back/deed.jpg", "color": "red", "hero": "arythea", "count": 1},
  ],
  advanced: [
    {"id": "path-finding", "name": "寻找出路", "image": "advanced/path-finding.jpg", "back": "back/deed.jpg", "color": "green"},
    {"id": "fire-bolt", "name": "火焰霹雳", "image": "advanced/fire-bolt.jpg", "back": "back/deed.jpg", "color": "red"},
    {"id": "crystal-mastery", "name": "魔晶行家", "image": "advanced/crystal-mastery.jpg", "back": "back/deed.jpg", "color": "blue"},
    {"id": "song-of-wind", "name": "风之声", "image": "advanced/song-of-wind.jpg", "back": "back/deed.jpg", "color": "white"},
    {"id": "diplomacy", "name": "外交手腕", "image": "advanced/diplomacy.jpg", "back": "back/deed.jpg", "color": "white"},
    {"id": "training", "name": "锻炼", "image": "advanced/training.jpg", "back": "back/deed.jpg", "color": "green"},
    {"id": "blood-rite", "name": "鲜血献祭", "image": "advanced/blood-rite.jpg", "back": "back/deed.jpg", "color": "red"},
    {"id": "last-aid", "name": "最后的援助", "image": "advanced/last-aid.jpg", "back": "back/deed.jpg", "color": "green"},
    {"id": "swift-bolt", "name": "迅捷", "image": "advanced/swift-bolt.jpg", "back": "back/deed.jpg", "color": "white"},
    {"id": "walk", "name": "散步", "image": "advanced/walk.jpg", "back": "back/deed.jpg", "color": "green"},
    {"id": "magic-talent", "name": "魔法天赋", "image": "advanced/magic-talent.jpg", "back": "back/deed.jpg", "color": "blue"},
    {"id": "maximal-effect", "name": "极限效率", "image": "advanced/maximal-effect.jpg", "back": "back/deed.jpg", "color": "red"},
    {"id": "pure-magic", "name": "纯粹魔法", "image": "advanced/pure-magic.jpg", "back": "back/deed.jpg", "color": "blue"},
    {"id": "decompose", "name": "分解", "image": "advanced/decompose.jpg", "back": "back/deed.jpg", "color": "red"},
    {"id": "agility", "name": "灵动袭击", "image": "advanced/agility.jpg", "back": "back/deed.jpg", "color": "blue"},
    {"id": "learning", "name": "学习", "image": "advanced/learning.jpg", "back": "back/deed.jpg", "color": "white"},
    {"id": "ambush", "name": "伏兵", "image": "advanced/ambush.jpg", "back": "back/deed.jpg", "color": "green"},
    {"id": "mana-storm", "name": "魔力风暴", "image": "advanced/mana-storm.jpg", "back": "back/deed.jpg", "color": "white"},
    {"id": "regeneration", "name": "重生", "image": "advanced/regeneration.jpg", "back": "back/deed.jpg", "color": "green"},
    {"id": "ice-bridge", "name": "霜冻之桥", "image": "advanced/ice-bridge.jpg", "back": "back/deed.jpg", "color": "blue"},
    {"id": "ice-bolt", "name": "冰霜霹雳", "image": "advanced/ice-bolt.jpg", "back": "back/deed.jpg", "color": "blue"},
    {"id": "blood-rage", "name": "血之狂暴", "image": "advanced/blood-rage.jpg", "back": "back/deed.jpg", "color": "red"},
    {"id": "ice-shield", "name": "冰盾", "image": "advanced/ice-shield.jpg", "back": "back/deed.jpg", "color": "blue"},
    {"id": "heroic-tale", "name": "英雄传说", "image": "advanced/heroic-tale.jpg", "back": "back/deed.jpg", "color": "white"},
    {"id": "intimidate", "name": "恐吓", "image": "advanced/intimidate.jpg", "back": "back/deed.jpg", "color": "red"},
    {"id": "shield-sacrifice", "name": "以身作盾", "image": "advanced/shield-sacrifice.jpg", "back": "back/deed.jpg", "color": "red"},
    {"id": "green-bolt", "name": "诅咒霹雳（绿）", "image": "advanced/green-bolt.jpg", "back": "back/deed.jpg", "color": "green"},
    {"id": "white-bolt", "name": "诅咒霹雳（白）", "image": "advanced/white-bolt.jpg", "back": "back/deed.jpg", "color": "white"},
  ],
  spell: [
    {"id": "demolish", "name": "拆除", "image": "spell/demolish.jpg", "back": "back/deed.jpg", "color": "red", "kind": "standard"},
    {"id": "wings-of-wind", "name": "风之翼", "image": "spell/wings-of-wind.jpg", "back": "back/deed.jpg", "color": "white", "kind": "standard"},
    {"id": "space-bending", "name": "空间扭曲", "image": "spell/space-bending.jpg", "back": "back/deed.jpg", "color": "blue", "kind": "standard"},
    {"id": "fireball", "name": "火球", "image": "spell/fireball.jpg", "back": "back/deed.jpg", "color": "red", "kind": "standard"},
    {"id": "meditation", "name": "冥想", "image": "spell/meditation.jpg", "back": "back/deed.jpg", "color": "green", "kind": "standard"},
    {"id": "burning-shield", "name": "燃烧护盾", "image": "spell/burning-shield.jpg", "back": "back/deed.jpg", "color": "red", "kind": "standard"},
    {"id": "tremor", "name": "地动", "image": "spell/tremor.jpg", "back": "back/deed.jpg", "color": "green", "kind": "standard"},
    {"id": "blizzard-white", "name": "冰霜风暴（白）", "image": "spell/blizzard-white.jpg", "back": "back/deed.jpg", "color": "white", "kind": "standard"},
    {"id": "chill", "name": "凄冷", "image": "spell/chill.jpg", "back": "back/deed.jpg", "color": "blue", "kind": "standard"},
    {"id": "stealth", "name": "潜行术", "image": "spell/stealth.jpg", "back": "back/deed.jpg", "color": "green", "kind": "standard"},
    {"id": "mana-meltdown", "name": "魔力损毁", "image": "spell/mana-meltdown.jpg", "back": "back/deed.jpg", "color": "red", "kind": "competitive"},
    {"id": "whirlwind", "name": "旋风", "image": "spell/whirlwind.jpg", "back": "back/deed.jpg", "color": "white", "kind": "standard"},
    {"id": "restoration", "name": "治愈", "image": "spell/restoration.jpg", "back": "back/deed.jpg", "color": "green", "kind": "standard"},
    {"id": "call-to-arms", "name": "请求援军", "image": "spell/call-to-arms.jpg", "back": "back/deed.jpg", "color": "white", "kind": "standard"},
    {"id": "mana-bolt", "name": "魔力箭", "image": "spell/mana-bolt.jpg", "back": "back/deed.jpg", "color": "blue", "kind": "standard"},
    {"id": "mana-claim", "name": "魔力宣言", "image": "spell/mana-claim.jpg", "back": "back/deed.jpg", "color": "blue", "kind": "competitive"},
    {"id": "energy-flow", "name": "能量流", "image": "spell/energy-flow.jpg", "back": "back/deed.jpg", "color": "green", "kind": "competitive"},
    {"id": "mind-read", "name": "读心术", "image": "spell/mind-read.jpg", "back": "back/deed.jpg", "color": "white", "kind": "competitive"},
    {"id": "flame-wall", "name": "火焰之墙", "image": "spell/flame-wall.jpg", "back": "back/deed.jpg", "color": "red", "kind": "standard"},
    {"id": "blizzard", "name": "冰霜风暴（蓝）", "image": "spell/blizzard.jpg", "back": "back/deed.jpg", "color": "blue", "kind": "standard"},
  ],
  artifact: [
    {"id": "banner-of-glory", "name": "荣誉之旗", "image": "artifact/banner-of-glory.jpg", "back": "back/deed.jpg"},
    {"id": "banner-of-courage", "name": "义勇之旗", "image": "artifact/banner-of-courage.jpg", "back": "back/deed.jpg"},
    {"id": "diamond-ring", "name": "钻石灵戒", "image": "artifact/diamond-ring.jpg", "back": "back/deed.jpg"},
    {"id": "endless-purse", "name": "无尽黄金袋", "image": "artifact/endless-purse.jpg", "back": "back/deed.jpg"},
    {"id": "ruby-ring", "name": "红石灵戒", "image": "artifact/ruby-ring.jpg", "back": "back/deed.jpg"},
    {"id": "banner-of-protection", "name": "守护之旗", "image": "artifact/banner-of-protection.jpg", "back": "back/deed.jpg"},
    {"id": "sapphire-ring", "name": "蓝玉灵戒", "image": "artifact/sapphire-ring.jpg", "back": "back/deed.jpg"},
    {"id": "horn-of-wrath", "name": "愤怒号角", "image": "artifact/horn-of-wrath.jpg", "back": "back/deed.jpg"},
    {"id": "banner-of-fear", "name": "恐惧之旗", "image": "artifact/banner-of-fear.jpg", "back": "back/deed.jpg"},
    {"id": "book-of-wisdom", "name": "智慧之书", "image": "artifact/book-of-wisdom.jpg", "back": "back/deed.jpg"},
    {"id": "sword-of-justice", "name": "正义之剑", "image": "artifact/sword-of-justice.jpg", "back": "back/deed.jpg"},
    {"id": "sun-amulet", "name": "太阳护符", "image": "artifact/sun-amulet.jpg", "back": "back/deed.jpg"},
    {"id": "black-amulet", "name": "漆黑护符", "image": "artifact/black-amulet.jpg", "back": "back/deed.jpg"},
    {"id": "emerald-ring", "name": "绿石灵戒", "image": "artifact/emerald-ring.jpg", "back": "back/deed.jpg"},
    {"id": "golden-grail", "name": "黄金圣杯", "image": "artifact/golden-grail.jpg", "back": "back/deed.jpg"},
    {"id": "endless-gem-pouch", "name": "无尽宝石袋", "image": "artifact/endless-gem-pouch.jpg", "back": "back/deed.jpg"},
  ],
  wound: [
    {"id": "wound", "name": "伤害", "image": "wound/wound.jpg", "back": "back/deed.jpg", "count": 40, "sourceCount": 36},
  ],
  tactic: [
    {"id": "day-1", "name": "早起的鸟儿有虫吃", "image": "tactic/day-1.jpg", "back": "back/day-tactic.jpg", "kind": "day", "number": 1},
    {"id": "day-2", "name": "深思熟虑", "image": "tactic/day-2.jpg", "back": "back/day-tactic.jpg", "kind": "day", "number": 2},
    {"id": "day-3", "name": "魔力窃取", "image": "tactic/day-3.jpg", "back": "back/day-tactic.jpg", "kind": "day", "number": 3},
    {"id": "day-4", "name": "长远计划", "image": "tactic/day-4.jpg", "back": "back/day-tactic.jpg", "kind": "day", "number": 4},
    {"id": "day-5", "name": "不错的开局", "image": "tactic/day-5.jpg", "back": "back/day-tactic.jpg", "kind": "day", "number": 5},
    {"id": "day-6", "name": "淬毒之时", "image": "tactic/day-6.jpg", "back": "back/day-tactic.jpg", "kind": "day", "number": 6},
    {"id": "night-1", "name": "黑夜将至", "image": "tactic/night-1.jpg", "back": "back/night-tactic.jpg", "kind": "night", "number": 1},
    {"id": "night-2", "name": "长夜漫漫", "image": "tactic/night-2.jpg", "back": "back/night-tactic.jpg", "kind": "night", "number": 2},
    {"id": "night-3", "name": "魔力搜寻", "image": "tactic/night-3.jpg", "back": "back/night-tactic.jpg", "kind": "night", "number": 3},
    {"id": "night-4", "name": "午夜冥想", "image": "tactic/night-4.jpg", "back": "back/night-tactic.jpg", "kind": "night", "number": 4},
    {"id": "night-5", "name": "整装待发", "image": "tactic/night-5.jpg", "back": "back/night-tactic.jpg", "kind": "night", "number": 5},
    {"id": "night-6", "name": "节制之力", "image": "tactic/night-6.jpg", "back": "back/night-tactic.jpg", "kind": "night", "number": 6},
  ],
  unit: [
    {"id": "swordsmen", "name": "剑士", "image": "unit/swordsmen.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 2},
    {"id": "foresters", "name": "林中人", "image": "unit/foresters.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 2},
    {"id": "crossbowmen", "name": "十字弓箭队", "image": "unit/crossbowmen.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 2},
    {"id": "illusionists", "name": "幻术师", "image": "unit/illusionists.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 2},
    {"id": "guardsmen", "name": "护卫", "image": "unit/guardsmen.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 2},
    {"id": "forest-monks", "name": "原始僧", "image": "unit/forest-monks.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 1},
    {"id": "red-monks", "name": "红帽僧", "image": "unit/red-monks.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 1},
    {"id": "northern-monks", "name": "北方僧", "image": "unit/northern-monks.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 1},
    {"id": "peasants", "name": "农民", "image": "unit/peasants.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 3},
    {"id": "herbalists", "name": "药剂师", "image": "unit/herbalists.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 2},
    {"id": "guardian-golems", "name": "巨人守卫", "image": "unit/guardian-golems.jpg", "back": "back/regular-unit.jpg", "kind": "regular", "count": 2},
    {"id": "utem-guard", "name": "大护卫", "image": "unit/utem-guard.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 3},
    {"id": "ice-golems", "name": "冰霜巨人", "image": "unit/ice-golems.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 2},
    {"id": "fire-golems", "name": "火焰巨人", "image": "unit/fire-golems.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 2},
    {"id": "ice-mages", "name": "冰霜魔法师", "image": "unit/ice-mages.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 2},
    {"id": "thugs", "name": "火枪手", "image": "unit/thugs.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 2},
    {"id": "ice-mages-veteran", "name": "冰霜魔法师（双色）", "image": "unit/ice-mages-veteran.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 2},
    {"id": "siege-engineers", "name": "攻城车", "image": "unit/siege-engineers.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 3},
    {"id": "ice-swordsmen", "name": "冰霜剑客", "image": "unit/ice-swordsmen.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 2},
    {"id": "fire-mages", "name": "火焰魔法师", "image": "unit/fire-mages.jpg", "back": "back/elite-unit.jpg", "kind": "elite", "count": 2},
  ],
  tile: [
    {"id": "portal-a", "name": "传送门 A", "image": "tile/portal-a.png", "back": "tile/portal-b.png", "kind": "portal", "side": "A"},
    {"id": "portal-b", "name": "传送门 B", "image": "tile/portal-b.png", "back": "tile/portal-a.png", "kind": "portal", "side": "B"},
    {"id": "countryside-1", "name": "郊野 1", "image": "tile/countryside-1.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 1},
    {"id": "countryside-2", "name": "郊野 2", "image": "tile/countryside-2.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 2},
    {"id": "countryside-3", "name": "郊野 3", "image": "tile/countryside-3.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 3},
    {"id": "countryside-4", "name": "郊野 4", "image": "tile/countryside-4.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 4},
    {"id": "countryside-5", "name": "郊野 5", "image": "tile/countryside-5.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 5},
    {"id": "countryside-6", "name": "郊野 6", "image": "tile/countryside-6.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 6},
    {"id": "countryside-7", "name": "郊野 7", "image": "tile/countryside-7.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 7},
    {"id": "countryside-8", "name": "郊野 8", "image": "tile/countryside-8.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 8},
    {"id": "countryside-9", "name": "郊野 9", "image": "tile/countryside-9.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 9},
    {"id": "countryside-10", "name": "郊野 10", "image": "tile/countryside-10.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 10},
    {"id": "countryside-11", "name": "郊野 11", "image": "tile/countryside-11.png", "back": "back/countryside-tile.png", "kind": "countryside", "number": 11},
    {"id": "core-noncity-1", "name": "核心非城市 1", "image": "tile/core-noncity-1.png", "back": "back/core-tile.png", "kind": "noncity", "number": 1},
    {"id": "core-noncity-2", "name": "核心非城市 2", "image": "tile/core-noncity-2.png", "back": "back/core-tile.png", "kind": "noncity", "number": 2},
    {"id": "core-noncity-3", "name": "核心非城市 3", "image": "tile/core-noncity-3.png", "back": "back/core-tile.png", "kind": "noncity", "number": 3},
    {"id": "core-noncity-4", "name": "核心非城市 4", "image": "tile/core-noncity-4.png", "back": "back/core-tile.png", "kind": "noncity", "number": 4},
    {"id": "core-city-5", "name": "绿色城市", "image": "tile/core-city-5.png", "back": "back/core-tile.png", "kind": "city", "color": "green", "number": 5},
    {"id": "core-city-6", "name": "蓝色城市", "image": "tile/core-city-6.png", "back": "back/core-tile.png", "kind": "city", "color": "blue", "number": 6},
    {"id": "core-city-7", "name": "白色城市", "image": "tile/core-city-7.png", "back": "back/core-tile.png", "kind": "city", "color": "white", "number": 7},
    {"id": "core-city-8", "name": "红色城市", "image": "tile/core-city-8.png", "back": "back/core-tile.png", "kind": "city", "color": "red", "number": 8},
  ],
  enemy: [
    {"id": "orc-1", "name": "兽人萨满", "image": "enemy/orc-1.png", "back": "back/orc-enemy.png", "kind": "orc", "color": "green", "count": 2, "attack": 3, "armor": 5, "fame": 3, "element": "physical", "traits": "毒素"},
    {"id": "orc-2", "name": "兽人狼骑兵", "image": "enemy/orc-2.png", "back": "back/orc-enemy.png", "kind": "orc", "color": "green", "count": 2, "attack": 3, "armor": 4, "fame": 3, "element": "physical", "traits": "迅捷"},
    {"id": "orc-3", "name": "兽人召唤师", "image": "enemy/orc-3.png", "back": "back/orc-enemy.png", "kind": "orc", "color": "green", "count": 2, "attack": null, "armor": 4, "fame": 4, "element": "summon", "traits": "召唤棕色敌人"},
    {"id": "orc-4", "name": "兽人掘土兵", "image": "enemy/orc-4.png", "back": "back/orc-enemy.png", "kind": "orc", "color": "green", "count": 2, "attack": 3, "armor": 3, "fame": 2, "element": "physical", "traits": "筑防"},
    {"id": "orc-5", "name": "兽人重兵", "image": "enemy/orc-5.png", "back": "back/orc-enemy.png", "kind": "orc", "color": "green", "count": 2, "attack": 4, "armor": 3, "fame": 4, "element": "physical", "traits": "物理抗性、残暴"},
    {"id": "orc-6", "name": "兽人步兵", "image": "enemy/orc-6.png", "back": "back/orc-enemy.png", "kind": "orc", "color": "green", "count": 2, "attack": 4, "armor": 3, "fame": 2, "element": "physical", "traits": ""},
    {"id": "keep-1", "name": "要塞骑士", "image": "enemy/keep-1.png", "back": "back/keep-enemy.png", "kind": "keep", "color": "gray", "count": 3, "attack": 3, "armor": 7, "fame": 3, "element": "physical", "traits": "筑防"},
    {"id": "keep-2", "name": "要塞傀儡", "image": "enemy/keep-2.png", "back": "back/keep-enemy.png", "kind": "keep", "color": "gray", "count": 2, "attack": 2, "armor": 5, "fame": 4, "element": "physical", "traits": "物理抗性"},
    {"id": "keep-3", "name": "要塞剑士", "image": "enemy/keep-3.png", "back": "back/keep-enemy.png", "kind": "keep", "color": "gray", "count": 2, "attack": 6, "armor": 5, "fame": 4, "element": "physical", "traits": ""},
    {"id": "keep-4", "name": "要塞弓手", "image": "enemy/keep-4.png", "back": "back/keep-enemy.png", "kind": "keep", "color": "gray", "count": 3, "attack": 4, "armor": 4, "fame": 3, "element": "physical", "traits": "迅捷"},
    {"id": "mage-1", "name": "冰霜法师", "image": "enemy/mage-1.png", "back": "back/mage-enemy.png", "kind": "mage", "color": "purple", "count": 2, "attack": 5, "armor": 6, "fame": 5, "element": "ice", "traits": "冰霜抗性"},
    {"id": "mage-2", "name": "火焰法师", "image": "enemy/mage-2.png", "back": "back/mage-enemy.png", "kind": "mage", "color": "purple", "count": 2, "attack": 6, "armor": 5, "fame": 5, "element": "fire", "traits": "火焰抗性"},
    {"id": "mage-3", "name": "毒素法师", "image": "enemy/mage-3.png", "back": "back/mage-enemy.png", "kind": "mage", "color": "purple", "count": 2, "attack": 5, "armor": 5, "fame": 4, "element": "physical", "traits": "毒素"},
    {"id": "mage-4", "name": "冰霜傀儡", "image": "enemy/mage-4.png", "back": "back/mage-enemy.png", "kind": "mage", "color": "purple", "count": 1, "attack": 2, "armor": 4, "fame": 5, "element": "ice", "traits": "冰霜和物理抗性、麻痹"},
    {"id": "mage-5", "name": "火焰傀儡", "image": "enemy/mage-5.png", "back": "back/mage-enemy.png", "kind": "mage", "color": "purple", "count": 1, "attack": 3, "armor": 4, "fame": 5, "element": "fire", "traits": "火焰和物理抗性、残暴"},
    {"id": "mage-6", "name": "召唤法师", "image": "enemy/mage-6.png", "back": "back/mage-enemy.png", "kind": "mage", "color": "purple", "count": 2, "attack": null, "armor": 3, "fame": 4, "element": "summon", "traits": "物理抗性、召唤棕色敌人"},
    {"id": "dungeon-1", "name": "地城巨虫", "image": "enemy/dungeon-1.png", "back": "back/dungeon-enemy.png", "kind": "dungeon", "color": "brown", "count": 2, "attack": 6, "armor": 6, "fame": 5, "element": "physical", "traits": "筑防"},
    {"id": "dungeon-2", "name": "地城牛头怪", "image": "enemy/dungeon-2.png", "back": "back/dungeon-enemy.png", "kind": "dungeon", "color": "brown", "count": 2, "attack": 5, "armor": 5, "fame": 4, "element": "physical", "traits": "残暴"},
    {"id": "dungeon-3", "name": "地城翼兽", "image": "enemy/dungeon-3.png", "back": "back/dungeon-enemy.png", "kind": "dungeon", "color": "brown", "count": 2, "attack": 7, "armor": 5, "fame": 5, "element": "physical", "traits": "迅捷"},
    {"id": "dungeon-4", "name": "地城美杜莎", "image": "enemy/dungeon-4.png", "back": "back/dungeon-enemy.png", "kind": "dungeon", "color": "brown", "count": 2, "attack": 6, "armor": 4, "fame": 5, "element": "physical", "traits": "麻痹"},
    {"id": "dungeon-5", "name": "地城巨魔", "image": "enemy/dungeon-5.png", "back": "back/dungeon-enemy.png", "kind": "dungeon", "color": "brown", "count": 2, "attack": 5, "armor": 4, "fame": 4, "element": "physical", "traits": "物理抗性"},
    {"id": "draconum-1", "name": "金龙", "image": "enemy/draconum-1.png", "back": "back/draconum-enemy.png", "kind": "draconum", "color": "red", "count": 2, "attack": 6, "armor": 9, "fame": 9, "element": "cold-fire", "traits": "火焰和冰霜抗性、残暴"},
    {"id": "draconum-2", "name": "绿龙", "image": "enemy/draconum-2.png", "back": "back/draconum-enemy.png", "kind": "draconum", "color": "red", "count": 2, "attack": 5, "armor": 9, "fame": 7, "element": "physical", "traits": "迅捷、毒素"},
    {"id": "draconum-3", "name": "冰龙", "image": "enemy/draconum-3.png", "back": "back/draconum-enemy.png", "kind": "draconum", "color": "red", "count": 2, "attack": 6, "armor": 7, "fame": 8, "element": "ice", "traits": "冰霜和物理抗性、麻痹"},
    {"id": "draconum-4", "name": "火龙", "image": "enemy/draconum-4.png", "back": "back/draconum-enemy.png", "kind": "draconum", "color": "red", "count": 2, "attack": 9, "armor": 7, "fame": 8, "element": "fire", "traits": "火焰和物理抗性"},
    {"id": "city-1", "name": "城市黑暗法师", "image": "enemy/city-1.png", "back": "back/city-enemy.png", "kind": "city", "color": "white", "count": 2, "attack": 4, "armor": 8, "fame": 8, "element": "cold-fire", "traits": "筑防、物理抗性、残暴、毒素"},
    {"id": "city-2", "name": "城市重甲兵", "image": "enemy/city-2.png", "back": "back/city-enemy.png", "kind": "city", "color": "white", "count": 2, "attack": 5, "armor": 7, "fame": 8, "element": "physical", "traits": "筑防、火焰、冰霜和物理抗性"},
    {"id": "city-3", "name": "城市冰霜法师", "image": "enemy/city-3.png", "back": "back/city-enemy.png", "kind": "city", "color": "white", "count": 3, "attack": 3, "armor": 7, "fame": 7, "element": "ice", "traits": "火焰抗性、迅捷、麻痹"},
    {"id": "city-4", "name": "城市火焰法师", "image": "enemy/city-4.png", "back": "back/city-enemy.png", "kind": "city", "color": "white", "count": 3, "attack": 6, "armor": 6, "fame": 7, "element": "fire", "traits": "冰霜抗性、残暴"},
  ],
  skill: [
    {"id": "norowas-motivation", "name": "鼓舞人心", "image": "skill/norowas-motivation.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-inspiration", "name": "振作", "image": "skill/norowas-inspiration.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-bonds-of-loyalty", "name": "忠诚之谊", "image": "skill/norowas-bonds-of-loyalty.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-forward-march", "name": "勇往直前", "image": "skill/norowas-forward-march.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-whisper-in-the-treetops", "name": "树梢低语", "image": "skill/norowas-whisper-in-the-treetops.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-bright-negotiation", "name": "光明谈判", "image": "skill/norowas-bright-negotiation.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-leadership", "name": "领导力", "image": "skill/norowas-leadership.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-leaves-in-the-wind", "name": "随风而去", "image": "skill/norowas-leaves-in-the-wind.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-day-sharpshooting", "name": "昼间射击", "image": "skill/norowas-day-sharpshooting.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "competitive"},
    {"id": "norowas-prayer-of-weather", "name": "气象祈祷", "image": "skill/norowas-prayer-of-weather.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "interaction"},
    {"id": "norowas-calming-the-weather", "name": "风调雨顺", "image": "skill/norowas-calming-the-weather.png", "back": "back/norowas-skill.png", "hero": "norowas", "kind": "cooperative"},
    {"id": "goldyx-white-crystal-craft", "name": "魔晶工坊（白）", "image": "skill/goldyx-white-crystal-craft.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-red-crystal-craft", "name": "魔晶工坊（红）", "image": "skill/goldyx-red-crystal-craft.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-flight", "name": "飞行", "image": "skill/goldyx-flight.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-glittering-fortune", "name": "珠光宝气", "image": "skill/goldyx-glittering-fortune.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-universal-power", "name": "原力", "image": "skill/goldyx-universal-power.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-green-crystal-craft", "name": "魔晶工坊（绿）", "image": "skill/goldyx-green-crystal-craft.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-motivation", "name": "鼓舞人心", "image": "skill/goldyx-motivation.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-freezing-power", "name": "冰冻力量", "image": "skill/goldyx-freezing-power.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-potion-making", "name": "治疗药剂", "image": "skill/goldyx-potion-making.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "competitive"},
    {"id": "goldyx-source-freeze", "name": "魔力冻结", "image": "skill/goldyx-source-freeze.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "interaction"},
    {"id": "goldyx-source-opening", "name": "源泉开放", "image": "skill/goldyx-source-opening.png", "back": "back/goldyx-skill.png", "hero": "goldyx", "kind": "cooperative"},
    {"id": "tovak-shield-mastery", "name": "盾术精通", "image": "skill/tovak-shield-mastery.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-i-feel-no-pain", "name": "不觉疼痛", "image": "skill/tovak-i-feel-no-pain.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-resistance-break", "name": "突破抗性", "image": "skill/tovak-resistance-break.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-cold-swordsmanship", "name": "冰冷剑术", "image": "skill/tovak-cold-swordsmanship.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-double-time", "name": "两次移动", "image": "skill/tovak-double-time.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-night-sharpshooting", "name": "黑夜狙击", "image": "skill/tovak-night-sharpshooting.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-i-dont-give-a-damn", "name": "我才不在乎", "image": "skill/tovak-i-dont-give-a-damn.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-motivation", "name": "鼓舞人心", "image": "skill/tovak-motivation.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-who-needs-magic", "name": "抗拒咒语", "image": "skill/tovak-who-needs-magic.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "competitive"},
    {"id": "tovak-mana-exploit", "name": "魔力剥削", "image": "skill/tovak-mana-exploit.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "interaction"},
    {"id": "tovak-mana-overload", "name": "魔力过载", "image": "skill/tovak-mana-overload.png", "back": "back/tovak-skill.png", "hero": "tovak", "kind": "cooperative"},
    {"id": "arythea-power-of-pain", "name": "痛苦的力量", "image": "skill/arythea-power-of-pain.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-hot-swordsmanship", "name": "激斗的剑法", "image": "skill/arythea-hot-swordsmanship.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-dark-negotiation", "name": "黑暗交易", "image": "skill/arythea-dark-negotiation.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-burning-power", "name": "燃烧的力量", "image": "skill/arythea-burning-power.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-dark-fire-magic", "name": "黑暗火焰魔法", "image": "skill/arythea-dark-fire-magic.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-invocation", "name": "祈求神力", "image": "skill/arythea-invocation.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-motivation", "name": "鼓舞人心", "image": "skill/arythea-motivation.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-dark-paths", "name": "暗影之路", "image": "skill/arythea-dark-paths.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-polarization", "name": "两极转移", "image": "skill/arythea-polarization.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "competitive"},
    {"id": "arythea-healing-ritual", "name": "治疗仪式", "image": "skill/arythea-healing-ritual.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "interaction"},
    {"id": "arythea-ritual-of-pain", "name": "痛苦仪式", "image": "skill/arythea-ritual-of-pain.png", "back": "back/arythea-skill.png", "hero": "arythea", "kind": "cooperative"},
  ],
  ruin: [
    {"id": "ruin-1", "name": "祭坛：红", "image": "ruin/ruin-1.png", "back": "back/ruin.png", "kind": "altar"},
    {"id": "ruin-2", "name": "祭坛：绿", "image": "ruin/ruin-2.png", "back": "back/ruin.png", "kind": "altar"},
    {"id": "ruin-3", "name": "祭坛：蓝", "image": "ruin/ruin-3.png", "back": "back/ruin.png", "kind": "altar"},
    {"id": "ruin-4", "name": "祭坛：白", "image": "ruin/ruin-4.png", "back": "back/ruin.png", "kind": "altar"},
    {"id": "ruin-5", "name": "遗迹：两名兽人", "image": "ruin/ruin-5.png", "back": "back/ruin.png", "kind": "site"},
    {"id": "ruin-6", "name": "遗迹：地城与法师塔", "image": "ruin/ruin-6.png", "back": "back/ruin.png", "kind": "site"},
    {"id": "ruin-7", "name": "遗迹：地城与龙族", "image": "ruin/ruin-7.png", "back": "back/ruin.png", "kind": "site"},
    {"id": "ruin-8", "name": "遗迹：要塞与城市", "image": "ruin/ruin-8.png", "back": "back/ruin.png", "kind": "site"},
    {"id": "ruin-9", "name": "遗迹：兽人与龙族", "image": "ruin/ruin-9.png", "back": "back/ruin.png", "kind": "site"},
    {"id": "ruin-10", "name": "遗迹：兽人与地城", "image": "ruin/ruin-10.png", "back": "back/ruin.png", "kind": "site"},
    {"id": "ruin-11", "name": "遗迹：要塞与地城", "image": "ruin/ruin-11.png", "back": "back/ruin.png", "kind": "site"},
    {"id": "ruin-12", "name": "遗迹：要塞与法师塔", "image": "ruin/ruin-12.png", "back": "back/ruin.png", "kind": "site"},
  ],
  board: [
    {"id": "day", "name": "白昼", "image": "board/day.jpg", "back": "board/night.jpg", "kind": "day"},
    {"id": "night", "name": "黑夜", "image": "board/night.jpg", "back": "board/day.jpg", "kind": "night"},
    {"id": "fame-reputation", "name": "声望与名望记录板", "image": "board/fame-reputation.png", "back": ""},
    {"id": "enemy-abilities", "name": "敌人能力参考", "image": "board/enemy-abilities.jpg", "back": ""},
  ],
};
// BEGIN MAGE KNIGHT ASSET API
import { assetUrl } from '../asset-url.js';

const IMAGE_FIELDS = ['image', 'back', 'figure', 'reference', 'referenceBack'];
const knownUrls = new Set();

// Data always exists, even when no local images are installed. Keep the
// portable /assets/ URL for models and saves; assetUrl adapts it for requests.
export const MAGE_KNIGHT_ASSETS = Object.freeze(Object.fromEntries(
  Object.entries(catalog).map(([category, rows]) => [category, Object.freeze(rows.map(row => {
    const copy = { ...row };
    for (const field of IMAGE_FIELDS) {
      if (!copy[field]) continue;
      copy[field] = `${LOCAL_BASE}${copy[field]}`;
      knownUrls.add(copy[field]);
    }
    if (copy.crystals) Object.freeze(copy.crystals);
    return Object.freeze(copy);
  }))]),
));

const indices = new Map(Object.entries(MAGE_KNIGHT_ASSETS).map(([category, rows]) => [
  category, new Map(rows.map(row => [row.id, row])),
]));

/** Return a catalog URL without claiming the file is installed. */
export function mageKnightAssetPath(category, id, face = 'image') {
  return IMAGE_FIELDS.includes(face) ? indices.get(category)?.get(id)?.[face] || '' : '';
}

/** Return a portable URL only for an imported face, or '' for the text fallback. */
export function mageKnightAsset(category, id, available, face = 'image') {
  const path = mageKnightAssetPath(category, id, face);
  return path && available?.has(path) ? path : '';
}

/** Load local availability once per game session; absence, offline and errors are normal. */
export async function loadMageKnightLocalAssets(fetchImpl = globalThis.fetch) {
  try {
    const response = await fetchImpl(assetUrl(`${LOCAL_BASE}manifest.json`), { cache: 'no-store' });
    if (!response.ok) return new Set();
    const manifest = await response.json();
    if (manifest?.version !== MANIFEST_VERSION || !Array.isArray(manifest.files)) return new Set();
    return new Set(manifest.files.filter(path => knownUrls.has(path)));
  } catch {
    return new Set();
  }
}
