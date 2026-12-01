import test from 'node:test';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {loadGame} from '../src/game-registry.js';
import {baseObject,canMoveObject,captureSetup,drawFromDeck,flipTopCard} from '../src/model.js';
import {cardDropPlan} from '../src/interactions.js';
import {createPlaySession,createProject,hasOpeningChoice,openEditor,prepareSession,saveEditorDraft,startOpening} from '../src/project-session.js';
import {createSprawlopolisSession,sprawlopolis,sprawlopolisPlacement} from '../src/games/sprawlopolis.js';

const cards=s=>s.objects.filter(o=>o.type==='card');
const deck=s=>s.objects.find(o=>o.type==='deck');
const idsOnTable=s=>[...cards(s).map(o=>o.assetId),...deck(s).cards].sort();
const assetIds=s=>s.assets.filter(a=>a.type==='card').map(a=>a.id).sort();
const paper=s=>s.objects.find(o=>o.assetId==='sp-score-paper');
const encodeId=id=>encodeURIComponent(JSON.stringify(id));
const writeScore=(s,...fields)=>sprawlopolis.act(s,'sp-score-write',[encodeId(paper(s).id),...fields].join('|'));
const baseIds=s=>assetIds(s).filter(id=>/^sp-\d+$/.test(id));
const packs=['construction','wrecktar','beaches','points','interstate','roadwork'];
const opts=(...enabled)=>({packs:enabled,roadworkCount:4});
const hasId=(item,prefix)=>item.assetId.startsWith(`sp-${prefix}`);

test('all 36 original and expansion duplex cards are provided at their printed proportions',async()=>{
  const s=createSprawlopolisSession(()=>.5);
  assert.equal(assetIds(s).length,36);assert.equal(baseIds(s).length,18);
  for(const {type,front,back,width,height} of s.assets){
    if(type==='card')assert.equal(width/height,800/575);
    for(const p of [front,back].filter(Boolean))assert.ok((await stat(new URL('../public'+p,import.meta.url))).size>0);
  }
});

test('solo opens a free table with unlocked pieces and no automated actions or panels',()=>{
  const s=createSprawlopolisSession(()=>.5);
  assert.equal(s.meta.players,'1 人');assert.equal(cards(s).length,7);
  assert.equal(cards(s).filter(o=>!o.faceUp).length,3);
  assert.ok(cards(s).every(o=>canMoveObject(o)&&!o.handId));
  assert.ok(canMoveObject(deck(s)));assert.ok(deck(s).faceUp);assert.equal(deck(s).cards.length,11);
  assert.deepEqual(idsOnTable(s),baseIds(s));
  assert.ok(canMoveObject(paper(s)));assert.equal(s.objects.some(o=>o.type==='token'),false);
  for(const prop of ['toolbar','tableDropPlan','commitTableDrop','playSummary','score','rotationStep'])assert.equal(sprawlopolis[prop],undefined);
});

test('ordinary pile actions flip and draw a card; card alignment does not refill or change other pieces',()=>{
  const s=createSprawlopolisSession(()=>.5),pile=deck(s),top=pile.cards.at(-1);
  assert.ok(flipTopCard(pile));
  const city=cards(s).at(-1);
  const drawn=drawFromDeck(s,pile,undefined,{x:city.x+100,y:city.y-87});
  assert.equal(drawn.assetId,top);assert.equal(drawn.faceUp,false);
  const original=structuredClone(s),{placement}=cardDropPlan(s,drawn,[drawn.id],{placementFor:sprawlopolisPlacement});
  assert.ok(placement);assert.deepEqual(s,original);
  Object.assign(drawn,{x:placement.x,y:placement.y,rotation:placement.rotation});
  assert.equal(pile.cards.length,10);assert.equal(drawn.faceUp,false);assert.equal(drawn.locked,false);assert.deepEqual(idsOnTable(s),baseIds(s));
});

