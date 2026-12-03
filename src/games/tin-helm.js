import {createSession,baseObject,createFixedPile,captureSetup,applySetup,assetFor,shuffled,deckEntries,replaceDeckEntries,appendDeckEntries,takeDeckCard,dimensions,canReceiveCards} from '../model.js';
import {tinHelmAssets} from './tin-helm-assets.js';
import {openingChoicesHTML} from '../opening-editor.js';
import {saveEditorDraft} from '../project-session.js';

export const tinHelmHeroes=tinHelmAssets.filter(a=>a.group==='hero');
const gear=tinHelmAssets.filter(a=>a.group==='trapping');
const byRole=(s,role)=>s.objects.find(o=>o.type==='deck'&&o.thRole===role);
const token=(s,key)=>s.objects.find(o=>o.type==='token'&&o.kind==='th-'+key);
const value=(s,key)=>Number.isFinite(token(s,key)?.value)?token(s,key).value:0;
const progress=s=>byRole(s,'dungeon')?.thProgress;
const roomCount=s=>({7:7,8:8}[progress(s)?.thRooms]||6);
const hero=(s,role)=>tinHelmHeroes.find(a=>a.id===s.objects.find(o=>o.thRole===role)?.assetId);
const baseRooms=tinHelmAssets.filter(a=>a.group==='dungeon'&&!a.bonus).map(a=>a.id);
const allRooms=tinHelmAssets.filter(a=>a.group==='dungeon').map(a=>a.id);
const addedRoomIds=['th-room-grotto','th-room-lost-tomb'];
const legacyExpansionRooms=allRooms.filter(id=>!addedRoomIds.includes(id));
const pile=(name,role,x,y,cards=[],faceUp=true,extra={})=>({...createFixedPile(x,y),name,thRole:role,cards,faceUp,setupFace:'fixed',width:160,height:220,maxCards:80,z:5,...extra});
const card=(assetId,x,y,role,faceUp=true)=>({...baseObject('card',x,y,10),assetId,thRole:role,faceUp,width:160,height:220,setupFace:'fixed'});
const names={health:'生命',energy:'能量',food:'食物',favor:'声望',shards:'碎片',level:'层数',enemy:'敌人生命'};
const markerColors={health:'#a74346',energy:'#3a8048',food:'#35678c',favor:'#827866',shards:'#9179bb',level:'#ab553d',enemy:'#864845'};
const adjustableStats=['health','energy','food','favor','shards','enemy'];
const caps=s=>({health:hero(s,'race')?.hp+hero(s,'class')?.bonusHp,energy:hero(s,'race')?.energy+hero(s,'class')?.bonusEnergy,food:5,favor:15,shards:3,level:5,enemy:12});
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const trackCodes=['health','energy','level','favor'];
const referenceIds=['charm','altar','altar-back','grove','grove-back','shrine','shrine-back'].map(code=>'th-ref-'+code);
const referenceBoard=(assetId,id=undefined)=>({
  ...baseObject('board',492+149*referenceIds.indexOf(assetId),745,0),
  ...(id?{id}:{}),assetId,thRole:'reference',width:120,height:165,locked:true
});
// Old stock position, new stock position, optional new size.
const placements={
  race:[140,210,120,172],class:[330,210,300,172],
  loot:[1510,520,510,172],enemies:[1510,210,690,172],enemy:[1150,550,870,172],
  dungeon:[740,210,510,465],map:[950,210,690,465],result:[1150,210,870,465],discard:[1350,210,1050,465],
  gear:[1510,830,100,745,108,149],
  'heroes-reserve':[550,210,229,745,108,149],'bonus-rooms':[1700,830,358,745,108,149],
  'th-track-health':[680,570,1250,193],'th-track-energy':[890,570,1455,193],
  'th-track-level':[890,855,1250,463],'th-track-favor':[680,855,1455,463],
  '战斗骰 1':[1110,790,1010,172],'战斗骰 2':[1195,790,1082,172],
  'th-shards':[1100,1130,1455,608,64,42]
};
const inventorySlot=i=>({x:96+(i%3)*127,y:i<6?402+Math.floor(i/3)*151:910+Math.floor((i-6)/3)*156});
const inventoryCard=(id,i,faceUp=true)=>({...card(id,0,0,'inventory',faceUp),...inventorySlot(i),width:104,height:143});
const placementKey=o=>o.type==='die'?o.name:o.thRole==='reference'||o.type==='board'?o.assetId:o.thRole||o.kind;
const atOldPosition=(o,place)=>o?.x===place[0]&&o?.y===place[1];

