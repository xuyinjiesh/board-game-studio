import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {tinHelmAssets} from '../src/games/tin-helm-assets.js';
import {tinHelm,tinHelmHeroes,createTinHelmSession,configureTinHelmOpening,tinHelmOpeningHTML,exploreTinHelm,finishTinHelmRoom,nextTinHelmLevel,takeTinHelmComponent,defeatTinHelmEnemy,tinHelmStatus,adjustTinHelmToken,tinHelmAnchors,dropTinHelmToken} from '../src/games/tin-helm.js';
import {createProject,startOpening,openEditor,saveEditorDraft,migrateSession} from '../src/projects.js';
import {validateSession,deckEntries,baseObject} from '../src/model.js';
import {createHistoryCodec} from '../src/history.js';

const pile=(s,role)=>s.objects.find(o=>o.type==='deck'&&o.thRole===role);
const token=(s,key)=>s.objects.find(o=>o.kind==='th-'+key);
const cards=s=>s.objects.flatMap(o=>o.type==='deck'?o.cards:o.type==='card'?[o.assetId]:[]);
const begin=()=>createTinHelmSession(()=>.5,'gnome','alchemist');
const progress=s=>pile(s,'dungeon').thProgress;
const clearLevel=s=>{for(let i=0;i<progress(s).thRooms;i++){exploreTinHelm(s,i%2?'skip':'enter');finishTinHelmRoom(s);}};

test('all Chinese components exist with mirrored duplex references and independent bonus rooms',()=>{
  assert.deepEqual(['hero','dungeon','enemy','loot','trapping','reference','track'].map(g=>tinHelmAssets.filter(a=>a.group===g).length),[9,16,8,8,6,7,4]);
  assert.deepEqual(tinHelmAssets.filter(a=>a.group==='dungeon'&&a.bonus).map(a=>a.name).sort(),['岩洞','失落陵墓','深渊','隧道'].sort());
  for(const a of tinHelmAssets)for(const file of [a.front,a.back].filter(Boolean))assert.ok(existsSync(new URL('../public'+file,import.meta.url)),file);
  assert.equal(tinHelmAssets.find(a=>a.id==='th-hero-human').job,'alchemist');
  assert.deepEqual(tinHelmAssets.find(a=>a.id==='th-gear-mace').sides,['mace','dagger']);
  assert.ok(tinHelmAssets.find(a=>a.id==='th-room-catacombs').back.endsWith('room-catacombs-back.webp'));
  assert.ok(existsSync(new URL('../public/assets/tin-helm/sheets-zh.pdf',import.meta.url)));
});

test('all 72 allowed race/class combinations conserve physical cards and use printed stats',()=>{
  let count=0;
  for(const r of tinHelmHeroes)for(const j of tinHelmHeroes){
    if(r.id===j.id){assert.throws(()=>createTinHelmSession(()=>.5,r.race,j.job));continue;}
    const s=createTinHelmSession(()=>.5,r.race,j.job);validateSession(s);count++;
    assert.equal(token(s,'health').value,r.hp+j.bonusHp);assert.equal(token(s,'energy').value,r.energy+j.bonusEnergy);assert.equal(token(s,'food').value,r.food);
    assert.equal(new Set(cards(s)).size,cards(s).length);assert.equal(cards(s).length,47);
    assert.equal(pile(s,'dungeon').cards.length,12);assert.equal(pile(s,'bonus-rooms').cards.length,4);
    assert.equal(s.objects.find(o=>o.thRole==='class').faceUp,false);
    if(r.race==='halfling')assert.ok(!pile(s,'loot').cards.includes('th-loot-ring'));
  }
  assert.equal(count,72);
});

test('twelve base openings shuffle only the dungeon and preserve edited fixed order',()=>{
  const project=createProject('tin-helm');assert.equal(project.setupProfiles.length,12);
  for(const p of project.setupProfiles){const s=startOpening(project,p.id,()=>.15);validateSession(s);assert.equal(pile(s,'dungeon').cards.length,12);}
  const editor=openEditor(project),source=pile(editor,'dungeon');source.setupOrder='fixed';source.x=780;
  const saved=saveEditorDraft(editor),opening=startOpening(saved,undefined,()=>.99);
  assert.deepEqual(pile(opening,'dungeon').cards,source.cards);assert.equal(pile(opening,'dungeon').x,780);
});

