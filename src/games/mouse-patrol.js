import {baseObject,canMoveObject,captureSetup,createSession,shuffled} from '../model.js';
import {patrolEdges,regions,validatePatrolRound} from './mouse-patrol-rules.js';

const id='mouse-patrol',title='女王的老鼠巡逻队',subtitle='THE QUEEN’S MOUSE PATROL';
const root='/assets/mouse-patrol/',W=144,H=200;
const assetId=key=>`mp-${key}`;
const assets=regions.map(({id,name})=>({id:assetId(id),name,type:'card',front:`${root}${id}.webp`,back:`${root}back.webp`,width:W,height:H}));
const regionAssets=new Set(assets.map(a=>a.id));
const meta={players:'1 人',duration:'约 15 分钟',description:'在 3×3 的森林王国里铺开九处地区，用三色骰子和方块组成十二支巡逻队。',rules:'自由沙盘。开局从 12 张地区牌随机抽取 9 张。桌面提供牌位与巡逻路线吸附，补牌、派队、改点代价和胜负均由玩家处理。'};
const legacyRules='单人规则模式。你选择地区、巡逻队成员和改点代价；游戏负责补牌、校验巡逻条件和判定胜利。';
const setupName='随机九张地区牌';
const colors=['light','medium','dark'];
const colorNames=['浅色','中色','深色'];
const faces=[1,2,3,4,5,6];
const tokens=colors.map((color,i)=>({kind:`mp-${color}`,name:`${colorNames[i]}步兵方块`,color:['#eadbb6','#ad9058','#4e6b51'][i],width:32,height:32}));
const dice=colors.map((color,i)=>({id:`mp-${color}`,name:`${colorNames[i]}骑士骰`,color:['ivory','lemon','lime'][i],faces}));
const patrolTokenKinds=new Set(tokens.map(t=>t.kind));
const patrolDieNames=new Set(dice.map(d=>d.name));
const cellPoint=i=>({x:120+216*(i%3),y:150+264*Math.floor(i/3)});
const cellPoints=Array.from({length:9},(_,i)=>cellPoint(i));
const deckPoint={x:762,y:150};
const handPoints=Array.from({length:3},(_,i)=>({x:950+162*i,y:150}));
const sacrificePoint=i=>({x:710+(i%14)*43,y:649+53*Math.floor(i/14)});
const routes=patrolEdges.map(({id,a,b})=>{
  const first=cellPoints[a],second=cellPoints[b];
  return {id,x:(first.x+second.x)/2,y:(first.y+second.y)/2,vertical:first.y===second.y};
});
const routePoints=routes.flatMap(({x,y,vertical})=>[-38,0,38].map(offset=>({
  x:x+(vertical?0:offset),y:y+(vertical?offset:0)
})));
const setupIsBuiltIn=s=>!s.setup&&!s.setupProfiles;
const pieceHome=(type,row,index)=>({x:(type==='die'?820:1068)+index*57,y:376+row*62});

function tableObjects({hand,deck,pieces,cells=[],patrols={},discarded=[]},prior=[]){
  const ids=new Map(prior.map(o=>[o?.mpRole,o?.id]));
  const objects=[];
  const add=(type,key,{x,y},z,props)=>{
    const o={...baseObject(type,x,y,z),...props,mpRole:key};
    if(ids.get(key))o.id=ids.get(key);
    objects.push(o);
  };
  const addCard=(key,point)=>add('card',key,point,4,{assetId:assetId(key),faceUp:true});
  add('deck','deck',deckPoint,2,{name:'地区牌堆',cards:deck.map(assetId).reverse(),faceUp:false,width:W,height:H});
  hand.forEach((key,i)=>addCard(key,handPoints[i]));
  cells.forEach((key,i)=>{if(key)addCard(key,cellPoints[i]);});

  const moved=new Map(discarded.map((key,i)=>[key,sacrificePoint(i)]));
  for(const {id,x,y,vertical} of routes){
    const members=patrols[id]||[];
    const spacing=Math.min(38,120/Math.max(1,members.length-1));
    members.forEach((key,i)=>{
      const offset=(i-(members.length-1)/2)*spacing;
      moved.set(key,{x:x+(vertical?0:offset),y:y+(vertical?offset:0)});
    });
  }
  for(const {id:key,type,color,value} of pieces){
    const row=colors.indexOf(color),index=Number(key.at(-1))-1;
    const point=moved.get(key)||pieceHome(type,row,index);
    if(type==='die'){
      const {name,color}=dice[row];
      add('die',key,point,10,{name,color,value,faces:[...faces],width:34,height:34});
    }else add('token',key,point,10,tokens[row]);
  }
  return objects;
}

