import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {adjustTokenValue,canMoveObject,deckEntries,drawFromDeck,validateSession} from '../src/model.js';
import {loadGame} from '../src/game-registry.js';
import {prepareSession,startOpening} from '../src/project-session.js';
import {pocketPokemonAssets} from '../src/games/pocket-pokemon-assets.js';
import {createPocketPokemonSession,pocketPokemon,pocketPokemonRun} from '../src/games/pocket-pokemon.js';
import {snapCardOnto} from '../src/interactions.js';
import {pocketOptions} from '../src/games/pocket-pokemon-rules.js';

const random=()=>.5;
const obj=(s,role)=>s.objects.find(o=>o.ppRole===role);

test('original Chinese assets are complete, unique and stored at portable web paths',async()=>{
  const counts={town:8,safari:8,event:9,pokemon:6,tracker:3,item:10,marker:1};
  assert.equal(new Set(pocketPokemonAssets.map(a=>a.id)).size,45);
  for(const [group,count] of Object.entries(counts))assert.equal(pocketPokemonAssets.filter(a=>a.group===group).length,count);
  const paths=new Set(pocketPokemonAssets.flatMap(a=>[a.front,a.back]));
  assert.equal(paths.size,54);
  for(const path of paths){assert.match(path,/^\/assets\/pocket-pokemon\/[a-z0-9-]+\.webp$/);await access(new URL(`../public${path}`,import.meta.url));}
});

