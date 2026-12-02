import {shuffled} from '../model.js';

export const resources={crew:'工人',wood:'木材',stone:'石料',grain:'粮食',iron:'铁矿',gold:'黄金'};
const basic=(name,cost,requires=[],produces=null,vp=0)=>({name,cost,requires,produces,vp});
const high=(name,vp,cost,requires)=>({...basic(name,cost,requires,null,vp),high:true});
export const buildings={
  smith:basic('铁匠铺',['crew','iron']), quarry:basic('采石场',['crew','stone'],[],'stone'),
  school:basic('学校',['crew','wood']), farm:basic('农场',['crew','grain'],[],'grain'),
  church:basic('教会',['crew','stone']), sawmill:basic('锯木厂',['crew','wood'],[],'wood'),
  tavern:basic('酒馆',['crew','wood'],[],'crew'), tavernAlt:basic('酒馆',['crew','wood/grain'],[],'crew'),
  goldsmith:basic('金器店',['crew','gold']), armoury:basic('兵营',['crew'],['smith']),
  market:basic('市场',['crew','wood','grain'],[],null,1), mason:basic('石匠铺',['crew'],['quarry']),
  shipwright:basic('修船厂',['crew','wood'],['school'],null,1), demolition:basic('拆迁队',['crew','crew']),
  castle:high('城堡',6,['crew','crew'],['armoury','mason','goldsmith']),
  cathedral:high('大教堂',5,['crew','crew'],['church','mason','goldsmith']),
  monument:high('纪念碑',3,['crew'],['school','mason']),
  harbour:high('港口',4,['crew'],['market','shipwright']),
  square:high('市政广场',3,['crew'],['market','smith'])
};
// Each face lists the printed left/right resources and top/bottom buildings, in portrait orientation.
const face=(left,right,...structures)=>({edges:[left,right],structures});
export const cards={
  '01':[face('iron','stone','smith','quarry'),face('crew',null,'market','shipwright')],
  '02':[face('wood','grain','school','farm'),face('crew',null,'castle')],
  '03':[face('crew','wood','church','sawmill'),face('wood',null,'mason','demolition')],
  '04':[face('crew','gold','tavern','goldsmith'),face(null,null,'market','church')],
  '05':[face('wood','crew','armoury','market'),face(null,null,'cathedral')],
  '06':[face('crew','gold','goldsmith','sawmill'),face('gold',null,'monument')],
  '07':[face('crew','iron','mason','smith'),face(null,null,'harbour')],
  '08':[face('stone','crew','quarry','school'),face(null,null,'square')],
  '09':[face('wood','grain','tavernAlt','farm'),face('crew','gold','shipwright','armoury')]
};
export const goals={castle:'02',cathedral:'05',monument:'06',harbour:'07',square:'08'};
const goalIds=Object.keys(goals);
const idList=Object.keys(cards);
export const cardFace=card=>cards[card.id][Number(card.back)];
export const cardResource=card=>cardFace(card).edges[card.edge];
// A flip preserves the physical top edge, which now appears on the opposite side of the printed face.
const flip=card=>({id:card.id,back:!card.back,edge:1-card.edge});
const rotate=card=>({...card,edge:1-card.edge});
const validGoal=goal=>typeof goal==='string'&&Object.hasOwn(goals,goal);
const fail=message=>{throw new Error(message);};

