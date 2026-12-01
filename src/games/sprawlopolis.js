import {baseObject,captureSetup,createSession,dimensions,pointOnObject,shuffled,uid} from '../model.js';
import {cardEdgePlacement} from '../interactions.js';

const ids=Array.from({length:18},(_,i)=>i+1);
const W=200,H=W*575/800;
const GOAL_Y=92,HAND_Y=950;
const PILE_X=185,HAND_X=[405,625,845],COLUMNS=[PILE_X,...HAND_X];
const CARD_STEP=HAND_X[0]-PILE_X;
const TABLE_CENTER_X=(PILE_X+HAND_X.at(-1))/2;
const ORIGIN={x:TABLE_CENTER_X,y:500};
const OLD_ORIGIN_X=480;
const rowX=count=>Array.from({length:count},(_,i)=>TABLE_CENTER_X+(i-(count-1)/2)*CARD_STEP);
const workX=count=>COLUMNS.slice(Math.floor((COLUMNS.length-count)/2),Math.floor((COLUMNS.length-count)/2)+count);
const scorePaperAsset={id:'sp-score-paper',type:'board',name:'无限都市 · 计分表',front:'/assets/sprawlopolis/score-paper.webp',width:252,height:400};
const isScorePaper=o=>o?.type==='board'&&o.assetId===scorePaperAsset.id;
const prevScoreX=HAND_X.at(-1)+W/2+35+scorePaperAsset.width/2;
const SCORE_X=HAND_X.at(-1)+W/2+120+scorePaperAsset.width/2;
const SCORE_Y=GOAL_Y-H/2+scorePaperAsset.height/2;
const stockScorePose=(o,x=SCORE_X)=>isScorePaper(o)&&o.x===x&&o.y===SCORE_Y&&o.rotation===0&&
  o.width===scorePaperAsset.width&&o.height===scorePaperAsset.height;
const autoScorePose=o=>stockScorePose(o,o?.spAutoScoreX??SCORE_X);
const assetId=id=>`sp-${id}`;
const isBaseCard=o=>o?.type==='card'&&/^sp-(?:[1-9]|1[0-8])$/.test(o.assetId);
const path=(id,side)=>`/assets/sprawlopolis/${String(id).padStart(2,'0')}-${side}.webp`;
const expansions=[
  {id:'construction',name:'建筑工地',cards:[['construction-bulldozed','夷为平地'],['construction-business','关门歇业'],['construction-neighbors','四邻不宁'],['construction-demolition','突然拆除']],
    summary:'加一张施工条件，其余三张工地牌洗入牌堆。',rules:'按施工条件摆放工地牌。用其他地块盖住带警示边框的工地才算完工，终局按条件牌结算罚分。'},
  {id:'wrecktar',name:'怪兽挑战',cards:[['wrecktar','破坏王']],
    summary:'破坏王洗入抽牌堆。',rules:'破坏王一露出，立即完整盖在上一张打出的牌上。终局同一行或列的蓝色商业地块（不含破坏王所在格）每格扣 2 分；若没有则加 3 分。'},
  {id:'beaches',name:'海滩',cards:[['beach-waterfront','海滨区'],['beach-lookout','观望台'],['beach-scenic','观光路线'],['beach-peninsula','半岛']],
    summary:'加一张海滩条件，其余三张海滩牌洗入牌堆。',rules:'抽到海滩后，下次出牌必须优先打出。海滩向两端延伸，不可跨越；用三张海滩划出四个方向中的三条边界，再按海滩条件计分。'},
  {id:'points',name:'助手',cards:[['points-of-interest','地标']],
    summary:'先摆地标，起始城区盖住地标牌的一半。',rules:'助手牌任一面都可朝上；开局可翻面，也可改盖另一半。露出的黄框地标每有一个同色的正交相邻地块，加 1 分；斜角不算。'},
  {id:'interstate',name:'国道',cards:[['interstate-valley','峡谷大道'],['interstate-mountainside','山腰大道'],['interstate-central','中央大道'],['interstate-main','林荫大道']],
    summary:'四张国道横向相连；单人在两侧交替铺牌。',rules:'不得跨越或覆盖国道，两侧地块不相邻。两侧分别计分再加总；国道本身每侧各算一条路，各侧印有的地块也参与计分。不使用国道背面的双人竞赛计分。'},
  {id:'roadwork',name:'道路施工',cards:[['roadwork-1','−1 分'],['roadwork-2a','−2 分 · A'],['roadwork-2b','−2 分 · B'],['roadwork-3','−3 分']],
    summary:'另发 1–4 张道路施工牌，不占三张普通手牌。',rules:'当施工牌上的每条道路都能接到现有道路时，可额外打出，不占回合。终局未打出的牌翻到罚分面。进阶玩法要求每个道路出口都连通。'}
];
const expansionById=new Map(expansions.map(pack=>[pack.id,pack]));
const expansionAssets=expansions.flatMap(({name,cards})=>cards.map(([id,label])=>({id:assetId(id),type:'card',name:`${name} · ${label}`,front:path(id,'front'),back:path(id,'back'),width:W,height:H})));
const extraAssets=[...expansionAssets,scorePaperAsset];
const assets=[...ids.map(id=>({id:assetId(id),type:'card',name:`无限都市 · ${id}`,front:path(id,'front'),back:path(id,'back'),width:W,height:H})),...extraAssets];
const allCardIds=new Set(assets.filter(a=>a.type==='card').map(a=>a.id));
const isCard=o=>o?.type==='card'&&allCardIds.has(o.assetId);
const meta={players:'1 人',duration:'约 15–20 分钟',description:'拼接、覆盖并连起道路，达成每局三张随机市政目标。可选六种迷你扩展。',rules:'单人自由桌面 · 基础版与六种可选扩展。按牌面自行抽牌、摆放和计分。'};

