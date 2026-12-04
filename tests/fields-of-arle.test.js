import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldsOfArle, act, scoreFor} from '../src/games/fields-of-arle.js';
import {estimateArleScore} from '../src/games/fields-of-arle-score.js';
import {actions, actionPoint, arlePlayers, boardPoint, currentMonth, currentSeat, mapLocations, objectFor, phaseFor, roundFor, syncArleTools, syncRound} from '../src/games/fields-of-arle-flow.js';
import {baseObject, assetFor, captureSetup, deckEntries, dimensions, uid} from '../src/model.js';
import {createPlaySession, prepareSession, startOpening} from '../src/project-session.js';

const role=(s,name,seat)=>s.objects.filter(o=>o.arleRole===name&&(seat===undefined||o.arleSeat===seat));
const place=(s,id)=>act(s,'arle-place',id);
const passRemaining=s=>{while(phaseFor(roundFor(s))==='work')place(s,'pass');};
const checkRemaining=s=>{for(let i=roundFor(s).round.checked;i<4;i++)act(s,'arle-check',String(i));};
const worker=(s,seat,month)=>role(s,'worker',seat).find(o=>o.arleIndex===month);
const at=(o,p)=>assert.deepEqual({x:o.x,y:o.y},p);
const cardId=key=>`arle-${key}`;
function legacyDuel({advanced=false}={}){
  const s=fieldsOfArle.create(()=>.1,{advanced});
  const player=arlePlayers[1];
  for(const o of s.objects.filter(o=>o.arleSeat===0)){
    const other={...o,id:uid(),arleSeat:1,x:o.x+1510};
    if(o.type==='token')Object.assign(other,{color:o.arleRole==='good'?o.color:player.color,name:o.name.replace('红方',player.name)});
    s.objects.push(other);
  }
  Object.assign(roundFor(s).round,{players:2,scores:[{},{}]});
  syncRound(s);syncArleTools(s);
  return s;
}

for(const advanced of [false,true])test(`完整单人开局：${advanced?'深绿':'浅绿'}`,async()=>{
  const entry=await prepareSession(fieldsOfArle.create(()=>.1));
  const pending=createPlaySession(entry,'builtin:fields-of-arle');
  assert.equal(pending.awaitingOpening,true);
  assert.deepEqual(pending.setupProfiles.map(o=>o.id),['arle-solo-starter','arle-solo-advanced']);
  const id=`arle-solo-${advanced?'advanced':'starter'}`;
  const s=startOpening(pending,id,()=>.8);
  assert.equal(s.awaitingOpening,undefined);
  assert.equal(s.activeSetupProfileId,id);
  const ctx=roundFor(s);
  assert.equal(ctx.halfYear,1);
  assert.equal(ctx.season,0);
  assert.deepEqual(ctx.round,{players:1,first:0,moves:[],checked:0,done:false,scores:[{}]});
  assert.equal(role(s,'action-board').length,1);
  assert.equal(role(s,'supply-board').length,1);
  assert.equal(role(s,'market-pool').length,0);
  assert.ok(s.objects.every(o=>o.type!=='deal'));

  const market=role(s,'market');
  assert.equal(new Set(market.map(o=>o.assetId)).size,18);
  assert.ok(market.every(o=>o.type==='card'&&o.faceUp&&!o.snapCards));
  const distribution={};
  for(const o of market){const {group}=assetFor(s,o.assetId);distribution[group]=(distribution[group]??0)+1;}
  assert.deepEqual(distribution,{[advanced?'advanced':'starter']:4,minor:2,major:6,inn:3,large:3});
  const marketIds=t=>role(t,'market').map(o=>o.assetId).sort();
  assert.deepEqual(marketIds(startOpening(pending,id,()=>.8)),marketIds(s));
  assert.notDeepEqual(marketIds(startOpening(pending,id,()=>.1)),marketIds(s));

  assert.equal(role(s,'home-board').length,1);
  assert.equal(role(s,'travel-board').length,1);
  assert.equal(role(s,'worker').length,4);
  assert.deepEqual(role(s,'worker',0).map(o=>o.arleIndex).sort(),[0,1,2,3]);
  assert.deepEqual(Object.fromEntries(role(s,'good',0).map(o=>[o.arleKey,o.value])),{'food-a':5,'food-b':0,grain:1,flax:3,hide:2,wool:4});
  assert.deepEqual(role(s,'tool',0).map(o=>o.value),[2,3,2,2,3,3,2,1,3,2]);
  const pieces=key=>s.objects.filter(o=>o.type==='card'&&o.assetId===cardId(key));
  for(const [key,count] of Object.entries({'tile-flax-field':2,'tile-stall':1,'tile-small-moor':1,'tile-large-moor':3,'tile-dike':5,'resource-horse':1,'resource-wood':4,'resource-clay':4,'resource-peat':7}))assert.equal(pieces(key).length,count,key);
  assert.equal(pieces('tile-flax-field').filter(o=>!o.faceUp).length,1);
  assert.equal(s.objects.filter(o=>o.type==='card'&&o.assetId.startsWith('arle-travel-')).length,9);
  const deck=role(s,'supply').find(o=>o.arleKey==='resource-wood');
  assert.equal(deck.cards.length,deck.maxCards-4);
  assert.ok(deck.cards.length>0);
  assert.equal(role(s,'seat').length,0);
});

