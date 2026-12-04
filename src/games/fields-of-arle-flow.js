import {dimensions} from '../model.js';

export const arlePlayers=[{name:'红方',color:'#ad443d'},{name:'黄方',color:'#edbe42'}];
const summer=[['fisherman','渔夫'],['grocer','杂货商'],['weaver','毛织工'],['colonist','殖民者'],['peat-cutter','泥碳工'],['dike-builder','堤坝修筑者'],['clay-worker','黏土工'],['farmer','农夫'],['forester','护林人'],['woodcutter','伐木工'],['master','工匠'],['carpenter','木匠'],['builder','建筑师'],['warden','看守'],['laborer','劳工']];
const winter=[['peat-boatman','泥碳船夫'],['tanner','制革工'],['weaver','亚麻纺织工'],['butcher','屠夫'],['cattle-trader','牲畜商人'],['grocer','杂货商'],['merchant','建材商人'],['potter','制陶工'],['baker','面包师'],['wood-trader','木材商人'],['master','工匠'],['wainwright','马车工匠'],['carpenter','木匠'],['dike-warden','堤坝看守'],['laborer','劳工']];
export const actions=[summer,winter].flatMap((list,season)=>list.map(([key,name],i)=>({id:`${season===0?'summer':'winter'}-${key}`,name,season,index:i})));
export const seasonFor=halfYear=>(halfYear+1)%2;
export const seasonNames=['夏秋','冬春'];
export const months=[['七月','八月','九月','十月'],['一月','二月','三月','四月']];
export const inventorySteps=[
  [['卸车','把车辆上已加工的货物移入库存；旅行地块翻面，从下往上接到旅行经验轨。'],['挤奶','每 2／5／8 只羊给 1／2／3 食物，每 1／3／5 头牛另给 1／2／3 食物。'],['收获','每块谷物田、亚麻田和森林各产出 1 对应资源；公园不产木材。'],['供养','每人支付 3 食物和 2 燃料。食物不足依次用谷物、牲畜补；燃料先用泥炭，再用木材或加工木。每缺 1 单位，在计分表的「供养短缺」扣 2 分。']],
  [['卸车','把车辆上已加工的货物移入库存；旅行地块翻面，从下往上接到旅行经验轨。'],['繁殖','畜栏正好 2 只同类动物时添 1 只；畜舍有 2、3、5 只时添 1 只，有 4 只时添 2 只。双畜栏分开算。'],['剪毛','有 1／4／6 只羊时分别获得 1／2／3 羊毛，新生的羊也计入。'],['供养','每人支付 3 食物。食物不足依次用谷物、牲畜补；每缺 1 单位，在计分表的「供养短缺」扣 2 分。']]
];
export const scoreCategories=[['materials','织物、衣物和加工建材'],['barn','仓库设备'],['travel','旅行经验'],['tools','工具'],['goods','货物轨（含仓储加成）'],['home','家园版图（已减沼泽、滩涂）'],['animals','牲畜'],['bottlenecks','供养短缺']];
export const goods=[
  {id:'food-a',name:'食物①',glyph:'食',color:'#357b9c'},{id:'food-b',name:'食物②',glyph:'食',color:'#357b9c'},
  {id:'grain',name:'谷物',glyph:'谷',color:'#b37b33'},{id:'flax',name:'亚麻',glyph:'麻',color:'#528736'},
  {id:'hide',name:'生皮',glyph:'皮',color:'#906241'},{id:'wool',name:'羊毛',glyph:'毛',color:'#75627b'}
];
export const tools=[
  {id:'fish-traps',name:'捕鱼笼',values:[2,3,4,5,6]}, {id:'fleshing-beams',name:'刮皮架',values:[3,5,6]},
  {id:'looms',name:'织机',values:[2,3,4,5]}, {id:'slaughtering-tables',name:'屠宰台',values:[2,3,4]},
  {id:'spades',name:'泥炭铲',values:[3,5,7]}, {id:'shovels',name:'铲子',values:[3,4,5,6]},
  {id:'pottery-wheels',name:'陶轮',values:[2,3,4]}, {id:'ovens',name:'烤炉',values:[1,2,3,4]},
  {id:'axes',name:'斧头',values:[3,4,5,6]}, {id:'workbenches',name:'工作台',values:[2,3,4]}
];

