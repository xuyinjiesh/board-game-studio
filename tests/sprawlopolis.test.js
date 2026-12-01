import test from 'node:test';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {loadGame} from '../src/game-registry.js';
import {adjustTokenValue,baseObject,canMoveObject,captureSetup,drawFromDeck,flipTopCard} from '../src/model.js';
import {cardDropPlan} from '../src/interactions.js';
import {createProject,prepareSession,startOpening} from '../src/project-session.js';
import {createSprawlopolisSession,sprawlopolis,sprawlopolisPlacement} from '../src/games/sprawlopolis.js';

const cards=s=>s.objects.filter(o=>o.type==='card');
const deck=s=>s.objects.find(o=>o.type==='deck');
const idsOnTable=s=>[...cards(s).map(o=>o.assetId),...deck(s).cards].sort();
const assetIds=s=>s.assets.map(a=>a.id).sort();

test('all 18 original duplex cards are provided at their printed proportions',async()=>{
  const s=createSprawlopolisSession(()=>.5);
  assert.equal(s.assets.length,18);
  for(const {type,front,back,width,height} of s.assets){
    assert.equal(type,'card');assert.equal(width/height,800/575);
    for(const p of [front,back])assert.ok((await stat(new URL('../public'+p,import.meta.url))).size>0);
  }
});

test('solo opens a free table with unlocked pieces and no automated actions or panels',()=>{
  const s=createSprawlopolisSession(()=>.5);
  assert.equal(s.meta.players,'1 人');assert.equal(cards(s).length,7);
  assert.equal(cards(s).filter(o=>!o.faceUp).length,3);
  assert.ok(cards(s).every(o=>canMoveObject(o)&&!o.handId));
  assert.ok(canMoveObject(deck(s)));assert.ok(deck(s).faceUp);assert.equal(deck(s).cards.length,11);
  assert.deepEqual(idsOnTable(s),assetIds(s));
  for(const prop of ['toolbar','act','tableDropPlan','commitTableDrop','playSummary','score','rotationStep'])assert.equal(sprawlopolis[prop],undefined);
});

test('ordinary pile actions flip and draw a card; card alignment does not refill or change other pieces',()=>{
  const s=createSprawlopolisSession(()=>.5),pile=deck(s),top=pile.cards.at(-1);
  assert.ok(flipTopCard(pile));
  const drawn=drawFromDeck(s,pile,undefined,{x:580,y:413});
  assert.equal(drawn.assetId,top);assert.equal(drawn.faceUp,false);
  const original=structuredClone(s),{placement}=cardDropPlan(s,drawn,[drawn.id],{placementFor:sprawlopolisPlacement});
  assert.ok(placement);assert.deepEqual(s,original);
  Object.assign(drawn,{x:placement.x,y:placement.y,rotation:placement.rotation});
  assert.equal(pile.cards.length,10);assert.equal(drawn.faceUp,false);assert.equal(drawn.locked,false);assert.deepEqual(idsOnTable(s),assetIds(s));
});

test('aligns overlap and edge positions to the target’s block grid on either face and after rotation',()=>{
  const s=createSprawlopolisSession(()=>.5),[a,b]=cards(s);
  s.objects=[a,b];Object.assign(a,{x:600,y:400,rotation:180});
  Object.assign(b,{x:502,y:473,rotation:0});
  const p=sprawlopolisPlacement(s,b);
  assert.ok(p);assert.ok(Math.abs(p.x-500)<.001);assert.ok(Math.abs(p.y-471.875)<.001);assert.equal(p.rotation,0);
  Object.assign(b,{x:799,y:403,rotation:180});
  const q=sprawlopolisPlacement(s,b);
  assert.ok(q);assert.ok(Math.abs(q.x-800)<.001);assert.ok(Math.abs(q.y-400)<.001);
  Object.assign(b,{x:400,y:543,rotation:0});
  assert.ok(sprawlopolisPlacement(s,b)); // Alignment is not a placement-rule check.
});

test('nearby cards snap even when dragged loosely between block edges',()=>{
  const s=createSprawlopolisSession(()=>.5),[a,b]=cards(s);
  s.objects=[a,b];
  Object.assign(b,{x:a.x+124,y:a.y+90});
  const p=sprawlopolisPlacement(s,b);
  assert.deepEqual([p.x,p.y],[a.x+100,a.y+71.875]);
  Object.assign(b,{x:a.x+225,y:a.y+18});
  const q=sprawlopolisPlacement(s,b);
  assert.deepEqual([q.x,q.y],[a.x+200,a.y]);
});

test('free space and disabled alignment leave the exact pose untouched',()=>{
  const s=createSprawlopolisSession(()=>.5),[a,b]=cards(s);
  s.objects=[a,b];Object.assign(b,{x:1234,y:732,rotation:90});
  const before=structuredClone(s);
  assert.equal(sprawlopolisPlacement(s,b),null);
  sprawlopolis.onDrop(s,b);assert.deepEqual(s,before);
  Object.assign(b,{x:a.x+2,y:a.y+3,rotation:0});
  s.settings.snap=false;assert.equal(sprawlopolisPlacement(s,b),null);
});