test('aligns overlap and edge positions to the target’s block grid on either face and after rotation',()=>{
  const s=createSprawlopolisSession(()=>.5),[a,b]=cards(s);
  s.objects=[a,b];Object.assign(a,{x:600,y:400,rotation:180});
  Object.assign(b,{x:502,y:473,rotation:0});
  const p=sprawlopolisPlacement(s,b);
  assert.ok(p);assert.ok(Math.abs(p.x-500)<.001);assert.ok(Math.abs(p.y-471.875)<.001);assert.equal(p.rotation,0);
  Object.assign(b,{x:799,y:403,rotation:180});
  const q=sprawlopolisPlacement(s,b);
  assert.ok(q);assert.ok(Math.abs(q.x-800)<.001);assert.ok(Math.abs(q.y-400)<.001);
  Object.assign(b,{x:400,y:543,rotation:0});
  assert.ok(sprawlopolisPlacement(s,b)); // Alignment is not a placement-rule check.
});

test('nearby cards snap even when dragged loosely between block edges',()=>{
  const s=createSprawlopolisSession(()=>.5),[a,b]=cards(s);
  s.objects=[a,b];
  Object.assign(b,{x:a.x+124,y:a.y+90});
  const p=sprawlopolisPlacement(s,b);
  assert.deepEqual([p.x,p.y],[a.x+100,a.y+71.875]);
  Object.assign(b,{x:a.x+225,y:a.y+18});
  const q=sprawlopolisPlacement(s,b);
  assert.deepEqual([q.x,q.y],[a.x+200,a.y]);
});

test('free space and disabled alignment leave the exact pose untouched',()=>{
  const s=createSprawlopolisSession(()=>.5),[a,b]=cards(s);
  s.objects=[a,b];Object.assign(b,{x:1234,y:732,rotation:90});
  const before=structuredClone(s);
  assert.equal(sprawlopolisPlacement(s,b),null);
  sprawlopolis.onDrop(s,b);assert.deepEqual(s,before);
  Object.assign(b,{x:a.x+2,y:a.y+3,rotation:0});
  s.settings.snap=false;assert.equal(sprawlopolisPlacement(s,b),null);
});

test('the score paper sums only manually entered scores, saves, and starts blank in a new round',async()=>{
  const s=createSprawlopolisSession(()=>.5),sheet=paper(s),allCards=structuredClone(cards(s));
  assert.match(sprawlopolis.boardOverlay(s,sheet),/总分<\/dt><dd>—/);
  const edit=sprawlopolis.dialog(s,'sp-score-edit',encodeId(sheet.id));
  assert.equal((edit.match(/name="value"/g)||[]).length,10);
  assert.deepEqual(writeScore(s,7,5,0,3,-4,12,-2,'',2,21),{closeDialog:true});
  assert.deepEqual(cards(s),allCards);
  const restored=await prepareSession(JSON.parse(JSON.stringify(s))),saved=paper(restored);
  assert.deepEqual(saved.spScores,{residential:7,commercial:5,industrial:0,parks:3,roads:-4,goal1:12,goal2:-2,expansion:2,target:21});
  assert.match(sprawlopolis.boardOverlay(restored,saved),/总分<\/dt><dd>23/);
  assert.match(sprawlopolis.boardOverlay(restored,saved),/目标分<\/dt><dd>21/);
  assert.equal(paper(startOpening(restored)).spScores,undefined);
  assert.deepEqual(writeScore(s,...Array(10).fill('')),{closeDialog:true});
  assert.match(sprawlopolis.boardOverlay(s,sheet),/总分<\/dt><dd>—/);
});

test('invalid scoring input and imported scores never alter the cards or bypass numeric validation',async()=>{
  const s=createSprawlopolisSession(()=>.5),snapshot=structuredClone(s);
  assert.throws(()=>writeScore(s,7,5,0,3,4,12,-2,'',2,21),/道路扣分/);
  assert.throws(()=>writeScore(s,1),/不完整/);
  assert.deepEqual(s,snapshot);
  paper(s).spScores={target:'<img>'};
  await assert.rejects(()=>prepareSession(s),/计分表记录无效/);
});

function replaceWithOldMarker(s,value=0){
  const sheet=paper(s),marker={...baseObject('token',965,92),id:sheet.id,kind:'disc',name:'当前得分 · 手动记录',value,color:'#4f6843'};
  s.objects[s.objects.indexOf(sheet)]=marker;
  return marker;
}

