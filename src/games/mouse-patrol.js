import {assetFor,baseObject,captureSetup,createSession} from '../model.js';
import {regions,baseRegionIds,patrolEdges,createPatrolRound,validatePatrolRound,availablePieces,legalCells,pendingPatrols,patrolRequirements,playRegion,assignPatrol,changeDie,concede} from './mouse-patrol-rules.js';

const id='mouse-patrol',title='女王的老鼠巡逻队',subtitle='THE QUEEN’S MOUSE PATROL';
const root=`/assets/${id}/`,back=`${root}back.webp`;
const W=144,H=200;
const assetId=key=>`mp-${key}`;
const byId=new Map(regions.map(region=>[region.id,region]));
const byEdge=new Map(patrolEdges.map(edge=>[edge.id,edge]));
const assets=regions.map(region=>({id:assetId(region.id),name:region.name,type:'card',front:`${root}${region.id}.webp`,back,width:W,height:H}));
const meta={players:'1 人',duration:'约 15 分钟',description:'在 3×3 的森林王国里铺开九处地区，用三色骰子和方块组成十二支巡逻队。',rules:'单人规则模式。你选择地区、巡逻队成员和改点代价；游戏负责补牌、校验巡逻条件和判定胜利。'};
const colors={light:'浅色',medium:'中色',dark:'深色'},colorKeys=Object.keys(colors);
const diceColors={light:'ivory',medium:'lemon',dark:'lime'};
const cubeColors={light:'#eadbb6',medium:'#9c885e',dark:'#394137'};
const faces=[1,2,3,4,5,6];
const tokens=colorKeys.map(color=>({kind:`mp-${color}`,name:`${colors[color]}步兵方块`,color:cubeColors[color],width:30,height:30}));
const dice=colorKeys.map(color=>({id:`mp-${color}`,name:`${colors[color]}骑士骰`,color:diceColors[color],faces}));
const stock=s=>!s.setup&&!s.setupProfiles;
const active=s=>s.mode==='play'&&stock(s)&&s.mousePatrolRound;
const recentSelection=s=>s.mousePatrolSelection??baseRegionIds;
const selectionIsValid=keys=>Array.isArray(keys)&&keys.length===9&&new Set(keys).size===9&&[...keys].every(key=>byId.has(key));
const setupName='单人 · 十二条巡逻路线';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const row=i=>Math.floor(i/3),col=i=>i%3;
const location=i=>`${row(i)+1}行${col(i)+1}列`;
const point=i=>[120+216*col(i),130+264*row(i)];
const pieceName=p=>`${colors[p.color]}${p.type==='die'?'骑士骰':'步兵方块'} ${p.id.at(-1)}${p.type==='die'?`（${p.value} 点）`:''}`;

