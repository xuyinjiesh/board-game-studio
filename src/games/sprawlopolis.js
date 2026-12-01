import {baseObject,captureSetup,createSession,dimensions,pointOnObject,shuffled,uid} from '../model.js';
import {cardEdgePlacement} from '../interactions.js';

const ids=Array.from({length:18},(_,i)=>i+1);
const W=200,H=W*575/800;
const ORIGIN={x:480,y:500};
const GOAL_Y=92,HAND_Y=950;
const GOAL_X=[215,480,745], PILE_X=185, HAND_X=[405,625,845];
const assetId=id=>`sp-${id}`;
const isCard=o=>o?.type==='card'&&/^sp-(?:[1-9]|1[0-8])$/.test(o.assetId);
const path=(id,side)=>`/assets/sprawlopolis/${String(id).padStart(2,'0')}-${side}.webp`;
const assets=ids.map(id=>({id:assetId(id),type:'card',name:`无限都市 · ${id}`,front:path(id,'front'),back:path(id,'back'),width:W,height:H}));
const meta={players:'1 人',duration:'约 15–20 分钟',description:'在方寸卡牌之间规划一座城。拼接、覆盖并连起道路，达成每局三张随机市政目标。',rules:'基础版 · 单人自由桌面。按牌面自行抽牌、摆放和计分。'};

const card=(id,x,y,z,faceUp=true,rotation=0)=>({...baseObject('card',x,y,z),assetId:assetId(id),faceUp,rotation});
const scoreMarkerName='当前得分 · 手动记录';
const SCORE_POS={x:965,y:GOAL_Y};
const scoreMarker=()=>({...baseObject('token',SCORE_POS.x,SCORE_POS.y),kind:'disc',name:scoreMarkerName,value:0,color:'#4f6843'});
function table(goals,hand,deck,placed){
  return [
    {...baseObject('deck',PILE_X,HAND_Y),name:'抽牌堆',width:W,height:H,cards:deck.map(assetId).reverse(),faceUp:true},
    ...goals.map((id,i)=>card(id,GOAL_X[i],GOAL_Y,2+i,false)),
    ...hand.map((id,i)=>card(id,HAND_X[i],HAND_Y,5+i)),
    ...placed.map(({id,x,y,turned},i)=>card(id,ORIGIN.x+x*W/2,ORIGIN.y+y*H/2,8+i,true,turned?180:0)),
    scoreMarker()
  ];
}
export function createSprawlopolisSession(random=Math.random){
  const order=shuffled(ids,random);
  const s={...createSession('无限都市'),gameId:'sprawlopolis',mode:'play',assets:structuredClone(assets),meta:{...meta},
    objects:table(order.slice(0,3),order.slice(3,6),order.slice(7),[{id:order[6],x:0,y:0,turned:false}])};
  s.initialSetup=captureSetup(s,{name:'单人 · 随机开局',randomizeCards:true});
  return s;
}

// Align to the printed 2×2 block grid of a nearby card, not a global board.
// It is a magnet only: no position is illegal and the identities and faces never change.
export function sprawlopolisPlacement(s,moving,{zoom=1}={}){
  if(s.mode!=='play'||!s.settings.snap||!isCard(moving)||moving.locked||moving.handId)return null;
  const targets=s.objects.filter(o=>isCard(o)&&o.id!==moving.id&&!o.handId);
  const size=dimensions(s,moving),threshold=34/zoom;
  let best=null;
  for(const target of targets){
    const {w,h}=dimensions(s,target);
    if(Math.abs(w-size.w)>1||Math.abs(h-size.h)>1)continue;
    const delta=moving.rotation-target.rotation,turn=Math.round(delta/180);
    if(Math.abs(delta-turn*180)>10)continue;
    const {px,py}=pointOnObject(s,target,moving.x,moving.y);
    const col=Math.round(px/(w/2)),row=Math.round(py/(h/2)),x=col*w/2,y=row*h/2;
    const gap=Math.hypot(x-px,y-py),distance=Math.hypot(px,py);
    if(Math.abs(col)>2||Math.abs(row)>2||gap>Math.min(threshold,Math.min(w,h)*.24))continue;
    if(best&&(gap>best.gap||gap===best.gap&&distance>=best.distance))continue;
    const angles=target.rotation*Math.PI/180,c=Math.cos(angles),n=Math.sin(angles);
    best={x:target.x+x*c-y*n,y:target.y+x*n+y*c,rotation:target.rotation+turn*180,kind:'edge',guides:[],gap,distance};
  }
  return best||cardEdgePlacement({...s,objects:targets},moving,{threshold:Math.min(threshold,30)});
}

