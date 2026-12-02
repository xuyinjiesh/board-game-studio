import {assetFor,baseObject,captureSetup,createSession} from '../model.js';
import {resources,buildings,cards,goals,cardFace,cardResource,createCountGame,startCountGame,activeCards,buildOptions,buildCount,passCount,rotateActive,nextCountRound,countScore,finishCountGame,countRank,validateCountGame} from './count-of-nine-rules.js';

const id='count-of-nine',title='九卡伯爵',subtitle='COUNT OF NINE';
const meta={players:'1 人',duration:'5–20 分钟',description:'用九张双面牌经营领地。调配工人和资源，争取在最少轮数内建成地标。',rules:'单人规则模式 · 两局一场，自动核对建筑费用、轮转和计分。'};
const W=150,H=210,assetId=id=>`con-${id}`;
const assets=Object.entries(cards).map(([key,[front,back]])=>({id:assetId(key),type:'card',name:`${front.structures.map(k=>buildings[k].name).join(' / ')} · ${back.structures.map(k=>buildings[k].name).join(' / ')}`,front:`/assets/${id}/${key}-front.webp`,back:`/assets/${id}/${key}-back.webp`,width:W,height:H}));
const stock=s=>!s.setup&&!s.setupProfiles;
const active=s=>s.mode==='play'&&stock(s)&&s.countOfNine;
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,value='',disabled=false)=>`<button type="button" data-game-action="con-${action}" data-game-value="${e(value)}" ${disabled?'disabled':''}>${label}</button>`;
const places={deck:'牌堆顶',center:'中间牌',discard:'弃牌顶',city:'城中',goal:'目标'};
const goalCard=g=>({id:goals[g.goal],back:true,edge:0});
const inReserve=g=>g.reserve;
const landscapeAngle=c=>c.edge===0?90:270;
const buildingAngle=c=>cardFace(c).structures.indexOf(c.building)===1?180:0;
const costText=b=>b.cost.map(k=>k.split('/').map(r=>resources[r]).join('或')).join(' ＋ ');
const requirements=b=>b.requires.map(k=>buildings[k].name).join('、');