function arrangeTable(s,legacy=false){
  const pieces=s.objects;
  if(legacy){
    // Only reflow the stock table. A missing or moved fixture indicates an authored layout.
    const fixtures=['race','class','dungeon','map','result','discard','gear','loot','enemies',...trackCodes.map(k=>'th-track-'+k)];
    if(fixtures.some(key=>!atOldPosition(pieces.find(o=>placementKey(o)===key),placements[key])))return;
  }
  for(const o of pieces){
    const key=placementKey(o),place=Object.hasOwn(placements,key)?placements[key]:null;
    if(!place||legacy&&!atOldPosition(o,place))continue;
    const [,,x,y,width,height]=place;
    Object.assign(o,{x,y,...(width?{width,height}:{})});
  }
  if(legacy){
    for(const o of pieces.filter(o=>o.type==='card'&&o.thRole==='inventory')){
      const col=(o.x-110)/145,row=(o.y-510)/205;
      if(Number.isInteger(col)&&col>=0&&col<4&&Number.isInteger(row)&&row>=0){
        Object.assign(o,inventorySlot(row*4+col),{width:104,height:143});
      }
    }
  }
}
function updateReserveAndReferences(table){
  const references=new Set(table.objects.filter(o=>o.thRole==='reference').map(o=>o.assetId));
  const row=[];
  const referencedKeys=new Set(table.objects.map(o=>o.drawTarget?.deckKey).filter(Boolean));
  const dealSources=new Set(table.objects.filter(o=>o.type==='deal').map(o=>o.sourceKey));
  table.objects=table.objects.flatMap(o=>{
    if(o.thRole==='reference'&&referenceIds.includes(o.assetId)){
      row.push(referenceBoard(o.assetId,o.id));
      const reverse=o.assetId+'-back';
      if(referenceIds.includes(reverse)&&!references.has(reverse)){
        row.push(referenceBoard(reverse));references.add(reverse);
      }
      return [];
    }
    if(o.type==='deck'&&['spent','charmed'].includes(o.thRole)){
      if(!o.cards.length&&!referencedKeys.has(o.drawKey)&&!dealSources.has(o.setupKey))return [];
      // Keep cards and their faces when an old placeholder was in use.
      const x=o.thRole==='spent'?430:600;
      return [{...o,x,y:910,fixedPosition:false}];
    }
    if(o.type==='deck'&&o.thRole==='gear'&&o.name==='备用装备 · 人类额外选择')return [{...o,name:'备用装备'}];
    if(o.type==='deck'&&o.thRole==='heroes-reserve')return [{...o,x:229,y:745}];
    if(o.type==='deck'&&o.thRole==='bonus-rooms')return [{...o,x:358,y:745,name:'扩展地城'}];
    return [o];
  });
  table.objects.push(...row.sort((a,b)=>a.x-b.x));
}
function prepareTinHelmSession(s){
  if(s.tinHelmLayout===5)return;
  if(Array.isArray(s.assets)){
    const existing=new Map(s.assets.map(a=>[a?.id,a]));
    for(const id of [...addedRoomIds,...referenceIds]){
      const stock=tinHelmAssets.find(a=>a.id===id),asset=existing.get(id);
      if(!asset)s.assets.push(structuredClone(stock));
      else if(stock.group==='reference'&&asset.front===stock.front){
        Object.assign(asset,{name:stock.name,type:stock.type});
      }
    }
  }
  const profiles=Array.isArray(s.setupProfiles)?s.setupProfiles:[];
  for(const table of [s,s.initialSetup,s.setup,...profiles.map(p=>p?.setup)]){
    if(!Array.isArray(table?.objects))continue;
    const view={...s,objects:table.objects};
    if(s.tinHelmLayout===4){
      updateReserveAndReferences(table);
      continue;
    }
    if(s.tinHelmLayout===3){
      const enemy=token(view,'enemy');
      if(enemy?.value===0)syncToken(view,enemy);
      updateReserveAndReferences(table);
      continue;
    }
    if(s.tinHelmLayout!==2&&(table!==s||s.mode==='play'))arrangeTable(view,true);
    const oldRoom=token(view,'room'),dungeon=byRole(view,'dungeon');
    if(oldRoom){
      if(dungeon&&!dungeon.thProgress){
        const {value,thRooms,thPhase,thExtra,thEnded,thChoice}=oldRoom;
        dungeon.thProgress={value,thRooms,thPhase,thExtra,thEnded,thChoice};
      }
      table.objects=table.objects.filter(o=>!(o.type==='token'&&o.kind==='th-room'));
    }
    for(const o of table.objects)if(o.type==='token'&&o.kind?.startsWith('th-'))syncToken(view,o);
    updateReserveAndReferences(table);
  }
  s.tinHelmLayout=5;
}

