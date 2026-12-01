import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
import {adjustTokenValue,baseObject,canMoveObject,captureSetup,deckEntries,drawDeckCard,replaceDeckEntries,rollDieValue,validateSession} from '../src/model.js';
import {loadGame} from '../src/game-registry.js';
import {createPlaySession,prepareSession,startOpening} from '../src/project-session.js';
import {equipmentCards,maps,tinRealmAssets,tracks} from '../src/games/tin-realm-data.js';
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

test('the plaza starts an unlocked free table without an opening dialog or guided turn state',async()=>{
  assert.equal(await loadGame('tin-realm'),tinRealm);
  const s=validateSession(createTinRealmSession(()=>.18)),p=createPlaySession(s,'example:tin-realm');
  assert.equal(p.awaitingOpening,undefined);
  assert.equal(p.settings.snap,false);
  assert.ok(!tinRealm.toolbar&&!tinRealm.act&&!tinRealm.openingFormHTML);
  assert.match(tinRealm.journal(p),/不执行游戏规则/);
  assert.ok(p.objects.every(o=>!o.locked&&!o.trJourney));
  assert.ok(!p.objects.some(o=>o.trRole?.startsWith('travel-')));
  assert.deepEqual([role(p,'exploration').cards.length,role(p,'loot').cards.length,role(p,'enemies').cards.length],[12,8,9]);
  assert.deepEqual([role(p,'exploration').faceUp,role(p,'loot').faceUp,role(p,'enemies').faceUp],[true,false,false]);
  assert.equal(role(p,'race').assetId,'tr-hero-dwarf');assert.equal(role(p,'job').faceUp,false);
  assert.equal(role(p,'marker-health').value,13);assert.equal(role(p,'marker-energy').value,10);assert.equal(role(p,'marker-food').value,1);
  assert.equal(new Set(physical(p)).size,physical(p).length);
  assert.equal(tinRealmAssets.length,physical(p).length);
});

test('map faces, cards, dice and markers use the normal table model, with no chained resolution',()=>{
  const s=createTinRealmSession(()=>.18),map=role(s,'map-0'),pawn=role(s,'marker-route'),die=role(s,'die-0'),explore=role(s,'exploration'),target=role(s,'result');
  assert.equal(map.type,'card');assert.ok(canMoveObject(map));assert.equal(s.assets.find(a=>a.id===map.assetId).back,'/assets/tin-realm/cards/map-start-back.webp');
  const before={x:pawn.x,y:pawn.y,value:pawn.value};map.faceUp=false;map.x+=25;
  assert.deepEqual({x:pawn.x,y:pawn.y,value:pawn.value},before);
  const top=explore.cards.at(-1);
  drawDeckCard(s,explore,explore.cards.length-1,false,{deck:target});
  assert.deepEqual(deckEntries(target),[{assetId:top,faceUp:false}]);
  assert.equal(explore.cards.length,11);assert.equal(role(s,'place').cards.length,0);
  pawn.x+=101;pawn.y-=40;
  assert.equal(adjustTokenValue(s,pawn,1),true);assert.equal(pawn.value,1);assert.equal(pawn.x,before.x+101);
  die.value=rollDieValue(die,()=>.99);assert.equal(die.value,6);
  assert.equal(role(s,'marker-health').value,13);assert.equal(role(s,'marker-day').value,1);
  validateSession(s);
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

function legacy(){
  const s=createTinRealmSession(()=>.7);
  delete s.tinRealmLayout;s.meta.rules='单人规则模式。探索、旅途拼接、地图移动、事件、战斗、补给和胜负由工坊结算。';
  const map=s.assets.find(a=>a.id==='tr-map-start');
  s.assets=s.assets.filter(a=>a!==map);
  s.assets.push({...map,id:'tr-map-start-front',type:'board',back:undefined},{...map,id:'tr-map-start-back',type:'board',front:map.back,back:undefined});
  s.assets.find(a=>a.id==='tr-track-health').type='board';
  const turn={race:'elf',job:'satyr',mask:'1001',deadZone:true,redemption:true};
  for(const table of [s,s.initialSetup]){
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
  assert.equal(s.tinRealmLayout,1);assert.match(s.meta.rules,/自由沙盘/);
  assert.equal(role(s,'map-0').id,role(original,'map-0').id);assert.equal(role(s,'map-0').x,role(original,'map-0').x);
  assert.equal(role(s,'map-0').type,'card');assert.equal(role(s,'map-0').faceUp,false);
  assert.equal(role(s,'track-health').type,'card');assert.equal(role(s,'track-health').locked,false);
  assert.equal(role(s,'marker-route').x,325);assert.equal(role(s,'marker-route').trJourney,undefined);assert.equal(role(s,'marker-day').value,4);
  assert.equal(role(s,'travel-0'),undefined);assert.equal(role(s,'travel-1').fixedPosition,false);
  for(const key of ['travel-1','exploration','discard'])assert.deepEqual(deckEntries(role(s,key)),deckEntries(role(original,key)));
  assert.ok(s.objects.find(o=>o.id===original.objects.at(-1).id).locked);
  assert.equal(role(s.setup,'marker-route').trJourney,undefined);assert.equal(role(s.setupProfiles[0].setup,'map-0').type,'card');
  assert.equal(role(s.initialSetup,'exploration').cards.length,13);assert.equal(role(s.initialSetup,'loot').cards.length,9);
  assert.equal(role(s.initialSetup,'job').assetId,'tr-hero-satyr');assert.equal(role(s.initialSetup,'map-3').faceUp,false);
  assert.deepEqual(await prepareSession(s),s);
});