test('右侧库存与公共资源池在同一行，领取、拖入和归还保留资源数量',()=>{
  const s=fieldsOfArle.create(()=>.1),[stock,pool]=fieldsOfArle.tableLayout(s).zones;
  const decks=role(s,'supply').filter(o=>['material','fuel','animal'].includes(assetFor(s,o.cards.at(-1))?.group));
  const inZone=(o,{box:[x,y,w,h]})=>o.x>x&&o.x<x+w&&o.y>y&&o.y<y+h;
  assert.equal(decks.length,6);
  assert.ok(decks.every(o=>inZone(o,pool)));
  const inventory=()=>s.objects.filter(o=>o.type==='card'&&inZone(o,stock));
  const initial=inventory();
  assert.equal(initial.length,11);
  assert.ok(initial.every(o=>o.y===decks[0].y));
  assert.equal(new Set(initial.map(o=>o.x)).size,11);
  const horse=decks.find(o=>o.arleKey==='resource-horse'),count=horse.cards.length;
  const destination=fieldsOfArle.drawDestination(s,horse);
  act(s,'arle-take','resource-horse:0');
  const received=inventory().find(o=>!initial.includes(o));
  at(received,{x:destination.x,y:destination.y});
  assert.equal(horse.cards.length,count-1);
  Object.assign(received,{x:initial[0].x,y:initial[0].y+12});
  const {placement}=fieldsOfArle.cardDropIntent(s,received);
  assert.ok(!initial.some(o=>o.x===placement.x));
  assert.equal(placement.y,decks[0].y);
  const wrong=decks.find(o=>o.arleKey==='resource-cattle');
  Object.assign(received,{x:wrong.x,y:wrong.y,faceUp:false});
  assert.equal(fieldsOfArle.cardDropIntent(s,received),undefined);
  horse.locked=true;
  Object.assign(received,{x:horse.x,y:horse.y});
  assert.equal(fieldsOfArle.cardDropIntent(s,received),undefined);
  horse.locked=false;
  const returned=fieldsOfArle.cardDropIntent(s,received);
  assert.equal(returned.target,horse);
  returned.commit();
  assert.equal(horse.cards.length,count);
  assert.equal(deckEntries(horse).at(-1).faceUp,true);
  assert.equal(inventory().length,11);
});