// Bring saves from the two previous layouts over without losing any physical cards.
function unpackOldBoard(objects){
  const old=objects.find(o=>o?.type==='board'&&o.assetId==='sp-city-board'&&o.spRound);
  if(!old)return objects;
  const r=old.spRound,fail=()=>{throw new Error('无限都市的旧牌局记录无效');};
  if(!Array.isArray(r.goals)||r.goals.length!==3||!Array.isArray(r.hands)||!r.hands.length||!r.hands.every(Array.isArray)||
    !Number.isInteger(r.active)||!r.hands[r.active]||!Array.isArray(r.deck)||!Array.isArray(r.placed)||r.placed.length<1||r.placed.length>15||
    r.placed.some(p=>!p||!Number.isInteger(p.x)||!Number.isInteger(p.y)||Math.abs(p.x)>28||Math.abs(p.y)>28||typeof p.turned!=='boolean'))fail();
  const waiting=[...r.hands.slice(r.active),...r.hands.slice(0,r.active)].flat(),remaining=[...waiting,...r.deck];
  const all=[...r.goals,...remaining,...r.placed.map(p=>p.id)];
  if(all.length!==18||new Set(all).size!==18||all.some(id=>!ids.includes(id)))fail();
  return [...objects.filter(o=>o!==old),...table(r.goals,remaining.slice(0,3),remaining.slice(3),r.placed)];
}
function cleanObjects(objects,setup=false){
  if(!Array.isArray(objects))return objects;
  const obsolete=o=>isCard(o)&&['goal','hand','city'].includes(o.spRole)||o?.type==='deck'&&o.spRole==='supply';
  const converted=unpackOldBoard(objects);
  const hadGuidedPieces=converted.some(obsolete);
  if(!hadGuidedPieces&&converted===objects)return objects;
  const next=converted.map(o=>{
    if(!obsolete(o))return o;
    const {spRole,fixedPosition,maxCards,snapCards,...rest}=o;
    return {...rest,locked:false};
  });
  if(hadGuidedPieces&&!next.some(o=>o.type==='token'&&o.kind==='disc'&&o.name===scoreMarkerName))next.push(scoreMarker());
  return setup?next.map(({id,...o})=>o):next;
}
function prepareSession(s){
  const oldBoard=s.assets?.some(a=>a?.id==='sp-city-board');
  const live=cleanObjects(s.objects);
  let changed=live!==s.objects;
  s.objects=live;
  const convert=setup=>{
    if(!setup)return setup;
    const objects=cleanObjects(setup.objects,true);
    if(objects===setup.objects)return setup;
    changed=true;
    return {...setup,objects,...(oldBoard?{name:'单人 · 随机开局',randomizeCards:true}:{})};
  };
  if(s.setup)s.setup=convert(s.setup);
  if(s.initialSetup)s.initialSetup=convert(s.initialSetup);
  if(oldBoard){
    if(s.awaitingOpening){
      const opening=s.setup||s.initialSetup;
      if(opening)s.objects=opening.objects.map(o=>({...structuredClone(o),id:uid()}));
      delete s.awaitingOpening;
    }
    delete s.setupProfiles;delete s.activeSetupProfileId;
    if([s.objects,s.setup?.objects,s.initialSetup?.objects].every(group=>!group?.some(o=>o.assetId==='sp-city-board'))){
      s.assets=s.assets.filter(a=>a.id!=='sp-city-board');
    }
  }else if(Array.isArray(s.setupProfiles))s.setupProfiles=s.setupProfiles.map(p=>({...p,setup:convert(p.setup)}));
  // Update untouched defaults only; do not rearrange cities already in progress.
  const profiles=Array.isArray(s.setupProfiles)?s.setupProfiles:[];
  for(const objects of [s.objects,s.setup?.objects,s.initialSetup?.objects,...profiles.map(p=>p?.setup?.objects)]){
    if(!Array.isArray(objects))continue;
    const pile=objects.find(o=>o?.type==='deck'&&o.x===150&&o.y===575&&o.cards?.length===11);
    const start=objects.find(o=>isCard(o)&&o.faceUp&&o.x===480&&o.y===335&&o.rotation===0);
    const goals=GOAL_X.map((_,i)=>objects.find(o=>isCard(o)&&o.faceUp===false&&o.x===260+i*220&&o.y===92&&o.rotation===0));
    const hand=HAND_X.map((_,i)=>objects.find(o=>isCard(o)&&o.faceUp&&o.x===370+i*220&&o.y===575&&o.rotation===0));
    const untouched=pile&&start&&goals.every(Boolean)&&hand.every(Boolean)&&objects.filter(isCard).length===7;
    if(untouched){
      Object.assign(pile,{x:PILE_X,y:HAND_Y});Object.assign(start,ORIGIN);
      goals.forEach((o,i)=>o.x=GOAL_X[i]);hand.forEach((o,i)=>Object.assign(o,{x:HAND_X[i],y:HAND_Y}));
    }
    for(const o of objects)if(o?.type==='token'&&o.kind==='disc'&&o.name===scoreMarkerName&&
      (o.x===112&&o.y===92||untouched&&o.x===968&&o.y===335))Object.assign(o,SCORE_POS);
  }
  if(changed||oldBoard)s.meta={...s.meta,players:meta.players,rules:meta.rules};
}

