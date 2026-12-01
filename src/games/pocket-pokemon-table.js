import {applySetup, assetFor, baseObject, captureSetup, createSession, replaceDeckEntries} from '../model.js';
import {pocketPokemonAssets} from './pocket-pokemon-assets.js';

const pools = [
  {role:'town', group:'town', name:'城镇板块', x:400, y:0, width:140, height:140, exclude:'pp-home'},
  {role:'safari', group:'safari', name:'野生公园板块', x:580, y:0, width:140, height:140, exclude:'pp-entrance'},
  {role:'events', group:'event', name:'事件牌库', x:760, y:0, width:140, height:196},
  {role:'pokemon', group:'pokemon', name:'伙伴牌库', x:940, y:0, width:140, height:196},
  {role:'items', group:'item', name:'道具储备', x:400, y:275, width:75, height:42, exclude:'pp-item-egg', faceUp:true},
  {role:'event-discard', group:'event', name:'事件弃牌', x:760, y:458, width:140, height:196, faceUp:true, discard:true},
  {role:'pokemon-discard', group:'pokemon', name:'伙伴弃牌', x:940, y:458, width:140, height:196, faceUp:true, discard:true},
];

const counters = [
  {kind:'pp-hp-count', name:'生命', color:'#97392e', value:6, x:-74, y:271},
  {kind:'pp-attack-count', name:'攻击', color:'#346b72', value:1, x:75, y:404},
  {kind:'pp-time-count', name:'剩余小时', color:'#6c572a', value:3, x:225, y:414},
];

export const pocketTableTokens = [
  ...counters.map(({x,y,...counter})=>({...counter, width:26, height:26, description:'自由移动，使用滚轮或桌面上方的按钮调整数值。'})),
  {kind:'pp-trail', name:'通路标记', color:'#e7ca73', width:36, height:22},
];

export const pocketTableRules = '自由桌面。拖取、翻转并摆放卡牌，手动记录数值和结算事件。';

function pile(spec, cards, x=spec.x, y=spec.y){
  const {name, width, height, faceUp=false, role}=spec;
  return {...baseObject('deck',x,y,4), name, cards, width, height, faceUp, setupFace:'fixed',
    setupOrder:['town','safari','events','pokemon'].includes(role)?'shuffle':'fixed', drawTarget:{mode:'below',gap:36}};
}

function card(s,assetId,x,y){
  return assetFor(s,assetId)&&{...baseObject('card',x,y,8),assetId,faceUp:true,setupFace:'fixed'};
}

function counter(kind,x,y,value){
  return {...baseObject('token',x,y,32),...pocketTableTokens.find(t=>t.kind===kind),value,faceUp:true,setupFace:'fixed'};
}

function freeOpening(s){
  const decks=pools.map(spec=>pile(spec,spec.discard?[]:s.assets.filter(a=>a.group===spec.group&&a.id!==spec.exclude).map(a=>a.id)));
  const cards=[
    card(s,'pp-home',0,0),card(s,'pp-entrance',580,340),
    card(s,'pp-hp',0,275),card(s,'pp-attack',0,445),card(s,'pp-bag',225,275),
    card(s,'pp-item-egg',400,371),
  ].filter(Boolean);
  const pawn=assetFor(s,'pp-player')&&{...baseObject('token',-46,-46,30),kind:'custom',name:'训练家',assetId:'pp-player',width:39,height:39,faceUp:true,setupFace:'fixed'};
  const markers=counters.map(({kind,x,y,value})=>counter(kind,x,y,value));
  const objects=[...decks,...cards,...markers,...(pawn?[pawn]:[])];
  return captureSetup({...s,objects},{name:'自由桌面'});
}

export function createPocketPokemonSandbox(random=Math.random){
  const s={...createSession('口袋宝可梦'),gameId:'pocket-pokemon',mode:'play',assets:structuredClone(pocketPokemonAssets),meta:{
    players:'1 人',duration:'15–25 分钟',description:'自由拼地图、翻事件牌、摆放队伍与道具，按自己的节奏游玩。',rules:pocketTableRules,
  }};
  s.settings.scatter=0;
  s.settings.snap=false;
  s.initialSetup=freeOpening(s);
  return applySetup(s,s.initialSetup,random);
}