test('旧单人存档迁移默认库存和公共池位置，保留已布置的资源',async()=>{
  const s=fieldsOfArle.create(()=>.1),home=objectFor(s,'home-board',0),board=objectFor(s,'supply-board');
  const woods=s.objects.filter(o=>o.assetId===cardId('resource-wood'));
  const [moved,parked]=woods;
  const movedPosition=boardPoint(s,home,.47,.61);
  Object.assign(moved,movedPosition,{faceUp:false});
  Object.assign(parked,boardPoint(s,home,.44,.045-46/home.height),{faceUp:false});
  board.y-=100;
  delete board.arleResourceRow;
  s.objects.push({id:uid(),type:'token',x:home.x,y:0,z:20,rotation:0,kind:'arle-seat',arleRole:'seat',arleSeat:0});
  s.initialSetup=captureSetup(s);
  const reopened=await prepareSession(JSON.parse(JSON.stringify(s)));
  const wood=id=>reopened.objects.find(o=>o.id===id);
  assert.equal(role(reopened,'seat').length,0);
  assert.equal(reopened.initialSetup.objects.some(o=>o.arleRole==='seat'),false);
  at(wood(moved.id),movedPosition);
  assert.equal(wood(moved.id).faceUp,false);
  const deck=role(reopened,'supply').find(o=>o.arleKey==='resource-wood');
  assert.equal(wood(parked.id).y,deck.y);
  assert.equal(wood(parked.id).faceUp,false);
  assert.equal(objectFor(reopened,'supply-board').y,board.y+100);
  const resumed=await prepareSession(reopened);
  assert.deepEqual(resumed.objects,reopened.objects);
});

for(const crossTurn of [0,1,null])test(`双人派工、盘点与换季（跨季行动序号 ${crossTurn}）`,()=>{
  const s=legacyDuel();
  const board=objectFor(s,'action-board');
  const summer=actions.find(a=>a.id==='summer-fisherman');
  const cross='winter-tanner';
  assert.throws(()=>act(s,'arle-finish'),/四项/);
  assert.throws(()=>act(s,'arle-check','0'),/顺序/);
  const w=worker(s,0,0),other=worker(s,1,0),originalOther={x:other.x,y:other.y};
  const target=boardPoint(s,board,...actionPoint(summer));
  Object.assign(other,target);fieldsOfArle.onTokenDrop(s,other);
  at(other,originalOther);
  assert.deepEqual(roundFor(s).round.moves,[]);
  if(crossTurn===0)place(s,cross);
  else{
    Object.assign(w,target);fieldsOfArle.onTokenDrop(s,w);
    at(w,target);
    assert.throws(()=>place(s,summer.id),/占用/);
  }
  assert.equal(currentSeat(roundFor(s)),1);
  assert.equal(currentMonth(roundFor(s)),0);
  place(s,crossTurn===1?cross:'summer-grocer');
  if(crossTurn!==null)assert.throws(()=>place(s,'winter-baker'),/已使用过跨季/);
  assert.equal(currentSeat(roundFor(s)),0);
  assert.equal(currentMonth(roundFor(s)),1);
  passRemaining(s);
  assert.equal(phaseFor(roundFor(s)),'inventory');
  assert.equal(roundFor(s).round.moves.length,8);
  assert.throws(()=>place(s,'pass'),/不是工人行动/);
  assert.throws(()=>act(s,'arle-check','1'),/顺序/);
  const pre=role(s,'good').map(o=>o.value);
  act(s,'arle-check','0');
  assert.throws(()=>act(s,'arle-check','0'),/顺序/);
  checkRemaining(s);
  assert.deepEqual(role(s,'good').map(o=>o.value),pre);
  act(s,'arle-finish');
  assert.equal(roundFor(s).halfYear,2);
  assert.equal(roundFor(s).season,1);
  assert.equal(currentSeat(roundFor(s)),crossTurn===1?0:1);
  assert.equal(currentMonth(roundFor(s)),0);
  assert.equal(roundFor(s).round.checked,0);
  assert.deepEqual(roundFor(s).round.moves,[]);
  assert.match(fieldsOfArle['arle-season'](s),/一月/);
});

