import {appendDeckEntries,canReceiveCards,deckEntries,replaceDeckEntries,setDeckFace,shuffled,takeDeckCard} from '../model.js';
import {addDungeonPotions,dungeonMarkerCount,setDungeonMarkerCount} from './one-deck-dungeon-markers.js';

export const doorRoles=['door-1','door-2','door-3','door-4'];
export const playableDoors=data=>doorRoles.slice(0,data?.doorLimit===3?3:4);
export const pile=(s,role)=>s.objects.find(o=>o.type==='deck'&&o.oddRole===role);
export const marker=(s,key)=>s.objects.find(o=>o.type==='token'&&o.kind===`odd-${key}`);
export const run=s=>pile(s,'dungeon')?.oddRun;
export const bossRevealed=s=>pile(s,'dungeon')?.faceUp===false;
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

// The physical stairs card stays visible in its own slot. Only the encounter
// deck's exhaustion counts as revealing it; it never shuffles with encounters.
function spendTime(s,n){
  const [source,discard]=requirePiles(s,['draw','discard']);
  requireEncounters(s,[source,discard]);
  const spent=Math.min(source.cards.length,n),overflow=n-spent;
  requireCapacity(discard,spent);
  const time=dungeonMarkerCount(s,'stairs')+overflow,wounds=overflow?Math.floor(time/3):0;
  for(let i=0;i<spent;i++)moveTop(source,discard,true);
  if(overflow)setDungeonMarkerCount(s,'stairs',time%3);
  if(wounds)setDungeonMarkerCount(s,'wounds-1',dungeonMarkerCount(s,'wounds-1')+wounds);
  return {spent,overflow,wounds};
}
function timeMessage({spent,overflow,wounds}){
  return `已花费时间：弃置 ${spent} 张牌${overflow?`，楼梯增加 ${overflow} 点` : ''}。${wounds?`楼梯触发 ${wounds} 点伤害，已记到英雄。`:''}`;
}
const requirePhase=(data,...phases)=>{if(!phases.includes(data.phase))throw new Error('当前阶段不能进行该操作。');};
const doorRole=arg=>{const role=`door-${arg}`;if(!doorRoles.includes(role))throw new Error('请选择一扇门。');return role;};
const finishTurn=data=>{data.phase='between';delete data.openDoor;delete data.immediateDescent;delete data.activeEncounter;};
function enterEncounter(door,active,data){
  moveTop(door,active,true);
  data.activeEncounter=active.cards[0];
  data.phase='encounter';
  delete data.openDoor;
}

export function claimDungeonLoot(s,role,card=null,{checkOnly=false}={}){
  try{
    const data=run(s);
    if(s.mode!=='play'||!data)throw new Error('请先在游玩模式开始一局。');
    requirePhase(data,'encounter');
    if(!['xp','potion-loot','item-1','skill-1'].includes(role))throw new Error('请选择有效的战利品归属。');
    const [active,to]=requirePiles(s,['active',role]);
    requireCapacity(to);
    if(card){
      if(active.cards.length||!s.objects.includes(card)||card.locked||card.type!=='card'||
        !s.assets.some(a=>a.id===card.assetId&&a.group==='encounter'))throw new Error('请选择当前遭遇牌。');
    }else{
      requireEncounters(s,[active]);
      if(active.cards.length!==1)throw new Error('请先将一张当前遭遇放回结算位。');
    }
    if(checkOnly)return true;
    if(card){
      appendDeckEntries(to,[{assetId:card.assetId,faceUp:true}]);
      s.objects=s.objects.filter(o=>o!==card);
    }else moveTop(active,to,true);
    if(role==='potion-loot')addDungeonPotions(s);
    finishTurn(data);data.canLevel=true;
    return '已叠放战利品。请核对牌面奖励、容量与升级，并收回骰子。';
  }catch(error){
    if(checkOnly)return false;
    throw error;
  }
}

