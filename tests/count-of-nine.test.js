import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {loadGame} from '../src/game-registry.js';
import {createPlaySession,openEditor,prepareSession,saveEditorDraft,startOpening} from '../src/project-session.js';
import {createHistoryCodec} from '../src/history.js';
import {countOfNine,createCountOfNineSession} from '../src/games/count-of-nine.js';
import {cards,goals,activeCards,createCountGame,startCountGame,currentSources,buildOptions,buildCount,passCount,rotateActive,nextCountRound,countScore,finishCountGame,validateCountGame} from '../src/games/count-of-nine-rules.js';

const fixed=()=>.5;
const landscape=(id,edge=0,back=false)=>({id,back,edge});
const city=(id,building,back=false,spent=false)=>({id,building,back,spent,round:1});
const find=(g,id,building)=>buildOptions(g).find(o=>o.id===id&&o.building===building);
const fixture=({goal='monument',center=null,deck=[],discard=[],city=[],reserve=true,round=1,rotateOne=false}={})=>({goal,center,deck,discard,city,reserve,round,rotateOne,phase:'play',completed:[]});

test('the two-page source yields nine unique, paired, usable double-sided cards',async()=>{
  assert.equal(await loadGame('count-of-nine'),countOfNine);
  const s=createCountOfNineSession(fixed);
  assert.equal(s.assets.length,9);
  assert.equal(s.objects.length,9);
  const hashes=new Set();
  for(const [i,asset] of s.assets.entries()){
    assert.equal(asset.id,`con-0${i+1}`);
    for(const side of ['front','back']){
      const bytes=await readFile(new URL(`../public${asset[side]}`,import.meta.url));
      assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
      hashes.add(createHash('sha256').update(bytes).digest('hex'));
    }
  }
  assert.equal(hashes.size,18);
  assert.deepEqual(Object.entries(goals).map(([name,id])=>cards[id][1].structures.includes(name)),Array(5).fill(true));
});

test('opening reserves exactly one card, turns four, and orients the whole deck from the first choice',()=>{
  for(const goal of Object.keys(goals)){
    const g=createCountGame(goal,fixed),original=structuredClone(g.deck);
    validateCountGame(g);
    assert.equal(g.deck.length,8);
    assert.equal(g.deck.filter(c=>c.edge===1).length,4);
    assert.ok(!g.deck.some(c=>c.id===goals[goal]));
    assert.deepEqual(g,createCountGame(goal,fixed));
    startCountGame(g,1-original[0].edge);
    assert.deepEqual([g.center,...g.deck],original.map(c=>({...c,edge:1-c.edge})));
    assert.equal(activeCards(g).length,2);
    validateCountGame(g);
  }
});

test('build uses its own card, wildcard gold for ore, and no hidden lower-edge resource',()=>{
  const g=fixture({center:landscape('04',1),deck:[landscape('01',0)],city:[city('09','tavernAlt')]});
  assert.deepEqual(currentSources(g).map(s=>s.kind),['iron','gold','crew']);
  const option=find(g,'01','smith');
  assert.deepEqual(option.plans.map(p=>p.map(s=>s.id)),[['01','09'],['04','09']]);
  assert.equal(find(g,'01','quarry').plans.length,1);
  assert.throws(()=>buildCount(g,'01','smith',['04','01']),/无法/);
  buildCount(g,'01','smith',['01','09']);
  assert.equal(g.center.id,'04');assert.equal(g.discard.length,0);
  assert.equal(g.city[0].spent,true);assert.equal(g.city[1].building,'smith');
  assert.equal(currentSources(g).length,1);
});

test('named requirements are not spent and a paid discard can still be built',()=>{
  const g=fixture({center:landscape('01'),deck:[landscape('07')],discard:[landscape('03',1,true)],city:[city('08','quarry')]});
  g.discard[0].spent=true;
  assert.ok(find(g,'03','mason').plans.length);
  buildCount(g,'03','mason',['07']);
  assert.equal(g.city[0].spent,false);assert.equal(g.city[1].building,'mason');
  assert.deepEqual(g.discard,[landscape('07',1,true)]);
});

test('last discard remains active; round reset flips and reverses the stack without changing individual resource edges',()=>{
  const g=createCountGame('square',fixed),original=structuredClone(g.deck);
  startCountGame(g,original[0].edge);
  while(g.center)passCount(g);
  assert.equal(g.discard.length,8);assert.equal(g.discard.at(-1).back,true);
  assert.equal(activeCards(g)[0][0],'discard');
  const last=g.discard.at(-1);
  assert.deepEqual(buildOptions(g).filter(o=>o.from==='discard').map(o=>o.building),cards[last.id][1].structures);
  nextCountRound(g,'single',fixed);
  assert.deepEqual([g.center,...g.deck],original);
  rotateActive(g,g.center.id);assert.equal(g.center.edge,1-original[0].edge);
  assert.throws(()=>rotateActive(g,g.center.id),/不能旋转/);
  validateCountGame(g);
});