test('改派已落下的工人，保留派工顺序并重新检查占位、跨季与盘点',()=>{
  const s=legacyDuel(),board=objectFor(s,'action-board');
  const drop=(o,id)=>{
    Object.assign(o,boardPoint(s,board,...actionPoint(actions.find(a=>a.id===id))));
    return fieldsOfArle.onTokenDrop(s,o);
  };
  const red=worker(s,0,0),yellow=worker(s,1,0);
  drop(red,'summer-carpenter');
  drop(yellow,'summer-builder');
  const original={x:red.x,y:red.y};
  assert.match(drop(red,'summer-builder'),/占用/);
  at(red,original);
  assert.match(drop(red,'winter-tanner'),/改派/);
  assert.match(drop(yellow,'winter-baker'),/已使用过跨季/);
  assert.deepEqual(roundFor(s).round.moves,['winter-tanner','summer-builder']);
  assert.equal(currentMonth(roundFor(s)),1);
  place(s,'summer-carpenter');
  passRemaining(s);
  assert.match(drop(red,'summer-farmer'),/改派/);
  act(s,'arle-check','0');
  assert.match(drop(red,'summer-fisherman'),/不是工人行动/);
  assert.equal(roundFor(s).round.moves[0],'summer-farmer');
});

test('工具标记单人对准印刷圆圈，双人共享档位时分开且移走后归中',()=>{
  const getTool=s=>role(s,'tool').filter(o=>o.arleKey==='fish-traps');
  const slot=(s,i)=>boardPoint(s,objectFor(s,'action-board'),...mapLocations.toolRows[0][i]);
  const solo=fieldsOfArle.create(()=>.1);
  at(getTool(solo)[0],slot(solo,0));
  const duet=legacyDuel(),[red,yellow]=getTool(duet);
  const first=slot(duet,0),second=slot(duet,1);
  assert.ok(red.x<first.x&&yellow.x>first.x);
  Object.assign(red,second);
  fieldsOfArle.onTokenDrop(duet,red);
  assert.equal(red.value,3);
  at(red,second);at(yellow,first);
});

test('货物轨接收数字附近的落点，同值竖排，分开后与旧存档都能归中',async()=>{
  const s=fieldsOfArle.create(()=>.1),home=objectFor(s,'home-board',0);
  const food=role(s,'good',0).find(o=>o.arleKey==='food-a'),wool=role(s,'good',0).find(o=>o.arleKey==='wool');
  const slot=value=>boardPoint(s,home,...mapLocations.goods[value]);
  at(food,slot(5));at(wool,slot(4));
  const [u,v]=mapLocations.goods[4];
  Object.assign(food,boardPoint(s,home,u+.052,v+.012));
  fieldsOfArle.onTokenDrop(s,food);
  assert.equal(food.value,4);
  assert.equal(food.x,slot(4).x);assert.equal(wool.x,slot(4).x);
  assert.ok(food.y<slot(4).y&&wool.y>slot(4).y);
  Object.assign(food,boardPoint(s,home,.7,v));
  fieldsOfArle.onTokenDrop(s,food);
  assert.equal(food.value,4);
  fieldsOfArle.adjustToken(s,food,1);
  at(food,slot(5));at(wool,slot(4));
  wool.x+=25;
  const reopened=await prepareSession(s);
  at(reopened.objects.find(o=>o.id===wool.id),slot(4));

  const markers=role(s,'good',0);
  for(const o of markers){
    Object.assign(o,slot(o===wool?15:14));
    fieldsOfArle.onTokenDrop(s,o);
  }
  at(wool,slot(15));
  const sameValue=markers.filter(o=>o!==wool);
  assert.equal(new Set(sameValue.map(o=>o.y)).size,sameValue.length);
  for(const o of sameValue){
    assert.equal(o.x,slot(14).x);
    assert.ok(o.y-o.height/2>wool.y+wool.height/2);
  }
});

