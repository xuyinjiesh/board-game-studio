import {baseObject,captureSetup,createFixedPile,createSession,shuffled} from '../model.js';
import {arleBoards,arleTiles} from './fields-of-arle-assets.js';
import {arlePlayers,boardPoint,goods,tools,syncArleTrack,syncRound,roundFor} from './fields-of-arle-flow.js';

export const gameId='fields-of-arle';
export const title='阿勒农场';
export const coverId='arle-cover';
const image=file=>`/assets/fields-of-arle/${file}.webp`;
const boardWidth={action:750,home:650,travel:640,supply:1320};
const boardNames={action:'公共行动与建筑版图',home:'家园版图',travel:'旅行地与谷仓',supply:'公共供给版图'};
const fixedWidths={land:130,vehicle:146,clothing:60,material:38,animal:40,fuel:28,travel:64,'building':132};
const widthFor={
  'tile-dike':132,'tile-large-moor':130,'vehicle-cart':215,'vehicle-carriage':215,
  'travel-norden':121,'travel-esens':121,'travel-aurich':121,'travel-emden':181,'travel-leer':181,'travel-bremen':242
};
const groupNames={starter:'浅绿 · 入门建筑',advanced:'深绿 · 进阶建筑',minor:'黄色 · 小型作坊',major:'橙色 · 大型作坊',inn:'蓝色 · 旅馆',large:'红色 · 大型建筑',land:'地貌与畜栏',vehicle:'车辆与设备',clothing:'织物与衣物',material:'建材',animal:'牲畜',fuel:'泥炭',travel:'旅行地'};
const arleAssetId=tile=>`arle-${tile}`;
const scaled=(width,w,h)=>({width,height:Math.max(20,width*h/w)});
const boards=Object.entries(arleBoards).map(([key,a])=>({id:arleAssetId(a.file),type:'board',name:boardNames[key],group:key,front:image(a.file),...scaled(boardWidth[key],a.width,a.height)}));
const tiles=arleTiles.map(a=>({id:arleAssetId(a.id),type:'card',name:a.name,group:a.group,groupLabel:groupNames[a.group],front:image(a.id),...(a.back?{back:image(a.back)}:{}),...scaled(widthFor[a.id]??fixedWidths[a.group]??fixedWidths.building,a.width,a.height)}));
const tileById=new Map(tiles.map(a=>[a.id,a]));
const tileIn=group=>arleTiles.filter(a=>a.group===group&&a.count>0).map(a=>a.id);
const cover={id:coverId,type:'card',name:'阿勒农场 · 封面',group:'cover',groupLabel:'封面',width:280,height:182,front:image('cover')};
const assets=[cover,...boards,...tiles];
export const meta={description:'在东弗里西亚经营一座农庄。轮流派工、筑堤开垦、养殖牲畜，再驾车去周边城镇交易。',players:'1–2 人',duration:'60–120 分钟',rules:'基础版，单人或同桌双人。自动布置，辅助工人占位、跨季行动、季末清单和九个半年的推进；行动效果、盘点收支及分项计分由玩家按原版图手动结算。'};