const card=(id,x,y,z,faceUp=true,rotation=0)=>({...baseObject('card',x,y,z),assetId:assetId(id),faceUp,rotation});
const isOldScore=o=>o?.type==='token'&&o.kind==='disc'&&o.name==='当前得分 · 手动记录';
function scorePaper(index=0){
  const {id:assetId,width,height}=scorePaperAsset;
  return {...baseObject('board',SCORE_X,SCORE_Y+index*(height+20),0),assetId,width,height};
}
function rightDock(s,items){
  if(s.mode!=='play'||!hasOpeningChoice(s))return;
  const paper=s.objects.find(autoScorePose),reference=items.find(autoScorePose);
  if(!paper||!reference)return;
  return {id:paper.id,reference,position(x){
    // Remember only the last automatic position; a dragged sheet is no longer docked.
    paper.x=paper.spAutoScoreX=Math.max(-10000,Math.min(10000,x));
    return paper.x;
  }};
}
function table(goals,hand,deck,placed){
  const goalsX=rowX(goals.length);
  return [
    {...baseObject('deck',PILE_X,HAND_Y),name:'抽牌堆',width:W,height:H,cards:deck.map(assetId).reverse(),faceUp:true},
    ...goals.map((id,i)=>card(id,goalsX[i],GOAL_Y,2+i,false)),
    ...hand.map((id,i)=>card(id,HAND_X[i],HAND_Y,5+i)),
    ...placed.map(({id,x,y,turned},i)=>card(id,ORIGIN.x+x*W/2,ORIGIN.y+y*H/2,8+i,true,turned?180:0)),
    scorePaper()
  ];
}
function expansionOptions(raw){
  const packs=expansions.filter(p=>Array.isArray(raw?.packs)&&raw.packs.includes(p.id)).map(p=>p.id);
  const input=raw?.roadworkCount,count=typeof input==='string'||typeof input==='number'?Number(input):1;
  return {packs,roadworkCount:packs.includes('roadwork')&&Number.isInteger(count)&&count>=1&&count<=4?count:1};
}
const packCards=id=>expansionById.get(id).cards.map(([key])=>key);
const setupName=({packs})=>packs.length?`单人 · ${packs.map(id=>expansionById.get(id).name).join(' / ')}`:'单人 · 随机开局';
function dealTable(options,random){
  const order=shuffled(ids,random),goals=order.slice(0,3),hand=order.slice(3,6),extraDraw=[];
  const {packs,roadworkCount}=options;
  const placed=[],onHighway=packs.includes('interstate'),starterY=onHighway?-2:0;
  for(const id of ['construction','beaches'])if(packs.includes(id)){
    const [goal,...extras]=shuffled(packCards(id),random);
    goals.push(goal);extraDraw.push(...extras);
  }
  if(packs.includes('wrecktar'))extraDraw.push(...packCards('wrecktar'));
  if(onHighway)placed.push(...shuffled(packCards('interstate'),random).map((id,i)=>({id,x:i*2-3,y:0})));
  if(packs.includes('points'))placed.push({id:packCards('points')[0],x:-1,y:starterY});
  placed.push({id:order[6],x:0,y:starterY});
  const rest=order.slice(7),objects=table(goals,hand,extraDraw.length?shuffled([...rest,...extraDraw],random):rest,placed);
  if(packs.includes('roadwork'))objects.push(...shuffled(packCards('roadwork'),random).slice(0,roadworkCount)
    .map((id,i)=>card(id,workX(roadworkCount)[i],HAND_Y+185,16+i)));
  return objects;
}
export function createSprawlopolisSession(random=Math.random,rawOptions){
  const options=expansionOptions(rawOptions);
  const s={...createSession('无限都市'),gameId:'sprawlopolis',mode:'play',assets:structuredClone(assets),meta:{...meta},
    objects:dealTable(options,random),...(options.packs.length?{sprawlopolisOptions:options}:{})};
  s.initialSetup=captureSetup(s,{name:setupName(options),randomizeCards:!options.packs.length});
  return s;
}
const hasOpeningChoice=s=>!s.setup&&!s.setupProfiles;
function configureOpening(s,fields){
  return {...s,sprawlopolisOptions:expansionOptions({packs:fields.getAll('packs'),roadworkCount:fields.get('roadworkCount')})};
}
function afterOpening(s,setup,random){
  if(!hasOpeningChoice(s)||!s.sprawlopolisOptions)return;
  const options=expansionOptions(s.sprawlopolisOptions);
  if(!options.packs.length&&setup.randomizeCards)return; // A stock base setup is already randomized.
  s.objects=dealTable(options,random);
  s.initialSetup=captureSetup(s,{name:setupName(options),randomizeCards:!options.packs.length});
}
function openingFormHTML(s){
  const {packs,roadworkCount}=expansionOptions(s.sprawlopolisOptions);
  return `<span class="section-eyebrow">SPRAWLOPOLIS · SOLO</span><h2>无限都市 · 单人开局</h2><p class="modal-lead">不勾选就是基础版。可以同时加入多个扩展，混搭时的规则冲突请自行约定。</p><form class="sp-opening" data-configure-opening><div class="sp-expansion-list">${expansions.map(({id,name,cards,summary})=>`<label><input type="checkbox" name="packs" value="${id}" ${packs.includes(id)?'checked':''}><img src="${path(cards[0][0],'front')}" alt=""><span><strong>${name}</strong><small>${summary}</small></span></label>`).join('')}</div><label class="sp-roadwork-count create-project-label">道路施工牌数量<select name="roadworkCount">${[1,2,3,4].map(n=>`<option value="${n}" ${n===roadworkCount?'selected':''}>${n} 张</option>`).join('')}</select></label><p class="subtle-note">只重新摆开局；出牌、翻面、结算和记分仍由你操作。</p><button type="submit" class="primary-button">开始新一局 ↗</button></form>`;
}

