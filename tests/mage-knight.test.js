import test from 'node:test';
import assert from 'node:assert/strict';
import {assetFor,deckEntries,replaceDeckEntries,validateSession} from '../src/model.js';
import {handCards,leaveHand} from '../src/hands.js';
import {createProject,createPlaySession,migrateSession,startOpening} from '../src/projects.js';
import {act,createMageKnightSession,mageKnight} from '../src/games/mage-knight.js';
import {ART,HEROES,assetId,counter,dice,entries,offers,pile,rowFor,starterIds,tableState,terrainPlacement,tilePoint,top,validateMageKnightState} from '../src/games/mage-knight-table.js';
import {loadMageKnightLocalAssets,mageKnightAsset,mageKnightAssetPath} from '../src/games/mage-knight-assets.js';

const seeded=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
const playerStart=(s,random=()=>0)=>act(s,'mk-tactic',`${tableState(s).round%2?'day':'night'}-${Math.floor((tableState(s).round-1)/2)*2+1}`,[],random);
const byType=(d)=>d.cards.map(id=>rowFor(id).kind);

test('four complete hero openings, original components and independently randomized A-wedge maps',()=>{
  const t=createProject('mage-knight'),staged=createPlaySession(t,'example:mage-knight');
  assert.equal(staged.awaitingOpening,true);assert.equal(t.setupProfiles.length,4);
  for(const [i,h] of HEROES.entries()){
    const s=startOpening(staged,assetId('hero',h.id),seeded(i+42)),p=tableState(s);
    assert.equal(p.hero,h.id);assert.notEqual(p.dummy,h.id);assert.equal(p.phase,'tactics');
    assert.equal(handCards(s).length,5);assert.equal(pile(s,'player').cards.length,11);
    assert.equal(pile(s,'dummy').cards.length,16);assert.equal(pile(s,'skill-own').cards.length,9);assert.equal(pile(s,'skill-dummy').cards.length,9);
    assert.equal(pile(s,'wound').cards.length,40);
    assert.deepEqual([...pile(s,'player').cards,...handCards(s).map(o=>o.assetId)].sort(),starterIds(h.id).sort());
    assert.equal(starterIds(h.id).filter(id=>rowFor(id).hero===h.id).length,1);
    assert.equal(starterIds(h.id).filter(id=>rowFor(id).id==='rage').length,h.id==='arythea'?1:2);
    assert.equal(Object.values(p.crystals).reduce((x,y)=>x+y,0),3);
    assert.ok(dice(s).filter(d=>d.value<=4).length>=2);
    const map=pile(s,'map');assert.equal(map.cards.length,9);
    assert.deepEqual(byType(map).slice(-5),Array(5).fill('countryside'));
    assert.deepEqual(byType(map).slice(0,4).sort(),['city','city','noncity','noncity']);
    const a=s.objects.find(o=>o.mkRole==='portal'),placed=s.objects.filter(o=>o.mkRole==='terrain');
    assert.equal(a.assetId,assetId('tile','portal-a'));assert.equal(placed.length,2);
    assert.deepEqual(placed.map(({x,y,rotation})=>({x,y,rotation})),[tilePoint(a,1,0),tilePoint(a,0,1)]);
    assert.equal(new Set([...map.cards,...placed.map(o=>o.assetId)]).size,11);
    const spare=pile(s,'map-spare');
    assert.deepEqual(byType(spare),['noncity','noncity',...Array(4).fill('countryside')]);
    assert.equal(new Set([...spare.cards,...map.cards,...placed.map(o=>o.assetId)]).size,17);
    assert.ok(offers(s,'unit').every(d=>rowFor(top(d)).kind==='regular'));
    assert.ok([...offers(s,'spell').map(top),...pile(s,'spell').cards].every(id=>rowFor(id).kind==='standard'));
    assert.equal(validateSession(s).handZone.capacity,5);validateMageKnightState(s);
  }
  const map=(seed)=>pile(startOpening(t,t.activeSetupProfileId,seeded(seed)),'map').cards;
  assert.deepEqual(map(15),map(15));assert.notDeepEqual(map(15),map(37));
  assert.equal(entries('advanced').length,28);
  for(const color of ['red','blue','green','white'])assert.equal(entries('advanced').filter(c=>c.color===color).length,7);
});

