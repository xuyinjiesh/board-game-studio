import {appendDeckEntries,canReceiveCards,deckEntries,replaceDeckEntries,setDeckFace,shuffled,takeDeckCard} from '../model.js';

export const doorRoles=['door-1','door-2','door-3','door-4'];
export const playableDoors=data=>doorRoles.slice(0,data?.doorLimit===3?3:4);
export const pile=(s,role)=>s.objects.find(o=>o.type==='deck'&&o.oddRole===role);
export const marker=(s,key)=>s.objects.find(o=>o.type==='token'&&o.kind===`odd-${key}`);
export const run=s=>marker(s,'floor')?.oddRun;

function requireMarker(s,key){
  const matches=s.objects.filter(o=>o.type==='token'&&o.kind===`odd-${key}`);
  if(matches.length!==1||matches[0].locked||!Number.isInteger(matches[0].value))throw new Error('请恢复并解锁相应的数值标记。');
  return matches[0];
}
function requirePiles(s,roles){
  return roles.map(role=>{
    const matches=s.objects.filter(o=>o.type==='deck'&&o.oddRole===role);
    if(matches.length!==1||matches[0].locked)throw new Error('请恢复并解锁相关牌位。');
    return matches[0];
  });
}
function requireEncounters(s,piles){
  const encounters=new Set(s.assets.filter(a=>a.group==='encounter').map(a=>a.id));
  if(piles.some(p=>p.cards.some(id=>!encounters.has(id))))throw new Error('相关牌位混入了非遭遇牌，请先取出。');
}
function requireCapacity(p,n=1){if(!canReceiveCards(p,n))throw new Error('目标牌位容量不足。');}
function moveTop(from,to,faceUp){appendDeckEntries(to,[{...takeDeckCard(from),faceUp}]);}
function bounded(n,max){return Math.max(0,Math.min(n,max));}
const markerLimits={stairs:2,pending:99,potion:6,boss:99,'wounds-1':99,'wounds-2':99,'poison-1':99,'poison-2':99};
export function adjustDungeonMarker(_s,o,delta){
  const key=o.kind?.slice(4);
  if(Object.hasOwn(markerLimits,key)&&Number.isInteger(o.value))o.value=bounded(o.value+delta,markerLimits[key]);
}

// The physical stairs card stays visible in its own slot. Only the encounter
// deck's exhaustion counts as revealing it; it never shuffles with encounters.
function spendTime(s,n){
  const [source,discard]=requirePiles(s,['draw','discard']);
  const stairs=requireMarker(s,'stairs');
  requireEncounters(s,[source,discard]);
  const spent=Math.min(source.cards.length,n),overflow=n-spent;
  requireCapacity(discard,spent);
  let wounds=0,recipient;
  if(overflow){
    wounds=Math.floor((stairs.value+overflow)/3);
    if(wounds)recipient=requireMarker(s,pile(s,'hero-2')?'pending':'wounds-1');
  }
  for(let i=0;i<spent;i++)moveTop(source,discard,true);
  if(overflow)stairs.value=(stairs.value+overflow)%3;
  if(wounds)adjustDungeonMarker(s,recipient,wounds);
  return {spent,overflow,wounds};
}
function timeMessage({spent,overflow,wounds},dual){
  return `已花费时间：弃置 ${spent} 张牌${overflow?`，楼梯增加 ${overflow} 点` : ''}。${wounds?`楼梯触发 ${wounds} 点伤害${dual?'，请分配给英雄':'，已记到英雄 1'}。`:''}`;
}
const requirePhase=(data,...phases)=>{if(!phases.includes(data.phase))throw new Error('当前阶段不能进行该操作。');};
const requireAssigned=s=>{if((marker(s,'pending')?.value??0)>0)throw new Error('请先分配楼梯伤害。');};
const doorRole=arg=>{const role=`door-${arg}`;if(!doorRoles.includes(role))throw new Error('请选择一扇门。');return role;};
const finishTurn=data=>{data.phase='between';delete data.openDoor;delete data.immediateDescent;};