// Project the rules state into ordinary cards for export, undo and the table editor.
function tableObjects(g,prior=[],locked=false){
  const old=new Map(prior.map(o=>[o.assetId,o.id])),objects=[];
  const put=(c,x,y,z,rotation)=>{
    const aid=assetId(c.id);
    objects.push({...baseObject('card',x,y,z),...(old.has(aid)?{id:old.get(aid)}:{}),assetId:aid,faceUp:!c.back,rotation,locked});
  };
  if(inReserve(g))put(goalCard(g),126,130,0,0);
  [...g.deck].reverse().forEach((c,i)=>put(c,348,131,i,landscapeAngle(c)));
  if(g.center)put(g.center,588,131,0,landscapeAngle(g.center));
  g.discard.forEach((c,i)=>put(c,828,131,i,landscapeAngle(c)+(c.spent?8:0)));
  g.city.forEach((c,i)=>put(c,116+(i%5)*190,390+Math.floor(i/5)*248,i,buildingAngle(c)+(c.spent?8:0)));
  return objects;
}
function setGame(s,g){s.countOfNine=g;s.objects=tableObjects(g,s.objects,true);}
function opening(s,goal,random){
  const g=createCountGame(goal,random);
  s.initialSetup=captureSetup({...s,objects:tableObjects(g)},{name:'单人 · 九卡伯爵'});
  setGame(s,g);
}
export function createCountOfNineSession(random=Math.random,goal='monument'){
  const s={...createSession(title),gameId:id,mode:'play',assets:structuredClone(assets),meta:{...meta},countOfNineGoal:goal};
  opening(s,goal,random);return s;
}
function prepareSession(s){
  if(s.countOfNineGoal!==undefined&&!Object.hasOwn(goals,s.countOfNineGoal))throw new Error('九卡伯爵的开局目标无效。');
  if(stock(s)&&s.countOfNine!==undefined){
    validateCountGame(s.countOfNine);
    if(!assets.every(a=>s.assets?.some(x=>x?.id===a.id&&x.type==='card'&&x.back)))throw new Error('九卡伯爵存档缺少双面卡牌素材。');
  }
}
function afterOpening(s,_setup,random){
  if(stock(s))opening(s,s.countOfNineGoal||'monument',random);else delete s.countOfNine;
}
function cardImage(s,c,angle=0){
  const asset=assetFor(s,assetId(c.id)),src=c.back?asset?.back:asset?.front;
  return `<img src="${e(src)}" alt="" decoding="async" draggable="false" style="--con-angle:${angle}deg">`;
}
function goalChoices(s,selected){
  return `<fieldset class="con-goals"><legend>选择要预留的高级建筑</legend>${Object.entries(goals).map(([key,id])=>{
    const b=buildings[key];
    return `<label><input type="radio" name="value" value="${key}" ${key===selected?'checked':''}>${cardImage(s,{id,back:true})}<strong>${b.name} · ${b.vp} 分</strong><small>${requirements(b)}</small></label>`;
  }).join('')}</fieldset>`;
}
function openingFormHTML(s){
  return `<span class="section-eyebrow">${subtitle} · SOLO</span><h2>选择第一局的目标</h2><p class="modal-lead">一场包含两局。目标建筑预留在牌堆之外，其余八张以蓝面朝上洗匀。目标未建成也能计分。</p><form data-configure-opening>${goalChoices(s,s.countOfNineGoal||'monument')}<button type="submit" class="primary-button">开始第一局 ↗</button></form>`;
}
function configureOpening(s,form){
  const goal=form.get('value');
  if(!Object.hasOwn(goals,goal))throw new Error('请选择一个高级建筑。');
  return {...s,countOfNineGoal:goal};
}
const valueOf=o=>`${o.id}|${o.building}`;
const statusOf=o=>o.plans.length?'可建造':o.missing.length?'缺少前置建筑':o.building==='demolition'&&!o.plans.length?'缺少工人或可拆建筑':'资源不足';
const resourceTag=r=>r?`<span class="con-resource con-r-${r}">${resources[r]}</span>`:'无资源';
function slot(s,g,key,c,options){
  const name=places[key],count=key==='deck'?g.deck.length:key==='discard'?g.discard.length:null;
  return `<section class="con-slot" aria-label="${name}"><h3>${name}${count!==null?` <small>${count} 张</small>`:''}</h3>${c?`
    <button class="con-landscape${c.spent||c.sealed?' is-spent':''}" type="button" data-game-action="con-inspect" data-game-value="${c.id}" aria-label="查看${name}">${cardImage(s,c,landscapeAngle(c))}</button>
    <div class="con-active-resource">${c.sealed?'拆除后下轮可用':`上缘资源：${c.spent?'已使用':resourceTag(cardResource(c))}`}</div>
    <div class="con-build-links">${options.filter(o=>o.from===key).map(o=>`<button type="button" class="${o.plans.length?'can-build':''}" data-game-action="con-option" data-game-value="${valueOf(o)}" title="${statusOf(o)}">${buildings[o.building].name}${o.plans.length?' ↗':''}</button>`).join('')}
    ${g.rotateOne&&!c.spent&&!c.sealed?button('rotate','旋转 180°',c.id):''}</div>`:'<div class="con-empty">空位</div>'}</section>`;
}
function scoreHTML(score){
  return `<dl class="con-score"><div><dt>牌面分</dt><dd>${score.printed}</dd></div><div><dt>基础建筑</dt><dd>+${score.basic}</dd></div><div><dt>重复建筑</dt><dd>+${score.duplicates}</dd></div><div><dt>额外高级建筑</dt><dd>+${score.extraHigh}</dd></div><div><dt>已用轮数</dt><dd>−${score.rounds}</dd></div><div><dt>本局得分</dt><dd>${score.total}</dd></div></dl>`;
}
function cityHTML(s,g){
  const rounds=[...new Set(g.city.map(c=>c.round))];
  return rounds.length?`<div class="con-city-rounds">${rounds.map(round=>`<div><h3>第 ${round} 轮</h3><div class="con-city-cards">${g.city.filter(c=>c.round===round).map(c=>{
    const b=buildings[c.building];
    return `<button type="button" data-game-action="con-inspect" data-game-value="${c.id}" class="${c.spent?'is-spent':''}">${cardImage(s,c,buildingAngle(c))}<strong>${b.name}</strong><small>${b.produces?(c.spent?'已使用':`产出：${resources[b.produces]}`):b.vp?`${b.vp} 牌面分`:'前置建筑'}</small></button>`;
  }).join('')}</div></div>`).join('')}</div>`:'<p class="con-empty-city">还没有建筑。先试着建造能每轮提供资源的酒馆、锯木厂、农场或采石场。</p>';
}
function playSurface(s){
  const g=active(s);if(!g)return '';
  const options=buildOptions(g),goal=buildings[g.goal],scored=g.phase==='scored',orient=g.phase==='orient',end=!g.center&&!g.deck.length,
    score=countScore(g),complete=scored&&g.completed.length===2,match=g.completed.reduce((sum,x)=>sum+x.total,0);
  const status=orient?'只看牌堆顶，选择朝上的资源，整叠牌会随之定向。':complete?`${countRank(match)} · 全场 ${match} 分`:scored?`第一局结算：${score.total} 分。第二局将重新洗入九张牌。`:end?'本轮已走完牌堆。仍可使用当前弃牌顶和城中产出建造，或开始下一轮。':g.rotateOne?'本轮有一次旋转机会，可让一张活动牌换用另一侧资源。':'只有上缘资源可用。点击建筑名称查看费用和付款方式，或翻过中间牌。';
  return `<div class="con-play"><header class="con-banner"><div><p class="con-eyebrow">${subtitle} · 单人领地经营</p><h1>${title}</h1></div><nav aria-label="桌面操作"><button type="button" data-action="rules">玩法</button><button type="button" data-action="undo">撤销</button><button type="button" data-action="redo">重做</button></nav></header>
    <div class="con-layout"><div class="con-main">
      <section class="con-panel"><div class="con-panel-title"><h2>${scored?'本局结算':orient?'开局定向':'活动牌区'}</h2><span>第 ${Math.min(g.completed.length+(scored?0:1),2)} 局 · 第 ${g.round} 轮</span></div>
        <p class="con-status" role="status">${status}</p>
        ${orient?`<div class="con-orient">${slot(s,g,'deck',g.deck[0],[])}<div class="con-actions">${cardFace(g.deck[0]).edges.map((r,i)=>button('orient',`${resources[r]}朝上`,i)).join('')}</div></div>`:scored?`<div class="con-actions">${complete?'<button type="button" data-action="new-game">开始新的一场 ↗</button>':button('second','选择第二局目标 ↗')}</div>`:`
        <div class="con-slots">${['deck','center','discard'].map(key=>slot(s,g,key,activeCards(g).find(([from])=>from===key)?.[1],options)).join('')}</div>
        <div class="con-actions">${g.center?button('pass','翻过中间牌 ↗'):''}${end&&g.discard.length?button('round','准备下一轮 ↗'):''}${button('finish','结束并计分')}</div>`}
      </section>
      <section class="con-panel" aria-label="已建城区"><div class="con-panel-title"><h2>已建城区</h2><span>${g.city.length} 座</span></div>${cityHTML(s,g)}</section>
    </div><aside class="con-aside">
      <section class="con-panel con-target"><div class="con-panel-title"><h2>目标建筑</h2><span>${score.achieved?'已建成':inReserve(g)?'已预留':'已回收'}</span></div>
        <div class="con-target-card">${cardImage(s,goalCard(g))}<div><strong>${goal.name} · ${goal.vp} 分</strong><p>费用：${costText(goal)}</p><p>前置：${requirements(goal)}</p>${inReserve(g)&&g.phase==='play'?button('option','查看建造',`${goals[g.goal]}|${g.goal}`):''}</div></div>
      </section>
      <section class="con-panel"><div class="con-panel-title"><h2>${scored?'计分明细':'当前估分'}</h2><span>${g.completed.length}/2 局已结算</span></div>${scoreHTML(score)}
      ${g.completed.length?`<ul class="con-results">${g.completed.map((x,i)=>`<li>第 ${i+1} 局 · ${buildings[x.goal].name}<strong>${x.total} 分</strong></li>`).join('')}${complete?`<li>两局合计<strong>${match} 分</strong></li>`:''}</ul>`:''}</section>
    </aside></div></div>`;
}

