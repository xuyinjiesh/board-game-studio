import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {deckEntries,replaceDeckEntries,validateSession} from '../src/model.js';
import {loadGame} from '../src/game-registry.js';
import {createPlaySession,prepareSession,startOpening} from '../src/project-session.js';
import {oneDeckDungeonAssets} from '../src/games/one-deck-dungeon-assets.js';
import {createOneDeckDungeonSession,oneDeckDungeon} from '../src/games/one-deck-dungeon.js';
import {doorRoles,dungeonAction,marker,pile,run} from '../src/games/one-deck-dungeon-flow.js';

const seeded=(seed=1)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const fresh=(options)=>createOneDeckDungeonSession(seeded(),options);
const call=(s,action,arg)=>dungeonAction(s,`odd-${action}`,arg,[],seeded(78));
const time=(s,n)=>call(s,'time',`|${n}`);
const p=(s,role)=>pile(s,role);
const value=(s,key)=>marker(s,key)?.value;
const empty=s=>{while(p(s,'draw').cards.length)time(s,Math.min(p(s,'draw').cards.length,30));};
const forest={dungeon:'odd-forest-dungeon-the-mudlands',hero:'odd-forest-hero-hunter'};
const dual={...forest,partner:'odd-base-hero-warrior'};

function fight(s,door='1'){
  call(s,'start');call(s,'enter',door);
  if(run(s).phase==='revealed')call(s,'face');
  return p(s,'active').cards[0];
}

test('bundled components resolve and both editions contain 44 distinct cards with 22 marked for hybrid',async()=>{
  const ids=new Set(oneDeckDungeonAssets.map(a=>a.id));
  assert.equal(ids.size,oneDeckDungeonAssets.length);
  for(const edition of ['base','forest']){
    const cards=oneDeckDungeonAssets.filter(a=>a.setId===edition&&a.group==='encounter');
    assert.equal(cards.length,44);assert.equal(cards.filter(a=>a.mixed).length,22);
    assert.equal(oneDeckDungeonAssets.filter(a=>a.setId===edition&&a.group==='hero').length,5);
    assert.equal(oneDeckDungeonAssets.filter(a=>a.setId===edition&&a.group==='dungeon').length,5);
  }
  const urls=new Set(oneDeckDungeonAssets.flatMap(a=>[a.front,a.back]).filter(Boolean));
  await Promise.all([...urls].map(url=>access(new URL(`../public${url}`,import.meta.url))));
});

test('the registry loads it; built-in opening form applies deck, hero, partner and preserves settings',async()=>{
  const game=await loadGame('one-deck-dungeon');assert.equal(game,oneDeckDungeon);
  const source=fresh(),waiting=createPlaySession(source,'example:one-deck-dungeon');
  assert.equal(waiting.awaitingOpening,true);assert.equal(waiting.objects.length,0);
  const form=new FormData();
  for(const [key,v] of Object.entries({...dual,deck:'mixed'}))form.set(key,v);
  const setup=game.configureOpening(waiting,form),s=startOpening(setup,undefined,seeded(2));
  assert.equal(s.awaitingOpening,undefined);assert.equal(s.projectId,waiting.projectId);
  assert.equal(s.playOriginKey,'example:one-deck-dungeon');assert.deepEqual(s.settings,waiting.settings);
  assert.equal(p(s,'hero-1').faceUp,false);assert.equal(p(s,'hero-2').faceUp,false);
  assert.equal(p(s,'level').faceUp,false);assert.equal(p(s,'reference').faceUp,false);
  assert.equal(p(s,'draw').cards.length,44);
  const active=p(s,'draw').cards.map(id=>s.assets.find(a=>a.id===id));
  assert.equal(active.filter(a=>a.setId==='base'&&a.mixed).length,22);
  assert.equal(active.filter(a=>a.setId==='forest'&&a.mixed).length,22);
  assert.equal(s.objects.filter(o=>o.type==='die').length,30);
  assert.ok(p(s,'potion-start'));
  assert.notDeepEqual(p(s,'draw').cards,p(startOpening(setup,undefined,seeded(3)),'draw').cards);
  assert.throws(()=>fresh({...dual,partner:dual.hero}),/不能重复/);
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

test('only unfunded time adds stairs marks; co-op assigns damage before continuing',()=>{
  const solo=fresh();time(solo,30);time(solo,12);call(solo,'start');
  assert.equal(value(solo,'stairs'),0);assert.ok(run(solo).immediateDescent);
  call(solo,'descend');assert.equal(value(solo,'floor'),2);
  const s=fresh(dual);call(s,'start');call(s,'explore');time(s,30);time(s,7);
  call(s,'start');assert.equal(value(s,'stairs'),1);assert.ok(run(s).immediateDescent);
  time(s,5);assert.equal(value(s,'stairs'),0);assert.equal(value(s,'pending'),2);
  assert.throws(()=>call(s,'descend'),/先分配/);
  call(s,'assign','2');call(s,'assign','1');assert.equal(value(s,'pending'),0);
  assert.equal(value(s,'wounds-1'),1);assert.equal(value(s,'wounds-2'),1);
  call(s,'descend');assert.equal(value(s,'floor'),2);
});

test('progress survives JSON restoration and only available encounters recycle on the two lower floors',async()=>{
  let s=fresh();
  call(s,'start');call(s,'explore');
  const retained=fight(s);call(s,'loot','item-1');
  s=await prepareSession(JSON.parse(JSON.stringify(s)));
  const dungeon=s.assets.find(a=>a.id===s.oddOptions.dungeon);
  for(let floor=2;floor<=4;floor++){
    empty(s);call(s,'descend');assert.equal(value(s,'floor'),floor);
    assert.deepEqual(p(s,'item-1').cards,[retained]);
    assert.equal(p(s,'dungeon').cards[0],floor===4?dungeon.id:dungeon.floorIds[floor-1]);
    assert.equal(p(s,'dungeon').faceUp,floor<4);
    assert.equal(p(s,'draw').cards.length,floor<4?43:0);
    assert.ok(doorRoles.every(role=>!p(s,role).cards.length));
    assert.ok(!p(s,'draw').cards.includes(retained));
    assert.equal(value(s,'stairs'),0);
  }
  assert.equal(p(s,'stairs').faceUp,false);assert.equal(run(s).phase,'boss');
  assert.throws(()=>call(s,'start'),/当前阶段/);
  call(s,'adjust','boss:1');assert.equal(value(s,'boss'),1);
  call(s,'result','won');assert.equal(run(s).phase,'won');validateSession(s);
});

test('upgrading and potion loot use real piles; blocked actions leave these piles alone',()=>{
  const s=fresh(dual);
  assert.throws(()=>call(s,'level'),/只可在遭遇后升级/);
  call(s,'start');call(s,'explore');
  const reward=fight(s);p(s,'potion-loot').locked=true;
  assert.throws(()=>call(s,'loot','potion-loot'),/解锁/);
  assert.deepEqual(p(s,'active').cards,[reward]);assert.equal(value(s,'potion'),1);
  p(s,'potion-loot').locked=false;call(s,'loot','potion-loot');
  assert.deepEqual(p(s,'potion-loot').cards,[reward]);assert.equal(value(s,'potion'),2);
  call(s,'level');assert.equal(value(s,'potion'),3);
  assert.deepEqual(p(s,'old-level').cards,['odd-level-1']);assert.equal(p(s,'old-level').faceUp,false);
  assert.equal(p(s,'level').cards.at(-1),'odd-level-2');assert.equal(p(s,'level').faceUp,false);
  replaceDeckEntries(p(s,'active'),[]);validateSession(s);
});
