import {applySetup,assetFor,baseObject,captureSetup,createFixedPile,createSession} from '../model.js';
import {oneDeckDungeonAssets} from './one-deck-dungeon-assets.js';
import {bossRevealed,doorRoles,playableDoors,dungeonAction,pile,run} from './one-deck-dungeon-flow.js';
import {dungeonSlots,dungeonBounds,dungeonDicePosition,fitDungeonSlot,dungeonCardDrop,migrateDungeonTable,resourceStack,makeDungeonCover,dungeonLayoutVersion,dungeonReferenceSlot,previousReferenceSlot} from './one-deck-dungeon-table.js';
import {dungeonDicePlacement} from './one-deck-dungeon-challenges.js';
import {addDungeonMarkerSupplies,setDungeonMarkerCount} from './one-deck-dungeon-markers.js';

const id='one-deck-dungeon',title='迷你地下城',subtitle='ONE DECK DUNGEON';
const editions={base:'基础版',forest:'暗影森林',promo:'推广卡'};
const openingDeckNames={base:'基础版牌库',forest:'暗影森林牌库',mixed:'混合牌库'};
const byGroup=group=>oneDeckDungeonAssets.filter(a=>a.group===group);
const heroes=()=>byGroup('hero'),dungeons=()=>byGroup('dungeon');
const known=id=>oneDeckDungeonAssets.find(a=>a.id===id);
const deckEditionFor=dungeon=>dungeon.setId==='promo'?'base':dungeon.setId;
const matchesDeck=(dungeon,deck)=>dungeon?.group==='dungeon'&&(deck==='mixed'||deckEditionFor(dungeon)===deck);
const defaults={dungeon:'odd-base-dungeon-dragons-cave',hero:'odd-base-hero-warrior',deck:'matching'};
const meta={players:'1 人',duration:'30–45 分钟',description:'推开未知的门，用骰子战胜怪物与陷阱。把遭遇变成战利品，深入三层并挑战首领。',rules:'单人冒险，支持基础版、《暗影森林》和混合牌库。拖动回合参考牌露出楼层，拖动原版标记记录状态。右键牌堆可辅助处理回合、房门和回收。'};
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function options(raw={}){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('开局配置无效。');
  const choice={dungeon:raw.dungeon??defaults.dungeon,hero:raw.hero??defaults.hero,deck:raw.deck??defaults.deck};
  if(choice.deck!=='matching'&&choice.deck!=='mixed')throw new Error('请选择有效的遭遇牌库。');
  if(known(choice.dungeon)?.group!=='dungeon'||known(choice.hero)?.group!=='hero')throw new Error('请选择有效的地城与英雄。');
  return choice;
}