export function createTinHelmSession(random=Math.random,raceId='human',jobId='footpad',extraRooms=false){
  const race=tinHelmHeroes.find(a=>a.race===raceId),job=tinHelmHeroes.find(a=>a.job===jobId);
  if(!race||!job||race.id===job.id)throw new Error('种族和职业必须来自不同的双面卡');
  const s={...createSession('锡盔'),gameId:'tin-helm',mode:'play',assets:structuredClone(tinHelmAssets),meta:{players:'1 人',duration:'20–30 分钟',description:'在黑山深处寻找三枚碎片。选择种族与职业，在每一间地城里权衡风险与补给。',rules:'自由桌面与流程辅助：双面地城探索、收牌、换层和属性记录由工具辅助。战斗、卡牌能力、事件选择、费用与胜负请按中文牌面结算。奖励角色和地城可在自选开局中启用。'}};
  s.tinHelmLayout=5;s.settings.theme='forest';s.settings.snap=true;
  const items=job.items.map(side=>{const a=gear.find(a=>a.sides.includes(side));return {id:a.id,faceUp:a.sides[0]===side};});
  // The bonus Adventurer needs both Bedroll and Potion. Use the separate loot
  // potion, preserving the two sides of every physical trapping card.
  if(new Set(items.map(a=>a.id)).size!==items.length){const potion=items.find((a,i)=>items.findIndex(b=>b.id===a.id)!==i);potion.id='th-loot-potion';potion.faceUp=true;}
  const owned=new Set(items.map(a=>a.id));if(race.race==='halfling')owned.add('th-loot-ring');
  s.objects.push(card(race.id,140,210,'race'),card(job.id,330,210,'class',false));
  items.forEach((a,i)=>s.objects.push(inventoryCard(a.id,i,a.faceUp)));
  if(race.race==='halfling')s.objects.push(inventoryCard('th-loot-ring',items.length));
  const rooms=extraRooms?allRooms:baseRooms;
  const thProgress={value:0,thPhase:'ready',thRooms:rooms.length/2,thExtra:race.race==='human',thEnded:false};
  s.objects.push(pile('地城 · 地图朝上','dungeon',740,210,rooms,true,{setupKey:'th-dungeon',setupOrder:'shuffle',thProgress}),
    pile('当前地图','map',950,210,[],true,{maxCards:1}),pile('对应结果 · 背面','result',1150,210,[],false,{maxCards:1}),
    pile('已探索地城','discard',1350,210),pile('当前敌人','enemy',1150,550,[],true,{maxCards:1}),
    pile('敌人图鉴','enemies',1510,210,tinHelmAssets.filter(a=>a.group==='enemy').map(a=>a.id),false),
    pile('战利品','loot',1510,520,tinHelmAssets.filter(a=>a.group==='loot'&&!owned.has(a.id)).map(a=>a.id),false),
    pile('备用装备','gear',1510,830,gear.filter(a=>!owned.has(a.id)).map(a=>a.id)),
    pile('备用种族／职业','heroes-reserve',550,210,tinHelmHeroes.filter(a=>a.id!==race.id&&a.id!==job.id).map(a=>a.id)),
    pile('扩展地城','bonus-rooms',1700,830,extraRooms?[]:allRooms.filter(id=>!baseRooms.includes(id))));
  for(const [i,code] of ['health','energy','favor','level'].entries())s.objects.push({...baseObject('board',680+(i%2)*210,570+Math.floor(i/2)*285,0),assetId:'th-track-'+code,width:190,height:261,locked:true});
  for(const [i,key] of Object.keys(names).entries()){
    const initial={health:race.hp+job.bonusHp,energy:race.energy+job.bonusEnergy,food:race.food,level:1};
    s.objects.push({...baseObject('token',1100+(i%4)*115,1030+Math.floor(i/4)*100,30),kind:'th-'+key,name:names[key],value:initial[key]||0,color:markerColors[key],width:62,height:62,setupFace:'fixed'});
  }
  for(let i=0;i<2;i++)s.objects.push({...baseObject('die',1110+i*85,790,30),color:'ivory',name:'战斗骰 '+(i+1),faces:[1,2,3,4,5,6],value:1,width:56,height:56,setupFace:'fixed'});
  s.objects.push(...referenceIds.map(id=>referenceBoard(id)));
  arrangeTable(s);
  for(const o of s.objects.filter(o=>o.type==='token'))syncToken(s,o);
  s.initialSetup=captureSetup(s,{name:`${race.raceName} · ${job.jobName}${extraRooms?' · 扩展地城':''}`});
  return applySetup(s,s.initialSetup,random);
}