function paymentText(g,plan){
  return plan.map(src=>{
    const where=src.from==='city'?`城中${buildings[g.city.find(c=>c.id===src.id).building].name}（${src.id}）`:places[src.from];
    return `${where}：${resources[src.kind]}`;
  }).join(' ＋ ');
}
function buildDialog(s,g,o){
  const b=buildings[o.building],isDemo=o.building==='demolition';
  return `<span class="section-eyebrow">${places[o.from]} · ${b.high?'高级建筑':'基础建筑'}</span><h2>${b.name}</h2>
    <div class="con-inspect">${cardImage(s,o.card,buildingAngle({...o.card,building:o.building}))}<div><p>费用：${costText(b)}</p>${b.requires.length?`<p>前置：${requirements(b)}（不消耗）</p>`:''}${b.produces?`<p>每轮产出：${resources[b.produces]}</p>`:''}${b.vp?`<p>牌面胜利点：${b.vp}</p>`:''}</div></div>
    ${o.plans.length?`<form class="con-pay" data-game-submit="con-build" data-game-value="${valueOf(o)}"><fieldset><legend>选择资源来源</legend>${o.plans.map((plan,i)=>`<label><input type="radio" name="value" value="${plan.map(x=>x.id).join(',')}" ${i===0?'checked':''}>${paymentText(g,plan)}</label>`).join('')}</fieldset>
      ${isDemo?`<label>拆除建筑<select name="value" required>${g.city.map(c=>`<option value="${c.id}">${buildings[c.building].name}（${c.id}）</option>`).join('')}</select></label><label>回收朝向<select name="value"><option value="0">蓝面左缘朝上</option><option value="1">蓝面右缘朝上</option></select></label>`:''}
      <button type="submit" class="primary-button">${isDemo?'拆除并回收建筑':'确认建造'}</button></form>`:`<p class="modal-lead">${o.missing.length?`还未建造：${o.missing.map(k=>buildings[k].name).join('、')}。`:statusOf(o)+'，当前不能建造。'}</p>`}`;
}
function dialog(s,action,value){
  const g=active(s);if(!g)return;
  if(action==='con-option'){
    const o=buildOptions(g).find(o=>valueOf(o)===value);
    if(o)return buildDialog(s,g,o);
  }
  if(action==='con-inspect'){
    const placed=g.city.find(c=>c.id===value),loc=activeCards(g).find(([,c])=>c.id===value),card=placed||loc?.[1];
    if(card)return `<span class="section-eyebrow">${placed?'已建城区':places[loc[0]]} · ${card.back?'金面':'蓝面'}</span><h2>${placed?buildings[placed.building].name:cardFace(card).structures.map(k=>buildings[k].name).join(' / ')}</h2><div class="con-card-view">${cardImage(s,card,placed?buildingAngle(card):0)}</div>`;
  }
  if(action==='con-round'&&g.phase==='play'&&!g.center&&!g.deck.length&&g.discard.length)return `<span class="section-eyebrow">第 ${g.round+1} 轮</span><h2>重整牌堆</h2><p class="modal-lead">一起翻回弃牌堆，重置建筑产出。可保留牌序，或任选一项调整。</p><div class="con-round-options">${[['keep','原样开始'],['rotate','整叠旋转 180°'],['shuffle','洗牌，不改变牌面或朝向'],['single','保留一次单牌旋转机会']].map(([key,name])=>button('next',name,key)).join('')}</div>`;
  if(action==='con-finish'&&g.phase==='play')return `<span class="section-eyebrow">本局结算</span><h2>结束这一局？</h2><p class="modal-lead">可以在任何时候停止，以免为额外轮数扣分。</p>${scoreHTML(countScore(g))}${button('score','确认结算')}`;
  if(action==='con-second'&&g.phase==='scored'&&g.completed.length===1)return `<span class="section-eyebrow">${subtitle} · GAME 2</span><h2>选择第二局目标</h2><form data-game-submit="con-new">${goalChoices(s,g.goal)}<button type="submit" class="primary-button">开始第二局 ↗</button></form>`;
}
function act(s,action,value){
  const g=active(s);if(!g)throw new Error('请使用预设开局进入规则模式。');
  switch(action){
    case 'con-orient':startCountGame(g,/^[01]$/.test(value)?Number(value):-1);break;
    case 'con-pass':passCount(g);break;
    case 'con-rotate':rotateActive(g,value);break;
    case 'con-next':nextCountRound(g,value);break;
    case 'con-build':{
      const [id,building,payment='',target,edge]=value.split('|');
      buildCount(g,id,building,payment.split(',').filter(Boolean),target,edge===undefined?0:/^[01]$/.test(edge)?Number(edge):-1);break;
    }
    case 'con-score':finishCountGame(g);break;
    case 'con-new':{
      if(g.phase!=='scored'||g.completed.length!==1)throw new Error('请先完成第一局。');
      setGame(s,createCountGame(value.slice(1),Math.random,g.completed));return {closeDialog:true};
    }
    default:throw new Error('当前不能执行该操作。');
  }
  setGame(s,g);return {closeDialog:true};
}
function journal(){
  return `<span class="section-eyebrow">${subtitle} · SCOTT ALLEN CZYSZ</span><h2>九卡伯爵 · 玩法</h2><ol class="rule-steps">
    <li><strong>选目标，定朝向</strong><p>预留一张高级建筑牌。其余八张蓝面朝上，四张倒转后洗匀。看顶牌选择哪条边朝上，再把顶牌移到中间。</p></li>
    <li><strong>建造或翻牌</strong><p>可建造牌堆顶、中间牌、弃牌顶任一面上可见的建筑，也可建造预留目标。只用三张活动牌的上缘资源，以及城中尚未使用的产出。活动牌可为自己付款；黄金可替代木材、石料、粮食或铁矿，不能代替工人。具名的前置建筑只需已经建成。</p></li>
    <li><strong>耗用资源</strong><p>用来付款的牌堆顶或中间牌翻到弃牌堆；用过的弃牌顶和城中产出标为已用。若不建造，翻过中间牌。中间一旦空出便补牌。拆迁队不进城，可拆除一座已建建筑，将两张牌放回弃牌堆。</p></li>
    <li><strong>轮转与结束</strong><p>抽牌堆和中间都空了，仍可使用弃牌顶。开始下一轮时整叠翻回、重置建筑产出，并可选整叠旋转、洗牌或在新一轮旋转一张活动牌。也可随时结束本局。牌面分加基础建筑数、重复份数及每座额外高级建筑 3 分，再减去轮数。两局得分相加。</p></li>
    </ol><a class="primary-button" href="https://www.rulespal.com/count-of-nine/rulebook" target="_blank" rel="noopener noreferrer">英文规则 ↗</a>`;
}
export const countOfNine={id,title,subtitle,players:meta.players,duration:meta.duration,create:createCountOfNineSession,
  coverAssetIds:['con-02','con-05','con-07'],prepareSession,hasOpeningChoice:stock,openingFormHTML,configureOpening,afterOpening,playSurface,dialog,act,journal};