// Align to the printed 2×2 block grid of a nearby card, not a global board.
// It is a magnet only: no position is illegal and the identities and faces never change.
export function sprawlopolisPlacement(s,moving,{zoom=1}={}){
  if(s.mode!=='play'||!s.settings.snap||!isCard(moving)||moving.locked||moving.handId)return null;
  const targets=s.objects.filter(o=>isCard(o)&&o.id!==moving.id&&!o.handId);
  const size=dimensions(s,moving),threshold=34/zoom;
  let best=null;
  for(const target of targets){
    const {w,h}=dimensions(s,target);
    if(Math.abs(w-size.w)>1||Math.abs(h-size.h)>1)continue;
    const delta=moving.rotation-target.rotation,turn=Math.round(delta/180);
    if(Math.abs(delta-turn*180)>10)continue;
    const {px,py}=pointOnObject(s,target,moving.x,moving.y);
    const col=Math.round(px/(w/2)),row=Math.round(py/(h/2)),x=col*w/2,y=row*h/2;
    const gap=Math.hypot(x-px,y-py),distance=Math.hypot(px,py);
    if(Math.abs(col)>2||Math.abs(row)>2||gap>Math.min(threshold,Math.min(w,h)*.24))continue;
    if(best&&(gap>best.gap||gap===best.gap&&distance>=best.distance))continue;
    const angles=target.rotation*Math.PI/180,c=Math.cos(angles),n=Math.sin(angles);
    best={x:target.x+x*c-y*n,y:target.y+x*n+y*c,rotation:target.rotation+turn*180,kind:'edge',guides:[],gap,distance};
  }
  return best||cardEdgePlacement({...s,objects:targets},moving,{threshold:Math.min(threshold,30)});
}

