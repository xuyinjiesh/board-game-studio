import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {kingdomLegacyAssets} from '../src/games/kingdom-legacy-assets.js';
import {kingdomLegacy,createKingdomLegacySession} from '../src/games/kingdom-legacy.js';
import {advanceKingdom,changeResource,createKingdomGame,destroyUndiscovered,discover,endKingdomTurn,findable,locate,nextKingdomRound,resolveDiscovery,scoreKingdom,startPreparedRound,useKingdomCard,validateKingdom,writeStageNote} from '../src/games/kingdom-legacy-rules.js';
import {classificationFor} from '../src/game-catalog.js';
import {copyProject,createPlaySession,openEditor,prepareSession,saveEditorDraft,startOpening} from '../src/project-session.js';

const fixed=()=>.5;
const untilEnd=g=>{while(g.phase==='play')endKingdomTurn(g);};
const cardNums=cards=>cards.map(c=>c.number);

test('assets: all components exist; catalog has the intended tags and weight',async()=>{
  const {cards,rules,stickers}=kingdomLegacyAssets;
  assert.deepEqual(cards.map(c=>c.number),Array.from({length:140},(_,i)=>i));
  assert.deepEqual(cards.filter(c=>c.parchment).map(c=>c.number),[23,24,30,37,47,68]);
  assert.deepEqual(cards.filter(c=>c.kind==='expansion').map(c=>c.number),[136,137,138]);
  assert.equal(stickers.length,14);assert.equal(rules.length,2);
  for(const path of [...cards.flatMap(c=>[c.front,c.back]),...rules,...stickers])await access(new URL(`../public${path}`,import.meta.url));
  assert.equal(classificationFor('kingdom-legacy').score,'2.26');
});

test('starts with only 01–10 and plays 4, then at most 2 per Advance; resources reset when cards enter',()=>{
  const g=createKingdomGame(fixed), same=createKingdomGame(fixed);
  assert.deepEqual(g,same);assert.equal(g.round,1);assert.equal(g.turn,1);
  assert.equal(g.play.length,4);assert.equal(g.deck.length,6);
  assert.deepEqual(cardNums([...g.play,...g.deck]).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);
  assert.ok([...g.play,...g.deck].every(c=>!c.turned&&!c.back));
  changeResource(g,'coin',3);advanceKingdom(g);
  assert.equal(g.play.length,6);assert.equal(g.deck.length,4);assert.equal(g.resources.coin,0);
  advanceKingdom(g);endKingdomTurn(g);
  assert.equal(g.play.length,2);assert.equal(g.turn,2);assert.equal(g.deck.length,0);
  changeResource(g,'goods',2);assert.throws(()=>advanceKingdom(g),/牌库为空/);assert.equal(g.resources.goods,2);
  endKingdomTurn(g);assert.equal(g.phase,'between');assert.equal(g.discard.length,10);assert.equal(g.resources.goods,0);
  validateKingdom(g);
});

test('manual production, notes, effect rotation, flip orientation and upgrades survive shuffling',()=>{
  const g=createKingdomGame(fixed),[producer,rotating,upgrading]=cardNums(g.play);
  useKingdomCard(g,producer,'produce',{key:'wood',count:3});
  assert.equal(g.resources.wood,3);assert.equal(locate(g,producer).area,'discard');
  assert.throws(()=>changeResource(g,'wood',-4),/资源不足/);
  writeStageNote(g,rotating,'贴纸 | X1');useKingdomCard(g,rotating,'rotate');
  assert.equal(g.turn,1);assert.equal(g.resources.wood,3);assert.equal(locate(g,rotating).area,'discard');
  assert.equal(g.notes[rotating].front,'贴纸 | X1');assert.equal(g.notes[rotating]['front-inverted'],undefined);
  writeStageNote(g,rotating,'✓ 第二格');
  useKingdomCard(g,upgrading,'upgrade-flip',true);
  assert.equal(g.turn,2);assert.equal(g.resources.wood,0);
  untilEnd(g);nextKingdomRound(g);assert.deepEqual(cardNums(g.discard.slice(-2)),[11,12]);
  startPreparedRound(g,fixed);
  assert.equal(g.round,2);assert.equal(g.turn,1);
  assert.deepEqual(locate(g,upgrading).card,{number:upgrading,back:true,turned:true});
  assert.deepEqual(locate(g,rotating).card,{number:rotating,back:false,turned:true});
  assert.equal(g.notes[rotating]['front-inverted'],'✓ 第二格');validateKingdom(g);
});

test('blocked and retained cards follow the blocker; removing it mid-turn unblocks without clearing resources',()=>{
  const g=createKingdomGame(fixed),[blocker,blocked,solo]=cardNums(g.play);
  useKingdomCard(g,blocker,'keep');useKingdomCard(g,blocked,'block',blocker);useKingdomCard(g,solo,'keep');
  assert.throws(()=>useKingdomCard(g,blocker,'block',blocked),/互相阻挡/);
  assert.throws(()=>useKingdomCard(g,blocked,'discard'),/不能/);
  endKingdomTurn(g);assert.equal(g.play.length,7);assert.equal(locate(g,blocked).card.blockedBy,blocker);
  changeResource(g,'stone',3);useKingdomCard(g,blocker,'destroy');
  assert.equal(locate(g,blocked).card.blockedBy,undefined);assert.equal(g.resources.stone,3);
  endKingdomTurn(g);endKingdomTurn(g);
  assert.equal(locate(g,solo).area,'discard');assert.equal(locate(g,blocker).area,'removed');validateKingdom(g);
});

