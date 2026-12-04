const fruits=['orange','lemon','lime'];
const fruitNames={orange:'橘子',lemon:'柠檬',lime:'酸橙'};
const recipes=[
  ['酸橙派',44,'double','lime'], ['水果鸡尾酒',29,'all',null,5],
  ['青柠汁',30,'all','lime',5], ['橘果酱',26,'first','orange',1],
  ['什锦水果冰淇淋',35,'four-each',null,10], ['橘子果冻',31,'six','orange',6],
  ['果汁饮料',40,'double',null], ['水果蛋糕',26,'surround',null,4],
  ['柠檬酒',44,'double','lemon'], ['酸橙果冻',31,'six','lime',6],
  ['橙汁',30,'all','orange',5], ['柠檬凝乳',26,'first','lemon',1],
  ['水果篮',27,'basket',null,3], ['水果沙拉',28,'cluster',null,6],
  ['酸橙泡菜',26,'first','lime',1], ['柠檬蛋黄派',31,'six','lemon',6],
  ['柠檬苏打水',30,'all','lemon',5], ['橙利口酒',44,'double','orange']
];
const byId=new Map(recipes.map(([name,target,rule,fruit,bonus],i)=>{
  const id=`grove-${i+1}`,image=`/assets/card-${String(i+1).padStart(2,'0')}-back.webp`;
  return [id,{id,name,target,rule,fruit,bonus,image}];
}));

export function challengeRecipes(state){
  const ids=state.groveChallenge?.recipeIds;
  if(!Array.isArray(ids)||ids.length!==2||ids[0]===ids[1]||!ids.every(id=>byId.has(id)))return [];
  return ids.map(id=>byId.get(id));
}

export const GROVE_CELL=80;
const neighbors=[[GROVE_CELL,0],[-GROVE_CELL,0],[0,GROVE_CELL],[0,-GROVE_CELL]];
const sameCell=(a,x,y)=>Math.abs(a.x-x)<25&&Math.abs(a.y-y)<25;
export const adjacent=(a,b)=>neighbors.some(([dx,dy])=>sameCell(a,b.x+dx,b.y+dy));

const conditions={
  first:(recipe,{firstTurn})=>firstTurn.includes(recipe.id),
  all:({fruit},{counts})=>fruit?counts[fruit]>=5:fruits.every(color=>counts[color]>=5),
  'four-each':(_, {counts})=>fruits.every(color=>counts[color]>=4),
  six:({fruit},{dice})=>dice.some(d=>d.fruit===fruit&&d.value===6),
  basket:(_, {dice})=>dice.some(d=>d.value===10),
  surround:(_, {glades,markers})=>glades.some(g=>neighbors.every(([dx,dy])=>markers.some(m=>sameCell(m,g.x+dx,g.y+dy)))),
  cluster:(_, {scoring})=>scoring.some(m=>scoring.filter(n=>n.fruit===m.fruit&&adjacent(m,n)).length>=2)
};

export function scoreGroveChallenge(state,{base,dice,scoring,glades}){
  const recipes=challengeRecipes(state);
  const counts={orange:0,lemon:0,lime:0},points={orange:0,lemon:0,lime:0};
  for(const die of dice)counts[die.fruit]++;
  for(const marker of scoring)points[marker.fruit]+=marker.value;
  const lowest=fruits.reduce((a,b)=>points[a]<=points[b]?a:b);
  const multiplied={...points};
  const firstTurn=Array.isArray(state.groveChallenge?.firstTurn)?state.groveChallenge.firstTurn:[];
  const markers=[...dice,...scoring.filter(marker=>marker.type==='token')];
  const bonuses=recipes.map(recipe=>{
    if(recipe.rule==='double'){
      const fruit=recipe.fruit||lowest,earned=multiplied[fruit];
      multiplied[fruit]*=2;
      return {recipe,fruit,earned};
    }
    const met=conditions[recipe.rule](recipe,{counts,dice,scoring,markers,glades,firstTurn});
    return {recipe,met,earned:met?recipe.bonus:0};
  });
  const target=recipes.reduce((sum,recipe)=>sum+recipe.target,0);
  const total=base+bonuses.reduce((sum,b)=>sum+b.earned,0);
  return {base,bonuses,target,total,won:total>=target};
}

export function groveOpeningForm(state){
  return `<h2 tabindex="-1">果丛 · 选择玩法</h2>
    <form data-configure-opening class="grove-opening">
      <label><input type="radio" name="mode" value="standard" ${challengeRecipes(state).length?'':'checked'}>
        <span><strong>标准模式</strong><small>用九张牌种一座果园，挑战自己的最高分。</small></span></label>
      <label><input type="radio" name="mode" value="challenge" ${challengeRecipes(state).length?'checked':''}>
        <span><strong>食谱挑战</strong><small>抽两张食谱，用另外九张牌种植。结算时达到两张食谱的目标分之和即获胜。</small></span></label>
      <button class="primary-button">开始新一局</button>
    </form>`;
}

function requirement({rule,fruit}){
  const name=fruitNames[fruit];
  switch(rule){
    case 'double':return name?`${name}的收获分翻倍。`:'奖励前得分最低的一种水果，收获分翻倍。';
    case 'all':return name?`用上全部 5 颗${name}骰。`:'用上全部 15 颗水果骰。';
    case 'four-each':return '每种颜色都用上至少 4 颗骰。';
    case 'first':return `在第一轮放置过${name}骰即可加分。`;
    case 'six':return `场上至少有一颗 6 点的${name}骰。`;
    case 'basket':return '场上至少有一颗 10 点骰。';
    case 'surround':return '某一块空地的上下左右都有骰。';
    case 'cluster':return '同色的收获骰在果树上正交连成至少三格。';
  }
}

export function groveChallengeHTML(state,{base,bonuses,target,total,won}){
  if(!bonuses.length)return '<h2>食谱挑战</h2><p>开始新一局时选择「食谱挑战」。</p>';
  const settled=state.groveChallenge.result===total;
  return `<h2>食谱挑战</h2>
    <p class="grove-score" role="status"><strong>${total} / ${target} 分</strong><span>${settled?(won?'挑战成功':'未达目标'):'当前参考分'} · 基础收获 ${base} 分</span></p>
    <div class="grove-recipes">${bonuses.map(({recipe,fruit,met,earned})=>`<article>
      <img src="${recipe.image}" alt="${recipe.name}食谱牌" draggable="false">
      <div><h3>${recipe.name}</h3>
        <p>${requirement(recipe)}</p>
        <p class="grove-recipe-result">目标 ${recipe.target} 分 · ${fruit?`${fruitNames[fruit]}翻倍`:met?'条件达成':'条件未达成'} · +${earned} 分</p>
        ${recipe.rule==='first'?`<button type="button" data-game-action="grove-first-turn" data-game-value="${recipe.id}" aria-pressed="${met}">首轮放过${fruitNames[recipe.fruit]}骰</button>`:''}
      </div></article>`).join('')}</div>
    <p class="modal-lead">摆完本局九张牌并放好骰子后，结算本次挑战。</p>
    <button class="primary-button" data-game-action="grove-settle">结算挑战</button>`;
}
