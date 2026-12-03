import {appendDeckEntries,deckEntries,replaceDeckEntries,shuffled,takeDeckCard} from '../model.js';
import {handCards,insertHandCard,isHandCard} from '../hands.js';
import {GAME,BASE_COLORS,COLORS,MANA_FACES,GROUP_NAMES,PLAY_BOX,TILE_STAGE,HEROES,ENEMIES,assetId,entries,rowFor,pile,tableState,counter,stat,dice,top,requirePile,transfer,addCard,discardCard,isDeed,isPlayable,inPlayArea,drawHand,refillOffer,buildUnitOffer,refreshMonasteries,sourceRoll,adjustStat,statDefs,prepareOpening,createMageKnightSession,openingProfiles,cardImage,textFace,hasLocalArt,initLocalArt,heroFigure,terrainPlacement,validateMageKnightState} from './mage-knight-table.js';

export {createMageKnightSession};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(key,label,arg='',disabled=false)=>`<button type="button" data-game-action="${key}" data-game-value="${escape(arg)}"${disabled?' disabled':''}>${escape(label)}</button>`;
const groupSlots={advanced:3,spell:3,unit:3};
const close=message=>({closeDialog:true,message});
const heroName=id=>HEROES.find(h=>h.id===id)?.name||'—';
const period=p=>p.round%2?'day':'night';
const periodLabel=p=>period(p)==='day'?'白昼':'黑夜';
const availableTactics=(p,side=period(p))=>entries('tactic').filter(t=>t.id.startsWith(`${side}-`)&&!p[side==='day'?'outDay':'outNight'].includes(t.id));
const tacticsNumber=id=>Number(id.split('-').at(-1));
const getSlot=(s,group,i)=>requirePile(s,`${group}-offer-${i}`);
function requireProgress(s){const p=tableState(s);if(!p||!p.round)throw new Error('缺少轮次记录，请选择角色开局。');return p;}
function requirePlayer(p){if(p.phase!=='player')throw new Error('当前不是骑士回合。');}
function chooseTactic(s,p,id,random){
  if(p.phase!=='tactics')throw new Error('本轮已选定战术。');
  const choices=availableTactics(p);
  if(!choices.some(t=>t.id===id)||choices.length<2)throw new Error('这张战术本轮不可选择。');
  const remaining=choices.filter(t=>t.id!==id),dummy=remaining[Math.floor(random()*remaining.length)].id;
  p.playerTactic=id;p.dummyTactic=dummy;
  p.phase=tacticsNumber(id)<tacticsNumber(dummy)?'player':'dummy';
  p.turn=0;
  addCard(s,assetId('tactic',id),1445,165,{mkRole:'tactic-player',fixedPosition:true});
  addCard(s,assetId('tactic',dummy),1555,273,{mkRole:'tactic-dummy',fixedPosition:true});
  return {closeDialog:true,message:`虚拟玩家选到 ${tacticsNumber(dummy)} 号。${p.phase==='player'?'骑士':'虚拟玩家'}先行动；仅骑士应用战术效果。`};
}
const conquered=p=>p.conquered.length;
function finishGame(p){p.phase='finished';p.result=conquered(p)===2?'won':'lost';return p.result==='won'?'已征服两城。请依规则进行最终计分。':'本局结束，未征服两城。请依规则进行最终计分。';}
function finishRound(p){if(conquered(p)===2||p.round===6)return finishGame(p);p.phase='between';return '本轮结束。开启下一轮时会更新供应、重洗行动牌并切换昼夜。';}
function finishPlayer(s,p,selected,mode,random){
  requirePlayer(p);
  if(p.artifactPicks)throw new Error('先选完待领的神器。');
  const discard=requirePile(s,'discard'),hand=handCards(s),picked=hand.filter(o=>selected.includes(o.id));
  const spent=s.objects.filter(o=>isPlayable(o)&&!isHandCard(s,o)&&inPlayArea(o)&&!o.locked);
  if(mode==='rest'){
    if(spent.length)throw new Error('休息前请将已经放到打出区、但尚未打出的牌移回手牌。');
    const nonWounds=hand.filter(o=>rowFor(o.assetId).mkGroup!=='wound');
    if(nonWounds.length&&picked.filter(o=>rowFor(o.assetId).mkGroup!=='wound').length!==1)throw new Error('普通休息时，请在手牌里选中恰好一张非创伤牌（可同时选创伤）。');
    if(!nonWounds.length&&(!hand.length||picked.length!==1))throw new Error('手中仅有创伤时，请选中一张创伤来结算力竭。');
  }
  const cards=mode==='rest'?picked:spent;
  for(const c of cards){if(c.locked)throw new Error('请先解锁即将弃掉的手牌。');discardCard(s,c,discard);}
  for(const group of ['advanced','spell'])refillOffer(s,group);
  sourceRoll(s,random);
  p.turn++;
  if(p.conquestFinal||p.announcedBy==='dummy')return finishRound(p);
  const total=drawHand(s,Math.max(0,stat(s,'hand')-handCards(s).length));
  if(conquered(p)===2){p.conquestFinal=true;return `两城已征服。骑士已补牌 ${total} 张，再进行最后一个回合；虚拟玩家不再行动。`;}
  p.phase='dummy';return `已弃 ${cards.length} 张，补 ${total} 张。轮到虚拟玩家。`;
}
function announceRound(s,p){
  requirePlayer(p);
  if(p.announcedBy||p.conquestFinal)throw new Error('最后一个回合不能再次宣布轮末。');
  if(p.artifactPicks)throw new Error('先选完待领的神器。');
  if(requirePile(s,'player').cards.length)throw new Error('行动牌库尚未用尽，不能宣布轮末。');
  if(s.objects.some(o=>isPlayable(o)&&!isHandCard(s,o)&&inPlayArea(o)))throw new Error('请在出牌前宣布轮末，先清空打出区。');
  p.announcedBy='player';p.phase='dummy';return '已宣布轮末，虚拟玩家进行最后一个回合。';
}
function dummyTurn(s,p){
  if(p.phase!=='dummy')throw new Error('当前不是虚拟玩家回合。');
  const draw=requirePile(s,'dummy'),discard=requirePile(s,'dummy-discard');
  if(!draw.cards.length){
    if(p.announcedBy==='player')return finishRound(p);
    p.announcedBy='dummy';p.phase='player';return '虚拟行动牌库已空并宣布轮末。骑士还可行动一次。';
  }
  let last,count=0;
  while(draw.cards.length&&count<3){last=transfer(draw,discard);count++;}
  const color=rowFor(last?.assetId)?.color,extra=Math.min(draw.cards.length,Object.hasOwn(COLORS,color)?p.crystals[color]||0:0);
  for(let i=0;i<extra;i++)transfer(draw,discard);
  if(p.announcedBy==='player')return finishRound(p);
  p.phase='player';return `虚拟玩家翻了 ${count}${extra?`＋${extra}`:''} 张行动牌。轮到骑士。`;
}
function moveBottomOffer(s,group,p){
  const slots=[2,1,0].map(i=>getSlot(s,group,i));
  const bottom=slots.find(d=>d.cards.length);
  if(!bottom)return;
  if(group==='advanced')transfer(bottom,requirePile(s,'dummy-discard'),{faceUp:true});
  else{
    const id=takeDeckCard(bottom).assetId,color=rowFor(id)?.color,source=requirePile(s,group);
    replaceDeckEntries(source,[{assetId:id,faceUp:false},...deckEntries(source)]);
    if(BASE_COLORS.includes(color))p.crystals[color]=(p.crystals[color]||0)+1;
  }
  refillOffer(s,group);
}
function shuffleDiscards(to,from,random,extra=[]){
  const all=[...deckEntries(to),...deckEntries(from),...extra];
  replaceDeckEntries(to,shuffled(all,random).map(c=>({...c,faceUp:false})));replaceDeckEntries(from,[]);
}
function startNextRound(s,p,random){
  if(p.phase!=='between'||p.round>=6)throw new Error('本轮还没有结束，或者已经是最后一轮。');
  p[period(p)==='day'?'outDay':'outNight'].push(p.playerTactic,p.dummyTactic);
  const hand=handCards(s).map(c=>({assetId:c.assetId,faceUp:false}));
  const extra=s.objects.filter(o=>isPlayable(o)&&!isHandCard(s,o)&&inPlayArea(o)&&!o.locked).map(o=>({assetId:o.assetId,faceUp:false}));
  s.objects=s.objects.filter(o=>!isHandCard(s,o)&&!(isPlayable(o)&&inPlayArea(o)&&!o.locked)&&!['tactic-player','tactic-dummy'].includes(o.mkRole));
  moveBottomOffer(s,'advanced',p);moveBottomOffer(s,'spell',p);
  shuffleDiscards(requirePile(s,'player'),requirePile(s,'discard'),random,[...hand,...extra]);
  shuffleDiscards(requirePile(s,'dummy'),requirePile(s,'dummy-discard'),random);
  p.round++;p.phase='tactics';p.turn=0;p.announcedBy=null;p.playerTactic=p.dummyTactic=null;
  const progress=counter(s,'progress');if(progress)progress.value=p.round;
  const aid=s.objects.find(o=>o.mkRole==='day-night');if(aid)aid.faceUp=period(p)==='day';
  for(const o of s.objects)if(o.type==='card'&&rowFor(o.assetId)?.mkGroup==='unit')o.rotation=0;
  buildUnitOffer(s);refreshMonasteries(s);sourceRoll(s,random,true);drawHand(s,stat(s,'hand'));
  return `第 ${p.round} 轮 · ${periodLabel(p)}。请选择骑士战术。`;
}
function revealTerrain(s,p,spare=false){
  requirePlayer(p);
  const map=requirePile(s,'map');
  if(spare&&map.cards.length)throw new Error('探索图块用尽后才能用备用图块补洞。');
  const d=spare?requirePile(s,'map-spare'):map;
  if(!d.cards.length)throw new Error('地图图块已全部翻完。');
  const id=takeDeckCard(d).assetId,row=rowFor(id);
  addCard(s,id,TILE_STAGE.x,TILE_STAGE.y,{mkRole:'terrain',...(spare?{mkSpare:true}:{})});
  if(['city','noncity'].includes(row?.kind))p.coreRevealed=true;
  if(row?.kind==='city'){
    if(!p.cityOrder.includes(id))p.cityOrder.push(id);
    return close(`${row.name} · 城市等级 ${p.cityOrder.indexOf(id)===0?5:8}。拖入合法位置，按规则放置城防。`);
  }
  return close(`已揭示「${row?.name||'图块'}」。拖入地图，按图面放置敌人和地点标记。`);
}
function recruitOrGain(s,p,arg){
  requirePlayer(p);
  const [group,number]=arg.split(':'),at=Number(number);
  if(!Object.hasOwn(groupSlots,group)||!Number.isInteger(at)||at<0||at>=groupSlots[group])throw new Error('无效的供应牌位。');
  const slot=getSlot(s,group,at),id=top(slot);
  if(!id||rowFor(id)?.mkGroup!==group)throw new Error('这个牌位没有可获得的牌。');
  if(group==='unit'){
    const recruited=s.objects.filter(o=>o.type==='card'&&rowFor(o.assetId)?.mkGroup==='unit');
    if(recruited.length>=stat(s,'command'))throw new Error('没有空指挥位。若要更换部队，请先解散旧部队。');
    const o=addCard(s,id,1594+(recruited.length%3)*97,323+Math.floor(recruited.length/3)*110,{mkRole:'unit-owned'});o.width=78;o.height=108;
    takeDeckCard(slot);return '已取得部队。费用、招募地点、就绪与伤势请依规则处理。';
  }
  transfer(slot,requirePile(s,'player'),{faceUp:false});refillOffer(s,group);
  return '已放到骑士行动牌库顶，并已补列。费用请按牌面结算。';
}
function trackCity(p,id){
  requirePlayer(p);
  if(!p.cityOrder.includes(id))throw new Error('只能记录已揭示的城市。');
  if(p.conquered.includes(id)){p.conquered=p.conquered.filter(city=>city!==id);p.conquestFinal=false;}
  else p.conquered.push(id);
  return `已征服城市 ${conquered(p)}/2。`;
}
function selectedCards(s,ids,fn){return s.objects.filter(o=>o.type==='card'&&!o.locked&&ids.includes(o.id)&&fn(o));}
export function act(s,action,arg='',selected=[],random=Math.random){
  if(s.mode!=='play'||s.awaitingOpening)throw new Error('请从角色开局进入游玩。');
  const p=requireProgress(s);
  if(action==='mk-tactic')return chooseTactic(s,p,arg,random);
  if(action==='mk-dummy')return dummyTurn(s,p);
  if(action==='mk-end')return finishPlayer(s,p,selected,'normal',random);
  if(action==='mk-rest')return close(finishPlayer(s,p,selected,'rest',random));
  if(action==='mk-announce')return close(announceRound(s,p));
  if(action==='mk-round')return startNextRound(s,p,random);
  if(action==='mk-reveal'||action==='mk-reveal-spare')return revealTerrain(s,p,action==='mk-reveal-spare');
  if(action==='mk-acquire')return recruitOrGain(s,p,arg);
  if(action==='mk-city')return trackCity(p,arg);
  if(action==='mk-adjust'){
    const [key,n]=arg.split(':'),o=counter(s,key);
    if(!Object.hasOwn(statDefs,key)||!['1','-1'].includes(n)||!o||o.locked)throw new Error('该状态无法调整。');
    adjustStat(s,o,Number(n));return '';
  }
  requirePlayer(p);
  if(action==='mk-source'){
    const d=dice(s).find(o=>o.id===arg);
    if(!d||d.locked)throw new Error('找不到可用的法力骰。');
    if(d.mkUsed)delete d.mkUsed;else d.mkUsed=true;
    return '';
  }
  if(action==='mk-draw')return drawHand(s,1)?'已抽取一张行动牌。':'行动牌库已空。';
  if(action==='mk-artifact-offer'){
    const source=requirePile(s,'artifact'),offer=requirePile(s,'artifact-reward'),n=Number(arg);
    if(!['1','2','3'].includes(arg)||offer.cards.length||p.artifactPicks||!source.cards.length)throw new Error('无法打开新的神器奖励。');
    p.artifactPicks=Math.min(n,source.cards.length);
    for(let i=0;i<=n&&source.cards.length;i++)transfer(source,offer);
    return `请从 ${offer.cards.length} 张神器中选 ${p.artifactPicks} 张。`;
  }
  if(action==='mk-artifact-take'){
    const offer=requirePile(s,'artifact-reward'),at=offer.cards.indexOf(arg);
    if(!p.artifactPicks||at<0)throw new Error('请选择待领的神器。');
    const to=requirePile(s,'player'),card=takeDeckCard(offer,at);
    replaceDeckEntries(to,[{...card,faceUp:false},...deckEntries(to)]);
    if(--p.artifactPicks===0){
      const source=requirePile(s,'artifact');
      replaceDeckEntries(source,[...deckEntries(offer).map(c=>({...c,faceUp:false})),...deckEntries(source)]);
      replaceDeckEntries(offer,[]);
    }
    return '已将所选神器放到骑士行动牌库底。';
  }
  if(action==='mk-wound'){
    const supply=requirePile(s,'wound');if(!supply.cards.length)throw new Error('创伤供给已空。');
    const o=addCard(s,takeDeckCard(supply).assetId,158,944);
    if(!insertHandCard(s,o))throw new Error('找不到骑士手牌区。');return '已将创伤加入手牌。';
  }
  if(action==='mk-wounds-return'){
    const cards=selectedCards(s,selected,o=>rowFor(o.assetId)?.mkGroup==='wound');
    if(!cards.length)throw new Error('请先选中要治疗并移回供给的创伤。');
    const target=requirePile(s,'wound');for(const o of cards)discardCard(s,o,target);return `已移回 ${cards.length} 张创伤。`;
  }
  if(action==='mk-discard'){
    const cards=selectedCards(s,selected,o=>isDeed(o.assetId));
    if(!cards.length)throw new Error('请先选中要按规则弃掉的行动牌。');
    const target=requirePile(s,'discard');for(const o of cards)discardCard(s,o,target);return `已弃掉 ${cards.length} 张牌。`;
  }
  if(action==='mk-monastery'){
    if(!['1','-1'].includes(arg)||arg==='-1'&&p.monasteries===0||arg==='1'&&p.monasteries>=20)throw new Error('无效的修道院数量。');
    const source=requirePile(s,'advanced'),slot=requirePile(s,'monastery');
    p.monasteries+=Number(arg);
    if(arg==='1'&&source.cards.length)transfer(source,slot);
    if(arg==='-1'&&slot.cards.length)replaceDeckEntries(source,[{...takeDeckCard(slot),faceUp:false},...deckEntries(source)]);
    return `尚未烧毁的修道院：${p.monasteries}。`;
  }
  if(action==='mk-monastery-take'){
    const from=requirePile(s,'monastery'),at=from.cards.indexOf(arg);
    if(at<0)throw new Error('没有这张修道院进阶行动。');
    transfer(from,requirePile(s,'player'),{index:at,faceUp:false});return '修道院进阶行动已放到行动牌库顶。';
  }
  if(action==='mk-dismiss'){
    const cards=selectedCards(s,selected,o=>rowFor(o.assetId)?.mkGroup==='unit');
    if(!cards.length)throw new Error('请先选中要解散的部队。');
    const target=requirePile(s,'unit-discard');for(const o of cards)discardCard(s,o,target);return `已解散 ${cards.length} 个部队。`;
  }
  if(action==='mk-ruin'){
    const supply=requirePile(s,'ruin');if(!supply.cards.length)throw new Error('遗迹标记已用尽。');
    addCard(s,takeDeckCard(supply).assetId,1370,552,{faceUp:period(p)==='day',mkRole:'spawned-enemy'});
    return close('已取出遗迹标记。拖到对应地格，夜间按规则等到进入或白昼再翻开。');
  }
  if(action==='mk-enemy'){
    if(!Object.hasOwn(ENEMIES,arg))throw new Error('无效的敌人类型。');
    const supply=requirePile(s,`enemy-${arg}`),id=top(supply);if(!id)throw new Error('此种敌人已用尽；如规则要求重用弃置标记，请手动放回。');
    const n=s.objects.filter(o=>o.mkRole==='spawned-enemy').length;
    addCard(s,takeDeckCard(supply).assetId,1330+n%3*56,480+Math.floor(n%12/3)*62,{faceUp:['orc','draconum'].includes(arg),mkRole:'spawned-enemy'});
    return {closeDialog:true,message:'已取出敌人标记。请按地点、昼夜和距离决定是否翻开，拖到地图对应格。'};
  }
  if(action==='mk-enemy-discard'){
    const cards=selectedCards(s,selected,o=>rowFor(o.assetId)?.mkGroup==='enemy');
    if(!cards.length)throw new Error('请先选中已击败或移出的敌人标记。');
    const target=requirePile(s,'enemy-discard');for(const o of cards)discardCard(s,o,target);return '';
  }
  if(action==='mk-skill'){
    const source=requirePile(s,'skill-dummy'),target=requirePile(s,'skill-common');
    if(!source.cards.length)throw new Error('虚拟技能已用尽。');
    transfer(source,target);return '已翻开一个虚拟技能。按单人技能规则将它留给下一次及以后的选择。';
  }
  throw new Error('未知的魔法骑士操作。');
}

