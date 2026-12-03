// Research snapshot, not a live feed. See docs/game-classification.md for sources.
export const CATALOG_CHECKED='2026-10-29';
const bgg=(id,name,weight)=>({name,weight,url:`https://boardgamegeek.com/boardgame/${id}`});
export const gameCatalog={
  'pocket-pokemon':{name:'口袋宝可梦',tags:['地图探索','资源管理','风险抉择'],ratings:[],note:'粉丝自制剧本，无独立的 BGG 复杂度评分。'},
  'tin-helm':{name:'锡盔',tags:['地牢探险','风险抉择','资源管理'],ratings:[bgg(347900,'锡盔',1.46)],note:'2026-11-06 核对；复杂度参考基础版，奖励卡另行选用。'},
  'tin-realm':{name:'锡之国度',tags:['地图探索','骰子战斗','资源管理'],ratings:[],note:'单人自由沙盘；各段地图可分别翻面，规则由玩家手动结算。'},
  friday:{name:'星期五',tags:['牌库构筑','风险抉择','资源管理'],ratings:[bgg(43570,'星期五',2.16)],note:'2026-11-06 核对；四档难度均基于同一基础规则。'},
  sprawlopolis:{name:'无限都市',tags:['空间拼放','城市建设','可变目标'],ratings:[],note:'单人模式，六种可选扩展。'},
  'mouse-patrol':{name:'女王的老鼠巡逻队',tags:['空间拼放','资源管理','逻辑解谜'],ratings:[{...bgg(271270,'12 Patrols',1.64),url:'https://www.meeple.it/giochi-da-tavolo/12-patrols.htm',indirect:true}],note:'2026-12-02 核对；森林换皮版借用原作的复杂度，不代表通关难度。'},
  'count-of-nine':{name:'九卡伯爵',tags:['城市建设','资源管理','手牌管理'],ratings:[{...bgg(247778,'九卡伯爵',2.00),url:'https://www.boardgamedir.com/games/247778',indirect:true}],note:'2026-12-02 核对；数值为公开条目转引，单人九卡版。'},
  grove:{name:'果丛',tags:['空间拼放','图案构建'],ratings:[{...bgg(329873,'果丛',1.31),url:'https://boardgameoftheyear.org/game/329873?summary=alltime',indirect:true}]},
  'iron-helm':{name:'铁盔',tags:['地牢探险','风险抉择','资源管理'],ratings:[bgg(273264,'铁盔',2.05)]},
  'mage-knight':{name:'魔法骑士',tags:['地图探索','牌库构筑','角色成长'],ratings:[{...bgg(96848,'魔法骑士',4.38),url:'https://boardmatch.app/en/game/96848',indirect:true}],note:'2026-12-03 核对；复杂度为原版转引，工坊实现基础版单人征服。'},
  'fields-of-arle':{name:'阿勒农场',tags:['工人放置','农场经营','资源管理'],ratings:[{...bgg(159675,'阿勒农场',3.85),url:'https://boardmatch.app/en/game/159675',indirect:true}],note:'2026-12-02 核对；基础版 BGG 社区复杂度公开转引。'},
  'one-deck-dungeon':{name:'迷你地下城',tags:['地牢探险','骰子战斗','角色成长'],ratings:[{...bgg(179275,'迷你地下城',2.10),url:'https://meeplescope.com/game/one-deck-dungeon-179275',indirect:true}],note:'2026-12-02 核对；复杂度参考基础版的公开转引，不代表地城挑战难度。'},
  'kingdom-legacy':{name:'王国兴亡录',tags:['牌库构筑','资源管理','传承战役'],ratings:[{...bgg(415776,'王国兴亡录',2.26),url:'https://allboardgames.com/games/kingdom-legacy-feudal-kingdom',indirect:true}],note:'2026-12-02 核对；复杂度为 BGG 社区评分转引。完整战役约六小时，可分轮游玩。'},
  'pocket-paladin':{name:'口袋骑士',tags:['地图探索','角色成长','资源规划'],ratings:[bgg(444915,'口袋骑士',4.00)],note:'社区评价较少，分数仅供参考。'},
  'for-northwood':{name:'为了北境森林',tags:['单人吃墩','手牌管理'],ratings:[bgg(334590,'为了北境森林',1.85)]},
  '52-realms':{name:'52王国',tags:['地牢探险','手牌管理'],ratings:[bgg(432250,'52王国',1.92)]},
  'mini-rogue':{name:'迷你游侠',tags:['地牢探险','骰子战斗','资源管理'],ratings:[bgg(311715,'迷你游侠 · 正式版',2.02)],note:'参考 2020 正式版；2016 九卡 PnP 版为另一条目。'},
  clever:{name:'聪明系列',tags:['掷骰书写','骰子选择','连锁计分'],ratings:[bgg(244522,'绝顶聪明',1.85),bgg(269210,'双倍聪明',2.27),bgg(316546,'三倍聪明',2.36),bgg(366162,'四倍聪明',2.37)],note:'范围覆盖四代基础版；挑战计分纸与扩展可能改变实际体验。'}
};
export const difficultyLabels=['入门','轻策','中策','重策','硬核'];
export function difficultyLevel(weight){
  return Number.isFinite(weight)&&weight>=1&&weight<=5?Math.round(weight):null;
}
export function classificationFor(gameId){
  const entry=Object.hasOwn(gameCatalog,gameId)?gameCatalog[gameId]:null;
  if(!entry)return {tags:['自制游戏'],level:null,label:'待评',score:'',ratings:[]};
  if(!entry.ratings.length)return {...entry,level:null,label:'待评',score:''};
  const weights=entry.ratings.map(rating=>rating.weight),min=Math.min(...weights),max=Math.max(...weights);
  const low=difficultyLevel(min),high=difficultyLevel(max);
  return {...entry,level:high,label:low===high?difficultyLabels[high-1]:`${difficultyLabels[low-1]}–${difficultyLabels[high-1]}`,score:min===max?min.toFixed(2):`${min.toFixed(2)}–${max.toFixed(2)}`};
}