test('legacy counter becomes a paper on the right, keeping the old number as a separate reference',async()=>{
  const s=createSprawlopolisSession(()=>.5),right=paper(s).x,marker=replaceWithOldMarker(s,-12);
  Object.assign(marker,{x:112,y:92});
  const restored=await prepareSession(s),sheet=paper(restored);
  assert.equal(sheet.x,right);assert.equal(sheet.spLegacyScore,-12);assert.equal(sheet.id,marker.id);
  assert.equal(restored.objects.some(o=>o.type==='token'),false);
  const html=sprawlopolis.boardOverlay(restored,sheet);
  assert.match(html,/旧版已记分：-12/);assert.match(html,/总分<\/dt><dd>—/);
  assert.deepEqual((await prepareSession(restored)).objects,restored.objects);
});

test('the default paper moves farther right without changing scores, cards or a custom paper pose',async()=>{
  const s=createSprawlopolisSession(()=>.5),sheet=paper(s),nextX=sheet.x;
  assert.ok(nextX>1106);
  assert.equal(sprawlopolis.rightDock(s,s.objects).id,sheet.id);
  Object.assign(sheet,{x:1106,spScores:{target:23,parks:12}});
  const upgraded=await prepareSession(s);
  assert.deepEqual(cards(upgraded),cards(s));
  assert.deepEqual(paper(upgraded),{...sheet,x:nextX});
  sheet.y+=1;
  const custom=await prepareSession(s);
  assert.deepEqual(paper(custom),sheet);
  assert.equal(sprawlopolis.rightDock(custom,custom.objects),undefined);
});

test('fitting the stock tabletop can move just the score paper, without undocking it on reload',async()=>{
  const s=createSprawlopolisSession(()=>.5),snapshot=structuredClone([...cards(s),deck(s)]);
  const dock=sprawlopolis.rightDock(s,s.objects);
  assert.equal(dock.position(1106),1106); // This screen uses the coordinates of a previous default.
  assert.deepEqual([...cards(s),deck(s)],snapshot);
  const loaded=await prepareSession(s);
  assert.equal(paper(loaded).x,1106);
  const next=sprawlopolis.rightDock(loaded,loaded.initialSetup.objects);
  assert.equal(next.position(1555),1555);assert.equal(paper(loaded).x,1555);
  paper(loaded).x-=100;
  assert.equal(sprawlopolis.rightDock(loaded,loaded.objects),undefined);
});

test('the opening leaves room above and below the central city and updates untouched layouts only',async()=>{
  const s=createSprawlopolisSession(()=>.5),row=cards(s),sheet=paper(s);
  const fresh=row.map(o=>[o.x,o.y]);
  assert.ok(row[6].y-row[0].y>=400);assert.ok(deck(s).y-row[6].y>=400);
  assert.equal(sheet.y-sheet.height/2,row[0].y-143.75/2);
  assert.ok(sheet.x-sheet.width/2>Math.max(...row.map(o=>o.x+100)));
  for(let i=0;i<3;i++)Object.assign(row[i],{x:260+i*220,y:92});
  for(let i=0;i<3;i++)Object.assign(row[3+i],{x:370+i*220,y:575});
  Object.assign(row[6],{x:480,y:335});Object.assign(deck(s),{x:150,y:575});
  assert.deepEqual(cards(await prepareSession(s)).map(o=>[o.x,o.y]),fresh);
  row[6].x=490;
  assert.equal(cards(await prepareSession(s))[6].x,490);
});

test('base, one-condition and two-condition layouts share the tabletop center',()=>{
  for(const enabled of [[],['construction'],['construction','beaches','roadwork']]){
    const s=createSprawlopolisSession(()=>.5,opts(...enabled)),supply=deck(s);
    const bottom=[supply.x,...cards(s).filter(o=>o.y===supply.y).map(o=>o.x)];
    const top=cards(s).filter(o=>!o.faceUp).map(o=>o.x);
    const center=(bottom[0]+bottom.at(-1))/2;
    assert.equal((top[0]+top.at(-1))/2,center);
    assert.equal(cards(s).find(o=>o.faceUp&&o.y<supply.y).x,center);
    if(top.length===4)assert.deepEqual(top,bottom);
    if(enabled.includes('roadwork'))assert.deepEqual(cards(s).filter(o=>hasId(o,'roadwork-')).map(o=>o.x),bottom);
  }
});