const marketSpots={
  green:[[132,229],[410,229],[132,445],[410,445]], minor:[[132,828],[410,828]],
  major:[[132,1254],[410,1254],[132,1606],[410,1606],[132,1944],[410,1944]],
  inn:[[132,2364],[132,2586],[132,2800]], large:[[410,2364],[410,2586],[410,2800]]
};
const marketOrder={major:['building-mill','building-weaving-mill','building-textile-house','building-saddlery','building-waterfront-house','building-joinery'],large:['building-berum-castle','building-lutetsburg-castle','building-village-church']};
const travelPositions={norden:[681,208],hage:[942,250],berum:[1145,226],dornum:[1347,154],esens:[1481,407],emden:[688,554],aurich:[1127,520],leer:[762,805],bremen:[1340,838]};
const supplyPositions={
  'tile-flax-field':[285,190],'vehicle-peat-boat':[856,147],'vehicle-handcart':[856,456],'vehicle-cart':[1825,205],'vehicle-carriage':[2769,205],
  'tile-stall':[290,822],'tile-stable':[930,822],'tile-forest':[1571,822],
  'resource-leather':[2300,774],'resource-woolen':[2300,1071],'resource-linen':[3040,937]
};
function putOn(s,b,u,v){return boardPoint(s,b,u,v);}
function placeBoard(s,key,x,y,seat){
  const a=boards.find(a=>a.group===key);
  const b={...baseObject('board',x,y,0),assetId:a.id,arleRole:`${key}-board`,...(seat!==undefined?{arleSeat:seat}:{}),width:a.width,height:a.height,locked:true};
  s.objects.push(b);return b;
}
function putTile(s,tile,p,extra={}){
  const a=tileById.get(arleAssetId(tile));if(!a)return;
  const card={...baseObject('card',p.x,p.y,11),assetId:a.id,faceUp:true,snapCards:false,...extra};s.objects.push(card);return card;
}
function putToken(s,role,name,color,size,extra={}){
  const t={...baseObject('token',0,0,20),kind:`arle-${role}`,arleRole:role,name,color,width:size,height:size,...extra};s.objects.push(t);return t;
}
function addMarket(s,board,advanced,random){
  for(const [group,points] of Object.entries(marketSpots)){
    const available=group==='green'?tileIn(advanced?'advanced':'starter'):marketOrder[group]??tileIn(group);
    const variable=available.length>points.length;
    const market=variable?shuffled(available,random):available;
    for(const [i,[x,y]] of points.entries())if(market[i])putTile(s,market[i],putOn(s,board,x/1435,y/2920),{arleRole:'market',arleKey:group,arleIndex:i});
  }
}
function addFarm(s,home,barn,seat){
  const row=[.092,.241,.393,.542,.669,.794,.921],col=[.253,.488,.723];
  const field=(tile,r,c,extra)=>putTile(s,tile,putOn(s,home,col[c],row[r]),extra);
  field('tile-flax-field',3,2,{faceUp:false});field('tile-flax-field',4,2);
  field('tile-stall',4,0);field('tile-small-moor',4,1);
  for(const x of col)putTile(s,'tile-large-moor',putOn(s,home,x,.858));
  for(const [x,y] of [...col.slice(0,2).map(x=>[x,.318]),...col.map(x=>[x,.467])])putTile(s,'tile-dike',putOn(s,home,x,y));
  putTile(s,'resource-horse',putOn(s,home,col[0],row[4]+.033),{z:14});
  for(const x of [-.038,.038])for(const y of [-.027,.027])putTile(s,'resource-peat',putOn(s,home,col[1]+x,row[4]+y),{z:14});

  for(const [i,tile] of ['resource-wood','resource-clay','resource-peat'].entries())for(let n=0;n<(i===2?3:4);n++){
    putTile(s,tile,putOn(s,home,.44+n*.087,.045-((i+1)*46)/home.height));
  }
  for(const [name,[x,y]] of Object.entries(travelPositions))putTile(s,`travel-${name}`,putOn(s,barn,x/1691,y/2478));
  const p=putOn(s,home,.11,-.053);
  putToken(s,'seat',`${arlePlayers[seat].name}家园`,arlePlayers[seat].color,52,{...p,arleSeat:seat,locked:true});
}
function addSupply(s,board){
  const used=new Map();
  for(const o of s.objects)if(o.type==='card')used.set(o.assetId,(used.get(o.assetId)||0)+1);
  const other=['resource-wood','resource-clay','resource-peat','resource-sheep','resource-cattle','resource-horse'];
  for(const t of arleTiles){
    if(!Object.hasOwn(supplyPositions,t.id)&&!other.includes(t.id))continue;
    const a=tileById.get(arleAssetId(t.id)),count=t.count-(used.get(a.id)||0);
    if(count<0)throw new Error(`「${a.name}」的补给不足以布置开局`);
    const pos=supplyPositions[t.id];
    const p=pos?putOn(s,board,pos[0]/3403,pos[1]/1231):putOn(s,board,.14+other.indexOf(t.id)*.144,1.11);
    s.objects.push({...createFixedPile(p.x,p.y),arleRole:'supply',arleKey:t.id,z:8,snapCards:false,name:a.name,cards:Array(count).fill(a.id),maxCards:t.count,width:a.width,height:a.height,setupOrder:'fixed',setupFace:'fixed',drawTarget:{mode:pos?'right':'below',gap:24}});
  }
}
function openingFor(s,advanced){
  const opening=captureSetup(s,{name:`${roundFor(s).round.players===1?'单人':'双人'} · ${advanced?'深绿建筑':'浅绿建筑'}`});
  for(const [spot,group] of [...(advanced?[['green','advanced']]:[]),['minor','minor'],['inn','inn']]){
    const cards=tileIn(group).map(arleAssetId);
    const slots=opening.objects.filter(o=>o.arleRole==='market'&&o.arleKey===spot);
    if(!slots.length||cards.length<=slots.length)continue;
    // The generic deal setup shuffles each colour independently. Unused cards stay out of play.
    const setupKey=`arle-market-pool-${spot}`;
    opening.objects.push({type:'deck',x:slots[0].x-150,y:slots[0].y,z:4,rotation:0,locked:false,name:`${groupNames[group]} · 随机来源`,cards,faceUp:true,setupKey,setupFace:'fixed',setupOrder:'shuffle',arleRole:'market-pool'});
    for(const slot of slots){delete slot.assetId;delete slot.snapCards;Object.assign(slot,{type:'deal',sourceKey:setupKey,count:1,layout:'spread',spacing:0,order:slot.arleIndex+1,name:`${groupNames[group]} ${slot.arleIndex+1}`,setupFace:'fixed'});}
  }
  return opening;
}

