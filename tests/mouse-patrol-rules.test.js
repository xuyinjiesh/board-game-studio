import test from 'node:test';
import assert from 'node:assert/strict';
import {
  regions, baseRegionIds, patrolEdges, createPatrolRound, validatePatrolRound,
  availablePieces, legalCells, pendingPatrols, patrolRequirements,
  playRegion, assignPatrol, changeDie, concede,
} from '../src/games/mouse-patrol-rules.js';

const allIds = regions.map(region => region.id);
const defaultFaces = [1, 2, 3, 1, 2, 3, 4, 5, 6];
function start(order = [], faces = defaultFaces) {
  const draws = faces.map(face => (face - 0.5) / 6);
  const selected = [...order, ...baseRegionIds.filter(id => !order.includes(id))].slice(0, 9);
  return createPatrolRound(() => draws.shift() ?? 0.999, selected);
}
function rejectsUnchanged(round, action) {
  const snapshot = structuredClone(round);
  assert.match(action(), /\p{Script=Han}/u);
  assert.deepEqual(round, snapshot);
}
const play = (round, id, cell) => assert.equal(playRegion(round, id, cell), null);
const assign = (round, edge, ...ids) => assert.equal(assignPatrol(round, edge, ids), null);

test('region IDs and printed sides use N/E/S/W, with exactly twelve orthogonal patrol slots', () => {
  const expected = {
    'bakery-burrow': ['count1', null, 'sum4', 'colors2'],
    'forest-market': [null, 'count1', 'colors3', 'sum5'],
    'knotted-post': ['colors3', 'count2', 'colors2', null],
    'lantern-hollow': ['colors3', 'count2', 'colors2', null],
    'library-log': ['colors2', null, 'count3', 'count2'],
    'meadow-plains': ['sum3', 'count3', 'colors3', null],
    'nursery-nook': [null, 'colors2', 'colors1', 'count1'],
    'river-crossing': [null, 'count2', 'count2', 'colors3'],
    'stone-ridge': ['count3', 'sum2', null, 'colors1'],
    'store-room': ['count3', null, 'colors3', 'sum6'],
    'storytellers-stump': ['count2', 'colors1', null, 'count2'],
    'tailors-den': ['sum7', null, 'colors1', 'count3'],
  };
  assert.deepEqual(allIds, Object.keys(expected));
  assert.deepEqual(baseRegionIds, allIds.slice(0, 9));
  for(const {id, name, english, edges} of regions) {
    assert.match(name, /\p{Script=Han}/u);
    assert.equal(typeof english, 'string');
    assert.deepEqual(edges.map(edge => edge && `${edge.kind}${edge.value}`), expected[id]);
  }
  assert.deepEqual(patrolEdges.map(({a, b}) => [a, b]), [
    [0,1], [0,3], [1,2], [1,4], [2,5], [3,4], [3,6], [4,5], [4,7], [5,8], [6,7], [7,8],
  ]);
  assert.equal(new Set(patrolEdges.map(({id}) => id)).size, 12);
  assert.ok(patrolEdges.every(({id}) => typeof id === 'string'));
});

test('setup is seedable and serializable, rolls nine dice, and permits choosing any nine distinct cards', () => {
  const rng = () => { let seed = 420; return () => ((seed = seed*16807 % 2147483647) / 2147483647); };
  const selected = allIds.slice(3);
  const round = createPatrolRound(rng(), selected);
  assert.deepEqual(round, createPatrolRound(rng(), selected));
  assert.deepEqual(round, JSON.parse(JSON.stringify(round)));
  assert.deepEqual(selected, allIds.slice(3));
  assert.deepEqual(round.cells, Array(9).fill(null));
  assert.equal(round.hand.length, 3);
  assert.equal(round.deck.length, 6);
  assert.deepEqual(new Set([...round.hand, ...round.deck]), new Set(selected));
  assert.deepEqual([...start().hand, ...start().deck], baseRegionIds);
  assert.deepEqual(start().pieces.filter(piece => piece.type === 'die').map(piece => piece.value), defaultFaces);
  for(const color of ['light', 'medium', 'dark']) {
    for(const type of ['die', 'cube']) {
      const pieces = availablePieces(round).filter(piece => piece.color === color && piece.type === type);
      assert.equal(pieces.length, 3);
      assert.ok(pieces.every(piece => Number.isInteger(piece.value) &&
        (type === 'die' ? piece.value >= 1 && piece.value <= 6 : piece.value === 0)));
    }
  }
  assert.equal(new Set(round.pieces.map(piece => piece.id)).size, 18);
  assert.equal(validatePatrolRound(round), null);
  for(const bad of [null, allIds, [], Array(9).fill(allIds[0]), [...selected.slice(1), 'unknown']]) {
    assert.throws(() => createPatrolRound(() => assert.fail('invalid setup must not consume random'), bad), RangeError);
  }
});

