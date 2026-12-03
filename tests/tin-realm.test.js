import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
import {adjustTokenValue,baseObject,canMoveObject,captureSetup,deckEntries,drawDeckCard,replaceDeckEntries,rollDieValue,validateSession} from '../src/model.js';
import {loadGame} from '../src/game-registry.js';
import {cardDropPlan,snapCardOnto} from '../src/interactions.js';
import {createPlaySession,prepareSession,startOpening} from '../src/project-session.js';
import {equipmentCards,gear,heroes,maps,tinRealmAssets,tracks} from '../src/games/tin-realm-data.js';
import {createTinRealmSession,tinRealm} from '../src/games/tin-realm.js';

const role=(s,id)=>s.objects.find(o=>o.trRole===id);
const physical=s=>s.objects.flatMap(o=>o.type==='deck'?o.cards:o.type==='card'?[o.assetId]:[]);

test('the Chinese physical components have local art and the correct duplex pairs',async()=>{
  const source=JSON.parse(await readFile(new URL('../public/assets/tin-realm/manifest.json',import.meta.url),'utf8'));
  assert.equal(source.cards.length,50);
  for(const a of tinRealmAssets){
    for(const path of [a.front,a.back].filter(Boolean))await access(new URL(`../public${path}`,import.meta.url));
    const pair=source.cards.find(c=>c.id===a.id.slice(3));
    if(pair)assert.deepEqual([a.front,a.back].map(x=>x.split('/tin-realm/')[1]),[pair.front,pair.back]);
    else assert.ok(equipmentCards.includes(a)&&a.front.startsWith('/assets/tin-helm/'));
  }
  assert.equal(maps.length,4);assert.equal(tracks.length,4);
});

test('the plaza opens the role picker before starting the free table',async()=>{
  assert.equal(await loadGame('tin-realm'),tinRealm);
  const s=validateSession(createTinRealmSession(()=>.18)),pending=createPlaySession(s,'example:tin-realm');
  assert.equal(pending.awaitingOpening,true);
  assert.deepEqual(pending.objects,[]);
  assert.match(tinRealm.openingFormHTML(pending,''),/选择种族/);
  assert.match(tinRealm.openingFormHTML(pending,'dwarf'),/选择职业/);
  assert.doesNotMatch(tinRealm.openingFormHTML(pending,'dwarf'),/name="job" value="dwarf"/);
  const p=startOpening(tinRealm.configureOpening(pending,new URLSearchParams({race:'dwarf',job:'caveman'})));
  assert.equal(p.awaitingOpening,undefined);
  assert.equal(p.settings.snap,false);
  assert.ok(!tinRealm.toolbar&&!tinRealm.act);
  assert.match(tinRealm.journal(p),/不执行游戏规则/);
  assert.ok(p.objects.every(o=>!o.locked&&!o.trJourney));
  assert.ok(!p.objects.some(o=>o.trRole?.startsWith('travel-')));
  for(const asset of [...maps,...tracks]){
    const surface=p.objects.find(o=>o.assetId===asset.id);
    assert.equal(canMoveObject(surface,'play'),false);
    assert.equal(canMoveObject(surface,'edit'),true);
  }
  assert.equal(canMoveObject(role(p,'marker-health'),'play'),true);
  assert.deepEqual([role(p,'exploration').cards.length,role(p,'loot').cards.length,role(p,'enemies').cards.length],[13,9,9]);
  assert.deepEqual([role(p,'exploration').faceUp,role(p,'loot').faceUp,role(p,'enemies').faceUp],[true,false,false]);
  assert.deepEqual(deckEntries(role(p,'race')),[{assetId:'tr-hero-dwarf',faceUp:true}]);
  assert.deepEqual(deckEntries(role(p,'job')),[{assetId:'tr-hero-caveman',faceUp:false}]);
  assert.equal(role(p,'marker-health').value,13);assert.equal(role(p,'marker-energy').value,10);assert.equal(role(p,'marker-food').value,1);
  assert.equal(new Set(physical(p)).size,physical(p).length);
  assert.equal(tinRealmAssets.length,p.assets.length);
});

