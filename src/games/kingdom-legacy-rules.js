import {shuffled} from '../model.js';
import {kingdomLegacyAssets} from './kingdom-legacy-assets.js';

export const cardInfo=new Map(kingdomLegacyAssets.cards.map(c=>[c.number,c]));
export const resourceNames={coin:'钱币',wood:'木材',stone:'石材',metal:'金属',sword:'剑',goods:'货物'};
export const areas={deck:'牌库',play:'出牌区',discard:'弃牌堆',permanent:'永久区',pending:'待处理',removed:'已移出'};
export const numberLabel=n=>`#${String(n).padStart(2,'0')}`;
export const stageKey=c=>`${c.back?'back':'front'}${c.turned?'-inverted':''}`;
const emptyResources=()=>Object.fromEntries(Object.keys(resourceNames).map(key=>[key,0]));
const zones=Object.keys(areas);
const phases=['play','between','preparing','score','complete'];
const limit=9999;
const integer=(n,min,max=limit)=>Number.isInteger(n)&&n>=min&&n<=max;
const requireThat=(condition,message)=>{if(!condition)throw new Error(message);};
const makeCard=number=>({number,back:false,turned:false});

export function locate(g,number){
  for(const area of zones){const card=g[area].find(c=>c.number===number);if(card)return {area,card};}
}
export function remaining(g){return kingdomLegacyAssets.cards.filter(c=>['round','effect'].includes(c.kind)&&!locate(g,c.number));}
export function findable(g,numbers){
  requireThat(['play','preparing'].includes(g.phase)&&(!g.pending.length||cardInfo.get(g.pending[0].number).parchment),'请先处理待发现的牌。');
  requireThat(numbers.length&&numbers.length<=12&&new Set(numbers).size===numbers.length,'请输入 1–12 个不同的卡牌编号。');
  return numbers.map(n=>{
    const info=cardInfo.get(n);
    requireThat(info&&['round','effect'].includes(info.kind),`${numberLabel(n)} 不属于此处可发现的卡牌。`);
    requireThat(!locate(g,n),`${numberLabel(n)} 已发现（或已移出），不能重复获得。`);
    return info;
  });
}
export const finalRound=g=>!!locate(g,70);

