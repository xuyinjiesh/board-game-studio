import {applySetup,baseObject,captureSetup,createFixedPile,createSession,validateDeals} from '../model.js';
import {enemies,equipmentCards,explorationCards,gear,heroes,loot,maps,references,tinRealmAssets,tracks} from './tin-realm-data.js';
import {adjustTinRealmMarker,dropTinRealmMarker,tinRealmMarkerPoint} from './tin-realm-tracks.js';

const sandboxRules='自由沙盘。桌面只提供初始布局；抽牌、拼接旅途、移动棋子、投骰、数值和规则结算均由玩家操作。';
const description='摊开黑山到奥金谢尔姆的地图，在中文牌垫、卡牌和轨道上自由摆放，手动游玩七日归途。';
const meta={players:'1 人',duration:'30–60 分钟',description,rules:sandboxRules};
const layoutVersion=3;
const tokenDefs=[['health','生命','#a84248'],['poison','毒素','#628636'],['energy','能量','#3979a4'],['food','食物','#ac6f37'],['favor','声望','#865e9e'],['day','天数','#a08436'],['enemy','敌人生命','#894b40'],['route','旅人','#ad7c36']];
const tokens=tokenDefs.map(([key,name,color])=>({kind:`tr-${key}`,name,color,value:key==='day'?1:0,width:key==='route'?34:25,height:key==='route'?34:25}));
const card=(role,assetId,x,y,width,height,faceUp=true)=>({...baseObject('card',x,y,10),trRole:role,assetId,faceUp,width,height,setupFace:'fixed'});
const surfaceCard=(...args)=>({...card(...args),fixedPosition:true,snapCards:false});
const pile=(role,name,x,y,cards=[],{faceUp=true,shuffle=false,max=500,width=150,height=205}={})=>({...createFixedPile(x,y),trRole:role,name,cards,faceUp,setupFace:'fixed',setupOrder:shuffle?'shuffle':'fixed',maxCards:max,width,height,z:5});
const raceSlot=['race','种族',1088,730,150,205];
const jobSlot=['job','职业',1260,730,150,205];
const gearSlots=Array.from({length:3},(_,i)=>[`gear-${i}`,`装备 ${i+1}`,1055+125*i,982,110,151]);
const refSlots=references.map((a,i)=>[`ref-${i}`,a.name,1088+167*i,490,130,177]);
const singlePile=([role,name,x,y,width,height],assetId,faceUp=true)=>pile(role,name,x,y,assetId?[assetId]:[],{width,height,faceUp,max:1});
const bonusPlace=explorationCards.find(a=>a.bonus),bonusLoot=loot.find(a=>a.bonus);
function options(raw){
  const known=key=>typeof key==='string'&&Object.hasOwn(heroes,key);
  const race=known(raw?.race)?raw.race:'dwarf';
  const job=known(raw?.job)&&raw.job!==race?raw.job:race==='caveman'?'dwarf':'caveman';
  const mask=typeof raw?.mask==='string'&&/^[01]{4}$/.test(raw.mask)?raw.mask:'0000';
  return {race,job,mask,redemption:raw?.redemption===true,deadZone:raw?.deadZone===true};
}

