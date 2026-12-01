// Pure rules for 12 Patrols (v2). Region edges are always [N, E, S, W].
const count = value => ({kind:'count', value});
const sum = value => ({kind:'sum', value});
const colors = value => ({kind:'colors', value});

export const regions = [
  ['bakery-burrow', '烘焙洞穴', 'Bakery Burrow', [count(1), null, sum(4), colors(2)]],
  ['forest-market', '森林集市', 'Forest Market', [null, count(1), colors(3), sum(5)]],
  ['knotted-post', '绳结驿站', 'Knotted Post', [colors(3), count(2), colors(2), null]],
  ['lantern-hollow', '灯笼谷地', 'Lantern Hollow', [colors(3), count(2), colors(2), null]],
  ['library-log', '圆木图书馆', 'Library Log', [colors(2), null, count(3), count(2)]],
  ['meadow-plains', '青草平原', 'Meadow Plains', [sum(3), count(3), colors(3), null]],
  ['nursery-nook', '育幼角', 'Nursery Nook', [null, colors(2), colors(1), count(1)]],
  ['river-crossing', '渡河口', 'River Crossing', [null, count(2), count(2), colors(3)]],
  ['stone-ridge', '石脊', 'Stone Ridge', [count(3), sum(2), null, colors(1)]],
  ['store-room', '储藏室', 'Store Room', [count(3), null, colors(3), sum(6)]],
  ['storytellers-stump', '说书人的树桩', 'Storyteller’s Stump', [count(2), colors(1), null, count(2)]],
  ['tailors-den', '裁缝的窝', 'Tailor’s Den', [sum(7), null, colors(1), count(3)]],
].map(([id, name, english, edges]) => ({id, name, english, edges}));

export const baseRegionIds = regions.slice(0, 9).map(region => region.id);
const regionById = new Map(regions.map(region => [region.id, region]));
const directions = ['N', 'E', 'S', 'W'];
const edgeId = (a, b) => `${a}-${b}`;
const lines = [
  ...[0, 3, 6].map(i => ({cells:[i, i+1, i+2], forward:1, backward:3})),
  ...[0, 1, 2].map(i => ({cells:[i, i+3, i+6], forward:2, backward:0})),
];
const lineByEdge = new Map();
export const patrolEdges = lines.flatMap(line => {
  const [a, b, c] = line.cells;
  const edges = [{id:edgeId(a, b), a, b}, {id:edgeId(b, c), a:b, b:c}];
  line.edgeIds = edges.map(edge => edge.id);
  for(const edge of edges) lineByEdge.set(edge.id, line);
  return edges;
}).sort((a, b) => a.a-b.a || a.b-b.b);
const edgeById = new Map(patrolEdges.map(edge => [edge.id, edge]));
const colorBits = {light:1, medium:2, dark:4};
const colorCounts = [0, 1, 1, 2, 1, 2, 2, 3];
const pieceTypes = ['die', 'cube'];
const pieceIndices = [1, 2, 3];
const stockPieceId = (type, color, i) => `${type}-${color}-${i}`;
const cellIndices = Array.from({length:9}, (_, i) => i);
const neighbors = cellIndices.map(cell => patrolEdges.flatMap(({a, b}) => a === cell ? [b] : b === cell ? [a] : []));

