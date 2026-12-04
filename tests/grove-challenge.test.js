import test from 'node:test';
import assert from 'node:assert/strict';
import {baseObject} from '../src/model.js';
import {createProject,createPlaySession,migrateSession,startOpening} from '../src/project-session.js';
import '../src/projects.js';
import {grove,scoreChallenge} from '../src/games/grove.js';
import {challengeRecipes} from '../src/games/grove-challenge.js';

test('challenge uses two unique recipes and nine play cards from one shuffled 18-card pool',()=>{
  const template=createProject('grove');
  const awaiting=createPlaySession(template,'example:grove');
  const choice=grove.configureOpening(awaiting,new URLSearchParams('mode=challenge'));
  const played=startOpening(choice,undefined,()=>.4);
  const {recipeIds}=played.groveChallenge;
  const reserve=played.objects.find(o=>o.reserve);
  const main=played.objects.find(o=>o.type==='deck'&&!o.reserve);
  assert.equal(recipeIds.length,2);
  assert.equal(reserve.cards.length,7);
  assert.equal(reserve.locked,true);
  assert.equal(main.cards.length,6);
  const spread=played.objects.filter(o=>o.type==='card').map(o=>o.assetId);
  assert.equal(spread.length,3);
  assert.equal(new Set([...spread,...main.cards,...reserve.cards,...recipeIds]).size,18);
  assert.deepEqual(startOpening(choice,undefined,()=>.4).groveChallenge.recipeIds,recipeIds);
  assert.deepEqual(migrateSession(JSON.parse(JSON.stringify(played))).groveChallenge,played.groveChallenge);
  assert.equal(scoreChallenge(played).target,challengeRecipes(played).reduce((sum,r)=>sum+r.target,0));

  const restarted=startOpening(grove.configureOpening(played,new URLSearchParams('mode=standard')));
  assert.equal(restarted.groveChallenge,undefined);
  assert.equal(restarted.objects.find(o=>o.reserve).cards.length,9);
  assert.equal(restarted.objects.find(o=>o.reserve).locked,false);
});

test('challenge bonuses combine harvest, wheelbarrow color, squirrel penalty and a basket on a glade',()=>{
  const state=createProject('grove');
  state.groveChallenge={recipeIds:['grove-9','grove-13'],firstTurn:[]};
  state.objects=[
    {...baseObject('card',680,380),assetId:'grove-1',faceUp:true},
    {...baseObject('token',640,300),kind:'squirrel'},
    {...baseObject('token',720,300),kind:'wheelbarrow'},
    {...baseObject('die',640,380),color:'orange',value:6},
    {...baseObject('die',720,380),color:'lemon',value:10},
    {...baseObject('die',720,460),color:'lime',value:5},
    {...baseObject('die',1200,380),color:'lemon',value:10}
  ];
  const score=scoreChallenge(state);
  assert.equal(score.base,23);
  assert.deepEqual(score.bonuses.map(b=>b.earned),[15,3]);
  assert.equal(score.total,41);
  assert.equal(score.target,71);
  assert.equal(score.won,false);
  state.objects[4].value=6;
  assert.deepEqual(scoreChallenge(state).bonuses.map(b=>b.earned),[15,0]);
});

test('first turn bonus is recorded explicitly and a score equal to the target wins',()=>{
  const state=createProject('grove');
  state.groveChallenge={recipeIds:['grove-4','grove-18'],firstTurn:[]};
  state.objects=[
    {...baseObject('card',680,380),assetId:'grove-1',faceUp:true},
    {...baseObject('card',840,380),assetId:'grove-1',faceUp:true},
    {...baseObject('die',640,380),color:'orange',value:10},
    {...baseObject('die',640,460),color:'orange',value:10},
    {...baseObject('die',800,380),color:'orange',value:10},
    {...baseObject('die',800,460),color:'orange',value:3},
    {...baseObject('die',720,460),color:'lime',value:3}
  ];
  assert.equal(scoreChallenge(state).total,69);
  assert.equal(scoreChallenge(state).won,false);
  grove.act(state,'grove-first-turn','grove-4');
  assert.equal(scoreChallenge(state).total,70);
  assert.equal(scoreChallenge(state).won,true);
  assert.equal(grove.act(state,'grove-settle'),'挑战成功 · 70 分');
  assert.equal(state.groveChallenge.result,70);
});