// Bring saves from the two previous layouts over without losing any physical cards.
function unpackOldBoard(objects){
  const old=objects.find(o=>o?.type==='board'&&o.assetId==='sp-city-board'&&o.spRound);
  if(!old)return objects;
  const r=old.spRound,fail=()=>{throw new Error('无限都市的旧牌局记录无效');};
  if(!Array.isArray(r.goals)||r.goals.length!==3||!Array.isArray(r.hands)||!r.hands.length||!r.hands.every(Array.isArray)||
    !Number.isInteger(r.active)||!r.hands[r.active]||!Array.isArray(r.deck)||!Array.isArray(r.placed)||r.placed.length<1||r.placed.length>15||
    r.placed.some(p=>!p||!Number.isInteger(p.x)||!Number.isInteger(p.y)||Math.abs(p.x)>28||Math.abs(p.y)>28||typeof p.turned!=='boolean'))fail();
  const waiting=[...r.hands.slice(r.active),...r.hands.slice(0,r.active)].flat(),remaining=[...waiting,...r.deck];
  const all=[...r.goals,...remaining,...r.placed.map(p=>p.id)];
  if(all.length!==18||new Set(all).size!==18||all.some(id=>!ids.includes(id)))fail();
  return [...objects.filter(o=>o!==old),...table(r.goals,remaining.slice(0,3),remaining.slice(3),r.placed)];
}
function cleanObjects(objects,setup=false){
  if(!Array.isArray(objects))return objects;
  const obsolete=o=>isCard(o)&&['goal','hand','city'].includes(o.spRole)||o?.type==='deck'&&o.spRole==='supply';
  const converted=unpackOldBoard(objects);
  const hadGuidedPieces=converted.some(obsolete);
  if(!hadGuidedPieces&&converted===objects)return objects;
  const next=converted.map(o=>{
    if(!obsolete(o))return o;
    const {spRole,fixedPosition,maxCards,snapCards,...rest}=o;
    return {...rest,locked:false};
  });
  if(hadGuidedPieces&&!next.some(o=>isOldScore(o)||isScorePaper(o)))next.push(scorePaper());
  return setup?next.map(({id,...o})=>o):next;
}
const cardGroups=new Map(expansions.flatMap(({id,cards})=>cards.map(([key])=>[assetId(key),id])));
const cardGroup=o=>isBaseCard(o)?'base':cardGroups.get(o.assetId);
function alignPreviousRows(objects,rawOptions){
  const match=(x,y,faceUp)=>objects.find(o=>isBaseCard(o)&&o.x===x&&o.y===y&&o.faceUp===faceUp&&o.rotation===0);
  const pile=objects.find(o=>o?.type==='deck'&&o.name==='抽牌堆');
  const oldStart=match(OLD_ORIGIN_X,335,true);
  if(pile?.x===150&&pile.y===575&&pile.cards?.length===11&&oldStart&&objects.filter(isCard).length===7){
    const goals=HAND_X.map((_,i)=>match(260+i*220,GOAL_Y,false));
    const hand=HAND_X.map((_,i)=>match(370+i*220,575,true));
    if(goals.every(Boolean)&&hand.every(Boolean)){
      Object.assign(pile,{x:PILE_X,y:HAND_Y});Object.assign(oldStart,ORIGIN);
      const goalsX=rowX(goals.length);
      goals.forEach((o,i)=>o.x=goalsX[i]);hand.forEach((o,i)=>Object.assign(o,{x:HAND_X[i],y:HAND_Y}));
      return;
    }
  }
  if(pile?.x!==PILE_X||pile.y!==HAND_Y||pile.rotation!==0||pile.faceUp!==true)return;
  const expected=dealTable(expansionOptions(rawOptions),()=>.5),cards=objects.filter(isCard);
  const stock=expected.filter(isCard),goalCount=stock.filter(o=>!o.faceUp).length,workCount=stock.filter(o=>cardGroup(o)==='roadwork').length;
  if(stock.length!==cards.length||pile.cards?.length!==expected.find(o=>o.type==='deck').cards.length)return;
  const previousGoals=goalCount===3?HAND_X:goalCount===4?COLUMNS:[PILE_X-CARD_STEP,...COLUMNS];
  const layouts=[{goals:previousGoals,work:workX(workCount)}];
  if(objects.some(isOldScore)){
    const markerGoals=goalCount===3?[215,480,745]:Array.from({length:goalCount},(_,i)=>745-(goalCount-1-i)*CARD_STEP);
    layouts.push({goals:markerGoals,work:rowX(workCount)});
  }
  for(const layout of layouts){
    const available=new Set(cards),matches=[];
    let goal=0,work=0;
    for(const card of stock){
      const group=cardGroup(card);
      let x=card.x;
      if(!card.faceUp)x=layout.goals[goal++];
      else if(group==='roadwork')x=layout.work[work++];
      else if(card.y!==HAND_Y)x+=OLD_ORIGIN_X-ORIGIN.x;
      const piece=[...available].find(o=>cardGroup(o)===group&&o.faceUp===card.faceUp&&o.x===x&&o.y===card.y&&o.rotation===0);
      if(!piece)break;
      available.delete(piece);matches.push([piece,card.x]);
    }
    // Move pieces only when the entire table matches a previous opening.
    if(matches.length!==stock.length)continue;
    for(const [piece,x] of matches)piece.x=x;
    return;
  }
}
function upgradeScorePapers(objects,moveDefault){
  let index=objects.filter(isScorePaper).length;
  for(const [i,marker] of objects.entries())if(isOldScore(marker)){
    const {id:unused,...paper}=scorePaper(index++);
    objects[i]={...paper,...(marker.id!==undefined?{id:marker.id}:{}),...(marker.value?{spLegacyScore:marker.value}:{})};
  }
  for(const paper of objects.filter(isScorePaper)){
    if(moveDefault&&paper.spAutoScoreX===undefined&&stockScorePose(paper,prevScoreX))paper.x=SCORE_X;
    validateScorePaper(paper);
  }
}
function prepareSession(s){
  const oldBoard=s.assets?.some(a=>a?.id==='sp-city-board');
  if(Array.isArray(s.assets)){
    const known=new Set(s.assets.map(a=>a?.id));
    s.assets.push(...structuredClone(extraAssets.filter(a=>!known.has(a.id))));
  }
  if(s.sprawlopolisOptions!==undefined)s.sprawlopolisOptions=expansionOptions(s.sprawlopolisOptions);
  const live=cleanObjects(s.objects);
  let changed=live!==s.objects;
  s.objects=live;
  const convert=setup=>{
    if(!setup)return setup;
    const objects=cleanObjects(setup.objects,true);
    if(objects===setup.objects)return setup;
    changed=true;
    return {...setup,objects,...(oldBoard?{name:'单人 · 随机开局',randomizeCards:true}:{})};
  };
  if(s.setup)s.setup=convert(s.setup);
  if(s.initialSetup)s.initialSetup=convert(s.initialSetup);
  if(oldBoard){
    if(s.awaitingOpening){
      const opening=s.setup||s.initialSetup;
      if(opening)s.objects=opening.objects.map(o=>({...structuredClone(o),id:uid()}));
      delete s.awaitingOpening;
    }
    delete s.setupProfiles;delete s.activeSetupProfileId;
    if([s.objects,s.setup?.objects,s.initialSetup?.objects].every(group=>!group?.some(o=>o.assetId==='sp-city-board'))){
      s.assets=s.assets.filter(a=>a.id!=='sp-city-board');
    }
  }else if(Array.isArray(s.setupProfiles))s.setupProfiles=s.setupProfiles.map(p=>({...p,setup:convert(p.setup)}));
  // Update untouched defaults only; do not rearrange cities already in progress.
  const profiles=Array.isArray(s.setupProfiles)?s.setupProfiles:[];
  const authored=[s.setup,...profiles.map(p=>p?.setup)].filter(setup=>setup&&typeof setup==='object');
  // The base generator shuffles card identities across all slots; authored drafts must not inherit that policy.
  for(const setup of authored)setup.randomizeCards=false;
  const authoredTables=new Set(authored.map(setup=>setup.objects));
  if(s.mode==='edit'||authored.length)authoredTables.add(s.objects);
  for(const objects of new Set([s.objects,s.initialSetup?.objects,...authoredTables])){
    if(!Array.isArray(objects))continue;
    const moveDefaults=!authoredTables.has(objects);
    if(moveDefaults)alignPreviousRows(objects,s.sprawlopolisOptions);
    upgradeScorePapers(objects,moveDefaults);
  }
  if(changed||oldBoard)s.meta={...s.meta,players:meta.players,rules:meta.rules};
}

