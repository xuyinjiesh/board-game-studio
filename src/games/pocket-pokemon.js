import {assetFor,baseObject,captureSetup,createFixedPile,createSession} from '../model.js';
import {pocketPokemonAssets} from './pocket-pokemon-assets.js';
import {applyPocketAction,createPocketRun,pocketOptions} from './pocket-pokemon-rules.js';
import {adjustPocketTableCounter,adjustPocketTableToken,createPocketPokemonSandbox,pocketTableTokens,pocketTableToolbar,releasePocketTable} from './pocket-pokemon-table.js';

const id='pocket-pokemon';
const stride=160, tileSize=158;
const name='口袋宝可梦';
const asset=assetFor;
const title=(s,slug)=>asset(s,slug)?.name||'';
const trackX=[.884,.732,.581,.428,.275,.123];
const tokenTemplates=[{kind:'pp-hp-count',name:'生命指示',color:'#b94a40',width:22,height:22},{kind:'pp-attack-count',name:'攻击指示',color:'#346b72',width:22,height:22},{kind:'pp-trail',name:'已打通围栏',color:'#e7ca73',width:36,height:22}];
const trailOffsets={N:[0,-80,90],E:[80,0,0],S:[0,80,90],W:[-80,0,0]};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ui=(action,label,{value='',className=''}={})=>`<button type="button" data-game-action="${esc(action)}" data-game-value="${esc(value)}"${className?` class="${className}"`:''}>${esc(label)}</button>`;
const meta={
  players:'1 人',duration:'15–25 分钟',
  description:'和皮卡丘从家出发，沿着随机拼出的地图进入野生公园，在关门前把波克比的蛋送还大木博士。',
  rules:'单人寻蛋剧本。地图拼放、事件时钟、战斗、队伍和道具由桌面同步；你负责选择路线、伙伴和行动。'
};

const marker=s=>s.objects.find(o=>o.ppRole==='player'&&o.ppRun);
export function pocketPokemonRun(s){return marker(s)?.ppRun;}