test('the manual score marker saves only changes made by the player',async()=>{
  const s=createSprawlopolisSession(()=>.5),marker=s.objects.find(o=>o.type==='token');
  assert.equal(marker.value,0);assert.ok(adjustTokenValue(s,marker,-1));
  const restored=await prepareSession(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.objects.find(o=>o.type==='token').value,-1);
});

test('the default score marker moves to the right without changing its value or custom positions',async()=>{
  const s=createSprawlopolisSession(()=>.5),marker=s.objects.find(o=>o.type==='token');
  const right=marker.x;
  assert.ok(right>Math.max(...cards(s).map(o=>o.x)));
  Object.assign(marker,{x:112,y:92,value:12});
  let restored=(await prepareSession(s)).objects.find(o=>o.type==='token');
  assert.equal(restored.x,right);assert.equal(restored.value,12);
  marker.x=300;
  restored=(await prepareSession(s)).objects.find(o=>o.type==='token');
  assert.equal(restored.x,300);
});

test('the opening leaves room above and below the central city and updates untouched layouts only',async()=>{
  const s=createSprawlopolisSession(()=>.5),[...row]=cards(s),marker=s.objects.find(o=>o.type==='token');
  const fresh=row.map(o=>[o.x,o.y]);
  assert.ok(row[6].y-row[0].y>=400);assert.ok(deck(s).y-row[6].y>=400);
  assert.equal(marker.y,row[0].y);
  for(let i=0;i<3;i++)Object.assign(row[i],{x:260+i*220,y:92});
  for(let i=0;i<3;i++)Object.assign(row[3+i],{x:370+i*220,y:575});
  Object.assign(row[6],{x:480,y:335});Object.assign(deck(s),{x:150,y:575});
  assert.deepEqual(cards(await prepareSession(s)).map(o=>[o.x,o.y]),fresh);
  row[6].x=490;
  assert.equal(cards(await prepareSession(s))[6].x,490);
});

test('registered game restarts with one shuffled opening and no player chooser',async()=>{
  assert.equal(await loadGame('sprawlopolis'),sprawlopolis);
  const s=createProject('sprawlopolis');assert.equal(s.setupProfiles,undefined);
  const a=startOpening(s,undefined,()=>0),b=startOpening(s,undefined,()=>.99);
  assert.notDeepEqual(cards(a).map(o=>o.assetId),cards(b).map(o=>o.assetId));
  assert.deepEqual(idsOnTable(a),assetIds(a));
});

test('saved guided tables unlock existing cards and pile without changing their position, face or order',async()=>{
  const s=createSprawlopolisSession(()=>.5),[goal]=cards(s),pile=deck(s);
  Object.assign(goal,{spRole:'goal',locked:true,snapCards:false});
  Object.assign(pile,{spRole:'supply',locked:true,fixedPosition:true,maxCards:18});
  s.initialSetup=captureSetup(s,{randomizeCards:true});
  const restored=await prepareSession(s);
  for(const old of [goal,pile]){
    const piece=restored.objects.find(o=>o.id===old.id);
    assert.ok(canMoveObject(piece));assert.equal(piece.spRole,undefined);
    for(const prop of ['x','y','z','faceUp','rotation','cards'])assert.deepEqual(piece[prop],old[prop]);
  }
  assert.equal(restored.objects.filter(o=>o.type==='token').length,1);
  assert.ok(restored.initialSetup.objects.every(o=>!o.locked));
});

test('legacy side-panel saves become native free tables without losing goals, city or any cards',async()=>{
  const s=createSprawlopolisSession(()=>.5),oldBoard='sp-city-board';
  s.assets.push({id:oldBoard,type:'board',name:'旧版城区',front:'/assets/sprawlopolis/canvas.webp',width:1000,height:740});
  s.objects=[{...baseObject('board',500,370),assetId:oldBoard,spRound:{goals:[1,2,3],hands:[[5],[6,7,8]],active:1,
    deck:[11,12,13,14,15,16,17,18,9],placed:[{id:10,x:0,y:0,turned:false},{id:4,x:-1,y:1,turned:true}]}}];
  s.initialSetup=captureSetup(s);s.setupProfiles=[{id:'sp-2',name:'旧双人',setup:s.initialSetup}];s.activeSetupProfileId='sp-2';
  const restored=await prepareSession(s);
  assert.equal(restored.setupProfiles,undefined);assert.deepEqual(idsOnTable(restored),assetIds(restored));
  assert.deepEqual(cards(restored).filter(o=>!o.faceUp).map(o=>o.assetId),['sp-1','sp-2','sp-3']);
  const [first,second]=cards(restored).slice(-2);
  assert.deepEqual([first.assetId,second.assetId,second.x-first.x,second.y-first.y,second.rotation],['sp-10','sp-4',-100,71.875,180]);
  assert.ok(restored.objects.every(o=>canMoveObject(o)));assert.equal(restored.initialSetup.randomizeCards,true);
});