test('found cards are unique; choice pauses queued discovery; parchment first replaces the second discovery',()=>{
  const g=createKingdomGame(fixed);untilEnd(g);nextKingdomRound(g);startPreparedRound(g,fixed);untilEnd(g);nextKingdomRound(g);
  assert.deepEqual(cardNums(g.pending),[13]);assert.equal(locate(g,14),undefined);
  assert.throws(()=>startPreparedRound(g,fixed),/先处理/);
  resolveDiscovery(g,'back');assert.equal(locate(g,13).card.back,true);assert.equal(locate(g,14).area,'discard');
  startPreparedRound(g,fixed);
  for(let n=15;n<=22;n++)discover(g,n);
  untilEnd(g);nextKingdomRound(g);
  assert.deepEqual(cardNums(g.pending),[23]);assert.equal(g.discoverLeft,0);
  discover(g,24);discover(g,25);
  resolveDiscovery(g,'parchment');resolveDiscovery(g,'parchment');
  assert.equal(locate(g,24).area,'removed');assert.equal(locate(g,25).area,'permanent');assert.equal(locate(g,26),undefined);
  assert.throws(()=>findable(g,[25]),/已发现/);assert.throws(()=>findable(g,[136]),/不属于/);
  assert.deepEqual(findable(g,[31,32,33,34]).map(c=>c.number),[31,32,33,34]);
  discover(g,31);destroyUndiscovered(g,[32,33,34]);assert.ok(locate(g,32).card.unseen);
  startPreparedRound(g,fixed);assert.equal(locate(g,25).area,'permanent');validateKingdom(g);
});

test('discovery through #70 reaches final round and preserves manual signed fame',()=>{
  const g=createKingdomGame(fixed);
  for(let n=1;g.phase!=='score'&&n<40;n++){
    untilEnd(g);if(g.phase==='score')break;
    nextKingdomRound(g);
    while(g.pending.length)resolveDiscovery(g,[23,24,30,37,47,68].includes(g.pending[0].number)?'parchment':'front');
    startPreparedRound(g,fixed);validateKingdom(g);
  }
  assert.equal(g.phase,'score');assert.ok(locate(g,70));assert.equal(locate(g,71),undefined);
  scoreKingdom(g,-3);assert.equal(g.fame,-3);assert.equal(g.phase,'complete');validateKingdom(g);
  assert.throws(()=>nextKingdomRound(g),/先结束/);
});

test('session: built-in continues from JSON; editing uses opening and custom opening remains generic',async()=>{
  let s=createKingdomLegacySession(fixed);
  assert.equal(s.initialSetup.objects.find(o=>o.klObject==='deck').cards.length,10);
  assert.match(kingdomLegacy.playSurface(s),/第 1 轮 · 第 1 回合/);
  assert.doesNotMatch(kingdomLegacy.playSurface(s),/card-13-front\.webp/);
  const top=s.kingdomLegacy.deck.at(-1).number, buried=s.kingdomLegacy.deck[0].number;
  assert.equal(kingdomLegacy.dialog(s,'kl-inspect',String(buried)),undefined);
  assert.doesNotMatch(kingdomLegacy.dialog(s,'kl-inspect',String(top)),/预览另一面/);
  const active=s.kingdomLegacy.play[0].number;
  assert.match(kingdomLegacy.dialog(s,'kl-inspect',String(active)),/预览另一面/);
  kingdomLegacy.act(s,'kl-note',`${active}|1|<script>`);
  assert.match(kingdomLegacy.dialog(s,'kl-inspect',String(active)),/1\|&lt;script&gt;/);
  kingdomLegacy.act(s,'kl-chronicle-write','|国名 | 菱形');kingdomLegacy.act(s,'kl-advance','');
  const loaded=await prepareSession(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(loaded.kingdomLegacy,s.kingdomLegacy);assert.deepEqual(copyProject(loaded).kingdomLegacy,s.kingdomLegacy);
  const seed=()=>{let n=17;return ()=>((n=n*16807%2147483647)-1)/2147483646;};
  assert.deepEqual(startOpening(loaded,undefined,seed()).kingdomLegacy,createKingdomGame(seed()));
  const fresh=createPlaySession(loaded,'example:kingdom-legacy');assert.equal(fresh.kingdomLegacy.play.length,4);
  assert.equal(fresh.kingdomLegacy.chronicle,'');
  const draft=saveEditorDraft(openEditor(loaded));assert.equal(kingdomLegacy.playSurface(draft),'');
  const edited=startOpening(draft,undefined,fixed);assert.equal(edited.kingdomLegacy,undefined);
  assert.equal(kingdomLegacy.playSurface(edited),'');assert.equal(edited.objects.find(o=>o.type==='deck').cards.length,10);
  s.kingdomLegacy.discard.push({...s.kingdomLegacy.play[0]});
  await assert.rejects(prepareSession(s),/战役进度无效/);
});