// The cards are a projection of the same run that is saved in the player marker.
// Stable object IDs keep selection, undo and the tabletop renderer in sync.
function syncTable(s,control){
  const r=control.ppRun;
  const previous=new Map(s.objects.filter(o=>o.ppRole&&o!==control).map(o=>[o.ppRole,o]));
  const next=[];
  const place=(role,data)=>{
    const prior=previous.get(role);
    next.push({...data,id:prior?.id??data.id,ppRole:role,locked:true,setupFace:'fixed'});
  };
  const card=(role,assetId,x,y,width,height,rotation=0)=>{
    if(!asset(s,assetId))return;
    place(role,{...baseObject('card',x,y,8),assetId,width,height,rotation,faceUp:true});
  };
  const pile=(role,label,deck,x,y,width,height)=>place(role,{
    ...createFixedPile(x,y),name:label,cards:deck.filter(a=>asset(s,a)).slice().reverse(),width,height,faceUp:false,maxCards:20,z:5
  });
  const mapRight=Math.max(0,...r.map.map(t=>t.x))*stride;
  const mapTop=Math.min(0,...r.map.map(t=>t.y))*stride;
  const x=mapRight+165, y=mapTop;
  r.map.forEach((t,i)=>{
    const tx=t.x*stride,ty=t.y*stride;
    card(`tile-${i}`,t.id,tx,ty,tileSize,tileSize,t.rot*90);
    for(const direction of t.breachExits||[]){
      const [dx,dy,rotation]=trailOffsets[direction];
      place(`trail-${i}-${direction}`,{...baseObject('token',tx+dx,ty+dy,29),...tokenTemplates[2],rotation});
    }
  });
  const current=r.map[r.current];
  control.x=current.x*stride-51;
  control.y=current.y*stride-50;
  pile('town','城镇板块',r.decks.town,x,y,100,100);
  pile('safari','野生公园板块',r.decks.safari,x+114,y,100,100);
  pile('events','事件牌库',r.decks.event,x+228,y,92,129);
  pile('pokemon','宝可梦牌库',r.decks.pokemon,x+340,y,92,129);
  if(!r.map.some(t=>t.id==='pp-entrance'))card('entrance','pp-entrance',x,y+151,100,100);
  // A breach is represented by the event text, not a fabricated card image.
  const eventArt=r.event?.id||r.lastEvent?.id;
  if(eventArt)card('event',eventArt,x+228,y+168,104,146);
  if(r.pendingItem)card('found-item',r.pendingItem.id,x+340,y+162,99,55);
  r.party.forEach((a,i)=>card(`team-${i}`,a.id,x+228+i*112,y+338,104,146));
  r.candidates.forEach((a,i)=>card(`recruit-${i}`,a.id,x+228+i*112,y+502,104,146));
  const [hpX,hpY]=r.hp===0?[.871,.744]:r.hp<=6?[trackX[r.hp-1],.469]:[trackX[12-r.hp],.214];
  for(const [i,slug] of ['pp-hp','pp-attack','pp-bag'].entries()){
    const a=asset(s,slug);
    if(!a)continue;
    const scale=Math.min(142/a.width,86/a.height),w=a.width*scale,h=a.height*scale;
    const tx=x+52,ty=y+223+i*91;
    card(`tracker-${i}`,slug,tx,ty,w,h);
    if(i===2)continue;
    const [u,v]=i===0?[hpX,hpY]:[trackX[r.attack-1],.206];
    const {kind,name,color,width,height}=tokenTemplates[i];
    place(`counter-${i}`,{...baseObject('token',tx+(u-.5)*w,ty+(v-.5)*h,32),kind,name,color,width,height,value:i===0?r.hp:r.attack});
  }
  const items=[...r.bag.map(item=>item.id),...(r.egg?['pp-item-egg']:[])];
  items.forEach((slug,i)=>card(`item-${i}`,slug,x+151,y+222+i*57,68,38));
  s.objects=[...s.objects.filter(o=>!o.ppRole||o===control),...next];
}

function addRun(s,random){
  const r=createPocketRun(pocketPokemonAssets,random);
  const player={...baseObject('token',0,0,30),kind:'custom',name:'训练家当前位置',assetId:'pp-player',
    width:39,height:39,locked:true,faceUp:true,setupFace:'fixed',ppRole:'player',ppRun:r};
  s.objects.push(player);
  syncTable(s,player);
}

export function createPocketPokemonSession(random=Math.random){
  const s={...createSession(name),gameId:id,mode:'play',assets:structuredClone(pocketPokemonAssets),meta:{...meta}};
  s.settings.theme='forest';s.settings.scatter=0;
  addRun(s,random);
  s.initialSetup=captureSetup(s,{name:'野生公园 · 寻回波克比的蛋'});
  return s;
}

const rules=[
  ['目标','从家出发，到野生狩猎区入口进入公园，找出火箭队基地；额外解决一次事件才能取回蛋。带着蛋回城，找到大木的实验室，再完成一次交付事件即可胜利。生命降到 0 或时间耗尽即失败。'],
  ['移动与拼图','从当前板块选择相通的路径。探索空白位置时摸取同区域的下一块地图，旋转对齐入口。城镇与野生公园只通过狩猎区大门和入口相连。通常每次移动（包括重访）都要解决事件。'],
  ['事件和时钟','开局生命 6、攻击 1，离关门还有 3 小时。每小时从 9 张事件牌中盖弃 1 张，依当前剩余时间读事件对应行。没牌可抽时推进时间，并重洗、盖弃；抽道具只读底栏。'],
  ['火箭队','战斗伤害为敌方等级减攻击力，最低 0、最高 4。可以失去 1 点生命逃向相通的已探索地区，不再抽牌。新地块没有可探索的出口时，先解决事件，再与 Lv.3 豪力战斗并打通一条路。'],
  ['补给、队伍和道具','在宝可梦中心或树果果园正常结束回合时回复 1 生命；还可以搜索树果，盖弃事件牌换取 3 生命。持有道具最多 2 件；每场战斗至多使用 1 件增强攻击的道具。默认带皮卡丘和 1 位伙伴，精灵球可增加一个伙伴位。'],
  ['桌面操作','用上方按钮推进规则，地图、当前位置、牌库和资源会同步更新。右键可查看卡牌大图；需要回退选择时使用工坊的撤销按钮。游戏会保存到当前浏览器，可从广场继续。']
];