function requirePlay(s){if(s.mode!=='play')throw new Error('请在游玩模式操作');}
function active(s){requirePlay(s);if(tinHelmStatus(s).outcome!=='playing')throw new Error('本次冒险已结束，可撤销或重新开局');}
function requirePiles(s,roles){return roles.map(role=>{const o=byRole(s,role);if(!o||o.locked)throw new Error('请恢复并解锁相关牌位');return o;});}
function requireTokens(s,keys){for(const k of keys)if(!token(s,k)||token(s,k).locked)throw new Error('请恢复并解锁属性标记');}
function requireProgress(s){
  const [dungeon]=requirePiles(s,['dungeon']);
  if(!dungeon.thProgress)throw new Error('缺少地城进度，请恢复开局牌堆');
  return dungeon.thProgress;
}
function checkRooms(s,p){if(p.cards.some(id=>assetFor(s,id)?.group!=='dungeon'))throw new Error('地城牌位混入其他组件');}
// Centers of the printed cells in the cropped card images, indexed by value.
const trackCells={
  health:{track:'health',width:553,points:[[436,557],[437,455],[437,355],[437,258],[437,161],[279,554],[278,455],[278,356],[278,258],[278,161],[119,554],[119,455],[119,358],[119,258],[119,161]]},
  energy:{track:'energy',width:553,points:[[342,675],[246,675],[246,575],[246,478],[246,381],[246,284],[247,185],[246,86],[118,675],[118,575],[118,478],[118,382],[119,284],[118,185]]},
  food:{track:'energy',width:553,points:[[438,675],[438,577],[438,477],[438,380],[438,283],[438,185]]},
  favor:{track:'favor',width:554,points:[[437,651],[437,551],[437,452],[437,354],[437,258],[437,161],[277,551],[277,452],[277,354],[278,258],[278,161],[118,551],[118,454],[118,355],[119,258],[119,161]]},
  level:{track:'level',width:554,points:[null,[129,148],[262,98],[417,115],[317,203],[435,276]]},
  enemy:{track:'level',width:554,points:[[200,273],[439,675],[439,575],[439,476],[439,379],[280,675],[280,575],[280,477],[280,380],[121,675],[121,575],[121,477],[121,379]]}
};
export function tinHelmAnchors(s,key){
  if(!Object.hasOwn(trackCells,key))return [];
  const {track,width,points}=trackCells[key];
  const mat=s.objects.find(o=>o.type==='board'&&o.assetId==='th-track-'+track);if(!mat)return [];
  const {w,h}=dimensions(s,mat),angle=mat.rotation*Math.PI/180;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  return points.flatMap((point,value)=>{
    if(!point)return [];
    const [x,y]=point,dx=(x/width-.5)*w,dy=(y/759-.5)*h;
    return [{x:mat.x+dx*cos-dy*sin,y:mat.y+dx*sin+dy*cos,value}];
  });
}
function syncToken(s,o){const point=tinHelmAnchors(s,o.kind.slice(3)).find(p=>p.value===o.value);if(point)Object.assign(o,{x:point.x,y:point.y,width:22,height:22});}
export function dropTinHelmToken(s,o){
  if(!s.settings.snap||o.locked||!o.kind?.startsWith('th-'))return;
  const key=o.kind.slice(3);
  const closest=tinHelmAnchors(s,key).sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y))[0];
  if(closest&&Math.hypot(closest.x-o.x,closest.y-o.y)<24&&closest.value<=caps(s)[key])o.value=closest.value;
  else if(s.mode!=='play')return;
  syncToken(s,o);
}
export function adjustTinHelmToken(s,o,delta){
  const key=o.kind?.slice(3),cap=caps(s)[key];if(!Number.isFinite(cap))return;
  o.value=Math.max(key==='level'?1:0,Math.min(cap,o.value+delta));syncToken(s,o);
}
function change(s,key,delta){adjustTinHelmToken(s,token(s,key),delta);}

export function exploreTinHelm(s,choice){
  active(s);if(!['enter','skip'].includes(choice))throw new Error('请选择进入或跳过');
  const p=requireProgress(s);
  if(p.thExtra)throw new Error('人类请先从备用装备选择一张额外装备');
  if(p.thPhase!=='ready'||p.value>=roomCount(s))throw new Error('请先完成当前房间，或在本层结束后下层');
  const [source,map,result]=requirePiles(s,['dungeon','map','result']);
  if(map.cards.length||result.cards.length||byRole(s,'enemy')?.cards.length)throw new Error('请先清空当前房间与敌人');
  if(!canReceiveCards(map,1)||!canReceiveCards(result,1))throw new Error('当前地图与结果牌位容量不足');
  checkRooms(s,source);if(source.cards.length<2)throw new Error('地城牌不足两张，请归还手动取出的地城牌');
  const first=takeDeckCard(source),second=takeDeckCard(source);
  appendDeckEntries(map,[{...(choice==='enter'?first:second),faceUp:true}]);
  appendDeckEntries(result,[{...(choice==='enter'?second:first),faceUp:false}]);
  p.thPhase='room';p.thChoice=choice;
  return `${choice==='enter'?'进入第一间':'跳过第一间，进入第二间'}。依地图图标从左到右，在结果卡背面查找并结算；营地、水源直接依规则处理。`;
}
export function finishTinHelmRoom(s){
  active(s);const p=requireProgress(s);
  if(p.thPhase!=='room')throw new Error('请先探索一个房间');
  const [map,result,discard,enemy]=requirePiles(s,['map','result','discard','enemy']);
  if(enemy.cards.length)throw new Error('请先击败或手动归还当前敌人');
  if(map.cards.length!==1||result.cards.length!==1)throw new Error('请归还当前地图与结果卡');
  if(!canReceiveCards(discard,2))throw new Error('已探索地城牌位容量不足');
  for(const o of [map,result,discard])checkRooms(s,o);
  for(const o of [map,result]){appendDeckEntries(discard,deckEntries(o).map(a=>({...a,faceUp:true})));replaceDeckEntries(o,[]);}
  p.value++;p.thPhase='ready';delete p.thChoice;
  return p.value===roomCount(s)?'本层探索完毕。点击下层以消耗食物并重洗地城。':'房间已收回，可继续查看牌库顶部的地图。';
}
export function nextTinHelmLevel(s,random=Math.random){
  active(s);requireTokens(s,['level','food','health']);const p=requireProgress(s);
  if(p.thPhase!=='ready'||p.value!==roomCount(s))throw new Error('先完成本层全部房间');
  const [source,discard,map,result,enemy]=requirePiles(s,['dungeon','discard','map','result','enemy']);
  if(source.cards.length||map.cards.length||result.cards.length||enemy.cards.length)throw new Error('请先收回本层全部地城与敌人');
  const expected={6:baseRooms,7:legacyExpansionRooms,8:allRooms}[roomCount(s)];
  if(discard.cards.length!==expected.length||new Set(discard.cards).size!==expected.length||expected.some(id=>!discard.cards.includes(id)))throw new Error('地城卡不完整或重复，请先归还并核对');
  if(value(s,'level')===5){p.thEnded=true;return '第五层已经结束，未集齐三枚碎片，本次冒险失败。';}
  change(s,'level',1);if(value(s,'food')>0)change(s,'food',-1);else change(s,'health',-3);
  replaceDeckEntries(source,shuffled(discard.cards,random).map(assetId=>({assetId,faceUp:true})));replaceDeckEntries(discard,[]);p.value=0;
  return value(s,'health')===0?'饥饿耗尽生命，本次冒险失败。':'进入下一层；食物或饥饿已结算。请重置每层一次的角色与物品能力。';
}

