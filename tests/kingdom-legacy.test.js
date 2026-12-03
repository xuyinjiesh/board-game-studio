import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {kingdomLegacyAssets} from '../src/games/kingdom-legacy-assets.js';
import {kingdomLegacy,createKingdomLegacySession} from '../src/games/kingdom-legacy.js';
import {advanceKingdom,changeResource,createKingdomGame,destroyUndiscovered,discover,endKingdomTurn,findable,locate,nextKingdomRound,resolveDiscovery,scoreKingdom,startPreparedRound,useKingdomCard,validateKingdom,writeStageNote} from '../src/games/kingdom-legacy-rules.js';
import {classificationFor} from '../src/game-catalog.js';
import {baseObject,captureSetup,deckEntries,drawDeckCard,drawFromDeck,mergeCards,moveDeckContents,replaceDeckEntries,shuffleDeck} from '../src/model.js';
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

const pile=(s,role)=>s.objects.find(o=>o.klPile===role);
const json=x=>JSON.parse(JSON.stringify(x));

test('free opening keeps all starter cards in the kingdom deck and supports manual numbered discovery',async()=>{
  const s=createPlaySession(createKingdomLegacySession(),'example:kingdom-legacy');
  assert.equal(s.objects.some(o=>o.type==='card'),false);
  assert.equal(pile(s,'deck').cards.length,10);
  assert.equal(pile(s,'deck').cards.at(-1),'kl-01');
  assert.equal(pile(s,'round').cards.at(-1),'kl-11');
  assert.equal(pile(s,'effect').cards.at(-1),'kl-71');
  assert.equal(pile(s,'expansion').cards.at(-1),'kl-136');
  const previous=pile(s,'round').cards.slice();
  const round=pile(s,'round');
  drawDeckCard(s,round,round.cards.indexOf('kl-13'),undefined,{x:106,y:462});
  assert.deepEqual(pile(s,'round').cards,previous.filter(id=>id!=='kl-13'));
  assert.ok(s.objects.some(o=>o.type==='card'&&o.assetId==='kl-13'&&o.faceUp));
  kingdomLegacy.act(s,'kl-save-record','|国名 | 菱形|-3');
  kingdomLegacy.act(s,'kl-save-note','|13|front-inverted|X1 | <script>');
  const loaded=await prepareSession(json(s));
  assert.match(kingdomLegacy.dialog(loaded,'kl-record'),/X1 \| &lt;script&gt;/);
  assert.deepEqual(copyProject(loaded).kingdomLegacyRecord,s.kingdomLegacyRecord);
  assert.equal(startOpening(loaded).kingdomLegacyRecord,undefined);
  const custom=openEditor(loaded);pile(custom,'deck').x+=20;
  assert.equal(pile(startOpening(saveEditorDraft(custom)),'deck').x,pile(custom,'deck').x);
});

test('the three table actions draw 4 then 2 and recover only movable cards in the play area',()=>{
  const s=createKingdomLegacySession(),deck=pile(s,'deck'),discard=pile(s,'discard');
  assert.equal(kingdomLegacy.toolbar,undefined);
  assert.match(kingdomLegacy.tableControls(s),/抽牌（4 张）[\s\S]*推进（2 张）[\s\S]*结束回合（回收）/);
  assert.throws(()=>kingdomLegacy.act(s,'kl-end-turn',''),/没有可回收/);
  kingdomLegacy.act(s,'kl-draw','');
  assert.equal(deck.cards.length,6);
  kingdomLegacy.act(s,'kl-advance','');
  assert.equal(deck.cards.length,4);
  const cards=s.objects.filter(o=>o.type==='card');
  assert.deepEqual(cards.map(o=>o.assetId),['kl-01','kl-02','kl-03','kl-04','kl-05','kl-06']);
  assert.equal(new Set(cards.map(o=>o.x)).size,6);
  cards[0].faceUp=false;cards[0].rotation=180;
  cards[1].x=1074;cards[2].locked=true;
  mergeCards(s,cards.slice(4).map(o=>o.id));
  const resources=s.objects.filter(o=>o.type==='token');resources[0].value=5;
  const counts=resources.map(o=>o.value);
  kingdomLegacy.act(s,'kl-end-turn','');
  assert.deepEqual(deckEntries(discard),[
    {assetId:'kl-01',faceUp:false,rotation:180},...['kl-04','kl-05','kl-06'].map(assetId=>({assetId,faceUp:true,rotation:0}))
  ]);
  assert.deepEqual(s.objects.filter(o=>o.type==='card'),cards.slice(1,3));
  assert.deepEqual(s.objects.filter(o=>o.type==='token').map(o=>o.value),counts);
  assert.equal(deck.cards.length,4);
});