const journal=()=>`<span class="section-eyebrow">BUTTON SHY · SPRAWLOPOLIS</span><h2>无限都市 · 单人自由桌面</h2><ol class="rule-steps"><li><strong>开局</strong><p>上方三张目标牌的编号之和是目标分。中间是起始城区，下方有三张手牌和公开的抽牌堆。</p></li><li><strong>铺设城区</strong><p>按原规则横向摆放手牌，可旋转 180°，与已有城区接边或覆盖地块，不能只接角。每放一张，自行从牌堆取一张。桌面只辅助卡牌对齐，不限制位置。</p></li><li><strong>查看与计分</strong><p>卡牌可随意移动，双击或按 F 翻面，右键放大查看。四种地块各取最大正交连通组，每格一分；每条独立道路扣一分，再按三张目标牌计分。把鼠标移到圆形得分标记上滚动滚轮，可手动增减记分。</p></li></ol><a class="primary-button" href="https://buttonshygames.com/products/sprawlopolis" target="_blank" rel="noopener">出版方页面 ↗</a>`;

export const sprawlopolis={
  id:'sprawlopolis',title:'无限都市',subtitle:'SPRAWLOPOLIS',players:meta.players,duration:meta.duration,create:createSprawlopolisSession,
  prepareSession,cardPlacement:sprawlopolisPlacement,snapLabel:'卡牌边缘与街区对齐',
  viewInsets({width,height}){
    const margin=Math.min(16,height*.03);
    return {top:margin,bottom:margin,horizontalPadding:Math.min(180,width*.28)};
  },
  // cardPlacement handles nearby cards. Otherwise leave pieces exactly where they were dropped.
  onDrop(){},journal
};