export function takeTinHelmComponent(s,id,faceUp=true){
  active(s);const a=tinHelmAssets.find(a=>a.id===id);
  if(!['loot','enemy','trapping'].includes(a?.group))throw new Error('请选择敌人、装备或战利品');
  const role={loot:'loot',enemy:'enemies',trapping:'gear'}[a.group];
  const [source]=requirePiles(s,[role]);const index=source.cards.indexOf(id);if(index<0)throw new Error('该卡已被取走或消耗，不重复生成');
  if(a.group==='enemy'){
    const [target]=requirePiles(s,['enemy']);requireTokens(s,['enemy']);
    if(progress(s)?.thPhase!=='room'||target.cards.length)throw new Error('请在当前房间内先处理上一位敌人');
    if(!canReceiveCards(target,1))throw new Error('当前敌人牌位容量不足');
    takeDeckCard(source,index);appendDeckEntries(target,[{assetId:id,faceUp:true}]);token(s,'enemy').value=a.hp+value(s,'level');syncToken(s,token(s,'enemy'));
    return '敌人已就位，生命已加当前层数。先按牌面结算先攻、能量损失与特殊能力；战斗伤害请手动调整。';
  }
  if(a.group==='trapping'){
    const p=requireProgress(s);
    if(!p.thExtra||p.value||value(s,'level')!==1||p.thPhase!=='ready')throw new Error('备用装备仅供人类在冒险前额外选择一张；其他取用可自由拖牌');
    p.thExtra=false;
  }
  takeDeckCard(source,index);
  let slot=0;
  const inventory=s.objects.filter(o=>o.thRole==='inventory');
  while(inventory.some(o=>{const p=inventorySlot(slot);return Math.abs(o.x-p.x)<100&&Math.abs(o.y-p.y)<140;}))slot++;
  s.objects.push(inventoryCard(id,slot,faceUp));
  return a.group==='trapping'?'人类额外装备已选定。':'战利品已取出；效果与消耗请按卡面执行。';
}
export function defeatTinHelmEnemy(s){
  active(s);const [enemy,source]=requirePiles(s,['enemy','enemies']);requireTokens(s,['enemy','favor','food','shards']);
  if(enemy.cards.length!==1||assetFor(s,enemy.cards[0])?.group!=='enemy')throw new Error('当前没有一位敌人');
  if(value(s,'enemy')!==0)throw new Error('先手动结算战斗，将敌人生命降至0；跳过或消灭敌人请手动归还，不使用击败奖励');
  const a=tinHelmAssets.find(a=>a.id===enemy.cards[0]);
  if(!a||!canReceiveCards(source,1))throw new Error('敌人图鉴无法接收这张牌');
  change(s,'favor',a.id==='th-enemy-mimic'?value(s,'level'):a.favor);
  if(a.id==='th-enemy-rats')change(s,'food',1);if(a.id==='th-enemy-possessor')change(s,'shards',1);
  appendDeckEntries(source,[{...takeDeckCard(enemy),faceUp:false}]);
  return '敌人已归还图鉴，声望与牌面击败奖励已记录。';
}
export function tinHelmStatus(s){
  const stats=Object.fromEntries(Object.keys(names).map(k=>[k,value(s,k)])),p=progress(s);
  const outcome=stats.health<=0?'lost':stats.shards>=3?'won':p?.thEnded?'lost':'playing';
  return {...stats,room:Number.isInteger(p?.value)?p.value:0,rooms:roomCount(s),phase:p?.thPhase??'ready',outcome,score:stats.shards*10+stats.health+stats.energy+stats.food+stats.favor*2-stats.level*2};
}

const baseHeroes=tinHelmHeroes.filter(a=>!a.bonus);
const profileIdFor=(race,job)=>`th-${race.race}-${job.job}`;
const baseProfileIds=new Set(baseHeroes.flatMap(race=>baseHeroes.filter(job=>job!==race).map(job=>profileIdFor(race,job))));