test('旅行地翻面后从左轨底端按格数接齐，离轨恢复原尺寸',async()=>{
  const s=fieldsOfArle.create(()=>.1),home=objectFor(s,'home-board',0);
  const road=id=>s.objects.find(o=>o.assetId===cardId(`travel-${id}`));
  const short=road('hage'),long=road('bremen');
  const longSize=dimensions(s,long),trackPoint=boardPoint(s,home,.06,.65);
  Object.assign(long,trackPoint);
  assert.equal(fieldsOfArle.cardDropIntent(s,long),undefined);
  for(const o of [short,long])Object.assign(o,trackPoint,{faceUp:false});
  // Move the other tile away while dropping the first one, as a pointer drag would.
  short.x=home.x;
  const first=fieldsOfArle.cardDropIntent(s,long);
  assert.equal(first.placement.rotation,90);
  first.commit();
  assert.equal(long.faceUp,false);
  Object.assign(short,trackPoint);
  const second=fieldsOfArle.cardDropIntent(s,short);
  second.commit();
  assert.equal(short.x,long.x);
  assert.equal(long.width,short.width*4);
  assert.ok(Math.abs(short.y+short.width/2-(long.y-long.width/2))<1e-8);
  assert.ok(Math.abs(long.y+long.width/2-boardPoint(s,home,.06,901/904).y)<1e-8);
  assert.equal(dimensions(s,long).h,dimensions(s,short).h);

  const reopened=await prepareSession(JSON.parse(JSON.stringify(s))),saved=reopened.objects.find(o=>o.id===long.id);
  assert.equal(saved.width,long.width);
  Object.assign(saved,boardPoint(s,home,.49,.50));
  fieldsOfArle.cardDropIntent(reopened,saved).commit();
  assert.deepEqual(dimensions(reopened,saved),longSize);
  assert.equal(saved.arleTravelSize,undefined);
});

test('家园板块对齐版图并保留朝向与正反面，牲畜可自由摆放',()=>{
  const s=legacyDuel(),home=objectFor(s,'home-board',1);
  home.rotation=90;
  const card=(id,u,v)=>({type:'card',assetId:cardId(id),...boardPoint(s,home,u,v),faceUp:false,rotation:0});
  const field=card('tile-flax-field',.51,.56);
  const snapped=fieldsOfArle.cardPlacement(s,field);
  assert.deepEqual(snapped,{...boardPoint(s,home,313/640,489/904),rotation:90,kind:'slot'});
  assert.equal(field.faceUp,false);
  at(fieldsOfArle.cardPlacement(s,card('tile-large-moor',.72,.87)),boardPoint(s,home,463/640,(719/904+835/904)/2));
  at(fieldsOfArle.cardPlacement(s,card('tile-dike',.27,.46)),boardPoint(s,home,163/640,422/904));
  assert.equal(fieldsOfArle.cardPlacement(s,card('resource-horse',.51,.56)),undefined);
  assert.equal(fieldsOfArle.cardPlacement(s,card('tile-stall',.91,.56)),undefined);
});

test('单人四次行动，禁止跨季，并按货物轨上限、工具离散档位调数',()=>{
  const s=fieldsOfArle.create(()=>.1);
  assert.throws(()=>place(s,'winter-baker'),/单人局不能/);
  const tray=objectFor(s,'good',0);
  const beam=role(s,'tool',0).find(o=>o.arleKey==='fleshing-beams');
  const old={x:beam.x,y:beam.y};
  act(s,'arle-adjust','tool:0:fleshing-beams:1');
  assert.equal(beam.value,5);
  assert.notDeepEqual({x:beam.x,y:beam.y},old);
  act(s,'arle-adjust','tool:0:fleshing-beams:-1');
  assert.equal(beam.value,3);
  at(beam,old);
  for(let i=0;i<20;i++)act(s,'arle-adjust','good:0:food-a:1');
  assert.equal(tray.value,15);
  assert.throws(()=>act(s,'arle-adjust','good:1:food-a:1'),/无效/);
  passRemaining(s);
  assert.deepEqual(roundFor(s).round.moves,[null,null,null,null]);
});

