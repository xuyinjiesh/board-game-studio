import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldsOfArle, act, scoreFor} from '../src/games/fields-of-arle.js';
import {actions, actionPoint, boardPoint, currentMonth, currentSeat, objectFor, phaseFor, roundFor} from '../src/games/fields-of-arle-flow.js';
import {assetFor, deckEntries} from '../src/model.js';
import {createPlaySession, prepareSession, startOpening} from '../src/project-session.js';

const role=(s,name,seat)=>s.objects.filter(o=>o.arleRole===name&&(seat===undefined||o.arleSeat===seat));
const place=(s,id)=>act(s,'arle-place',id);
const passRemaining=s=>{while(phaseFor(roundFor(s))==='work')place(s,'pass');};
const checkRemaining=s=>{for(let i=roundFor(s).round.checked;i<4;i++)act(s,'arle-check',String(i));};
const worker=(s,seat,month)=>role(s,'worker',seat).find(o=>o.arleIndex===month);
const at=(o,p)=>assert.deepEqual({x:o.x,y:o.y},p);
const cardId=key=>`arle-${key}`;

for(const players of [1,2])for(const advanced of [false,true])test(`完整开局：${players} 人／${advanced?'深绿':'浅绿'}`,async()=>{
  const entry=await prepareSession(fieldsOfArle.create(()=>.1));
  const pending=createPlaySession(entry,'builtin:fields-of-arle');
  assert.equal(pending.awaitingOpening,true);
  assert.equal(pending.setupProfiles.length,4);
  const id=`arle-${players===1?'solo':'duet'}-${advanced?'advanced':'starter'}`;
  const s=startOpening(pending,id,()=>.8);
  assert.equal(s.awaitingOpening,undefined);
  assert.equal(s.activeSetupProfileId,id);
  const ctx=roundFor(s);
  assert.equal(ctx.halfYear,1);
  assert.equal(ctx.season,0);
  assert.deepEqual(ctx.round,{players,first:players-1,moves:[],checked:0,done:false,scores:Array.from({length:players},()=>({}))});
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

  assert.equal(role(s,'home-board').length,players);
  assert.equal(role(s,'travel-board').length,players);
  assert.equal(role(s,'worker').length,4*players);
  for(let seat=0;seat<players;seat++){
    assert.deepEqual(role(s,'worker',seat).map(o=>o.arleIndex).sort(),[0,1,2,3]);
    assert.deepEqual(Object.fromEntries(role(s,'good',seat).map(o=>[o.arleKey,o.value])),{'food-a':5,'food-b':0,grain:1,flax:3,hide:2,wool:4});
    assert.deepEqual(role(s,'tool',seat).map(o=>o.value),[2,3,2,2,3,3,2,1,3,2]);
  }
  const pieces=key=>s.objects.filter(o=>o.type==='card'&&o.assetId===cardId(key));
  for(const [key,perPlayer] of Object.entries({'tile-flax-field':2,'tile-stall':1,'tile-small-moor':1,'tile-large-moor':3,'tile-dike':5,'resource-horse':1,'resource-wood':4,'resource-clay':4,'resource-peat':7}))assert.equal(pieces(key).length,perPlayer*players,key);
  assert.equal(pieces('tile-flax-field').filter(o=>!o.faceUp).length,players);
  assert.equal(s.objects.filter(o=>o.type==='card'&&o.assetId.startsWith('arle-travel-')).length,9*players);
  const deck=role(s,'supply').find(o=>o.arleKey==='resource-wood');
  assert.equal(deck.cards.length,deck.maxCards-4*players);
  assert.ok(deck.cards.length>0);
});

for(const crossTurn of [0,1,null])test(`双人派工、盘点与换季（跨季行动序号 ${crossTurn}）`,()=>{
  const s=fieldsOfArle.create(()=>.1,{players:2});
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
  assert.match(fieldsOfArle.toolbar(s),/一月/);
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

test('中途 JSON 保存重开：进度、已确认盘点、轨道、分数和已翻面补给均保留；新开局不继承进度',async()=>{
  const s=startOpening(await prepareSession(fieldsOfArle.create(()=>.1)),'arle-duet-advanced',()=>.1);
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
  assert.equal(reopened.activeSetupProfileId,'arle-duet-advanced');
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
  assert.deepEqual(roundFor(fresh).round.scores,[{},{}]);
  assert.equal(objectFor(fresh,'good',0).value,5);
  assert.ok(fresh.objects.every(o=>o.id!==taken.id));
});

test('完整九个半年：终局必须盘点，同分取假想下一半年的先手',()=>{
  const s=fieldsOfArle.create(()=>.1,{players:2});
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
