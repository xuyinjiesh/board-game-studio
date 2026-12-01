// Rules only: the UI projects this serializable run and submits the choices below.
const DIRS=['N','E','S','W'];
const STEPS={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
const DIRECTION={N:'北',E:'东',S:'南',W:'西'};
const MAX_HP=12, MAX_ATTACK=6, BAG_LIMIT=2;
const tileId=id=>`pp-${id}`;
const itemId=id=>`pp-item-${id}`;
const rotate=(dir,rot)=>DIRS[(DIRS.indexOf(dir)+rot)%4];
const opposite=dir=>rotate(dir,2);
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));

const battle=(enemy,level)=>({type:'battle',enemy,level,name:`火箭队 · ${enemy} Lv.${level}`,text:`火箭队带着 Lv.${level} 的${enemy}拦住了你。`});
const health=(text,hp)=>({type:'health',name:hp<0?'途中受伤':'找到药品',text,hp});
const wild={type:'wild',name:'野生宝可梦',text:'一只野生的宝可梦出现了！'};
const item={type:'item',name:'神秘物品',text:'找到了神秘物品。'};
// Physical card order, left-to-right/top-to-bottom in the supplied printout;
// each inner array is the three printed rows (3, 2, then 1 hour remaining).
const DEVS={
  'pp-liechi':[wild,item,battle('阿波怪',4)],
  'pp-ball':[battle('瓦斯蛋',4),health('皮卡丘被路上的石头绊倒了。',-1),item],
  'pp-magnet':[item,battle('铁甲犀',4),health('下雨了，皮卡丘不喜欢潮湿的天气。',-1)],
  'pp-potion':[battle('超音蝠',4),health('草丛里的烈雀突袭了皮卡丘。',-1),battle('双蛋瓦斯',6)],
  'pp-cut':[item,battle('引梦貘人',5),health('皮卡丘踩中了火箭队的陷阱。',-1)],
  'pp-dex':[health('皮卡丘吃了路旁的浆果，感觉不舒服。',-1),battle('阿波蛇',4),wild],
  'pp-flute':[battle('臭泥',4),wild,battle('喵喵',5)],
  'pp-sitrus':[health('你发现一瓶伤药，为皮卡丘治疗了伤势。',1),wild,battle('豪力',4)],
  'pp-uniform':[wild,{type:'boost',name:'经验糖果',text:'你找到了经验糖果。',hp:1,atk:1},battle('拉达',4)],
};
const ITEMS={
  'pp-item-liechi':{name:'荔枝果',atk:1},
  'pp-item-ball':{name:'精灵球'},
  'pp-item-magnet':{name:'磁铁',atk:1},
  'pp-item-potion':{name:'好伤药',hp:2},
  'pp-item-cut':{name:'秘技01-居合斩',atk:1},
  'pp-item-dex':{name:'图鉴'},
  'pp-item-flute':{name:'宝可梦之笛'},
  'pp-item-sitrus':{name:'文柚果',hp:1},
  'pp-item-uniform':{name:'火箭队制服'},
};
const POKEMON={
  'pp-blissey':{name:'幸福蛋',atk:0},
  'pp-abra':{name:'凯西',atk:1},
  'pp-charizard':{name:'喷火龙',atk:1},
  'pp-kangaskhan':{name:'袋兽',atk:2,hp:3},
  'pp-electrode':{name:'顽皮雷蛋',atk:1},
  'pp-lapras':{name:'拉普拉斯',atk:1},
};