export function tinHelmOpeningHTML(s,step='',random=Math.random){
  const [edition,raceId]=step.split(':');
  const expanded=edition==='expanded';
  if(edition!=='base'&&!expanded){
    const saved=(s.setupProfiles||[]).filter(p=>!baseProfileIds.has(p.id));
    return `<h2 tabindex="-1">是否加入地城扩展？</h2>
      <div class="th-opening-grid th-edition-grid">
        <button class="th-opening-card" type="button" data-opening-step="base">
          <strong>基础地城</strong><small>12 张牌 · 每层 6 个房间</small>
        </button>
        <button class="th-opening-card" type="button" data-opening-step="expanded">
          <strong>加入扩展</strong><small>16 张牌 · 每层 8 个房间</small>
          <small>岩洞、失落陵墓、深渊、隧道</small>
        </button>
      </div>
      ${saved.length?`<details class="th-saved-openings"><summary>已保存的自选开局</summary>${openingChoicesHTML({...s,setupProfiles:saved})}</details>`:''}`;
  }
  const editionLabel=expanded?'扩展地城 · 16 张牌':'基础地城 · 12 张牌';
  const race=raceId==='random'
    ? tinHelmHeroes[Math.floor(random()*tinHelmHeroes.length)]
    : tinHelmHeroes.find(a=>a.race===raceId);
  if(race){
    const jobs=tinHelmHeroes.filter(job=>job!==race).map(job=>`
      <button class="th-opening-card" name="job" value="${job.job}" type="submit">
        <img src="${job.back}" alt="" draggable="false">
        <strong>${job.jobName}${job.bonus?' · 奖励':''}</strong>
        <small>生命 ${race.hp+job.bonusHp} · 能量 ${race.energy+job.bonusEnergy}</small>
      </button>`).join('');
    return `<h2 tabindex="-1">选择职业</h2>
      <p class="modal-lead">${editionLabel}。已选${race.raceName}，职业须选自其他卡牌。</p>
      <button class="quiet th-opening-back" type="button" data-opening-step="${edition}">← 返回种族</button>
      <form data-configure-opening>
        <input type="hidden" name="race" value="${race.race}">
        ${expanded?'<input type="hidden" name="bonusRooms" value="on">':''}
        <div class="th-opening-grid">
          ${jobs}
          <button class="th-opening-card" type="submit" name="job" value="random">
            <span class="th-random-card-face" aria-hidden="true">?</span>
            <strong>随机职业</strong>
          </button>
        </div>
      </form>`;
  }
  const races=tinHelmHeroes.map(a=>`
    <button class="th-opening-card" type="button" data-opening-step="${edition}:${a.race}">
      <img src="${a.front}" alt="" draggable="false">
      <strong>${a.raceName}${a.bonus?' · 奖励':''}</strong>
      <small>生命 ${a.hp} · 能量 ${a.energy} · 食物 ${a.food}</small>
    </button>`).join('');
  return `<h2 tabindex="-1">选择种族</h2>
    <p class="modal-lead">${editionLabel}。选定种族后，从其他卡的背面选择职业。</p>
    <button class="quiet th-opening-back" type="button" data-opening-step="">← 返回扩展选择</button>
    <div class="th-opening-grid">
      ${races}
      <button class="th-opening-card" type="button" data-opening-step="${edition}:random">
        <span class="th-random-card-face" aria-hidden="true">?</span>
        <strong>随机种族</strong>
      </button>
    </div>`;
}