test('cards are played orthogonally; complete lines must be patrol-filled before the next draw or placement', () => {
  const round = start();
  assert.deepEqual(legalCells(round), [0,1,2,3,4,5,6,7,8]);
  rejectsUnchanged(round, () => playRegion(round, round.deck[0], 0));
  play(round, 'bakery-burrow', 0);
  assert.deepEqual(legalCells(round), [1,3]);
  for(const cell of [-1, 0, 2, 4, 9, '1']) rejectsUnchanged(round, () => playRegion(round, 'forest-market', cell));
  rejectsUnchanged(round, () => assignPatrol(round, '0-1', ['die-dark-2']));
  play(round, 'forest-market', 1);
  assert.equal(round.hand.length, 3);
  assert.deepEqual(pendingPatrols(round), []);
  assert.deepEqual(legalCells(round), [2,3,4]);
  play(round, 'knotted-post', 2);
  const deckBeforeDraw = [...round.deck];
  assert.equal(round.hand.length, 2);
  assert.deepEqual(pendingPatrols(round), ['0-1', '1-2']);
  assert.deepEqual(legalCells(round), []);
  assert.equal(validatePatrolRound(round), null);
  rejectsUnchanged(round, () => playRegion(round, round.hand[0], 3));
  rejectsUnchanged(round, () => assignPatrol(round, '1-2', []));
  rejectsUnchanged(round, () => assignPatrol(round, '1-2', ['cube-light-1', 'cube-light-1']));
  rejectsUnchanged(round, () => assignPatrol(round, '1-2', ['cube-light-1', 'cube-light-2']));
  assign(round, '0-1', 'die-dark-2');
  rejectsUnchanged(round, () => assignPatrol(round, '0-1', ['cube-medium-1']));
  rejectsUnchanged(round, () => assignPatrol(round, '1-2', ['die-dark-2']));
  assert.deepEqual(pendingPatrols(round), ['1-2']);
  assert.deepEqual(round.deck, deckBeforeDraw);
  assign(round, '1-2', 'cube-light-1');
  assert.deepEqual(pendingPatrols(round), []);
  assert.deepEqual(legalCells(round), [3,4,5]);
  assert.equal(round.hand.length, 3);
  assert.equal(round.hand[2], deckBeforeDraw[0]);
  assert.deepEqual(round.deck, deckBeforeDraw.slice(1));
  assert.equal(validatePatrolRound(round), null);
});

test('partial totals refer to future slots and cannot use up an exact count needed for a nonempty route', () => {
  const round = start(['knotted-post', 'forest-market', 'lantern-hollow']);
  play(round, 'knotted-post', 0);
  play(round, 'forest-market', 1);
  assert.deepEqual(patrolRequirements(round, '0-1'), [
    {cell:0, direction:'E', kind:'count', value:2, edgeIds:['0-1', '1-2']},
    {cell:1, direction:'W', kind:'sum', value:5, edgeIds:['0-1']},
    {cell:1, direction:'E', kind:'count', value:1, edgeIds:['1-2']},
  ]);
  assert.deepEqual(patrolRequirements(round, 'invalid'), []);
  rejectsUnchanged(round, () => assignPatrol(round, '0-1', ['die-dark-2', 'cube-light-1']));
  const choice = ['die-dark-2'];
  assert.equal(assignPatrol(round, '0-1', choice), null);
  choice.push('cube-light-1');
  assert.deepEqual(round.patrols['0-1'], ['die-dark-2']);
  assert.deepEqual(pendingPatrols(round), []);
  play(round, 'lantern-hollow', 2);
  assert.deepEqual(pendingPatrols(round), ['1-2']);
  assign(round, '1-2', 'cube-light-1');
  assert.equal(validatePatrolRound(round), null);
});

