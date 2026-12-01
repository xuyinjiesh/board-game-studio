import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPocketAction,createPocketRun,pocketOptions,pocketStats} from '../src/games/pocket-pokemon-rules.js';

// Minimal metadata matching the printed tiles, with no UI/asset dependency.
const tiles=[
  ['home','N'],['lab','N'],['shop','SW'],['center','NSW'],['fountain','NESW'],['port','S'],['gym','NE'],['safari-gate','ES'],
  ['entrance','NE'],['hideout','S'],['well','NES'],['rocks','NW'],['lake','NS'],['coast','N'],['orchard','ESW'],['tree','NW','N'],
].map(([name,exits,cutExit],idx)=>({id:`pp-${name}`,name,group:idx<8?'town':'safari',exits:[...exits],cutExit}));
const rng=()=>.999;
const start=()=>createPocketRun(tiles,rng);
const card=(id,x,y,rot=0)=>({id:`pp-${id}`,x,y,rot});
const opts=run=>pocketOptions(run,tiles);
const available=(run,action,value=null)=>opts(run).some(o=>o.action===action&&o.value===value);
function act(run,action,value=null){
  assert.ok(available(run,action,value),`${action} ${value} must be legal in ${run.phase}`);
  assert.equal(typeof applyPocketAction(run,tiles,action,value,rng),'string');
}
const line=(run,a,b)=>{run.map=[card(a,0,0),card(b,0,-1)];run.current=0;};

test('opening is replayable through injected random, with complete pools and plain cloneable state',()=>{
  const seeded=()=>{let n=4321;return()=>((n=(n*16807)%2147483647)/2147483647);};
  const run=createPocketRun(tiles,seeded());
  assert.deepEqual(run,createPocketRun(tiles,seeded()));
  assert.deepEqual(run,structuredClone(run));
  assert.deepEqual(run,JSON.parse(JSON.stringify(run)));
  assert.deepEqual(run.map,[card('home',0,0)]);
  assert.deepEqual([run.hp,run.attack,run.time],[6,1,3]);
  assert.deepEqual(Object.values(run.decks).map(d=>d.length),[7,7,8,6]);
  assert.equal(new Set([...run.decks.event,...run.discards.event]).size,9);
  assert.ok(!run.decks.town.includes('pp-home')&&!run.decks.safari.includes('pp-entrance'));
  assert.notDeepEqual(run.decks,start().decks);
  assert.deepEqual(opts(run).map(o=>[o.action,o.value]),[['move','N']]);
  const before=structuredClone(run);
  assert.equal(applyPocketAction(run,tiles,'move','E',()=>assert.fail('illegal actions cannot consume random')),null);
  assert.deepEqual(run,before);
});

test('new map only connects to legal rotated entry and resolved shop draws its item, not its event',()=>{
  const run=start();
  run.decks.town=['pp-shop','pp-gym'];
  run.decks.event=['pp-sitrus','pp-potion','pp-dex'];
  act(run,'move','N');
  assert.equal(run.pendingTile,1);
  assert.equal(run.current,0);
  assert.deepEqual(run.map[1],card('shop',0,-1));
  assert.equal(run.decks.event.length,3);
  assert.equal(available(run,'rotate',2),false);
  act(run,'rotate',3);
  act(run,'place');
  assert.equal(run.current,1);
  assert.equal(run.pendingTile,null);
  assert.equal(run.map[1].rot,3);
  assert.equal(run.hp,7);
  assert.equal(run.lastEvent.id,'pp-sitrus');
  act(run,'shop');
  assert.equal(run.phase,'item-offer');
  assert.equal(run.pendingItem.id,'pp-item-potion');
  assert.deepEqual(run.lastDraw,{id:'pp-potion',use:'item',time:3});
  assert.equal(run.lastEvent.id,'pp-sitrus');
  act(run,'take-item');
  assert.equal(available(run,'shop'),false);
  assert.equal(run.hp,7);
  act(run,'use-item','pp-item-potion');
  assert.equal(run.hp,9);
  act(run,'move','S');
  assert.equal(run.current,0);
  assert.equal(run.map.length,2);
  assert.equal(run.hp,8);
  assert.equal(run.lastEvent.id,'pp-dex');
});

