import {assetFor,baseObject,captureSetup,createSession,replaceDeckEntries} from '../model.js';
import {kingdomLegacyAssets} from './kingdom-legacy-assets.js';
import {advanceKingdom,areas,canUseCard,cardInfo,changeResource,createKingdomGame,destroyUndiscovered,discover,endKingdomTurn,finalRound,findable,locate,nextKingdomRound,numberLabel,remaining,resolveDiscovery,resourceNames,scoreKingdom,stageKey,startPreparedRound,useKingdomCard,validateKingdom,writeChronicle,writeStageNote} from './kingdom-legacy-rules.js';

const id='kingdom-legacy',title='王国兴亡录',subtitle='KINGDOM LEGACY: FEUDAL KINGDOM';
const meta={players:'1 人',duration:'约 6 小时（可分轮存档）',description:'从十张领地牌起步。用资源升级卡牌，发现新领地，把每次取舍留在你的王国里。',rules:'基础战役辅助桌面。按牌面结算费用、特殊效果、贴纸与声望；系统管理发牌、发现与轮次。'};
const assetId=n=>`kl-${String(n).padStart(2,'0')}`;
const assets=kingdomLegacyAssets.cards.map(({number,front,back,kind})=>({id:assetId(number),type:'card',group:kind,name:`${numberLabel(number)} · ${kind==='expansion'?'内置扩展':'王国卡牌'}`,front,back,width:150,height:210}));
const stock=s=>!s.setup&&!s.setupProfiles;
const active=s=>stock(s)&&s.mode==='play'&&s.kingdomLegacy;
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,value='',disabled=false,cls='')=>`<button type="button" ${cls?`class="${cls}"`:''} data-game-action="kl-${action}" data-game-value="${e(value)}" ${disabled?'disabled':''}>${label}</button>`;
const submit=label=>`<button type="submit" class="primary-button">${label}</button>`;
const form=(action,content,value='')=>`<form class="kl-form" data-game-submit="kl-${action}" data-game-value="${e(value)}">${content}</form>`;
const icons={coin:'●',wood:'▥',stone:'◆',metal:'▰',sword:'⚔',goods:'▣'};
const options=selected=>Object.entries(resourceNames).map(([key,name])=>`<option value="${key}" ${selected===key?'selected':''}>${name}</option>`).join('');