test('the dummy picks a distinct tactic and reveals crystal-matching bonus cards once',()=>{
  const s=createMageKnightSession(()=>.5),p=tableState(s);
  assert.match(mageKnight['mk-tactics'](s),/第 1 轮/);
  playerStart(s);
  assert.deepEqual([p.playerTactic,p.dummyTactic,p.phase],['day-1','day-2','player']);
  assert.throws(()=>act(s,'mk-tactic','day-2'),/已选/);
  act(s,'mk-end');assert.equal(p.phase,'dummy');
  const ids=['promise','determination','march','rage','swiftness','march'].map(id=>assetId('starter',id));
  replaceDeckEntries(pile(s,'dummy'),ids.map(assetId=>({assetId,faceUp:false})));
  p.crystals={white:3,red:2,blue:3,green:3};
  assert.match(act(s,'mk-dummy'),/3＋2/);
  assert.deepEqual(pile(s,'dummy').cards,[ids[0]]);
  assert.equal(pile(s,'dummy-discard').cards.length,5);assert.equal(p.crystals.red,2);
  act(s,'mk-end');act(s,'mk-dummy');
  assert.equal(p.phase,'player');assert.equal(p.announcedBy,null);
  act(s,'mk-end');act(s,'mk-dummy');
  assert.equal(p.announcedBy,'dummy');assert.equal(p.phase,'player');
  act(s,'mk-end');assert.equal(p.phase,'between');
  const oldAdvanced=top(offers(s,'advanced')[2]),oldSpell=top(offers(s,'spell')[2]),oldUnit=top(offers(s,'unit')[0]),color=rowFor(oldSpell).color;
  const crystals=p.crystals[color];p.coreRevealed=true;
  act(s,'mk-round','',[],seeded(21));
  assert.deepEqual([p.phase,p.round,p.outDay.join(' ')],['tactics',2,'day-1 day-2']);
  assert.equal(p.crystals[color],crystals+1);assert.equal(pile(s,'spell').cards[0],oldSpell);
  assert.ok(pile(s,'dummy').cards.includes(oldAdvanced));
  assert.deepEqual(offers(s,'unit').map(d=>rowFor(top(d)).kind),['elite','regular','elite']);
  assert.ok(pile(s,'unit').cards.slice(0,3).includes(oldUnit));
  assert.equal(s.objects.find(o=>o.mkRole==='day-night').faceUp,false);
  assert.equal(handCards(s).length,5);validateMageKnightState(s);
});

test('played cards, wound rests, mana rerolls and taking supplies obey separate movement policies',()=>{
  const s=createMageKnightSession(()=>.25);playerStart(s);
  const p=tableState(s),first=handCards(s)[0];leaveHand(s,first);Object.assign(first,{x:195,y:939,rotation:90});
  const d=dice(s)[0],other=dice(s)[1].value;act(s,'mk-source',d.id);
  act(s,'mk-end','',[],()=>0.99);
  assert.deepEqual(deckEntries(pile(s,'discard')),[{assetId:first.assetId,faceUp:true}]);
  assert.equal(d.value,6);assert.equal(d.mkUsed,undefined);assert.equal(dice(s)[1].value,other);
  assert.equal(handCards(s).length,5);assert.equal(pile(s,'player').cards.length,10);
  act(s,'mk-dummy');
  const advanced=top(offers(s,'advanced')[0]);act(s,'mk-acquire','advanced:0');
  assert.equal(top(pile(s,'player')),advanced);assert.equal(pile(s,'player').faceUp,false);assert.ok(offers(s,'advanced').every(top));
  const unit=top(offers(s,'unit')[0]);act(s,'mk-acquire','unit:0');
  assert.equal(top(offers(s,'unit')[0]),undefined);assert.ok(s.objects.some(o=>o.assetId===unit&&o.mkRole==='unit-owned'));
  assert.throws(()=>act(s,'mk-acquire','unit:1'),/指挥/);
  act(s,'mk-wound');const hand=handCards(s);
  assert.equal(hand.length,6);assert.throws(()=>act(s,'mk-rest','',[hand.at(-1).id]),/非创伤/);
  act(s,'mk-rest','',[hand[0].id,hand.at(-1).id]);
  assert.equal(handCards(s).length,5);assert.equal(top(pile(s,'discard')),hand.at(-1).assetId);
  validateSession(s);
});