test('旧双人 JSON 存档保留进度；新开局转为对应的单人建筑方案',async()=>{
  const s=legacyDuel({advanced:true});
  const legacyId='arle-duet-advanced';
  const setup=captureSetup(s,{name:'同桌双人 · 深绿建筑'});
  s.setup=s.initialSetup=setup;
  s.setupProfiles=[...fieldsOfArle.openingProfiles(),{id:legacyId,name:setup.name,setup}];
  s.activeSetupProfileId=legacyId;
  place(s,'winter-tanner');place(s,'pass');
  act(s,'arle-adjust','good:0:food-a:-1');
  act(s,'arle-set-score','0:bottlenecks|-2');
  const deck=role(s,'supply').find(o=>o.arleKey==='tile-flax-field');
  const size=deck.cards.length,ids=new Set(s.objects.map(o=>o.id));
  act(s,'arle-take','tile-flax-field:0');
  const taken=s.objects.find(o=>!ids.has(o.id));
  assert.equal(taken.assetId,cardId('tile-flax-field'));
  taken.faceUp=false;
  passRemaining(s);
  act(s,'arle-check','0');act(s,'arle-check','1');

  const reopened=await prepareSession(JSON.parse(JSON.stringify(s)));
  const ctx=roundFor(reopened);
  assert.deepEqual(ctx.round,roundFor(s).round);
  assert.equal(phaseFor(ctx),'inventory');
  assert.equal(ctx.round.checked,2);
  assert.equal(reopened.activeSetupProfileId,'arle-solo-advanced');
  assert.deepEqual(reopened.setupProfiles.map(p=>p.id),['arle-solo-starter','arle-solo-advanced']);
  assert.equal(role(reopened,'home-board').length,2);
  assert.throws(()=>startOpening(reopened,legacyId),/请选择角色开局方案/);
  assert.equal(objectFor(reopened,'good',0).value,4);
  assert.equal(reopened.objects.find(o=>o.id===taken.id).faceUp,false);
  const bin=reopened.objects.find(o=>o.id===deck.id);
  assert.equal(bin.cards.length,size-1);
  act(reopened,'arle-return','',[taken.id]);
  assert.equal(bin.cards.length,size);
  assert.deepEqual(deckEntries(bin).at(-1),{assetId:taken.assetId,faceUp:true});
  assert.ok(reopened.objects.every(o=>o.id!==taken.id));
  checkRemaining(reopened);act(reopened,'arle-finish');
  assert.equal(roundFor(reopened).halfYear,2);
  assert.equal(currentSeat(roundFor(reopened)),1);
  assert.equal(scoreFor(reopened).scores[0].total,-2);

  const fresh=startOpening(reopened,reopened.activeSetupProfileId,()=>.1);
  assert.equal(roundFor(fresh).halfYear,1);
  assert.deepEqual(roundFor(fresh).round.scores,[{}]);
  assert.equal(role(fresh,'home-board').length,1);
  assert.equal(role(fresh,'market').filter(o=>assetFor(fresh,o.assetId).group==='advanced').length,4);
  assert.equal(objectFor(fresh,'good',0).value,5);
  assert.ok(fresh.objects.every(o=>o.id!==taken.id));
});