test('the default opening has movable components and makes manual changes persistent',async()=>{
  assert.equal(await loadGame('pocket-pokemon'),pocketPokemon);
  const s=validateSession(pocketPokemon.create(random));
  assert.equal(pocketPokemonRun(s),undefined);
  assert.ok(s.objects.every(o=>canMoveObject(o,s.mode)));
  const deck=name=>s.objects.find(o=>o.name===name);
  assert.deepEqual(['城镇板块','野生公园板块','事件牌库','伙伴牌库','道具储备','事件弃牌','伙伴弃牌'].map(name=>deck(name).cards.length),[7,7,9,6,9,0,0]);
  assert.match(pocketPokemon.toolbar(s),/自由桌面工具栏/);

  const eventDeck=deck('事件牌库');
  const card=drawFromDeck(s,eventDeck);
  assert.equal(card.faceUp,false);
  card.faceUp=true;
  assert.equal(snapCardOnto(s,card,deck('事件弃牌')),true);
  assert.equal(deck('事件弃牌').cards[0],card.assetId);
  pocketPokemon.act(s,'pp:adjust','pp-hp-count/-1',[]);
  const hp=deck('生命');
  assert.equal(hp.value,5);
  assert.equal(adjustTokenValue(s,hp,-1,pocketPokemon.adjustToken),true);
  assert.equal(hp.value,4);
  assert.throws(()=>pocketPokemon.act(s,'pp:adjust','pp-hp-count/-1/invalid',[]),/无法调整/);
  assert.equal(hp.value,4);
  const pawn=s.objects.find(o=>o.assetId==='pp-player');
  pawn.x=240;pawn.y=-160;

  const resumed=await prepareSession(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(resumed.objects,s.objects);
  const restarted=startOpening(resumed,undefined,()=>.01);
  assert.equal(restarted.objects.find(o=>o.name==='生命').value,6);
  assert.equal(restarted.objects.find(o=>o.name==='事件牌库').cards.length,9);
  assert.notDeepEqual(restarted.objects.find(o=>o.name==='城镇板块').cards,deck('城镇板块').cards);
});

test('old guided saves continue and can release their current pieces onto the free table',async()=>{
  assert.equal(await loadGame('pocket-pokemon'),pocketPokemon);
  const s=validateSession(createPocketPokemonSession(random)),r=pocketPokemonRun(s);
  assert.equal(obj(s,'tile-0').assetId,'pp-home');
  assert.equal(obj(s,'counter-0').value,6);
  assert.equal(obj(s,'counter-1').value,1);
  assert.ok(s.objects.every(o=>o.locked));
  for(const [role,deck] of [['town','town'],['safari','safari'],['events','event'],['pokemon','pokemon']]){
    assert.deepEqual(obj(s,role).cards,[...r.decks[deck]].reverse());
    assert.equal(obj(s,role).faceUp,false);
  }
  const player=obj(s,'player');
  assert.match(pocketPokemon.toolbar(s),/data-game-value="N"/);
  assert.deepEqual(pocketPokemon.act(s,'pp:move','N',[],random),{fitView:true});
  assert.equal(obj(s,'player').id,player.id);
  assert.equal(obj(s,'tile-1').y,-160);
  assert.equal(r.map.length,2);
  const rotate=pocketOptions(r,pocketPokemonAssets).find(o=>o.action==='rotate');
  if(rotate){pocketPokemon.act(s,'pp:rotate',String(rotate.value),[],random);assert.equal(obj(s,'tile-1').rotation,rotate.value*90);}
  pocketPokemon.act(s,'pp:place','',[],random);
  assert.equal(obj(s,'player').y,-210);
  assert.equal(obj(s,'event').assetId,r.lastEvent.id);
  const resumed=await prepareSession(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(pocketPokemonRun(resumed),pocketPokemonRun(s));
  assert.equal(obj(resumed,'events').cards.length,7);
  const restart=startOpening(resumed,undefined,()=>.01);
  assert.equal(pocketPokemonRun(restart).map.length,1);
  assert.equal(pocketPokemonRun(restart).hp,6);
  assert.notDeepEqual(pocketPokemonRun(restart).decks.event,pocketPokemonRun(s).decks.event);

  const oldIds=s.objects.map(o=>o.id);
  const oldDeck=[...obj(s,'events').cards];
  const lastEvent=obj(s,'event');
  assert.match(pocketPokemon.toolbar(s),/转为自由桌面/);
  pocketPokemon.act(s,'pp:sandbox','',[]);
  assert.ok(s.objects.every(o=>canMoveObject(o,s.mode)));
  assert.ok(oldIds.every(id=>s.objects.some(o=>o.id===id)));
  assert.equal(s.objects.find(o=>o.id===lastEvent.id).assetId,lastEvent.assetId);
  assert.deepEqual(s.objects.find(o=>o.name==='事件牌库').cards,oldDeck);
  assert.equal(s.objects.find(o=>o.kind==='pp-time-count').value,r.time);
  const discard=deckEntries(s.objects.find(o=>o.name==='事件弃牌'));
  assert.deepEqual(discard,[{assetId:r.discards.event[0],faceUp:false}]);
  assert.equal(pocketPokemonRun(validateSession(s)),undefined);
  assert.equal(pocketPokemonRun(startOpening(s)),undefined);
});

test('a seeded adventure can be won from Home using only displayed tabletop choices',()=>{
  let seed=1;
  const rng=()=>((seed=(seed*48271)%2147483647)/2147483647);
  const s=createPocketPokemonSession(rng),r=pocketPokemonRun(s);
  const route=`move=N place fight forage move=N place shop take-item move=W place fight open-breach=N
    move=N place draw-item take-item move=N place draw-pokemon recruit=pp-blissey fight open-breach=N forage
    move=N place use-item=pp-item-uniform move=E place enter-safari draw-pokemon recruit=pp-electrode:pp-blissey
    move=E place fight fight open-breach=N egg draw-pokemon recruit forage move=W exit-safari draw-item take-item
    move=W equip=pp-item-liechi fight move=S move=S fight forage move=S fight deliver`;
  for(const command of route.trim().split(/\s+/)){
    const [action,value='']=command.split('=');
    assert.match(pocketPokemon.toolbar(s),new RegExp(`data-game-action="pp:${action}" data-game-value="${value}"`),r.notice);
    pocketPokemon.act(s,`pp:${action}`,value,[],rng);
  }
  assert.equal(r.status,'won');assert.equal(r.time,1);assert.equal(r.hp,3);
  assert.equal(r.map[r.current].id,'pp-lab');
  assert.match(pocketPokemon.toolbar(s),/波克比的蛋已送还/);
});

test('stale or forged toolbar actions are rejected without altering the run',()=>{
  const s=createPocketPokemonSession(random),before=structuredClone(s);
  assert.throws(()=>pocketPokemon.act(s,'pp:deliver','',[],random),/不能/);
  assert.throws(()=>pocketPokemon.act(s,'pp:move','S',[],random),/不能/);
  assert.deepEqual(s,before);
});
