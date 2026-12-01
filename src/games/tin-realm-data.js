// The Chinese print sheets use mirrored columns for the backs of the physical cards.
const card=(group,key,name,back=`${group}-${key}-back`,extra={})=>({id:`tr-${group}-${key}`,type:'card',group,name,front:`/assets/tin-realm/cards/${group}-${key}-front.webp`,...(back?{back:`/assets/tin-realm/cards/${back}.webp`}:{}),width:158,height:218,...extra});
const group=(type,rows,back)=>rows.map(([key,name,bonus])=>card(type,key,name,back,{...(bonus?{bonus:true}:{})}));
export const explorationCards=group('explore',[
  ['obelisk','方尖碑'],['old-ferry','古渡口'],['dead-coast','亡者海岸'],['bone-rock','白骨岩'],['dark-pool','黑暗深潭'],['dead-oak','枯亡橡树'],
  ['dark-forest','幽暗森林'],['fear-pyramid','恐惧金字塔'],['mountain-nest','山巅巢穴'],['lakeshore','湖岸'],['lost-spring','失落之泉'],['lovers-harbor','情人港湾'],['dead-zone','死寂地带',true]
]);
const hero=(key,race,job,hp,energy,food,bonusHp,bonusEnergy,gear)=>card('hero',key,`${race} / ${job}`,undefined,{key,race,job,hp,energy,food,bonusHp,bonusEnergy,gear,width:160,height:218});
export const heroes=Object.fromEntries([
  hero('dwarf','矮人','游侠',8,8,1,4,3,['shortbow','crow']),
  hero('caveman','穴居人','哨兵',7,7,0,5,2,['helmet','sword']),
  hero('elf','森林精灵','巫师',7,9,1,2,4,['staff','charm']),
  hero('satyr','半羊人','捕鼠人',7,8,2,2,3,['staff','toolkit','rat-charm'])
].map(a=>[a.key,a]));
export const enemies=group('enemy',[
  ['spider','灾厄蜘蛛'],['crawler','爬行骨'],['bandit','强盗'],['wolf','恐狼'],['hunter','骸骨猎人'],['golem','颅骨魔像'],
  ['bloodcap','血冠菇'],['lich','巫妖'],['rat','暗黑鼠']
],'enemy-back');
export const loot=group('loot',[
  ['leaf','烟叶'],['heart','树之心'],['elixir','灵药'],['dust','烟尘粉'],['axe','战斧'],['sunblade','日曜之刃'],['path-map','路径图'],['antidote','解毒剂'],['redemption','救赎',true]
],'loot-back');
const equipment=[['shortbow','短弓','staff','法杖'],['helmet','铁盔','crow','乌鸦'],['charm','护身符','sword','长剑']];
const gearCards=equipment.map(([front,name,,reverse])=>card('gear',front,`${name} / ${reverse}`));
const promoGear=[['toolkit','工具包','gear-scroll-back'],['rat-charm','魅惑符','gear-scimitar-back'],['tamed-rat','被魅惑的暗黑鼠','ref-charm']]
  .map(([key,name,file])=>card('gear',key,name,null,{key,front:`/assets/tin-helm/${file}.webp`}));
export const gear=Object.fromEntries([...equipment.flatMap(([front,,back],i)=>[
  [front,{assetId:gearCards[i].id,faceUp:true}],[back,{assetId:gearCards[i].id,faceUp:false}]
]),...promoGear.map(a=>[a.key,{assetId:a.id,faceUp:true}])]);
export const equipmentCards=[...gearCards,...promoGear];
export const references=group('event',[
  ['altar','祭坛 / 营地'],['crossroads','十字路口 / 蘑菇林'],['oak-guardian','橡木守护者 / 迷宫'],['wanderer','流浪者 / 水源']
]);
export const tracks=group('track',[['health','生命 / 毒素'],['energy-food','能量 / 食物'],['favor','声望'],['time-enemy','天数 / 敌人生命']]);
export const maps=group('map',[['start','黑山出口'],['central','山林古道'],['lake','湖畔水路'],['finish','奥金谢尔姆']]);
export const tinRealmAssets=[...Object.values(heroes),...explorationCards,...enemies,...loot,...equipmentCards,...references,...tracks,...maps];