// Mirror the live play areas in ordinary tabletop objects for the workbench. The
// campaign owns individual orientations because generic decks only track faces.
function tabletop(g,prior=[],initial=false){
  const old=new Map(prior.map(o=>[o.klObject,o.id]));
  const obj=(type,key,x,y,z=0)=>({...baseObject(type,x,y,z),...(old.has(key)?{id:old.get(key)}:{}),klObject:key});
  const pile=(list,key,x,y)=>{
    const top=list.at(-1),o={...obj('deck',key,x,y),name:areas[key],cards:[],width:150,height:210,rotation:top?.turned?180:0,fixedPosition:true,setupOrder:'fixed'};
    replaceDeckEntries(o,list.map(c=>({assetId:assetId(c.number),faceUp:!c.back})));return o;
  };
  return [pile(initial?[...g.deck,...g.play.slice().reverse()]:g.deck,'deck',115,150),pile(g.discard,'discard',310,150),
    ...(!initial?[...g.permanent.map((c,i)=>[c,0,i]),...g.play.map((c,i)=>[c,1,i])].map(([c,row,i])=>({...obj('card',c.number,115+i%6*165,390+row*245+Math.floor(i/6)*235,i),assetId:assetId(c.number),faceUp:!c.back,rotation:c.turned?180:0,locked:true})):[])];
}
function installCampaign(s,random){
  s.kingdomLegacy=createKingdomGame(random);s.objects=tabletop(s.kingdomLegacy,s.objects);
}
export function createKingdomLegacySession(random=Math.random){
  const s={...createSession(title),gameId:id,mode:'play',meta:{...meta},assets:structuredClone(assets)};
  s.settings.theme='forest';installCampaign(s,random);
  s.initialSetup=captureSetup({...s,objects:tabletop(s.kingdomLegacy,[],true)},{name:'单人 · 基础战役'});
  return s;
}
function prepareSession(s){
  if(!stock(s)||s.kingdomLegacy===undefined)return;
  validateKingdom(s.kingdomLegacy);
  const known=new Map(Array.isArray(s.assets)?s.assets.map(a=>[a?.id,a]):[]);
  if(!assets.every(a=>known.get(a.id)?.type==='card'&&known.get(a.id)?.back))throw new Error('王国兴亡录存档缺少双面卡牌素材。');
}
function afterOpening(s,_setup,random){
  if(stock(s))installCampaign(s,random);else delete s.kingdomLegacy;
}
function picture(s,c){
  const a=assetFor(s,assetId(c.number));
  return `<img src="${e(c.back?a?.back:a?.front)}" class="${c.turned?'kl-inverted':''}" width="150" height="210" alt="" draggable="false" loading="lazy" decoding="async">`;
}
function cardTile(s,g,c){
  if(c.unseen)return `<span class="kl-sealed">${numberLabel(c.number)} · 未发现即移出</span>`;
  const detail=[c.blockedBy!==undefined?`被 ${numberLabel(c.blockedBy)} 阻挡`:c.kept?'停留':'',g.notes[c.number]?.[stageKey(c)]?'有批注':''].filter(Boolean).join(' · ');
  return button('inspect',`${picture(s,c)}<span>${numberLabel(c.number)}${detail?` <small>${detail}</small>`:''}</span>`,c.number,false,`kl-card${c.blockedBy!==undefined?' kl-blocked':''}`);
}
function pileTile(s,g,area){
  const list=g[area],c=list.at(-1);
  return `<div class="kl-pile"><h3>${areas[area]} <small>${list.length} 张</small></h3>${c?cardTile(s,g,c):'<div class="kl-empty-card">空牌堆</div>'}${area==='discard'?button('browse','查看弃牌',area,!list.length):''}</div>`;
}
function playSurface(s){
  const g=active(s);if(!g)return '';
  const current=g.pending[0],info=cardInfo.get(current?.number),next=remaining(g).find(c=>c.kind==='round');
  const status=current?(info.parchment?'请立即按羊皮纸指示结算，处理完毕后移出。':'按牌面选择留下的一面，再继续。'):
    g.phase==='between'?'本轮已打完。开始发现下一轮的卡牌。':g.phase==='preparing'?'本轮发现已处理。洗牌时会保留每张牌的正背面和朝向。':
    g.phase==='score'?'最后一轮结束。查看王国里的卡牌，按规则填写声望。':g.phase==='complete'?`战役完成 · ${g.fame} 声望`:'先处理触发效果（含回合结束、轮末效果）；升级或跳过会结束回合。';
  const play=g.phase==='play'&&!current,canFind=['play','preparing'].includes(g.phase)&&(!current||info.parchment);
  return `<div class="kl-play"><header class="kl-banner"><div><p>${subtitle} · 单人传承战役</p><h1>${title}</h1></div><nav aria-label="桌面操作"><button data-action="rules">规则手册</button><button data-action="undo">撤销</button><button data-action="redo">重做</button></nav></header>
  <div class="kl-layout"><div class="kl-main"><section class="kl-panel kl-round-panel"><div class="kl-title"><h2>${g.phase==='preparing'?'轮间发现':g.phase==='score'||g.phase==='complete'?'战役结算':'王国桌面'}</h2><span>第 ${g.round+Number(g.phase==='preparing')} 轮${g.phase==='play'?` · 第 ${g.turn} 回合`:''}${finalRound(g)?' · 最终轮':''}</span></div><p class="kl-status" role="status">${status}</p>
  ${current?`<div class="kl-discovery">${cardTile(s,g,current)}<div><strong>${info.parchment?'羊皮纸':'择面卡牌'} ${numberLabel(current.number)}</strong><p>${info.parchment?'可查看另一面，并执行指定发现或销毁。':'只在这次发现时选择初始面。'}</p>${button('inspect',info.parchment?'阅读羊皮纸':'查看并选择正背面',current.number,false,'kl-primary')}</div></div>`:''}
  <div class="kl-actions">${play?`${button('advance','推进 · 最多 2 张','',!g.deck.length,'kl-primary')}${button('end-turn',g.deck.length?'跳过 · 结束回合':'结束本轮')}`:''}${g.phase==='between'?button('next-round','发现下一轮 ↗','',false,'kl-primary'):''}${g.phase==='preparing'&&!current?button('start-round','洗牌并开始本轮 ↗','',false,'kl-primary'):''}${['score','complete'].includes(g.phase)?button('score',g.fame===null?'填写声望 ↗':'修改声望','',false,'kl-primary'):''}${canFind?button('discover','按牌面发现 / 销毁'):''}</div>
  </section><section class="kl-panel kl-field-panel"><div class="kl-title"><h2>出牌区</h2><span>${g.play.length} 张</span></div><div class="kl-cards">${g.play.map(c=>cardTile(s,g,c)).join('')||'<p class="kl-muted">没有在场牌。</p>'}</div></section>
  <section class="kl-panel kl-permanent-panel"><div class="kl-title"><h2>永久区</h2><span>${g.permanent.length} 张</span></div><div class="kl-cards">${g.permanent.map(c=>cardTile(s,g,c)).join('')||'<p class="kl-muted">永久牌不进入牌库，也不视为在场。</p>'}</div></section></div><aside class="kl-main" aria-label="资源、牌堆与战役记录">
  <section class="kl-panel kl-resource-panel"><div class="kl-title"><h2>本回合资源</h2>${button('resource','手动结算','',!['play','preparing'].includes(g.phase))}</div><div class="kl-resources">${Object.entries(resourceNames).map(([k,name])=>`<div><span>${icons[k]} ${name}</span><strong aria-label="${name} ${g.resources[k]}">${g.resources[k]}</strong>${button('adjust',`<span aria-hidden="true">−</span><span class="kl-sr">减少${name}</span>`,`${k}|-1`,!g.resources[k])}${button('adjust',`<span aria-hidden="true">+</span><span class="kl-sr">增加${name}</span>`,`${k}|1`,!['play','preparing'].includes(g.phase))}</div>`).join('')}</div><p class="kl-muted">有新牌进入出牌区时，未花费资源立即清零。</p></section>
  <section class="kl-panel kl-pile-panel"><div class="kl-title"><h2>牌库与弃牌</h2>${play?button('effect-draw','按牌面额外抽牌','',!g.deck.length):''}</div><div class="kl-piles">${pileTile(s,g,'deck')}${pileTile(s,g,'discard')}</div></section>
  <section class="kl-panel"><div class="kl-title"><h2>王国记录</h2><span>${next?`下一编号 ${numberLabel(next.number)}`:'已到常规发现终点'}</span></div><div class="kl-actions">${button('chronicle','王国手记')}${button('browse',`已移出 · ${g.removed.length}`,'removed',!g.removed.length)}${button('stickers','贴纸参考')}${button('extras','内置扩展说明')}<button type="button" data-action="download-session">导出进度</button></div>${g.chronicle?`<p class="kl-chronicle">${e(g.chronicle)}</p>`:''}</section></aside></div></div>`;
}