const guide=[
  ['开局','选择 4 位基础英雄之一，对阵随机虚拟英雄。每局 6 轮，三昼三夜，目标是征服两座城市。先从当轮战术中选一张，再由虚拟玩家随机从剩余战术选一张；编号小者先行。仅骑士应用战术效果。'],
  ['骑士回合','将出牌拖入下方「打出区」；横置可表示侧打。移动、互动、战斗、法术、升级和奖励按牌面结算。结束前，可用「回合工具」自愿弃置非创伤手牌；结束时收起打出区的行动牌，再补至手牌上限。休息时选 1 张非创伤及任意创伤；仅有创伤时选 1 张，结算力竭。'],
  ['探索','先决定合法位置并支付移动，再揭示图块。把图块拖入楔形地图；陆地边对齐，核心图块不能贴两侧海岸。按地点放置敌人或遗迹，版图移动、布防和征服由玩家判定。城市按揭示顺序等级 5、8。'],
  ['虚拟与换轮','虚拟回合翻至多 3 张，按第 3 张（不足时最后一张）的颜色多翻对应晶体数；轮到虚拟且牌库已空才宣布轮末。骑士行动牌库为空也可在出牌前宣布。未宣布的一方剩最后一次行动。换轮重洗行动牌，更新供应及法力源，移除两张战术。'],
  ['征服与计分','按规则击败守军后，在「探索与城市」中记为已征服。两城皆克时骑士额外有最后一个回合，虚拟不再行动；如果已经宣布轮末，则不再叠加回合。最终计分按规则书手动结算。']
];
const ruleURL='https://wizkids.com/posters/repository/wizkids/MKUE%20Rulebook%20BOOKLET.pdf';
function journal(){
  return `<span class="section-eyebrow">MAGE KNIGHT · SOLO CONQUEST</span><h2>魔法骑士 · 单人征服</h2><p class="modal-lead">工坊辅助布置与整理，不代判牌面效果。需要完整规则及牌图才能游玩。${hasLocalArt()?'已检测到本地汉化牌图。':'未检测到本地汉化牌图；当前只显示组件标签。请按项目的《魔法骑士》说明导入。'}</p><ol class="rule-steps">${guide.map(([title,body])=>`<li><strong>${title}</strong><p>${body}</p></li>`).join('')}</ol><a class="primary-button" href="${ruleURL}" target="_blank" rel="noopener noreferrer">官方英文规则书 ↗</a><p class="subtle-note">Vlaada Chvátil / WizKids · 英文终极版规则书第 19 页为单人征服，本桌面只收本体。</p>`;
}
function displayCard(s,id){
  const a=s.assets.find(a=>a.id===id),row=rowFor(id);if(!a||!row)return '';
  const image=cardImage(a),fallback=textFace(a,true);
  return image||!fallback?`<img src="${escape(image||a.front)}" alt="${escape(a.name)}" loading="lazy" draggable="false">`:`<span class="mk-card-label" data-kind="${escape(fallback.kind)}"><small>${escape(fallback.subtitle)}</small><strong>${escape(fallback.title)}</strong></span>`;
}
function tactics(s){
  const p=tableState(s);if(!p||p.phase!=='tactics')return '<h2>本轮已选定战术</h2>';
  return `<span class="section-eyebrow">TACTICS / ${period(p).toUpperCase()}</span><h2>第 ${p.round} 轮 · 选择${periodLabel(p)}战术</h2><p class="modal-lead">编号较小者先行动。你选定后，虚拟玩家从剩余战术随机选一张。选中时的效果请依牌面立即结算。</p><div class="mk-card-grid">${availableTactics(p).map(t=>`<div>${displayCard(s,assetId('tactic',t.id))}${button('mk-tactic',`${tacticsNumber(t.id)} · ${t.name}`,t.id)}</div>`).join('')}</div>`;
}
function catalog(s){
  const p=tableState(s);if(!p?.round)return '';
  return `<span class="section-eyebrow">OFFER &amp; RECRUITMENT</span><h2>公开供应</h2><p class="modal-lead">请先核对地点和费用。获得的进阶行动与法术放到牌库顶，公开列立即补齐；已取的部队和修道院行动不补。</p>${Object.entries(groupSlots).map(([group,count])=>`<section class="mk-panel"><h3>${GROUP_NAMES[group]}</h3><div class="mk-card-grid">${Array.from({length:count},(_,i)=>{
    const id=top(pile(s,`${group}-offer-${i}`));
    return `<div>${id?displayCard(s,id):'<span class="mk-card-label">空牌位</span>'}${button('mk-acquire',id?(group==='unit'?'招募 ':'获得 ')+rowFor(id)?.name:'空牌位',`${group}:${i}`,!id||p.phase!=='player')}</div>`;
  }).join('')}</div></section>`).join('')}<section class="mk-panel"><h3>修道院 · ${p.monasteries} 座尚未烧毁</h3><div class="mk-buttons">${button('mk-monastery','发现修道院','1',p.phase!=='player')}${button('mk-monastery','记录烧毁','-1',p.phase!=='player'||!p.monasteries)}</div><div class="mk-card-grid">${(pile(s,'monastery')?.cards||[]).map(id=>`<div>${displayCard(s,id)}${button('mk-monastery-take',`获得 ${rowFor(id)?.name}`,id,p.phase!=='player')}</div>`).join('')}</div></section>`;
}
const cityEnemies={green:'棕、棕、白',blue:'紫、紫、白',white:'灰、白、白',red:'棕、紫、白'};
function exploration(s){
  const p=tableState(s);if(!p?.round)return '';
  const inactive=p.phase!=='player';
  return `<span class="section-eyebrow">EXPLORATION &amp; SIEGE</span><h2>探索与城市</h2><p class="modal-lead">先确定位置和移动费用，再揭示图块。拖到地图中的空位；有色敌人按地点与昼夜翻开。</p><div class="mk-buttons">${pile(s,'map')?.cards.length?button('mk-reveal',`揭示图块（余 ${pile(s,'map').cards.length}）`,'',inactive):button('mk-reveal-spare','翻备用图块补洞','',inactive||!pile(s,'map-spare')?.cards.length)}${button('focus-table','聚焦地图','map')}</div><section class="mk-panel"><h3>取敌人标记</h3><div class="mk-buttons">${Object.entries(ENEMIES).map(([key,label])=>{
    const n=pile(s,`enemy-${key}`)?.cards.length||0;return button('mk-enemy',`${label}（${n}）`,key,inactive||!n);
  }).join('')}${button('mk-ruin','取遗迹标记','',inactive||!pile(s,'ruin')?.cards.length)}${button('mk-enemy-discard','移走选中的敌人','',inactive)}</div></section><section class="mk-panel"><h3>城市纪录 ${conquered(p)}/2</h3>${p.cityOrder.length?p.cityOrder.map((id,i)=>{
    const city=rowFor(id),won=p.conquered.includes(id),guards=cityEnemies[city?.color];
    return `<div class="mk-record"><span><strong>${escape(city?.name)}</strong><small>等级 ${i===0?5:8}${guards?` · 守军：${guards}${i>0?'、白':''}`:''}</small></span>${button('mk-city',won?'取消征服标记':'记录已征服',id,inactive)}</div>`;
  }).join(''):'<p class="subtle-note">尚未发现城市。</p>'}</section><p class="subtle-note">平原／城市 2，丘陵 3，荒地 4，沼泽 5；森林昼 3 夜 5，沙漠昼 5 夜 3。湖与山通常不可进入。</p>`;
}
function resources(s){
  const p=tableState(s);if(!p?.round)return '';
  const inactive=p.phase!=='player';
  return `<span class="section-eyebrow">HERO &amp; MANA</span><h2>${escape(heroName(p.hero))} · 状态与法力</h2><p class="modal-lead">名望、升级、声誉、护甲、手牌上限和部队槽由玩家核对。标记本回合使用的源骰，结束回合会重掷标记过的骰子。</p><div class="mk-stat-grid">${Object.entries(statDefs).map(([key,[name,,lo,hi]])=>{
    const o=counter(s,key),value=o?.value;
    return `<div><span>${name}</span><div>${button('mk-adjust','减少',`${key}:-1`,!o||o.locked||value<=lo)}<strong>${value??'—'}</strong>${button('mk-adjust','增加',`${key}:1`,!o||o.locked||value>=hi)}</div></div>`;
  }).join('')}</div><section class="mk-panel"><h3>法力源</h3><div class="mk-buttons">${dice(s).map((d,i)=>{
    const face=MANA_FACES[d.value-1];
    return button('mk-source',`骰 ${i+1} · ${COLORS[face]?.[0]||'—'}${d.mkUsed?'（已用）':''}`,d.id,inactive||d.locked);
  }).join('')}</div><p class="subtle-note">昼间黑色不可用，夜间金色不可用；黑色通常用于夜间强化法术。临时法力与牌面例外请自行处理。</p></section><section class="mk-panel"><h3>虚拟玩家 · ${escape(heroName(p.dummy))}</h3><p>${BASE_COLORS.map(c=>`${COLORS[c][0]} ${p.crystals[c]||0}`).join(' · ')} · 牌库剩 ${pile(s,'dummy')?.cards.length??'—'} 张</p></section>`;
}
function turnTools(s){
  const p=tableState(s);if(!p?.round)return '';
  const off=p.phase!=='player';
  return `<span class="section-eyebrow">TURN TOOLS</span><h2>骑士回合工具</h2><p class="modal-lead">先在桌面选中卡牌，再打开此窗口进行弃牌、治疗、休息或解散。费用、伤势和技能效果请依规则处理。</p><div class="mk-buttons">${button('mk-draw','抽 1 张行动牌','',off||!pile(s,'player')?.cards.length)}${button('mk-wound','手牌加入 1 张创伤','',off||!pile(s,'wound')?.cards.length)}${button('mk-rest','结算休息并结束回合','',off)}${button('mk-discard','弃置选中的行动牌','',off)}${button('mk-wounds-return','归还选中的创伤','',off)}${button('mk-dismiss','解散选中的部队','',off)}${button('mk-skill','翻 1 个虚拟公共技能','',off||!pile(s,'skill-dummy')?.cards.length)}${button('mk-announce','宣布轮末（放弃本回合）','',off||!!p.announcedBy||p.conquestFinal||!!pile(s,'player')?.cards.length)}</div><p class="subtle-note">骑士的技能从右侧技能牌堆取用；从公共区选技能时，依规则同时取得最下方进阶行动。</p>`;
}
function artifactRewards(s){
  const p=tableState(s);if(!p?.round)return '';
  const ready=p.phase==='player'&&!p.artifactPicks&&!!pile(s,'artifact')?.cards.length;
  return `<span class="section-eyebrow">ARTIFACT REWARDS</span><h2>神器奖励</h2><p class="modal-lead">按本回合获得的奖励数量抽取，多翻一张供选择。选中的神器放到行动牌库底。</p><div class="mk-buttons">${[1,2,3].map(n=>button('mk-artifact-offer',`获得 ${n} 张`,String(n),!ready)).join('')}</div>${p.artifactPicks?`<section class="mk-panel"><h3>还能选 ${p.artifactPicks} 张</h3><div class="mk-card-grid">${(pile(s,'artifact-reward')?.cards||[]).map(id=>`<div>${displayCard(s,id)}${button('mk-artifact-take',`选择 ${rowFor(id)?.name}`,id,p.phase!=='player')}</div>`).join('')}</div></section>`:''}`;
}
function toolbar(s){
  const p=tableState(s);
  if(s.mode!=='play'||!p?.round)return `<div class="mk-toolbar">${button('journal','规则与导入')}</div>`;
  const phase={tactics:'请选择战术',player:p.announcedBy==='dummy'||p.conquestFinal?'骑士最后一回合':'骑士行动',dummy:p.announcedBy==='player'?'虚拟最后一回合':'虚拟玩家行动',between:'轮末',finished:p.result==='won'?'征服成功':'未征服两城'}[p.phase];
  const main={tactics:['mk-tactics','选择战术'],player:['mk-end','结束骑士回合'],dummy:['mk-dummy','执行虚拟回合'],between:['mk-round','开始下一轮']}[p.phase];
  return `<div class="mk-toolbar"><div class="mk-status"><strong>第 ${p.round}/6 轮 · ${periodLabel(p)}</strong><span>${phase} · 城市 ${conquered(p)}/2</span>${main?button(...main):''}</div><div class="mk-buttons">${button('mk-explore','探索与城市')}${button('catalog','公开供应')}${button('mk-artifacts','神器')}${button('mk-resources','状态与法力')}${button('mk-turn','回合工具')}${button('journal',hasLocalArt()?'规则':'规则 / 导入')}</div></div>`;
}
const zones=[
  ['骑士','PLAYER',55,45,655,260],['虚拟骑士 · 法力源','DUMMY & SOURCE',725,45,765,260],
  ['公开供应','OFFERS',55,320,655,514],['楔形地图','MAP · 将揭示的图块拖入地图',725,320,765,514],
  ['技能 · 部队 · 敌人','SUPPLY',1505,45,350,789],['打出区','PLAY AREA · 结束骑士回合时收进弃牌堆',...PLAY_BOX]
].map(([label,subtitle,...box])=>({className:'mk-zone',label,subtitle,box}));
const bounds=(x,y,width,height)=>({type:'board',x,y,width,height,rotation:0});
const icon=(kind,o)=>{
  const key=kind.slice(3);
  if(key==='hero-marker'){
    const image=heroFigure(o?.mkHero);
    return image?`<img class="mk-figure" src="${escape(image)}" alt="" draggable="false">`:'<span class="mk-piece" aria-hidden="true">♞</span>';
  }
  if(key==='shield')return '<span class="mk-shield" aria-hidden="true">◆</span>';
  const text=key==='progress'?'轮次':statDefs[key]?.[0]||'';
  return `<span class="mk-token"><small>${text}</small><strong>${Number.isFinite(o?.value)?o.value:'—'}</strong></span>`;
};
function dieImage(o){
  if(o.mkRole!=='mana-die')return;
  const face=MANA_FACES[o.value-1],color=COLORS[face];if(!color)return;
  return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><rect x="3" y="3" width="54" height="54" rx="10" fill="${o.mkUsed?'#626267':color[1]}" stroke="#fbeed5" stroke-width="2"/><path d="M30 9 44 30 30 51 16 30Z" fill="none" stroke="${face==='white'&&!o.mkUsed?'#3d3446':'#fff2db'}" stroke-width="2"/><text x="30" y="37" text-anchor="middle" font-size="19" font-family="sans-serif" fill="${face==='white'&&!o.mkUsed?'#3d3446':'#fff2db'}">${o.mkUsed?'✓':color[0]}</text></svg>`);
}
export const mageKnight={
  id:GAME,title:'魔法骑士',subtitle:'MAGE KNIGHT',tagline:'穿越昼夜，征服两座城。',players:'1 人',duration:'150–240 分钟',
  create:createMageKnightSession,afterOpening:prepareOpening,prepareSession:validateMageKnightState,openingProfiles,openingProfileId:s=>assetId('hero',tableState(s)?.hero||'tovak'),
  openingTitle:'选择本次征服的骑士',openingDescription:'基础版单人征服 · 随机虚拟对手 · 三昼三夜。重新开局可撤销。',
  coverAssetIds:[assetId('hero','tovak')],zones,tableBounds:bounds(955,544,1800,998),
  viewInsets:(r,s)=>({top:s.mode==='play'?(r.width<=900?140:97):25,horizontalPadding:40,verticalPadding:30}),
  focusObjects:(s,key)=>key==='map'?[bounds(1120,587,752,494),...s.objects.filter(o=>['terrain','portal','spawned-enemy'].includes(o.mkRole))]:[],
  toolbar,journal,catalog,act,views:['mk-tactics','mk-explore','mk-resources','mk-turn','mk-artifacts'],
  'mk-tactics':tactics,'mk-explore':exploration,'mk-resources':resources,'mk-turn':turnTools,'mk-artifacts':artifactRewards,
  loadLocalArt:initLocalArt,cardImage,cardText:textFace,
  cardPlacement:terrainPlacement,onDrop(){},snapLabel:'楔形图块吸附',rotationStep:(s,o)=>rowFor(o.assetId)?.mkGroup==='tile'?60:90,
  objectSignature:o=>[o.mkUsed,o.type==='deck'?o.faceUp:undefined],
  dieImage,adjustToken:adjustStat,tokenIcon:icon,
  tokens:[...Object.entries(statDefs).map(([key,[name,color,min]])=>({kind:`mk-${key}`,name,color,value:Math.max(0,min),width:42,height:42})),{kind:'mk-hero-marker',name:'英雄棋子',color:'#366a69',width:50,height:50},{kind:'mk-shield',name:'盾牌标记',color:'#497878',width:36,height:36},{kind:'mk-progress',name:'轮次',color:'#695784',width:48,height:48}],
  rules:{title:'魔法骑士 · 单人征服',credit:'Vlaada Chvátil / WizKids',pdf:ruleURL,steps:guide}
};