export function dungeonAction(s,action,arg='',_selected=[],random=Math.random){
  const data=run(s);
  if(s.mode!=='play'||!data)throw new Error('请先在游玩模式开始一局。');
  if(['won','lost'].includes(data.phase))throw new Error('本局已结束，可撤销或另开一局。');
  const dual=!!pile(s,'hero-2');
  switch(action){
    case 'odd-adjust':{
      const match=/^(wounds-[12]|poison-[12]|potion|boss):(-1|1)$/.exec(arg);
      if(!match||match[1]==='boss'&&data.phase!=='boss')throw new Error('无效的数值调整。');
      adjustDungeonMarker(s,requireMarker(s,match[1]),Number(match[2]));
      return '';
    }
    case 'odd-start':{
      requirePhase(data,'between');requireAssigned(s);
      const [source,...doors]=requirePiles(s,['draw',...playableDoors(data)]);
      const hadCards=source.cards.length>0;
      if(!hadCards&&!doors.some(door=>door.cards.length))throw new Error('没有房门可进，请直接下层。');
      const result=spendTime(s,2);
      data.phase='choose';data.immediateDescent=hadCards&&!source.cards.length;delete data.canLevel;
      return timeMessage(result,dual)+(data.immediateDescent?'楼梯刚揭露，可立即下层。':'');
    }
    case 'odd-time':{
      requirePhase(data,'between','choose','encounter');requireAssigned(s);
      const match=/^\|([1-9]\d?)$/.exec(arg);
      if(!match||Number(match[1])>30)throw new Error('请输入 1–30 点时间。');
      return {message:timeMessage(spendTime(s,Number(match[1])),dual),closeDialog:true};
    }
    case 'odd-explore':{
      requirePhase(data,'choose');requireAssigned(s);
      const [source,...doors]=requirePiles(s,['draw',...playableDoors(data)]);
      requireEncounters(s,[source,...doors]);
      const empty=doors.filter(d=>!d.cards.length);
      if(!source.cards.length||!empty.length)throw new Error('牌库已空或门位已满，不能探索。');
      for(const door of empty){if(!source.cards.length)break;moveTop(source,door,false);}
      finishTurn(data);
      return source.cards.length?'空门位已补上背面朝上的遭遇牌，本回合结束。':'牌库用尽，楼梯已揭露：可以下层，或开始下一回合进入房间。';
    }
    case 'odd-enter':{
      requirePhase(data,'choose');requireAssigned(s);
      const role=doorRole(arg),[door,active]=requirePiles(s,[role,'active']);
      requireEncounters(s,[door,active]);requireCapacity(active);
      if(!playableDoors(data).includes(role)||door.cards.length!==1||active.cards.length)throw new Error('这个门位没有可进入的房间，或结算位尚未清空。');
      delete data.immediateDescent;
      if(!door.faceUp){setDeckFace(door,true);data.openDoor=role;data.phase='revealed';return '门已揭开：现在可遭遇，或逃离并保留这扇开着的门。';}
      moveTop(door,active,true);data.phase='encounter';
      return '进入已开启的门，不能再逃离。请按遭遇牌和当前楼层结算。';
    }
    case 'odd-face':case 'odd-flee':{
      requirePhase(data,'revealed');
      if(!doorRoles.includes(data.openDoor))throw new Error('找不到刚打开的门。');
      const [door,active]=requirePiles(s,[data.openDoor,'active']);
      requireEncounters(s,[door,active]);
      if(door.cards.length!==1||!door.faceUp||active.cards.length)throw new Error('请把刚揭露的遭遇正面朝上放回原门位。');
      if(action==='odd-flee'){finishTurn(data);return '已逃离。该门保留为开启状态，本回合结束。';}
      moveTop(door,active,true);delete data.openDoor;data.phase='encounter';
      return '请按遭遇牌与已抵达楼层的挑战框，摆骰和结算后果。';
    }
    case 'odd-loot':{
      requirePhase(data,'encounter');requireAssigned(s);
      const roles=['xp','potion-loot','item-1','skill-1',...(dual?['item-2','skill-2']:[])];
      if(!roles.includes(arg))throw new Error('请选择有效的战利品归属。');
      const [active,to]=requirePiles(s,['active',arg]);
      requireEncounters(s,[active]);requireCapacity(to);
      if(active.cards.length!==1)throw new Error('请先将一张当前遭遇放回结算位。');
      const potions=arg==='potion-loot'?requireMarker(s,'potion'):null;
      moveTop(active,to,true);if(potions)adjustDungeonMarker(s,potions,1);
      finishTurn(data);data.canLevel=true;
      return '已收纳遭遇牌。请核对奖励图标、容量与升级，并收回未储存或放逐的骰子。';
    }
    case 'odd-assign':{
      if(!dual||!['1','2'].includes(arg))throw new Error('请选择要承受伤害的英雄。');
      const pending=requireMarker(s,'pending'),wounds=requireMarker(s,`wounds-${arg}`);
      if(!pending.value)throw new Error('没有待分配的楼梯伤害。');
      pending.value--;adjustDungeonMarker(s,wounds,1);
      return `已给英雄 ${arg} 分配 1 点楼梯伤害。`;
    }
    case 'odd-descend':{
      requireAssigned(s);
      const [source,discard,active,dungeon,stairsCard,...doors]=requirePiles(s,['draw','discard','active','dungeon','stairs',...doorRoles]);
      if(data.phase!=='between'&&!(data.phase==='choose'&&(data.immediateDescent||!doors.some(door=>door.cards.length))))throw new Error('只能在回合结束时，或回合开始刚揭露楼梯时下层。');
      const floor=requireMarker(s,'floor'),stairs=requireMarker(s,'stairs');
      const map=s.assets.find(a=>a.id===dungeon.oddDungeon&&a.group==='dungeon');
      const nextFace=floor.value===3?map?.id:map?.floorIds?.[floor.value];
      requireEncounters(s,[source,discard,...doors]);
      if(source.cards.length||active.cards.length||floor.value<1||floor.value>3||dungeon.cards.length!==1||dungeon.cards[0]!==map?.floorIds?.[floor.value-1]||!s.assets.some(a=>a.id===nextFace))throw new Error('请先揭露楼梯、结束遭遇，并还原当前地城牌。');
      const waiting=doors.flatMap(deckEntries),recycle=[...discard.cards,...waiting.map(c=>c.assetId)];
      if(new Set(recycle).size!==recycle.length)throw new Error('待回收牌中有重复遭遇，请先整理。');
      requireCapacity(floor.value===3?discard:source,floor.value===3?waiting.length:recycle.length);
      for(const door of doors)replaceDeckEntries(door,[]);
      stairs.value=0;floor.value++;finishTurn(data);delete data.canLevel;
      replaceDeckEntries(dungeon,[{assetId:nextFace,faceUp:floor.value!==4}]);
      if(floor.value===4){
        appendDeckEntries(discard,waiting.map(c=>({...c,faceUp:true})));
        setDeckFace(stairsCard,false);data.phase='boss';
        return '已翻面进入首领战，不再固定花费 2 时间；需要花费的时间按规则放逐骰子。';
      }
      replaceDeckEntries(discard,[]);
      replaceDeckEntries(source,shuffled(recycle,random).map(assetId=>({assetId,faceUp:false})));
      return `抵达第 ${floor.value} 层：只把弃牌和门牌洗回。记得结算进入该层的效果。`;
    }
    case 'odd-level':{
      requirePhase(data,'between');requireAssigned(s);
      const [levels,old]=requirePiles(s,['level','old-level']);
      const potion=requireMarker(s,'potion');
      if(!data.canLevel||levels.cards.length<2||levels.cards.some(id=>!s.assets.some(a=>a.id===id&&a.group==='level')))throw new Error('只可在遭遇后升级；也请检查是否达到最高等级或牌堆受损。');
      requireCapacity(old);
      moveTop(levels,old,!dual);adjustDungeonMarker(s,potion,1);
      return '已晋级并补充 1 瓶药剂。请确认已将升级消耗的经验牌放入已用经验区。';
    }
    case 'odd-result':{
      if(arg==='won')requirePhase(data,'boss');
      else if(arg!=='lost')throw new Error('请选择胜利或失败。');
      data.phase=arg;return arg==='won'?'已记录首领被击败。':'已记录本局失败。';
    }
    default:throw new Error('未知的地城操作。');
  }
}