test('an unopened base game with the score sheet aligns on reload and restart',async()=>{
  const s=createSprawlopolisSession(()=>.5);
  const fresh=cards(s).map(o=>[o.x,o.y]);
  const bottom=cards(s).filter(o=>o.y===deck(s).y);
  cards(s).filter(o=>!o.faceUp).forEach((o,i)=>o.x=bottom[i].x);
  cards(s).at(-1).x=480;
  s.initialSetup=captureSetup(s,{randomizeCards:true});
  const oldPaper=structuredClone(paper(s));
  const aligned=await prepareSession(s);
  assert.deepEqual(cards(aligned).map(o=>[o.x,o.y]),fresh);
  assert.deepEqual(paper(aligned),oldPaper);
  assert.deepEqual(cards(startOpening(aligned)).map(o=>[o.x,o.y]),fresh);
  cards(s).at(-1).x=490;
  assert.deepEqual(cards(await prepareSession(s)),cards(s));
});

test('previous untouched expansion layout aligns on reload but played cards are not moved',async()=>{
  const s=createSprawlopolisSession(()=>.5,{packs:['construction','roadwork'],roadworkCount:1});
  const newPositions=cards(s).map(o=>[o.x,o.y]);
  replaceWithOldMarker(s,6);
  cards(s).filter(o=>!o.faceUp).forEach((o,i)=>o.x=85+i*220);
  cards(s).find(o=>hasId(o,'roadwork-')).x=515;
  cards(s).find(o=>o.faceUp&&o.y<deck(s).y).x=480;
  s.initialSetup=captureSetup(s);
  const aligned=await prepareSession(s);
  assert.deepEqual(cards(aligned).map(o=>[o.x,o.y]),newPositions);
  assert.deepEqual(aligned.initialSetup.objects.filter(o=>o.type==='card').map(o=>[o.x,o.y]),newPositions);
  cards(s).at(-1).x+=3;
  const oldTable=structuredClone(cards(s));
  assert.deepEqual(cards(await prepareSession(s)),oldTable);
});

test('the plaza offers only expansion selection, and a blank choice still shuffles a base opening',async()=>{
  assert.equal(await loadGame('sprawlopolis'),sprawlopolis);
  const s=createProject('sprawlopolis'),pending=createPlaySession(s,'example:sprawlopolis');
  assert.equal(s.setupProfiles,undefined);assert.ok(hasOpeningChoice(s));assert.ok(pending.awaitingOpening);
  assert.deepEqual(pending.objects,[]);
  const configured=sprawlopolis.configureOpening(pending,new FormData());
  const a=startOpening(configured,undefined,()=>0),b=startOpening(configured,undefined,()=>.99);
  assert.equal(a.awaitingOpening,undefined);
  assert.notDeepEqual(cards(a).map(o=>o.assetId),cards(b).map(o=>o.assetId));
  assert.deepEqual(idsOnTable(a),baseIds(a));
});

test('beaches and construction each add an extra rule and exactly three draw cards, never starting in hand',()=>{
  for(const [pack,prefix] of [['beaches','beach-'],['construction','construction-']]){
    const s=createSprawlopolisSession(()=>.5,opts(pack)),goals=cards(s).filter(o=>o.faceUp===false);
    const special=goals.filter(o=>hasId(o,prefix));
    assert.equal(goals.length,4);assert.equal(special.length,1);
    assert.equal(cards(s).filter(o=>hasId(o,prefix)).length,1);
    assert.equal(new Set(goals.map(o=>o.x)).size,4);
    assert.equal(deck(s).cards.filter(id=>id.startsWith(`sp-${prefix}`)).length,3);
    assert.equal(deck(s).cards.length,14);assert.equal(deck(s).faceUp,true);
    assert.ok(!deck(s).cards.includes(special[0].assetId));
    assert.ok(paper(s).x>Math.max(...goals.map(o=>o.x)));
  }
});

test('Wrecktar remains a normal, movable duplex card shuffled only into the draw pile',()=>{
  const s=createSprawlopolisSession(()=>.5,opts('wrecktar'));
  assert.equal(cards(s).length,7);assert.equal(deck(s).cards.length,12);
  assert.equal(deck(s).cards.filter(id=>id==='sp-wrecktar').length,1);
  assert.ok(s.assets.find(a=>a.id==='sp-wrecktar').back);
});

