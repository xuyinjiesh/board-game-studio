import test from 'node:test';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {mousePatrol,patrolPlacement} from '../src/games/mouse-patrol.js';
import {assignPatrol,baseRegionIds,changeDie,createPatrolRound,playRegion,regions} from '../src/games/mouse-patrol-rules.js';
import {loadGame} from '../src/game-registry.js';
import {createPlaySession,hasOpeningChoice,migrateSession,openEditor,saveEditorDraft,startOpening} from '../src/project-session.js';
import {cardDropPlan} from '../src/interactions.js';
import {drawFromDeck} from '../src/model.js';
import {createHistoryCodec} from '../src/history.js';

const identityShuffle=()=>.999;
const stage=()=>mousePatrol.create(identityShuffle);
const pile=s=>s.objects.find(o=>o.type==='deck');
const cards=s=>s.objects.filter(o=>o.type==='card');
const piece=(s,role)=>s.objects.find(o=>o.mpRole===role);
const inPlay=s=>[...cards(s).map(o=>o.assetId),...pile(s).cards.toReversed()];

test('the built-in opens directly on a sandbox with nine region cards and all pieces',async()=>{
  assert.equal(await loadGame('mouse-patrol'),mousePatrol);
  const session=createPlaySession(stage(),'builtin:mouse-patrol');
  assert.equal(hasOpeningChoice(session),false);
  assert.equal(session.awaitingOpening,undefined);
  assert.equal(session.assets.length,12);
  assert.equal(new Set(session.assets.map(a=>a.back)).size,1);
  assert.deepEqual(session.assets.map(a=>a.id),regions.map(r=>`mp-${r.id}`));
  for(const path of new Set(session.assets.flatMap(a=>[a.front,a.back]))){
    assert.ok((await stat(new URL(`../public${path}`,import.meta.url))).size>0);
  }
  assert.equal(cards(session).length,3);
  assert.ok(cards(session).every(o=>o.faceUp));
  assert.equal(pile(session).cards.length,6);
  assert.equal(pile(session).faceUp,false);
  assert.equal(new Set(inPlay(session)).size,9);
  assert.equal(session.objects.filter(o=>o.type==='die').length,9);
  assert.equal(session.objects.filter(o=>o.type==='token').length,9);
  assert.ok(session.objects.every(o=>!o.locked&&!o.fixedPosition));
  assert.equal(mousePatrol.playSurface,undefined);
});

test('a new built-in opening draws from all twelve regions and uses the supplied random source',async()=>{
  await loadGame('mouse-patrol');
  const first=stage();
  assert.deepEqual(inPlay(first),baseRegionIds.map(id=>`mp-${id}`));
  const second=startOpening(first,undefined,()=>0);
  assert.equal(new Set(inPlay(second)).size,9);
  assert.ok(inPlay(second).includes('mp-store-room'));
  assert.notDeepEqual(inPlay(first),inPlay(second));
  assert.deepEqual(inPlay(startOpening(second,undefined,()=>0)),inPlay(second));
  assert.equal(piece(first,'die-light-1').value,6);
  assert.equal(piece(second,'die-light-1').value,1);
  const deck=pile(second),top=deck.cards.at(-1);
  const card=drawFromDeck(second,deck,undefined,{x:950,y:150});
  assert.equal(card.assetId,top);
  assert.equal(card.faceUp,false);
  assert.equal(deck.cards.length,5);
});

test('alignment is proximity-based and preserves the moved component and orientation',()=>{
  const session=stage(),[card,other]=cards(session);
  const plan=o=>cardDropPlan(session,o,[o.id],{placementFor:patrolPlacement});
  Object.assign(card,{x:132,y:159,rotation:90});
  const before=structuredClone(card);
  assert.deepEqual(plan(card).placement,{x:120,y:150,rotation:90,kind:'slot',label:'松手对齐牌位'});
  assert.deepEqual(card,before);
  Object.assign(other,{x:120,y:150});
  assert.equal(plan(card).placement,null,'an occupied region position does not attract another card');
  Object.assign(card,{x:481,y:302});
  assert.deepEqual(plan(card),{target:null,placement:null},'placing a card well away from its guides is free');

  const die=piece(session,'die-light-1'),cube=piece(session,'cube-light-1');
  Object.assign(die,{x:232,y:153,value:4});
  assert.deepEqual(plan(die).placement,{x:228,y:150,rotation:0,kind:'slot',label:'松手对齐巡逻位'});
  assert.equal(die.value,4);
  Object.assign(die,{x:228,y:150});
  Object.assign(cube,{x:229,y:167});
  assert.deepEqual(plan(cube).placement,{x:228,y:188,rotation:0,kind:'slot',label:'松手对齐巡逻位'});
  session.settings.snap=false;
  assert.equal(plan(cube).placement,null);
});

test('old guided progress migrates to movable objects with the same components and deck order',async()=>{
  await loadGame('mouse-patrol');
  const old=stage(),round=createPatrolRound(identityShuffle);
  assert.equal(playRegion(round,baseRegionIds[0],0),null);
  assert.equal(playRegion(round,baseRegionIds[1],1),null);
  assert.equal(changeDie(round,'die-light-1','cube-dark-1',5),null);
  assert.equal(assignPatrol(round,'0-1',['die-light-1']),null);
  old.mousePatrolRound=round;
  old.mousePatrolSelection=[...baseRegionIds];
  for(const o of old.objects)o.locked=true;

  const migrated=migrateSession(old);
  assert.equal(migrated.mousePatrolRound,undefined);
  assert.equal(migrated.mousePatrolSelection,undefined);
  assert.ok(migrated.objects.every(o=>!o.locked));
  assert.deepEqual(pile(migrated).cards.toReversed(),round.deck.map(id=>`mp-${id}`));
  assert.deepEqual([piece(migrated,baseRegionIds[0]).x,piece(migrated,baseRegionIds[0]).y],[120,150]);
  assert.equal(piece(migrated,'die-light-1').id,piece(old,'die-light-1').id);
  assert.deepEqual([piece(migrated,'die-light-1').x,piece(migrated,'die-light-1').y,piece(migrated,'die-light-1').value],[228,150,5]);
  assert.ok(piece(migrated,'cube-dark-1').y>571);
  assert.deepEqual(migrateSession(migrated).objects,migrated.objects);
});

test('saved sandbox placements survive import, history and authored openings',async()=>{
  await loadGame('mouse-patrol');
  const playing=stage(),history=createHistoryCodec(),before=history.capture(playing);
  const card=cards(playing)[0],originalX=card.x;
  card.x=543;
  assert.equal(cards(migrateSession(JSON.parse(JSON.stringify(playing))))[0].x,543);
  assert.equal(cards(history.restore(before))[0].x,originalX);

  const draft=openEditor(playing);
  cards(draft)[0].x=544;
  const edited=startOpening(saveEditorDraft(draft),undefined,()=>0);
  assert.deepEqual(inPlay(edited),inPlay(playing));
  assert.equal(cards(edited)[0].x,544);
  assert.equal(cards(edited)[0].locked,false);
});