const scoreFields=[
  ['residential','住宅区最大组',0],['commercial','商业区最大组',0],['industrial','工业区最大组',0],['parks','公园最大组',0],
  ['roads','道路扣分',-999,0],['goal1','市政目标 1',-999],['goal2','市政目标 2',-999],['goal3','市政目标 3',-999],
  ['expansion','扩展调整',-999],['target','目标分',0]
];
const scoreBounds=new Map(scoreFields.map(([key,,min,max=999])=>[key,[min,max]]));
const within=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
function validateScorePaper(paper){
  const values=paper.spScores;
  if(values!==undefined&&(!values||typeof values!=='object'||Array.isArray(values)||Object.entries(values).some(([key,n])=>{
    const range=scoreBounds.get(key);return !range||!within(n,...range);
  })))throw new Error('无限都市的计分表记录无效');
  if(paper.spLegacyScore!==undefined&&(!Number.isFinite(paper.spLegacyScore)||Math.abs(paper.spLegacyScore)>999))throw new Error('无限都市的旧得分记录无效');
}
function scoreSummary(paper){
  const values=paper.spScores||{},numbers=scoreFields.filter(([key])=>key!=='target').map(([key])=>values[key]).filter(Number.isInteger);
  return {values,total:numbers.length?numbers.reduce((sum,n)=>sum+n,0):'—'};
}
const encodePaperId=id=>encodeURIComponent(JSON.stringify(id));
function boardOverlay(s,paper){
  if(!isScorePaper(paper))return '';
  const {values,total}=scoreSummary(paper);
  return `<section class="sp-score-paper" aria-label="计分表"><header><span>SPRAWLOPOLIS</span><strong>计分表</strong></header><dl>${scoreFields.map(([key,name])=>`<div class="sp-score-row sp-score-${key}"><dt>${name}</dt><dd>${Number.isInteger(values[key])?values[key]:'—'}</dd></div>`).join('')}<div class="sp-score-row sp-score-total"><dt>总分</dt><dd>${total}</dd></div></dl>${Number.isFinite(paper.spLegacyScore)?`<p>旧版已记分：${paper.spLegacyScore}</p>`:''}${s.mode==='play'?`<button type="button" data-game-action="sp-score-edit" data-game-value="${encodePaperId(paper.id)}">填写计分 ↗</button>`:''}</section>`;
}
function findScorePaper(s,encodedId){
  if(s.mode!=='play')throw new Error('请在游玩模式填写计分表');
  const id=JSON.parse(decodeURIComponent(encodedId)),paper=s.objects.find(o=>o.id===id&&isScorePaper(o));
  if(!paper)throw new Error('未找到这张计分表');
  return paper;
}
function scoreDialog(s,action,value){
  if(action!=='sp-score-edit')return;
  const paper=findScorePaper(s,value),{values}=scoreSummary(paper);
  return `<span class="section-eyebrow">SPRAWLOPOLIS · SCORE SHEET</span><h2>填写计分表</h2><p class="modal-lead">按规则自行结算各项。道路扣分填负数；扩展调整可填正数或负数。目标分仅供对照，不计入总分。</p><form class="sp-score-form" data-game-submit="sp-score-write" data-game-value="${encodePaperId(paper.id)}"><div>${scoreFields.map(([key,name,min,max=999])=>`<label>${name}<input type="number" name="value" step="1" min="${min}" max="${max}" value="${Number.isInteger(values[key])?values[key]:''}" placeholder="—"></label>`).join('')}</div><button type="submit" class="primary-button">保存计分</button></form>`;
}
function writeScores(s,action,value){
  if(action!=='sp-score-write')throw new Error('未知的计分表操作');
  const [id,...entries]=value.split('|'),paper=findScorePaper(s,id);
  if(entries.length!==scoreFields.length)throw new Error('计分表项目不完整');
  const values={};
  for(const [i,[key,name,min,max=999]] of scoreFields.entries()){
    const raw=entries[i].trim();if(!raw)continue;
    const n=Number(raw);
    if(!/^-?\d+$/.test(raw)||!within(n,min,max))throw new Error(`${name}须为 ${min} 至 ${max} 的整数`);
    values[key]=n;
  }
  paper.spScores=values;
  return {closeDialog:true};
}