const operations={discard:'弃置',permanent:'移入永久区',top:'移到牌库顶',bottom:'移到牌库底',return:'移入出牌区（清空资源）',destroy:'销毁 / 移出',rotate:'效果 · 旋转并弃置',flip:'效果 · 翻面并弃置',reset:'效果 · 重置并弃置','upgrade-rotate':'升级 · 旋转并结束回合','upgrade-flip':'升级 · 翻面并结束回合'};
function inspect(s,g,raw){
  const [n,side,orientation]=raw.split('|'),number=Number(n),location=locate(g,number);
  if(!location||location.card.unseen)return;
  const {area,card}=location,info=cardInfo.get(number),top=g.deck.at(-1);
  if(area==='deck'&&card!==top||area==='pending'&&card!==g.pending[0])return;
  const preview={...card,back:side===undefined?card.back:side==='back',turned:orientation===undefined?card.turned:orientation==='180'};
  const canPreview=area!=='deck'&&!info.genericBack;
  if(!canPreview&&preview.back!==card.back)return;
  if(area==='deck'&&preview.turned!==card.turned)return;
  const value=(back,turned)=>`${number}|${back?'back':'front'}|${turned?180:0}`;
  const note=g.notes[number]?.[stageKey(card)]||'',current=stageKey(preview)===stageKey(card);
  const available=action=>canUseCard(g,area,card,action);
  const moveControls=current?Object.entries(operations).filter(([key])=>available(key)).map(([key,label])=>key==='destroy'?button('confirm-destroy',label,number):key.endsWith('flip')?button('flip-choice',label,`${number}|${key}`):button('card',label,`${number}|${key}`)).join(''):'';
  return `<div class="kl-modal"><span class="section-eyebrow">${areas[area]} · ${preview.back?'背面':'正面'}${preview.turned?'倒置':'朝上'}</span><h2>卡牌 ${numberLabel(number)}</h2>
    <div class="kl-detail">${picture(s,preview)}<div><p>${canPreview?'预览不改变牌面、朝向或牌序。':'这里只显示当前牌面。'}</p><div class="kl-actions">${canPreview?button('inspect','预览另一面',value(!preview.back,preview.turned)):''}${area!=='deck'?button('inspect','预览旋转 180°',value(preview.back,!preview.turned)):''}${!current?button('inspect','回到当前阶段',number):''}</div>
    ${area==='pending'?`<div class="kl-actions">${info.parchment?button('resolve','已执行指示，移出羊皮纸','parchment',false,'kl-primary'):button('resolve',preview.back?'选择背面':'选择正面',preview.back?'back':'front',preview.turned,'kl-primary')}</div>`:''}
    ${card.blockedBy!==undefined?`<p>此牌被 ${numberLabel(card.blockedBy)} 阻挡，不可使用。</p>`:''}
    ${current&&available('keep')?button('card',card.kept?'取消停留标记':'标记停留在场',`${number}|keep`):''}
    </div></div>
    ${current&&available('produce')?form('produce',`<label>按当前阶段生产<select name="value">${options()}</select></label><label>产量<input type="number" name="value" min="1" max="9999" value="1" required></label>${submit('生产并弃牌')}`,number):''}
    ${current&&available('block')?form('block',`<label>阻挡关系<select name="value"><option value="0">未被阻挡</option>${g.play.filter(c=>c!==card).map(c=>`<option value="${c.number}" ${c.number===card.blockedBy?'selected':''}>由 ${numberLabel(c.number)} 阻挡</option>`).join('')}</select></label>${submit('记录阻挡')}`,number):''}
    ${moveControls?`<div class="kl-actions kl-card-tools">${moveControls}</div><p class="kl-muted">请先自行核对效果及支付费用。改变朝向后立即离场；只有「升级」结束回合。</p>`:''}
    ${area!=='deck'&&current?form('note',`<label>当前阶段批注<textarea name="value" maxlength="300" rows="2" placeholder="如：贴纸 3、勾选第二格、一次性效果已用">${e(note)}</textarea></label>${submit('保存批注')}`,number):note&&current?`<p>${e(note)}</p>`:''}</div>`;
}
function parseNumbers(value){
  const list=value.trim().split(/[\s#＃,，、;；]+/).filter(Boolean);
  if(list.some(n=>!/^\d{1,3}$/.test(n)))throw new Error('请用数字和逗号输入牌面指定的编号，例如 38, 39。');
  return list.map(Number);
}
function dialog(s,action,value){
  const g=active(s);if(!g||!action.startsWith('kl-'))return;
  switch(action.slice(3)){
    case 'inspect':return inspect(s,g,value);
    case 'browse':
      if(!['discard','removed'].includes(value))return;
      return `<div class="kl-modal"><h2>${areas[value]}</h2><p class="modal-lead">${g[value].length} 张 · 只查看，不改变顺序和方向。</p><div class="kl-cards">${g[value].slice().reverse().map(c=>cardTile(s,g,c)).join('')}</div></div>`;
    case 'discover':return `<div class="kl-modal"><h2>按牌面发现或销毁</h2><p class="modal-lead">只输入效果明确指定的编号。不确定时请先阅读指示；不要提前查看盒内其他牌。</p>
      ${form('find-one',`<label>发现指定编号<input name="value" inputmode="numeric" placeholder="例如 38" required></label>${submit('发现此卡')}`)}
      ${form('offer',`<label>按效果允许查看的候选（用逗号分开）<input name="value" maxlength="64" placeholder="例如 31, 32, 33, 34" required></label>${submit('预览候选')}`)}
      ${form('confirm-unknown',`<label>按指示销毁仍在盒内的编号<input name="value" maxlength="64" placeholder="例如 33, 34" required></label>${submit('核对销毁编号')}`)}</div>`;
    case 'offer':{
      const offers=findable(g,parseNumbers(value.slice(1)));
      return `<div class="kl-modal"><h2>牌面指定的候选</h2><p class="modal-lead">只会取得你确认发现的一张。若效果允许取得多张，再对剩余候选重复操作。</p><div class="kl-offers">${offers.map(({number,genericBack})=>`<div><strong>${numberLabel(number)}</strong><div>${picture(s,{number})}${genericBack?'':picture(s,{number,back:true})}</div>${button('find',`发现 ${numberLabel(number)}`,number)}</div>`).join('')}</div></div>`;
    }
    case 'confirm-unknown':{
      const nums=findable(g,parseNumbers(value.slice(1))).map(c=>c.number);
      return `<div class="kl-modal"><h2>销毁 ${nums.map(numberLabel).join('、')}？</h2><p class="modal-lead">这些牌将不再被发现，包括后续的常规轮间发现。</p>${button('destroy-unknown','确认从盒内销毁',nums.join(','),false,'kl-primary')}</div>`;
    }
    case 'flip-choice':{
      const [n,op]=value.split('|'),loc=locate(g,Number(n));
      if(!loc||!['flip','upgrade-flip'].includes(op)||!canUseCard(g,loc.area,loc.card,op))return;
      return `<div class="kl-modal"><h2>${operations[op]}</h2><p class="modal-lead">按原牌面箭头选择翻到另一面后的阶段，不一定沿用原朝向。</p><div class="kl-offers">${[false,true].map(turned=>`<div>${picture(s,{...loc.card,back:!loc.card.back,turned})}${button('card',turned?'选择倒置阶段':'选择正置阶段',`${n}|${op}|${turned?180:0}`)}</div>`).join('')}</div></div>`;
    }
    case 'confirm-destroy':return `<div class="kl-modal"><h2>移出 ${numberLabel(Number(value))}？</h2><p class="modal-lead">此牌不再参与本次战役。误操作可以撤销。</p>${button('card','确认移出',`${Number(value)}|destroy`,false,'kl-primary')}</div>`;
    case 'resource':return `<div class="kl-modal"><h2>手动结算资源</h2><p class="modal-lead">按牌面所得或费用填写变化，消耗请填负数。</p>${form('resource-write',`<label>资源<select name="value">${options()}</select></label><label>变动数量<input type="number" name="value" min="-9999" max="9999" value="1" required></label>${submit('应用变动')}`)}</div>`;
    case 'effect-draw':return `<div class="kl-modal"><h2>按牌面额外抽牌</h2><p class="modal-lead">只有效果要求时使用。新牌进入出牌区后，未用资源会立即失效。</p>${form('draw',`<label>抽牌张数<input type="number" name="value" min="1" max="135" value="1" required></label>${submit('抽取指定张数')}`)}</div>`;
    case 'chronicle':return `<div class="kl-modal"><h2>王国手记</h2><p class="modal-lead">记录王国名、跨轮效果、暂缓的记号或待办事项。</p>${form('chronicle-write',`<label>手记<textarea name="value" maxlength="2000" rows="7">${e(g.chronicle)}</textarea></label>${submit('保存手记')}`)}</div>`;
    case 'score':return `<div class="kl-modal"><h2>结算王国声望</h2><p class="modal-lead">按规则统计当前阶段的声望及卡牌效果修正，已摧毁的牌通常不计分。</p>${form('score-write',`<label>总声望<input name="value" type="number" min="-9999" max="9999" value="${g.fame??''}" required></label>${submit('保存声望')}`)}</div>`;
    case 'stickers':return `<div class="kl-modal"><h2>贴纸参考</h2><p class="modal-lead">按牌面选择相应编号，在对应卡牌的当前阶段写下批注。本桌面不自动使用、计数或贴上贴纸。</p><div class="kl-stickers">${kingdomLegacyAssets.stickerAssets.map(({code,src})=>`<figure><img src="${e(src)}" alt="贴纸 ${e(code)}" loading="lazy"><figcaption>${e(code)}</figcaption></figure>`).join('')}</div></div>`;
    case 'extras':return `<div class="kl-modal"><h2>内置扩展 · 卡牌参考</h2><p class="modal-lead">三张扩展按牌面阅读。当前辅助流程只管理基础战役，不自动执行扩展清除、四轮推进及扩展计分。</p><div class="kl-rule-links">${kingdomLegacyAssets.cards.filter(c=>c.kind==='expansion').flatMap(c=>[['正面',c.front],['背面',c.back]].map(([side,path])=>`<a href="${e(path)}" target="_blank" rel="noopener">${numberLabel(c.number)} ${side} ↗</a>`)).join('')}</div></div>`;
  }
}
const int=value=>value&&/^-?\d+$/.test(value)?Number(value):NaN;
function act(s,action,value,_selected,random=Math.random){
  const g=active(s);if(!g)throw new Error('请使用内置开局进入基础战役。');
  const [first,second,third]=value.split('|');
  switch(action.slice(3)){
    case 'advance':advanceKingdom(g);break;
    case 'draw':advanceKingdom(g,int(second));break;
    case 'end-turn':endKingdomTurn(g);break;
    case 'next-round':nextKingdomRound(g);break;
    case 'start-round':startPreparedRound(g,random);break;
    case 'resolve':resolveDiscovery(g,first);break;
    case 'find-one':discover(g,int(second));break;
    case 'find':discover(g,int(first));break;
    case 'destroy-unknown':destroyUndiscovered(g,parseNumbers(value));break;
    case 'adjust':changeResource(g,first,int(second));break;
    case 'resource-write':changeResource(g,second,int(third));break;
    case 'card':useKingdomCard(g,int(first),second,third===undefined?undefined:third==='180'?true:third==='0'?false:NaN);break;
    case 'block':useKingdomCard(g,int(first),'block',int(second));break;
    case 'produce':useKingdomCard(g,int(first),'produce',{key:second,count:int(third)});break;
    case 'note':writeStageNote(g,int(first),value.slice(first.length+1));break;
    case 'chronicle-write':writeChronicle(g,value.slice(1));break;
    case 'score-write':scoreKingdom(g,int(second));break;
    default:throw new Error('当前不能执行该王国操作。');
  }
  s.objects=tabletop(g,s.objects);return {closeDialog:true};
}
function journal(){
  return `<div class="kl-modal"><span class="section-eyebrow">${subtitle} · JONATHAN FRYXELIUS</span><h2>王国兴亡录 · 规则手册</h2><ol class="rule-steps">
    <li><strong>开局与发牌</strong><p>以 #01–10 正面朝上洗牌。每回合开头自动打出最多 4 张，推进可反复打出最多 2 张。新牌进入出牌区时清空未花费的资源。</p></li>
    <li><strong>按牌面操作</strong><p>可弃牌生产、付款升级、使用效果或跳过。旋转和翻面代表阶段变化，改变朝向后该牌立即离场；只有升级结束回合。触发、费用、产能、停留、阻挡和贴纸由玩家确认。</p></li>
    <li><strong>轮间发现</strong><p>按编号发现接下来的两张；若第一张是羊皮纸，则按其指示处理，不自动补第二张。择面牌先选定一面。洗牌保留正背面和朝向，未指示的编号不要提前查看。</p></li>
    <li><strong>记录战役</strong><p>发现 #70 的一轮是最终轮。按牌面统计声望；同一个存档保存所有朝向、批注和手记，可分多次游玩。基础战役可随时备份，误操作可以撤销。</p></li>
    </ol><div class="kl-rule-links">${kingdomLegacyAssets.rules.map((path,i)=>`<a href="${e(path)}" target="_blank" rel="noopener">繁中规则 · 第 ${i+1} 页 ↗</a>`).join('')}<a href="https://fryxgames.se/wp-content/uploads/2023/12/FK-Rules-2nd-edition.pdf" target="_blank" rel="noopener">官方英文规则 · 第二版 ↗</a></div></div>`;
}
export const kingdomLegacy={id,title,subtitle,tagline:'一个王国，从十张牌开始。',players:meta.players,duration:meta.duration,create:createKingdomLegacySession,coverAssetIds:[assetId(7),assetId(1),assetId(10)],prepareSession,afterOpening,playSurface,dialog,act,journal};