// The guided view owns the rules state. A projection preserves the physical
// components in export and gives the free-table editor an ordinary opening.
function tableObjects(round,{locked=false,prior=[]}={}){
  const ids=new Map(prior.map(o=>[o.mpRole,o.id])),objects=[];
  const add=(type,key,x,y,z,props)=>{
    const o={...baseObject(type,x,y,z),...props,mpRole:key,locked};
    if(ids.has(key))o.id=ids.get(key);
    objects.push(o);
  };
  add('deck','deck',688,130,2,{name:'地区牌堆',cards:round.deck.map(assetId).reverse(),faceUp:false,width:W,height:H});
  const card=(key,x,y)=>add('card',key,x,y,4,{assetId:assetId(key),faceUp:true});
  round.hand.forEach((key,i)=>card(key,846+i*158,130));
  round.cells.forEach((key,i)=>{if(key)card(key,...point(i));});
  const assigned=new Map();
  for(const [edgeId,ids] of Object.entries(round.patrols)){
    const {a,b}=byEdge.get(edgeId),[ax,ay]=point(a),[bx,by]=point(b);
    ids.forEach((key,i)=>{
      const offset=(i-(ids.length-1)/2)*25;
      assigned.set(key,[(ax+bx)/2+(ay!==by?offset:0),(ay+by)/2+(ax!==bx?offset:0)]);
    });
  }
  round.pieces.forEach((p,i)=>{
    const [x,y]=assigned.get(p.id)??(round.discarded.includes(p.id)?[715+34*round.discarded.indexOf(p.id),572]:[710+(i%6)*52,340+Math.floor(i/6)*52]);
    if(p.type==='die')add('die',p.id,x,y,10,{color:diceColors[p.color],faces:[...faces],value:p.value,name:`${colors[p.color]}骑士骰`,width:30,height:30});
    else add('token',p.id,x,y,10,{...tokens.find(t=>t.kind===`mp-${p.color}`)});
  });
  return objects;
}
function setRound(s,round){s.mousePatrolRound=round;s.objects=tableObjects(round,{locked:true,prior:s.objects});}
function unplayed(s,round){
  const objects=tableObjects(round);
  s.initialSetup=captureSetup({...s,objects},{name:setupName});
  s.mousePatrolRound=round;
  s.objects=objects.map(o=>({...o,locked:true}));
}
export function createMousePatrolSession(random=Math.random,selected=baseRegionIds){
  if(!selectionIsValid(selected))throw new Error('请选择恰好 9 张不同的地区牌。');
  const s={...createSession(title),gameId:id,mode:'play',assets:structuredClone(assets),meta:{...meta},mousePatrolSelection:[...selected]};
  unplayed(s,createPatrolRound(random,selected));
  return s;
}
function prepareSession(s){
  if(s.mousePatrolSelection!==undefined&&!selectionIsValid(s.mousePatrolSelection))throw new Error('巡逻队的开局选牌记录无效。');
  if(s.mode==='play'&&stock(s)&&s.mousePatrolRound!==undefined){
    const error=validatePatrolRound(s.mousePatrolRound);
    if(error)throw new Error(error);
    const ids=new Set(Array.isArray(s.assets)?s.assets.filter(a=>a?.type==='card').map(a=>a.id):[]);
    if(!assets.every(a=>ids.has(a.id)))throw new Error('巡逻队存档缺少所需地区牌素材。');
  }
}
function afterOpening(s,_setup,random){
  if(!stock(s)){delete s.mousePatrolRound;return;}
  unplayed(s,createPatrolRound(random,recentSelection(s)));
}
function openingFormHTML(s){
  const selected=recentSelection(s);
  return `<span class="section-eyebrow">${subtitle} · SOLO</span><h2>女王的巡逻令</h2><p class="modal-lead">从 12 张地区牌中选 9 张。默认勾选印刷册首页的 9 张；想加入备用地区，就先取消同等数量的原地区。开局会洗牌、翻出 3 张手牌，并投掷 9 颗骰子。</p>
  <form data-configure-opening class="mp-opening-form"><fieldset class="mp-opening-grid"><legend>本局地区 · 必须选 9 张</legend>${regions.map(region=>`<label><input type="checkbox" name="region" value="${region.id}" ${selected.includes(region.id)?'checked':''}>${regionImage(s,region.id)}<strong>${region.name}</strong></label>`).join('')}</fieldset><button class="primary-button" type="submit">开始巡逻 ↗</button></form>`;
}
function configureOpening(s,form){
  const selected=form.getAll('region');
  if(!selectionIsValid(selected))throw new Error('请选择恰好 9 张不同的地区牌。');
  return {...s,mousePatrolSelection:[...selected]};
}

