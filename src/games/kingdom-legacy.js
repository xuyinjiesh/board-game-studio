import {baseObject,canMoveObject,canReceiveCards,captureSetup,createFixedPile,createSession,drawFromDeck,mergeCards,replaceDeckEntries} from '../model.js';
import {kingdomLegacyAssets} from './kingdom-legacy-assets.js';
import {locate,numberLabel,resourceNames,validateKingdom} from './kingdom-legacy-rules.js';

const id='kingdom-legacy',title='王国兴亡录',subtitle='KINGDOM LEGACY: FEUDAL KINGDOM';
const oldRules='基础战役辅助桌面。按牌面结算费用、特殊效果、贴纸与声望；系统管理发牌、发现与轮次。';
const previousRules='自由桌面。玩家自行抽牌、翻面、旋转、弃置、洗牌和发现新牌，按牌面推进战役并结算声望。';
const meta={players:'1 人',duration:'约 6 小时（可分轮存档）',description:'从十张领地牌起步。用资源升级卡牌，发现新领地，把每次取舍留在你的王国里。',rules:'自由桌面。出牌区提供抽牌、推进和回收操作；洗牌、发现、资源和结算由玩家自行处理。'};
const assetId=n=>`kl-${String(n).padStart(2,'0')}`;
const width=150,height=210;
const assets=kingdomLegacyAssets.cards.map(({number,name,front,back,kind})=>({id:assetId(number),type:'card',group:kind,name:`${numberLabel(number)} · ${name}`,front,back,width,height}));
const piles=[
  ['deck','王国牌库',112,'从顶牌拖出'],['discard','弃牌堆',305,'拖入已用的牌'],['removed','移出游戏',498,'本战役停用的牌'],
  ['round','轮间发现',716,'#11–70'],['effect','效果储备',909,'#71–135'],['expansion','扩展',1102,'#136–138']
];
const reservoir=new Set(['round','effect','expansion']);
const field=[20,302,946,280],permanent=[978,302,216,280];
const playSlots=Array.from({length:6},(_,i)=>[106+155*i,462]);
const counterY=648;
const counters=Object.entries({...resourceNames,round:'轮次',turn:'回合'}).map(([key,name],i)=>({
  kind:`kl-${key}`,name,color:['#936828','#566836','#625d56','#536671','#893f37','#714d63','#725033','#725033'][i],width:46,height:46
}));
const zone=(label,subtitle,box,className='kl-zone')=>({label,subtitle,box,className});
const layout={tableBounds:{x:607,y:357,width:1220,height:714},zones:[
  ...piles.map(([,name,x,hint])=>zone(name,hint,[x-76,13,152,49],'kl-pile-heading')),
  zone('出牌区','回收前可移开要留场的牌',field,'kl-zone kl-field-zone'),
  ...playSlots.map(([x,y])=>zone('','',[x-width/2,y-height/2,width,height],'kl-card-guide')),
  zone('永久区','',permanent),
  zone('手动记录','悬停在标记上滚动调值',[20,604,1174,90],'kl-zone kl-counter-zone')
]};
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,disabled=false)=>`<button type="button" data-game-action="kl-${action}"${disabled?' disabled':''}>${label}</button>`;
const form=(action,content,label)=>`<form class="kl-form" data-game-submit="kl-${action}">${content}<button class="primary-button" type="submit">${label}</button></form>`;
const stageNames={front:'正面朝上','front-inverted':'正面倒置',back:'背面朝上','back-inverted':'背面倒置'};
const entry=({number,back=false,turned=false})=>({assetId:assetId(number),faceUp:!back,rotation:turned?180:0});

function makeTable(g,prior=[]){
  const old=new Map(prior.filter(o=>o?.klObject!==undefined).map(o=>[o.klObject,o.id]));
  const stockCards=kind=>kingdomLegacyAssets.cards.filter(c=>c.kind===kind&&(!g||!locate(g,c.number))).map(({number})=>({number})).reverse();
  const contents=g?{deck:g.deck,discard:g.discard,removed:g.removed}:{deck:stockCards('starter')};
  const objects=piles.map(([role,name,x])=>{
    const cards=contents[role]??(reservoir.has(role)?stockCards(role):[]);
    const deck={...createFixedPile(x,170),name,width,height,maxCards:140,setupFace:'fixed',setupOrder:'fixed',cardRotations:[],klPile:role,
      drawTarget:{mode:'position',x:playSlots[0][0],y:playSlots[0][1],rotation:0}};
    if(old.get(role))deck.id=old.get(role);
    replaceDeckEntries(deck,cards.map(entry));return deck;
  });
  const loose=(c,x,y,i)=>({...baseObject('card',x,y,10+i),...(old.get(c.number)?{id:old.get(c.number)}:{}),...entry(c),setupFace:'fixed'});
  const inPlay=g?[...g.play,...g.pending]:[];
  for(const [i,card] of inPlay.entries()){
    const [x,y]=playSlots[i%playSlots.length];
    objects.push(loose(card,x,y+Math.min(13,Math.floor(i/playSlots.length)*4),i));
  }
  for(const [i,card] of (g?.permanent??[]).entries())objects.push(loose(card,1074,462+i*32,i));
  for(const [i,counter] of counters.entries()){
    const key=counter.kind.slice(3),value=key==='round'?g?g.round+Number(g.phase==='preparing'):1:key==='turn'?g?.turn??1:g?.resources[key]??0;
    objects.push({...baseObject('token',506+93*i,counterY,5),...counter,value:Math.min(999,value),setupFace:'fixed'});
  }
  return objects;
}
const opening=s=>captureSetup({...s,objects:makeTable()},{name:'单人 · 自由桌面'});