test('can choose extra artifact, keep it at the bottom and never reuse both used tactics',()=>{
  const s=createMageKnightSession(()=>.5),p=tableState(s);playerStart(s);
  const before=pile(s,'artifact').cards.length;
  act(s,'mk-artifact-offer','1');assert.equal(pile(s,'artifact-reward').cards.length,2);
  assert.throws(()=>act(s,'mk-end'),/神器/);
  const [kept,returned]=pile(s,'artifact-reward').cards;act(s,'mk-artifact-take',kept);
  assert.equal(pile(s,'player').cards[0],kept);assert.equal(pile(s,'artifact').cards[0],returned);assert.equal(pile(s,'artifact').cards.length,before-1);
  for(let n=1;n<=6;n++){
    if(n>1){
      const side=n%2?'day':'night',already=side==='day'?p.outDay:p.outNight;
      if(already.length)assert.throws(()=>act(s,'mk-tactic',already[0]),/不可选择/);
      playerStart(s);
    }
    assert.equal(p.phase,'player');replaceDeckEntries(pile(s,'player'),[]);
    act(s,'mk-announce');act(s,'mk-dummy');
    if(n!==6)act(s,'mk-round','',[],seeded(n));
  }
  assert.equal(p.result,'lost');assert.equal(p.phase,'finished');
  assert.throws(()=>act(s,'mk-round'),/已经/);validateMageKnightState(s);
});

test('second city ends after one final player turn unless the dummy already announced',()=>{
  for(const dummyAnnounced of [false,true]){
    const s=createMageKnightSession(()=>.5),p=tableState(s);playerStart(s);
    const a=s.objects.find(o=>o.mkRole==='portal');
    act(s,'mk-reveal');const active=s.objects.filter(o=>o.mkRole==='terrain').at(-1);
    const good=tilePoint(a,1,1);Object.assign(active,{x:good.x+12,y:good.y-16});
    const placement=terrainPlacement(s,active);assert.equal(placement.x,good.x);assert.equal(placement.y,good.y);
    assert.throws(()=>act(s,'mk-reveal-spare'),/用尽后/);
    while(pile(s,'map').cards.length)act(s,'mk-reveal');
    act(s,'mk-reveal-spare');
    const spare=s.objects.filter(o=>o.mkRole==='terrain').at(-1);
    Object.assign(spare,good);assert.equal(spare.mkSpare,true);assert.equal(terrainPlacement(s,spare),null);
    assert.equal(p.cityOrder.length,2);assert.equal(p.coreRevealed,true);
    if(dummyAnnounced){act(s,'mk-end');replaceDeckEntries(pile(s,'dummy'),[]);act(s,'mk-dummy');}
    for(const id of p.cityOrder)act(s,'mk-city',id);
    assert.throws(()=>act(s,'mk-city',assetId('tile','core-city-10')),/已揭示/);
    act(s,'mk-end');
    if(!dummyAnnounced){assert.equal(p.phase,'player');assert.equal(p.conquestFinal,true);act(s,'mk-end');}
    assert.equal(p.phase,'finished');assert.equal(p.result,'won');
    const restored=migrateSession(JSON.parse(JSON.stringify(s)));
    assert.equal(tableState(restored).result,'won');
    assert.equal(tableState(startOpening(restored)).phase,'tactics');
  }
});

test('personalized art stays out of projects and failed or untrusted manifests fall back to labels',async()=>{
  const s=createMageKnightSession(()=>.5),a=assetFor(s,assetId('hero','tovak'));
  assert.equal(a.front,ART);assert.equal(mageKnight.cardText(a,true).title,a.name);
  const aGood=mageKnightAssetPath('hero','tovak'),include=await loadMageKnightLocalAssets(async()=>({ok:true,json:async()=>({version:1,files:[aGood,'https://bad.example/xx.png']})}));
  assert.deepEqual([...include],[aGood]);assert.equal(mageKnightAsset('hero','tovak',include),aGood);
  assert.equal((await loadMageKnightLocalAssets(async()=>{throw new Error('offline');})).size,0);
  const invalid=structuredClone(s);tableState(invalid).round='<img src=x>';
  assert.throws(()=>migrateSession(invalid),/轮次/);
});