test('late target build and demolition preserve one physical copy and permit mixed sides after rollover',()=>{
  const g=fixture({discard:[landscape('05',1,true),landscape('01',1,true),landscape('03',1,true)],city:[city('02','school'),city('04','tavern'),city('08','quarry',false,true),city('09','tavernAlt'),city('07','mason')]});
  validateCountGame(g);
  assert.ok(find(g,'06','monument').plans.length);
  buildCount(g,'06','monument',['04']);
  assert.equal(g.reserve,false);
  // Advance to a fresh resource window, then use the Demolition Team from the discard.
  g.city[1].spent=false;
  buildCount(g,'03','demolition',['04','09'],'06',1);
  assert.deepEqual(g.discard.slice(-2),[{id:'06',back:true,edge:0,sealed:true},landscape('03',0)]);
  assert.ok(!find(g,'06','monument'));
  validateCountGame(g);
  nextCountRound(g,'keep',fixed);
  assert.equal(g.center.id,'05');assert.ok(g.deck.some(c=>c.id==='03'&&c.back));
  assert.ok(g.deck.some(c=>c.id==='06'&&!c.back&&c.edge===1&&!c.sealed));
  assert.ok(g.city.every(c=>!c.spent));validateCountGame(g);
});

test('two spent landscape cards land center then top and do not discard a newly exposed card',()=>{
  const g=fixture({goal:'castle',center:landscape('05',1),deck:[landscape('06'),landscape('01')],city:[city('09','armoury',true),city('07','mason'),city('04','goldsmith')]});
  buildCount(g,'02','castle',['06','05']);
  assert.deepEqual(g.discard.map(c=>c.id),['05','06']);assert.equal(g.center.id,'01');assert.equal(g.deck.length,0);
});

test('count score combines duplicate variants, high bonuses and round penalties',()=>{
  const g=fixture({goal:'harbour',round:3,city:[city('04','tavern'),city('09','tavernAlt'),city('01','market',true),city('05','market'),city('02','castle',true),city('08','square',true)]});
  assert.deepEqual(countScore(g),{goal:'harbour',achieved:false,printed:11,basic:4,duplicates:2,extraHigh:3,rounds:3,total:17});
  finishCountGame(g);assert.deepEqual(g.completed,[countScore(g)]);assert.equal(g.phase,'scored');
  assert.throws(()=>finishCountGame(g),/没有可结算/);
});

test('a match survives export and undo and a custom opening uses the free table',async()=>{
  const first=createCountOfNineSession(fixed),waiting=createPlaySession(first,'builtin:count-of-nine');
  assert.equal(waiting.awaitingOpening,true);assert.equal(waiting.objects.length,0);
  const form=new FormData();form.set('value','castle');
  const s=startOpening(countOfNine.configureOpening(waiting,form),undefined,fixed);
  assert.equal(s.countOfNine.goal,'castle');assert.match(countOfNine.playSurface(s),/开局定向/);
  const codec=createHistoryCodec(),opening=codec.capture(s);
  countOfNine.act(s,'con-orient','0');countOfNine.act(s,'con-pass','');
  assert.deepEqual(codec.restore(opening).countOfNine.phase,'orient');
  assert.match(countOfNine.playSurface(s),/活动牌区/);
  countOfNine.act(s,'con-score','');countOfNine.act(s,'con-new','|square');
  assert.equal(s.countOfNine.completed.length,1);
  assert.equal(s.countOfNine.goal,'square');assert.equal(s.countOfNine.deck.length,8);
  countOfNine.act(s,'con-orient','1');countOfNine.act(s,'con-score','');
  const loaded=await prepareSession(JSON.parse(JSON.stringify(s)));
  assert.match(countOfNine.playSurface(loaded),/全场 -2 分/);
  const invalid=structuredClone(loaded);invalid.countOfNine.discard.push(invalid.countOfNine.center);
  await assert.rejects(prepareSession(invalid),/牌局记录无效/);
  const draft=saveEditorDraft(openEditor(s));assert.equal(draft.objects.length,9);assert.ok(draft.objects.every(o=>!o.locked));
  const custom=startOpening(draft,undefined,fixed);assert.equal(custom.countOfNine,undefined);assert.equal(countOfNine.playSurface(custom),'');
});
