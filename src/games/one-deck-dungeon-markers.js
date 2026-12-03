import {assetFor,baseObject} from '../model.js';

export const dungeonPotionX=884;
// Separate piles of loose physical markers. A marker outside its supply is in use.
const supplies={
  'wounds-1':{x:47,size:12,at:[530,511],columns:5},
  potion:{x:83,size:6,at:[dungeonPotionX,517],columns:5},
  'poison-1':{x:119,size:8,at:[724,549],columns:4},
  stairs:{x:155,size:2,at:[1291,489],columns:1},
  boss:{x:191,size:12,at:[513,351],columns:5}
};
const stockTop=481,stockStep=4;
const artId=key=>`odd-marker-${key}`;
const pieces=(s,key)=>s.objects.filter(o=>o.type==='token'&&o.assetId===artId(key));
function inSupply(o,key){
  const {x,size}=supplies[key];
  return Math.abs(o.x-x)<=14&&o.y>=stockTop-13&&o.y<=stockTop+(size-1)*stockStep+13;
}
const inUse=(s,key)=>pieces(s,key).filter(o=>!inSupply(o,key));
const supplyPosition=(key,i)=>({x:supplies[key].x,y:stockTop+i*stockStep});
function makeMarker(s,key,p){
  const asset=assetFor(s,artId(key));
  return {...baseObject('token',p.x,p.y,31),kind:'custom',name:asset.name,assetId:asset.id,
    width:Math.max(20,Math.round(asset.width/asset.height*24)),height:24,faceUp:true,setupFace:'fixed'};
}

export function addDungeonMarkerSupplies(s,poison){
  for(const [key,{size}] of Object.entries(supplies)){
    if(key==='poison-1'&&!poison)continue;
    for(let i=0;i<size;i++)s.objects.push(makeMarker(s,key,supplyPosition(key,i)));
  }
}

export const dungeonMarkerCount=(s,key)=>inUse(s,key).length;
export const stairsMarkerPosition=(stairs,i)=>({x:stairs.x-stairs.width/2-17,y:stairs.y-18+i*24});
export function setDungeonMarkerCount(s,key,count){
  const {at:[x,y],columns,size}=supplies[key],placed=inUse(s,key),stock=pieces(s,key).filter(o=>inSupply(o,key));
  const stairs=key==='stairs'&&s.objects.find(o=>o.type==='deck'&&o.oddRole==='stairs');
  for(let i=placed.length;i<count;i++){
    const spot=stairs?stairsMarkerPosition(stairs,i):{x:x+(i%columns)*25,y:y+Math.floor(i/columns)*9};
    const spare=stock.pop();
    if(spare)Object.assign(spare,spot);
    else s.objects.push(makeMarker(s,key,spot));
  }
  for(const [i,o] of placed.slice(count).entries()){
    Object.assign(o,supplyPosition(key,Math.min(size-1,stock.length+i)));
  }
}
export function addDungeonPotions(s){
  const count=dungeonMarkerCount(s,'potion');
  if(count<supplies.potion.size)setDungeonMarkerCount(s,'potion',count+1);
}