function fittedPile(role,name,a,{cards=[],faceUp=true,maxCards=500,order='fixed',...extra}={}){
  const o={...createFixedPile(),oddRole:role,name,cards,faceUp,maxCards,
    setupFace:'fixed',setupOrder:order,setupKey:`odd-${role}`,...extra};
  return fitDungeonSlot(o,dungeonSlots[role],a);
}
function displayPile(role,name,a,faceUp=true){
  return fittedPile(role,name,a,{cards:[a.id],faceUp,maxCards:1});
}
const dieFaces=[1,2,3,4,5,6];
const diceRows=[
  {id:'strength',name:'力量骰',color:'lemon',fill:'#ffce57',ink:'#2f210d',count:8},
  {id:'agility',name:'敏捷骰',color:'orange',fill:'#f48ebf',ink:'#391a2e',count:8},
  {id:'magic',name:'魔法骰',color:'ivory',fill:'#72b9f1',ink:'#101e3c',count:8},
  {id:'heroic',name:'英勇骰',color:'ivory',fill:'#30333d',ink:'#faf2db',count:6}
];
const dice=diceRows.map(({id,name,color})=>({id:`odd-${id}`,name,color,faces:dieFaces}));
const dots={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const images=new Map(diceRows.map(d=>[d.name,dieFaces.map(v=>{
  const points=dots[v].map(p=>`<circle cx="${12+(p%3)*12}" cy="${12+Math.floor(p/3)*12}" r="3.4" fill="${d.ink}"/>`).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="1" y="1" width="46" height="46" rx="8" fill="${d.fill}" stroke="${d.ink}" stroke-opacity=".3" stroke-width="2"/>${points}</svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
})]));
const dieImage=o=>Number.isInteger(o.value)&&o.faces?.length===6&&dieFaces.every((v,i)=>v===o.faces[i])?images.get(o.name)?.[o.value-1]:undefined;

export function createOneDeckDungeonSession(random=Math.random,raw={}){
  const choice=options(raw),dungeon=known(choice.dungeon),hero=known(choice.hero),mixed=choice.deck==='mixed';
  const deckEdition=deckEditionFor(dungeon);
  const forest=mixed||deckEdition==='forest';
  const s={...createSession(title),gameId:id,mode:'play',meta:{...meta},oddOptions:choice,assets:structuredClone(oneDeckDungeonAssets)};
  const encounters=byGroup('encounter').filter(a=>mixed?a.mixed:a.setId===deckEdition).map(a=>a.id);
  const encounter=(role,name,config)=>fittedPile(role,name,known(encounters[0]),config);
  const map={...displayPile('dungeon',dungeon.name,known(`${dungeon.id}-table`)),oddDungeon:dungeon.id,oddLayout:dungeonLayoutVersion,
    oddRun:{phase:'between',doorLimit:dungeon.id.includes('minotaur')?3:4}};
  s.settings.snap=false;s.settings.scatter=0;
  s.objects.push(
    encounter('draw','遭遇牌库',{cards:encounters,faceUp:false,order:'shuffle'}),
    encounter('discard','弃牌'),
    ...doorRoles.map((role,i)=>encounter(role,`门 ${i+1}`,{maxCards:1})),
    encounter('active','当前遭遇',{maxCards:1}),
    map,makeDungeonCover(s,map,!forest),
    displayPile('stairs','楼梯',known('odd-stairs')),
    displayPile('hero-1',hero.name,hero),
    fittedPile('level','当前等级',known('odd-level-1'),{cards:[4,3,2,1].map(n=>`odd-level-${n}`),maxCards:4}),
    encounter('item-1','物品'),encounter('skill-1','技能'),encounter('xp','经验'),encounter('potion-loot','药剂'),
    fittedPile('old-level','旧等级',known('odd-level-1')),
    encounter('spent-xp','已用经验')
  );
  addDungeonMarkerSupplies(s,forest);
  setDungeonMarkerCount(s,'potion',1);
  const basicPotions=byGroup('basic-potion').filter(a=>mixed||!a.id.endsWith('-antidote'));
  if(forest&&basicPotions.length)s.objects.push(fittedPile('potion-start','初始药剂',basicPotions[0],{maxCards:1}));
  const extras=byGroup('basic-skill').map(a=>a.id);
  if(extras.length)s.objects.push(fittedPile('basic-skill','备用技能',known(extras[0]),{cards:extras}));
  if(forest&&basicPotions.length)s.objects.push(fittedPile('basic-potion','备用药剂',basicPotions[0],{cards:basicPotions.map(a=>a.id)}));
  const campaign=known('odd-campaign');
  if(campaign)s.objects.push(displayPile('campaign','战役表',campaign,!forest));
  diceRows.forEach((d,row)=>{
    for(let i=0;i<d.count;i++){
      const {x,y}=dungeonDicePosition(i,row);
      s.objects.push({...baseObject('die',x,y,35),name:d.name,color:d.color,faces:[...dieFaces],value:1,width:34,height:34,setupFace:'fixed'});
    }
  });
  s.initialSetup=captureSetup(s,{name:`${dungeon.name} · ${hero.name}`});
  return applySetup(s,s.initialSetup,random);
}

const stock=s=>s.mode==='play'&&!s.setup&&!s.setupProfiles;
const openingSteps=['遭遇牌库','地城','英雄'];
const pick=(choices,random)=>choices[Math.floor(random()*choices.length)];
function openingCard(name,note,images,attrs){
  const art=images.length
    ?`<span class="odd-opening-art">${images.map(src=>`<img src="${e(src)}" alt="" draggable="false">`).join('')}</span>`
    :'<span class="odd-opening-art odd-opening-art--random" aria-hidden="true">?</span>';
  return `<button class="odd-opening-card" ${attrs}>
    ${art}
    <strong>${e(name)}</strong><small>${e(note)}</small>
  </button>`;
}
const randomCard=(name,note,attrs)=>openingCard(name,note,[],attrs);

function openingFormHTML(_s,step='',random=Math.random){
  const [deckStep,dungeonStep]=step.split(':');
  const deck=deckStep==='random'?pick(Object.keys(openingDeckNames),random):deckStep;
  const hasDeck=Object.hasOwn(openingDeckNames,deck);
  const eligible=dungeons().filter(a=>matchesDeck(a,deck));
  const dungeon=dungeonStep==='random'&&eligible.length?pick(eligible,random):eligible.find(a=>a.id===dungeonStep);
  const prefix=hasDeck?[deck]:[],selected=hasDeck?[openingDeckNames[deck]]:[];
  if(dungeon){
    prefix.push(dungeon.id);
    selected.push(dungeon.name);
  }
  const index=selected.length;
  const stepButton=path=>`type="button" data-opening-step="${e(path.join(':'))}"`;
  const advance=value=>stepButton([...prefix,value]);
  const cardChoice=a=>openingCard(a.name,editions[a.setId],[a.front],advance(a.id));
  const submitHero=value=>`type="submit" name="hero" value="${e(value)}"`;
  const grid=(layout,cards)=>`<div class="odd-opening-grid odd-opening-grid--${layout}">${cards.join('')}</div>`;
  const progress=openingSteps.map((label,i)=>{
    if(i<index)return `<li><button ${stepButton(prefix.slice(0,i))} aria-label="重选${label}：${e(selected[i])}"><small>${label}</small><strong>${e(selected[i])}</strong></button></li>`;
    return `<li${i===index?' aria-current="step"':''}><span>${label}</span></li>`;
  }).join('');
  const page=(heading,note,content)=>`<span class="section-eyebrow">${title} · 单人</span>
    <nav class="odd-opening-steps" aria-label="开局步骤"><ol>${progress}</ol></nav>
    <h2 class="odd-opening-title" tabindex="-1">${heading}</h2>
    <p class="modal-lead odd-opening-lead">${note}</p>${content}`;

  if(index===0){
    const cover=setId=>byGroup('encounter').find(a=>a.setId===setId&&a.mixed).front;
    return page('选择遭遇牌库','三种牌库都包含 44 张牌。',grid('decks',[
      ...['base','forest'].map(setId=>openingCard(openingDeckNames[setId],'完整 44 张',[cover(setId)],advance(setId))),
      openingCard(openingDeckNames.mixed,'基础版 22 张 + 暗影森林 22 张',[cover('base'),cover('forest')],advance('mixed')),
      randomCard('随机牌库','从三种牌库中抽选',advance('random'))
    ]));
  }
  if(index===1)return page('选择地城',deck==='mixed'?'混合牌库可搭配任一地城。':'这里列出与所选牌库搭配的地城。',grid('dungeons',[
    ...eligible.map(cardChoice),randomCard('随机地城','从当前地城中抽选',advance('random'))
  ]));
  const cards=heroes().map(a=>openingCard(a.name,editions[a.setId],[a.front],submitHero(a.id)));
  cards.push(randomCard('随机英雄','从所有英雄中抽选',submitHero('random')));
  const fields=['deck','dungeon'].map((name,i)=>`<input type="hidden" name="${name}" value="${e(prefix[i])}">`).join('');
  return page('选择英雄','选定英雄后开始单人探险。',`<form data-configure-opening>${fields}${grid('heroes',cards)}</form>`);
}
function configureOpening(s,form,random=Math.random){
  const dungeon=form.get('dungeon'),hero=form.get('hero'),deck=form.get('deck');
  const singleEdition=deck==='base'||deck==='forest';
  if(singleEdition&&!matchesDeck(known(dungeon),deck))throw new Error('请选择与遭遇牌库搭配的地城。');
  const chosen=options({dungeon,hero:hero==='random'?pick(heroes(),random).id:hero,deck:singleEdition?'matching':deck});
  const {initialSetup}=createOneDeckDungeonSession(()=>.5,chosen);
  // Keep the current project ID, user settings, imported materials and history.
  const present=new Set(s.assets.map(a=>a.id));
  return {...s,initialSetup,oddOptions:chosen,assets:[...s.assets,...structuredClone(oneDeckDungeonAssets.filter(a=>!present.has(a.id)))]};
}

const button=(action,label,value='')=>`<button type="button" data-game-action="odd-${action}" data-game-value="${e(value)}">${e(label)}</button>`;
const deckAction=(action,label,value='')=>({action:`odd-${action}`,label,value});
function deckActions(s,deck){
  const state=run(s);
  if(!state)return [];
  const role=deck.oddRole,finished=['won','lost'].includes(state.phase);
  if(role==='dungeon'){
    const actions=[{action:'journal',label:'规则手册'}];
    if(!finished&&bossRevealed(s))actions.push(deckAction('result-confirm','记录胜利','won'));
    if(!finished)actions.push(deckAction('result-confirm','记录失败','lost'));
    return actions;
  }
  if(finished||bossRevealed(s))return [];
  const doors=playableDoors(state).map(role=>pile(s,role)),hasDoors=doors.some(p=>p?.cards.length);
  if(role==='draw'){
    const actions=[];
    if(state.phase==='between'&&(deck.cards.length||hasDoors))actions.push(deckAction('start','开始回合 · 2 时间'));
    if(state.phase==='choose'&&deck.cards.length&&doors.some(p=>p&&!p.cards.length))actions.push(deckAction('explore','探索 · 补齐房门'));
    if(['between','choose','encounter'].includes(state.phase))actions.push(deckAction('time-entry','额外时间'));
    if(!deck.cards.length&&(state.phase==='between'||state.phase==='choose'&&(state.immediateDescent||!hasDoors)))actions.push(deckAction('recycle','洗回遭遇牌'));
    return actions;
  }
  if(role===state.openDoor&&state.phase==='revealed')return [deckAction('face','应战'),deckAction('flee','逃离')];
  if(doors.includes(deck)&&deck.cards.length&&state.phase==='choose')return [deckAction('enter','进入房门',role.slice(-1))];
  if(role==='active'&&deck.cards.length&&state.phase==='encounter')return [deckAction('loot-choice','收纳战利品')];
  if(role==='level'&&deck.cards.length>1&&state.phase==='between'&&state.canLevel)return [deckAction('level-confirm','升级')];
  return [];
}
function dialog(s,action,value){
  if(action==='odd-time-entry')return '<span class="section-eyebrow">SPEND TIME</span><h2>额外花费时间</h2><p class="modal-lead">按牌面先算出应花费的时间，可用于地城效果、技能或遭遇后果。不包含「开始回合」已经支付的 2 点。</p><form data-game-submit="odd-time"><label class="create-project-label">时间 <input type="number" name="value" min="1" max="30" step="1" value="1" required></label><button class="primary-button">确认花费</button></form>';
  if(action==='odd-loot-choice'){
    const loot=[['item-1','叠为物品'],['skill-1','叠为技能'],['xp','叠为经验'],['potion-loot','鉴定新药剂']];
    return `<span class="section-eyebrow">CLAIM LOOT</span><h2>这张遭遇牌要作何用途？</h2><p class="modal-lead">先结算伤害与时间，再按牌面选择一项。请自行核对物品 / 技能容量、陷阱限制与同名技能或药剂限制。</p><div class="odd-dialog-actions">${loot.map(([id,label])=>button('loot',label,id)).join('')}</div>`;
  }
  if(action==='odd-level-confirm')return `<h2>按等级牌确认升级</h2><p class="modal-lead">先把支付的整张经验牌拖入「已用经验」；溢出不找零。确认后移开当前等级牌，并补充 1 瓶共享药剂。</p><div class="odd-dialog-actions">${button('level','确认升级')}</div>`;
  if(action==='odd-result-confirm'&&['won','lost'].includes(value))return `<h2>${value==='won'?'记为胜利？':'记为失败？'}</h2><p class="modal-lead">胜负由你按牌面判定。若误操作，可以撤销。</p><div class="odd-dialog-actions">${button('result','确认',value)}</div>`;
}
function act(s,action,value,selected){
  const result=dungeonAction(s,action,value,selected);
  return ['odd-loot','odd-level','odd-result'].includes(action)?{message:result,closeDialog:true}:result;
}

const rules=[
  ['开局','依次选择遭遇牌库、地城和英雄，每一步都可以随机抽选。起始等级为 1，持有 1 瓶药剂。从楼梯旁取回合参考牌，拖到地城牌下半部，盖住第二、三层。森林或混编时，从备用药剂选一张放到初始药剂位。地城开场效果按牌面结算。'],
  ['时间与房门','每回合开始花费 2 时间，再探索补足门位，或进入一扇门。揭开新门后可逃离并保留开门状态；再次进入已开启的门不能逃离。不能在牌库无牌或门位已满时探索。'],
  ['遭遇','查看当前及之前所有楼层的挑战框。怪物战通常投掷三个属性；陷阱先选一种破解方式、支付其时间、再投指定属性。把骰子拖近挑战框时会预览落点，松手即可对齐。按住 Alt 可临时跳过挑战框吸附。护甲框、技能和剩余伤害 / 时间按牌面结算。'],
  ['战利品','把当前遭遇拖到英雄左侧叠为物品、下方叠为技能，或拖到等级牌右侧叠为经验、下方叠为药剂。也可以用「收纳战利品」。按等级牌核对容量；支付的经验移至已用经验，再确认晋级。已获得或已支付的牌不参与重洗。'],
  ['楼梯与首领','牌库用尽后，按规则移开回合参考牌，露出下一层的挑战框。可右键遭遇牌库洗回弃牌与门牌。第三层结束后，移开参考牌，选中地城牌按 F 翻至首领面。首领战需要花费的时间按规则放逐骰子。'],
  ['暗影森林与混合牌库','队伍有中毒时，探索后和每轮首领战开始时掷 1 骰，加上开门上的叶子数。若大于全队中毒，普通森林移去 1 毒、混编不移除；否则移去 1 毒并令同一英雄受 2 伤。混合牌库仅纳入各盒带混编图标的 22 张遭遇牌。战役和骰子的放逐 / 储存由玩家记录。'],
  ['工坊操作','拖动原版伤害、药剂和中毒标记来记录状态。右键相关牌堆打开辅助操作，Shift 多选，Shift+D 投骰，F 翻面。牌堆操作和手动摆放都可撤销或重做。']
];
const journal=()=>`<span class="section-eyebrow">${subtitle} · CHRIS CIESLIK</span><h2>${title} · 规则手册</h2><p class="modal-lead">本桌面提供部分流程辅助，不自动裁判挑战、战利品限制或胜负。</p><ol class="rule-steps">${rules.map(([name,text])=>`<li><strong>${e(name)}</strong><p>${e(text)}</p></li>`).join('')}</ol><div class="odd-dialog-actions"><a href="https://asmadigames.com/rules/ODDRules_v15_proof.pdf" target="_blank" rel="noopener noreferrer">基础版 v1.5 规则 ↗</a><a href="https://www.onedeckdungeon.com/faq.php" target="_blank" rel="noopener noreferrer">发行方 FAQ ↗</a><a href="https://www.rulespal.com/one-deck-dungeon-forest-of-shadows/rulebook" target="_blank" rel="noopener noreferrer">暗影森林规则（英文）↗</a></div>`;
const zone=(label,subtitle,box)=>({className:'odd-zone',label,subtitle,box});
const commonZones=[
  zone('骰池','Shift+D 投掷',[26,53,191,369]),
  zone('标记','',[26,432,188,120]),
  zone('备用组件','',[26,561,228,331])
];
const withReferenceSlot=({x,y,width,height})=>[...commonZones,
  zone('牌库与弃牌','右键牌堆查看操作',[1174,56,306,210]),
  {...zone('回合参考','',[x-width/2,y-height/2,width,height]),className:'odd-zone odd-reference-slot'}
];
const zones=withReferenceSlot(dungeonReferenceSlot),previousZones=withReferenceSlot(previousReferenceSlot);
const legacyZones=[...commonZones,
  zone('','',[310,89,855,185]),
  zone('地城与回合参考','拖动参考牌露出楼层',[220,268,273,611]),
  zone('牌库与弃牌','右键牌堆查看操作',[1265,56,215,361])
];
function prepareDungeon(s){
  s.oddOptions=options(s.oddOptions);
  const stock=!s.setup&&!s.setupProfiles;
  if(Array.isArray(s.assets)){
    const present=new Set(s.assets.map(a=>a.id));
    s.assets.push(...structuredClone(oneDeckDungeonAssets.filter(a=>!present.has(a.id)&&['dungeon-table','dungeon-marker'].includes(a.group))));
  }
  if(Array.isArray(s.objects))s.objects=migrateDungeonTable(s,s.objects,diceRows,{reposition:stock});
  if(Array.isArray(s.initialSetup?.objects))s.initialSetup.objects=migrateDungeonTable(s,s.initialSetup.objects,diceRows,{opening:true});
  for(const setup of [s.setup,...(Array.isArray(s.setupProfiles)?s.setupProfiles.map(p=>p.setup):[])]){
    if(Array.isArray(setup?.objects))setup.objects=migrateDungeonTable(s,setup.objects,diceRows,{reposition:false});
  }
  if(stock&&s.meta)Object.assign(s.meta,{players:meta.players,rules:meta.rules});
}

export const oneDeckDungeon={id,title,subtitle,players:meta.players,duration:meta.duration,create:createOneDeckDungeonSession,
  coverAssetIds:[defaults.hero,defaults.dungeon,'odd-forest-hero-hunter'],
  hasOpeningChoice:stock,openingFormHTML,configureOpening,prepareSession:prepareDungeon,
  tableLayout:s=>{
    const layout=pile(s,'dungeon')?.oddLayout;
    return {tableBounds:dungeonBounds,zones:layout===dungeonLayoutVersion?zones:layout===3?previousZones:layout===2?legacyZones:[]};
  },
  viewInsets:(viewport,s)=>s.mode==='play'?{top:viewport.width<=760?58:48,horizontalPadding:24,verticalPadding:30}:null,
  dice,dieImage,deckActions,deckSpread:resourceStack,cardDropIntent:dungeonCardDrop,dicePlacement:dungeonDicePlacement,
  dialog,act,journal
};