export function configureTinHelmOpening(s,form,random=Math.random){
  const race=tinHelmHeroes.find(a=>a.race===form.get('race'));
  const jobs=tinHelmHeroes.filter(job=>job!==race);
  const jobId=form.get('job');
  const job=jobId==='random'
    ? jobs[Math.floor(random()*jobs.length)]
    : jobs.find(a=>a.job===jobId);
  if(!race||!job)throw new Error('请选择不同卡牌上的种族和职业');
  const draft=saveEditorDraft(s);
  const extraRooms=form.has('bonusRooms');
  const id=profileIdFor(race,job);
  if(!extraRooms&&draft.setupProfiles?.some(p=>p.id===id)){
    return {...draft,mode:'play',activeSetupProfileId:id};
  }
  const setup=createTinHelmSession(()=>.5,race.race,job.job,extraRooms).initialSetup;
  const profiles=draft.setupProfiles||=[];
  let profile=profiles.find(p=>p.id==='th-custom');
  if(!profile){
    if(profiles.length>=64)throw new Error('开局方案已达上限，请先移除一个方案');
    profile={id:'th-custom'};
    profiles.push(profile);
  }
  Object.assign(profile,{setup,name:setup.name,coverAssetId:race.id,description:extraRooms?'16 张地城 · 含扩展':'12 张基础地城'});
  return {...draft,mode:'play',setup,activeSetupProfileId:profile.id};
}
function catalog(s){
  const section=(title,group,role)=>{
    const entries=tinHelmAssets.filter(a=>a.group===group).map(a=>{
      const display=assetFor(s,a.id)||a,available=byRole(s,role)?.cards.includes(a.id);
      const buttons=!available?'<small>已取用</small>':a.sides?
        progress(s)?.thExtra?a.sides.map((side,i)=>`<button data-game-action="th-take" data-game-value="${a.id}|${i===0?'front':'back'}">选择${a.name.split(' / ')[i]}</button>`).join(''):'<small>备用 · 可在桌面取用</small>':
        `<button data-game-action="th-take" data-game-value="${a.id}" ${group==='enemy'&&(progress(s)?.thPhase!=='room'||byRole(s,'enemy')?.cards.length)?'disabled':''}>${group==='enemy'?'开始战斗':'取到物品区'}</button>`;
      return `<article><img src="${display.front}" alt="${escape(display.name)}" loading="lazy"><strong>${escape(display.name)}${a.bonus?' · 奖励卡':''}</strong>${buttons}</article>`;
    }).join('');
    return `<h3>${title}</h3><div class="th-catalog">${entries}</div>`;
  };
  const equipment=()=>section('备用双面装备','trapping','gear');
  return `<span class="section-eyebrow">TIN HELM · COMPONENTS</span><h2>敌人与物品</h2><p class="modal-lead">敌人可重复遭遇，击败后归还图鉴。消耗过的物品可移到桌边。人类开局先从剩余双面装备选择一面。</p>${progress(s)?.thExtra?equipment():''}${section('敌人图鉴','enemy','enemies')}${section('战利品','loot','loot')}${progress(s)?.thExtra?'':equipment()}`;
}
function markersHTML(s){
  return `<h2>调整标记</h2><div class="th-marker-controls">${adjustableStats.map(key=>{
    const o=token(s,key),limit=caps(s)[key],current=value(s,key);
    const disabled=s.mode!=='play'||!o||o.locked;
    return `<div><strong>${names[key]}</strong><span>${current}</span>
      <button data-game-action="th-adjust" data-game-value="${key}|-1" aria-label="减少${names[key]}" ${disabled||current<=0?'disabled':''}>−</button>
      <button data-game-action="th-adjust" data-game-value="${key}|1" aria-label="增加${names[key]}" ${disabled||current>=limit?'disabled':''}>+</button></div>`;
  }).join('')}</div>`;
}
function deckActions(s,deck){
  if(s.mode!=='play'||s.awaitingOpening)return [];
  const status=tinHelmStatus(s),p=progress(s),role=deck.thRole;
  const rules={action:'journal',label:status.outcome==='playing'?'规则':'查看结局与得分'};
  const markers={action:'markers',label:'调整标记'};
  const catalog={action:'catalog',label:'敌人与物品'};
  const roll={action:'th-roll',label:'投双骰'};
  const finish={action:'th-finish',label:'收回房间',disabled:!!byRole(s,'enemy')?.cards.length};
  if(role==='dungeon'){
    let actions=[];
    if(status.outcome==='playing'&&p){
      if(p.thExtra)actions=[{action:'catalog',label:'选择额外装备'}];
      else if(status.phase==='room')actions=[finish];
      else if(status.room>=status.rooms)actions=[{action:'th-next',label:status.level===5?'结束冒险':'进入下一层'}];
      else actions=[{action:'th-explore',label:'进入房间',value:'enter'},{action:'th-explore',label:'跳过房间',value:'skip'}];
    }
    return [...actions,markers,rules];
  }
  if(role==='gear'&&p?.thExtra)return [{action:'catalog',label:'选择额外装备'}];
  if(role==='enemies'||role==='loot')return [catalog];
  if(status.outcome==='playing'&&status.phase==='room'){
    if(role==='enemy')return deck.cards.length?
      [{action:'th-defeat',label:'击败并领奖',disabled:status.enemy!==0},roll,markers]:[catalog];
    if(role==='map'||role==='result')return [finish];
  }
  return [];
}
const steps=[
  ['目标与开局','在第五层结束前集齐三枚碎片。选择不同双面卡上的种族与职业，生命和能量相加作为本局上限，食物取种族数值，声望从0开始。人类需额外选一张剩余装备；半身人携带戒指。开局按本素材的中文卡面数值设置，奖励职业与原基础版可能不同。'],
  ['探索两张地城','牌库顶部地图始终可见。进入：第一张做地图，第二张翻至结果面。跳过：第一张翻至结果面，第二张做地图。按地图图标由左至右，查结果卡相应行，依次处理。每次消耗两张，基础版每层6个房间。营地与水源不查结果行。'],
  ['战斗','从图鉴取对应敌人，敌人生命=牌面生命+当前层数。通常玩家先手，厄运头骨先手；监视者战前扣1能量。先决定花费1、2或3能量，再投双骰：点数差加职业对应奖励，再扣敌人防御；同点落空，特殊武器另计。不花能量时可直接造成1点无视防御的伤害。敌人反击也投双骰：点数差+攻击，同点落空；骨蜈蚣同点重投。双方轮流直到一方生命为0。按钮只投骰，不代算伤害与能力。'],
  ['战斗奖励与装备','手动扣减敌人生命到0后点「击败并领奖」，自动记录声望、暗黑鼠的食物或附身灵的碎片，再归还敌人。宝箱怪声望等于当前层数。怨灵、蛛形怪、盾牌、长剑、匕首、鸦人翻骰等请按卡面手动结算。卷轴消灭、门楔或戒指绕过战斗时无击败奖励，应手动归还敌人。'],
  ['事件与补给','营地：恢复2生命和1能量，或获得1食物；地精两者兼得，书籍与铺盖卷增加恢复。水源：投1骰，5/6获得1食物；渔网允许投3次。鱼人水源加1生命或1能量。桌面下方可直接查阅各张事件参考，右键可放大。事件、陷阱和消耗效果手动调整属性。'],
  ['碎片与换层','圣所、附身灵、祭坛、萝卜交易和地城战利品均可能获得碎片。完成所有房间后点下层，消耗1食物，无食物则失去3生命；重洗完整地城，重置每层一次能力。选择加入扩展时使用16张地城，每层8个房间。生命为0即失败，第三枚碎片即胜利，第五层结束仍不足三枚则失败。'],
  ['桌面与参考分','拖动卡牌，F翻面，R侧放记录能力，标记滚轮增减，右键看大图。事件参考卡沿桌面下方排成一行。消耗过的物品可移到桌边。分数=碎片×10+生命+能量+食物+声望×2−层数×2。']
];
export const tinHelm={
  id:'tin-helm',title:'锡盔',subtitle:'TIN HELM',players:'1 人',duration:'20–30 分钟',create:createTinHelmSession,
  coverAssetIds:['th-hero-human','th-room-catacombs','th-enemy-possessor'],
  openingProfiles:()=>baseHeroes.flatMap(r=>baseHeroes.filter(j=>j!==r).map(j=>({id:profileIdFor(r,j),name:`${r.raceName} · ${j.jobName}`,coverAssetId:r.id,description:`生命 ${r.hp+j.bonusHp} · 能量 ${r.energy+j.bonusEnergy} · 食物 ${r.food}${r.race==='human'?' · 额外选一件装备':''}`,setup:createTinHelmSession(()=>.5,r.race,j.job).initialSetup}))),
  openingProfileId:()=> 'th-human-footpad',
  prepareSession:prepareTinHelmSession,hasOpeningChoice:()=>true,
  openingFormHTML:tinHelmOpeningHTML,configureOpening:configureTinHelmOpening,
  tableBounds:{x:800,y:442,width:1520,height:860},
  viewInsets:(rect,s)=>s.mode==='play'?{top:rect.width<=760?54:38,horizontalPadding:rect.width<=760?24:70,verticalPadding:54}:{},
  zones:[{className:'th-zone',label:'冒险者',subtitle:'种族 · 职业',box:[40,15,340,36]},
    {className:'th-zone',label:'战利品与敌人',subtitle:'',box:[430,15,700,36]},
    {className:'th-zone',label:'属性轨道',subtitle:'拖动标记或用滚轮调值',box:[1155,15,394,36]},
    {className:'th-zone',label:'装备',subtitle:'',box:[40,298,350,32]},
    {className:'th-zone',label:'地城探索',subtitle:'右键或长按牌堆',box:[430,323,700,32]},
    {className:'th-zone',label:'备用牌',subtitle:'',box:[40,633,350,32]},
    {className:'th-zone',label:'事件参考',subtitle:'',box:[432,633,1040,32]}],
  tokens:Object.keys(names).map(key=>({kind:'th-'+key,name:names[key],value:key==='level'?1:0,color:markerColors[key],width:62,height:62})),
  tokenIcon:(kind,o)=>`<span class="th-token ${o?.width===22?'th-track-token':''}"><small>${names[kind.slice(3)]||''}</small><b>${Number.isFinite(o?.value)?o.value:''}</b></span>`,adjustToken:adjustTinHelmToken,
  snapLabel:'属性轨道吸附',onDrop:dropTinHelmToken,
  views:['markers'],catalog,markers:markersHTML,deckActions,
  singleFaceCard:o=>o.thRole==='reference'&&referenceIds.includes(o.assetId),
  journal(s){const v=tinHelmStatus(s);return `<span class="section-eyebrow">TIN HELM · JASON GLOVER</span><h2>锡盔 · 冒险手册</h2><p class="modal-lead">${hero(s,'race')?.raceName||''} · ${hero(s,'class')?.jobName||''} / 第${v.level}层 / 碎片 ${v.shards}/3 / 参考分 ${v.score}</p><ol class="rule-steps">${steps.map(([title,text])=>`<li><strong>${title}</strong><p>${text}</p></li>`).join('')}</ol><a class="primary-button" href="/assets/tin-helm/sheets-zh.pdf" target="_blank" rel="noopener">中文组件素材 · 10页 ↗</a><a class="primary-button" href="https://www.thegamecrafter.com/games/tin-helm" target="_blank" rel="noopener">作者介绍与教学 ↗</a><p class="subtle-note">素材PDF是组件打印文件，不是完整规则书。美术、游戏与翻译权利归原作者及汉化者。</p>`;},
  act(s,action,raw,selected,random=Math.random){
    if(action==='th-explore')return exploreTinHelm(s,raw);
    if(action==='th-finish')return finishTinHelmRoom(s);
    if(action==='th-next')return nextTinHelmLevel(s,random);
    if(action==='th-take'){const [id,side]=raw.split('|');return takeTinHelmComponent(s,id,side!=='back');}
    if(action==='th-defeat')return defeatTinHelmEnemy(s);
    requirePlay(s);
    if(action==='th-adjust'){
      const [key,delta]=raw.split('|');
      if(!adjustableStats.includes(key)||!['1','-1'].includes(delta))throw new Error('无效调整');
      requireTokens(s,[key]);change(s,key,Number(delta));return;
    }
    if(action==='th-roll'){const dice=s.objects.filter(o=>o.type==='die'&&o.name.startsWith('战斗骰'));if(dice.length!==2||dice.some(o=>o.locked))throw new Error('请恢复并解锁两枚战斗骰');for(const d of dice)d.value=1+Math.floor(random()*6);const [a,b]=dice.map(d=>d.value);return `投出 ${a} 和 ${b}，${a===b?'同点，通常落空；请核对武器或敌人能力':`点数差 ${Math.abs(a-b)}`}。请自行加减职业奖励、防御与能力。`;}
    throw new Error('未知的锡盔操作');
  }
};