test('human chooses one physical extra trapping and cannot begin exploration prematurely',()=>{
  const s=createTinHelmSession(()=>.5);assert.throws(()=>exploreTinHelm(s,'enter'));
  const before=cards(s).sort(),id=pile(s,'gear').cards[0];takeTinHelmComponent(s,id,false);
  assert.equal(progress(s).thExtra,false);assert.equal(s.objects.find(o=>o.assetId===id)?.faceUp,false);
  assert.deepEqual(cards(s).sort(),before);assert.throws(()=>takeTinHelmComponent(s,pile(s,'gear').cards[0]));exploreTinHelm(s,'enter');
});

test('enter and skip exchange the map and result without exposing or losing unused rooms',()=>{
  for(const choice of ['enter','skip']){
    const s=begin(),before=cards(s).sort(),source=pile(s,'dungeon'),first=source.cards.at(-1),second=source.cards.at(-2);
    exploreTinHelm(s,choice);
    assert.deepEqual(pile(s,'map').cards,[choice==='enter'?first:second]);assert.deepEqual(pile(s,'result').cards,[choice==='enter'?second:first]);
    assert.equal(pile(s,'result').faceUp,false);assert.equal(source.faceUp,true);assert.equal(source.cards.length,10);assert.throws(()=>exploreTinHelm(s,'enter'));
    finishTinHelmRoom(s);assert.equal(progress(s).value,1);assert.equal(pile(s,'discard').cards.length,2);assert.deepEqual(cards(s).sort(),before);validateSession(s);
  }
});

test('six rooms descend with food or hunger, and the fifth layer ends the expedition',()=>{
  const s=begin(),before=cards(s).sort();assert.throws(()=>nextTinHelmLevel(s));
  clearLevel(s);nextTinHelmLevel(s,()=>.2);assert.equal(token(s,'level').value,2);assert.equal(token(s,'food').value,0);assert.equal(token(s,'health').value,9);assert.equal(progress(s).value,0);
  clearLevel(s);nextTinHelmLevel(s,()=>.2);assert.equal(token(s,'health').value,6);assert.deepEqual(cards(s).sort(),before);
  token(s,'health').value=9;
  clearLevel(s);nextTinHelmLevel(s);clearLevel(s);nextTinHelmLevel(s);clearLevel(s);nextTinHelmLevel(s);
  assert.equal(token(s,'level').value,5);assert.equal(tinHelmStatus(s).outcome,'lost');assert.throws(()=>exploreTinHelm(s,'enter'));
});

test('all four expansion cards are shuffled in and the next level requires eight rooms',()=>{
  const s=createTinHelmSession(()=>.5,'orc','oracle',true);
  const initial=[...pile(s,'dungeon').cards].sort();
  assert.equal(initial.length,16);assert.equal(pile(s,'bonus-rooms').cards.length,0);
  for(let i=0;i<7;i++){exploreTinHelm(s,'enter');finishTinHelmRoom(s);}
  assert.throws(()=>nextTinHelmLevel(s));
  exploreTinHelm(s,'skip');finishTinHelmRoom(s);nextTinHelmLevel(s);
  assert.equal(token(s,'level').value,2);assert.deepEqual([...pile(s,'dungeon').cards].sort(),initial);
});

test('old fourteen-card runs finish at seven rooms and can start a new sixteen-card run',()=>{
  const legacy=createTinHelmSession(()=>.5,'orc','oracle',true);
  legacy.tinHelmLayout=4;
  const missing=new Set(['th-room-grotto','th-room-lost-tomb']);
  legacy.assets=legacy.assets.filter(a=>!missing.has(a.id));
  for(const table of [legacy,legacy.initialSetup]){
    const d=pile(table,'dungeon');
    d.cards=d.cards.filter(id=>!missing.has(id));
    d.thProgress.thRooms=7;
  }
  const restored=migrateSession(legacy);
  clearLevel(restored);nextTinHelmLevel(restored);
  assert.equal(pile(restored,'dungeon').cards.length,14);
  const form=new FormData();form.set('race','orc');form.set('job','oracle');form.set('bonusRooms','on');
  const next=startOpening(configureTinHelmOpening(restored,form));
  assert.equal(pile(next,'dungeon').cards.length,16);
});
test('enemy HP and rewards follow the card; skipped enemies never get victory rewards',()=>{
  for(const [id,favor,food,shards] of [['rats',1,1,0],['possessor',2,0,1],['mimic',1,0,0]]){
    const s=begin(),f=token(s,'food').value;exploreTinHelm(s,'enter');takeTinHelmComponent(s,'th-enemy-'+id);
    assert.equal(token(s,'enemy').value,tinHelmAssets.find(a=>a.id==='th-enemy-'+id).hp+1);assert.throws(()=>defeatTinHelmEnemy(s));assert.throws(()=>finishTinHelmRoom(s));
    token(s,'enemy').value=0;defeatTinHelmEnemy(s);assert.equal(token(s,'favor').value,favor);assert.equal(token(s,'food').value,f+food);assert.equal(token(s,'shards').value,shards);
    assert.ok(pile(s,'enemies').cards.includes('th-enemy-'+id));finishTinHelmRoom(s);validateSession(s);
  }
});