const conditionText=({kind,value})=>kind==='count'?`恰好 ${value} 枚棋子`:kind==='sum'?`骰子点数和为 ${value}`:`恰好 ${value} 种颜色`;
const directions={N:'北',E:'东',S:'南',W:'西'};
const edgeTitle=(round,{a,b})=>`${byId.get(round.cells[a]).name} ↔ ${byId.get(round.cells[b]).name}`;
const actAttrs=(action,value='')=>`type="button" data-game-action="${action}" data-game-value="${value}"`;
function regionImage(s,key){
  const front=assetFor(s,assetId(key))?.front;
  return front?`<img src="${escape(front)}" alt="" decoding="async" draggable="false">`:'';
}
const pieceChip=p=>`<span class="mp-piece mp-${p.color} mp-${p.type}" role="img" aria-label="${pieceName(p)}" title="${pieceName(p)}">${p.type==='die'?p.value:'▪'}</span>`;
const gridStyle=(r,c)=>`grid-row:${r};grid-column:${c}`;
function cellHTML(s,round,i,legal){
  const key=round.cells[i],name=byId.get(key)?.name;
  const action=key?'mp-inspect':'mp-choose-card',enabled=key||legal;
  return `<button ${actAttrs(action,i)} class="mp-cell${key?' is-placed':legal?' is-legal':''}" style="${gridStyle(row(i)*2+1,col(i)*2+1)}" ${enabled?'':'disabled'} aria-label="${location(i)}${key?`：${name}`:legal?'：可放置地区':'：空位'}">${key?`${regionImage(s,key)}<span>${name}</span>`:`<span>${legal?'<b aria-hidden="true">＋</b>':''}${location(i)}</span>`}</button>`;
}
function edgeHTML(round,edge,pending,pieces){
  const {a,b,id}=edge,h=row(a)===row(b),style=gridStyle(row(a)+row(b)+1,col(a)+col(b)+1),placed=round.patrols[id];
  const kind=h?'horizontal':'vertical';
  if(!round.cells[a]||!round.cells[b])return `<span class="mp-route-slot ${kind}" aria-hidden="true" style="${style}"></span>`;
  return `<span class="mp-route-slot ${kind}${placed?' is-done':''}" style="${style}"><button ${actAttrs('mp-route',id)} class="mp-route${pending?' is-required':''}" aria-label="${edgeTitle(round,edge)}：${placed?`已派 ${placed.length} 枚`:(pending?'待派（必需）':'可派巡逻')}">${placed?`<span aria-hidden="true">✓ ${placed.length}</span><span class="mp-route-colors" aria-hidden="true">${[...new Set(placed.map(key=>pieces.get(key).color))].map(c=>`<i class="mp-${c}"></i>`).join('')}</span>`:pending?'待派':'派队'}</button></span>`;
}
function playSurface(s){
  const round=active(s);if(!round)return '';
  const pending=new Set(pendingPatrols(round)),legal=new Set(legalCells(round)),available=availablePieces(round),pieces=new Map(round.pieces.map(p=>[p.id,p]));
  const deployed=Object.keys(round.patrols).length,placed=round.cells.filter(Boolean).length;
  const prompt=round.result==='won'?'十二支巡逻队全部就位，森林王国安全了。':round.result==='lost'?'这次巡视未完成。可以撤销认输，或开始新一局。':pending.size?`已完成整行或整列。先派出 ${pending.size} 支标有「待派」的巡逻队，再继续铺牌。`:placed?'选一张手牌，放入与已摆地区正交相邻的空位。已相邻的地区也可提前派队。':'选一张手牌，从任意空位开始建造森林王国。';
  const deckBack=assetFor(s,assetId(round.deck[0]))?.back||back;
  return `<div class="mp-play">
    <header class="mp-banner"><div><p class="mp-eyebrow">${subtitle}</p><h1>${title}</h1></div><div class="mp-commands"><button type="button" data-action="rules">玩法</button><button type="button" data-action="undo">撤销</button><button type="button" data-action="redo">重做</button></div></header>
    <div class="mp-layout">
      <section class="mp-map-panel" aria-label="森林王国"><div class="mp-panel-title"><h2>森林王国</h2><p><b>${placed}/9</b> 地区 <span>·</span> <b>${deployed}/12</b> 巡逻队</p></div>
        <p class="mp-status${round.result?' mp-'+round.result:pending.size?' mp-pending':''}" role="status">${prompt}</p>
        <div class="mp-map">${round.cells.map((_,i)=>cellHTML(s,round,i,legal.has(i))).join('')}${patrolEdges.map(edge=>edgeHTML(round,edge,pending.has(edge.id),pieces)).join('')}</div>
        <p class="mp-map-note">点击已摆地区查看牌面；点击两地之间的路线查看条件或派队。</p>
      </section>
      <aside class="mp-sidebar">
        <section class="mp-panel" aria-label="明置手牌"><div class="mp-panel-title"><h2>明置手牌</h2><p>${round.hand.length} 张</p></div>
          <div class="mp-hand">${round.hand.map(key=>`<button ${actAttrs('mp-choose-cell',key)} class="mp-hand-card">${regionImage(s,key)}<span>${byId.get(key).name}</span></button>`).join('')||'<p class="mp-hand-empty">没有剩余手牌。</p>'}</div>
          <div class="mp-deck">${round.deck.length?`<img src="${escape(deckBack)}" alt="" decoding="async">`:''}<span>牌堆剩 <b>${round.deck.length}</b> 张 · 等完成当前派队后自动补牌</span></div>
        </section>
        <section class="mp-panel" aria-label="巡逻储备"><div class="mp-panel-title"><h2>巡逻储备</h2><p>${available.length} 枚可用</p></div>
          ${colorKeys.map(color=>`<div class="mp-supply-row"><span>${colors[color]}</span><div>${available.filter(p=>p.color===color).map(p=>pieceChip(p)).join('')||'<i>用尽</i>'}</div></div>`).join('')}
          <div class="mp-supply-actions"><button ${actAttrs('mp-die')} ${!round.result&&available.length>1&&available.some(p=>p.type==='die')?'':'disabled'}>牺牲棋子改点</button><span>已牺牲 ${round.discarded.length} 枚</span></div>
        </section>
        <footer class="mp-footer"><button ${actAttrs('mp-concede')} ${round.result?'disabled':''}>认输</button><button type="button" data-action="new-game">新的一局 ↗</button></footer>
      </aside>
    </div></div>`;
}
function detailCard(s,key){
  const r=byId.get(key);
  return `<div class="mp-detail">${regionImage(s,key)}<dl>${Object.entries(directions).map(([dir,label],i)=>`<div><dt>${label}侧</dt><dd>${r.edges[i]?conditionText(r.edges[i]):'不限（巡逻仍须非空）'}</dd></div>`).join('')}</dl></div>`;
}
function dialog(s,action,value){
  const round=active(s);if(!round)return;
  const cell=/^[0-8]$/.test(value)?Number(value):-1,legal=new Set(legalCells(round));
  switch(action){
    case 'mp-choose-card':{
      if(!legal.has(cell))return;
      return `<span class="section-eyebrow">放置地区 · ${location(cell)}</span><h2>选择要放下的地区</h2><div class="mp-hand mp-dialog-hand">${round.hand.map(key=>`<button ${actAttrs('mp-place',`${key}|${cell}`)} class="mp-hand-card">${regionImage(s,key)}<span>${byId.get(key).name}</span></button>`).join('')}</div>`;
    }
    case 'mp-choose-cell':{
      if(!round.hand.includes(value))return;
      const region=byId.get(value);
      return `<span class="section-eyebrow">${region.english}</span><h2>${region.name}</h2>${detailCard(s,value)}<p class="modal-lead">${legal.size?'选择一个高亮空位。这张地区牌将按原方向放置。':round.result?'本局已结束。':'先完成当前必派路线，再放置这张牌。'}</p>
        <div class="mp-mini-map" aria-label="选择放置位置">${round.cells.map((key,i)=>`<button ${actAttrs('mp-place',`${value}|${i}`)} ${legal.has(i)?'':'disabled'}>${key?byId.get(key).name:location(i)}</button>`).join('')}</div>`;
    }
    case 'mp-inspect':{
      const key=round.cells[cell];if(!key)return;
      const r=byId.get(key);
      return `<span class="section-eyebrow">${r.english} · ${location(cell)}</span><h2>${r.name}</h2>${detailCard(s,key)}<p class="subtle-note">朝向地图外的条件不参与校验。</p>`;
    }
    case 'mp-route':{
      const edge=byEdge.get(value);
      if(!edge||!round.cells[edge.a]||!round.cells[edge.b])return;
      const placed=round.patrols[value],pending=pendingPatrols(round).includes(value),pieces=new Map(round.pieces.map(p=>[p.id,p]));
      const requirements=patrolRequirements(round,value);
      return `<span class="section-eyebrow">${placed?'已派出':pending?'必派路线':'可提前派队'}</span><h2>${edgeTitle(round,edge)}</h2><p class="modal-lead">同一方向可能跨两条路线。两条路线上的棋子合在一起，再和该侧的条件比较。</p>
        ${requirements.length?`<ul class="mp-requirements">${requirements.map(r=>`<li><strong>${byId.get(round.cells[r.cell]).name} · ${directions[r.direction]}</strong><span>${conditionText(r)}<small>${r.edgeIds.length===2?'跨两条路线':r.edgeIds.includes(value)?'只看本路线':'只看同线另一条路线'}</small></span></li>`).join('')}</ul>`:'<p class="subtle-note">这条线目前没有具体牌面条件，每条巡逻队仍至少需要一枚棋子。</p>'}
        ${placed?`<p class="mp-assigned">${placed.map(key=>pieceChip(pieces.get(key))).join('')}</p><p class="subtle-note">已派出的棋子不能调动。工坊可以撤销整次操作。</p>`:round.result?'':patrolForm(round,value)}`;
    }
    case 'mp-die':return dieForm(round);
    case 'mp-concede':return round.result?undefined:`<span class="section-eyebrow">结束巡逻</span><h2>确认认输？</h2><p class="modal-lead">如果当前路线已经无法满足，可以认输结束本局。你仍可以用工坊的撤销回到上一状态。</p><button ${actAttrs('mp-lose')} class="primary-button">确认认输</button>`;
  }
}
function patrolForm(round,edge){
  const pieces=availablePieces(round);
  return `<form data-game-submit="mp-assign" data-game-value="${edge}" class="mp-action-form"><fieldset><legend>从储备选择至少一枚棋子</legend><div class="mp-choice-pieces">${pieces.map(p=>`<label><input type="checkbox" name="value" value="${escape(p.id)}" aria-label="${pieceName(p)}"><span>${pieceChip(p)}<small>${colors[p.color]}${p.type==='die'?'骰':'方块'}</small></span></label>`).join('')}</div></fieldset><button type="submit" class="primary-button" ${pieces.length?'':'disabled'}>确认派出</button></form>`;
}
function dieForm(round){
  const pieces=availablePieces(round),dice=pieces.filter(p=>p.type==='die');
  if(round.result||pieces.length<2||!dice.length)return;
  const options=ps=>ps.map(p=>`<option value="${escape(p.id)}">${pieceName(p)}</option>`).join('');
  return `<span class="section-eyebrow">巡逻储备</span><h2>用一枚棋子换骰子点数</h2><p class="modal-lead">目标骰子与要牺牲的棋子必须都在储备中，且不能是同一枚。被牺牲的棋子本局不再使用。</p>
    <form data-game-submit="mp-change" class="mp-action-form mp-die-form">
      <label>目标骰子<select name="value" required><option value="">选择目标</option>${options(dice)}</select></label>
      <label>牺牲棋子<select name="value" required><option value="">选择代价</option>${options(pieces)}</select></label>
      <label>新的点数<select name="value" required><option value="">选择点数</option>${faces.map(n=>`<option value="${n}">${n} 点</option>`).join('')}</select></label>
      <button class="primary-button" type="submit">确认改点</button>
    </form>`;
}
function act(s,action,value){
  const round=active(s);if(!round)throw new Error('请先开启规则模式。');
  const [id,...args]=value.split('|');
  let error;
  switch(action){
    case 'mp-place':error=playRegion(round,id,args.length===1&&/^[0-8]$/.test(args[0])?Number(args[0]):-1);break;
    case 'mp-assign':error=assignPatrol(round,id,args.filter(Boolean));break;
    case 'mp-change':error=changeDie(round,args[0],args[1],Number(args[2]));break;
    case 'mp-lose':error=concede(round);break;
    default:throw new Error('当前不能执行该操作。');
  }
  if(error)throw new Error(error);
  setRound(s,round);
  return {closeDialog:true,message:round.result==='won'?'巡逻完成，你赢了！':undefined};
}
function journal(){
  return `<span class="section-eyebrow">${subtitle}</span><h2>${title}</h2><p class="modal-lead">《12 Patrols》的森林动物换皮。你要在九处地区之间派出十二支巡逻队。</p><ol class="rule-steps">
    <li><strong>布置王国</strong><p>任选 9 张地区牌，洗牌后明置 3 张。开局掷 9 颗骑士骰，再备好 9 枚步兵方块，浅、中、深三色各有 3 骰和 3 方块。</p></li>
    <li><strong>放置地区</strong><p>首张可放在 3×3 地图的任意空格，之后必须和已摆地区正交相邻。地区牌不可旋转或移动。</p></li>
    <li><strong>派出巡逻队</strong><p>可提前填两张相邻牌之间的路线；一旦凑齐一整行或列，须派完这条线中的两队，才会补牌并进入下一次放牌。每队至少一枚棋子，可以是骰子、方块或两者混合，确认后不能挪用。</p></li>
    <li><strong>读牌边条件</strong><p>数值要求骰点之和（方块不贡献点数），老鼠图标要求棋子总数，圆点图标要求不同颜色的种数。都须恰好满足；看的是从牌边朝该方向直到地图边界的所有巡逻队，不只是贴着牌的一队。朝外的条件忽略。</p></li>
    <li><strong>改点和胜负</strong><p>可牺牲一枚未用棋子，让另一颗未用骰子改为 1 到 6 中的新点数。有九处地区和十二支合规队伍即获胜。判断已无解时可以认输；游戏不会搜索整局解法。</p></li></ol>
    <a class="primary-button" href="https://www.rulespal.com/12-patrols/rulebook" target="_blank" rel="noopener noreferrer">英文规则 ↗</a>`;
}

const zone=(label,subtitle,box)=>({label,subtitle,box,className:'mp-free-zone'});
export const mousePatrol={id,title,subtitle,players:meta.players,duration:meta.duration,create:createMousePatrolSession,prepareSession,afterOpening,
  coverAssetIds:['mp-knotted-post','mp-lantern-hollow','mp-river-crossing'],hasOpeningChoice:stock,openingFormHTML,configureOpening,
  playSurface,dialog,act,journal,tokens,dice,tokenIcon:()=>'<span class="mp-editor-cube" aria-hidden="true">▪</span>',
  tableBounds:{x:620,y:400,width:1235,height:785},zones:[zone('森林王国','3 × 3 正交铺牌区',[20,14,544,710]),zone('地区牌','牌库与明置手牌',[594,14,598,225]),zone('巡逻储备','骑士骰与步兵方块',[594,260,598,240]),zone('牺牲区','改点代价',[594,520,598,145])]};