test('the point-of-interest half-overlap and four adjoining highway cards work alone or together',()=>{
  for(const enabled of [['points'],['interstate'],['points','interstate']]){
    const s=createSprawlopolisSession(()=>.5,opts(...enabled)),starter=cards(s).find(o=>o.faceUp&&/^sp-\d+$/.test(o.assetId)&&o.y<deck(s).y);
    const poi=cards(s).find(o=>hasId(o,'points-')),highway=cards(s).filter(o=>hasId(o,'interstate-'));
    const {width,height}=s.assets.find(a=>a.id===starter.assetId);
    assert.ok(starter);assert.equal(cards(s).filter(o=>!o.faceUp).length,3);
    if(enabled.includes('points')){
      assert.equal(starter.x-poi.x,width/2);assert.equal(starter.y,poi.y);assert.ok(starter.z>poi.z);
    }else assert.equal(poi,undefined);
    if(enabled.includes('interstate')){
      assert.equal(highway.length,4);
      for(const [i,piece] of highway.entries()){
        assert.ok(piece.faceUp&&canMoveObject(piece));assert.equal(piece.y-starter.y,height);
        if(i)assert.equal(piece.x-highway[i-1].x,width);
      }
    }else assert.equal(highway.length,0);
  }
});

test('Roadwork deals the chosen count outside hand, with a default of one and no spill into the deck',()=>{
  for(const n of [1,2,3,4,'bad']){
    const s=createSprawlopolisSession(()=>.5,{packs:['roadwork'],roadworkCount:n}),work=cards(s).filter(o=>hasId(o,'roadwork-'));
    assert.equal(work.length,n==='bad'?1:n);
    assert.ok(work.every(o=>o.faceUp&&canMoveObject(o)&&o.y>deck(s).y));
    assert.equal(deck(s).cards.length,11);assert.equal(new Set(idsOnTable(s)).size,18+work.length);
  }
});

test('all packs coexist without duplicates and stay purely manual across save, restart and return to base',async()=>{
  const pending=createPlaySession(createProject('sprawlopolis'),'example:sprawlopolis'),form=new FormData();
  for(const id of packs)form.append('packs',id);
  form.set('roadworkCount','4');
  const selected=sprawlopolis.configureOpening(pending,form),s=startOpening(selected,undefined,()=>0);
  assert.deepEqual(s.sprawlopolisOptions,opts(...packs));
  assert.deepEqual(idsOnTable(s),assetIds(s));
  assert.ok(s.objects.every(o=>canMoveObject(o)));assert.equal(s.initialSetup.randomizeCards,false);
  const expanded=cards(s).find(o=>hasId(o,'roadwork-'));
  Object.assign(expanded,{x:300,y:400,faceUp:false});
  const city=cards(s).find(o=>/^sp-\d+$/.test(o.assetId));
  Object.assign(city,{x:404,y:473,rotation:0});
  const placement=sprawlopolisPlacement(s,expanded);
  assert.ok(placement);assert.deepEqual([placement.x,placement.y],[304,401.125]);
  assert.equal(expanded.faceUp,false);
  const loaded=await prepareSession(s);
  assert.deepEqual(loaded.objects,s.objects);assert.deepEqual(loaded.sprawlopolisOptions,s.sprawlopolisOptions);
  const restart=startOpening(loaded,undefined,()=>.99);
  assert.deepEqual(idsOnTable(restart),assetIds(s));assert.notDeepEqual(deck(restart).cards,deck(s).cards);
  assert.ok(cards(restart).filter(o=>hasId(o,'roadwork-')).every(o=>o.faceUp));
  const base=startOpening(sprawlopolis.configureOpening(restart,new FormData()),undefined,()=>.5);
  assert.deepEqual(idsOnTable(base),baseIds(s));assert.ok(base.initialSetup.randomizeCards);
});

test('migrating old saves adds the expansion library without moving pieces; authored setups bypass expansion selection',async()=>{
  const previous=createSprawlopolisSession(()=>.5);
  previous.assets=previous.assets.filter(a=>/^sp-\d+$/.test(a.id));
  cards(previous)[0].x+=30;
  const upgraded=await prepareSession(previous);
  assert.deepEqual(upgraded.objects,previous.objects);assert.equal(upgraded.assets.length,37);
  const editor=openEditor(upgraded);
  editor.objects=editor.objects.filter(o=>o.type==='board');
  const draft=saveEditorDraft(editor);
  assert.equal(hasOpeningChoice(draft),false);
  const opening=createPlaySession(draft,'exhibit:custom-sp');
  assert.equal(opening.awaitingOpening,undefined);assert.deepEqual(opening.objects.map(o=>o.type),['board']);
});

