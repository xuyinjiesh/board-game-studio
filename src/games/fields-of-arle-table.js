import {appendDeckEntries,assetFor,baseObject,canReceiveCards,captureSetup,createFixedPile,createSession,dimensions,pointOnObject,shuffled,uid} from '../model.js';
import {arleBoards,arleTiles} from './fields-of-arle-assets.js';
import {arlePlayers,boardPoint,boardUV,goods,tools,syncArleGoods,syncArleTools,syncRound,roundFor} from './fields-of-arle-flow.js';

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
export const meta={description:'在东弗里西亚经营一座农庄。派遣工人筑堤开垦、养殖牲畜，再驾车去周边城镇交易。',players:'1 人',duration:'60–120 分钟',rules:'单人基础版。自动布置，辅助工人占位、季末清单和九个半年的推进。行动效果和盘点收支由玩家手动结算，计分表自动读取当前局面。'};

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
const smallResources=['resource-wood','resource-clay','resource-peat','resource-sheep','resource-cattle','resource-horse'];
const isSmallResource=o=>smallResources.some(key=>arleAssetId(key)===o.assetId);
const stockWidth=776,stockGap=12,resourceRowHeight=112,stockSpacing=46,stockCapacity=16;
export const farmColumns=[163,313,463].map(x=>x/640);
const farmRows=[82,218,354,489,604,719,835].map(y=>y/904);
const dikeRows=[150,286,422].map(y=>y/904);
export const tidalDikeRow=17/904;
const moorRows=farmRows.slice(1).map((y,i)=>(y+farmRows[i])/2);
const nearest=(values,n)=>values.reduce((best,v)=>Math.abs(v-n)<Math.abs(best-n)?v:best);
const experienceTrack={x:28/640,width:54/640,bottom:901/904,step:46.5/904,length:19};
const inTravelLane=([u,v])=>Math.abs(u-experienceTrack.x)<.068&&v>=0&&v<=1;
function travelLength(o){
  const tile=tileById.get(o.assetId);
  return o.type==='card'&&tile?.group==='travel'?Math.round(tile.width/60):0;
}

function travelSlots(s,home,except){
  const {bottom,step,length:capacity}=experienceTrack;
  const occupied=Array(capacity).fill(false);
  for(const other of s.objects){
    if(other===except||other.faceUp!==false)continue;
    const span=travelLength(other);
    if(!span)continue;
    const position=boardUV(s,home,other);
    if(!inTravelLane(position))continue;
    const index=Math.round((bottom-position[1])/step-span/2);
    if(index>=0&&index+span<=capacity)occupied.fill(true,index,index+span);
  }
  return occupied;
}
export function arleTravelPoints(s,home){
  const index=travelSlots(s,home).indexOf(false);
  const points=[0,0,1,2,3,3,4,4,4,5,5,6,6,6,7,8,8,9,9,10];
  return points[index<0?points.length-1:index];
}
function travelTrackPlacement(s,o,length){
  const {x,width,bottom,step,length:capacity}=experienceTrack;
  for(const home of s.objects){
    if(home.type!=='board'||home.arleRole!=='home-board'||!inTravelLane(boardUV(s,home,o)))continue;
    const occupied=travelSlots(s,home,o);
    const start=occupied.findIndex((_,i)=>i+length<=capacity&&!occupied.slice(i,i+length).includes(true));
    if(start<0)return;
    const {w,h}=dimensions(s,home);
    return {...boardPoint(s,home,x,bottom-(start+length/2)*step),width:h*step*length,height:w*width,rotation:(home.rotation+90)%360,kind:'slot'};
  }
}

export function travelDropIntent(s,o,{forceMerge=false}={}){
  if(s.mode!=='play'||!o)return;
  const length=travelLength(o);
  if(!length)return;
  const slot=o.faceUp===false&&!forceMerge?travelTrackPlacement(s,o,length):null;
  if(!slot&&!o.arleTravelSize)return;
  return {target:o,placement:slot||{kind:'free'},label:'松手接入旅行经验轨',commit(){
    if(slot){
      o.arleTravelSize??={width:o.width??null,height:o.height??null};
      const {x,y,width,height,rotation}=slot;
      Object.assign(o,{x,y,width,height,rotation});
    }else{
      for(const key of ['width','height']){
        const size=o.arleTravelSize[key];
        if(Number.isFinite(size)&&size>=20&&size<=2000)o[key]=size;
        else delete o[key];
      }
      delete o.arleTravelSize;
    }
  }};
}