// Measured on the upright source boards. Normalized coordinates keep the printed tracks aligned in authored layouts.
const actionUV=points=>points.map(([x,y])=>[x/1435,y/2920]);
export const mapLocations={
  actionPoints:[
    actionUV([[620,68],[625,255],[625,444],[627,635],[627,822],[627,1023],[627,1214],[627,1400],[627,1588],[627,1777],[627,1964],[629,2145],[827,2145],[827,2326],[627,2497]]),
    actionUV([[1373,68],[1373,254],[1373,444],[1373,633],[1373,822],[1373,1023],[1373,1212],[1373,1400],[1373,1588],[1373,1777],[1373,1964],[1178,2145],[1373,2145],[1178,2326],[1373,2497]])
  ],
  actionRadius:[.061,.026],
  halfYears:actionUV([[967,2509],[1020,2552],[967,2595],[1020,2638],[967,2681],[1020,2724],[967,2767],[1020,2810],[967,2853]]),
  months:[actionUV([616,706,794,880].map(x=>[x,2772])),actionUV([1103,1192,1280,1368].map(x=>[x,2772]))],
  first:[.686,.828], parked:[.735,.872],
  toolRows:[
    [[894,952,1011,1071,1131],94],[[1010,1075,1139],280],[[945,1011,1073,1137],468],[[1013,1079,1143],662],
    [[927,989,1055],848],[[920,984,1046,1111],1162],[[1016,1080,1142],1426],[[964,1028,1091,1156],1613],
    [[929,994,1057,1120],1805],[[957,1021,1086],1984]
  ].map(([xs,y])=>actionUV(xs.map(x=>[x,y]))),
  goods:[2288,2085,1876,1672,1468,1266,1063,909,807,706,604,500,399,294,192,87].map(y=>[1561/1723,y/2434]),
};
export const objectFor=(s,role,seat)=>s.objects.find(o=>o.arleRole===role&&(seat===undefined||o.arleSeat===seat));
export function boardPoint(s,b,u,v){
  const {w,h}=dimensions(s,b),a=b.rotation*Math.PI/180,dx=(u-.5)*w,dy=(v-.5)*h;
  return {x:b.x+dx*Math.cos(a)-dy*Math.sin(a),y:b.y+dx*Math.sin(a)+dy*Math.cos(a)};
}
export function boardUV(s,b,o){
  const {w,h}=dimensions(s,b),a=b.rotation*Math.PI/180,dx=o.x-b.x,dy=o.y-b.y;
  return [.5+(dx*Math.cos(a)+dy*Math.sin(a))/w,.5+(-dx*Math.sin(a)+dy*Math.cos(a))/h];
}
const locate=(s,o,b,uv)=>{if(o&&b)Object.assign(o,boardPoint(s,b,...uv));};
export const actionPoint=a=>mapLocations.actionPoints[a.season][a.index];
export function roundFor(s){
  const marker=objectFor(s,'round'),round=marker?.arleRound;
  if(marker?.type!=='token'||!Number.isInteger(marker.value)||marker.value<1||marker.value>9||!round||![1,2].includes(round.players)||!Number.isInteger(round.first)||round.first<0||round.first>=round.players||!Array.isArray(round.moves)||round.moves.length>round.players*4||!round.moves.every(id=>id===null||actions.some(a=>a.id===id))||!Number.isInteger(round.checked)||round.checked<0||round.checked>4||typeof round.done!=='boolean'||!Array.isArray(round.scores))return null;
  return {marker,round,halfYear:marker.value,season:seasonFor(marker.value)};
}
export function nextFirst(ctx){
  const {round,season}=ctx;
  if(round.players===1)return 0;
  const cross=round.moves.findIndex(id=>id!==null&&actions.find(a=>a.id===id).season!==season);
  return (round.first+1+(cross<0?0:cross))%2;
}
export function phaseFor({round}){
  return round.done?'done':round.moves.length<round.players*4?'work':'inventory';
}
export const currentSeat=({round})=>(round.first+round.moves.length)%round.players;
export const currentMonth=({round})=>Math.floor(round.moves.length/round.players);
const workerTurn=(round,{arleSeat:seat,arleIndex:month})=>month*round.players+(seat+round.players-round.first)%round.players;
function placeWorker(s,ctx,worker){
  const {round,season}=ctx,board=objectFor(s,'action-board'),seat=worker.arleSeat,month=worker.arleIndex;
  const move=round.moves[workerTurn(round,worker)],slot=actions.find(a=>a.id===move);
  if(slot)locate(s,worker,board,actionPoint(slot));
  else if(move===null){const [x,y]=mapLocations.parked;locate(s,worker,board,[x+(round.players===2?(seat-.5)*.024:0),y+month*.03]);}
  else if(mapLocations.months[season][month]){const [x,y]=mapLocations.months[season][month];locate(s,worker,board,[x,y+(round.players===2?(seat===round.first?-.010:.010):0)]);}
}
export function syncRound(s){
  const ctx=roundFor(s);if(!ctx)return;
  const board=objectFor(s,'action-board');
  locate(s,ctx.marker,board,mapLocations.halfYears[ctx.halfYear-1]);
  const first=objectFor(s,'first');
  if(first){const seat=phaseFor(ctx)==='done'?nextFirst(ctx):ctx.round.first;first.color=arlePlayers[seat].color;first.name=`先手 · ${arlePlayers[seat].name}`;locate(s,first,board,mapLocations.first);}
  s.objects.filter(o=>o.arleRole==='worker'&&Number.isInteger(o.arleSeat)&&o.arleSeat>=0&&o.arleSeat<ctx.round.players&&Number.isInteger(o.arleIndex)&&o.arleIndex>=0&&o.arleIndex<4).forEach(o=>placeWorker(s,ctx,o));
}
export function placementError(ctx,id,turn=ctx.round.moves.length){
  const {round,season}=ctx,phase=phaseFor(ctx);
  const moving=typeof round.moves[turn]==='string';
  if(moving?(phase==='done'||round.checked>0):(phase!=='work'||turn!==round.moves.length))return '当前不是工人行动阶段。';
  if(id===null)return '';
  const action=actions.find(a=>a.id===id);
  if(!action)return '没有这个行动格。';
  if(round.moves.some((move,i)=>i!==turn&&move===id))return '此行动格已被占用；使用「短工」模仿时请占短工格。';
  if(action.season!==season){
    if(round.players===1)return '单人局不能使用跨季行动。';
    if(round.moves.some((move,i)=>i!==turn&&move!==null&&actions.find(a=>a.id===move).season!==season))return '本半年已使用过跨季行动。';
  }
  return '';
}
export function placeArleWorker(s,id){
  const ctx=roundFor(s);if(!ctx)throw new Error('缺少有效的半年标记，请恢复开局。');
  const error=placementError(ctx,id);if(error)throw new Error(error);
  const worker=s.objects.find(o=>o.arleRole==='worker'&&o.arleSeat===currentSeat(ctx)&&o.arleIndex===currentMonth(ctx));
  if(!worker||worker.locked||!objectFor(s,'action-board'))throw new Error('缺少行动版图或当前工人不可用，请恢复开局。');
  const name=arlePlayers[currentSeat(ctx)].name;
  ctx.round.moves.push(id);syncRound(s);
  if(id===null)return `${name}跳过此次行动。`;
  const slot=actions.find(a=>a.id===id);
  return `${name}已派工至${slot.name}，请按版图结算；可用撤销收回。`;
}
export function finishArleSeason(s){
  const ctx=roundFor(s);
  if(!ctx||phaseFor(ctx)!=='inventory'||ctx.round.checked!==4)throw new Error('请在工人行动完成后确认四项季末盘点。');
  if(ctx.halfYear===9){ctx.round.done=true;syncRound(s);return '第 9 半年已结束，请打开计分表结算。';}
  ctx.round.first=nextFirst(ctx);ctx.round.moves=[];ctx.round.checked=0;ctx.marker.value++;syncRound(s);
  return `进入第 ${ctx.marker.value} 半年 · ${seasonNames[seasonFor(ctx.marker.value)]}。`;
}
function trackFor(s,o){
  if(o.arleRole==='good'){
    const index=goods.findIndex(g=>g.id===o.arleKey),board=objectFor(s,'home-board',o.arleSeat);
    return index<0||!board?null:{board,values:mapLocations.goods.map((_,i)=>i),points:mapLocations.goods,radius:.047};
  }
  if(o.arleRole==='tool'){
    const index=tools.findIndex(t=>t.id===o.arleKey),board=objectFor(s,'action-board');
    return index<0||!board?null:{board,values:tools[index].values,points:mapLocations.toolRows[index],radius:.023};
  }
  return null;
}
export function syncArleTrack(s,o){
  const t=trackFor(s,o),index=t?.values.indexOf(o.value);
  if(!(index>=0))return;
  const [u,v]=t.points[index];
  if(o.arleRole==='good'){
    const markers=s.objects.filter(other=>other.type==='token'&&other.arleRole==='good'&&other.arleSeat===o.arleSeat&&other.value===o.value&&goods.some(g=>g.id===other.arleKey))
      .sort((a,b)=>goods.findIndex(g=>g.id===a.arleKey)-goods.findIndex(g=>g.id===b.arleKey));
    const {h}=dimensions(s,t.board);
    const above=t.points[index+1]?.[1]??-v,below=t.points[index-1]?.[1]??2-v;
    const gap=Math.min(v-above,below-v)*h;
    const markerHeight=Math.max(...markers.map(marker=>dimensions(s,marker).h));
    const span=Math.max(gap-markerHeight,gap/4);
    const spacing=Math.min(markerHeight+2,span/Math.max(1,markers.length-1));
    const offset=(markers.indexOf(o)-(markers.length-1)/2)*spacing/h;
    locate(s,o,t.board,[u,v+offset]);
    return;
  }
  const shared=o.arleRole==='tool'&&s.objects.some(other=>other.type==='token'&&other.arleRole==='tool'&&other.arleKey===o.arleKey&&other.arleSeat===1-o.arleSeat&&other.value===o.value);
  locate(s,o,t.board,[u+(shared?(o.arleSeat===1?.014:-.014):0),v]);
}
export function syncArleTools(s,key){
  for(const o of s.objects??[]){
    if(o.type!=='token'||o.arleRole!=='tool'||(key!==undefined&&key!==o.arleKey))continue;
    syncArleTrack(s,o);
  }
}
export function syncArleGoods(s,seat){
  for(const o of s.objects??[]){
    if(o.type==='token'&&o.arleRole==='good'&&(seat===undefined||o.arleSeat===seat))syncArleTrack(s,o);
  }
}
function syncChangedTrack(s,o){
  if(o.arleRole==='tool')syncArleTools(s,o.arleKey);
  else syncArleGoods(s,o.arleSeat);
}
export function adjustArleToken(s,o,delta){
  const t=trackFor(s,o);
  if(t){
    const index=Math.max(0,t.values.indexOf(o.value));
    o.value=t.values[Math.max(0,Math.min(t.values.length-1,index+Math.sign(delta)))];
    syncChangedTrack(s,o);
  }else if(o.arleRole!=='round'&&Number.isFinite(o.value))o.value=Math.max(-999,Math.min(999,o.value+delta));
}
export function dropArleGroup(s,ids){
  if(s.mode!=='play')return;
  const moved=new Set(ids),ctx=roundFor(s);
  for(const o of s.objects.filter(o=>moved.has(o.id)&&o.type==='token')){
    if(o.arleRole==='worker'&&ctx)placeWorker(s,ctx,o);
    else if(['good','tool'].includes(o.arleRole))syncArleTrack(s,o);
  }
}
export function dropArleToken(s,o){
  if(s.mode!=='play')return;
  const ctx=roundFor(s),board=objectFor(s,'action-board');
  if(o.arleRole==='worker'&&ctx&&board){
    const {round}=ctx,turn=workerTurn(round,o),move=round.moves[turn];
    const [u,v]=boardUV(s,board,o),[dx,dy]=mapLocations.actionRadius;
    const slot=actions.find(a=>{const [x,y]=actionPoint(a);return Math.abs(u-x)<dx&&Math.abs(v-y)<dy;});
    let message;
    if(slot&&slot.id!==move&&(typeof move==='string'||(currentSeat(ctx)===o.arleSeat&&currentMonth(ctx)===o.arleIndex))){
      message=placementError(ctx,slot.id,turn);
      if(!message){
        if(move===undefined)return placeArleWorker(s,slot.id);
        round.moves[turn]=slot.id;
        message=`${arlePlayers[o.arleSeat].name}已改派至${slot.name}，请手动调整行动结算。`;
      }
    }
    placeWorker(s,ctx,o);return message;
  }
  if(['round','first'].includes(o.arleRole)){syncRound(s);return;}
  const t=trackFor(s,o);
  if(t){
    const [u,v]=boardUV(s,t.board,o);
    const good=o.arleRole==='good';
    const near=t.points.map(([x,y],i)=>({distance:good?Math.abs(v-y):Math.hypot(u-x,v-y),i})).sort((a,b)=>a.distance-b.distance)[0];
    if(near.distance<=t.radius&&(!good||(v>=0&&v<=1&&Math.abs(u-t.points[near.i][0])<=.075)))o.value=t.values[near.i];
    syncChangedTrack(s,o);
  }
}
