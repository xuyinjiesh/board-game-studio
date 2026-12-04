import {createSession,captureSetup,baseObject,createFixedPile,assetFor,pointOnObject,dimensions,shuffled,takeDeckCard,DEFAULT_SCATTER} from '../model.js';
import {GROVE_CELL as CELL,adjacent,challengeRecipes,scoreGroveChallenge,groveOpeningForm,groveChallengeHTML} from './grove-challenge.js';
import {assetUrl} from '../asset-url.js';
const CARD_W=160,CARD_H=240;
const tokenArtwork={
  squirrel:'/assets/grove/squirrel.webp',
  wheelbarrow:'/assets/grove/wheelbarrow.webp'
};
export const GROVE_FACES=[2,3,4,5,6,10];
const layouts = {
  1:['l1','y2','o2','_','o1','l1'],3:['_','o1','l2','o2','y1','y1'],5:['_','o2','o1','y1','l2','y1'],
  7:['o2','_','y2','l1','l1','o1'],9:['y1','o2','l2','_','y1','l1'],11:['l1','l1','y2','o2','y1','_'],
  13:['y2','_','l2','o1','o1','y1'],15:['y2','l2','o1','y1','_','o1'],17:['o2','o1','l1','y2','l1','_'],
  6:['o1','l2','_','o1','y2','l1'],4:['y1','_','l1','y1','o2','l2'],2:['_','l1','l1','o1','y2','o1'],
  12:['o2','y2','l2','o1','_','y1'],10:['y1','o2','l1','_','y2','l1'],8:['l1','y2','y1','l1','o2','_'],
  18:['o1','l2','y2','_','l1','o1'],16:['l1','o2','_','y1','l2','y1'],14:['y1','l2','l1','o2','_','l1']
};
const fruitMap={l:'lime',y:'lemon',o:'orange'};
export const builtinAssets = Array.from({length:18},(_,i)=>({id:`grove-${i+1}`,type:'card',name:`果丛 · ${String(i+1).padStart(2,'0')}`,number:i+1,width:CARD_W,height:CARD_H,front:`/assets/card-${String(i+1).padStart(2,'0')}-front.webp`,back:`/assets/card-${String(i+1).padStart(2,'0')}-back.webp`,cells:layouts[i+1].map(s=>s==='_'?null:{fruit:fruitMap[s[0]],count:Number(s[1])})}));
export function createGroveSession(random=Math.random){
  const all=shuffled(builtinAssets.map(a=>a.id),random);
  const objects=[],tilt=()=>(random()-.5)*DEFAULT_SCATTER*2;
  objects.push({...baseObject('card',680,380,1),assetId:all[0],faceUp:true,planted:true});
  objects.push({...baseObject('card',590,820,3),assetId:all[1],faceUp:true,rotation:tilt()});
  objects.push({...baseObject('card',815,825,4),assetId:all[2],faceUp:true,rotation:tilt()});
  objects.push({...createFixedPile(245,360),z:2,maxCards:500,cards:all.slice(3,9),faceUp:false,name:'本局牌堆'});
  objects.push({...createFixedPile(245,740),z:2,maxCards:500,cards:all.slice(9),faceUp:false,name:'下一局 · 备用',reserve:true});
  for(const [c,color] of ['orange','lemon','lime'].entries()) for(let r=0;r<5;r++) objects.push({...baseObject('die',1090+c*78,300+r*82,20+r),color,value:2,faces:[...GROVE_FACES],rotation:tilt()});
  objects.push({...baseObject('token',1110,785,25),kind:'squirrel',color:'#b86231',name:'松鼠',rotation:tilt()});
  objects.push({...baseObject('token',1225,785,26),kind:'wheelbarrow',color:'#7fa75e',name:'小推车',rotation:tilt()});
  const state={...createSession('果丛 · 我的桌面'),gameId:'grove',grovePileVersion:1,objects,assets:structuredClone(builtinAssets),mode:'play',meta:{description:'叠一片绿意，收一篮阳光。用 18 张双面卡牌，种出一座属于自己的果园。',players:'1 人',duration:'10 分钟',rules:''}};
  const source={...createFixedPile(245,1070),z:2,maxCards:500,cards:[...all],faceUp:false,name:'开局牌库 · 18 张',setupKey:'grove-opening-pool',setupOrder:'shuffle',setupHideEmpty:true};
  const placements=objects.filter(o=>['card','deck'].includes(o.type)).map((o,index)=>{
    const {id,assetId,cards,type,...placement}=o;
    return {...placement,type:'deal',sourceKey:source.setupKey,name:o.type==='deck'?o.name:o.planted?'起始果园':'初始待打牌',count:o.type==='deck'?o.cards.length:1,layout:o.type==='deck'?'deck':'spread',spacing:40,order:index+1,width:160,height:240,setupFace:'fixed'};
  });
  state.initialSetup={...captureSetup(state),name:'果丛 · 随机开局',objects:[(({id,...o})=>o)(source),...placements,...captureSetup(state).objects.filter(o=>!['card','deck'].includes(o.type))]};
  return state;
}
export function upgradeGrovePiles(state){
  if(state.grovePileVersion===1)return;
  const tables=[state.objects,state.initialSetup?.objects,state.setup?.objects,...(state.setupProfiles||[]).map(p=>p.setup.objects)].filter(Boolean);
  for(const objects of tables)for(const o of objects){
    const generated=o.type==='deal'&&o.layout==='deck'&&o.sourceKey==='grove-opening-pool';
    const builtin=o.type==='deck'&&(o.setupKey==='grove-opening-pool'||['本局牌堆','下一局 · 备用'].includes(o.name)&&o.cards.every(id=>id.startsWith('grove-')));
    if(generated||builtin){o.fixedPosition??=true;o.snapCards??=true;o.maxCards??=500;}
  }
  state.grovePileVersion=1;
}
const topCards=state=>state.objects.filter(o=>o.type==='card').sort((a,b)=>b.z-a.z);
export function treeAt(state,x,y,cards=topCards(state)){
  for(const card of cards){const p=pointOnObject(state,card,x,y);if(p.inside){const col=Math.min(1,Math.floor((p.px+p.w/2)/(p.w/2))),row=Math.min(2,Math.floor((p.py+p.h/2)/(p.h/3)));return {card,tree:card.faceUp?assetFor(state,card.assetId)?.cells?.[row*2+col]??null:null,index:row*2+col};}}
  return null;
}
function cellCenter(state,{card,index}){
  const {w,h}=dimensions(state,card),angle=card.rotation*Math.PI/180;
  const x=(index%2-.5)*w/2,y=(Math.floor(index/2)-1)*h/3;
  return {x:card.x+x*Math.cos(angle)-y*Math.sin(angle),y:card.y+x*Math.sin(angle)+y*Math.cos(angle)};
}
function readHarvest(state,{includeGlades=false}={}){
  const cards=topCards(state),dice=[],scoring=[],glades=[];
  const groups={orange:0,lemon:0,lime:0};
  let wheel=0,squirrel;
  for(const object of state.objects){
    if(object.type!=='die'&&(object.type!=='token'||!Object.hasOwn(tokenArtwork,object.kind)))continue;
    const at=treeAt(state,object.x,object.y,cards);
    if(!at?.card.faceUp||!assetFor(state,at.card.assetId)?.cells)continue;
    const center=cellCenter(state,at);
    if(object.type==='die'){
      if(!Object.hasOwn(groups,object.color)||at.tree&&at.tree.fruit!==object.color)continue;
      const die={...center,type:'die',fruit:object.color,value:object.value};
      dice.push(die);
      if(at.tree){scoring.push(die);groups[die.fruit]+=die.value;}
    }else if(object.kind==='squirrel'){squirrel??=center;}
    else if(at.tree){
      scoring.push({...center,type:'token',fruit:at.tree.fruit,value:15});
      wheel+=15;
    }
  }
  if(includeGlades)for(const card of cards){
    const index=assetFor(state,card.assetId)?.cells?.indexOf(null);
    if(!card.faceUp||index===undefined||index<0)continue;
    const center=cellCenter(state,{card,index});
    if(treeAt(state,center.x,center.y,cards)?.card===card)glades.push(center);
  }
  const penalty=squirrel?1+scoring.filter(marker=>adjacent(squirrel,marker)).length:0;
  const total=Object.values(groups).reduce((a,b)=>a+b,0)+wheel-penalty;
  return {dice,scoring,glades,score:{groups,wheel,penalty,total,count:scoring.filter(m=>m.type==='die').length}};
}
export function scoreTable(state){return readHarvest(state).score;}
export function scoreChallenge(state){
  const recipes=challengeRecipes(state);
  const {score,...harvest}=readHarvest(state,{includeGlades:recipes.some(recipe=>recipe.rule==='surround')});
  return scoreGroveChallenge(state,{...harvest,base:score.total});
}