test('自动计分读取单人局面、组件正反面和轨道，保留手填分数和供养短缺',()=>{
  const s=fieldsOfArle.create(()=>.1),home=objectFor(s,'home-board',0),barn=objectFor(s,'travel-board',0);
  const piece=(key,where,faceUp=true)=>{
    const o={...baseObject('card',where.x,where.y,11),assetId:cardId(key),faceUp};
    s.objects.push(o);return o;
  };
  assert.deepEqual(estimateArleScore(s,0),{materials:0,barn:-3,travel:0,tools:0,goods:0,home:-16,animals:0});
  const h=(u,v)=>boardPoint(s,home,u,v),b=(u,v)=>boardPoint(s,barn,u,v);
  s.objects.find(o=>o.assetId===cardId('tile-stall')).faceUp=false;
  const dike=s.objects.find(o=>o.assetId===cardId('tile-dike'));
  Object.assign(dike,h(.25,.022));
  Object.assign(dike,fieldsOfArle.cardPlacement(s,dike));
  piece('tile-forest',h(.49,.54),false);
  Object.assign(s.objects.find(o=>o.assetId===cardId('building-mill')),h(.25,.54));
  piece('resource-cattle',h(.49,.54));
  piece('resource-sheep',h(.49,.54));
  piece('resource-sheep',b(.49,.75));
  piece('vehicle-cart',b(.6,.65),false);
  piece('vehicle-peat-boat',b(.23,.65));
  piece('vehicle-carriage',b(.6,.2));
  piece('resource-wood',h(.49,.54),false);
  piece('resource-woolen',h(.49,.54),false);
  const road=s.objects.find(o=>o.assetId===cardId('travel-bremen'));
  Object.assign(road,h(.05,.8),{faceUp:false});
  fieldsOfArle.cardDropIntent(s,road).commit();
  Object.assign(s.objects.find(o=>o.assetId===cardId('travel-hage')),h(.05,.58),{faceUp:false});
  for(const [key,value] of Object.entries({'food-a':11,'food-b':4,grain:7,flax:15}))role(s,'good',0).find(o=>o.arleKey===key).value=value;
  role(s,'tool',0).find(o=>o.arleKey==='ovens').value=3;
  assert.deepEqual(estimateArleScore(s,0),{materials:3,barn:3,travel:3,tools:5,goods:14,home:-3,animals:3});
  assert.equal(scoreFor(s).scores[0].total,28);
  act(s,'arle-set-score','0:bottlenecks|-2');
  act(s,'arle-set-score','0:tools|1');
  assert.equal(scoreFor(s).scores[0].total,22);
  act(s,'arle-set-score','0:tools|');
  assert.equal(scoreFor(s).scores[0].total,26);
});

test('完整九个半年：终局必须盘点，同分取假想下一半年的先手',()=>{
  const s=legacyDuel();
  const categories=['materials','barn','travel','tools','goods','home','animals','bottlenecks'];
  for(let half=1;half<=9;half++){
    const ctx=roundFor(s);
    assert.equal(ctx.halfYear,half);
    assert.equal(ctx.season,(half-1)%2);
    assert.equal(ctx.round.first,(half-1)%2);
    if(half===9){place(s,'pass');place(s,'winter-baker');}
    passRemaining(s);
    assert.equal(phaseFor(roundFor(s)),'inventory');
    assert.throws(()=>act(s,'arle-finish'),/四项/);
    checkRemaining(s);
    act(s,'arle-finish');
  }
  assert.equal(roundFor(s).halfYear,9);
  assert.equal(phaseFor(roundFor(s)),'done');
  assert.throws(()=>act(s,'arle-finish'),/四项/);
  assert.equal(scoreFor(s).winner,null);
  assert.throws(()=>act(s,'arle-set-score','0:bottlenecks|2'),/有效分数/);
  assert.throws(()=>act(s,'arle-set-score','0:materials|2.25'),/有效分数/);
  for(let seat=0;seat<2;seat++)for(const key of categories)act(s,'arle-set-score',`${seat}:${key}|${key==='materials'?2.5:key==='barn'?-3:0}`);
  assert.deepEqual(scoreFor(s),{scores:[{seat:0,complete:true,total:-.5},{seat:1,complete:true,total:-.5}],winner:0});
  act(s,'arle-set-score','1:materials|3');
  assert.equal(scoreFor(s).winner,1);
  act(s,'arle-set-score','1:materials|');
  assert.equal(scoreFor(s).winner,null);
});