test('an authored draft keeps exact positions, faces and card identities; explicit pile shuffling still works',async()=>{
  const editor=openEditor(createSprawlopolisSession(()=>.5));
  Object.assign(cards(editor)[0],{x:237,y:166,rotation:180,faceUp:true});
  Object.assign(paper(editor),{x:1106}); // Also preserve an authored position at the old stock coordinate.
  const saved=saveEditorDraft(editor);
  assert.equal(saved.setup.randomizeCards,false);
  // An older saved draft used to inherit the base game's cross-slot shuffle.
  saved.setup.randomizeCards=true;
  const legacy=await prepareSession(saved);
  assert.equal(legacy.setup.randomizeCards,false);
  for(const random of [()=>0,()=>.99]){
    const play=startOpening(legacy,undefined,random);
    assert.deepEqual(play.objects.map(({id,...o})=>o),legacy.setup.objects);
    assert.equal(sprawlopolis.rightDock(play,play.objects),undefined);
  }
  deck(legacy).setupOrder='shuffle';
  const shuffled=startOpening(legacy,undefined,()=>0);
  assert.notDeepEqual(deck(shuffled).cards,deck(legacy).cards);
  assert.deepEqual(cards(shuffled).map(({id,...o})=>o),cards(legacy).map(({id,...o})=>o));
});

test('saved guided tables unlock existing cards and pile without changing their position, face or order',async()=>{
  const s=createSprawlopolisSession(()=>.5),[goal]=cards(s),pile=deck(s);
  Object.assign(goal,{spRole:'goal',locked:true,snapCards:false});
  Object.assign(pile,{spRole:'supply',locked:true,fixedPosition:true,maxCards:18});
  s.objects=s.objects.filter(o=>o!==paper(s));
  s.initialSetup=captureSetup(s,{randomizeCards:true});
  const restored=await prepareSession(s);
  for(const old of [goal,pile]){
    const piece=restored.objects.find(o=>o.id===old.id);
    assert.ok(canMoveObject(piece));assert.equal(piece.spRole,undefined);
    for(const prop of ['x','y','z','faceUp','rotation','cards'])assert.deepEqual(piece[prop],old[prop]);
  }
  assert.ok(paper(restored));assert.equal(restored.objects.filter(o=>o.type==='board').length,1);
  assert.ok(restored.initialSetup.objects.every(o=>!o.locked));
});

test('legacy side-panel saves become native free tables without losing goals, city or any cards',async()=>{
  const s=createSprawlopolisSession(()=>.5),oldBoard='sp-city-board';
  s.assets.push({id:oldBoard,type:'board',name:'旧版城区',front:'/assets/sprawlopolis/canvas.webp',width:1000,height:740});
  s.objects=[{...baseObject('board',500,370),assetId:oldBoard,spRound:{goals:[1,2,3],hands:[[5],[6,7,8]],active:1,
    deck:[11,12,13,14,15,16,17,18,9],placed:[{id:10,x:0,y:0,turned:false},{id:4,x:-1,y:1,turned:true}]}}];
  s.initialSetup=captureSetup(s);s.setupProfiles=[{id:'sp-2',name:'旧双人',setup:s.initialSetup}];s.activeSetupProfileId='sp-2';
  const restored=await prepareSession(s);
  assert.equal(restored.setupProfiles,undefined);assert.deepEqual(idsOnTable(restored),baseIds(restored));
  assert.deepEqual(cards(restored).filter(o=>!o.faceUp).map(o=>o.assetId),['sp-1','sp-2','sp-3']);
  const [first,second]=cards(restored).slice(-2);
  assert.deepEqual([first.assetId,second.assetId,second.x-first.x,second.y-first.y,second.rotation],['sp-10','sp-4',-100,71.875,180]);
  assert.ok(restored.objects.every(o=>canMoveObject(o)));assert.equal(restored.initialSetup.randomizeCards,true);
});