function hasOpeningChoice(state){
  return state.mode==='play'&&!state.setup&&!state.setupProfiles&&
    state.initialSetup?.objects.some(o=>o.type==='deal'&&o.layout==='deck'&&o.reserve&&o.count===9);
}
function configureOpening(state,form){
  const mode=form.get('mode');
  if(!['standard','challenge'].includes(mode))throw new Error('请选择果丛的玩法');
  return {...state,groveOpeningMode:mode};
}
function afterOpening(state){
  delete state.groveChallenge;
  const mode=state.groveOpeningMode;
  delete state.groveOpeningMode;
  if(mode!=='challenge')return;
  const reserve=state.objects.find(o=>o.type==='deck'&&o.reserve&&o.cards.length===9);
  if(!reserve)throw new Error('食谱挑战需要原版的十八张牌和默认开局');
  // The reserve is part of the same shuffle, so drawing here keeps all 11 selected cards distinct.
  const recipeIds=Array.from({length:2},()=>takeDeckCard(reserve).assetId);
  state.groveChallenge={recipeIds,firstTurn:[]};
  if(!challengeRecipes(state).length)throw new Error('食谱挑战需要两张不同的原版食谱牌');
  reserve.name='本局不使用';
  reserve.locked=true;
}
function challengeToolbar(state){
  if(state.mode!=='play'||state.awaitingOpening)return '';
  const recipes=challengeRecipes(state);
  if(!recipes.length)return '';
  const target=recipes.reduce((sum,recipe)=>sum+recipe.target,0);
  return `<button class="grove-challenge-button" data-game-action="groveRecipes">食谱挑战 <span>目标 ${target} 分</span></button>`;
}
function act(state,action,value){
  const recipes=challengeRecipes(state);
  if(state.mode!=='play'||!recipes.length)throw new Error('请先开始食谱挑战');
  if(action==='grove-first-turn'&&recipes.some(r=>r.id===value&&r.rule==='first')){
    const recorded=new Set(Array.isArray(state.groveChallenge.firstTurn)?state.groveChallenge.firstTurn:[]);
    if(recorded.has(value))recorded.delete(value);else recorded.add(value);
    state.groveChallenge.firstTurn=[...recorded];
  }else if(action==='grove-settle'){
    const {total,won}=scoreChallenge(state);
    state.groveChallenge.result=total;
    return won?`挑战成功 · ${total} 分`:`未达目标 · ${total} 分`;
  }
}
export function snapCard(o){const turns=Math.round(o.rotation/90);o.rotation=((turns%4)+4)%4;const horizontal=o.rotation%2===1;o.rotation*=90;o.x=Math.round((o.x-(horizontal?0:40))/80)*80+(horizontal?0:40);o.y=Math.round((o.y-(horizontal?20:60))/80)*80+(horizontal?20:60);return o;}
export function grovePlacement(state,o){
  if(state.mode!=='play'||o.type!=='card'||!assetFor(state,o.assetId)?.cells)return null;
  const cards=state.objects.filter(c=>c.id!==o.id&&c.type==='card'&&assetFor(state,c.assetId)?.cells);
  const near=cards.filter(c=>{
    const p=pointOnObject(state,c,o.x,o.y),horizontal=Math.round((o.rotation-c.rotation)/90)%2!==0;
    return Math.abs(p.px)<p.w/2+(horizontal?CARD_H:CARD_W)/2&&Math.abs(p.py)<p.h/2+(horizontal?CARD_W:CARD_H)/2;
  }).sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y));
  if(!near.length&&!(o.x>390&&o.x<1020&&o.y<690))return null;
  // Preserve the orchard's lattice even when a saved or edited opening was moved.
  const anchor=near[0],aligned=anchor?snapCard({...anchor}):null;
  const dx=anchor?anchor.x-aligned.x:0,dy=anchor?anchor.y-aligned.y:0;
  const placement=snapCard({...o,x:o.x-dx,y:o.y-dy});
  placement.x+=dx;placement.y+=dy;
  return placement;
}
function tokenIcon(kind){
  return `<img class="grove-token-art" src="${tokenArtwork[kind]}" alt="" draggable="false">`;
}
function tokenBack({kind}){
  if(!Object.hasOwn(tokenArtwork,kind))return '';
  return `<span class="grove-token-art grove-token-back" role="img" aria-label="空白背面" style="--grove-token-mask:url('${assetUrl(tokenArtwork[kind])}')"></span>`;
}
export const grove={
  id:'grove',title:'果丛',subtitle:'GROVE',tagline:'九张牌，一座果园。',players:'1 人',duration:'10 分钟',
  description:'在小小的卡牌之间，种下一座层层交叠的果园。',create:createGroveSession,prepareSession:upgradeGrovePiles,
  dice:['orange','lemon','lime'].map(color=>({id:'grove-'+color,color,faces:GROVE_FACES,name:({orange:'橘子',lemon:'柠檬',lime:'酸橙'})[color]+'收获骰'})),
  tokens:[{kind:'squirrel',name:'松鼠',color:'#b86231',description:'终局扣 1 分，正交相邻的收获骰和小推车再各扣 1 分。'},{kind:'wheelbarrow',name:'小推车',color:'#7fa75e',description:'替换再次收获的 10 点骰子，代表 15 分。'}],
  tokenIcon,tokenBack,score:scoreTable,cardPlacement:grovePlacement,snapLabel:'果树格点吸附',grid:{size:80,x:0,y:20},
  hasOpeningChoice,openingFormHTML:groveOpeningForm,configureOpening,afterOpening,
  toolbar:challengeToolbar,views:['groveRecipes'],groveRecipes:state=>groveChallengeHTML(state,scoreChallenge(state)),act,
  zones:[{className:'deck-zone',label:'抽牌区',subtitle:'DRAW PILE'},{className:'orchard-zone',label:'种下你的第一片果园',subtitle:'THE GROVE'},{className:'staging-zone',label:'待打出的牌',subtitle:'拖入果园，自由叠放'},{className:'dice-zone',label:'收获骰子',subtitle:'FRUIT RESERVE'}],
  onDrop(state,o){
    const placement=grovePlacement(state,o);
    if(placement)Object.assign(o,{x:placement.x,y:placement.y,rotation:placement.rotation});
    else if(['die','token'].includes(o.type)){
      const target=treeAt(state,o.x,o.y);
      if(target)Object.assign(o,cellCenter(state,target));
    }
  },
  rules:{title:'九张牌，一座果园。',credit:'作者 Mark Tuck · 中文汉化 楚洋',pdf:'/assets/grove-original.pdf',image:'/assets/rules.webp',steps:[
    ['布置果园','18 张牌洗匀，取 9 张用于本局，另外 9 张备用。翻开首张作为起始果园，再抽两张放在待打区。'],
    ['叠放一张牌','可旋转 90° 或 180°。至少一个格子与果园重叠；重叠的水果须同色。空地可以盖住任意树，有骰子的空地被树覆盖时须与骰子同色。'],
    ['记录收获','首次同色重叠，放置骰子，点数等于两棵树的水果总数。再次覆盖增加新树的水果数量；超过 6 变为 10，再次收获可用小推车替换，计 15 分。'],
    ['补牌与结算','补充待打牌，直到用完本局 9 张。空地上的骰子不计分。松鼠允许一次不匹配覆盖，终局扣 1 分，每颗正交相邻的收获骰及小推车再各扣 1 分。'],
    ['食谱挑战','开局抽出两张食谱牌，再用另外九张牌种植。两张食谱上的数字相加即为目标分。最后加上食谱奖励与分数修正，达到目标即获胜。']
  ]}
};