export function createCountGame(goal,random=Math.random,completed=[]){
  if(!validGoal(goal))fail('请选择一个高级建筑。');
  const remaining=idList.filter(id=>id!==goals[goal]);
  const turned=new Set(shuffled(remaining,random).slice(0,4));
  const deck=shuffled(remaining,random).map(id=>({id,back:false,edge:Number(turned.has(id))}));
  return {goal,reserve:true,round:1,phase:'orient',deck,center:null,discard:[],city:[],rotateOne:false,completed};
}
export function startCountGame(g,edge){
  if(g.phase!=='orient'||(edge!==0&&edge!==1))fail('当前不能选择开局资源。');
  if(g.deck[0].edge!==edge)g.deck=g.deck.map(rotate);
  g.phase='play';g.center=g.deck.shift();
}
export function activeCards(g){
  return [['deck',g.deck[0]],['center',g.center],['discard',g.discard.at(-1)]].filter(([,card])=>card);
}
export function currentSources(g){
  return [
    ...activeCards(g).filter(([,c])=>!c.spent&&!c.sealed&&cardResource(c)).map(([from,c])=>({id:c.id,from,kind:cardResource(c)})),
    ...g.city.filter(c=>!c.spent&&buildings[c.building].produces).map(c=>({id:c.id,from:'city',kind:buildings[c.building].produces}))
  ];
}
function candidates(g){
  const list=activeCards(g).filter(([,card])=>!card.sealed).flatMap(([from,card])=>cardFace(card).structures.map(building=>({id:card.id,from,card,building})));
  if(g.reserve)list.push({id:goals[g.goal],from:'goal',card:{id:goals[g.goal],back:true,edge:0},building:g.goal});
  return list;
}
const wildFor=['wood','stone','grain','iron'];
const fits=(kind,cost)=>cost.split('/').some(n=>kind===n||kind==='gold'&&wildFor.includes(n));
function paymentPlans(cost,sources){
  const plans=new Map();
  function visit(index,picked){
    if(index===cost.length){const key=[...picked].sort().join(',');plans.set(key,sources.filter(s=>picked.includes(s.id)));return;}
    for(const s of sources)if(!picked.includes(s.id)&&fits(s.kind,cost[index]))visit(index+1,[...picked,s.id]);
  }
  visit(0,[]);return [...plans.values()];
}
export function buildOptions(g){
  if(g.phase!=='play')return [];
  const sources=currentSources(g);
  return candidates(g).map(option=>{
    const b=buildings[option.building],missing=b.requires.filter(req=>!g.city.some(c=>c.building===req));
    const plans=missing.length||option.building==='demolition'&&!g.city.length?[]:paymentPlans(b.cost,sources);
    return {...option,missing,plans};
  });
}
function removeActive(g,from){
  if(from==='deck')return g.deck.shift();
  if(from==='center'){const card=g.center;g.center=null;return card;}
  if(from==='discard')return g.discard.pop();
}
function replenish(g){if(!g.center)g.center=g.deck.shift()??null;}

export function buildCount(g,id,building,payment,demolishId='',demolishEdge=0){
  const option=buildOptions(g).find(o=>o.id===id&&o.building===building);
  const plan=option?.plans.find(p=>p.length===payment.length&&p.every(s=>payment.includes(s.id)));
  if(!plan)fail('当前无法用所选资源建造这座建筑。');
  const target=building==='demolition'?g.city.find(c=>c.id===demolishId):null;
  if(building==='demolition'&&(!target||(demolishEdge!==0&&demolishEdge!==1)))fail('请选择要拆除的建筑及其回收朝向。');
  const built=option.from==='goal'?option.card:removeActive(g,option.from);
  // Spend cards from the original active window before revealing any new cards.
  const used=[];
  for(const s of plan){
    if(s.id===id)continue; // A card can contribute its resource to its own construction.
    if(s.from==='city')g.city.find(c=>c.id===s.id).spent=true;
    else if(s.from==='discard')g.discard.at(-1).spent=true;
    // If both are spent, put the center down first. Rollover then keeps their scan order.
    else if(s.from==='center')used.unshift(flip(removeActive(g,s.from)));
    else used.push(flip(removeActive(g,s.from)));
  }
  g.discard.push(...used);
  if(target){
    g.city=g.city.filter(c=>c!==target);
    g.discard.push({id:target.id,back:true,edge:1-demolishEdge,sealed:true},flip(built));
  }else{
    if(option.from==='goal')g.reserve=false;
    g.city.push({id,back:built.back,building,spent:false,round:g.round});
  }
  replenish(g);
}
export function passCount(g){
  if(g.phase!=='play'||!g.center)fail('没有可以翻到弃牌堆的中间牌。');
  g.discard.push(flip(removeActive(g,'center')));replenish(g);
}
export function rotateActive(g,id){
  const card=activeCards(g).find(([,c])=>c.id===id)?.[1];
  if(g.phase!=='play'||!g.rotateOne||!card||card.spent||card.sealed)fail('当前不能旋转这张牌。');
  card.edge=1-card.edge;g.rotateOne=false;
}
export function nextCountRound(g,choice,random=Math.random){
  if(g.phase!=='play'||g.center||g.deck.length||!g.discard.length||!['keep','rotate','shuffle','single'].includes(choice))fail('必须先走完整個牌堆才能开始下一轮。');
  // Discard is stored bottom-first, deck top-first. Turning the stack over
  // changes which end is the top, so the array order itself stays the same.
  let deck=g.discard.map(flip);
  if(choice==='rotate')deck=deck.map(rotate);
  if(choice==='shuffle')deck=shuffled(deck,random);
  g.deck=deck;g.discard=[];g.city.forEach(c=>c.spent=false);
  g.round++;g.rotateOne=choice==='single';replenish(g);
}
export function countScore(g){
  const printed=g.city.reduce((sum,c)=>sum+buildings[c.building].vp,0);
  const basics=g.city.filter(c=>!buildings[c.building].high);
  const basic=basics.length,duplicates=basic-new Set(basics.map(c=>buildings[c.building].name)).size;
  const extraHigh=Math.max(0,g.city.length-basic-1)*3;
  const rounds=g.round,total=printed+basic+duplicates+extraHigh-rounds;
  return {goal:g.goal,achieved:g.city.some(c=>c.building===g.goal),printed,basic,duplicates,extraHigh,rounds,total};
}
export function finishCountGame(g){
  if(g.phase!=='play')fail('当前没有可结算的一局。');
  g.completed.push(countScore(g));g.phase='scored';g.rotateOne=false;
}
export function countRank(score){return score>=25?'下一任国王':score>=21?'国王感到不安':score>=17?'国王刮目相看':score>=13?'国王不置可否':'国王并不满意';}