function shuffled(cards,random){
  const copy=cards.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

export function createPocketRun(tiles,random=Math.random){
  const town=tiles.filter(t=>t.group==='town'&&t.id!==tileId('home')).map(t=>t.id);
  const safari=tiles.filter(t=>t.group==='safari'&&t.id!==tileId('entrance')).map(t=>t.id);
  const event=shuffled(Object.keys(DEVS),random),burned=event.shift();
  return {
    map:[{id:tileId('home'),x:0,y:0,rot:0}],current:0,pendingTile:null,
    decks:{town:shuffled(town,random),safari:shuffled(safari,random),event,pokemon:shuffled(Object.keys(POKEMON),random)},
    discards:{event:[burned],pokemon:[]},
    status:'playing',phase:'travel',time:3,hp:6,baseAttack:1,attack:1,egg:false,
    party:[],bag:[],used:{},event:null,lastEvent:null,lastDraw:null,selectedAttackItem:null,
    pendingItem:null,candidates:[],forecast:null,turn:newTurn(null),
    notice:'从家出发。先寻找野生狩猎区，再夺回波克比的蛋。',
  };
}

const hasItem=(run,id)=>run.bag.some(i=>i.id===itemId(id));
const hasPokemon=(run,id)=>run.party.some(p=>p.id===tileId(id));
const capacity=run=>hasItem(run,'ball')?2:1;
const currentTile=run=>run.map[run.current];
const getTile=(tiles,id)=>tiles.find(t=>t.id===id);
const portalTarget=run=>{
  const here=currentTile(run).id;
  const other=here===tileId('safari-gate')?'entrance':here===tileId('entrance')?'safari-gate':null;
  return other?run.map.findIndex(t=>t.id===tileId(other)):-1;
};
const tileName=(tiles,id)=>getTile(tiles,id)?.name||id;
const at=(run,x,y)=>run.map.findIndex(t=>t.x===x&&t.y===y);
const nextCoords=(entry,dir)=>[entry.x+STEPS[dir][0],entry.y+STEPS[dir][1]];
const neighbor=(run,entry,dir)=>at(run,...nextCoords(entry,dir));
const newTurn=(from,fled=false)=>({from,fled,completed:false,searched:false,shopped:false,dropped:[]});
const say=(run,message)=>{run.notice=[run.notice,message].filter(Boolean).join(' ');};

export function pocketStats(run){
  const companionAttack=run.party.reduce((n,p)=>n+(p.atk||0),0);
  const equipped=run.bag.find(i=>i.id===run.selectedAttackItem);
  const attack=clamp(run.baseAttack+companionAttack+(equipped?.atk||0)+(run.event?.bonus||0),1,MAX_ATTACK);
  const damage=run.event?.type==='battle'?clamp(run.event.level-attack,0,4):null;
  return {hp:run.hp,maxHp:MAX_HP,attack,maxAttack:MAX_ATTACK,damage,partyCapacity:capacity(run),bagCapacity:BAG_LIMIT};
}

function finishGame(run,status,message){
  run.status=status;run.phase='over';run.event=null;run.selectedAttackItem=null;
  say(run,message);
}

function changeHp(run,amount){
  const old=run.hp;
  run.hp=clamp(run.hp+amount,0,MAX_HP);
  if(run.hp===0)finishGame(run,'lost','皮卡丘失去了所有生命值，冒险失败。');
  return run.hp-old;
}

function drawDev(run,random,use){
  if(!run.decks.event.length){
    // Resolve the final draw in its printed hour, then advance only when another
    // draw is required. Item/forage draws share this clock but never read a row.
    run.time--;
    if(!run.time){finishGame(run,'lost','野生狩猎区已经关闭，没能及时归还波克比的蛋。');return null;}
    run.decks.event=shuffled(Object.keys(DEVS),random);
    run.discards.event=[run.decks.event.shift()];
    say(run,`时间推进：离关闭还剩 ${run.time} 小时。`);
  }
  const id=run.decks.event.shift();
  run.discards.event.push(id);
  run.lastDraw={id,use,time:run.time};
  return id;
}

function exits(run,tiles,entry){
  const tile=getTile(tiles,entry.id);
  const printed=(tile?.exits||[]).filter(dir=>dir!==tile.cutExit||hasItem(run,'cut'));
  return [...new Set([...printed.map(dir=>rotate(dir,entry.rot)),...(entry.breachExits||[])])];
}

function gateReservation(run){
  const gate=run.map.find(t=>t.id===tileId('safari-gate'));
  return gate&&!run.map.some(t=>t.id===tileId('entrance'))?nextCoords(gate,rotate('N',gate.rot)):null;
}

function freeRoom(run,entry,dir){
  const [x,y]=nextCoords(entry,dir),reserved=gateReservation(run);
  return at(run,x,y)<0&&!(reserved?.[0]===x&&reserved[1]===y);
}

function routes(run,tiles,idx){
  const entry=run.map[idx],group=getTile(tiles,entry.id)?.group;
  if(!group)return [];
  return exits(run,tiles,entry).flatMap(direction=>{
    const target=neighbor(run,entry,direction);
    if(target<0)return run.decks[group].length&&freeRoom(run,entry,direction)?[{direction,target,group}]:[];
    const next=run.map[target];
    return getTile(tiles,next.id)?.group===group&&exits(run,tiles,next).includes(opposite(direction))
      ?[{direction,target,group}]:[];
  });
}

function rotations(run,tiles,entry,edge){
  return [0,1,2,3].filter(rot=>exits(run,tiles,{...entry,rot}).includes(edge));
}

function breachDirections(run,tiles){
  const entry=currentTile(run),group=getTile(tiles,entry.id)?.group;
  if(!run.decks[group]?.length||routes(run,tiles,run.current).some(r=>r.target<0))return [];
  if(entry.id===tileId('safari-gate')&&!run.map.some(t=>t.id===tileId('entrance')))return [];
  return DIRS.filter(dir=>freeRoom(run,entry,dir));
}

function endTurn(run){
  if(run.turn.completed)return;
  run.turn.completed=true;
  const here=currentTile(run).id;
  if(!run.turn.fled&&(here===tileId('center')||here===tileId('orchard'))&&changeHp(run,1))say(run,'地点效果：回复 1 HP。');
  if(hasPokemon(run,'blissey')&&run.hp<6){changeHp(run,1);say(run,'幸福蛋回复 1 HP。');}
}

function resolveEvent(run,tiles){
  if(run.status!=='playing')return;
  const source=run.event?.source;
  run.event=null;run.selectedAttackItem=null;run.phase='travel';
  if(source==='delivery'){
    run.egg=false;
    finishGame(run,'won','你把波克比的蛋安全送回了大木博士的实验室！');
    return;
  }
  if(source==='egg'){run.egg=true;say(run,'找到了波克比的蛋！现在返回大木博士的实验室。');}
  if(source==='breach'){run.phase='breach';return;}
  const here=currentTile(run);
  if(here.breachPending&&breachDirections(run,tiles).length){
    run.event={...battle('豪力',3),id:null,time:run.time,source:'breach',name:'火箭队突袭 · 豪力 Lv.3'};
    run.phase='battle';say(run,'已没有可探索的出口。火箭队带着 Lv.3 的豪力来突袭！');
    return;
  }
  // A formerly blocked path may have been unlocked by finding Cut in this turn.
  delete here.breachPending;
  endTurn(run);
}

function drawEvent(run,tiles,random,source){
  const id=drawDev(run,random,'event');
  if(!id)return;
  const event={...DEVS[id][3-run.time],id,time:run.time,source};
  run.lastEvent={...event};run.event=event;
  say(run,event.text);
  if(event.type==='health'||event.type==='boost'){
    const delta=changeHp(run,event.hp);
    if(delta)say(run,`HP ${delta>0?'+':''}${delta}。`);
    if(event.atk){run.baseAttack++;say(run,'基础攻击力 +1。');}
    resolveEvent(run,tiles);
  }else run.phase=event.type==='battle'?'battle':'encounter';
}

function arrive(run,tiles,random,target,fresh=false){
  const from=run.current;
  run.current=target;run.pendingTile=null;run.turn=newTurn(from);
  const entry=currentTile(run);
  if(fresh&&breachDirections(run,tiles).length)entry.breachPending=true;
  say(run,`抵达${tileName(tiles,entry.id)}。`);
  drawEvent(run,tiles,random,'move');
}

function crossSafari(run,tiles,random,enter){
  let idx=run.map.findIndex(t=>t.id===tileId(enter?'entrance':'safari-gate'));
  const fresh=idx<0;
  if(fresh){
    // The PDF sets the Entrance aside. Link its roof to the Safari Zone roof;
    // if already covered by a tile, show it on the nearest open grid square.
    const gate=currentTile(run),dir=rotate('N',gate.rot),[gx,gy]=nextCoords(gate,dir);
    let x=gx,y=gy;
    for(let distance=1;at(run,x,y)>=0;distance++){
      let found=false;
      for(let dy=-distance;dy<=distance&&!found;dy++){
        const dx=distance-Math.abs(dy);
        for(const a of new Set([-dx,dx]))if(at(run,gx+a,gy+dy)<0){x=gx+a;y=gy+dy;found=true;break;}
      }
    }
    idx=run.map.length;
    run.map.push({id:tileId('entrance'),x,y,rot:gate.rot});
  }
  arrive(run,tiles,random,idx,fresh);
}

function flee(run,tiles,target,damage){
  say(run,`撤退至${tileName(tiles,run.map[target].id)}，不抽事件牌。`);
  if(damage)changeHp(run,-damage);
  if(run.status!=='playing')return;
  run.turn=newTurn(run.current,true);
  run.current=target;run.event=null;run.selectedAttackItem=null;run.phase='travel';
  endTurn(run);
}

function drawRecruits(run,tiles,count){
  run.candidates=run.decks.pokemon.splice(0,count).map(id=>({id,...POKEMON[id]}));
  if(run.candidates.length){run.phase='recruit';say(run,`遇到了${run.candidates.map(p=>p.name).join('、')}。`);}
  else{say(run,'宝可梦牌堆已空。');resolveEvent(run,tiles);}
}

function removePokemon(run,id){
  const [p]=run.party.splice(run.party.findIndex(member=>member.id===id),1);
  if(p.hp)changeHp(run,-p.hp);
  run.discards.pokemon.push(id);
  return p;
}

function recruit(run,tiles,value){
  if(value){
    const [id,replacement]=value.split(':');
    if(replacement)say(run,`${removePokemon(run,replacement).name}离开了队伍。`);
    if(run.status==='playing'){
      const pokemon=run.candidates.find(p=>p.id===id);
      run.party.push(pokemon);
      if(pokemon.hp)changeHp(run,pokemon.hp);
      say(run,`${pokemon.name}加入了队伍。`);
    }
  }
  run.discards.pokemon.push(...run.candidates.filter(p=>!run.party.includes(p)).map(p=>p.id));
  run.candidates=[];
  resolveEvent(run,tiles);
}

function offerItem(run,tiles,random){
  const id=drawDev(run,random,'item');
  if(!id)return;
  const iid=itemId(id.slice(3));
  if(run.bag.some(i=>i.id===iid)){say(run,`背包已经有${ITEMS[iid].name}。`);resolveEvent(run,tiles);return;}
  run.pendingItem={id:iid,...ITEMS[iid]};run.phase='item-offer';
  say(run,`发现${run.pendingItem.name}。`);
}

function removeItem(run,id){
  const [item]=run.bag.splice(run.bag.findIndex(i=>i.id===id),1);
  if(run.selectedAttackItem===id)run.selectedAttackItem=null;
  return item;
}

function dropItem(run,id){
  const item=removeItem(run,id);
  if(!run.turn.dropped.some(i=>i.id===id))run.turn.dropped.push(item);
  say(run,`${item.name}留在了此处。`);
}

function itemContinuation(run,tiles){
  if(run.party.length>capacity(run)){run.phase='trim-party';return;}
  resolveEvent(run,tiles);
}

function acquireItem(run,tiles,replace){
  const item=run.pendingItem;
  run.pendingItem=null;
  if(replace)dropItem(run,replace);
  const idx=run.turn.dropped.findIndex(i=>i.id===item.id);
  if(idx>=0)run.turn.dropped.splice(idx,1);
  run.bag.push(item);
  say(run,`获得${item.name}。`);
  if(item.id===itemId('ball')&&!item.used){item.used=true;drawRecruits(run,tiles,1);}
  else itemContinuation(run,tiles);
}

function knownTargets(run,tiles,max){
  const distances=new Map([[run.current,0]]);
  for(const [idx,distance] of distances){
    if(distance===max)continue;
    for(const {target} of routes(run,tiles,idx)){
      if(target>=0&&!distances.has(target))distances.set(target,distance+1);
    }
  }
  distances.delete(run.current);
  return [...distances];
}

const option=(action,value,label,shortLabel=label)=>({action,value,label,shortLabel});

export function pocketOptions(run,tiles){
  if(!run||run.status!=='playing')return [];
  if(run.phase==='place'){
    const tile=run.map[run.pendingTile],from=currentTile(run);
    const approach=DIRS.find(dir=>neighbor(run,from,dir)===run.pendingTile);
    return [option('place',null,`确认放置${tileName(tiles,tile.id)}`,'确认放置'),
      ...rotations(run,tiles,tile,opposite(approach)).filter(rot=>rot!==tile.rot)
        .map(rot=>option('rotate',rot,`调整方向至 ${rot*90}°`))];
  }
  if(run.phase==='encounter'){
    const actions=[option('skip',null,'略过')];
    if(run.event.type==='item')actions.unshift(option('draw-item',null,'查看物品'));
    if(run.event.type==='wild'&&run.decks.pokemon.length)actions.unshift(option('draw-pokemon',null,'查看野生宝可梦'));
    return actions;
  }
  if(run.phase==='item-offer'){
    const {name}=run.pendingItem;
    const take=run.bag.length<BAG_LIMIT?[option('take-item',null,`收下${name}`)]
      :run.bag.map(i=>option('take-item',i.id,`收下${name}，放下${i.name}`));
    return [...take,option('decline-item',null,`不拿${name}`)];
  }
  if(run.phase==='recruit'){
    const recruitOptions=run.candidates.flatMap(p=>run.party.length<capacity(run)?[option('recruit',p.id,`让${p.name}加入`)]
      :run.party.map(other=>option('recruit',`${p.id}:${other.id}`,`让${p.name}替换${other.name}`)));
    return [...recruitOptions,option('recruit',null,'不招募')];
  }
  if(run.phase==='trim-party')return run.party.map(p=>option('release',p.id,`让${p.name}离队`));
  if(run.phase==='reorder')return run.forecast.remaining.map(id=>option('order',id,`第 ${run.forecast.ordered.length+1} 张：${tileName(tiles,id)}`));
  if(run.phase==='breach')return breachDirections(run,tiles).map(dir=>option('open-breach',dir,`打通${DIRECTION[dir]}侧的围栏`));
  if(run.phase==='battle'){
    const breach=run.event.source==='breach',damage=pocketStats(run).damage;
    const actions=[option('fight',null,`迎战（-${damage} HP）`,'迎战')];
    for(const i of run.bag.filter(i=>i.atk)){
      if(i.id!==run.selectedAttackItem)actions.push(option('equip',i.id,`使用${i.name}（攻击 +${i.atk}）`));
    }
    if(run.selectedAttackItem)actions.push(option('equip',null,'不使用攻击道具'));
    if(!breach&&hasItem(run,'uniform'))actions.push(option('use-item',itemId('uniform'),'使用火箭队制服避战'));
    if(hasPokemon(run,'electrode'))actions.push(option('explode',null,'顽皮雷蛋：自爆（离队）'));
    if(hasPokemon(run,'charizard')&&!run.used.charizard)actions.push(option('fire',null,'喷火龙：攻击强化（限一次）'));
    if(!breach){
      if(run.turn.from!==null&&hasItem(run,'flute'))actions.push(option('use-item',itemId('flute'),'吹笛并安全返回上一地点'));
      const known=routes(run,tiles,run.current).filter(r=>r.target>=0),portal=portalTarget(run);
      if(portal>=0)known.push({target:portal});
      for(const {direction,target} of known){
        actions.push({...option('flee',target,`撤退至${tileName(tiles,run.map[target].id)}（-1 HP）`,'撤退'),direction,target});
      }
    }
    return actions;
  }
  if(run.phase!=='travel')return [];
  const here=currentTile(run),group=getTile(tiles,here.id)?.group;
  const actions=routes(run,tiles,run.current).map(({direction,target})=>{
    const caption=target<0?`向${DIRECTION[direction]}探索`:`前往${tileName(tiles,run.map[target].id)}`;
    return {...option('move',direction,caption,target<0?caption:`向${DIRECTION[direction]}`),direction,target};
  });
  if(here.id===tileId('safari-gate')&&getTile(tiles,tileId('entrance')))actions.push(option('enter-safari',null,'由入口进入野生公园'));
  if(here.id===tileId('entrance'))actions.push(option('exit-safari',null,'离开野生公园，返回城镇'));
  if(run.turn.completed&&!run.turn.fled&&!run.turn.searched){
    if(here.id===tileId('shop')&&!run.turn.shopped)actions.push(option('shop',null,'在商店查看物品'));
    if(here.id===tileId('hideout')&&!run.egg)actions.push(option('egg',null,'在基地寻找波克比的蛋'));
    if(here.id===tileId('lab')&&run.egg)actions.push(option('deliver',null,'归还波克比的蛋'));
  }
  if(run.turn.completed&&!run.turn.searched)actions.push(option('forage',null,'寻找树果（+3 HP，消耗一张事件牌）','寻找树果'));
  for(const i of run.bag){
    if(i.hp&&run.hp<MAX_HP)actions.push(option('use-item',i.id,`使用${i.name}（+${i.hp} HP）`));
    if(i.id===itemId('dex')&&run.decks.pokemon.length)actions.push(option('use-item',i.id,'使用图鉴，查看最多两只野生宝可梦'));
    actions.push(option('drop-item',i.id,`放下${i.name}`));
  }
  for(const i of run.turn.dropped)actions.push(option('pick-up',i.id,`查看地上的${i.name}`));
  if(group&&hasPokemon(run,'abra')&&!run.used.abra){
    if(run.decks[group].length>1)actions.push(option('forecast',null,'凯西：查看并排序接下来三块地图'));
    for(const [target,steps] of knownTargets(run,tiles,3)){
      if(steps===3)actions.push(option('teleport',target,`凯西：传送至${tileName(tiles,run.map[target].id)}`));
    }
  }
  if(hasPokemon(run,'charizard')&&!run.used.charizard){
    for(const [target,steps] of knownTargets(run,tiles,3))actions.push(option('fly',target,`喷火龙：飞往${tileName(tiles,run.map[target].id)}（${steps} 格）`));
  }
  if(hasPokemon(run,'lapras')&&[tileId('port'),tileId('coast')].includes(here.id)){
    const destination=tileId(here.id===tileId('port')?'coast':'port'),target=run.map.findIndex(t=>t.id===destination);
    if(target>=0)actions.push(option('surf',target,`拉普拉斯：冲浪去${tileName(tiles,destination)}`));
  }
  return actions;
}

export function applyPocketAction(run,tiles,action,value=null,random=Math.random){
  const choice=pocketOptions(run,tiles).find(o=>o.action===action&&o.value===value);
  if(!choice)return null;
  run.notice='';
  switch(action){
    case 'move':{
      if(choice.target>=0){arrive(run,tiles,random,choice.target);break;}
      const entry=currentTile(run),group=getTile(tiles,entry.id).group;
      const id=run.decks[group].shift(),[x,y]=nextCoords(entry,value);
      const tile={id,x,y,rot:0};
      tile.rot=rotations(run,tiles,tile,opposite(value))[0];
      run.pendingTile=run.map.push(tile)-1;run.phase='place';
      say(run,`发现${tileName(tiles,id)}，将道路与来路接通。`);
      break;
    }
    case 'rotate':run.map[run.pendingTile].rot=value;break;
    case 'place':arrive(run,tiles,random,run.pendingTile,true);break;
    case 'enter-safari':crossSafari(run,tiles,random,true);break;
    case 'exit-safari':crossSafari(run,tiles,random,false);break;
    case 'fight':{
      const {damage}=pocketStats(run);
      say(run,damage?`与${run.event.enemy}交战，失去 ${damage} HP。`:`击退了${run.event.enemy}，未受伤。`);
      // The card gives no numeric shelf life; treat Liechi as a consumable
      // boost for the first battle it is actually used to fight.
      if(run.selectedAttackItem===itemId('liechi')){removeItem(run,run.selectedAttackItem);say(run,'荔枝果已消耗。');}
      if(damage)changeHp(run,-damage);
      resolveEvent(run,tiles);
      break;
    }
    case 'equip':run.selectedAttackItem=value;break;
    case 'flee':say(run,'撤退时受到攻击（-1 HP）。');flee(run,tiles,value,1);break;
    case 'skip':resolveEvent(run,tiles);break;
    case 'shop':run.turn.shopped=true;offerItem(run,tiles,random);break;
    case 'draw-item':offerItem(run,tiles,random);break;
    case 'draw-pokemon':drawRecruits(run,tiles,1);break;
    case 'take-item':acquireItem(run,tiles,value);break;
    case 'decline-item':run.pendingItem=null;resolveEvent(run,tiles);break;
    case 'pick-up':run.pendingItem=run.turn.dropped.find(i=>i.id===value);run.phase='item-offer';break;
    case 'drop-item':dropItem(run,value);itemContinuation(run,tiles);break;
    case 'recruit':recruit(run,tiles,value);break;
    case 'release':say(run,`${removePokemon(run,value).name}离开了队伍。`);itemContinuation(run,tiles);break;
    case 'use-item':{
      const i=removeItem(run,value);
      say(run,`使用${i.name}。`);
      if(i.hp){changeHp(run,i.hp);break;}
      if(value===itemId('flute'))flee(run,tiles,run.turn.from,0);
      if(value===itemId('uniform'))resolveEvent(run,tiles);
      if(value===itemId('dex'))drawRecruits(run,tiles,2);
      break;
    }
    case 'open-breach':{
      const tile=currentTile(run);
      tile.breachExits=[...(tile.breachExits||[]),value];
      delete tile.breachPending;
      run.phase='travel';endTurn(run);
      say(run,`${DIRECTION[value]}侧的围栏已打通。`);
      break;
    }
    case 'forage':{
      run.turn.searched=true;
      if(drawDev(run,random,'forage')){changeHp(run,3);say(run,'找到了树果，最多回复 3 HP。');}
      break;
    }
    case 'egg':drawEvent(run,tiles,random,'egg');break;
    case 'deliver':drawEvent(run,tiles,random,'delivery');break;
    case 'explode':removePokemon(run,tileId('electrode'));say(run,'顽皮雷蛋自爆并离队，与对手同归于尽。');resolveEvent(run,tiles);break;
    // Charizard's two printed choices share a single use; the attack choice
    // adds +3 to the current battle on top of its normal party bonus.
    case 'fire':run.used.charizard=true;run.event.bonus=3;say(run,'喷火龙为这场战斗提供 3 点额外攻击。');break;
    case 'teleport':run.used.abra=true;arrive(run,tiles,random,value);break;
    case 'fly':run.used.charizard=true;arrive(run,tiles,random,value);break;
    case 'surf':arrive(run,tiles,random,value);break;
    case 'forecast':{
      const group=getTile(tiles,currentTile(run).id).group;
      run.used.abra=true;
      run.forecast={group,remaining:run.decks[group].slice(0,3),ordered:[]};run.phase='reorder';
      say(run,'按希望抽出的顺序选择地图。');
      break;
    }
    case 'order':{
      const {group,remaining,ordered}=run.forecast;
      remaining.splice(remaining.indexOf(value),1);ordered.push(value);
      if(!remaining.length){
        run.decks[group].splice(0,ordered.length,...ordered);run.forecast=null;run.phase='travel';
        say(run,'凯西已重新排列地图牌。');
      }
      break;
    }
  }
  run.attack=pocketStats(run).attack;
  if(!run.notice)run.notice=choice.label;
  return run.notice;
}
