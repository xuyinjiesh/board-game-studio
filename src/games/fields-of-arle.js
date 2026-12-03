import {appendDeckEntries,assetFor,canReceiveCards,drawFromDeck,nextZ} from '../model.js';
import {coverId,createFieldsOfArleSession,gameId,openingProfileId,openingProfiles,afterOpening,title} from './fields-of-arle-table.js';
import {actions,adjustArleToken,arlePlayers,currentMonth,currentSeat,dropArleGroup,dropArleToken,finishArleSeason,goods,inventorySteps,months,nextFirst,phaseFor,placeArleWorker,placementError,roundFor,scoreCategories,seasonNames,tools} from './fields-of-arle-flow.js';

const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,text,value='',{css='',disabled=false,label=''}={})=>`<button type="button" class="${css}" data-game-action="${action}" data-game-value="${e(value)}" ${disabled?'disabled':''}${label?` aria-label="${e(label)}"`:''}>${e(text)}</button>`;
const heading=(eyebrow,title,lead='')=>`<span class="section-eyebrow">${eyebrow}</span><h2>${title}</h2>${lead?`<p class="modal-lead">${lead}</p>`:''}`;
const activePlayer=seat=>`<span class="arle-player ${seat===1?'yellow':'red'}">${arlePlayers[seat].name}</span>`;
const ruleBook='https://www.feuerland-spiele.de/fileadmin/game/Arler_Erde/Regelbuch.pdf';
const ruleBookEn='https://www.feuerland-spiele.de/fileadmin/game/Arler_Erde/Regelbuch_englisch.pdf';
const steps=[
  ['准备','任选单人或同桌双人，以及浅绿或深绿建筑。九个半年由夏秋开始，之后冬春交替。'],
  ['派工','每人每半年有四名工人。可把当前工人拖到版图的圆圈，也可以从「派工」列表选择。占位以后，按版图亲自支付费用、领取货物或摆放地块。可以跳过；短工的模仿效果手动结算。'],
  ['跨季','仅双人局可以在一个半年中合计用一次跨季行动，使用者的对手在下一半年先行；若无人使用，换由另一人先行。'],
  ['盘点','工人用完仍可装车、调配牲畜。按顺序完成盘点清单，再换季。第 9 半年要照常盘点，然后打开计分表。']
];
function journal(){
  return heading('FIELDS OF ARLE · BASE GAME','阿勒农场 · 规则手册','Uwe Rosenberg / Feuerland Spiele · 基础版')+`<ol class="rule-steps">${steps.map(([name,note])=>`<li><strong>${name}</strong><p>${note}</p></li>`).join('')}</ol><p class="subtle-note">地块可以从供给堆拖取，双面组件按 F 翻面；选中补给件后可在「补给」中归还。货物和工具可以在「轨道」或直接在标记上用滚轮调整。结算效果不由工坊裁定。</p><div class="arle-links"><a href="${ruleBook}" target="_blank" rel="noopener noreferrer">官方德文规则 ↗</a><a href="${ruleBookEn}" target="_blank" rel="noopener noreferrer">官方英文规则 ↗</a></div>`;
}
function toolbar(s){
  if(s.awaitingOpening)return '';
  const ctx=roundFor(s);
  if(s.mode==='edit'||!ctx)return `<div class="arle-toolbar">${button('journal','规则')}</div>`;
  const phase=phaseFor(ctx),current=activePlayer(currentSeat(ctx));
  const status=phase==='work'?`${months[ctx.season][currentMonth(ctx)]} · ${current}`:phase==='done'?'已结束':'待盘点';
  return `<nav class="arle-toolbar" aria-label="农场流程"><span class="arle-progress" role="status"><strong>半年 ${ctx.halfYear}/9 · ${seasonNames[ctx.season]}</strong><small>${status}</small></span>${phase==='work'?button('arle-work','派工','',{css:'arle-primary'}):phase==='inventory'?button('arle-inventory','季末盘点','',{css:'arle-primary'}):''}${button('focus-table','行动板','action-board')}${button('arle-goods','轨道')}${button('arle-supply','补给')}${button('arle-score','计分','',{css:phase==='done'?'arle-primary':''})}${button('journal','规则')}</nav>`;
}
function workView(s){
  const ctx=roundFor(s);
  if(!ctx||phaseFor(ctx)!=='work')return heading('FIELDS OF ARLE','没有待派工的工人','请在桌面打开季末盘点。');
  const {round,season}=ctx;
  const list=seas=>`<div class="arle-action-list">${actions.filter(a=>a.season===seas).map(a=>button('arle-place',round.moves.includes(a.id)?`${a.name} · 已占`:a.name,a.id,{disabled:!!placementError(ctx,a.id)})).join('')}</div>`;
  const cross=round.moves.some(id=>id&&actions.find(a=>a.id===id).season!==season);
  return heading('WORK PHASE',`${months[season][currentMonth(ctx)]} · ${activePlayer(currentSeat(ctx))}派工`,'请选择空闲行动格，然后按版图手动执行对应效果。如用劳工模仿，请占「劳工」格，勿重复占用被模仿的格。')+`<div class="arle-section"><h3>${seasonNames[season]}行动</h3>${list(season)}</div>${round.players===2?`<div class="arle-section"><h3>跨季 · ${seasonNames[1-season]}行动</h3><p class="subtle-note">${cross?'本半年已用过跨季。':'全桌限一次；使用者的对手下半年先行。'}</p>${list(1-season)}</div>`:''}<div class="arle-section">${button('arle-place','跳过这次行动','pass',{css:'arle-alt'})}</div>`;
}
function inventoryView(s){
  const ctx=roundFor(s);
  if(!ctx||phaseFor(ctx)!=='inventory')return heading('INVENTORY','还不能盘点','请先用完或跳过所有工人。');
  const {round,season}=ctx;
  return heading('INVENTORY',`${season===0?'十一月':'五月'} · 季末盘点`,`${round.checked===0?'仍可回到桌面完成最后的装车与牲畜调配。':''}${season===0?'有浅绿建筑时，先结算它们的十一月前效果。':''}以下各项都由玩家手动完成，确认按钮不会增减库存。`)+
    `<ol class="arle-inventory">${inventorySteps[season].map(([name,note],i)=>`<li><div><strong>${name}</strong><p>${note}</p></div>${i<round.checked?'<span class="arle-checked">已确认</span>':button('arle-check','确认完成',i,{disabled:i!==round.checked,label:`确认${name}完成`})}</li>`).join('')}</ol><div class="arle-footer">${button('arle-goods','调整轨道')}${button('arle-score','记供养短缺')}${button('arle-finish',ctx.halfYear===9?'结束第 9 半年':'进入下一半年','',{css:'arle-primary',disabled:round.checked!==4})}</div>`;
}
function currentTracks(s,seat,role,definition){
  return definition.map(t=>({t,o:s.objects.find(o=>o.arleRole===role&&o.arleSeat===seat&&o.arleKey===t.id)}));
}
function tracksView(s){
  const ctx=roundFor(s);
  if(!ctx)return heading('GOODS & TOOLS','货物与工具','缺少本局的半年标记。');
  const listing=(role,list,seat)=>currentTracks(s,seat,role,list).map(({t,o})=>{
    if(!o)return `<div class="arle-track"><span>${t.name}</span><small>未放置</small></div>`;
    const min=t.values?.[0]??0,max=t.values?.at(-1)??15;
    const change=delta=>button('arle-adjust',delta>0?'+':'−',`${role}:${seat}:${t.id}:${delta}`,{label:`${arlePlayers[seat].name}${delta>0?'增加':'减少'}${t.name}`,disabled:o.locked||(delta>0?o.value>=max:o.value<=min)});
    return `<div class="arle-track"><span>${t.name}</span><div>${change(-1)}<output>${e(o.value)}</output>${change(1)}</div></div>`;
  }).join('');
  return heading('GOODS & TOOLS','货物与工具','两个食物标记可以合计记录 0–30 食物，每个最高 15。移动轨道只是记数，不会支付材料。')+`<div class="arle-columns">${arlePlayers.slice(0,ctx.round.players).map((_,seat)=>`<section class="arle-section"><h3>${activePlayer(seat)}</h3><div class="arle-tracks">${listing('good',goods,seat)}</div><h4>工具</h4><div class="arle-tracks">${listing('tool',tools,seat)}</div></section>`).join('')}</div>${phaseFor(ctx)==='inventory'?`<div class="arle-footer">${button('arle-inventory','返回季末盘点')}</div>`:''}`;
}
function supplyView(s){
  const ctx=roundFor(s);
  if(!ctx)return heading('THE SUPPLY','公共补给','缺少本局的半年标记。');
  return heading('THE SUPPLY','公共补给','按原版图支付费用后再领取。正面是基础状态，翻面可表示加工或升级；归还会重置为正面。')+`<div class="arle-supply">${s.objects.filter(o=>o.type==='deck'&&o.arleRole==='supply').map(o=>`<div><span>${e(o.name)} <small>×${o.cards.length}</small></span><div>${arlePlayers.slice(0,ctx.round.players).map((p,seat)=>button('arle-take',p.name,`${o.arleKey}:${seat}`,{disabled:o.locked||!o.cards.length,label:`${p.name}领取${o.name}`})).join('')}</div></div>`).join('')}</div><div class="arle-footer">${button('arle-return','归还桌面上已选中的补给件')}</div>`;
}
const scoreValue=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=999&&Number.isInteger(v*2)?v:undefined;
export function scoreFor(s){
  const ctx=roundFor(s);if(!ctx)return null;
  const scores=arlePlayers.slice(0,ctx.round.players).map((_,seat)=>{
    const values=scoreCategories.map(([key])=>scoreValue(ctx.round.scores[seat]?.[key]));
    return {seat,complete:values.every(v=>v!==undefined),total:values.reduce((a,b)=>a+(b??0),0)};
  });
  let winner=null;
  if(phaseFor(ctx)==='done'&&scores.length===2&&scores.every(o=>o.complete))winner=scores[0].total===scores[1].total?nextFirst(ctx):scores[0].total>scores[1].total?0:1;
  return {scores,winner};
}
function scoreView(s){
  const ctx=roundFor(s),result=scoreFor(s);
  if(!ctx)return heading('SCORE SHEET','终局计分','缺少本局的半年标记。');
  const {round}=ctx,done=phaseFor(ctx)==='done';
  const row=([key,label])=>`<tr><th scope="row">${label}</th>${result.scores.map(({seat})=>`<td><input aria-label="${arlePlayers[seat].name} · ${label}" type="number" min="${['home','barn','bottlenecks'].includes(key)?-999:0}" max="${key==='bottlenecks'?0:999}" step="0.5" data-game-input="arle-set-score" data-game-value="${seat}:${key}" value="${scoreValue(round.scores[seat]?.[key])??''}"></td>`).join('')}</tr>`;
  const summary=result.winner!==null?`获胜：${activePlayer(result.winner)}${result.scores[0].total===result.scores[1].total?'（同分，由假想第 10 半年先手胜出）':''}。`:round.players===1?'单人以刷新最高分为目标；110 分是官方给出的参考佳绩。':'第 9 半年盘点完成、两人分项都填完后才显示胜方。';
  return heading('SCORE SHEET','农场计分表',`${done?'九个半年已结束；若拥有泥炭船，仍可先换掉剩余泥炭。':'供养短缺可随时登记；其他分项在第 9 半年盘点后结算。'}请填净值，零分也填 0。`)+`<table class="arle-score"><thead><tr><th scope="col">项目</th>${result.scores.map(({seat})=>`<th scope="col">${activePlayer(seat)}</th>`).join('')}</tr></thead><tbody>${scoreCategories.map(row).join('')}</tbody><tfoot><tr><th scope="row">合计</th>${result.scores.map(p=>`<td>${p.total}${p.complete?'':' · 未填完'}</td>`).join('')}</tr></tfoot></table><p class="subtle-note">${summary}</p>${phaseFor(ctx)==='inventory'?`<div class="arle-footer">${button('arle-inventory','返回季末盘点')}</div>`:''}`;
}