test('drawing uses the remaining cards without recycling and recovery cannot overfill discard',()=>{
  const s=createKingdomLegacySession(),deck=pile(s,'deck'),discard=pile(s,'discard');
  kingdomLegacy.act(s,'kl-draw','');kingdomLegacy.act(s,'kl-draw','');
  assert.match(kingdomLegacy.act(s,'kl-draw',''),/2 张/);
  assert.throws(()=>kingdomLegacy.act(s,'kl-advance',''),/牌库为空/);
  discard.maxCards=1;
  const before=structuredClone(s.objects);
  assert.throws(()=>kingdomLegacy.act(s,'kl-end-turn',''),/无法接收/);
  assert.deepEqual(s.objects,before);
  assert.equal(deck.cards.length,0);
});

test('manual merge, bulk transfer, shuffle and saved openings preserve every card stage',async()=>{
  const s=createKingdomLegacySession(),deck=pile(s,'deck'),discard=pile(s,'discard');
  const a=drawFromDeck(s,deck),b=drawFromDeck(s,deck);
  a.rotation=180;a.faceUp=false;
  mergeCards(s,[discard.id,a.id],{targetId:discard.id});
  mergeCards(s,[discard.id,b.id],{targetId:discard.id,position:'bottom'});
  assert.deepEqual(deckEntries(discard),[{assetId:'kl-02',faceUp:true,rotation:0},{assetId:'kl-01',faceUp:false,rotation:180}]);
  moveDeckContents(s,discard,{deck});shuffleDeck(deck,fixed);
  const loaded=await prepareSession(json(s)),draft=openEditor(loaded);
  assert.deepEqual(deckEntries(pile(loaded,'deck')),deckEntries(deck));
  const editable=pile(draft,'deck');editable.setupOrder='shuffle';replaceDeckEntries(editable,deckEntries(deck));
  const opening=startOpening(saveEditorDraft(draft),undefined,fixed);
  const restored=pile(opening,'deck');
  const card=drawDeckCard(opening,restored,restored.cards.indexOf('kl-01'),undefined,restored);
  assert.deepEqual({assetId:card.assetId,faceUp:card.faceUp,rotation:card.rotation},{assetId:'kl-01',faceUp:false,rotation:180});
});

test('guided saves migrate cards, withheld discoveries and notes once',async()=>{
  const s=createKingdomLegacySession(),g=createKingdomGame(fixed),[turned,kept,blocked]=g.play;
  useKingdomCard(g,turned.number,'flip',true);useKingdomCard(g,kept.number,'keep');useKingdomCard(g,blocked.number,'block',kept.number);
  changeResource(g,'wood',3);destroyUndiscovered(g,[14]);discover(g,13);
  writeStageNote(g,turned.number,'贴纸');g.chronicle='我的王国';
  const idFor=number=>`kl-${String(number).padStart(2,'0')}`;
  const legacyDeck={...baseObject('deck',115,150),klObject:'deck',name:'牌库',cards:g.deck.map(c=>idFor(c.number))};
  s.kingdomLegacy=g;s.objects=[legacyDeck];s.initialSetup=captureSetup(s);
  const loaded=await prepareSession(json(s));
  assert.equal(loaded.kingdomLegacy,undefined);
  assert.equal(pile(loaded,'deck').id,legacyDeck.id);
  assert.deepEqual(pile(loaded,'deck').cards,legacyDeck.cards);
  assert.deepEqual(deckEntries(pile(loaded,'discard')),[{assetId:idFor(turned.number),faceUp:false,rotation:180}]);
  assert.ok(pile(loaded,'removed').cards.includes('kl-14'));
  assert.ok(loaded.objects.some(o=>o.assetId==='kl-13'&&o.type==='card'&&!o.locked));
  assert.ok(!pile(loaded,'round').cards.includes('kl-13'));
  assert.equal(loaded.objects.find(o=>o.kind==='kl-wood').value,3);
  assert.match(kingdomLegacy.dialog(loaded,'kl-record'),/我的王国[\s\S]*贴纸[\s\S]*待处理 #13[\s\S]*阻挡/);
  assert.deepEqual((await prepareSession(json(loaded))).objects,loaded.objects);
  assert.equal(pile(startOpening(loaded),'deck').cards.length,10);
  g.discard.push({...g.play[0]});await assert.rejects(prepareSession(s),/战役进度无效/);
});