function dealOpening(s,random){
  const selected=shuffled(regions.map(region=>region.id),random).slice(0,9);
  const pieces=colors.flatMap(color=>[1,2,3].flatMap(n=>[
    {id:`die-${color}-${n}`,type:'die',color,value:faces[Math.floor(random()*faces.length)]},
    {id:`cube-${color}-${n}`,type:'cube',color}
  ]));
  s.objects=tableObjects({hand:selected.slice(0,3),deck:selected.slice(3),pieces});
  s.initialSetup=captureSetup(s,{name:setupName});
}

export function createMousePatrolSession(random=Math.random){
  const s={...createSession(title),gameId:id,mode:'play',assets:structuredClone(assets),meta:{...meta}};
  s.settings.scatter=0;
  dealOpening(s,random);
  return s;
}

function prepareSession(s){
  if(s.meta?.rules===legacyRules)s.meta.rules=meta.rules;
  const round=s.mousePatrolRound;
  if(round!==undefined&&setupIsBuiltIn(s)){
    if(s.mode==='play'){
      const error=validatePatrolRound(round);
      if(error)throw new Error(error);
      if(!assets.every(a=>s.assets?.some(saved=>saved?.type==='card'&&saved.id===a.id)))throw new Error('巡逻队存档缺少所需地区牌素材。');
      s.objects=tableObjects(round,s.objects);
      delete s.awaitingOpening;
    }
    const opening=s.initialSetup?.objects;
    const openingDeck=opening?.find(o=>o?.type==='deck'&&o.mpRole==='deck');
    if(openingDeck){
      Object.assign(openingDeck,deckPoint,{locked:false});
      const hand=opening.filter(o=>o?.type==='card'&&regionAssets.has(o.assetId));
      hand.slice(0,3).forEach((o,i)=>Object.assign(o,handPoints[i],{locked:false}));
      for(const o of opening){
        const role=/^(die|cube)-(light|medium|dark)-([1-3])$/.exec(o?.mpRole);
        if(role)Object.assign(o,pieceHome(role[1],colors.indexOf(role[2]),Number(role[3])-1),{locked:false});
      }
      s.initialSetup.name=setupName;
    }
  }
  delete s.mousePatrolRound;
  delete s.mousePatrolSelection;
}

function afterOpening(s,_setup,random){
  if(setupIsBuiltIn(s))dealOpening(s,random);
}

const isRegionCard=o=>o.type==='card'&&regionAssets.has(o.assetId);
const isPatrolPiece=o=>o.type==='die'&&patrolDieNames.has(o.name)||o.type==='token'&&patrolTokenKinds.has(o.kind);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function patrolPlacement(s,moving,{zoom=1}={}){
  if(!s.settings.snap||!canMoveObject(moving,s.mode)||moving.handId)return null;
  const piece=isPatrolPiece(moving);
  const candidates=piece?routePoints:isRegionCard(moving)?[...cellPoints,...handPoints]:moving.type==='deck'&&moving.mpRole==='deck'?[deckPoint]:[];
  const nearby=s.objects.filter(o=>o.id!==moving.id&&!o.handId&&(piece?isPatrolPiece(o):isRegionCard(o)||o.type==='deck'));
  let best=null,range=Math.min(30,23/zoom);
  for(const point of candidates){
    const gap=distance(point,moving);
    if(gap>range||nearby.some(o=>distance(o,point)<(piece?24:45)))continue;
    best=point;
    range=gap;
  }
  if(!best)return null;
  return {...best,rotation:moving.rotation,kind:'slot',label:piece?'松手对齐巡逻位':'松手对齐牌位'};
}