test('loot is moved only once, and reference score and terminal states follow saved counters',()=>{
  const s=begin(),before=cards(s).sort();takeTinHelmComponent(s,'th-loot-sword');assert.throws(()=>takeTinHelmComponent(s,'th-loot-sword'));assert.deepEqual(cards(s).sort(),before);
  token(s,'shards').value=3;assert.equal(tinHelmStatus(s).outcome,'won');assert.equal(tinHelmStatus(s).score,51);assert.throws(()=>exploreTinHelm(s,'enter'));
  assert.equal(tinHelmStatus(migrateSession(JSON.parse(JSON.stringify(s)))).outcome,'won');
  token(s,'health').value=0;assert.equal(tinHelmStatus(s).outcome,'lost');
});

test('track adjustments clamp to combined stats and drag positions follow rotated mats',()=>{
  const s=begin(),hp=token(s,'health');adjustTinHelmToken(s,hp,100);assert.equal(hp.value,9);adjustTinHelmToken(s,hp,-100);assert.equal(hp.value,0);
  const mat=s.objects.find(o=>o.assetId==='th-track-health');mat.rotation=90;
  const anchor=tinHelmAnchors(s,'health').find(a=>a.value===7);Object.assign(hp,{x:anchor.x+1,y:anchor.y+1});dropTinHelmToken(s,hp);assert.equal(hp.value,7);assert.equal(hp.x,anchor.x);
  hp.x+=140;dropTinHelmToken(s,hp);assert.equal(hp.x,anchor.x);assert.equal(hp.y,anchor.y);
  adjustTinHelmToken(s,token(s,'food'),50);assert.equal(token(s,'food').value,5);
});

test('locked, missing and contaminated piles reject operations before mutation',()=>{
  for(const corrupt of [s=>pile(s,'result').locked=true,s=>pile(s,'dungeon').cards.push('th-loot-sword'),s=>delete pile(s,'dungeon').thProgress]){
    const s=begin();corrupt(s);const before=structuredClone(s);assert.throws(()=>exploreTinHelm(s,'enter'));assert.deepEqual(s,before);
  }
  const s=begin();clearLevel(s);pile(s,'discard').cards[0]=pile(s,'discard').cards[1];const before=structuredClone(s);assert.throws(()=>nextTinHelmLevel(s));assert.deepEqual(s,before);
  s.mode='edit';assert.throws(()=>exploreTinHelm(s,'enter'));
});

test('history, custom hero reset, and saved opening retain all Tin Helm state',()=>{
  const project=createProject('tin-helm'),codec=createHistoryCodec(),before=codec.capture(project);
  const form=new FormData();form.set('race','catfolk');form.set('job','alchemist');
  const s=startOpening(configureTinHelmOpening(project,form));validateSession(s);assert.equal(token(s,'health').value,11);
  assert.equal(s.setupProfiles.length,13);assert.equal(s.activeSetupProfileId,'th-custom');
  assert.equal(s.setupProfiles.find(p=>p.id==='th-human-footpad').name,'人类 · 潜行者');
  assert.equal(startOpening(s).objects.find(o=>o.thRole==='race').assetId,'th-hero-catfolk');
  exploreTinHelm(s,'skip');const after=codec.capture(s);
  assert.equal(pile(codec.restore(before),'dungeon').cards.length,12);assert.equal(pile(codec.restore(after),'map').cards.length,1);
  assert.equal(progress(codec.restore(after)).thChoice,'skip');
  assert.ok(deckEntries(pile(codec.restore(after),'result')).every(a=>!a.faceUp));
});