test('Safari entry is set aside, roof-aligned, drawn only once, and both crossings require an event',()=>{
  const run=start();
  run.map.push(card('safari-gate',1,0,2));
  run.current=1;
  run.decks.event=['pp-sitrus','pp-dex','pp-sitrus'];
  const safari=run.decks.safari.slice();
  act(run,'enter-safari');
  assert.equal(run.current,2);
  assert.deepEqual(run.map[2],card('entrance',1,1,2));
  assert.deepEqual(run.decks.safari,safari);
  assert.equal(run.hp,7);
  assert.equal(available(run,'move','N'),false);
  act(run,'exit-safari');
  assert.equal(run.hp,6);
  assert.equal(run.current,1);
  act(run,'enter-safari');
  assert.equal(run.hp,7);
  assert.equal(run.map.length,3);
});

test('an adjacent occupied tile requires a matching same-region exit and Cut is checked after rotation',()=>{
  const run=start();
  run.map=[card('tree',0,0,1),card('well',1,0,1),card('gym',0,-1,1)];
  assert.equal(available(run,'move','E'),false);
  assert.equal(available(run,'move','N'),false);
  run.bag.push({id:'pp-item-cut',name:'居合斩',atk:1});
  assert.equal(available(run,'move','E'),true);
  act(run,'move','E');
  assert.equal(run.current,1);
});

test('new dead end resolves the ordinary event, then forces Machamp battle before a wall opens or forage',()=>{
  const run=start();
  run.decks.town=['pp-port','pp-gym'];
  run.decks.event=['pp-ball','pp-dex'];
  run.hp=10;
  act(run,'move','N');
  act(run,'place');
  assert.deepEqual([run.event.id,run.event.level,run.event.source],['pp-ball',4,'move']);
  assert.equal(available(run,'forage'),false);
  act(run,'fight');
  assert.equal(run.hp,7);
  assert.deepEqual([run.event.id,run.event.level,run.event.source],[null,3,'breach']);
  assert.equal(available(run,'forage'),false);
  assert.ok(!opts(run).some(o=>o.action==='flee'));
  act(run,'fight');
  assert.equal(run.hp,5);
  assert.equal(run.phase,'breach');
  assert.equal(available(run,'open-breach','S'),false);
  act(run,'open-breach','W');
  assert.deepEqual(run.map[1].breachExits,['W']);
  assert.equal(available(run,'move','W'),true);
  assert.equal(available(run,'forage'),true);
  assert.deepEqual(run.decks.event,['pp-dex']);
});

test('battle clamps damage and displayed attack, with one attack item at a time and no excess healing',()=>{
  const run=start();
  line(run,'home','fountain');
  run.time=1;
  run.decks.event=['pp-potion','pp-potion'];
  run.bag=[{id:'pp-item-magnet',name:'磁铁',atk:1},{id:'pp-item-cut',name:'居合斩',atk:1}];
  act(run,'move','N');
  assert.equal(run.event.enemy,'双蛋瓦斯');
  assert.equal(pocketStats(run).damage,4);
  act(run,'equip','pp-item-magnet');
  act(run,'equip','pp-item-cut');
  assert.equal(run.attack,2);
  assert.equal(pocketStats(run).damage,4);
  act(run,'fight');
  assert.deepEqual([run.hp,run.attack],[2,1]);
  run.baseAttack=8;
  act(run,'move','S');
  assert.equal(run.attack,6);
  assert.equal(pocketStats(run).damage,0);
  act(run,'fight');
  assert.equal(run.hp,2);
});

