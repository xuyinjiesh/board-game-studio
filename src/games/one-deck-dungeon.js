import {applySetup,assetFor,baseObject,captureSetup,createFixedPile,createSession} from '../model.js';
import {oneDeckDungeonAssets} from './one-deck-dungeon-assets.js';
import {adjustDungeonMarker,doorRoles,playableDoors,dungeonAction,marker,pile,run} from './one-deck-dungeon-flow.js';

const id='one-deck-dungeon',title='迷你地下城',subtitle='ONE DECK DUNGEON';
const editions={base:'基础版',forest:'暗影森林'};
const byGroup=group=>oneDeckDungeonAssets.filter(a=>a.group===group);
const heroes=()=>byGroup('hero'),dungeons=()=>byGroup('dungeon');
const known=id=>oneDeckDungeonAssets.find(a=>a.id===id);
const defaults={dungeon:'odd-base-dungeon-dragons-cave',hero:'odd-base-hero-warrior',partner:'',deck:'matching'};
const meta={players:'1–2 人',duration:'30–45 分钟',description:'推开未知的门，用骰子战胜怪物与陷阱。把遭遇变成战利品，深入三层并挑战首领。',rules:'基础版与《暗影森林》，支持单人或同桌双人合作。自动处理回合时间、门位、楼梯与换层；骰池、挑战框、后果、经验、能力和首领战按牌面手动结算。'};
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function options(raw={}){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('开局配置无效。');
  const choice={dungeon:raw.dungeon??defaults.dungeon,hero:raw.hero??defaults.hero,partner:raw.partner??'',deck:raw.deck??defaults.deck};
  if(!['matching','mixed'].includes(choice.deck))throw new Error('请选择有效的遭遇牌库。');
  const hero=known(choice.hero),dungeon=known(choice.dungeon),partner=known(choice.partner);
  if(dungeon?.group!=='dungeon'||hero?.group!=='hero'||typeof choice.partner!=='string'||choice.partner&&(partner?.group!=='hero'||!hero.back||!partner.back||hero.id===partner.id))throw new Error('请选择有效的地城与英雄；双人英雄不能重复，且须有双人牌面。');
  return choice;
}