export function act(s,action,arg,selected=[]){
  const ctx=roundFor(s);
  if(!ctx||s.mode!=='play')throw new Error('缺少有效的半年标记，或当前不是游玩模式。');
  if(action==='arle-place')return {message:placeArleWorker(s,arg==='pass'?null:arg),closeDialog:true};
  if(action==='arle-check'){
    if(phaseFor(ctx)!=='inventory'||![0,1,2,3].some(i=>arg===String(i)&&i===ctx.round.checked))throw new Error('请按顺序完成盘点。');
    ctx.round.checked++;return '';
  }
  if(action==='arle-finish')return {message:finishArleSeason(s),closeDialog:true};
  if(action==='arle-adjust'){
    const [role,seat,key,delta]=arg.split(':'),list=role==='good'?goods:role==='tool'?tools:[];
    const entry=currentTracks(s,Number(seat),role,list).find(({t})=>t.id===key),o=entry?.o;
    if(!/^[01]$/.test(seat)||Number(seat)>=ctx.round.players||!o||o.locked||!['1','-1'].includes(delta))throw new Error('无效或锁定的轨道标记。');
    adjustArleToken(s,o,Number(delta));return '';
  }
  if(action==='arle-set-score'){
    const match=/^([01]):([a-z]+)\|(-?\d+(?:\.\d+)?|)$/.exec(arg);
    if(!match||Number(match[1])>=ctx.round.players||!scoreCategories.some(([key])=>key===match[2]))throw new Error('计分项目无效。');
    const [,seat,key,raw]=match,v=Number(raw);
    if(raw&&(scoreValue(v)===undefined||(key==='bottlenecks'&&v>0)||(v<0&&!['home','barn','bottlenecks'].includes(key))))throw new Error('请输入有效分数（允许半分；供养短缺填负值）。');
    const sheet=ctx.round.scores[seat]&&typeof ctx.round.scores[seat]==='object'?ctx.round.scores[seat]:{};
    if(raw)sheet[key]=v;else delete sheet[key];
    ctx.round.scores[seat]=sheet;return '';
  }
  if(action==='arle-take'){
    const [key,seat]=arg.split(':'),n=Number(seat),deck=s.objects.find(o=>o.type==='deck'&&o.arleRole==='supply'&&o.arleKey===key),home=s.objects.find(o=>o.type==='board'&&o.arleRole==='home-board'&&o.arleSeat===n);
    if(!/^[01]$/.test(seat)||n>=ctx.round.players||!home||!deck||deck.locked||!deck.cards.length)throw new Error('供给已空，或没有可用的玩家家园。');
    // Put parts beside the farm, not in a landscape space whose legality the player must check.
    const x=home.x+home.width*.44,y=home.y-home.height/2-42;
    let index=0;
    while(index<24&&s.objects.some(o=>o.type==='card'&&Math.hypot(o.x-(x-(index%5)*46),o.y-(y-Math.floor(index/5)*46))<27))index++;
    const card=drawFromDeck(s,deck,undefined,{x:x-(index%5)*46,y:y-Math.floor(index/5)*46,rotation:0});
    card.snapCards=false;
    return {message:`${arlePlayers[n].name}领取了${assetFor(s,card.assetId).name}，请从家园上方移到合适位置。`,closeDialog:true};
  }
  if(action==='arle-return'){
    const cards=s.objects.filter(o=>selected.includes(o.id)&&o.type==='card'&&!o.locked);
    const bins=new Map();
    for(const card of cards){
      const deck=s.objects.find(o=>o.type==='deck'&&o.arleRole==='supply'&&`arle-${o.arleKey}`===card.assetId);
      if(deck){if(!bins.has(deck))bins.set(deck,[]);bins.get(deck).push(card);}
    }
    if(!bins.size)throw new Error('请先选中桌上的补给件（不是补给堆、建筑或旅行地）。');
    for(const [deck,own] of bins)if(!canReceiveCards(deck,own.length))throw new Error(`「${deck.name}」补给堆已满或锁定。`);
    const ids=new Set();
    for(const [deck,own] of bins){appendDeckEntries(deck,own.map(o=>({assetId:o.assetId,faceUp:true})));own.forEach(o=>ids.add(o.id));}
    s.objects=s.objects.filter(o=>!ids.has(o.id));return {message:`已归还 ${ids.size} 件补给。`,closeDialog:true};
  }
  throw new Error('未知的农场操作。');
}
const tokens=[['worker','工人','#ad443d'],['good','货物指示物','#357b9c'],['tool','工具指示物','#ad443d'],['round','半年标记','#e0a13b'],['first','先手标记','#ad443d'],['seat','农场标记','#ad443d']].map(([role,name,color])=>({kind:`arle-${role}`,name,color,...(['good','tool'].includes(role)?{value:0}:{}),width:26,height:26,description:'阿勒农场桌面标记；初始方案中的标记可联动版图与轨道。'}));
function tokenIcon(kind,o){
  const role=kind.slice(5),value=Number.isFinite(o?.value)?o.value:'';
  if(role==='worker')return '<svg class="arle-worker" viewBox="0 0 32 32" aria-hidden="true"><path d="M11 11V7a5 5 0 0 1 10 0v4l6 3v5h-5l3 10h-6l-3-7-3 7H7l3-10H5v-5Z"/></svg>';
  const glyph=role==='first'?'✦':role==='seat'?(o?.arleSeat===1?'黄':'红'):role==='good'?`${goods.find(a=>a.id===o?.arleKey)?.glyph??''}${value}`:value;
  return `<span class="arle-mark arle-${role}-mark" aria-hidden="true">${glyph}</span>`;
}
export const fieldsOfArle={
  id:gameId,title,subtitle:'FIELDS OF ARLE',tagline:'沿着海堤，经营属于你的农场。',players:'1–2 人',duration:'60–120 分钟',
  coverAssetIds:[coverId],create:createFieldsOfArleSession,openingProfiles,openingProfileId,afterOpening,
  openingTitle:'选择阿勒农场开局',openingDescription:'单人挑战得分，或两人在同一屏幕轮流经营；浅绿建筑适合初次上手。新开局替换当前桌面，可撤销。',
  toolbar,journal,views:['arle-work','arle-inventory','arle-goods','arle-supply','arle-score'],'arle-work':workView,'arle-inventory':inventoryView,'arle-goods':tracksView,'arle-supply':supplyView,'arle-score':scoreView,
  act,tokens,tokenIcon,onTokenDrop:dropArleToken,onGroupDrop:dropArleGroup,adjustToken:adjustArleToken,
  focusObjects:(s,role)=>role==='action-board'?s.objects.filter(o=>o.type==='board'&&o.arleRole===role):[],
  rules:{title:'阿勒农场 · 规则手册',credit:'Uwe Rosenberg / Feuerland Spiele · 基础版',pdf:ruleBook,links:[['官方英文规则',ruleBookEn]],steps}
};