test('extension is local and can rely on a future die adjustment only if an unused piece can pay', () => {
  const round = start(['forest-market', 'nursery-nook', 'bakery-burrow'], [2, 6, 6, 6, 6, 6, 6, 6, 6]);
  play(round, 'forest-market', 2);
  play(round, 'nursery-nook', 1);
  const chosen = ['die-light-1', 'cube-medium-1'];
  const scarce = structuredClone(round);
  scarce.discarded = scarce.pieces.map(piece => piece.id).filter(id => ![...chosen, 'die-medium-1'].includes(id));
  rejectsUnchanged(scarce, () => assignPatrol(scarce, '1-2', chosen));
  rejectsUnchanged(round, () => assignPatrol(round, '1-2', ['die-light-2', 'cube-medium-1']));
  assert.equal(assignPatrol(round, '1-2', chosen), null);
  play(round, 'bakery-burrow', 0);
  assert.deepEqual(pendingPatrols(round), ['0-1']);
  rejectsUnchanged(round, () => assignPatrol(round, '0-1', ['die-medium-1']));
  assert.equal(changeDie(round, 'die-medium-1', 'cube-dark-1', 3), null);
  assign(round, '0-1', 'die-medium-1');
  assert.equal(validatePatrolRound(round), null);
});

test('vertical requirements combine color unions, count all pieces, and sum only dice', () => {
  const round = start(['bakery-burrow', 'library-log', 'lantern-hollow'], [4, 2, 3, 1, 2, 3, 4, 5, 6]);
  play(round, 'bakery-burrow', 0);
  play(round, 'library-log', 3);
  rejectsUnchanged(round, () => assignPatrol(round, '0-3', ['cube-light-1']));
  play(round, 'lantern-hollow', 6);
  assert.deepEqual(patrolRequirements(round, '3-6'), [
    {cell:0, direction:'S', kind:'sum', value:4, edgeIds:['0-3', '3-6']},
    {cell:3, direction:'N', kind:'colors', value:2, edgeIds:['0-3']},
    {cell:3, direction:'S', kind:'count', value:3, edgeIds:['3-6']},
    {cell:6, direction:'N', kind:'colors', value:3, edgeIds:['0-3', '3-6']},
  ]);
  const scarce = structuredClone(round);
  const remaining = ['die-light-1', 'cube-medium-1', 'cube-light-1', 'cube-light-2', 'cube-medium-2', 'die-dark-1'];
  scarce.discarded = scarce.pieces.map(piece => piece.id).filter(id => !remaining.includes(id));
  // Taking the 4 here leaves a required sum of 0, but the only dark piece
  // available to complete the color union is a die, which is always positive.
  rejectsUnchanged(scarce, () => assignPatrol(scarce, '0-3', ['die-light-1', 'cube-medium-1']));
  assign(round, '0-3', 'cube-light-1', 'cube-medium-1');
  rejectsUnchanged(round, () => assignPatrol(round, '3-6', ['die-light-1', 'cube-light-2', 'cube-medium-2']));
  assign(round, '3-6', 'die-dark-1', 'cube-medium-2', 'cube-light-2');
  assert.equal(validatePatrolRound(round), null);
});

test('adjusting unused dice may sacrifice a die or cube but never reuses placed or sacrificed pieces', () => {
  const round = start();
  for(const value of [0, 7, 1.5, '2', NaN]) {
    rejectsUnchanged(round, () => changeDie(round, 'die-light-1', 'cube-light-1', value));
  }
  rejectsUnchanged(round, () => changeDie(round, 'cube-light-1', 'die-light-1', 4));
  rejectsUnchanged(round, () => changeDie(round, 'die-light-1', 'die-light-1', 4));
  rejectsUnchanged(round, () => changeDie(round, 'die-light-1', 'unknown', 4));
  assert.equal(changeDie(round, 'die-light-1', 'die-light-2', 5), null);
  assert.equal(changeDie(round, 'die-light-3', 'cube-light-1', 1), null);
  assert.deepEqual(round.discarded, ['die-light-2', 'cube-light-1']);
  rejectsUnchanged(round, () => changeDie(round, 'die-light-2', 'die-dark-2', 4));
  rejectsUnchanged(round, () => changeDie(round, 'die-light-3', 'cube-light-1', 4));
  play(round, 'bakery-burrow', 0);
  play(round, 'forest-market', 1);
  rejectsUnchanged(round, () => assignPatrol(round, '0-1', ['die-light-1', 'cube-light-1']));
  assign(round, '0-1', 'die-light-1');
  rejectsUnchanged(round, () => changeDie(round, 'die-light-1', 'cube-dark-1', 3));
  rejectsUnchanged(round, () => changeDie(round, 'die-light-3', 'die-light-1', 3));
  const free = availablePieces(round).map(piece => piece.id);
  assert.equal(free.length, 15);
  assert.ok(['die-light-1', ...round.discarded].every(id => !free.includes(id)));
  assert.equal(validatePatrolRound(round), null);
});

