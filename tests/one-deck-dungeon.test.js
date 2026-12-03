import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {baseObject,deckEntries,drawFromDeck,replaceDeckEntries,setDeckFace,validateSession} from '../src/model.js';
import {loadGame} from '../src/game-registry.js';
import {snapCardOnto} from '../src/interactions.js';
import {createPlaySession,prepareSession,startOpening} from '../src/project-session.js';
import {oneDeckDungeonAssets} from '../src/games/one-deck-dungeon-assets.js';
import {createOneDeckDungeonSession,oneDeckDungeon} from '../src/games/one-deck-dungeon.js';
import {dungeonChallengeBoxes} from '../src/games/one-deck-dungeon-challenges.js';
import {doorRoles,dungeonAction,marker,pile,run} from '../src/games/one-deck-dungeon-flow.js';
import {dungeonMarkerCount} from '../src/games/one-deck-dungeon-markers.js';
import {dungeonCover} from '../src/games/one-deck-dungeon-table.js';

const seeded=(seed=1)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const fresh=(options)=>createOneDeckDungeonSession(seeded(),options);
const call=(s,action,arg)=>dungeonAction(s,`odd-${action}`,arg,[],seeded(78));
const time=(s,n)=>call(s,'time',`|${n}`);
const p=(s,role)=>pile(s,role);
const value=dungeonMarkerCount;
const empty=s=>{while(p(s,'draw').cards.length)time(s,Math.min(p(s,'draw').cards.length,30));};
const forest={dungeon:'odd-forest-dungeon-the-mudlands',hero:'odd-forest-hero-hunter'};

function legacyObjects(objects,{layout=2,floor=1,forest=false}={}){
  const s={objects},dungeon=p(s,'dungeon'),{oddRun}=dungeon;
  const old=dungeon.id===undefined?{type:'token',x:954,y:112,z:30,rotation:0,locked:false}:baseObject('token',954,112,30);
  const numeric=(key,value)=>({...old,...(old.id?{id:`${old.id}-${key}`}:{}),kind:`odd-${key}`,value});
  Object.assign(dungeon,{x:542,y:387,cards:[dungeon.oddDungeon+(floor>1?`-floor-${floor}`:'')]});
  delete dungeon.oddRun;delete dungeon.oddLayout;
  return [...objects.filter(o=>!o.assetId?.startsWith('odd-marker-')&&o.oddRole!=='reference-cover'),
    {...numeric('floor',floor),oddRun,oddLayout:layout},numeric('potion',1),numeric('wounds-1',0),
    ...(forest?[numeric('poison-1',0)]:[])];
}

function fight(s,door='1'){
  call(s,'start');call(s,'enter',door);
  if(run(s).phase==='revealed')call(s,'face');
  return p(s,'active').cards[0];
}

test('bundled components resolve and both editions contain 44 distinct cards with 22 marked for hybrid',async()=>{
  const ids=new Set(oneDeckDungeonAssets.map(a=>a.id));
  assert.equal(ids.size,oneDeckDungeonAssets.length);
  const markers=oneDeckDungeonAssets.filter(a=>a.group==='dungeon-marker');
  assert.equal(markers.length,5);
  assert.ok(markers.every(a=>a.type==='token'&&a.front===a.back));
  for(const edition of ['base','forest']){
    const cards=oneDeckDungeonAssets.filter(a=>a.setId===edition&&a.group==='encounter');
    assert.equal(cards.length,44);assert.equal(cards.filter(a=>a.mixed).length,22);
    assert.equal(oneDeckDungeonAssets.filter(a=>a.setId===edition&&a.group==='hero').length,5);
    assert.equal(oneDeckDungeonAssets.filter(a=>a.setId===edition&&a.group==='dungeon').length,5);
  }
  const urls=new Set(oneDeckDungeonAssets.flatMap(a=>[a.front,a.back]).filter(Boolean));
  await Promise.all([...urls].map(url=>access(new URL(`../public${url}`,import.meta.url))));
});