test('all race and job pairs set up the correct card faces, equipment and stats without reserves',()=>{
  const pending=createPlaySession(createTinRealmSession(),'example:tin-realm');
  assert.throws(()=>tinRealm.configureOpening(pending,new URLSearchParams({race:'satyr',job:'satyr'})),/请选择不同卡牌/);
  for(const race of Object.values(heroes))for(const job of Object.values(heroes)){
    if(race===job)continue;
    const s=startOpening(tinRealm.configureOpening(pending,new URLSearchParams({race:race.key,job:job.key})));
    assert.deepEqual(deckEntries(role(s,'race')),[{assetId:race.id,faceUp:true}]);
    assert.deepEqual(deckEntries(role(s,'job')),[{assetId:job.id,faceUp:false}]);
    assert.deepEqual(s.objects.filter(o=>o.trRole?.startsWith('gear-')).flatMap(deckEntries),job.gear.map(key=>gear[key]));
    assert.deepEqual(['health','energy','food'].map(key=>role(s,`marker-${key}`).value),[race.hp+job.bonusHp,race.energy+job.bonusEnergy,race.food]);
    assert.ok(role(s,'exploration').cards.includes('tr-explore-dead-zone'));
    assert.ok(role(s,'loot').cards.includes('tr-loot-redemption'));
    assert.ok(!s.objects.some(o=>o.trRole?.startsWith('reserve-')));
  }
});