export function createKingdomLegacySession(){
  const s={...createSession(title),gameId:id,mode:'play',meta:{...meta},assets:structuredClone(assets),objects:makeTable()};
  Object.assign(s.settings,{scatter:0,snap:false,keepCardRotation:true});
  s.initialSetup=captureSetup(s,{name:'单人 · 自由桌面'});
  return s;
}

function prepareSession(s){
  const g=s.kingdomLegacy;
  if([oldRules,previousRules].includes(s.meta?.rules))s.meta.rules=meta.rules;
  if(g===undefined){validateRecord(s.kingdomLegacyRecord);return;}
  const oldProjection=objects=>Array.isArray(objects)&&objects.some(o=>o?.klObject==='deck')&&objects.every(o=>o?.klObject!==undefined);
  if(!s.setup&&!s.setupProfiles){
    validateKingdom(g);
    const known=new Map(s.assets?.map(a=>[a?.id,a]));
    if(!assets.every(a=>known.get(a.id)?.type==='card'&&known.get(a.id)?.back))throw new Error('王国兴亡录存档缺少双面卡牌素材。');
    if(s.mode==='play'&&Array.isArray(s.objects))s.objects=[...makeTable(g,s.objects),...s.objects.filter(o=>o?.klObject===undefined)];
    else if(s.mode==='edit'&&oldProjection(s.objects))s.objects=makeTable();
    s.kingdomLegacyRecord={chronicle:g.chronicle,fame:g.fame,notes:g.notes,legacyContext:legacyContext(g)};
    if(s.settings)Object.assign(s.settings,{scatter:0,snap:false,keepCardRotation:true});
  }
  if(oldProjection(s.initialSetup?.objects)&&assets.every(a=>s.assets?.some(item=>item?.id===a.id)))s.initialSetup=opening(s);
  delete s.kingdomLegacy;
  validateRecord(s.kingdomLegacyRecord);
}
function afterOpening(s){delete s.kingdomLegacyRecord;}

function journal(){
  return `<div class="kl-modal"><span class="section-eyebrow">${subtitle} · JONATHAN FRYXELIUS</span><h2>王国兴亡录 · 自由桌面</h2><ol class="rule-steps">
    <li><strong>摆开王国</strong><p>右键或长按王国牌库洗牌。出牌区的「抽牌（4 张）」和「推进（2 张）」会从牌库顶取牌，牌数不足时取完剩余牌。「结束回合（回收）」将出牌区的牌收进弃牌堆。先拖开需要留场的牌。</p></li>
    <li><strong>操作卡牌</strong><p>选中牌后按 F 翻面、按 R 旋转 180°。将牌拖到牌堆中心即可放到顶上，停留片刻可放到底部。牌堆菜单里的「移动全部」可把弃牌移回王国牌库，洗牌会保留各牌的正背面和朝向。</p></li>
    <li><strong>发现与结算</strong><p>从轮间发现牌堆按顺序取牌。牌文指定编号时，用对应牌堆菜单中的「搜寻」取出。按牌文处理羊皮纸和永久牌，并自行调整资源、回合和轮次。</p></li>
    </ol><div class="kl-rule-links">${kingdomLegacyAssets.rules.map((path,i)=>`<a href="${e(path)}" target="_blank" rel="noopener">繁中规则 · 第 ${i+1} 页 ↗</a>`).join('')}<a href="https://fryxgames.se/wp-content/uploads/2023/12/FK-Rules-2nd-edition.pdf" target="_blank" rel="noopener">官方英文规则 · 第二版 ↗</a></div></div>`;
}
const pileFor=(s,role)=>s.objects.find(o=>o.type==='deck'&&o.klPile===role);
const fieldCards=s=>s.objects.filter(o=>{
  const [left,top,width,height]=field;
  return ['card','deck'].includes(o.type)&&!o.handId&&!o.klPile&&o.x>=left&&o.x<left+width&&o.y>=top&&o.y<top+height;
});
const recoverable=s=>fieldCards(s).filter(o=>canMoveObject(o,s.mode)&&(o.type==='card'||o.cards.length));
const cardCount=objects=>objects.reduce((count,o)=>count+(o.type==='deck'?o.cards.length:1),0);
const canDraw=deck=>deck&&!deck.locked&&deck.cards.length;