test('opening chooses the deck first and shows only compatible dungeon cards',()=>{
  const waiting=createPlaySession(fresh(),'example:one-deck-dungeon');
  const page=step=>oneDeckDungeon.openingFormHTML(waiting,step);
  assert.match(page(''),/aria-current="step"><span>遭遇牌库/);
  for(const deck of ['base','forest','mixed','random']){
    assert.ok(page('').includes(`data-opening-step="${deck}"`));
  }
  assert.match(page('base'),/凤凰之巢/);
  assert.doesNotMatch(page('base'),/data-opening-step="base:odd-forest-dungeon-/);
  assert.match(page('forest'),/aria-current="step"><span>地城/);
  assert.match(page('forest'),/data-opening-step="forest:odd-forest-dungeon-/);
  assert.doesNotMatch(page('forest'),/data-opening-step="forest:odd-(base|promo)-dungeon-/);
  assert.match(page('mixed'),/data-opening-step="mixed:odd-base-dungeon-/);
  assert.match(page('mixed'),/data-opening-step="mixed:odd-forest-dungeon-/);
  assert.match(page(`base:${forest.dungeon}`),/aria-current="step"><span>地城/);
  assert.throws(()=>oneDeckDungeon.configureOpening(waiting,new URLSearchParams({...forest,deck:'base'})),/搭配的地城/);
});

test('every random opening choice resolves once and can start a compatible game',()=>{
  const waiting=createPlaySession(fresh(),'example:one-deck-dungeon');
  const page=(step,random)=>oneDeckDungeon.openingFormHTML(waiting,step,random);
  const noDraw=()=>assert.fail('A confirmed choice should not be drawn again');
  assert.match(page('',noDraw),/随机牌库/);
  const dungeonPage=page('random',()=>.5);
  assert.match(dungeonPage,/重选遭遇牌库：暗影森林牌库/);
  assert.match(dungeonPage,/data-opening-step="forest:random"/);
  const heroPage=page('forest:random',()=>.99);
  const dungeon=heroPage.match(/name="dungeon" value="(odd-forest-dungeon-[^"]+)"/)?.[1];
  assert.ok(dungeon);
  assert.match(heroPage,/aria-current="step"><span>英雄/);
  assert.match(heroPage,/data-opening-step="forest" aria-label="重选地城/);
  assert.match(heroPage,/type="submit" name="hero" value="random"/);
  assert.match(page(`forest:${dungeon}`,noDraw),/aria-current="step"><span>英雄/);

  const form=new URLSearchParams({deck:'forest',dungeon,hero:'random'});
  const setup=oneDeckDungeon.configureOpening(waiting,form,()=>0);
  const started=startOpening(setup,undefined,seeded(2));
  assert.deepEqual(started.oddOptions,{deck:'matching',dungeon,hero:'odd-base-hero-rogue'});
  assert.equal(p(started,'dungeon').oddDungeon,dungeon);
  assert.deepEqual(p(started,'hero-1').cards,['odd-base-hero-rogue']);
  assert.equal(p(started,'draw').cards.length,44);
  assert.ok(p(started,'draw').cards.every(id=>started.assets.find(a=>a.id===id).setId==='forest'));
});

test('the built-in opening ends with the solo hero card and preserves the project and settings',async()=>{
  const game=await loadGame('one-deck-dungeon');assert.equal(game,oneDeckDungeon);
  const source=fresh(),waiting=createPlaySession(source,'example:one-deck-dungeon');
  assert.equal(waiting.awaitingOpening,true);assert.equal(waiting.objects.length,0);
  const form=new FormData();
  for(const [key,v] of Object.entries({...forest,deck:'mixed'}))form.set(key,v);
  const heroes=game.openingFormHTML(waiting,`mixed:${forest.dungeon}`);
  assert.match(heroes,/type="submit" name="hero" value="odd-forest-hero-hunter"/);
  assert.doesNotMatch(heroes,/队友|partner/);
  const setup=game.configureOpening(waiting,form),s=startOpening(setup,undefined,seeded(2));
  assert.equal(s.awaitingOpening,undefined);assert.equal(s.projectId,waiting.projectId);
  assert.equal(s.playOriginKey,'example:one-deck-dungeon');assert.deepEqual(s.settings,waiting.settings);
  assert.equal(p(s,'hero-1').faceUp,true);assert.equal(p(s,'hero-2'),undefined);
  assert.equal(p(s,'level').faceUp,true);assert.equal(dungeonCover(s).faceUp,false);
  assert.ok(s.objects.filter(o=>o.type==='token').every(o=>o.kind==='custom'&&o.assetId.startsWith('odd-marker-')));
  assert.ok(game.deckActions(s,p(s,'draw')).some(a=>a.action==='odd-start'));
  assert.equal(p(s,'draw').cards.length,44);
  const active=p(s,'draw').cards.map(id=>s.assets.find(a=>a.id===id));
  assert.equal(active.filter(a=>a.setId==='base'&&a.mixed).length,22);
  assert.equal(active.filter(a=>a.setId==='forest'&&a.mixed).length,22);
  assert.equal(s.objects.filter(o=>o.type==='die').length,30);
  assert.ok(p(s,'potion-start'));
  assert.notDeepEqual(p(s,'draw').cards,p(startOpening(setup,undefined,seeded(3)),'draw').cards);
  assert.ok(p(s,'hero-1').y>p(s,'active').y);
  assert.ok(p(s,'level').y>p(s,'active').y);
  const map=p(s,'dungeon'),encounter=p(s,'active'),stairs=p(s,'stairs'),campaign=p(s,'campaign'),reference=dungeonCover(s);
  assert.equal(map.y,encounter.y);
  assert.ok(map.x+map.width/2<encounter.x-encounter.width/2);
  assert.equal(reference.y,stairs.y);assert.equal(campaign.y,stairs.y);
  assert.ok(reference.x<stairs.x&&stairs.x<campaign.x);
  assert.equal(stairs.x-reference.x,campaign.x-stairs.x);
  assert.ok([stairs,campaign].every(o=>o.width===reference.width&&o.height===reference.height));
  assert.equal(reference.rotation,0);
  assert.ok(s.objects.filter(o=>o.type==='die').every(o=>o.x<p(s,'door-1').x));
});

test('start and explore deal down, fleeing preserves the door, and re-entering forces the encounter',()=>{
  const s=fresh(),opening=[...p(s,'draw').cards];
  assert.throws(()=>call(s,'explore'),/当前阶段/);
  call(s,'start');
  assert.deepEqual(p(s,'discard').cards,opening.slice(-2).reverse());
  assert.ok(deckEntries(p(s,'discard')).every(c=>c.faceUp));
  call(s,'explore');
  assert.equal(run(s).phase,'between');
  assert.deepEqual(doorRoles.map(role=>p(s,role).cards[0]),opening.slice(-6,-2).reverse());
  assert.ok(doorRoles.every(role=>!p(s,role).faceUp));
  call(s,'start');assert.throws(()=>call(s,'explore'),/已满/);
  call(s,'enter','1');assert.equal(run(s).phase,'revealed');
  call(s,'flee');assert.ok(p(s,'door-1').faceUp);assert.equal(p(s,'door-1').cards.length,1);
  const found=fight(s);
  assert.equal(found,opening.at(-3));assert.equal(p(s,'door-1').cards.length,0);
  assert.throws(()=>call(s,'flee'),/当前阶段/);
  call(s,'loot','xp');assert.deepEqual(p(s,'xp').cards,[found]);assert.equal(run(s).phase,'between');
});

test('Minotaur uses three slots; exploration never draws a stairs card or charges time for unfilled slots',()=>{
  const s=fresh({dungeon:'odd-base-dungeon-minotaurs-maze'});
  call(s,'start');call(s,'explore');
  assert.deepEqual(doorRoles.map(role=>p(s,role).cards.length),[1,1,1,0]);
  call(s,'start');assert.throws(()=>call(s,'enter','4'),/没有可进入/);
  const late=fresh();time(late,30);time(late,11);
  call(late,'start');assert.equal(p(late,'draw').cards.length,1);
  call(late,'explore');assert.equal(p(late,'draw').cards.length,0);
  assert.deepEqual(doorRoles.map(role=>p(late,role).cards.length),[1,0,0,0]);
  assert.equal(value(late,'stairs'),0);assert.equal(run(late).phase,'between');
});

test('only unfunded time adds stairs marks and applies damage directly to the hero',()=>{
  const solo=fresh();time(solo,30);time(solo,12);call(solo,'start');
  assert.equal(value(solo,'stairs'),0);assert.ok(run(solo).immediateDescent);
  call(solo,'recycle');assert.equal(p(solo,'draw').cards.length,44);
  const s=fresh(forest);call(s,'start');call(s,'explore');time(s,30);time(s,7);
  call(s,'start');assert.equal(value(s,'stairs'),1);assert.ok(run(s).immediateDescent);
  time(s,5);assert.equal(value(s,'stairs'),0);assert.equal(value(s,'wounds-1'),2);
  call(s,'recycle');assert.equal(value(s,'stairs'),0);
});

test('recycling conserves the physical cover, loot and printed dungeon face after JSON restoration',async()=>{
  let s=fresh();
  call(s,'start');call(s,'explore');
  const retained=fight(s);call(s,'loot','item-1');
  s=await prepareSession(JSON.parse(JSON.stringify(s)));
  const dungeon=p(s,'dungeon'),cover=dungeonCover(s),initialY=cover.y;
  for(let i=0;i<2;i++){
    empty(s);call(s,'recycle');
    assert.deepEqual(p(s,'item-1').cards,[retained]);
    assert.equal(dungeon.cards[0],`${s.oddOptions.dungeon}-table`);
    assert.equal(dungeon.faceUp,true);
    assert.equal(cover.y,initialY);
    assert.equal(p(s,'draw').cards.length,43);
    assert.ok(doorRoles.every(role=>!p(s,role).cards.length));
    assert.ok(!p(s,'draw').cards.includes(retained));
    assert.equal(value(s,'stairs'),0);
  }
  assert.throws(()=>call(s,'result','won'),/首领面/);
  setDeckFace(dungeon,false);
  assert.throws(()=>call(s,'start'),/首领面/);
  call(s,'result','won');assert.equal(run(s).phase,'won');validateSession(s);
});

test('upgrading and potion loot use real piles; blocked actions leave these piles alone',()=>{
  const s=fresh(forest);
  assert.throws(()=>call(s,'level'),/只可在遭遇后升级/);
  call(s,'start');call(s,'explore');
  const reward=fight(s);p(s,'potion-loot').locked=true;
  assert.throws(()=>call(s,'loot','potion-loot'),/解锁/);
  assert.deepEqual(p(s,'active').cards,[reward]);assert.equal(value(s,'potion'),1);
  p(s,'potion-loot').locked=false;call(s,'loot','potion-loot');
  assert.deepEqual(p(s,'potion-loot').cards,[reward]);assert.equal(value(s,'potion'),2);
  call(s,'level');assert.equal(value(s,'potion'),3);
  assert.deepEqual(p(s,'old-level').cards,['odd-level-1']);assert.equal(p(s,'old-level').faceUp,true);
  assert.equal(p(s,'level').cards.at(-1),'odd-level-2');assert.equal(p(s,'level').faceUp,true);
  replaceDeckEntries(p(s,'active'),[]);validateSession(s);
});

test('dragging a real encounter onto card edges resolves loot without covering the hero or level',()=>{
  const s=fresh();call(s,'start');call(s,'explore');
  const active=p(s,'active'),hero=p(s,'hero-1'),level=p(s,'level');
  function move(role,x,y){
    const door=doorRoles.find(role=>p(s,role).cards.length).slice(-1);
    const reward=fight(s,door),card=drawFromDeck(s,active,undefined,active);
    const missed=oneDeckDungeon.cardDropIntent(s,card,{source:active,x:100,y:500});
    assert.equal(missed.target,active);missed.commit();
    assert.equal(run(s).phase,'encounter');assert.deepEqual(active.cards,[reward]);
    const retry=drawFromDeck(s,active,undefined,active);
    const intent=oneDeckDungeon.cardDropIntent(s,retry,{source:active,x,y});
    assert.equal(intent.target,p(s,role));intent.commit();
    assert.ok(!s.objects.includes(retry));assert.deepEqual(active.cards,[]);
    assert.equal(run(s).phase,'between');assert.equal(run(s).canLevel,true);
    assert.deepEqual(deckEntries(p(s,role)).at(-1),{assetId:reward,faceUp:true});
  }
  move('item-1',hero.x,hero.y);
  move('skill-1',hero.x,hero.y+hero.height/2+12);
  move('xp',level.x,level.y);
  move('potion-loot',level.x,level.y+level.height/2+12);
  assert.equal(value(s,'potion'),2);
  assert.equal(hero.cards.length,1);assert.equal(level.cards.length,4);
  const xp=p(s,'xp'),spent=p(s,'spent-xp'),card=drawFromDeck(s,xp,undefined,xp);
  assert.equal(xp.rotation,90);
  assert.equal(xp.y,p(s,'level').y);
  const exposedEdge=xp.x+xp.height/2-(p(s,'level').x+p(s,'level').width/2);
  assert.equal(exposedEdge,oneDeckDungeon.deckSpread(s,xp).step);
  assert.ok(exposedEdge>0&&exposedEdge<xp.height*.12);
  const payment=oneDeckDungeon.cardDropIntent(s,card,{source:xp,x:spent.x,y:spent.y});
  assert.equal(payment.target,spent);assert.ok(snapCardOnto(s,card,payment.target));
  assert.deepEqual(spent.cards,[card.assetId]);
  validateSession(s);
});

test('saved horizontal experience piles turn upright without changing IDs, order or faces',async()=>{
  const s=fresh(),xp=p(s,'xp'),level=p(s,'level');
  Object.assign(xp,{x:1024,y:642,width:190,height:135,rotation:0,z:3});
  const cards=[{assetId:'odd-base-encounter-01',faceUp:false},{assetId:'odd-base-encounter-17',faceUp:true}];
  replaceDeckEntries(xp,cards);
  const setupXP=s.initialSetup.objects.find(o=>o.oddRole==='xp');
  Object.assign(setupXP,{x:1024,y:642,width:190,height:135,rotation:0,z:3});
  s.objects=legacyObjects(s.objects);
  s.initialSetup.objects=legacyObjects(s.initialSetup.objects);
  const saved=await prepareSession(s),migrated=p(saved,'xp');
  assert.equal(migrated.id,xp.id);
  assert.equal(migrated.rotation,90);
  assert.equal(saved.initialSetup.objects.find(o=>o.oddRole==='xp').rotation,90);
  assert.deepEqual(deckEntries(migrated),cards);
  assert.deepEqual(p(saved,'level'),level);
  assert.deepEqual(await prepareSession(saved),saved);
});

test('old item piles retain their cards and line up with the hero stat rows',async()=>{
  const s=fresh(),items=p(s,'item-1');
  Object.assign(items,{x:548,y:655,width:190,height:135});
  const cards=[{assetId:'odd-base-encounter-01',faceUp:true},{assetId:'odd-forest-encounter-16',faceUp:true}];
  replaceDeckEntries(items,cards);
  s.objects=legacyObjects(s.objects);
  const saved=await prepareSession(s),hero=p(saved,'hero-1'),updated=p(saved,'item-1');
  assert.equal(updated.id,items.id);
  assert.deepEqual(deckEntries(updated),cards);
  const exposed=hero.x-hero.width/2-(updated.x-updated.width/2);
  assert.equal(exposed,oneDeckDungeon.deckSpread(saved,updated).step);
  const rowY=(o,ratio)=>o.y+o.height*(ratio-.5);
  for(const [heroLine,itemLine] of [[.108,.158],[.186,.304],[.26,.449],[.338,.595],[.411,.735]]){
    assert.ok(Math.abs(rowY(hero,heroLine)-rowY(updated,itemLine))<1);
  }
});

test('old co-op saves keep progress, merge earned loot and restore the floor with a physical cover',async()=>{
  const legacy=fresh(forest);
  call(legacy,'start');call(legacy,'explore');
  const item=fight(legacy);call(legacy,'loot','item-1');
  const other=fight(legacy,'2');call(legacy,'loot','skill-1');
  const hero=p(legacy,'hero-1'),level=p(legacy,'level'),skill=p(legacy,'skill-1'),itemPile=p(legacy,'item-1');
  legacy.objects=legacyObjects(legacy.objects,{layout:1,floor:2,forest:true});
  setDeckFace(hero,false);setDeckFace(level,false);
  Object.assign(hero,{x:565,y:946});Object.assign(level,{x:137,y:689});
  legacy.oddOptions.partner='odd-base-hero-warrior';
  legacy.objects.push({...hero,...baseObject('deck',1080,946),oddRole:'hero-2',setupKey:'odd-hero-2',cards:['odd-base-hero-warrior']},
    {...skill,...baseObject('deck',1360,946),oddRole:'skill-2',setupKey:'odd-skill-2'},
    {...marker(legacy,'wounds-1'),...baseObject('token',171,574),kind:'odd-pending',value:1});
  replaceDeckEntries(skill,[]);
  const s=await prepareSession(legacy);
  assert.equal(p(s,'hero-2'),undefined);assert.equal(p(s,'skill-2'),undefined);
  assert.equal(p(s,'hero-1').id,hero.id);assert.equal(p(s,'hero-1').faceUp,true);assert.equal(p(s,'level').faceUp,true);
  assert.deepEqual(p(s,'item-1').cards,[item]);assert.deepEqual(p(s,'skill-1').cards,[other]);
  assert.equal(p(s,'item-1').id,itemPile.id);assert.equal(value(s,'wounds-1'),1);
  assert.equal(marker(s,'floor'),undefined);assert.equal(run(s).phase,'between');
  assert.ok(dungeonCover(s).y>dungeonCover(fresh()).y);
  assert.notEqual(p(s,'level').x,137);assert.deepEqual(await prepareSession(s),s);
});

test('the previous stock layout moves cards and placed dice without losing the covered floor',async()=>{
  const s=fresh(),map=p(s,'dungeon'),active=p(s,'active'),cover=dungeonCover(s);
  Object.assign(map,{x:354,y:412,oddLayout:2});
  Object.assign(active,{x:879,y:387});
  Object.assign(cover,{x:map.x,y:map.y+map.height*.247+363/2,width:252,height:363,rotation:0});
  const die=s.objects.find(o=>o.type==='die');
  Object.assign(die,{x:active.x+53,y:active.y+21,value:4});
  const potion=s.objects.find(o=>o.assetId==='odd-marker-potion'&&o.x!==83);
  potion.x=1024;
  replaceDeckEntries(active,[{assetId:'odd-base-encounter-17',faceUp:true}]);

  const saved=await prepareSession(s),nextMap=p(saved,'dungeon'),nextActive=p(saved,'active'),nextCover=dungeonCover(saved);
  const placed=saved.objects.find(o=>o.id===die.id);
  assert.equal(nextMap.y,nextActive.y);
  assert.deepEqual(deckEntries(nextActive),deckEntries(active));
  assert.deepEqual([placed.x-nextActive.x,placed.y-nextActive.y,placed.value],[53,21,4]);
  assert.equal(nextCover.id,cover.id);assert.equal(nextCover.rotation,90);
  assert.ok(Math.abs(nextCover.y-nextCover.width/2-(nextMap.y+nextMap.height*.247))<.01);
  const parked=saved.initialSetup.objects.find(o=>o.oddRole==='reference-cover');
  const placedPotion=saved.objects.find(o=>o.id===potion.id);
  assert.ok(placedPotion.x+placedPotion.width/2<parked.x-parked.width/2);
  assert.deepEqual(await prepareSession(saved),saved);
});

test('saved support cards adopt a shared size while a deployed cover keeps its placement',async()=>{
  const s=fresh(),map=p(s,'dungeon'),stairs=p(s,'stairs'),campaign=p(s,'campaign'),cover=dungeonCover(s);
  map.oddLayout=3;
  Object.assign(stairs,{x:1268,width:99,height:143});
  Object.assign(campaign,{x:1404,width:76,height:109});
  Object.assign(cover,{x:1094,width:175,height:252});
  const saved=await prepareSession(s),reference=dungeonCover(saved);
  assert.equal(reference.id,cover.id);
  for(const role of ['stairs','campaign']){
    const card=p(saved,role);
    assert.deepEqual([card.y,card.width,card.height],[reference.y,reference.width,reference.height]);
  }

  Object.assign(cover,{x:map.x,y:map.y+map.height*.247+cover.width/2,rotation:90});
  assert.deepEqual(dungeonCover(await prepareSession(s)),cover);
});

test('challenge boxes align dice in the rat encounter, leave occupied slots alone, and preserve rolls',()=>{
  const s=fresh(),active=p(s,'active'),[pink,yellow,second,extra]=s.objects.filter(o=>o.type==='die');
  replaceDeckEntries(active,[{assetId:'odd-base-encounter-17',faceUp:true}]);
  const near=(die,x,y)=>Object.assign(die,{x:active.x+active.width*(x/100-.5),y:active.y+active.height*(y/100-.5)});
  const align=die=>oneDeckDungeon.dicePlacement(s,die);
  near(pink,94,41);
  const pinkSlot=align(pink);
  assert.equal(pinkSlot.kind,'dice');
  assert.ok(Math.abs(pinkSlot.x-(active.x+active.width*.4))<.01);
  Object.assign(pink,pinkSlot);
  near(extra,89,42);
  assert.equal(align(extra),undefined);
  near(yellow,60,42);
  const left=align(yellow);
  Object.assign(yellow,left);
  near(second,60,42);
  const right=align(second);
  assert.ok(right.x>left.x);assert.equal(right.y,left.y);
  Object.assign(second,right);
  near(extra,60,42);
  assert.equal(align(extra),undefined);
  near(extra,35,55);
  assert.equal(align(extra),undefined);
  assert.ok([pink,yellow,second].every(die=>die.value===1));
  setDeckFace(active,false);near(extra,90,63);
  assert.equal(align(extra),undefined);
});

test('all challenge faces have bounded boxes and covered floors only take dice after the cover moves',()=>{
  for(const a of oneDeckDungeonAssets.filter(a=>['encounter','dungeon','dungeon-floor','dungeon-table'].includes(a.group))){
    const faces=['dungeon','dungeon-table'].includes(a.group)?[true,false]:[true];
    for(const face of faces){
      const boxes=dungeonChallengeBoxes(a.id,face);assert.ok(boxes.length);
      assert.ok(boxes.every(box=>box.left>=0&&box.right<=100&&box.right>box.left&&
        box.top>=0&&box.bottom<=100&&box.bottom>box.top));
    }
  }
  const s=fresh(),map=p(s,'dungeon'),die=s.objects.find(o=>o.type==='die');
  const cover=dungeonCover(s),near=(x,y)=>Object.assign(die,{x:map.x+(x/100-.5)*map.width,y:map.y+(y/100-.5)*map.height});
  const home={x:cover.x,y:cover.y,width:cover.width,height:cover.height};
  const placeCover=(x,y)=>{
    Object.assign(cover,{x,y});
    const {placement:{x:nextX,y:nextY,rotation,width,height}}=oneDeckDungeon.cardDropIntent(s,cover,{x,y});
    Object.assign(cover,{x:nextX,y:nextY,rotation,width:width??cover.width,height:height??cover.height});
  };
  near(13,64);assert.ok(oneDeckDungeon.dicePlacement(s,die));
  placeCover(map.x+20,map.y+map.height/4);
  assert.equal(cover.x,map.x);assert.equal(cover.rotation,90);
  assert.equal(cover.height,map.width);
  near(13,64);assert.equal(oneDeckDungeon.dicePlacement(s,die),undefined);
  placeCover(cover.x,cover.y+map.height*.215);
  assert.ok(oneDeckDungeon.dicePlacement(s,die));
  near(13,84);assert.equal(oneDeckDungeon.dicePlacement(s,die),undefined);
  placeCover(cover.x,cover.y+map.height*.218);
  assert.ok(oneDeckDungeon.dicePlacement(s,die));
  placeCover(home.x+9,home.y-10);
  assert.deepEqual([cover.x,cover.y,cover.width,cover.height,cover.rotation],[home.x,home.y,home.width,home.height,0]);
  map.rotation=90;
  const drop=(x,y)=>{
    Object.assign(die,{x:map.x-(y/100-.5)*map.height,y:map.y+(x/100-.5)*map.width});
    return oneDeckDungeon.dicePlacement(s,die);
  };
  const firstFloor=drop(12,41);
  assert.equal(firstFloor.rotation,90);
  assert.ok(Math.abs(firstFloor.x-(map.x+.0755*map.height))<.01);
  assert.ok(drop(13,84));
  setDeckFace(map,false);
  assert.ok(drop(61,22));
  assert.equal(drop(13,42),undefined);
});