export function farmTilePlacement(s,o){
  if(s.mode!=='play'||o?.type!=='card')return;
  const asset=assetFor(s,o.assetId);
  if(!asset?.id.startsWith('arle-')||(asset.group!=='land'&&!asset.id.startsWith('arle-building-')))return;
  const dike=asset.id==='arle-tile-dike',largeMoor=asset.id==='arle-tile-large-moor';
  for(const home of s.objects){
    if(home.type!=='board'||home.arleRole!=='home-board')continue;
    const [u,v]=boardUV(s,home,o);
    if(u<.14||u>.84||v<(dike?0:.03)||v>.985)continue;
    const y=nearest(dike?[tidalDikeRow,...dikeRows]:largeMoor?moorRows:farmRows,v);
    if(dike&&Math.abs(v-y)>.045)continue;
    return {...boardPoint(s,home,nearest(farmColumns,u),y),rotation:home.rotation,kind:'slot'};
  }
}

function resourceRow(s){
  const board=s.objects.find(o=>o.type==='board'&&o.arleRole==='supply-board'&&o.arleResourceRow===true);
  if(!board)return;
  const {w,h}=dimensions(s,board);
  return {x:board.x-w/2,y:board.y-h/2-resourceRowHeight-24,w};
}
const stockPoint=(row,index)=>({x:row.x+(stockWidth-stockSpacing*(stockCapacity-1))/2+index*stockSpacing,y:row.y+58,rotation:0});
function openStockPoint(s,row,moving){
  const candidates=Array.from({length:stockCapacity},(_,i)=>stockPoint(row,i));
  if(moving)candidates.sort((a,b)=>Math.abs(a.x-moving.x)-Math.abs(b.x-moving.x));
  return candidates.find(p=>!s.objects.some(o=>o!==moving&&o.type==='card'&&Math.abs(o.x-p.x)<stockSpacing/2&&Math.abs(o.y-p.y)<30));
}
export function resourceDrawDestination(s,deck){
  if(s.mode!=='play'||deck.arleRole!=='supply'||!smallResources.includes(deck.arleKey))return;
  const row=resourceRow(s);
  if(row)return openStockPoint(s,row);
}
export function resourceDropIntent(s,o,{forceMerge=false,x=o?.x,y=o?.y}={}){
  if(s.mode!=='play'||o?.type!=='card'||o.locked||!isSmallResource(o))return;
  const row=resourceRow(s);
  if(!row)return;
  const deck=s.objects.find(d=>d.type==='deck'&&d.arleRole==='supply'&&arleAssetId(d.arleKey)===o.assetId);
  if(deck&&canReceiveCards(deck,1)){
    const {px,py,w,h}=pointOnObject(s,deck,x,y);
    if(Math.abs(px)<=w/2+8&&Math.abs(py)<=h/2+12)return {target:deck,label:'松手归还公共资源池',commit(){
      appendDeckEntries(deck,[{assetId:o.assetId,faceUp:true}]);
      s.objects=s.objects.filter(item=>item!==o);
    }};
  }
  if(forceMerge||o.x<row.x||o.x>row.x+stockWidth||o.y<row.y||o.y>row.y+resourceRowHeight)return;
  const point=openStockPoint(s,row,o);
  if(point)return {placement:{...point,kind:'slot'},label:'松手放入我的库存'};
}
export function resourceLayout(s){
  const row=s.mode==='play'&&resourceRow(s);
  if(!row)return;
  const poolX=row.x+stockWidth+stockGap,poolWidth=row.w-stockWidth-stockGap;
  return {zones:[
    {className:'arle-resource-zone',box:[row.x,row.y,stockWidth,resourceRowHeight],label:'我的库存'},
    {className:'arle-resource-zone arle-resource-pool',box:[poolX,row.y,poolWidth,resourceRowHeight],label:'公共资源池'}
  ]};
}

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
function addFarm(s,home,barn){
  const row=farmRows,col=farmColumns;
  const field=(tile,r,c,extra)=>putTile(s,tile,putOn(s,home,col[c],row[r]),extra);
  field('tile-flax-field',3,2,{faceUp:false});field('tile-flax-field',4,2);
  field('tile-stall',4,0);field('tile-small-moor',4,1);
  for(const x of col)putTile(s,'tile-large-moor',putOn(s,home,x,moorRows.at(-1)));
  for(const [x,y] of [...col.slice(0,2).map(x=>[x,dikeRows[1]]),...col.map(x=>[x,dikeRows[2]])])putTile(s,'tile-dike',putOn(s,home,x,y));
  putTile(s,'resource-horse',putOn(s,home,col[0],row[4]+.033),{z:14});
  for(const x of [-.038,.038])for(const y of [-.027,.027])putTile(s,'resource-peat',putOn(s,home,col[1]+x,row[4]+y),{z:14});

  const rowPosition=resourceRow(s);
  for(const [i,tile] of smallResources.slice(0,3).entries())for(let n=0;n<(i===2?3:4);n++)putTile(s,tile,stockPoint(rowPosition,4*i+n));
  for(const [name,[x,y]] of Object.entries(travelPositions))putTile(s,`travel-${name}`,putOn(s,barn,x/1691,y/2478));
}
function poolPoint(s,key){
  const row=resourceRow(s),index=smallResources.indexOf(key),width=row.w-stockWidth-stockGap;
  return {x:row.x+stockWidth+stockGap+(index+.5)*width/smallResources.length,y:row.y+58};
}
function addSupply(s,board){
  const used=new Map();
  for(const o of s.objects)if(o.type==='card')used.set(o.assetId,(used.get(o.assetId)||0)+1);
  for(const t of arleTiles){
    if(!Object.hasOwn(supplyPositions,t.id)&&!smallResources.includes(t.id))continue;
    const a=tileById.get(arleAssetId(t.id)),count=t.count-(used.get(a.id)||0);
    if(count<0)throw new Error(`「${a.name}」的补给不足以布置开局`);
    const pos=supplyPositions[t.id];
    const p=pos?putOn(s,board,pos[0]/3403,pos[1]/1231):poolPoint(s,t.id);
    s.objects.push({...createFixedPile(p.x,p.y),arleRole:'supply',arleKey:t.id,z:8,snapCards:false,name:a.name,cards:Array(count).fill(a.id),maxCards:t.count,width:a.width,height:a.height,setupOrder:'fixed',setupFace:'fixed',drawTarget:{mode:pos?'right':'below',gap:24}});
  }
}
function openingFor(s,advanced){
  const opening=captureSetup(s,{name:`单人 · ${advanced?'深绿建筑':'浅绿建筑'}`});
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

export function createFieldsOfArleSession(random=Math.random,{advanced=false}={}){
  const s={...createSession(title),gameId,mode:'play',meta:{...meta},assets:structuredClone(assets)};
  Object.assign(s.settings,{theme:'forest',snap:false,scatter:0});
  const action=placeBoard(s,'action',430,823),supply=placeBoard(s,'supply',1510,1400);
  supply.arleResourceRow=true;
  addMarket(s,action,advanced,random);
  addFarm(s,placeBoard(s,'home',1170,530,0),placeBoard(s,'travel',1830,539,0));
  const player=arlePlayers[0];
  for(let i=0;i<4;i++)putToken(s,'worker',`${player.name} · 工人 ${i+1}`,player.color,31,{arleSeat:0,arleIndex:i,z:30});
  for(const [i,t] of goods.entries())putToken(s,'good',`${player.name} · ${t.name}`,t.color,22,{arleSeat:0,arleKey:t.id,value:[5,0,1,3,2,4][i]});
  for(const t of tools)putToken(s,'tool',`${player.name} · ${t.name}`,player.color,20,{arleSeat:0,arleKey:t.id,value:t.values[0]});
  addSupply(s,supply);
  putToken(s,'first','先手',player.color,23,{locked:true});
  putToken(s,'round','半年标记','#e0a13b',26,{value:1,locked:true,arleRound:{players:1,first:0,moves:[],checked:0,done:false,scores:[{}]}});
  syncRound(s);syncArleTools(s);syncArleGoods(s);
  s.initialSetup=openingFor(s,advanced);
  return s;
}
const profileIdFor=advanced=>`arle-solo-${advanced?'advanced':'starter'}`;
export const openingProfiles=()=>[false,true].map(advanced=>{
  const setup=createFieldsOfArleSession(()=>.5,{advanced}).initialSetup;
  return {id:profileIdFor(advanced),name:setup.name,description:advanced?'四个随机深绿建筑，特殊能力较多。':'使用四个入门建筑，推荐初次游玩。',coverAssetId:coverId,setup};
});
export function openingProfileId(s){
  return profileIdFor(s.initialSetup?.objects?.some(o=>o.arleRole==='market-pool'&&o.setupKey==='arle-market-pool-green'));
}
const duetSetup=setup=>Array.isArray(setup?.objects)&&setup.objects.some(o=>o?.type==='token'&&o.arleRole==='round'&&o.arleRound?.players===2);
function migrateResourceRow(s){
  const ctx=roundFor(s);
  if(ctx?.round.players!==1)return;
  s.objects=s.objects.filter(o=>o.type!=='token'||o.arleRole!=='seat');
  const supply=s.objects.find(o=>o.type==='board'&&o.arleRole==='supply-board');
  const home=s.objects.find(o=>o.type==='board'&&o.arleRole==='home-board'&&o.arleSeat===0);
  if(!supply||!home||supply.arleResourceRow===true)return;
  supply.y+=100;
  supply.arleResourceRow=true;
  for(const o of s.objects){
    if(o.type!=='deck'||o.arleRole!=='supply')continue;
    if(smallResources.includes(o.arleKey))Object.assign(o,poolPoint(s,o.arleKey));
    else if(Object.hasOwn(supplyPositions,o.arleKey))o.y+=100;
  }
  const row=resourceRow(s);
  for(const [i,key] of smallResources.slice(0,3).entries())for(let n=0;n<(i===2?3:4);n++){
    const p=putOn(s,home,.44+n*.087,.045-((i+1)*46)/home.height);
    const card=s.objects.find(o=>o.type==='card'&&o.assetId===arleAssetId(key)&&Math.hypot(o.x-p.x,o.y-p.y)<1);
    if(card){const point=openStockPoint(s,row,{...stockPoint(row,4*i+n)});if(point)Object.assign(card,{x:point.x,y:point.y});}
  }
}
export function prepareArleSession(s){
  if(Array.isArray(s.objects))migrateResourceRow(s);
  for(const setup of new Set([s.initialSetup,s.setup,...(Array.isArray(s.setupProfiles)?s.setupProfiles.map(p=>p?.setup):[])])){
    if(Array.isArray(setup?.objects)){
      const layout={...s,objects:setup.objects};
      migrateResourceRow(layout);setup.objects=layout.objects;
    }
  }
  if(s.mode==='play'){syncArleTools(s);syncArleGoods(s);}
  const profiles=Array.isArray(s.setupProfiles)?s.setupProfiles:[];
  const soloProfiles=profiles.filter(p=>!/^arle-duet-(starter|advanced)$/.test(p?.id)&&!duetSetup(p?.setup));
  const oldInitial=duetSetup(s.initialSetup),oldSetup=duetSetup(s.setup),oldEditor=s.mode==='edit'&&duetSetup(s);
  if(soloProfiles.length===profiles.length&&!oldInitial&&!oldSetup&&!oldEditor)return;

  const current=profiles.find(p=>p?.id===s.activeSetupProfileId);
  const soloId=current?.id?.startsWith('arle-duet-')?current.id.replace('arle-duet-','arle-solo-'):openingProfileId({initialSetup:current?.setup||s.setup||s.initialSetup});
  s.setupProfiles=soloProfiles.length?soloProfiles:openingProfiles();
  const active=s.setupProfiles.find(p=>p?.id===s.activeSetupProfileId)||s.setupProfiles.find(p=>p?.id===soloId)||s.setupProfiles[0];
  if(!active?.setup)return;
  s.activeSetupProfileId=active.id;
  if(oldInitial)s.initialSetup=structuredClone(active.setup);
  if(oldSetup||current!==active)s.setup=structuredClone(active.setup);
  if(oldEditor)s.objects=active.setup.objects.map(o=>({...structuredClone(o),id:uid()}));
}
export function afterOpening(s,setup){
  const sources=new Set(setup.objects.filter(o=>o.type==='deal'&&o.arleRole==='market').map(o=>o.sourceKey));
  s.objects=s.objects.filter(o=>!(o.arleRole==='market-pool'&&sources.has(o.setupKey)));
  for(const card of s.objects.filter(o=>o.arleRole==='market'&&o.type==='card'))card.snapCards=false;
  migrateResourceRow(s);
  syncArleTools(s);
  syncArleGoods(s);
  const ctx=roundFor(s);
  if(ctx?.halfYear===1&&!ctx.round.moves.length&&!ctx.round.done)syncRound(s);
}