function openingObjects(raw){
  const {race,job,mask,redemption,deadZone}=options(raw),r=heroes[race],c=heroes[job];
  const board=maps.map((a,i)=>surfaceCard(`map-${i}`,a.id,150+i*220,247,220,300,mask[i]!=='1'));
  const trackCards=tracks.map((a,i)=>surfaceCard(a.id.slice(3),a.id,115+i*165,551,156,213));
  const inventory=c.gear.map(key=>gear[key]);
  const availableEquipment=equipmentCards.filter(a=>!inventory.some(item=>item.assetId===a.id));
  const reserves=[...Object.values(heroes).filter(a=>a!==r&&a!==c),...availableEquipment,...(deadZone?[]:[bonusPlace]),...(redemption?[]:[bonusLoot])];
  const markerValue={health:r.hp+c.bonusHp,energy:r.energy+c.bonusEnergy,food:r.food,day:1,poison:0,favor:0,enemy:0,route:0};
  const surfaces={objects:[...board,...trackCards],assets:tinRealmAssets};
  const markers=tokens.map(t=>{
    const key=t.kind.slice(3),value=markerValue[key],{x,y}=tinRealmMarkerPoint(surfaces,t.kind,value);
    return {...baseObject('token',x,y,30),...t,trRole:`marker-${key}`,value,setupFace:'fixed'};
  });
  const dice=[0,1].map(i=>({...baseObject('die',714+67*i,477,20),trRole:`die-${i}`,color:i?'orange':'ivory',name:`冒险骰 ${i+1}`,value:1,faces:[1,2,3,4,5,6],width:47,height:47,setupFace:'fixed'}));
  return [...board,...trackCards,...markers,...dice,
    singlePile(raceSlot,r.id),singlePile(jobSlot,c.id,false),
    ...gearSlots.map((slot,i)=>singlePile(slot,inventory[i]?.assetId,inventory[i]?.faceUp)),
    ...refSlots.map((slot,i)=>singlePile(slot,references[i].id)),
    ...reserves.map((a,i)=>card(`reserve-${i}`,a.id,101+115*i,1059,78,107)),
    pile('exploration','探索牌库',1088,217,explorationCards.filter(a=>!a.bonus||deadZone).map(a=>a.id),{shuffle:true}),
    pile('place','当前地点',1260,217,[],{max:1}),
    pile('result','结果面',1432,217,[],{max:1,faceUp:false}),
    pile('opponent','遭遇的敌人',1604,217,[],{max:1}),
    pile('discard','结果弃牌',838,551,[],{width:121,height:165}),
    pile('loot','战利品牌库',1432,730,loot.filter(a=>!a.bonus||redemption).map(a=>a.id),{faceUp:false,shuffle:true}),
    pile('enemies','敌人牌库',1604,730,enemies.map(a=>a.id),{faceUp:false,shuffle:true})
  ];
}
const opening=(s,raw)=>captureSetup({...s,objects:openingObjects(raw)},{name:'锡王国 · 自由沙盘'});
export function createTinRealmSession(random=Math.random,raw){
  const s={...createSession('锡王国'),gameId:'tin-realm',mode:'play',tinRealmLayout:layoutVersion,assets:structuredClone(tinRealmAssets),meta:{...meta}};
  Object.assign(s.settings,{theme:'night',snap:false,scatter:0});
  s.initialSetup=opening(s,raw);
  return applySetup(s,s.initialSetup,random);
}

const mapAliases=new Map(maps.flatMap(a=>[[`${a.id}-front`,{id:a.id,faceUp:true}],[`${a.id}-back`,{id:a.id,faceUp:false}]]));
const trackIds=new Set(tracks.map(a=>a.id));
const surfaceIds=new Set([...maps,...tracks].map(a=>a.id));
function unlockTable(objects){
  if(!Array.isArray(objects))return objects;
  return objects.flatMap(old=>{
    if(!old||typeof old!=='object')return [old];
    const map=mapAliases.get(old.assetId),track=trackIds.has(old.assetId),guided=typeof old.trRole==='string';
    if(!map&&!track&&!guided)return [old];
    if(guided&&old.type==='deck'&&/^travel-\d+$/.test(old.trRole)&&Array.isArray(old.cards)&&!old.cards.length&&!old.setupKey)return [];
    const o={...old};delete o.trJourney;
    if(guided)o.locked=false;
    if(o.type==='board'&&(map||track))Object.assign(o,{type:'card',assetId:map?.id||o.assetId,faceUp:map?.faceUp??true,setupFace:'fixed'});
    if(guided&&o.type==='deck'&&/^travel-\d+$/.test(o.trRole)){o.fixedPosition=false;delete o.maxCards;}
    return [o];
  });
}
function migrateGuidedTable(s){
  const assets=new Map(s.assets.map(a=>[a?.id,a]));
  for(const a of tinRealmAssets){
    const old=assets.get(a.id);
    if(!old){
      // Keep legacy aliases for authored references, and reuse their art if it
      // was replaced in a saved project.
      const front=assets.get(`${a.id}-front`)?.front,back=assets.get(`${a.id}-back`)?.front;
      s.assets.push({...a,...(front?{front}:{}),...(back?{back}:{})});
    }else if(trackIds.has(a.id)&&old.type==='board')Object.assign(old,{type:'card',back:old.back||a.back});
  }
  const seed=s.initialSetup?.objects?.find?.(o=>o?.trRole==='marker-route')?.trJourney;
  s.objects=unlockTable(s.objects);
  if(seed)s.initialSetup=opening(s,seed);
  const profiles=Array.isArray(s.setupProfiles)?s.setupProfiles:[];
  for(const setup of new Set([s.initialSetup,s.setup,...profiles.map(p=>p?.setup)]))if(Array.isArray(setup?.objects))setup.objects=unlockTable(setup.objects);
  if(s.settings&&seed)s.settings.snap=false;
  if(s.meta?.rules===undefined||s.meta.rules===''||typeof s.meta.rules==='string'&&s.meta.rules.startsWith('单人规则模式。探索、旅途拼接'))s.meta={...s.meta,rules:sandboxRules,description};
}