const journal=s=>{
  const {packs}=expansionOptions(s?.sprawlopolisOptions),active=expansions.filter(p=>packs.includes(p.id));
  return `<span class="section-eyebrow">BUTTON SHY · SPRAWLOPOLIS</span><h2>无限都市 · 单人自由桌面</h2><ol class="rule-steps"><li><strong>开局</strong><p>上方三张本体目标牌的编号之和是目标分。中间是起始城区，下方有三张手牌和公开的抽牌堆。</p></li><li><strong>铺设城区</strong><p>按原规则横向摆放手牌，可旋转 180°，与已有城区接边或覆盖地块，不能只接角。每放一张，自行从牌堆取一张。桌面只辅助卡牌对齐，不限制位置。</p></li><li><strong>查看与计分</strong><p>卡牌可随意移动，双击或按 F 翻面，右键放大查看。四种地块各取最大正交连通组，每格一分；每条独立道路扣一分，再按三张目标牌计分。点右侧计分表上的「填写计分」，自行录入各项得分和目标分；表格只合计你填写的数字。</p></li>${active.map(p=>`<li><strong>${p.name}</strong><p>${p.summary}${p.rules}</p></li>`).join('')}</ol>${active.length>1?'<p class="subtle-note">多扩展混搭时，冲突的规则请自行约定。</p>':''}<a class="primary-button" href="https://www.rulespal.com/sprawlopolis-expansion-collection/rulebook" target="_blank" rel="noopener">扩展规则 ↗</a>`;
};

export const sprawlopolis={
  id:'sprawlopolis',title:'无限都市',subtitle:'SPRAWLOPOLIS',players:meta.players,duration:meta.duration,create:createSprawlopolisSession,
  prepareSession,hasOpeningChoice,openingFormHTML,configureOpening,afterOpening,
  randomizeDraftCards:false,keepDraftView:true,
  cardPlacement:sprawlopolisPlacement,snapLabel:'卡牌边缘与街区对齐',
  boardOverlay,objectSignature:o=>isScorePaper(o)?[o.spScores,o.spLegacyScore]:null,dialog:scoreDialog,act:writeScores,
  rightDock,
  viewInsets({width,height}){
    const margin=Math.min(16,height*.03);
    return {top:margin,bottom:margin,horizontalPadding:Math.min(110,width*.105)};
  },
  // cardPlacement handles nearby cards. Otherwise leave pieces exactly where they were dropped.
  onDrop(){},journal
};