test('the opening chooser carries the edition from the first step through race and job',()=>{
  const project=createProject('tin-helm');
  const editions=tinHelmOpeningHTML(project);
  assert.match(editions,/加入地城扩展/);
  assert.match(editions,/16 张牌 · 每层 8 个房间/);
  assert.match(tinHelmOpeningHTML(project,'expanded'),/data-opening-step="expanded:human"/);
  const jobs=tinHelmOpeningHTML(project,'expanded:human');
  assert.match(jobs,/选择职业/);
  assert.doesNotMatch(jobs,/name="job" value="alchemist"/);
  assert.match(jobs,/type="hidden" name="bonusRooms"/);
  assert.doesNotMatch(tinHelmOpeningHTML(project,'base:human'),/name="bonusRooms"/);
  const form=new FormData();form.set('race','human');form.set('job','alchemist');
  assert.throws(()=>configureTinHelmOpening(project,form));
  form.set('job','footpad');
  assert.equal(configureTinHelmOpening(project,form).activeSetupProfileId,'th-human-footpad');
  form.set('bonusRooms','on');
  const s=startOpening(configureTinHelmOpening(project,form));
  assert.equal(pile(s,'dungeon').cards.length,16);
  assert.equal(s.activeSetupProfileId,'th-custom');
});

test('game dialogs escape imported card names and use canonical hero data',()=>{
  const s=begin();s.assets.find(a=>a.id==='th-loot-sword').name='<img src=x onerror=alert(1)>';
  s.assets.find(a=>a.id==='th-hero-gnome').raceName='<svg onload=alert(1)>';
  progress(s).thRooms='<svg onload=alert(1)>';token(s,'favor').value='<svg onload=alert(1)>';
  assert.ok(tinHelm.catalog(s).includes('&lt;img'));assert.ok(!tinHelm.journal(s).includes('<svg'));
  assert.doesNotMatch(tinHelm.markers(s),/<svg/);
});

test('old room markers migrate to deck progress without changing the active room or card faces',()=>{
  const s=begin();exploreTinHelm(s,'skip');s.tinHelmLayout=2;
  const activeResult=deckEntries(pile(s,'result'));
  for(const table of [s,s.initialSetup]){
    const deck=pile(table,'dungeon');
    table.objects.push({...baseObject('token',1250,608),kind:'th-room',name:'房间',...deck.thProgress});
    delete deck.thProgress;
  }
  const migrated=migrateSession(s);
  assert.equal(token(migrated,'room'),undefined);
  assert.equal(token(migrated.initialSetup,'room'),undefined);
  assert.equal(progress(migrated).thChoice,'skip');
  assert.deepEqual(deckEntries(pile(migrated,'result')),activeResult);
  assert.equal(tinHelm.deckActions(migrated,pile(migrated,'map'))[0].action,'th-finish');
  finishTinHelmRoom(migrated);assert.equal(progress(migrated).value,1);
  assert.equal(progress(migrated.initialSetup).value,0);
});

test('old reference cards unfold and occupied retired slots keep their cards',()=>{
  const old=begin();old.tinHelmLayout=4;
  const reverseIds=new Set(['th-ref-altar-back','th-ref-grove-back','th-ref-shrine-back']);
  old.assets=old.assets.filter(a=>!reverseIds.has(a.id));
  for(const table of [old,old.initialSetup]){
    table.objects=table.objects.filter(o=>!reverseIds.has(o.assetId));
    for(const o of table.objects.filter(o=>o.thRole==='reference'))Object.assign(o,{type:'card',faceUp:false});
    table.objects.push({...baseObject('deck',229,745),thRole:'spent',cards:[],fixedPosition:true});
    table.objects.push({...baseObject('deck',1455,745),thRole:'charmed',cards:[],fixedPosition:true});
  }
  pile(old,'charmed').cards.push(pile(old,'enemies').cards.pop());
  pile(old,'charmed').faceUp=false;
  const migrated=migrateSession(old);
  assert.equal(pile(migrated,'spent'),undefined);
  assert.equal(pile(migrated,'charmed').fixedPosition,false);
  assert.deepEqual(deckEntries(pile(migrated,'charmed')),deckEntries(pile(old,'charmed')));
  assert.equal(pile(migrated,'bonus-rooms').name,'扩展地城');
  assert.equal(pile(migrated,'bonus-rooms').y,pile(migrated,'gear').y);
  const references=migrated.objects.filter(o=>o.thRole==='reference').sort((a,b)=>a.x-b.x);
  assert.equal(references.length,7);assert.equal(references[0].assetId,'th-ref-charm');
  assert.ok(references.every(o=>o.type==='board'&&o.y===references[0].y&&migrated.assets.some(a=>a.id===o.assetId)));
});