export const pocketPokemon={
  id,title:name,subtitle:'POKÉMON IN MY POCKET',players:meta.players,duration:meta.duration,create:createPocketPokemonSandbox,
  coverAssetIds:['pp-entrance','pp-charizard','pp-hideout'],
  viewInsets(r,s){
    const narrow=r.width<=760;
    if(pocketPokemonRun(s))return {top:Math.min(r.height*.36,narrow?184:220)};
    return {top:Math.min(r.height*.36,narrow?168:86),horizontalPadding:narrow?28:100};
  },
  tokens:pocketTableTokens,adjustToken:adjustPocketTableToken,
  tokenIcon:(kind,o)=>kind==='pp-trail'?'<span class="pp-trail" aria-hidden="true"></span>':`<b class="pp-counter">${esc(o?.value??'•')}</b>`,
  afterOpening(s,_setup,random){
    if(!marker(s))return;
    s.objects=s.objects.filter(o=>!o.ppRole);
    addRun(s,random);
  },
  journal(s){
    if(!pocketPokemonRun(s))return `<h2>自由桌面 · 操作指南</h2><ol class="rule-steps">
      <li><strong>取牌和拼放</strong><p>从牌堆直接拖出顶牌。选中牌后可用工具栏按钮翻面或旋转，也可按 F 或 R。拖动卡牌和棋子，到桌面任意位置摆放。</p></li>
      <li><strong>理牌和弃牌</strong><p>长按牌堆可发牌、搜寻、洗牌或移动全部卡牌。将卡牌拖到任何牌堆的中心便可放入，移到牌堆中心后停留片刻可放到底部。</p></li>
      <li><strong>手动记录</strong><p>用工具栏的 − 和 + 修改生命、攻击与剩余时间。鼠标悬停在数值标记上也可用滚轮调整。地图通路、事件、道具和胜负请自行结算。</p></li>
      <li><strong>继续游玩</strong><p>桌面自动保存在当前浏览器。可以撤销或重做，也可以在编辑模式中保存自己的开局。</p></li>
    </ol>`;
    return `<span class="section-eyebrow">POKÉMON IN MY POCKET · LEMONCURD</span><h2>口袋宝可梦 · 冒险手册</h2><p class="modal-lead">野生公园寻蛋剧本 · 单人。没有收录其他剧本或合作模式。</p><ol class="rule-steps">${rules.map(([label,body])=>`<li><strong>${label}</strong><p>${body}</p></li>`).join('')}</ol><a class="primary-button" href="https://boardgamegeek.com/filepage/232729/pokemon-in-my-pocket" target="_blank" rel="noopener">Lemoncurd 的原版介绍 ↗</a>`;
  },
  catalog(s){
    const groups=[['town','城镇'],['safari','野生公园'],['pokemon','宝可梦伙伴'],['event','事件'],['tracker','数值牌'],['item','道具'],['marker','棋子']];
    return `<span class="section-eyebrow">POKÉMON IN MY POCKET · 组件</span><h2>卡牌图鉴</h2><p class="modal-lead">图鉴按类型展示原图，不显示本局牌序。</p>${groups.map(([group,label])=>`<section class="pp-catalog-section"><h3>${label}</h3><div class="pp-catalog">${s.assets.filter(a=>a.group===group).map(a=>`<figure><a href="${esc(a.front)}" target="_blank" rel="noopener"><img src="${esc(a.front)}" alt="${esc(a.name)}卡面" loading="lazy"></a><figcaption>${esc(a.name)}</figcaption></figure>`).join('')}</div></section>`).join('')}`;
  },
  toolbar(s){
    if(s.mode!=='play')return '';
    const r=pocketPokemonRun(s);
    if(!r)return pocketTableToolbar(s);
    const current=r.map[r.current],region=asset(s,current.id)?.group==='safari'?'野生公园':'城镇';
    const finished=r.status!=='playing';
    const label=r.status==='won'?'波克比的蛋已送还':r.status==='lost'?'冒险失败':r.egg?'带蛋回大木的实验室':region==='城镇'?'前往野生公园':current.id==='pp-hideout'?'在基地取回波克比的蛋':'寻找火箭队基地';
    const names=list=>list.map(a=>a.name||title(s,a.id)).filter(Boolean).join('、');
    const options=finished?[]:pocketOptions(r,pocketPokemonAssets);
    return `<section class="pp-toolbar" aria-label="野生公园冒险控制台">
      <div class="pp-summary"><div class="pp-mission"><span>寻蛋行动 / ${region}</span><strong>${esc(label)}</strong></div>
      <div class="pp-meters"><span class="pp-hp">生命 <b>${esc(r.hp)}</b><small>/12</small></span><span class="pp-attack">攻击 <b>${esc(r.attack)}</b></span><span class="pp-clock" data-urgent="${r.time<=1}">余 <b>${esc(r.time)}</b> 小时</span></div>
      <div class="pp-links">${ui('journal','规则')}${ui('catalog','图鉴')}${ui('pp:sandbox','转为自由桌面')}</div></div>
      <div class="pp-context"><strong>${esc(title(s,current.id))}</strong>${Number.isInteger(r.pendingTile)?`<span>待放置：${esc(title(s,r.map[r.pendingTile]?.id))}</span>`:''}<span>队伍：${esc(['皮卡丘',names(r.party)].filter(Boolean).join('、'))}</span><span>道具：${esc(names(r.bag)||'无')}</span></div>
      ${r.event?`<div class="pp-encounter">当前事件 · ${esc(r.event.name)}${r.event.id?` <small>（余 ${esc(r.event.time)} 小时栏）</small>`:''}</div>`:''}
      <p class="pp-notice" role="status">${esc(r.notice||'选择可通行的方向，从家出发。')}</p>
      ${options.length?`<div class="pp-choices" aria-label="可用行动">${options.map((o,i)=>ui(`pp:${o.action}`,o.label,{value:o.value,className:i===0?'pp-primary':''})).join('')}</div>`:''}
    </section>`;
  },
  act(s,action,value,_selected,random=Math.random){
    const control=marker(s);
    if(s.mode==='play'){
      if(!control&&action==='pp:adjust')return adjustPocketTableCounter(s,value);
      if(control&&action==='pp:sandbox'&&value===''){
        releasePocketTable(s,meta.rules);
        return {fitView:true,message:'已转为自由桌面，可撤销此操作'};
      }
    }
    if(s.mode!=='play'||!control||!action.startsWith('pp:'))throw new Error('当前不能执行这个冒险操作');
    const r=control.ppRun,len=r.map.length,recruitCount=r.candidates.length;
    const choice=pocketOptions(r,pocketPokemonAssets).find(o=>`pp:${o.action}`===action&&String(o.value??'')===String(value??''));
    if(!choice)throw new Error('当前不能执行这个冒险操作');
    applyPocketAction(r,pocketPokemonAssets,choice.action,choice.value,random);
    syncTable(s,control);
    return {fitView:len!==r.map.length||recruitCount!==r.candidates.length};
  }
};