function draw(g,count){
  const n=Math.min(g.deck.length,count);
  if(n){
    g.play.push(...g.deck.splice(-n).reverse());
    g.resources=emptyResources();
  }
}
function beginTurn(g){g.phase='play';g.turn++;draw(g,4);}
export function createKingdomGame(random=Math.random){
  const g={round:1,turn:0,phase:'play',deck:shuffled(Array.from({length:10},(_,i)=>makeCard(i+1)),random),play:[],discard:[],permanent:[],pending:[],removed:[],resources:emptyResources(),discoverLeft:0,notes:{},chronicle:'',fame:null};
  beginTurn(g);return g;
}
function requirePlay(g){requireThat(g.phase==='play'&&!g.pending.length,'请先处理待发现的牌，或开始新一轮。');}
function place(g,number){
  const card=makeCard(number),info=cardInfo.get(number);
  g[info.chooseSide||info.parchment?'pending':info.permanent?'permanent':'discard'].push(card);
}
export function discover(g,number){
  findable(g,[number]);place(g,number);
}
export function destroyUndiscovered(g,numbers){
  findable(g,numbers);
  requireThat(!numbers.includes(70),'不能从盒中直接销毁 #70。');
  g.removed.push(...numbers.map(number=>({...makeCard(number),unseen:true})));
}
function roundDiscover(g){
  // Resolve numbered discoveries in order; don't preview the second during the first one's instructions.
  while(g.discoverLeft&&!g.pending.length){
    const next=remaining(g).find(c=>c.kind==='round');
    if(!next){g.discoverLeft=0;break;}
    if(g.discoverLeft===2&&next.parchment)g.discoverLeft=0;else g.discoverLeft--;
    place(g,next.number);
  }
}
export function nextKingdomRound(g){
  requireThat(g.phase==='between','请先结束本轮。');
  g.phase='preparing';g.discoverLeft=2;roundDiscover(g);
}
export function resolveDiscovery(g,side){
  const card=g.pending[0],info=cardInfo.get(card?.number);
  requireThat(info,'没有待处理的发现。');
  requireThat(info.parchment?side==='parchment':['front','back'].includes(side),'此牌的处理方式无效。');
  g.pending.shift();card.back=side==='back';g[info.parchment?'removed':'discard'].push(card);
  if(g.phase==='preparing')roundDiscover(g);
}
export function startPreparedRound(g,random=Math.random){
  requireThat(g.phase==='preparing'&&!g.pending.length&&!g.discoverLeft,'请先处理本轮发现。');
  g.deck=shuffled(g.discard,random);g.discard=[];g.resources=emptyResources();g.round++;g.turn=0;
  if(g.deck.length)beginTurn(g);else g.phase=finalRound(g)?'score':'between';
}
export function advanceKingdom(g,count=2){
  requirePlay(g);
  requireThat(integer(count,1,135)&&g.deck.length,'牌库为空，或抽牌张数无效。');
  draw(g,count);
}
export function changeResource(g,key,delta){
  requireThat(['play','preparing'].includes(g.phase),'当前没有可结算的资源。');
  requireThat(Object.hasOwn(resourceNames,key)&&integer(delta,-limit),'资源调整无效。');
  const total=g.resources[key]+delta;
  requireThat(integer(total,0),'资源不足或超出记录上限。');
  g.resources[key]=total;
}
function move(g,source,target,bottom=false){
  const {area,card}=source;
  g[area].splice(g[area].indexOf(card),1);
  delete card.kept;delete card.blockedBy;
  for(const c of g.play)if(c.blockedBy===card.number)delete c.blockedBy;
  if(bottom)g[target].unshift(card);else g[target].push(card);
}
const allowed={
  produce:['play'],discard:['play'],destroy:['play','discard','permanent'],
  permanent:['play','discard'],top:['play','discard'],bottom:['play','discard'],return:['discard'],
  rotate:['play','discard','permanent'],flip:['play','discard','permanent'],reset:['play','discard','permanent'],
  'upgrade-rotate':['play','permanent'],'upgrade-flip':['play','permanent'],keep:['play'],block:['play'],
};
export function canUseCard(g,area,card,action){
  if(!['play','preparing'].includes(g.phase)||!Object.hasOwn(allowed,action)||!allowed[action].includes(area))return false;
  if(action==='block')return g.phase==='play';
  if(card.blockedBy!==undefined)return false;
  if(g.phase==='preparing'&&!['permanent','destroy','rotate','flip','reset'].includes(action))return false;
  if(g.pending.length&&g.phase==='play'&&action!=='destroy')return false;
  if(['top','bottom'].includes(action)&&!g.deck.length)return false;
  return action!=='reset'||card.back||card.turned;
}
export function useKingdomCard(g,number,action,value){
  const source=locate(g,number);
  requireThat(source&&canUseCard(g,source.area,source.card,action),'当前不能对这张牌执行该操作。');
  const {card}=source;
  switch(action){
    case 'produce':
      requireThat(Object.hasOwn(resourceNames,value?.key)&&integer(value?.count,1)&&g.resources[value.key]+value.count<=limit,'请选择产出资源并填入有效数量。');
      changeResource(g,value.key,value.count);move(g,source,'discard');return;
    case 'keep': if(card.kept)delete card.kept;else card.kept=true;return;
    case 'block':{
      if(value===0){delete card.blockedBy;return;}
      let blocker=g.play.find(c=>c.number===value);
      requireThat(blocker,'请选择出牌区的阻挡牌。');
      while(blocker){
        requireThat(blocker!==card,'不能让卡牌互相阻挡。');
        blocker=g.play.find(c=>c.number===blocker.blockedBy);
      }
      card.blockedBy=value;return;
    }
    case 'destroy':move(g,source,'removed');return;
    case 'permanent':move(g,source,'permanent');return;
    case 'discard':move(g,source,'discard');return;
    case 'return':move(g,source,'play');g.resources=emptyResources();return;
    case 'top':case 'bottom':move(g,source,'deck',action==='bottom');return;
    case 'reset':card.back=false;card.turned=false;break;
    case 'rotate':case 'upgrade-rotate':card.turned=!card.turned;break;
    case 'flip':case 'upgrade-flip':
      requireThat(value===undefined||typeof value==='boolean','请选择翻面后的朝向。');
      card.back=!card.back;if(value!==undefined)card.turned=value;break;
  }
  if(source.area!=='permanent'||!cardInfo.get(number).permanent)move(g,source,'discard');
  if(action.startsWith('upgrade-'))endKingdomTurn(g);
}
export function endKingdomTurn(g){
  requirePlay(g);
  const stays=card=>card.blockedBy===undefined?card.kept:stays(g.play.find(c=>c.number===card.blockedBy));
  // Determine retention before moving anything: moving a blocker clears its links.
  const toDiscard=g.play.filter(c=>!g.deck.length||!stays(c)).map(c=>c.number);
  for(const number of toDiscard)move(g,locate(g,number),'discard');
  g.resources=emptyResources();
  if(g.deck.length)beginTurn(g);
  else g.phase=finalRound(g)?'score':'between';
}
export function writeStageNote(g,number,note){
  const location=locate(g,number);
  requireThat(location&&typeof note==='string'&&note.length<=300,'卡牌批注最多 300 字。');
  const key=stageKey(location.card);
  if(note.trim())(g.notes[number]??={})[key]=note.trim();
  else if(g.notes[number]){
    delete g.notes[number][key];
    if(!Object.keys(g.notes[number]).length)delete g.notes[number];
  }
}
export function writeChronicle(g,notes){
  requireThat(typeof notes==='string'&&notes.length<=2000,'王国手记最多 2000 字。');
  g.chronicle=notes.trim();
}
export function scoreKingdom(g,score){
  requireThat(['score','complete'].includes(g.phase)&&integer(score,-limit),'请在最后一轮之后填写有效的声望得分。');
  g.fame=score;g.phase='complete';
}
export function validateKingdom(g){
  const valid=condition=>requireThat(condition,'「王国兴亡录」存档中的战役进度无效。');
  valid(g&&phases.includes(g.phase)&&integer(g.round,1,135)&&integer(g.turn,0,135)&&integer(g.discoverLeft,0,2));
  const seen=new Set();
  for(const area of zones){
    valid(Array.isArray(g[area])&&g[area].length<=135);
    for(const card of g[area]){
      const info=cardInfo.get(card?.number);
      valid(info&&integer(card.number,1,135)&&!seen.has(card.number)&&typeof card.back==='boolean'&&typeof card.turned==='boolean');
      valid(card.kept===undefined||area==='play'&&card.kept===true);
      valid(card.blockedBy===undefined||area==='play'&&integer(card.blockedBy,1,135));
      if(area==='pending')valid((info.chooseSide||info.parchment)&&!card.back&&!card.turned);
      if(info.parchment)valid(area==='pending'||area==='removed');
      if(card.unseen!==undefined)valid(area==='removed'&&card.unseen===true&&card.number>10&&card.number!==70&&!card.back&&!card.turned);
      seen.add(card.number);
    }
  }
  for(let n=1;n<=10;n++)valid(seen.has(n));
  const inPlay=new Map(g.play.map(c=>[c.number,c]));
  for(const c of g.play){
    const links=new Set([c.number]);let next=c.blockedBy;
    while(next!==undefined){valid(inPlay.has(next)&&!links.has(next));links.add(next);next=inPlay.get(next).blockedBy;}
  }
  valid(g.resources&&Object.keys(g.resources).length===Object.keys(resourceNames).length&&Object.keys(resourceNames).every(k=>integer(g.resources[k],0)));
  valid(g.notes&&typeof g.notes==='object'&&!Array.isArray(g.notes));
  for(const [n,notes] of Object.entries(g.notes)){
    valid(String(Number(n))===n&&seen.has(Number(n))&&notes&&typeof notes==='object'&&!Array.isArray(notes));
    valid(Object.entries(notes).every(([key,note])=>['front','front-inverted','back','back-inverted'].includes(key)&&typeof note==='string'&&note.length<=300));
  }
  valid(typeof g.chronicle==='string'&&g.chronicle.length<=2000);
  valid(g.phase==='complete'?integer(g.fame,-limit):g.fame===null);
  valid(g.phase==='preparing'||g.discoverLeft===0);
  valid(['play','preparing'].includes(g.phase)||!g.pending.length&&!g.deck.length&&!g.play.length&&Object.values(g.resources).every(n=>n===0));
  if(g.phase==='between')valid(!seen.has(70));
  if(['score','complete'].includes(g.phase))valid(seen.has(70));
}