function migrateFixedSlots(objects,isSetup){
  if(!Array.isArray(objects))return;
  const emptySlots=[];
  for(const slot of [raceSlot,jobSlot,...gearSlots,...refSlots]){
    const [role,,x,y]=slot;
    if(objects.some(o=>o?.type==='deck'&&o.trRole===role))continue;
    // A loose card already moved away stays where the player left it.
    const index=objects.findIndex(o=>o?.type==='card'&&!o.handId&&o.x===x&&o.y===y&&
      (role.startsWith('gear-')?typeof o.trRole==='string'&&o.trRole.startsWith('item-'):o.trRole===role));
    const old=objects[index];
    const pile=singlePile(slot,old?.assetId,old?.faceUp);
    if(old){
      const {assetId,...cardProps}=old;
      const {id,setupOrder,...slotProps}=pile;
      objects[index]={...slotProps,...cardProps,type:'deck',trRole:role};
    }else{
      if(isSetup)delete pile.id;
      emptySlots.push(pile);
    }
  }
  const additions=emptySlots.slice(0,Math.max(0,1000-objects.length));
  if(additions.length&&objects.some(o=>o?.type==='deal')){
    // Leave room for authored openings that already deal up to the object limit.
    try{validateDeals([...objects,...additions]);}catch{return;}
  }
  objects.push(...additions);
}

function fixSurfaces(objects){
  for(const o of Array.isArray(objects)?objects:[]){
    if(o?.type==='card'&&!o.handId&&surfaceIds.has(o.assetId))Object.assign(o,{fixedPosition:true,snapCards:false});
  }
}

function prepareSession(s){
  if(s.tinRealmLayout===layoutVersion||!Array.isArray(s.assets))return;
  if(![1,2].includes(s.tinRealmLayout))migrateGuidedTable(s);
  const setups=new Set([s.initialSetup,s.setup,...(Array.isArray(s.setupProfiles)?s.setupProfiles.map(p=>p?.setup):[])]);
  if(s.tinRealmLayout!==2){
    migrateFixedSlots(s.objects,false);
    for(const setup of setups)migrateFixedSlots(setup?.objects,true);
  }
  fixSurfaces(s.objects);
  for(const setup of setups)fixSurfaces(setup?.objects);
  s.tinRealmLayout=layoutVersion;
}

function journal(){
  return `<span class="section-eyebrow">TIN REALM · JASON GLOVER</span><h2>锡王国 · 自由沙盘</h2><p class="modal-lead">桌面只提供布局和原版组件，不执行游戏规则。游玩时地图和状态轨道固定，四段地图可分别翻面，地点牌可在旅途区自由拼接。</p><ol class="rule-steps"><li><strong>布置</strong><p>默认摆好普通地图、矮人与哨兵。把种族、职业、装备和参考卡拖进空牌位即可吸附。换好角色后，按牌面手动调整标记。</p></li><li><strong>自由操作</strong><p>拖动牌堆顶牌和卡牌。旅人和标记放到对应格附近会吸附并更新数值。用 F 或双击翻牌，双击投骰。长按牌堆可洗牌、搜索或整叠转移。探索、战斗、补给与胜负由你按规则处理。</p></li></ol><a class="primary-button" href="https://www.rulespal.com/tin-realm/rulebook" target="_blank" rel="noopener noreferrer">英文规则 ↗</a> <a class="primary-button" href="https://www.thegamecrafter.com/games/tin-realm" target="_blank" rel="noopener noreferrer">发行页 ↗</a>`;
}
const zone=(label,subtitle,box,className='tr-panel')=>({label,subtitle,box,className:`tr-zone ${className}`});
export const tinRealm={
  id:'tin-realm',title:'锡王国',subtitle:'TIN REALM',players:meta.players,duration:meta.duration,create:createTinRealmSession,prepareSession,journal,
  coverAssetIds:['tr-hero-dwarf','tr-explore-dark-forest','tr-explore-old-ferry'],
  tableBounds:{x:868,y:570,width:1736,height:1140},
  zones:[
    zone('锡王国','TIN REALM   /   归途沙盘',[18,10,1700,1120],'tr-mat'),
    zone('路线地图','从 S 到 F · 每段独立翻面',[30,65,924,341]),
    zone('探索与遭遇','地点牌与结果牌在此手动结算',[990,65,705,282]),
    zone('旅人状态','属性轨道 · 冒险骰 · 结果弃牌',[30,414,924,253]),
    zone('事件参考','双面说明卡',[990,358,705,231]),
    zone('冒险者与牌库','种族 · 职业 · 战利品 · 敌人',[990,592,705,272]),
    zone('旅途区','从旅途两端拼接地点',[30,683,924,270],'tr-panel tr-journey'),
    zone('行囊','把获得的物品摆在这里',[990,870,705,245]),
    zone('备用组件','换角、装备与可选奖励',[30,974,924,141])
  ],
  tokens,onTokenDrop:dropTinRealmMarker,adjustToken:adjustTinRealmMarker,
  tokenIcon:(kind,o)=>kind==='tr-route'?'<span class="tr-meeple" aria-hidden="true">♟</span>':`<span class="tr-marker" aria-hidden="true">${Number.isFinite(o?.value)?o.value:''}</span>`
};