test('the last option on each opening step randomizes only that choice',()=>{
  const pending=createPlaySession(createTinRealmSession(),'example:tin-realm');
  const racePage=tinRealm.openingFormHTML(pending,'');
  assert.equal([...racePage.matchAll(/data-opening-step="([^"]+)"/g)].at(-1)[1],'random');
  const jobPage=tinRealm.openingFormHTML(pending,'random',()=>.99);
  assert.match(jobPage,/已选半羊人/);
  assert.match(jobPage,/name="race" value="satyr"/);
  const choices=[...jobPage.matchAll(/name="job" value="([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(choices,['dwarf','caveman','elf','random']);
  const form=new URLSearchParams({race:'satyr',job:'random'});
  const s=startOpening(tinRealm.configureOpening(pending,form,()=>.99));
  assert.deepEqual(deckEntries(role(s,'race')),[{assetId:'tr-hero-satyr',faceUp:true}]);
  assert.deepEqual(deckEntries(role(s,'job')),[{assetId:'tr-hero-elf',faceUp:false}]);
});

test('new openings use the Tin Helm-style regions and keep a clear journey area',()=>{
  const s=createTinRealmSession(()=>.5),{zones}=tinRealm.tableLayout(s);
  const journey=zones.find(z=>z.label==='旅途区').box;
  const [left,top,width,height]=journey;
  const [bagLeft,bagTop,bagWidth]=zones.find(z=>z.label==='行囊').box;
  assert.equal(s.name,'锡之国度');
  assert.equal(s.settings.theme,'forest');
  assert.ok(role(s,'job').x<role(s,'map-0').x);
  assert.ok(role(s,'track-health').x>role(s,'map-3').x);
  assert.ok(role(s,'exploration').y>role(s,'map-0').y);
  assert.ok(role(s,'ref-0').y>top+height);
  assert.ok(bagLeft+bagWidth<=left);
  for(const gear of s.objects.filter(o=>o.trRole?.startsWith('gear-')))assert.ok(gear.y+gear.height/2<bagTop);
  for(const o of s.objects){
    assert.ok(o.x+o.width/2<=left||o.x-o.width/2>=left+width||
      o.y+o.height/2<=top||o.y-o.height/2>=top+height,`${o.trRole} overlaps the journey area`);
  }
});

test('fixed component slots keep their positions and accept a loose card with its current face',()=>{
  const s=createTinRealmSession(()=>.5),job=role(s,'job'),gear=role(s,'gear-1'),ref=role(s,'ref-0');
  for(const slot of [job,gear,ref,role(s,'gear-2')]){
    assert.equal(slot.maxCards,1);assert.equal(canMoveObject(slot,'play'),false);assert.equal(canMoveObject(slot,'edit'),true);
  }
  const card=drawDeckCard(s,job,0,undefined,{x:job.x+12,y:job.y-8});
  assert.equal(job.cards.length,0);assert.equal(card.faceUp,false);
  Object.assign(card,{x:gear.x,y:gear.y});
  assert.equal(cardDropPlan(s,card).target,null,'an occupied slot cannot accept another card');
  Object.assign(card,{x:job.x+12,y:job.y-8});
  const {target}=cardDropPlan(s,card);
  assert.equal(target,job);assert.ok(snapCardOnto(s,card,target));
  assert.deepEqual(deckEntries(job),[{assetId:'tr-hero-caveman',faceUp:false}]);
  assert.ok(!s.objects.includes(card));
  const loose=drawDeckCard(s,ref,0,true,role(s,'map-0'));
  assert.equal(cardDropPlan(s,loose).target,null,'the map is not a card slot');
  validateSession(s);
});

test('journey locations join either edge with aligned tops even when grid snap is off',()=>{
  for(const [version,x,y] of [[4,680,735],[3,450,820]]){
    const s=createTinRealmSession(()=>.5),deck=role(s,'exploration');
    s.tinRealmLayout=version;
    s.objects=[deck];
    const anchor=drawDeckCard(s,deck,0,true,{x,y});
    const moving=drawDeckCard(s,deck,0,false,{x,y});
    Object.assign(moving,{width:100,height:145,rotation:180});
    const options={placementWithoutSnap:tinRealm.placementWithoutSnap,placementFor:tinRealm.cardPlacement};
    for(const direction of [-1,1]){
      Object.assign(moving,{x:x+direction*111,y:y-21});
      const before=structuredClone(s);
      const plan=cardDropPlan(s,moving,[moving.id],options);
      assert.equal(plan.target,null);
      assert.deepEqual([plan.placement.x,plan.placement.y,plan.placement.rotation],[x+direction*125,y-30,180]);
      assert.equal(plan.placement.guides[0].from.x,x+direction*75);
      assert.deepEqual(s,before);
      assert.equal(cardDropPlan(s,moving,[moving.id],{...options,forceMerge:true}).placement,null);
    }
    Object.assign(moving,{x:x+111,y:y-21});
    drawDeckCard(s,deck,0,true,{x:x+150,y});
    assert.equal(cardDropPlan(s,moving,[moving.id],options).placement,null,'an occupied joint cannot overlap another location');
    moving.x=x-111;
    moving.assetId=maps[0].id;
    assert.equal(cardDropPlan(s,moving,[moving.id],options).placement,null,'other cards do not join the journey');
    moving.assetId=anchor.assetId;
    Object.assign(anchor,{y:300});Object.assign(moving,{y:279});
    assert.equal(cardDropPlan(s,moving,[moving.id],options).placement,null,'no journey snap outside its section');
  }
});

test('map faces, cards, dice and markers use the normal table model, with no chained resolution',()=>{
  const s=createTinRealmSession(()=>.18),map=role(s,'map-0'),pawn=role(s,'marker-route'),die=role(s,'die-0'),explore=role(s,'exploration'),target=role(s,'result');
  assert.equal(map.type,'card');assert.equal(s.assets.find(a=>a.id===map.assetId).back,'/assets/tin-realm/cards/map-start-back.webp');
  const before={x:pawn.x,y:pawn.y,value:pawn.value};map.faceUp=false;map.x+=25;
  assert.deepEqual({x:pawn.x,y:pawn.y,value:pawn.value},before);
  const top=explore.cards.at(-1);
  drawDeckCard(s,explore,explore.cards.length-1,false,{deck:target});
  assert.deepEqual(deckEntries(target),[{assetId:top,faceUp:false}]);
  assert.equal(explore.cards.length,12);assert.equal(role(s,'place').cards.length,0);
  pawn.x+=101;pawn.y-=40;
  assert.equal(adjustTokenValue(s,pawn,1),true);assert.equal(pawn.value,1);assert.equal(pawn.x,before.x+101);
  die.value=rollDieValue(die,()=>.99);assert.equal(die.value,6);
  assert.equal(role(s,'marker-health').value,13);assert.equal(role(s,'marker-day').value,1);
  validateSession(s);
});

function onCard(o,[u,v]){
  const x=(u-.5)*o.width,y=(v-.5)*o.height,a=o.rotation*Math.PI/180;
  return {x:o.x+x*Math.cos(a)-y*Math.sin(a),y:o.y+x*Math.sin(a)+y*Math.cos(a)};
}
const position=({x,y})=>({x,y});

test('all printed stat markers snap to their own transformed track and take the printed value',async()=>{
  const {cards}=JSON.parse(await readFile(new URL('../public/assets/tin-realm/manifest.json',import.meta.url),'utf8'));
  const s=createTinRealmSession(()=>.5);
  const cases=[['health','health','healthPoison'],['poison','health','healthPoison'],['energy','energy-food','energy'],['food','energy-food','food'],['favor','favor','favor'],['day','time-enemy','day'],['enemy','time-enemy','enemyHealth']];
  assert.equal(s.settings.snap,false,'printed tracks do not require the global grid');
  for(const [key,track,scale] of cases){
    const marker=role(s,`marker-${key}`),card=role(s,`track-${track}`);
    Object.assign(card,{x:1240,y:430,width:190,height:248,rotation:137});
    for(const [value,xy] of Object.entries(cards.find(a=>a.id===`track-${track}`).centers[scale])){
      const point=onCard(card,xy);
      Object.assign(marker,{x:point.x+3,y:point.y-2});
      tinRealm.onTokenDrop(s,marker);
      assert.deepEqual([position(marker),marker.value],[point,+value],`${key} ${value}`);
    }
    card.x+=420;
  }
});

test('off-track and locked pieces stay put; wheel and drag share the same track values',()=>{
  const s=createTinRealmSession(()=>.5),health=role(s,'marker-health'),food=role(s,'marker-food'),dy=role(s,'marker-day');
  const healthCard=role(s,'track-health'),supplyCard=role(s,'track-energy-food');
  const energy=onCard(supplyCard,[.4567,.258]),wrong=onCard(healthCard,[.759,.234]);
  Object.assign(food,energy);tinRealm.onTokenDrop(s,food);assert.deepEqual([position(food),food.value],[energy,1]);
  Object.assign(food,wrong);tinRealm.onTokenDrop(s,food);assert.deepEqual([position(food),food.value],[wrong,1]);
  assert.equal(adjustTokenValue(s,food,1,tinRealm.adjustToken),true);
  assert.deepEqual([position(food),food.value],[onCard(supplyCard,[.7535,.6197]),2]);
  assert.equal(adjustTokenValue(s,dy,-1,tinRealm.adjustToken),false);
  Object.assign(health,{x:wrong.x-3,y:wrong.y+2,locked:true});
  const where=position(health);tinRealm.onTokenDrop(s,health);assert.deepEqual([position(health),health.value],[where,13]);
  health.locked=false;healthCard.faceUp=false;tinRealm.onTokenDrop(s,health);assert.deepEqual([position(health),health.value],[where,13]);
  healthCard.faceUp=true;tinRealm.onTokenDrop(s,health);assert.deepEqual([position(health),health.value],[wrong,4]);
  const unrelated={...baseObject('token',0,0),kind:'disc',value:0};
  assert.equal(adjustTokenValue(s,unrelated,1,tinRealm.adjustToken),true);assert.equal(unrelated.value,1);
});

test('a drop just outside the track card still snaps to the nearest parking spot',()=>{
  const s=createTinRealmSession(()=>.5),enemy=role(s,'marker-enemy'),card=role(s,'track-time-enemy');
  card.rotation=90;enemy.value=3;
  Object.assign(enemy,onCard(card,[.7481,1.025]));
  tinRealm.onTokenDrop(s,enemy);
  assert.deepEqual([position(enemy),enemy.value],[onCard(card,[.7481,.95]),0]);
});

test('traveler follows actual route faces across moved map cards and persists the new position',async()=>{
  const s=createTinRealmSession(()=>.5,{mask:'1001'}),p=role(s,'marker-route'),start=role(s,'map-0'),central=role(s,'map-1'),finish=role(s,'map-3');
  assert.deepEqual(position(p),onCard(start,[.5581,.1514]));
  Object.assign(start,{x:70,y:275,rotation:180});
  const point=onCard(start,[.1959,.7115]);Object.assign(p,{x:point.x-7,y:point.y+4});
  tinRealm.onTokenDrop(s,p);assert.deepEqual([position(p),p.value],[point,2]);
  const campsite=onCard(central,[.3973,.4282]);Object.assign(p,{x:campsite.x+7,y:campsite.y-4});
  tinRealm.onTokenDrop(s,p);assert.deepEqual([position(p),p.value],[campsite,5]);
  assert.equal(adjustTokenValue(s,p,1,tinRealm.adjustToken),true);
  assert.deepEqual([position(p),p.value],[onCard(central,[.611,.1601]),6]);
  const destination=onCard(finish,[.751,.1059]);Object.assign(p,{x:destination.x+8,y:destination.y});
  tinRealm.onTokenDrop(s,p);assert.deepEqual([position(p),p.value],[destination,13]);
  assert.equal(adjustTokenValue(s,p,1,tinRealm.adjustToken),false);
  assert.equal(role(s,'marker-day').value,1);
  assert.deepEqual(await prepareSession(JSON.parse(JSON.stringify(s))),s);
});

test('edited layouts retain order and coordinates, while default decks shuffle on a restart',async()=>{
  const s=createTinRealmSession(()=>0);
  assert.notDeepEqual(role(s,'exploration').cards,role(startOpening(s,undefined,()=>.99),'exploration').cards);
  const edited=structuredClone(s);role(edited,'map-2').faceUp=false;role(edited,'map-2').x=901;
  role(edited,'exploration').setupOrder='fixed';role(edited,'exploration').cards.reverse();
  edited.setup=captureSetup(edited,{name:'我的摆放'});
  const restored=await prepareSession(JSON.parse(JSON.stringify(edited)));
  const replay=startOpening(restored,undefined,()=>0);
  assert.equal(role(replay,'map-2').x,901);assert.equal(role(replay,'map-2').faceUp,false);
  assert.deepEqual(role(replay,'exploration').cards,role(edited,'exploration').cards);
});

function looseSlots(table){
  table.objects=table.objects.flatMap(o=>{
    if(!/^(race|job|ref-\d+|gear-\d+)$/.test(o.trRole))return [o];
    const {cards,fixedPosition,maxCards,snapCards,setupOrder,name,...rest}=o;
    if(!cards.length)return [];
    const i=Number(o.trRole.split('-')[1]);
    const [x,y,width,height]=o.trRole==='race'?[1088,730,150,205]:
      o.trRole==='job'?[1260,730,150,205]:
      o.trRole.startsWith('gear-')?[1055+125*i,982,110,151]:[1088+167*i,490,130,177];
    return [{...rest,x,y,width,height,type:'card',assetId:cards[0],trRole:o.trRole.startsWith('gear-')?`item-${cards[0]}`:o.trRole}];
  });
}

test('version 1 saves gain fixed slots without moving loose cards or changing their faces',async()=>{
  const original=createTinRealmSession(()=>.5);
  original.tinRealmLayout=1;
  looseSlots(original);looseSlots(original.initialSetup);
  const moved=role(original,'ref-0'),job=role(original,'job');
  Object.assign(moved,{x:430,y:790,faceUp:false});
  job.rotation=180;job.width=141;
  original.setup=captureSetup(original,{name:'玩家开局'});
  original.setupProfiles=[{id:'MY',name:'玩家开局',setup:structuredClone(original.setup)}];original.activeSetupProfileId='MY';
  const migrated=await prepareSession(original);
  assert.deepEqual(migrated.objects.find(o=>o.id===moved.id),moved);
  assert.deepEqual(deckEntries(migrated.objects.find(o=>o.type==='deck'&&o.trRole==='ref-0')),[]);
  assert.deepEqual([role(migrated,'job').id,role(migrated,'job').rotation,role(migrated,'job').width],[job.id,180,141]);
  assert.deepEqual(deckEntries(role(migrated,'job')),[{assetId:job.assetId,faceUp:false}]);
  assert.deepEqual(physical(migrated).sort(),physical(original).sort());
  assert.equal(role(migrated.setupProfiles[0].setup,'job').fixedPosition,true);
  assert.deepEqual(await prepareSession(migrated),migrated);
});

test('version 2 saves fix the existing map and tracks in live play and authored openings',async()=>{
  const original=createTinRealmSession(()=>.5);
  original.tinRealmLayout=2;
  const map=role(original,'map-0'),track=role(original,'track-health');
  for(const table of [original,original.initialSetup]){
    for(const o of table.objects)if(o.trRole?.startsWith('map-')||o.trRole?.startsWith('track-'))delete o.fixedPosition;
  }
  Object.assign(map,{x:196,faceUp:false});
  Object.assign(track,{y:580,rotation:90});
  original.setup=captureSetup(original,{name:'自选布局'});
  original.setupProfiles=[{id:'MY',name:'自选布局',setup:structuredClone(original.setup)}];original.activeSetupProfileId='MY';
  const migrated=await prepareSession(original);
  assert.deepEqual(role(migrated,'map-0'),{...map,fixedPosition:true});
  assert.deepEqual(role(migrated,'track-health'),{...track,fixedPosition:true});
  assert.deepEqual(role(migrated,'job'),role(original,'job'));
  assert.equal(role(migrated.initialSetup,'map-1').fixedPosition,true);
  assert.equal(role(migrated.setupProfiles[0].setup,'track-health').fixedPosition,true);
  assert.equal(canMoveObject(role(startOpening(migrated),'map-0')),false);
});

test('version 3 saves keep their layout and adopt the new default title',async()=>{
  const s=createTinRealmSession(()=>.5);
  s.name='锡王国';s.initialSetup.name='锡王国 · 自由沙盘';s.tinRealmLayout=3;
  role(s,'map-0').x=150;role(s,'map-0').y=247;
  const restored=await prepareSession(s);
  assert.equal(restored.name,'锡之国度');
  assert.equal(restored.initialSetup.name,'锡之国度 · 自由沙盘');
  assert.deepEqual(restored.objects,s.objects);
  assert.ok(tinRealm.tableLayout(restored).zones.some(z=>z.className.includes('tr-mat')));
  s.name='我的旅途';
  assert.equal((await prepareSession(s)).name,s.name);
});

function legacy(){
  const s=createTinRealmSession(()=>.7);
  delete s.tinRealmLayout;s.meta.rules='单人规则模式。探索、旅途拼接、地图移动、事件、战斗、补给和胜负由工坊结算。';
  const map=s.assets.find(a=>a.id==='tr-map-start');
  s.assets=s.assets.filter(a=>a!==map);
  s.assets.push({...map,id:'tr-map-start-front',type:'board',back:undefined},{...map,id:'tr-map-start-back',type:'board',front:map.back,back:undefined});
  s.assets.find(a=>a.id==='tr-track-health').type='board';
  const turn={race:'elf',job:'satyr',mask:'1001',deadZone:true,redemption:true};
  for(const table of [s,s.initialSetup]){
    looseSlots(table);
    delete role(table,'map-0').fixedPosition;
    delete role(table,'track-health').fixedPosition;
    Object.assign(role(table,'map-0'),{type:'board',assetId:'tr-map-start-back',faceUp:undefined});
    Object.assign(role(table,'track-health'),{type:'board',faceUp:undefined});
    Object.assign(role(table,'marker-route'),{trJourney:turn});
    for(const o of table.objects)o.locked=true;
  }
  s.objects.push({...baseObject('deck',420,813),trRole:'travel-0',width:157,height:216,faceUp:true,fixedPosition:true,maxCards:1,cards:[],locked:true});
  const top=role(s,'exploration').cards.pop(),next=role(s,'exploration').cards.pop();
  s.objects.push({...baseObject('deck',591,813),trRole:'travel-1',width:157,height:216,faceUp:true,fixedPosition:true,maxCards:1,cards:[top],locked:true});
  replaceDeckEntries(role(s,'discard'),[{assetId:next,faceUp:false}]);
  role(s,'marker-route').x=325;role(s,'marker-day').value=4;
  const auth={...baseObject('card',508,101),assetId:'tr-hero-elf',faceUp:true,locked:true};s.objects.push(auth);
  s.setup=captureSetup(s,{name:'玩家保存'});
  s.setupProfiles=[{id:'MY',name:'玩家保存',setup:structuredClone(s.setup)}];s.activeSetupProfileId='MY';
  return s;
}

test('legacy guided runs become a free table without discarding live cards or rearranging the player layout',async()=>{
  const original=legacy(),s=await prepareSession(JSON.parse(JSON.stringify(original)));
  assert.equal(s.tinRealmLayout,3);assert.match(s.meta.rules,/自由沙盘/);
  assert.equal(role(s,'map-0').id,role(original,'map-0').id);assert.equal(role(s,'map-0').x,role(original,'map-0').x);
  assert.equal(role(s,'map-0').type,'card');assert.equal(role(s,'map-0').faceUp,false);
  assert.equal(role(s,'track-health').type,'card');assert.equal(role(s,'track-health').locked,false);
  assert.equal(canMoveObject(role(s,'map-0')),false);assert.equal(canMoveObject(role(s,'track-health')),false);
  assert.equal(role(s,'marker-route').x,325);assert.equal(role(s,'marker-route').trJourney,undefined);assert.equal(role(s,'marker-day').value,4);
  assert.equal(role(s,'travel-0'),undefined);assert.equal(role(s,'travel-1').fixedPosition,false);
  for(const key of ['travel-1','exploration','discard'])assert.deepEqual(deckEntries(role(s,key)),deckEntries(role(original,key)));
  assert.ok(s.objects.find(o=>o.id===original.objects.at(-1).id).locked);
  assert.equal(role(s.setup,'marker-route').trJourney,undefined);assert.equal(role(s.setupProfiles[0].setup,'map-0').type,'card');
  assert.equal(role(s.initialSetup,'exploration').cards.length,13);assert.equal(role(s.initialSetup,'loot').cards.length,9);
  assert.deepEqual(deckEntries(role(s.initialSetup,'job')),[{assetId:'tr-hero-satyr',faceUp:false}]);
  assert.equal(role(s.initialSetup,'map-3').faceUp,false);
  assert.deepEqual(await prepareSession(s),s);
});