function tableControls(s){
  const deck=pileFor(s,'deck'),discard=pileFor(s,'discard');
  if(!deck&&!discard)return '';
  const count=cardCount(recoverable(s));
  return `<div class="kl-turn-controls" role="group" aria-label="出牌区操作">${button('draw','抽牌（4 张）',!canDraw(deck))}${button('advance','推进（2 张）',!canDraw(deck))}${button('end-turn','结束回合（回收）',!count||!discard||!canReceiveCards(discard,count))}</div>`;
}
function drawCards(s,limit){
  const deck=pileFor(s,'deck');
  if(!canDraw(deck))throw new Error('王国牌库为空或已锁定。');
  const count=Math.min(limit,deck.cards.length),cards=fieldCards(s);
  for(let i=0;i<count;i++){
    const slots=playSlots.map(([x,y])=>({x,y,overlap:cards.filter(o=>Math.abs(o.x-x)<width*.94&&Math.abs(o.y-y)<height*.94).length}));
    const {x,y,overlap}=slots.reduce((best,slot)=>slot.overlap<best.overlap?slot:best);
    cards.push(drawFromDeck(s,deck,undefined,{x,y:y+Math.min(overlap*4,13),rotation:0}));
  }
  return `已抽取 ${count} 张牌`;
}
function endTurn(s){
  const discard=pileFor(s,'discard'),cards=recoverable(s),count=cardCount(cards);
  if(!count)throw new Error('出牌区没有可回收的牌。');
  if(!discard||!mergeCards(s,[discard.id,...cards.map(o=>o.id)],{targetId:discard.id}))throw new Error('弃牌堆无法接收这些牌。');
  return `已回收 ${count} 张牌至弃牌堆`;
}
function legacyContext(legacy){
  const phase={play:'进行中',between:'轮间',preparing:'发现阶段',score:'待结算',complete:'已结算'}[legacy.phase];
  const items=[`第 ${legacy.round} 轮 · 第 ${legacy.turn} 回合 · ${phase}`];
  if(legacy.pending.length)items.push(`待处理 ${legacy.pending.map(c=>numberLabel(c.number)).join('、')}`);
  if(legacy.discoverLeft)items.push(`剩余常规发现 ${legacy.discoverLeft} 张`);
  for(const c of legacy.play){
    if(c.kept)items.push(`${numberLabel(c.number)} 停留`);
    if(c.blockedBy!==undefined)items.push(`${numberLabel(c.number)} 被 ${numberLabel(c.blockedBy)} 阻挡`);
  }
  for(const [key,name] of Object.entries(resourceNames))if(legacy.resources[key]>999)items.push(`${name} ${legacy.resources[key]}`);
  return items;
}
function recordDialog(s){
  const {chronicle='',fame=null,notes={},legacyContext}=s.kingdomLegacyRecord??{};
  const list=Object.entries(notes).flatMap(([number,stages])=>Object.entries(stages).map(([key,note])=>`<li><strong>${numberLabel(number)} · ${stageNames[key]}</strong><span>${e(note)}</span></li>`));
  const counts=tableCounters(s);
  return `<div class="kl-modal"><h2>王国记录</h2>
    ${counts.length?form('save-counters',`<div class="kl-count-fields">${counts.map(o=>`<label>${e(o.name)}<input name="value" type="number" min="0" max="999" value="${o.value}" required></label>`).join('')}</div>`,'保存计数'):''}
    ${form('save-record',`<label>王国手记<textarea name="value" maxlength="2000" rows="5">${e(chronicle)}</textarea></label><label>声望<input name="value" type="number" min="-9999" max="9999" value="${fame??''}"></label>`,'保存王国记录')}
    <h3>卡牌批注</h3><p class="modal-lead">按编号和阶段填写。留空可清除对应批注。</p>
    ${form('save-note',`<label>卡牌编号<input name="value" type="number" min="1" max="138" required></label><label>阶段<select name="value">${Object.entries(stageNames).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label><label>批注<textarea name="value" maxlength="300" rows="2"></textarea></label>`,'保存卡牌批注')}
    ${list.length?`<ul class="kl-notes">${list.join('')}</ul>`:''}
    ${legacyContext?`<details class="kl-legacy"><summary>旧战役迁移记录</summary><ul>${legacyContext.map(item=>`<li>${e(item)}</li>`).join('')}</ul></details>`:''}
    <button type="button" class="quiet" data-action="download-session">导出当前桌面</button></div>`;
}
const tableCounters=s=>counters.map(({kind})=>s.objects.find(o=>o.type==='token'&&o.kind===kind&&Number.isFinite(o.value)&&!o.locked)).filter(Boolean);
function validateRecord(record){
  if(record===undefined)return;
  const validText=(value,max)=>typeof value==='string'&&value.length<=max;
  const validObject=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const validNotes=notes=>validObject(notes)&&Object.entries(notes).every(([number,stages])=>
    /^[1-9]\d{0,2}$/.test(number)&&Number(number)<=138&&validObject(stages)&&Object.entries(stages).every(([stage,note])=>Object.hasOwn(stageNames,stage)&&validText(note,300)));
  if(!validObject(record)||!validText(record.chronicle,2000)||record.fame!==null&&(!Number.isInteger(record.fame)||Math.abs(record.fame)>9999)||!validNotes(record.notes)||
    record.legacyContext!==undefined&&(!Array.isArray(record.legacyContext)||record.legacyContext.length>300||!record.legacyContext.every(item=>validText(item,1500))))throw new Error('王国记录无效。');
}
function dialog(s,action){
  if(action==='kl-record')return recordDialog(s);
  if(action==='kl-stickers')return `<div class="kl-modal"><h2>贴纸参考</h2><div class="kl-stickers">${kingdomLegacyAssets.stickerAssets.map(({code,src,name})=>`<figure><img src="${e(src)}" alt="${e(name)}" loading="lazy"><figcaption>${e(code)}</figcaption></figure>`).join('')}</div></div>`;
}
function act(s,action,value){
  if(action==='kl-draw')return drawCards(s,4);
  if(action==='kl-advance')return drawCards(s,2);
  if(action==='kl-end-turn')return endTurn(s);
  const fields=value.slice(1).split('|');
  if(action==='kl-save-counters'){
    const counts=tableCounters(s),values=fields.map(Number);
    if(values.length!==counts.length||fields.some((v,i)=>!v||!Number.isInteger(values[i])||values[i]<0||values[i]>999))throw new Error('计数必须为 0–999 的整数。');
    counts.forEach((o,i)=>o.value=values[i]);
    return {closeDialog:true,message:'计数已保存'};
  }
  const record=s.kingdomLegacyRecord??={chronicle:'',fame:null,notes:{}};
  if(action==='kl-save-record'){
    const fame=fields.pop(),score=fame===''?null:Number(fame),chronicle=fields.join('|');
    if(chronicle.length>2000||score!==null&&(!Number.isInteger(score)||Math.abs(score)>9999))throw new Error('请检查手记长度和声望数值。');
    Object.assign(record,{chronicle:chronicle.trim(),fame:score});
  }else if(action==='kl-save-note'){
    const [raw,stage,...parts]=fields,number=Number(raw),note=parts.join('|').trim();
    if(!Number.isInteger(number)||number<1||number>138||!Object.hasOwn(stageNames,stage)||note.length>300)throw new Error('请选择有效的编号和阶段，批注最多 300 字。');
    if(note)(record.notes[number]??={})[stage]=note;
    else if(record.notes[number]){
      delete record.notes[number][stage];
      if(!Object.keys(record.notes[number]).length)delete record.notes[number];
    }
  }else throw new Error('当前不能执行该王国操作。');
  return {closeDialog:true,message:'王国记录已保存'};
}

export const kingdomLegacy={
  id,title,subtitle,tagline:'一个王国，从十张牌开始。',players:meta.players,duration:meta.duration,create:createKingdomLegacySession,
  coverAssetIds:[assetId(7),assetId(1),assetId(10)],prepareSession,afterOpening,journal,tableControls,dialog,act,tokens:counters,
  helpActions:s=>s.mode==='play'&&s.objects.some(o=>o.klPile)?`<div class="kl-help-actions"><button type="button" class="quiet" data-action="rules">王国规则</button>${button('record','王国记录')}${button('stickers','贴纸参考')}</div>`:'',
  tableLayout:s=>s.objects.some(o=>o.klPile)?layout:null,
  viewInsets:rect=>({top:55,horizontalPadding:rect.width<=540?16:46,verticalPadding:48}),
  layoutZoom:true,
  deckMenuOnContext:true,
  rotationStep:(_s,o)=>['card','deck'].includes(o.type)?180:90,
  adjustToken(_s,o,delta){o.value=Math.max(counters.some(c=>c.kind===o.kind)?0:-999,Math.min(999,o.value+delta));},
  tokenIcon:(_,o)=>`<span class="kl-token-value">${e(o?.value??0)}</span>${o?`<small class="kl-token-name">${e(o.name)}</small>`:''}`
};