export function validateCountGame(g){
  const bad=()=>fail('九卡伯爵的牌局记录无效。');
  const round=n=>Number.isSafeInteger(n)&&n>=1;
  const validCard=c=>c&&typeof c.id==='string'&&Object.hasOwn(cards,c.id)&&typeof c.back==='boolean';
  const landscape=c=>validCard(c)&&(c.edge===0||c.edge===1);
  const deckCard=c=>landscape(c)&&c.spent===undefined&&c.sealed===undefined;
  if(!g||!validGoal(g.goal)||typeof g.reserve!=='boolean'||!round(g.round)||!['orient','play','scored'].includes(g.phase)||!Array.isArray(g.deck)||!g.deck.every(deckCard)||
    !(g.center===null||deckCard(g.center))||!Array.isArray(g.discard)||!g.discard.every(c=>landscape(c)&&(c.spent===undefined||c.spent===true)&&(c.sealed===undefined||c.sealed===true&&!c.spent))||
    !Array.isArray(g.city)||!g.city.every(c=>validCard(c)&&cardFace(c).structures.includes(c.building)&&c.building!=='demolition'&&typeof c.spent==='boolean'&&(!c.spent||buildings[c.building].produces)&&round(c.round)&&c.round<=g.round)||
    typeof g.rotateOne!=='boolean'||!Array.isArray(g.completed)||g.completed.length>(g.phase==='scored'?2:1)||
    !g.completed.every(s=>s&&validGoal(s.goal)&&typeof s.achieved==='boolean'&&round(s.rounds)&&['printed','basic','duplicates','extraHigh'].every(k=>Number.isInteger(s[k])&&s[k]>=0&&s[k]<=40)&&s.total===s.printed+s.basic+s.duplicates+s.extraHigh-s.rounds))bad();
  const all=[...(g.reserve?[goals[g.goal]]:[]),...g.deck.map(c=>c.id),...(g.center?[g.center.id]:[]),...g.discard.map(c=>c.id),...g.city.map(c=>c.id)];
  if(all.length!==9||new Set(all).size!==9||
    g.phase==='orient'&&(g.round!==1||!g.reserve||g.deck.length!==8||g.deck.some(c=>c.back)||g.deck.filter(c=>c.edge===1).length!==4||g.rotateOne)||
    g.phase!=='orient'&&g.deck.length>0&&!g.center||
    g.phase==='scored'&&(g.rotateOne||!g.completed.length||Object.entries(countScore(g)).some(([k,v])=>g.completed.at(-1)[k]!==v)))bad();
}