test('flee pays one only to an explored connected location and never grants its printed heal',()=>{
  const run=start();
  line(run,'center','fountain');
  run.decks.event=['pp-ball','pp-sitrus'];
  act(run,'move','N');
  assert.deepEqual(opts(run).filter(o=>o.action==='flee').map(o=>o.value),[0]);
  act(run,'flee',0);
  assert.equal(run.current,0);
  assert.equal(run.hp,5);
  assert.deepEqual(run.decks.event,['pp-sitrus']);
  assert.equal(run.lastEvent.id,'pp-ball');
});

test('empty clock advances only on requested draw; forage burns a card without resolving the row',()=>{
  const run=start();
  line(run,'home','fountain');
  run.decks.event=['pp-dex'];
  act(run,'move','N');
  assert.equal(run.hp,5);
  assert.equal(run.time,3);
  act(run,'forage');
  assert.equal(run.time,2);
  assert.equal(run.hp,8);
  assert.deepEqual(run.lastDraw,{id:'pp-ball',use:'forage',time:2});
  assert.equal(run.lastEvent.id,'pp-dex');
  assert.equal(run.decks.event.length,7);
  assert.deepEqual(run.discards.event,['pp-liechi','pp-ball']);
  assert.equal(available(run,'forage'),false);
  run.time=1;run.decks.event=[];
  act(run,'move','S');
  assert.deepEqual([run.time,run.status,run.phase],[0,'lost','over']);
  assert.deepEqual(opts(run),[]);
});

test('final Item Found advances before its item draw, not its resolved encounter',()=>{
  const run=start();
  line(run,'home','fountain');
  run.decks.event=['pp-cut'];
  run.decks.pokemon=['pp-abra'];
  act(run,'move','N');
  assert.equal(run.event.type,'item');
  act(run,'draw-item');
  assert.equal(run.time,2);
  assert.equal(run.lastEvent.time,3);
  assert.equal(run.hp,6);
  assert.equal(run.pendingItem.id,'pp-item-ball');
  act(run,'take-item');
  assert.deepEqual(run.candidates.map(p=>p.id),['pp-abra']);
  act(run,'recruit','pp-abra');
  assert.equal(pocketStats(run).partyCapacity,2);
  assert.equal(run.attack,2);
  assert.equal(run.egg,false);
});

test('item replacement and dropping a Poké Ball enforce caps and reverse Pokémon bonuses',()=>{
  const run=start();
  line(run,'home','fountain');
  run.decks.event=['pp-cut','pp-ball','pp-liechi'];
  run.decks.pokemon=['pp-kangaskhan','pp-electrode'];
  run.bag=[{id:'pp-item-magnet',name:'磁铁',atk:1},{id:'pp-item-dex',name:'图鉴'}];
  act(run,'move','N');
  act(run,'draw-item');
  assert.equal(available(run,'take-item'),false);
  act(run,'take-item','pp-item-magnet');
  act(run,'recruit','pp-kangaskhan');
  assert.deepEqual([run.hp,run.attack],[9,3]);
  assert.equal(available(run,'pick-up','pp-item-magnet'),true);
  act(run,'move','S');
  assert.equal(available(run,'pick-up','pp-item-magnet'),false);
  act(run,'draw-pokemon');
  act(run,'recruit','pp-electrode');
  assert.equal(run.attack,4);
  act(run,'drop-item','pp-item-ball');
  assert.equal(run.phase,'trim-party');
  act(run,'release','pp-kangaskhan');
  assert.deepEqual([run.hp,run.attack],[6,2]);
  assert.deepEqual(run.discards.pokemon,['pp-kangaskhan']);
  assert.equal(pocketStats(run).partyCapacity,1);
});