function newPile(role,name,x,y,w,h,{cards=[],faceUp=true,maxCards=500,order='fixed',...extra}={}){
  return {...createFixedPile(x,y),oddRole:role,name,width:w,height:h,cards,faceUp,maxCards,
    setupFace:'fixed',setupOrder:order,setupKey:`odd-${role}`,z:4,...extra};
}
function fittedPile(role,name,a,x,y,w,h,config){
  const scale=Math.min(w/a.width,h/a.height);
  return newPile(role,name,x,y,Math.round(a.width*scale),Math.round(a.height*scale),config);
}
function displayPile(role,name,a,x,y,w,h,faceUp=true){
  return fittedPile(role,name,a,x,y,w,h,{cards:[a.id],faceUp,maxCards:1});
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

const counters={floor:['当前楼层','#82693c'],stairs:['楼梯时间标记','#94526a'],pending:['待分配楼梯伤害','#ae564d'],potion:['共享药剂','#667686'],boss:['首领累计伤害','#893e3c'],
  'wounds-1':['英雄 1 累计伤害','#a84755'],'wounds-2':['英雄 2 累计伤害','#a84755'],
  'poison-1':['英雄 1 中毒标记','#54764a'],'poison-2':['英雄 2 中毒标记','#54764a']};
const makeMarker=(key,x,y,value=0)=>{const [name,color]=counters[key];return {...baseObject('token',x,y,30),kind:`odd-${key}`,name,color,value,width:40,height:40,setupFace:'fixed'};};

export function createOneDeckDungeonSession(random=Math.random,raw={}){
  const choice=options(raw),dungeon=known(choice.dungeon),dual=!!choice.partner,mixed=choice.deck==='mixed';
  const deckEdition=dungeon.setId==='promo'?'base':dungeon.setId;
  const forest=mixed||deckEdition==='forest';
  const s={...createSession(title),gameId:id,mode:'play',meta:{...meta},oddOptions:choice,assets:structuredClone(oneDeckDungeonAssets)};
  const encounters=byGroup('encounter').filter(a=>mixed?a.mixed:a.setId===deckEdition).map(a=>a.id);
  const encounter=(role,name,x,y,w,h,config)=>fittedPile(role,name,known(encounters[0]),x,y,w,h,config);
  s.settings.theme='night';s.settings.snap=false;s.settings.scatter=0;
  s.objects.push(
    encounter('draw','遭遇牌库',136,186,120,160,{cards:encounters,faceUp:false,order:'shuffle'}),
    encounter('discard','弃牌',274,186,120,160),
    ...doorRoles.map((role,i)=>encounter(role,`门 ${i+1}`,410+i*143,186,120,160,{maxCards:1})),
    encounter('active','当前遭遇 · 摆放骰子',643,558,445,360,{maxCards:1}),
    {...displayPile('dungeon',dungeon.name,dungeon,1105,432,343,637),oddDungeon:dungeon.id},
    displayPile('stairs','楼梯',known('odd-stairs'),137,465,120,175),
    displayPile('reference','回合参考',known('odd-reference'),277,465,120,175,!forest),
    fittedPile('level','当前等级 · 顶牌',known('odd-level-1'),137,689,120,170,{cards:[4,3,2,1].map(n=>`odd-level-${n}`),faceUp:!dual,maxCards:4}),
    encounter('xp','队伍经验',277,689,120,160),
    fittedPile('old-level','已离开等级',known('odd-level-1'),137,940,120,170),
    encounter('spent-xp','已用经验 · 不洗回',277,940,120,160),
    encounter('potion-loot','已鉴定药剂',1416,593,155,120),
  );
  const basicPotions=byGroup('basic-potion').filter(a=>mixed||!a.id.endsWith('-antidote'));
  if(forest&&basicPotions.length)s.objects.push(fittedPile('potion-start','选 1 张初始药剂',basicPotions[0],1601,593,155,120,{maxCards:1}));
  const heroesIn=[choice.hero,choice.partner].filter(Boolean);
  for(const [i,key] of heroesIn.entries()){
    const x=i?1080:565,seat=i+1,hero=known(key);
    s.objects.push(displayPile(`hero-${seat}`,`英雄 ${seat} · ${hero.name}`,hero,x,946,264,185,!dual),
      encounter(`item-${seat}`,`物品 · 英雄 ${seat}`,x+157,946,112,152),
      encounter(`skill-${seat}`,`技能 · 英雄 ${seat}`,x+280,946,112,152),
      makeMarker(`wounds-${seat}`,x-139,872));
    if(forest)s.objects.push(makeMarker(`poison-${seat}`,x-139,931));
  }
  const floor=makeMarker('floor',954,112,1);
  floor.oddRun={phase:'between',doorLimit:dungeon.id.includes('minotaur')?3:4};
  s.objects.push(floor,makeMarker('potion',1491,456,1),makeMarker('stairs',105,574),makeMarker('boss',1246,111));
  if(dual)s.objects.push(makeMarker('pending',171,574));
  const extras=byGroup('basic-skill').map(a=>a.id);
  if(extras.length)s.objects.push(fittedPile('basic-skill','备用 · 基础技能',known(extras[0]),1510,947,108,100,{cards:extras}));
  if(forest&&basicPotions.length)s.objects.push(fittedPile('basic-potion','备用 · 基础药剂',basicPotions[0],1635,947,108,100,{cards:basicPotions.map(a=>a.id)}));
  const campaign=known('odd-campaign');
  if(campaign)s.objects.push(displayPile('campaign','战役表 · 手动记录',campaign,1635,1016,108,82,!forest));
  diceRows.forEach((d,row)=>{
    for(let i=0;i<d.count;i++)s.objects.push({...baseObject('die',1365+i*43,154+row*68,35),name:d.name,color:d.color,faces:[...dieFaces],value:1,width:36,height:36,setupFace:'fixed'});
  });
  s.initialSetup=captureSetup(s,{name:`${dungeon.name} · ${heroesIn.map(key=>known(key).name).join(' / ')}`});
  return applySetup(s,s.initialSetup,random);
}

const stock=s=>s.mode==='play'&&!s.setup&&!s.setupProfiles;
function openingFormHTML(s){
  const current=options(s.oddOptions);
  const option=(value,label,selected)=>`<option value="${e(value)}"${value===selected?' selected':''}>${e(label)}</option>`;
  const grouped=(cards,selected)=>Object.entries({...editions,promo:'推广卡'}).map(([edition,label])=>{
    const choices=cards.filter(a=>a.setId===edition);
    return choices.length?`<optgroup label="${label}">${choices.map(a=>option(a.id,a.name,selected)).join('')}</optgroup>`:'';
  }).join('');
  return `<span class="section-eyebrow">${subtitle} · 1–2 人</span><h2>选择这次的地城</h2><p class="modal-lead">选一处地城与英雄。第二位英雄留空即为单人；双人合作在同一张桌面上游玩，自动切换双人牌面。</p><form data-configure-opening class="odd-opening"><div><label>地城 / 首领<select name="dungeon">${grouped(dungeons(),current.dungeon)}</select></label><label>遭遇牌库<select name="deck">${option('matching','按地城使用对应牌库',current.deck)}${option('mixed','混合牌库 · 基础 22 ＋ 森林 22',current.deck)}</select></label><label>英雄 1<select name="hero">${grouped(heroes(),current.hero)}</select></label><label>英雄 2<select name="partner">${option('','不加入 · 单人',current.partner)}${grouped(heroes().filter(a=>a.back),current.partner)}</select></label></div><p class="subtle-note">对应牌库与混合牌库均为 44 张。难度调整、战役技能与地城的开场效果请按规则手动结算。</p><button type="submit" class="primary-button">开始探险 ↗</button></form>`;
}
function configureOpening(s,form){
  const chosen=options({dungeon:form.get('dungeon'),hero:form.get('hero'),partner:form.get('partner'),deck:form.get('deck')});
  const {initialSetup}=createOneDeckDungeonSession(()=>.5,chosen);
  // Keep the current project ID, user settings, imported materials and history.
  const present=new Set(s.assets.map(a=>a.id));
  return {...s,initialSetup,oddOptions:chosen,assets:[...s.assets,...structuredClone(oneDeckDungeonAssets.filter(a=>!present.has(a.id)))]};
}

const button=(action,label,value='')=>`<button type="button" data-game-action="odd-${action}" data-game-value="${e(value)}">${e(label)}</button>`;
const bookButton='<button type="button" data-game-action="journal">规则手册</button>';
const counterButton='<button type="button" data-game-action="counters">调整数值</button>';
function toolbar(s){
  const state=run(s),dungeon=pile(s,'dungeon'),map=assetFor(s,dungeon?.oddDungeon||dungeon?.cards[0]);
  if(!state||s.mode!=='play')return `<div class="odd-toolbar">${bookButton}</div>`;
  const source=pile(s,'draw'),current=pile(s,'active'),floor=marker(s,'floor')?.value,dual=!!pile(s,'hero-2');
  const doors=playableDoors(state).map(role=>pile(s,role)),hasDoors=doors.some(p=>p?.cards.length);
  const pending=marker(s,'pending')?.value||0,stairs=pending?` · 楼梯待分配 ${pending}`:!source?.cards.length&&floor<4?' · 楼梯已揭露':'';
  const phases={between:'回合结束 / 待开始',choose:'选择探索或进门',revealed:'门已揭露',encounter:'结算遭遇',boss:'首领战',won:'冒险成功',lost:'冒险结束'};
  const rows=[];
  if(pending&&!['lost','won'].includes(state.phase))rows.push(button('assign','楼梯伤害 → 英雄 1','1'),button('assign','楼梯伤害 → 英雄 2','2'));
  else if(state.phase==='between'){
    if(source?.cards.length||hasDoors)rows.push(button('start','开始回合 · 花费 2 时间'));
    if(!source?.cards.length)rows.push(button('descend',floor===3?'翻面 · 挑战首领':'下至下一层'));
    if(state.canLevel&&pile(s,'level')?.cards.length>1)rows.push(button('level-confirm','确认升级'));
  }else if(state.phase==='choose'){
    if(source?.cards.length&&doors.some(p=>p&&!p.cards.length))rows.push(button('explore','探索 · 补齐关门'));
    doors.forEach((p,i)=>{if(p?.cards.length)rows.push(button('enter',`进入门 ${i+1}`,i+1));});
    if(!source?.cards.length&&(state.immediateDescent||!hasDoors))rows.push(button('descend',floor===3?'翻面 · 挑战首领':'下至下一层'));
  }else if(state.phase==='revealed')rows.push(button('face','应战'),button('flee','逃离 · 保留开门'));
  else if(state.phase==='encounter'&&current?.cards.length)rows.push(button('loot-choice','完成遭遇 · 领取战利品'));
  else if(state.phase==='boss')rows.push(button('result-confirm','记录胜利','won'));
  if(['between','choose','encounter'].includes(state.phase)&&!pending)rows.push(button('time-entry','额外花费时间'));
  if(!['won','lost'].includes(state.phase))rows.push(button('result-confirm','记录失败','lost'));
  const wounds=marker(s,'wounds-1')?.value??'—',poison=marker(s,'poison-1'),boss=marker(s,'boss')?.value??'—';
  const hp=(i)=>`${i===1?wounds:marker(s,'wounds-2')?.value??'—'} 伤${poison?` / ${marker(s,`poison-${i}`)?.value??'—'} 毒`:''}`;
  const level=assetFor(s,pile(s,'level')?.cards.at(-1))?.number;
  return `<div class="odd-toolbar"><div class="odd-toolbar-main"><strong>${e(map?.name||title)} · ${floor===4?'首领':`第 ${e(floor)} 层`}</strong><span>${e(phases[state.phase]||'')} · ${floor===4?`首领累计 ${e(boss)} 伤`:`余 ${e(source?.cards.length??'—')} 张${stairs}`}${level?` · 等级 ${e(level)}`:''}</span>${bookButton}</div><div class="odd-toolbar-actions">${rows.join('')}</div><div class="odd-toolbar-vitals">英雄 ${dual?`1：${e(hp(1))}　英雄 2：${e(hp(2))}`:e(hp(1))}　·　共享药剂 ${e(marker(s,'potion')?.value??'—')}${!['won','lost'].includes(state.phase)?counterButton:''}</div></div>`;
}
function dialog(s,action,value){
  if(action==='odd-time-entry')return '<span class="section-eyebrow">SPEND TIME</span><h2>额外花费时间</h2><p class="modal-lead">按牌面先算出应花费的时间，可用于地城效果、技能或遭遇后果。不包含「开始回合」已经支付的 2 点。</p><form data-game-submit="odd-time"><label class="create-project-label">时间 <input type="number" name="value" min="1" max="30" step="1" value="1" required></label><button class="primary-button">确认花费</button></form>';
  if(action==='odd-loot-choice'){
    const loot=[['item-1','物品 · 英雄 1'],['skill-1','技能 · 英雄 1'],...(pile(s,'hero-2')?[['item-2','物品 · 英雄 2'],['skill-2','技能 · 英雄 2']]:[]),['xp','队伍经验'],['potion-loot','鉴定新药剂']];
    return `<span class="section-eyebrow">CLAIM LOOT</span><h2>这张遭遇牌要作何用途？</h2><p class="modal-lead">先结算伤害与时间，再按牌面选择一项。请自行核对物品 / 技能容量、陷阱限制与同名技能或药剂限制。</p><div class="odd-dialog-actions">${loot.map(([id,label])=>button('loot',label,id)).join('')}</div>`;
  }
  if(action==='odd-level-confirm')return `<h2>按等级牌确认升级</h2><p class="modal-lead">先把支付的整张经验牌拖入「已用经验」；溢出不找零。确认后移开当前等级牌，并补充 1 瓶共享药剂。</p><div class="odd-dialog-actions">${button('level','确认升级')}</div>`;
  if(action==='odd-result-confirm'&&['won','lost'].includes(value))return `<h2>${value==='won'?'记为胜利？':'记为失败？'}</h2><p class="modal-lead">胜负由你按牌面判定。若误操作，可以撤销。</p><div class="odd-dialog-actions">${button('result','确认',value)}</div>`;
}
function counterDialog(s){
  const keys=['wounds-1','wounds-2','poison-1','poison-2','potion',...(run(s)?.phase==='boss'?['boss']:[])];
  return `<h2>调整数值</h2><p class="modal-lead">伤害、中毒与药剂效果按牌面结算。每次点击只改 1 点，可撤销。</p><div class="odd-counters">${keys.map(key=>{
    const o=marker(s,key);if(!o)return '';
    const name=counters[key][0],step=(delta,label)=>`<button type="button" data-game-action="odd-adjust" data-game-value="${key}:${delta}" aria-label="${label}${name}"${o.locked||delta<0&&o.value<=0||delta>0&&o.value>=(key==='potion'?6:99)?' disabled':''}>${delta<0?'−':'＋'}</button>`;
    return `<div><span>${name}</span>${step(-1,'减少')}<strong>${e(o.value)}</strong>${step(1,'增加')}</div>`;
  }).join('')}</div>`;
}
function act(s,action,value,selected){
  const result=dungeonAction(s,action,value,selected);
  return ['odd-loot','odd-level','odd-result'].includes(action)?{message:result,closeDialog:true}:result;
}

const rules=[
  ['开局','选择地城、英雄与牌库。双人模式各自保管骰池、物品和伤害。队伍起始等级 1、持有 1 瓶药剂；森林或混编时，从备用基础药剂选一张放到初始药剂位。地城开场效果按牌面结算。'],
  ['时间与房门','每回合开始花费 2 时间，再探索补足门位，或进入一扇门。揭开新门后可逃离并保留开门状态；再次进入已开启的门不能逃离。不能在牌库无牌或门位已满时探索。'],
  ['遭遇','查看当前及之前所有楼层的挑战框。怪物战通常投掷三个属性；陷阱先选一种破解方式、支付其时间、再投指定属性。拖动骰子覆盖挑战框。按牌面结算护甲框、技能和剩余伤害 / 时间；骰子可选中后按 Shift+D 投掷。'],
  ['战利品','幸存后把遭遇牌作物品、技能、药剂之一或经验。按等级牌核对容量；替换的物品或技能可移至队伍经验。将升级支付的牌移至已用经验，再确认晋级。已获得或已支付的牌不参与重洗。'],
  ['楼梯与首领','牌库用尽揭露楼梯，可在回合结束时（或开始回合恰好揭露时）下降。牌库用尽后，每 3 点实际追加时间造成 1 点楼梯伤害。第三层以后翻至首领面，不再每轮花费 2 时间；需要花费的时间改为按规则放逐骰子。'],
  ['暗影森林与混合牌库','队伍有中毒时，探索后和每轮首领战开始时掷 1 骰，加上开门上的叶子数。若大于全队中毒，普通森林移去 1 毒、混编不移除；否则移去 1 毒并令同一英雄受 2 伤。混合牌库仅纳入各盒带混编图标的 22 张遭遇牌。战役和骰子的放逐 / 储存由玩家记录。'],
  ['工坊操作','拖动骰子和牌；Shift 多选，Shift+D 投骰，右键查看大图，F 翻面。滚轮可调整数值标记，同一套撤销 / 重做可恢复流程按钮与手动操作。']
];
const journal=()=>`<span class="section-eyebrow">${subtitle} · CHRIS CIESLIK</span><h2>${title} · 规则手册</h2><p class="modal-lead">本桌面提供部分流程辅助，不自动裁判挑战、战利品限制或胜负。</p><ol class="rule-steps">${rules.map(([name,text])=>`<li><strong>${e(name)}</strong><p>${e(text)}</p></li>`).join('')}</ol><div class="odd-dialog-actions"><a href="https://asmadigames.com/rules/ODDRules_v15_proof.pdf" target="_blank" rel="noopener noreferrer">基础版 v1.5 规则 ↗</a><a href="https://www.onedeckdungeon.com/faq.php" target="_blank" rel="noopener noreferrer">发行方 FAQ ↗</a><a href="https://www.rulespal.com/one-deck-dungeon-forest-of-shadows/rulebook" target="_blank" rel="noopener noreferrer">暗影森林规则（英文）↗</a></div>`;
const zone=(label,subtitle,box,extra='')=>({className:`odd-zone ${extra}`,label,subtitle,box});

export const oneDeckDungeon={id,title,subtitle,players:meta.players,duration:meta.duration,create:createOneDeckDungeonSession,
  coverAssetIds:[defaults.hero,defaults.dungeon,'odd-forest-hero-hunter'],
  hasOpeningChoice:stock,openingFormHTML,configureOpening,prepareSession:s=>{s.oddOptions=options(s.oddOptions);},
  tableBounds:{x:880,y:555,width:1700,height:1060},
  viewInsets:(viewport,s)=>s.mode==='play'?{bottom:viewport.width<=760?140:82}:null,
  zones:[zone('时间与房门','先花 2 时间，再探索或选择一扇门',[55,57,849,246]),
    zone('楼梯与队伍','楼梯 · 回合参考 · 等级 · 共享经验',[55,328,313,734]),
    zone('遭遇桌','怪物 / 陷阱 · 把骰子拖入挑战框',[389,328,508,472]),
    zone('地城 / 首领','先前楼层的规则仍有效',[914,57,381,743]),
    zone('骰子供应','力量 / 敏捷 / 魔法 / 英勇（通配）',[1315,57,393,363]),
    zone('药剂与抗毒','白药剂是共享数量；具体效果看牌面',[1315,437,393,364]),
    zone('英雄 1','伤害 / 中毒 · 英雄 · 物品 · 技能',[389,812,513,250]),
    zone('英雄 2','同桌合作用；单人局可作为自由区',[916,812,513,250]),
    zone('备用组件','按规则手动取用',[1445,812,263,250])],
  dice,dieImage,tokens:Object.entries(counters).map(([key,[name,color]])=>({kind:`odd-${key}`,name,color,value:key==='floor'?1:0,width:40,height:40,description:key==='floor'?'使用下层按钮推进，也会切换地城牌面。':'用滚轮记录数值；具体效果按牌面结算。'})),
  tokenIcon:(_kind,o)=>`<span class="odd-marker-value">${e(o?.value??'')}</span>`,adjustToken:adjustDungeonMarker,
  toolbar,dialog,act,journal,views:['counters'],counters:counterDialog
};