export function createPatrolRound(random = Math.random, selectedIds = baseRegionIds) {
  if(!Array.isArray(selectedIds) || selectedIds.length !== 9 || new Set(selectedIds).size !== 9 ||
    ![...selectedIds].every(id => regionById.has(id))) {
    throw new RangeError('开局须选择九张不同的有效地区牌。');
  }
  const pieces = Object.keys(colorBits).flatMap(color => pieceTypes.flatMap(type => pieceIndices.map(i => ({
    id:stockPieceId(type, color, i), type, color, value:type === 'die' ? 1 + Math.floor(random()*6) : 0,
  }))));
  const deck = [...selectedIds];
  for(let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random()*(i+1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {cells:Array(9).fill(null), hand:deck.splice(0, 3), deck, pieces, patrols:{}, discarded:[], result:null};
}

const assigned = (round, id) => Object.hasOwn(round.patrols, id);
const hasRegion = (round, cell) => round.cells[cell] !== null;
const usedPieces = round => new Set([...round.discarded, ...Object.values(round.patrols).flat()]);
export function availablePieces(round) {
  const used = usedPieces(round);
  return round.pieces.filter(piece => !used.has(piece.id));
}

function requiredEdges(round) {
  return patrolEdges.filter(({id}) => !assigned(round, id) && lineByEdge.get(id).cells.every(cell => hasRegion(round, cell)));
}

// Optional early patrols are not pending: only completed lines block card play.
export function pendingPatrols(round) {
  return round.result === null ? requiredEdges(round).map(edge => edge.id) : [];
}

export function legalCells(round) {
  if(round.result !== null || !round.hand.length || requiredEdges(round).length) return [];
  if(round.cells.every(id => id === null)) return [...cellIndices];
  return cellIndices.filter(cell => !hasRegion(round, cell) && neighbors[cell].some(neighbor => hasRegion(round, neighbor)));
}

// One entry per printed, inward-facing condition of a region in this line.
// `edgeIds` is its full scope; an entry can refer to an as-yet-unbuilt patrol.
export function patrolRequirements(round, id) {
  const line = lineByEdge.get(id);
  if(!line) return [];
  return line.cells.flatMap((cell, i) => {
    const region = regionById.get(round.cells[cell]);
    if(!region) return [];
    return [
      [line.backward, line.edgeIds.slice(0, i)],
      [line.forward, line.edgeIds.slice(i)],
    ].flatMap(([dir, edgeIds]) => region.edges[dir] && edgeIds.length
      ? [{cell, direction:directions[dir], ...region.edges[dir], edgeIds}]
      : []);
  });
}

function refillHand(round) {
  while(round.hand.length < 3 && round.deck.length) round.hand.push(round.deck.shift());
}

export function playRegion(round, id, cell) {
  if(round.result !== null) return '本局已经结束。';
  const handIndex = round.hand.indexOf(id);
  if(handIndex < 0) return '只能放置手中的地区牌。';
  if(requiredEdges(round).length) return '请先提交已完成行列的所有巡逻。';
  if(!legalCells(round).includes(cell)) return '请选择与已放地区正交相邻的空格。';
  round.cells[cell] = id;
  round.hand.splice(handIndex, 1);
  if(!requiredEdges(round).length) refillHand(round);
  return null;
}

function patrolStats(pieces) {
  return pieces.reduce((stats, piece) => {
    stats.count++;
    if(piece.type === 'die') stats.sum += piece.value;
    stats.mask |= colorBits[piece.color];
    return stats;
  }, {count:0, sum:0, mask:0});
}

function matchingStats(stats, {kind, value}) {
  return (kind === 'colors' ? colorCounts[stats.mask] : stats[kind]) === value;
}

function coveredStats(requirement, statsByEdge) {
  const stats = {count:0, sum:0, mask:0};
  let complete = true;
  for(const id of requirement.edgeIds) {
    const patrol = statsByEdge.get(id);
    if(!patrol) {
      complete = false;
    } else {
      stats.count += patrol.count;
      stats.sum += patrol.sum;
      stats.mask |= patrol.mask;
    }
  }
  return {stats, complete};
}

// At most one open slot remains in a line after proposing a patrol. Find a
// nonempty subset of unused pieces for it, if needed even before there is a card
// at its far endpoint. The small DP stores the least sacrifices per (count,
// sum, color mask); any pieces not in the subset can pay those sacrifices.
function canExtendPatrol(available, requirements) {
  let targetCount = null, targetSum = null;
  const targetColors = [];
  for(const {requirement, stats} of requirements) {
    const {kind, value} = requirement;
    if(kind === 'count') {
      const remaining = value - stats.count;
      if(remaining < 1 || remaining > available.length || (targetCount !== null && remaining !== targetCount)) return false;
      targetCount = remaining;
    } else if(kind === 'sum') {
      const remaining = value - stats.sum;
      if(remaining < 0 || (targetSum !== null && remaining !== targetSum)) return false;
      targetSum = remaining;
    } else {
      if(colorCounts[stats.mask] > value) return false;
      targetColors.push({mask:stats.mask, value});
    }
  }
  if(!requirements.length) return available.length > 0;
  const countLimit = targetCount ?? available.length;
  const sumLimit = targetSum ?? 0;
  const key = (count, sum, mask) => ((count * (sumLimit + 1) + sum) * 8) + mask;
  const costs = new Uint8Array(key(countLimit, sumLimit, 7) + 1).fill(255);
  costs[0] = 0;
  for(const piece of available) {
    const bit = colorBits[piece.color];
    const adjustable = targetSum !== null && piece.type === 'die';
    // Descending counts ensure a piece cannot be included twice in one subset.
    for(let count = countLimit-1; count >= 0; count--) {
      for(let sum = 0; sum <= sumLimit; sum++) {
        for(let mask = 0; mask < 8; mask++) {
          const cost = costs[key(count, sum, mask)];
          if(cost === 255) continue;
          for(let face = adjustable ? 1 : 0; face <= (adjustable ? Math.min(6, sumLimit-sum) : 0); face++) {
            const next = key(count+1, sum+face, mask|bit);
            costs[next] = Math.min(costs[next], cost + (adjustable && face !== piece.value ? 1 : 0));
          }
        }
      }
    }
  }
  for(let count = targetCount ?? 1; count <= countLimit; count++) {
    for(let mask = 1; mask < 8; mask++) {
      if(costs[key(count, sumLimit, mask)] <= available.length - count &&
        targetColors.every(({mask:base, value}) => colorCounts[base|mask] === value)) return true;
    }
  }
  return false;
}

export function assignPatrol(round, id, ids) {
  if(round.result !== null) return '本局已经结束。';
  const edge = edgeById.get(id);
  if(!edge || !hasRegion(round, edge.a) || !hasRegion(round, edge.b)) return '只能在两个已放置的相邻地区之间提交巡逻。';
  if(assigned(round, id)) return '已提交的巡逻不能更改。';
  if(!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) return '巡逻至少需要一枚棋子，且不能重复选择。';
  const available = availablePieces(round);
  const availableById = new Map(available.map(piece => [piece.id, piece]));
  if(![...ids].every(pieceId => availableById.has(pieceId))) return '只能使用尚未提交或弃置的棋子。';
  const previouslyPending = requiredEdges(round).length;
  const statsByEdge = new Map([[id, patrolStats(ids.map(pieceId => availableById.get(pieceId)))]]);
  const line = lineByEdge.get(id);
  const otherId = line.edgeIds.find(edgeId => edgeId !== id);
  if(assigned(round, otherId)) {
    const byId = new Map(round.pieces.map(piece => [piece.id, piece]));
    statsByEdge.set(otherId, patrolStats(round.patrols[otherId].map(pieceId => byId.get(pieceId))));
  }
  const unresolved = [];
  for(const requirement of patrolRequirements(round, id)) {
    const {stats, complete} = coveredStats(requirement, statsByEdge);
    if(complete && !matchingStats(stats, requirement)) return '巡逻不符合本行或本列的地区条件。';
    if(!complete) unresolved.push({requirement, stats});
  }
  const selected = new Set(ids);
  if(!statsByEdge.has(otherId) && !canExtendPatrol(available.filter(piece => !selected.has(piece.id)), unresolved)) {
    return '剩余棋子无法为本行或本列组成另一支符合条件的巡逻。';
  }
  round.patrols[id] = [...ids];
  if(round.cells.every(cell => cell !== null) && patrolEdges.every(edge => assigned(round, edge.id))) {
    round.result = 'won';
  } else if(previouslyPending && !requiredEdges(round).length) {
    refillHand(round);
  }
  return null;
}

export function changeDie(round, dieId, sacrificeId, value) {
  if(round.result !== null) return '本局已经结束。';
  if(!Number.isInteger(value) || value < 1 || value > 6) return '骰子点数必须是 1 到 6 的整数。';
  if(dieId === sacrificeId) return '不能弃置要改点数的骰子。';
  const available = availablePieces(round);
  const die = available.find(piece => piece.id === dieId && piece.type === 'die');
  if(!die) return '只能改变尚未使用的骰子。';
  if(!available.some(piece => piece.id === sacrificeId)) return '只能弃置尚未使用的棋子。';
  die.value = value;
  round.discarded.push(sacrificeId);
  return null;
}

export function concede(round) {
  if(round.result !== null) return '本局已经结束。';
  round.result = 'lost';
  return null;
}

function isRecord(value) {
  if(value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// Validate a serialized round without performing lookahead or rejecting a dead
// end the player could reach through otherwise legal choices.
export function validatePatrolRound(round) {
  if(!isRecord(round) || ![null, 'won', 'lost'].includes(round.result) ||
    !['cells', 'hand', 'deck', 'pieces', 'discarded'].every(key => Array.isArray(round[key])) || !isRecord(round.patrols)) {
    return '巡逻队存档结构无效。';
  }
  const regionIds = [...round.cells.filter(id => id !== null), ...round.hand, ...round.deck];
  if(round.cells.length !== 9 || !cellIndices.every(i => Object.hasOwn(round.cells, i)) || regionIds.length !== 9 ||
    new Set(regionIds).size !== 9 || !regionIds.every(id => regionById.has(id))) return '巡逻队存档的地区牌无效。';
  const occupied = cellIndices.filter(cell => hasRegion(round, cell));
  if(occupied.length) {
    const connected = new Set([occupied[0]]);
    for(const cell of connected) {
      for(const neighbor of neighbors[cell]) if(hasRegion(round, neighbor)) connected.add(neighbor);
    }
    if(connected.size !== occupied.length) return '巡逻队存档的地区牌没有正交相连。';
  }
  const handLimit = requiredEdges(round).length ? 2 : 3;
  if(round.hand.length !== Math.min(handLimit, 9 - occupied.length)) return '巡逻队存档的手牌数量无效。';
  if(round.pieces.length !== 18) return '巡逻队存档的棋子数量无效。';
  const byId = new Map();
  for(const piece of round.pieces) {
    if(!isRecord(piece) || typeof piece.color !== 'string' || !Object.hasOwn(colorBits, piece.color) ||
      !pieceTypes.includes(piece.type) || !pieceIndices.some(i => piece.id === stockPieceId(piece.type, piece.color, i)) ||
      byId.has(piece.id) || (piece.type === 'die' ? !Number.isInteger(piece.value) || piece.value < 1 || piece.value > 6 : piece.value !== 0)) {
      return '巡逻队存档的棋子无效。';
    }
    byId.set(piece.id, piece);
  }
  const used = new Set();
  function checkUsed(ids) {
    for(const id of ids) {
      if(!byId.has(id) || used.has(id)) return false;
      used.add(id);
    }
    return true;
  }
  if(!checkUsed(round.discarded)) return '巡逻队存档的弃置棋子无效。';
  const statsByEdge = new Map();
  for(const [id, ids] of Object.entries(round.patrols)) {
    const edge = edgeById.get(id);
    if(!edge || !hasRegion(round, edge.a) || !hasRegion(round, edge.b) ||
      !Array.isArray(ids) || !ids.length || !checkUsed(ids)) return '巡逻队存档的巡逻配置无效。';
    statsByEdge.set(id, patrolStats(ids.map(pieceId => byId.get(pieceId))));
  }
  for(const line of lines) {
    for(const requirement of patrolRequirements(round, line.edgeIds[0])) {
      const {stats, complete} = coveredStats(requirement, statsByEdge);
      if(complete && !matchingStats(stats, requirement)) return '巡逻队存档中的已提交巡逻不符合地区条件。';
    }
  }
  const winning = occupied.length === 9 && statsByEdge.size === patrolEdges.length;
  if(winning !== (round.result === 'won')) return '巡逻队存档的胜负结果无效。';
  return null;
}