function journal(){
  return `<span class="section-eyebrow">${subtitle}</span><h2>${title}</h2><p class="modal-lead">《12 Patrols》的森林动物换皮。你要在九处地区之间派出十二支巡逻队。</p><ol class="rule-steps">
    <li><strong>布置王国</strong><p>开局从 12 张地区牌随机抽取 9 张，明置 3 张，并投掷 9 颗骑士骰。浅、中、深三色各有 3 颗骰子和 3 枚步兵方块。</p></li>
    <li><strong>放置地区</strong><p>把明置牌拖到地图上。首张可放在 3×3 的任意空格，之后须正交相邻，且保持牌面原方向。需要补牌时，从地区牌堆拖出顶牌并翻面。</p></li>
    <li><strong>派出巡逻队</strong><p>把骰子和方块拖到两个相邻地区之间。一旦凑齐整行或整列，须派完这条线中的两队，再补牌和继续铺牌。每队至少一枚棋子，派出后按规则保留原位。</p></li>
    <li><strong>读牌边条件</strong><p>数值要求骰点之和，老鼠图标要求棋子总数，圆点图标要求不同颜色的种数。从牌边沿对应方向数到地图边界，合计途中的巡逻队。朝外的条件忽略。</p></li>
    <li><strong>改点和胜负</strong><p>把一枚未用棋子移到牺牲区，再选中另一颗未用骰子，按 1–6 或用滚轮改点。铺好 9 张地区牌并部署 12 支合规的巡逻队即获胜。</p></li></ol>
    <a class="primary-button" href="https://www.rulespal.com/12-patrols/rulebook" target="_blank" rel="noopener noreferrer">英文规则 ↗</a>`;
}

const zone=(className,box,label='',subtitle='')=>({className:`mp-zone ${className}`,box,label,subtitle});
const outline=({x,y})=>zone('mp-card-guide',[x-W/2,y-H/2,W,H]);
const zones=[
  zone('mp-map',[24,12,624,790],'森林王国','3 × 3 地区 · 12 条巡逻路线'),
  zone('mp-panel',[666,12,191,260],'地区牌堆'),
  zone('mp-panel',[869,12,486,260],'明置手牌','补牌后翻面'),
  zone('mp-panel',[666,288,689,267],'巡逻储备'),
  zone('mp-sacrifice',[666,571,689,231],'牺牲区','移入用作改点代价的棋子'),
  zone('mp-supply-head',[797,336,160,22],'骑士骰'),
  zone('mp-supply-head',[1045,336,160,22],'步兵方块'),
  ...colorNames.map((name,i)=>zone('mp-supply-row',[688,359+i*62,498,34],name)),
  ...[...cellPoints,deckPoint,...handPoints].map(outline),
  ...routes.map(({x,y,vertical})=>vertical
    ?zone('mp-route mp-route-vertical',[x-18,y-56,36,112])
    :zone('mp-route mp-route-horizontal',[x-56,y-18,112,36]))
];

export const mousePatrol={id,title,subtitle,players:meta.players,duration:meta.duration,create:createMousePatrolSession,prepareSession,afterOpening,
  coverAssetIds:['mp-knotted-post','mp-lantern-hollow','mp-river-crossing'],journal,tokens,dice,
  helpActions:()=>'<button class="full-width quiet" data-game-action="journal">查看游戏规则</button>',
  tokenIcon:()=>'<span class="mp-cube" aria-hidden="true"></span>',
  cardPlacement:patrolPlacement,onDrop(){},snapLabel:'地区牌和巡逻位吸附',
  tableBounds:{x:690,y:407,width:1370,height:830},zones
};