export function createFieldsOfArleSession(random=Math.random,{players=1,advanced=false}={}){
  if(![1,2].includes(players))throw new Error('请选择单人或双人开局。');
  const s={...createSession(title),gameId,mode:'play',meta:{...meta},assets:structuredClone(assets)};
  Object.assign(s.settings,{theme:'forest',snap:false,scatter:0});
  const duel=players===2,action=placeBoard(s,'action',duel?1710:430,823),first=duel?Math.floor(random()*2):0;
  const supply=placeBoard(s,'supply',duel?3010:1510,1300);
  addMarket(s,action,advanced,random);
  for(let seat=0;seat<players;seat++){
    const firstX=duel?370:1170,x=seat===1?2680:firstX;
    addFarm(s,placeBoard(s,'home',x,530,seat),placeBoard(s,'travel',x+660,539,seat),seat);
    const p=arlePlayers[seat];
    for(let i=0;i<4;i++)putToken(s,'worker',`${p.name} · 工人 ${i+1}`,p.color,31,{arleSeat:seat,arleIndex:i,z:30});
    for(const [i,t] of goods.entries())putToken(s,'good',`${p.name} · ${t.name}`,t.color,22,{arleSeat:seat,arleKey:t.id,value:[5,0,1,3,2,4][i]});
    for(const t of tools)putToken(s,'tool',`${p.name} · ${t.name}`,p.color,19+1,{arleSeat:seat,arleKey:t.id,value:t.values[0]});
  }
  addSupply(s,supply);
  putToken(s,'first','先手',arlePlayers[first].color,23,{locked:true});
  putToken(s,'round','半年标记','#e0a13b',26,{value:1,locked:true,arleRound:{players,first,moves:[],checked:0,done:false,scores:Array.from({length:players},()=>({}))}});
  syncRound(s);s.objects.filter(o=>['good','tool'].includes(o.arleRole)).forEach(o=>syncArleTrack(s,o));
  s.initialSetup=openingFor(s,advanced);
  return s;
}
export const openingProfiles=()=>[false,true].flatMap(advanced=>[1,2].map(players=>({id:`arle-${players===1?'solo':'duet'}-${advanced?'advanced':'starter'}`,name:`${players===1?'单人':'同桌双人'} · ${advanced?'深绿建筑':'浅绿建筑'}`,description:advanced?'四个随机深绿建筑，特殊能力较多。':'使用四个入门建筑，推荐初次游玩。',coverAssetId:coverId,setup:createFieldsOfArleSession(()=>.5,{players,advanced}).initialSetup})));
export function openingProfileId(s){
  const players=roundFor(s)?.round.players??1,advanced=s.initialSetup?.objects.some(o=>o.arleRole==='market-pool'&&o.setupKey==='arle-market-pool-green');
  return `arle-${players===1?'solo':'duet'}-${advanced?'advanced':'starter'}`;
}
export function afterOpening(s,setup,random){
  const sources=new Set(setup.objects.filter(o=>o.type==='deal'&&o.arleRole==='market').map(o=>o.sourceKey));
  s.objects=s.objects.filter(o=>!(o.arleRole==='market-pool'&&sources.has(o.setupKey)));
  for(const card of s.objects.filter(o=>o.arleRole==='market'&&o.type==='card'))card.snapCards=false;
  const ctx=roundFor(s);
  if(ctx?.halfYear===1&&!ctx.round.moves.length&&!ctx.round.done){
    if(ctx.round.players===2)ctx.round.first=Math.floor(random()*2);
    syncRound(s);
  }
}