test('a genuinely dead end stays playable until explicit concession, which freezes all actions', () => {
  const round = start(['forest-market', 'knotted-post', 'lantern-hollow']);
  // Forest Market at the left demands one total piece over two nonempty slots.
  play(round, 'forest-market', 0);
  play(round, 'knotted-post', 1);
  play(round, 'lantern-hollow', 2);
  rejectsUnchanged(round, () => assignPatrol(round, '0-1', ['cube-light-1']));
  assert.equal(round.result, null);
  assert.equal(validatePatrolRound(round), null);
  assert.equal(concede(round), null);
  assert.equal(round.result, 'lost');
  assert.deepEqual(legalCells(round), []);
  assert.deepEqual(pendingPatrols(round), []);
  rejectsUnchanged(round, () => concede(round));
  rejectsUnchanged(round, () => playRegion(round, round.hand[0], 3));
  rejectsUnchanged(round, () => assignPatrol(round, '0-1', ['cube-light-1']));
  rejectsUnchanged(round, () => changeDie(round, 'die-light-3', 'cube-dark-1', 5));
  assert.equal(validatePatrolRound(round), null);
});

test('a full game wins only on the final patrol, including simultaneous row and column obligations', () => {
  const grid = [
    'bakery-burrow', 'forest-market', 'knotted-post',
    'library-log', 'nursery-nook', 'river-crossing',
    'lantern-hollow', 'stone-ridge', 'meadow-plains',
  ];
  const choices = {
    '0-1': ['die-dark-2'], '1-2': ['die-medium-1'],
    '3-4': ['die-dark-3'], '4-5': ['die-light-3', 'die-medium-3'],
    '6-7': ['cube-light-1'], '7-8': ['die-light-2'],
    '0-3': ['cube-light-2', 'cube-medium-1'], '3-6': ['die-dark-1', 'cube-dark-1', 'cube-dark-2'],
    '1-4': ['cube-light-3', 'cube-medium-2'], '4-7': ['cube-dark-3'],
    '2-5': ['cube-medium-3'], '5-8': ['die-light-1', 'die-medium-2'],
  };
  const round = start(grid);
  for(const [cell, id] of grid.entries()) {
    play(round, id, cell);
    const pending = pendingPatrols(round);
    if(cell === 8) assert.deepEqual(pending, ['2-5', '5-8', '6-7', '7-8']);
    for(const edge of pending) {
      assert.equal(round.result, null);
      assert.equal(validatePatrolRound(round), null);
      assign(round, edge, ...choices[edge]);
    }
  }
  assert.deepEqual(round.cells, grid);
  assert.deepEqual(round.hand, []);
  assert.deepEqual(round.deck, []);
  assert.deepEqual(round.patrols, choices);
  assert.deepEqual(availablePieces(round), []);
  assert.equal(round.result, 'won');
  assert.equal(validatePatrolRound(JSON.parse(JSON.stringify(round))), null);
  rejectsUnchanged(round, () => concede(round));
});

test('round validation rejects corrupted identities, routes, resources, and results without mutation', () => {
  const original = start();
  play(original, 'bakery-burrow', 0);
  play(original, 'forest-market', 1);
  assign(original, '0-1', 'die-dark-2');
  assert.match(validatePatrolRound(null), /\p{Script=Han}/u);
  for(const corrupt of [
    round => { round.result = 'won'; },
    round => { round.result = 'playing'; },
    round => { round.cells[0] = round.cells[1]; },
    round => { round.cells[8] = round.cells[1]; round.cells[1] = null; },
    round => { round.hand.push(round.deck.shift()); },
    round => { round.pieces[0].value = 7; },
    round => { round.pieces[0].color = ['light']; },
    round => { round.pieces[0].id = 'die-light-4'; },
    round => { round.pieces[0].id = 'die-dark-1'; },
    round => { round.pieces.pop(); },
    round => { round.discarded.push('die-dark-2'); },
    round => { round.patrols['0-2'] = ['cube-light-1']; },
    round => { round.patrols['0-3'] = ['cube-light-1']; },
    round => { round.patrols['0-1'] = []; },
    round => { round.patrols['0-1'] = ['cube-light-1']; },
  ]) {
    const round = structuredClone(original);
    corrupt(round);
    rejectsUnchanged(round, () => validatePatrolRound(round));
  }
});