// Materialize the existing projection as regular tabletop objects. A visible
// event is already in the guided discard list, so transfer it only once.
function releaseGuidedObjects(s,objects){
  const run=objects.find(o=>o.ppRole==='player')?.ppRun;
  if(!run)return objects;
  const frontRow=objects.filter(o=>o.type==='deck'&&o.ppRole);
  // The old display could show an event from the previous hour after the same
  // card had been returned to the draw pile or burned in the new hour.
  const eventDeck=frontRow.find(o=>o.ppRole==='events');
  objects=objects.filter(o=>o.ppRole!=='event'||!(eventDeck?.cards.includes(o.assetId)||run.discards?.event?.[0]===o.assetId));
  const used=new Set(objects.flatMap(o=>o.type==='deck'?o.cards:o.assetId?[o.assetId]:[]));
  const placedTile=objects.find(o=>o.ppRole==='tile-0');
  const table=objects.map(object=>{
    const {ppRole,ppRun,...o}=object;
    if(!ppRole)return object;
    o.locked=false;
    if(o.type==='deck'){
      o.fixedPosition=false;
      o.drawTarget={mode:'below',gap:36};
      o.setupOrder='shuffle';
      if(placedTile&&['town','safari'].includes(ppRole)){
        o.width=placedTile.width;
        o.height=placedTile.height;
      }
    }
    return o;
  });
  const left=Math.min(9650,Math.max(0,...frontRow.map(o=>o.x))+180);
  const top=Math.max(-10000,Math.min(9500,Math.min(0,...frontRow.map(o=>o.y))));
  const reserve=pools.slice(4).map((spec,i)=>{
    const discards=i===1?run.discards?.event:i===2?run.discards?.pokemon:[];
    const candidates=s.assets.filter(a=>a.group===spec.group).map(a=>a.id);
    const cards=[...new Set([...(discards||[]),...candidates])].filter(id=>!used.has(id)&&assetFor(s,id));
    const deck=pile(spec,cards,left+Math.min(i,1)*160,top+(i===2?310:60));
    if(i===1){
      // The first card of the old hour was burned face down.
      replaceDeckEntries(deck,cards.map(assetId=>({assetId,faceUp:assetId!==discards?.[0]})));
    }
    return deck;
  });
  return [...table,...reserve,counter('pp-time-count',left,top+180,run.time)];
}

export function releasePocketTable(s,previousRules){
  s.objects=releaseGuidedObjects(s,s.objects);
  if(s.initialSetup?.objects.some(o=>o.ppRun))s.initialSetup=freeOpening(s);
  const setups=[s.setup,...(s.setupProfiles||[]).map(p=>p.setup)].filter(Boolean);
  for(const setup of new Set(setups)){
    if(!setup.objects.some(o=>o.ppRun))continue;
    setup.objects=releaseGuidedObjects(s,setup.objects).map(({id,...o})=>o);
  }
  if(!s.meta?.rules||s.meta.rules===previousRules)s.meta={...s.meta,rules:pocketTableRules};
  s.settings.snap=false;
}

export function adjustPocketTableToken(_s,o,delta){
  o.value=Math.max(-999,Math.min(999,o.value+delta));
}

export function pocketTableToolbar(s){
  const controls=counters.map(({kind,name})=>{
    const {value,locked}=s.objects.find(o=>o.type==='token'&&o.kind===kind)||{};
    if(!Number.isFinite(value))return '';
    const step=(sign,glyph,label)=>`<button type="button" data-game-action="pp:adjust" data-game-value="${kind}/${sign}" aria-label="${label}${name}" ${locked||value===sign*999?'disabled':''}>${glyph}</button>`;
    return `<div class="pp-sandbox-counter">${step(-1,'−','减少')}<span>${name} <b>${value}</b></span>${step(1,'+','增加')}</div>`;
  }).join('');
  return `<section class="pp-toolbar pp-sandbox" aria-label="自由桌面工具栏">
    <div class="pp-sandbox-counters">${controls}</div>
    <div class="pp-links">
      <div class="pp-card-tools" role="group" aria-label="所选牌操作"><button type="button" data-action="flip">翻面</button><button type="button" data-action="rotate">旋转</button></div>
      <button type="button" data-game-action="journal">操作指南</button><button type="button" data-game-action="catalog">组件图鉴</button>
    </div>
  </section>`;
}

export function adjustPocketTableCounter(s,value){
  const [kind,step]=String(value).split('/');
  const marker=counters.some(c=>c.kind===kind)&&s.objects.find(o=>o.type==='token'&&o.kind===kind);
  if(!marker||marker.locked||!Number.isFinite(marker.value)||!['-1','1'].includes(step)||value!==`${kind}/${step}`)throw new Error('这个计数器无法调整');
  adjustPocketTableToken(s,marker,Number(step));
}