test('egg acquisition and delivery each need a separate event, and the very last card can win',()=>{
  const run=start();
  run.map=[card('entrance',0,0),card('hideout',0,-1),card('safari-gate',0,1),card('lab',1,1,3)];
  run.current=0;
  run.time=1;run.baseAttack=6;
  run.decks.event=['pp-dex','pp-ball','pp-magnet','pp-cut','pp-uniform','pp-flute'];
  act(run,'move','N');
  assert.equal(available(run,'egg'),false);
  act(run,'skip');
  act(run,'egg');
  assert.equal(run.event.source,'egg');
  act(run,'skip');
  assert.equal(run.egg,true);
  assert.equal(run.bag.length,0);
  act(run,'move','S');
  act(run,'exit-safari');
  act(run,'move','E');
  act(run,'fight');
  act(run,'deliver');
  assert.deepEqual([run.egg,run.time,run.status],[true,1,'playing']);
  assert.equal(run.decks.event.length,0);
  act(run,'fight');
  assert.deepEqual([run.egg,run.time,run.status],[false,1,'won']);
  assert.deepEqual(opts(run),[]);
});

test('an attempted delivery escaped with the flute does not win or spend an event on returning',()=>{
  const run=start();
  run.map=[card('fountain',0,0),card('lab',0,-1,2)];
  run.egg=true;
  run.bag=[{id:'pp-item-flute',name:'宝可梦之笛'}];
  run.decks.event=['pp-sitrus','pp-potion','pp-ball'];
  act(run,'move','N');
  act(run,'deliver');
  act(run,'use-item','pp-item-flute');
  assert.deepEqual([run.current,run.hp,run.egg,run.status],[0,7,true,'playing']);
  assert.deepEqual(run.decks.event,['pp-ball']);
  assert.deepEqual(run.bag,[]);
});

test('Abra reorder is visible and one-shot; Electrode leaves the party after avoiding battle damage',()=>{
  const run=start();
  line(run,'home','fountain');
  run.bag=[{id:'pp-item-ball'}];
  run.party=[{id:'pp-abra',atk:1},{id:'pp-electrode',atk:1}];
  run.decks.town=['pp-port','pp-gym','pp-center','pp-shop'];
  run.decks.event=['pp-ball'];
  act(run,'forecast');
  act(run,'order','pp-center');
  act(run,'order','pp-port');
  act(run,'order','pp-gym');
  assert.deepEqual(run.decks.town,['pp-center','pp-port','pp-gym','pp-shop']);
  assert.equal(available(run,'forecast'),false);
  act(run,'move','N');
  act(run,'explode');
  assert.equal(run.hp,6);
  assert.equal(run.attack,2);
  assert.deepEqual(run.discards.pokemon,['pp-electrode']);
});

test('normal arrival passives heal at end of turn, but fainting on delivery never succeeds',()=>{
  const run=start();
  line(run,'home','center');
  run.hp=3;
  run.party=[{id:'pp-blissey',name:'幸福蛋',atk:0}];
  run.decks.event=['pp-dex'];
  act(run,'move','N');
  assert.equal(run.hp,4); // 3 - 1 event + 1 Center + 1 Blissey

  const delivery=start();
  delivery.map=[card('fountain',0,0),card('lab',0,-1,2)];
  delivery.egg=true;delivery.hp=2;
  delivery.decks.event=['pp-sitrus','pp-ball'];
  act(delivery,'move','N');
  act(delivery,'deliver');
  act(delivery,'fight');
  assert.deepEqual([delivery.hp,delivery.egg,delivery.status],[0,true,'lost']);
});

test('Charizard can fly through known connecting paths, spending the ability and drawing only at destination',()=>{
  const run=start();
  run.map=[card('home',0,0),card('fountain',0,-1),card('center',-1,-1,3),card('gym',1,-1)];
  run.party=[{id:'pp-charizard',name:'喷火龙',atk:1}];
  run.decks.event=['pp-ball','pp-dex'];
  assert.deepEqual(opts(run).filter(o=>o.action==='fly').map(o=>o.value),[1,2]);
  act(run,'fly',2);
  assert.equal(run.current,2);
  assert.equal(run.event.id,'pp-ball');
  assert.equal(available(run,'fire'),false);
  assert.deepEqual(run.decks.event,['pp-dex']);
});