export function dungeonAction(s,action,arg='',_selected=[],random=Math.random){
  const data=run(s);
  if(s.mode!=='play'||!data)throw new Error('请先在游玩模式开始一局。');
  if(['won','lost'].includes(data.phase))throw new Error('本局已结束，可撤销或另开一局。');
  if(bossRevealed(s)&&action!=='odd-result')throw new Error('已翻到首领面，请按牌面结算。');
  switch(action){
    case 'odd-start':{
      requirePhase(data,'between');
      const [source,...doors]=requirePiles(s,['draw',...playableDoors(data)]);
      const hadCards=source.cards.length>0;
      if(!hadCards&&!doors.some(door=>door.cards.length))throw new Error('没有房门可进，请直接下层。');
      const result=spendTime(s,2);
      data.phase='choose';data.immediateDescent=hadCards&&!source.cards.length;delete data.canLevel;
      return timeMessage(result)+(data.immediateDescent?'楼梯刚揭露，可立即下层。':'');
    }
    case 'odd-time':{
      requirePhase(data,'between','choose','encounter');
      const match=/^\|([1-9]\d?)$/.exec(arg);
      if(!match||Number(match[1])>30)throw new Error('请输入 1–30 点时间。');
      return {message:timeMessage(spendTime(s,Number(match[1]))),closeDialog:true};
    }
    case 'odd-explore':{
      requirePhase(data,'choose');
      const [source,...doors]=requirePiles(s,['draw',...playableDoors(data)]);
      requireEncounters(s,[source,...doors]);
      const empty=doors.filter(d=>!d.cards.length);
      if(!source.cards.length||!empty.length)throw new Error('牌库已空或门位已满，不能探索。');
      for(const door of empty){if(!source.cards.length)break;moveTop(source,door,false);}
      finishTurn(data);
      return source.cards.length?'空门位已补上背面朝上的遭遇牌，本回合结束。':'牌库用尽，楼梯已揭露：可以下层，或开始下一回合进入房间。';
    }
    case 'odd-enter':{
      requirePhase(data,'choose');
      const role=doorRole(arg),[door,active]=requirePiles(s,[role,'active']);
      requireEncounters(s,[door,active]);requireCapacity(active);
      if(!playableDoors(data).includes(role)||door.cards.length!==1||active.cards.length)throw new Error('这个门位没有可进入的房间，或结算位尚未清空。');
      delete data.immediateDescent;
      if(!door.faceUp){setDeckFace(door,true);data.openDoor=role;data.phase='revealed';return '门已揭开：现在可遭遇，或逃离并保留这扇开着的门。';}
      enterEncounter(door,active,data);
      return '进入已开启的门，不能再逃离。请按遭遇牌和当前楼层结算。';
    }
    case 'odd-face':case 'odd-flee':{
      requirePhase(data,'revealed');
      if(!doorRoles.includes(data.openDoor))throw new Error('找不到刚打开的门。');
      const [door,active]=requirePiles(s,[data.openDoor,'active']);
      requireEncounters(s,[door,active]);
      if(door.cards.length!==1||!door.faceUp||active.cards.length)throw new Error('请把刚揭露的遭遇正面朝上放回原门位。');
      if(action==='odd-flee'){finishTurn(data);return '已逃离。该门保留为开启状态，本回合结束。';}
      enterEncounter(door,active,data);
      return '请按遭遇牌与已抵达楼层的挑战框，摆骰和结算后果。';
    }
    case 'odd-loot':return claimDungeonLoot(s,arg);
    case 'odd-recycle':{
      const [source,discard,active,...doors]=requirePiles(s,['draw','discard','active',...doorRoles]);
      if(data.phase!=='between'&&!(data.phase==='choose'&&(data.immediateDescent||!doors.some(door=>door.cards.length))))throw new Error('请在回合结束或刚揭露楼梯时回收。');
      requireEncounters(s,[source,discard,...doors]);
      if(source.cards.length||active.cards.length)throw new Error('请先揭露楼梯并结束遭遇。');
      const recycle=[...discard.cards,...doors.flatMap(door=>door.cards)];
      if(new Set(recycle).size!==recycle.length)throw new Error('待回收牌中有重复遭遇，请先整理。');
      requireCapacity(source,recycle.length);
      for(const door of doors)replaceDeckEntries(door,[]);
      setDungeonMarkerCount(s,'stairs',0);finishTurn(data);delete data.canLevel;
      replaceDeckEntries(discard,[]);
      replaceDeckEntries(source,shuffled(recycle,random).map(assetId=>({assetId,faceUp:false})));
      return '已洗回弃牌与门牌。请自行移动回合参考牌，露出下一层。';
    }
    case 'odd-level':{
      requirePhase(data,'between');
      const [levels,old]=requirePiles(s,['level','old-level']);
      if(!data.canLevel||levels.cards.length<2||levels.cards.some(id=>!s.assets.some(a=>a.id===id&&a.group==='level')))throw new Error('只可在遭遇后升级；也请检查是否达到最高等级或牌堆受损。');
      requireCapacity(old);
      moveTop(levels,old,true);addDungeonPotions(s);
      return '已晋级并补充 1 瓶药剂。请确认已将升级消耗的经验牌放入已用经验区。';
    }
    case 'odd-result':{
      if(!['won','lost'].includes(arg))throw new Error('请选择胜利或失败。');
      if(arg==='won'&&!bossRevealed(s))throw new Error('请先翻到首领面。');
      data.phase=arg;return arg==='won'?'已记录首领被击败。':'已记录本局失败。';
    }
    default:throw new Error('未知的地城操作。');
  }
}
