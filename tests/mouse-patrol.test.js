import test from 'node:test';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {mousePatrol} from '../src/games/mouse-patrol.js';
import {baseRegionIds,regions} from '../src/games/mouse-patrol-rules.js';
import {loadGame} from '../src/game-registry.js';
import {createPlaySession,migrateSession,openEditor,saveEditorDraft,startOpening} from '../src/project-session.js';
import {createHistoryCodec} from '../src/history.js';

const identityShuffle=()=>.999;
const stage=()=>mousePatrol.create(identityShuffle);

test('built-in loads on demand with all twelve card fronts, one card back, and a physical opening',async()=>{
  assert.equal(await loadGame('mouse-patrol'),mousePatrol);
  const session=migrateSession(stage());
  assert.equal(session.assets.length,12);
  assert.equal(new Set(session.assets.map(a=>a.back)).size,1);
  assert.deepEqual(session.assets.map(a=>a.id),regions.map(r=>`mp-${r.id}`));
  for(const path of new Set(session.assets.flatMap(a=>[a.front,a.back]))){
    assert.ok((await stat(new URL(`../public${path}`,import.meta.url))).size>0);
  }
  assert.equal(session.objects.filter(o=>o.type==='card').length,3);
  assert.equal(session.objects.filter(o=>o.type==='die').length,9);
  assert.equal(session.objects.filter(o=>o.type==='token').length,9);
  assert.ok(session.objects.every(o=>o.locked));
  assert.ok(session.initialSetup.objects.every(o=>!o.locked));
  assert.match(mousePatrol.playSurface(session),/森林王国/);
});

test('configurable opening checks exactly nine regions and restarts with the provided random source',async()=>{
  await loadGame('mouse-patrol');
  const selection=regions.slice(3).map(r=>r.id),asForm=ids=>{
    const data=new FormData();for(const id of ids)data.append('region',id);return data;
  };
  const awaiting=createPlaySession(stage(),'builtin:mouse-patrol');
  assert.equal(awaiting.awaitingOpening,true);
  assert.equal((mousePatrol.openingFormHTML(awaiting).match(/checked/g)||[]).length,9);
  assert.throws(()=>mousePatrol.configureOpening(awaiting,asForm(selection.slice(1))),/9 张/);
  assert.throws(()=>mousePatrol.configureOpening(awaiting,asForm([...selection.slice(1),selection[1]])),/9 张/);
  const draft=mousePatrol.configureOpening(awaiting,asForm(selection));
  const opening=startOpening(draft,undefined,identityShuffle);
  assert.equal(opening.awaitingOpening,undefined);
  assert.equal(opening.playOriginKey,awaiting.playOriginKey);
  assert.deepEqual([...opening.mousePatrolRound.hand,...opening.mousePatrolRound.deck],selection);
  assert.equal(opening.mousePatrolRound.pieces.find(p=>p.id==='die-light-1').value,6);
  const second=startOpening(opening,undefined,()=>0);
  assert.equal(second.mousePatrolRound.pieces.find(p=>p.id==='die-light-1').value,1);
  assert.deepEqual(second.mousePatrolSelection,selection);
  assert.equal(second.mousePatrolRound.cells.filter(Boolean).length,0);
});

test('guided actions project stable component IDs, reject illegal moves and round-trip snapshots',async()=>{
  await loadGame('mouse-patrol');
  const session=stage(),history=createHistoryCodec(),before=history.capture(session);
  const [first,second]=baseRegionIds,cardId=session.objects.find(o=>o.assetId===`mp-${first}`).id;
  assert.match(mousePatrol.dialog(session,'mp-choose-cell',first),/选择一个高亮空位/);
  assert.deepEqual(mousePatrol.act(session,'mp-place',`${first}|0`).closeDialog,true);
  assert.equal(session.objects.find(o=>o.assetId===`mp-${first}`).id,cardId);
  assert.throws(()=>mousePatrol.act(session,'mp-place',`${second}|8`),/相邻/);
  mousePatrol.act(session,'mp-place',`${second}|1`);
  assert.match(mousePatrol.dialog(session,'mp-route','0-1'),/骰子点数和为 5/);
  assert.throws(()=>mousePatrol.act(session,'mp-assign','0-1|cube-light-1'),/不符合/);
  mousePatrol.act(session,'mp-change','|die-light-1|cube-dark-1|5');
  mousePatrol.act(session,'mp-assign','0-1|die-light-1');
  assert.equal(session.objects.find(o=>o.mpRole==='die-light-1').value,5);
  assert.deepEqual(session.mousePatrolRound.patrols,{'0-1':['die-light-1']});
  const saved=migrateSession(JSON.parse(JSON.stringify(session)));
  assert.deepEqual(saved.mousePatrolRound,session.mousePatrolRound);
  assert.deepEqual(history.restore(before).mousePatrolRound.cells,Array(9).fill(null));
  const damaged=structuredClone(saved);damaged.mousePatrolRound.patrols['0-1']=['cube-dark-1'];
  assert.throws(()=>migrateSession(damaged),/巡逻配置无效/);
});

test('an authored opening remains a free table and preserves the edited layout',async()=>{
  await loadGame('mouse-patrol');
  const playing=stage();mousePatrol.act(playing,'mp-place',`${baseRegionIds[0]}|4`);
  const draft=openEditor(playing);
  assert.equal(mousePatrol.playSurface(draft),'');
  const editedCard=draft.objects.find(o=>o.type==='card');editedCard.x=543;
  const edited=startOpening(saveEditorDraft(draft));
  assert.equal(edited.mousePatrolRound,undefined);
  assert.equal(mousePatrol.playSurface(edited),'');
  assert.equal(edited.objects.find(o=>o.assetId===editedCard.assetId).x,543);
  assert.equal(edited.objects.find(o=>o.assetId===editedCard.assetId).locked,false);
});
