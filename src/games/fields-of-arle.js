import {appendDeckEntries,assetFor,canReceiveCards,drawFromDeck,nextZ} from '../model.js';
import {coverId,createFieldsOfArleSession,farmTilePlacement,gameId,openingProfileId,openingProfiles,afterOpening,prepareArleSession,resourceDrawDestination,resourceDropIntent,resourceLayout,title,travelDropIntent} from './fields-of-arle-table.js';
import {actions,adjustArleToken,arlePlayers,currentMonth,currentSeat,dropArleGroup,dropArleToken,finishArleSeason,goods,inventorySteps,months,nextFirst,phaseFor,placeArleWorker,placementError,roundFor,scoreCategories,seasonNames,tools} from './fields-of-arle-flow.js';
import {estimateArleScore} from './fields-of-arle-score.js';

const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,text,value='',{css='',disabled=false,label=''}={})=>`<button type="button" class="${css}" data-game-action="${action}" data-game-value="${e(value)}" ${disabled?'disabled':''}${label?` aria-label="${e(label)}"`:''}>${e(text)}</button>`;
const heading=(eyebrow,title,lead='')=>`<span class="section-eyebrow">${eyebrow}</span><h2>${title}</h2>${lead?`<p class="modal-lead">${lead}</p>`:''}`;
const activePlayer=seat=>`<span class="arle-player ${seat===1?'yellow':'red'}">${arlePlayers[seat].name}</span>`;
const ruleBook='https://www.feuerland-spiele.de/fileadmin/game/Arler_Erde/Regelbuch.pdf';
const ruleBookEn='https://www.feuerland-spiele.de/fileadmin/game/Arler_Erde/Regelbuch_englisch.pdf';
const steps=[
  ['准备','选择浅绿或深绿建筑开始单人游戏。九个半年由夏秋开始，之后冬春交替。'],
  ['派工','每半年有四名工人。把当前工人拖到当季版图的圆圈，或在「换季结算」的派工区选择行动或跳过。确认第一项盘点前，可以把已派出的工人拖到另一个合法空格，并手动调整行动结算。'],
  ['盘点','工人用完仍可装车、调配牲畜。按顺序完成盘点清单，再换季。第 9 半年要照常盘点，然后打开计分表。']
];
function journal(){
  return heading('FIELDS OF ARLE · BASE GAME','阿勒农场 · 规则手册','Uwe Rosenberg / Feuerland Spiele · 基础版')+`<ol class="rule-steps">${steps.map(([name,note])=>`<li><strong>${name}</strong><p>${note}</p></li>`).join('')}</ol><p class="subtle-note">地块可以从供给堆拖取，放到家园时会自动对齐。双面组件按 F 翻面。通过「操作与快捷键」打开轨道或补给面板，也可以在数值标记上用滚轮调整。</p><div class="arle-links"><a href="${ruleBook}" target="_blank" rel="noopener noreferrer">官方德文规则 ↗</a><a href="${ruleBookEn}" target="_blank" rel="noopener noreferrer">官方英文规则 ↗</a></div>`;
}
function toolbar(s){
  const ctx=roundFor(s);
  if(s.mode!=='play'||s.awaitingOpening||!ctx)return '';
  const phase=phaseFor(ctx);
  return `<nav class="arle-toolbar" aria-label="农场流程">${button('arle-season','换季结算','',{css:phase==='inventory'?'arle-primary':''})}${button('arle-score','计分','',{css:phase==='done'?'arle-primary':''})}</nav>`;
}
const helpActions=s=>`<nav class="arle-links" aria-label="农场操作">${s.mode==='play'&&roundFor(s)?button('focus-table','行动板','action-board')+button('arle-goods','轨道')+button('arle-supply','补给'):''}${button('journal','规则')}</nav>`;
const seasonLabel=({halfYear,season})=>`半年 ${halfYear}/9 · ${seasonNames[season]}`;
function seasonView(s){
  const ctx=roundFor(s);
  if(!ctx)return heading('INVENTORY','换季结算','缺少本局的半年标记。');
  const phase=phaseFor(ctx);
  if(phase==='work')return workView(s,ctx);
  if(phase==='inventory')return inventoryView(s,ctx);
  return heading(seasonLabel(ctx),'换季结算已完成','九个半年均已结束。')+`<div class="arle-footer">${button('arle-score','打开计分表','',{css:'arle-primary'})}</div>`;
}
function workView(s,ctx){
  const {round,season}=ctx;
  const list=seas=>`<div class="arle-action-list">${actions.filter(a=>a.season===seas).map(a=>button('arle-place',round.moves.includes(a.id)?`${a.name} · 已占`:a.name,a.id,{disabled:!!placementError(ctx,a.id)})).join('')}</div>`;
  const cross=round.moves.some(id=>id&&actions.find(a=>a.id===id).season!==season);
  return heading(seasonLabel(ctx),`${months[season][currentMonth(ctx)]} · ${activePlayer(currentSeat(ctx))}派工`,'工人行动完成后开始换季结算。可以在版图上拖动工人，或在下面选择行动。')+`<div class="arle-section"><h3>${seasonNames[season]}行动</h3>${list(season)}</div>${round.players===2?`<div class="arle-section"><h3>跨季 · ${seasonNames[1-season]}行动</h3><p class="subtle-note">${cross?'本半年已用过跨季。':'全桌限一次；使用者的对手下半年先行。'}</p>${list(1-season)}</div>`:''}<div class="arle-footer">${button('arle-place','跳过这次行动','pass')}</div>`;
}
function inventoryView(s,ctx){
  const {round,season}=ctx;
  return heading(seasonLabel(ctx),`${season===0?'十一月':'五月'} · 换季结算`,`${round.checked===0?'仍可回到桌面完成最后的装车与牲畜调配。':''}${season===0?'有浅绿建筑时，先结算它们的十一月前效果。':''}按顺序手动完成以下各项，再逐项确认。`)+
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
  return heading('GOODS & TOOLS','货物与工具','两个食物标记可以合计记录 0–30 食物，每个最高 15。移动轨道只是记数，不会支付材料。')+`<div class="arle-columns">${arlePlayers.slice(0,ctx.round.players).map((_,seat)=>`<section class="arle-section"><h3>${activePlayer(seat)}</h3><div class="arle-tracks">${listing('good',goods,seat)}</div><h4>工具</h4><div class="arle-tracks">${listing('tool',tools,seat)}</div></section>`).join('')}</div>${phaseFor(ctx)==='inventory'?`<div class="arle-footer">${button('arle-season','返回换季结算')}</div>`:''}`;
}
function supplyView(s){
  const ctx=roundFor(s);
  if(!ctx)return heading('THE SUPPLY','公共补给','缺少本局的半年标记。');
  return heading('THE SUPPLY','公共补给','按原版图支付费用后再领取。正面是基础状态，翻面可表示加工或升级；归还会重置为正面。')+`<div class="arle-supply">${s.objects.filter(o=>o.type==='deck'&&o.arleRole==='supply').map(o=>`<div><span>${e(o.name)} <small>×${o.cards.length}</small></span><div>${arlePlayers.slice(0,ctx.round.players).map((p,seat)=>button('arle-take',p.name,`${o.arleKey}:${seat}`,{disabled:o.locked||!o.cards.length,label:`${p.name}领取${o.name}`})).join('')}</div></div>`).join('')}</div><div class="arle-footer">${button('arle-return','归还桌面上已选中的补给件')}</div>`;
}
const scoreValue=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=999&&Number.isInteger(v*2)?v:undefined;
const scoreSheet=(s,round,seat)=>{
  const auto=round.players===1?{...estimateArleScore(s,seat),bottlenecks:0}:{};
  return Object.fromEntries(scoreCategories.map(([key])=>[key,scoreValue(round.scores[seat]?.[key])??auto[key]]));
};
export function scoreFor(s){
  const ctx=roundFor(s);if(!ctx)return null;
  const scores=arlePlayers.slice(0,ctx.round.players).map((_,seat)=>{
    const values=Object.values(scoreSheet(s,ctx.round,seat));
    return {seat,complete:values.every(v=>v!==undefined),total:values.reduce((a,b)=>a+(b??0),0)};
  });
  let winner=null;
  if(phaseFor(ctx)==='done'&&scores.length===2&&scores.every(o=>o.complete))winner=scores[0].total===scores[1].total?nextFirst(ctx):scores[0].total>scores[1].total?0:1;
  return {scores,winner};
}
function scoreView(s){
  const ctx=roundFor(s),result=scoreFor(s);
  if(!ctx)return heading('SCORE SHEET','终局计分','缺少本局的半年标记。');
  const {round}=ctx,done=phaseFor(ctx)==='done',solo=round.players===1;
  const values=solo?scoreSheet(s,round,0):null;
  const input=(key,label,seat)=>`<input aria-label="${arlePlayers[seat].name} · ${label}" type="number" min="${['home','barn','bottlenecks'].includes(key)?-999:0}" max="${key==='bottlenecks'?0:999}" step="0.5" data-game-input="arle-set-score" data-game-value="${seat}:${key}" value="${scoreValue(round.scores[seat]?.[key])??''}">`;
  const row=([key,label])=>`<tr><th scope="row">${label}</th>${solo?`<td>${values[key]??'—'}</td>`:''}${result.scores.map(({seat})=>`<td>${input(key,label,seat)}</td>`).join('')}</tr>`;
  const summary=result.winner!==null?`获胜：${activePlayer(result.winner)}${result.scores[0].total===result.scores[1].total?'（同分，由假想第 10 半年先手胜出）':''}。`:round.players===1?'单人以刷新最高分为目标；110 分是官方给出的参考佳绩。':'第 9 半年盘点完成、两人分项都填完后才显示胜方。';
  const lead=solo?`${done?'终局得分':'当前局面估分'}。按桌面摆放自动计算。供养短缺填累计扣分，默认 0。手填分数优先，清空后恢复自动计算。`:'九个半年结束后填写各项净值，零分也填 0。';
  return heading('SCORE SHEET','农场计分表',lead)+`<table class="arle-score"><thead><tr><th scope="col">项目</th>${solo?'<th scope="col">当前分数</th><th scope="col">手填</th>':result.scores.map(({seat})=>`<th scope="col">${activePlayer(seat)}</th>`).join('')}</tr></thead><tbody>${scoreCategories.map(row).join('')}</tbody><tfoot><tr><th scope="row">合计</th>${result.scores.map(p=>`<td${solo?' colspan="2"':''}>${p.total}${p.complete?'':' · 有分项缺失'}</td>`).join('')}</tr></tfoot></table>${solo?'<p class="subtle-note">牲畜放在家园，车辆放在谷仓。货物轨按现有食物总量取最有利的分配。</p>':''}<p class="subtle-note">${summary}</p>${phaseFor(ctx)==='inventory'?`<div class="arle-footer">${button('arle-season','返回换季结算')}</div>`:''}`;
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
    const stock=resourceDrawDestination(s,deck);
    if(stock){
      const card=drawFromDeck(s,deck,undefined,stock);
      card.snapCards=false;
      return {message:`${deck.name}已放入我的库存。`,closeDialog:true};
    }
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
const tokens=[['worker','工人','#ad443d'],['good','货物指示物','#357b9c'],['tool','工具指示物','#ad443d'],['round','半年标记','#e0a13b'],['first','先手标记','#ad443d']].map(([role,name,color])=>({kind:`arle-${role}`,name,color,...(['good','tool'].includes(role)?{value:0}:{}),width:26,height:26,description:'阿勒农场桌面标记；初始方案中的标记可联动版图与轨道。'}));
function tokenIcon(kind,o){
  const role=kind.slice(5),value=Number.isFinite(o?.value)?o.value:'';
  if(role==='worker')return '<svg class="arle-worker" viewBox="0 0 32 32" aria-hidden="true"><path d="M11 11V7a5 5 0 0 1 10 0v4l6 3v5h-5l3 10h-6l-3-7-3 7H7l3-10H5v-5Z"/></svg>';
  const glyph=role==='first'?'✦':role==='seat'?(o?.arleSeat===1?'黄':'红'):role==='good'?`${goods.find(a=>a.id===o?.arleKey)?.glyph??''}${value}`:value;
  return `<span class="arle-mark arle-${role}-mark" aria-hidden="true">${glyph}</span>`;
}
export const fieldsOfArle={
  id:gameId,title,subtitle:'FIELDS OF ARLE',tagline:'沿着海堤，经营属于你的农场。',players:'1 人',duration:'60–120 分钟',
  coverAssetIds:[coverId],create:createFieldsOfArleSession,openingProfiles,openingProfileId,afterOpening,
  openingTitle:'选择阿勒农场开局',openingDescription:'选择单人开局的建筑组合。浅绿建筑适合初次上手。新开局替换当前桌面，可撤销。',
  toolbar,helpActions,journal,views:['arle-season','arle-goods','arle-supply','arle-score'],'arle-season':seasonView,'arle-goods':tracksView,'arle-supply':supplyView,'arle-score':scoreView,
  prepareSession:prepareArleSession,
  tableLayout:resourceLayout,drawDestination:resourceDrawDestination,
  cardPlacement:farmTilePlacement,placementWithoutSnap:true,
  cardDropIntent:(s,o,options)=>resourceDropIntent(s,o,options)??travelDropIntent(s,o,options),
  objectLayer(s,o){if(s.mode==='play'&&o.type==='card'&&['animal','fuel','material','clothing'].includes(assetFor(s,o.assetId)?.group))return 500000+o.z;},
  act,tokens,tokenIcon,onTokenDrop:dropArleToken,onGroupDrop:dropArleGroup,adjustToken:adjustArleToken,
  focusObjects:(s,role)=>role==='action-board'?s.objects.filter(o=>o.type==='board'&&o.arleRole===role):[],
  rules:{title:'阿勒农场 · 规则手册',credit:'Uwe Rosenberg / Feuerland Spiele · 基础版',pdf:ruleBook,links:[['官方英文规则',ruleBookEn]],steps}
};
