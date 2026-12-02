import {dimensions} from '../model.js';
import {maps,tracks} from './tin-realm-data.js';

// Centers are normalized to the cropped card faces in the PnP manifest.
// The enemy's unprinted zero is the parking spot directly below 1.
const column=(x,ys)=>ys.map(y=>[x,y]);
const lifeRows=[.7156,.5957,.4759,.3539,.234];
const life=[.759,.4978,.2336].flatMap(x=>column(x,lifeRows));
const energyRows=[.8594,.7396,.6197,.4977,.3778,.258];
const favorRows=[.7134,.5936,.4715,.3517,.2296];
const enemyRows=[.886,.764,.6441,.5243];
const scales={
  health:{asset:0,points:life},
  poison:{asset:0,points:life},
  energy:{asset:1,points:[[.4567,.9444],...column(.4567,energyRows),[.4567,.1359],...column(.2696,energyRows)]},
  food:{asset:1,points:column(.7535,[.8485,...energyRows.slice(1)])},
  favor:{asset:2,points:[[.7599,.842],...[.7599,.4987,.2345].flatMap(x=>column(x,favorRows))]},
  day:{asset:3,first:1,points:[[.2285,.4088],[.2048,.2693],[.3117,.1538],[.4957,.1059],[.6798,.1538],[.7837,.2693],[.7659,.4088]]},
  enemy:{asset:3,points:[[.7481,.95],...[.7481,.5017,.2493].flatMap(x=>column(x,enemyRows))]}
};

// The route runs from the start card to the finish card. Within each face the
// points follow the printed path, not screen left-to-right order.
const routeFaces=[
  {front:[[.5572,.1514],[.1623,.341],[.7086,.7834]],back:[[.5581,.1514],[.1692,.341],[.1959,.7115],[.7184,.7834]]},
  {front:[[.2578,.7965],[.3973,.4282],[.611,.1601]],back:[[.2578,.7965],[.7417,.8379],[.3973,.4282],[.611,.1601]]},
  {front:[[.3681,.1776],[.3235,.657],[.7213,.8705]],back:[[.3642,.1776],[.6729,.4216],[.3226,.657],[.7204,.8705]]},
  {front:[[.4948,.6616],[.6818,.3957],[.7442,.1059]],back:[[.5017,.6616],[.7748,.8359],[.6916,.3957],[.751,.1059]]}
];
const faceFor=(faces,card)=>card?.faceUp===false?faces.back:faces.front;
const surfaces=(s,id)=>s.objects.filter(o=>['card','board'].includes(o.type)&&o.assetId===id).sort((a,b)=>b.z-a.z);

function markerTrack(s,kind){
  const key=typeof kind==='string'&&kind.startsWith('tr-')?kind.slice(3):'';
  if(key==='route'){
    let count=0;
    const sections=maps.flatMap((asset,index)=>{
      const copies=surfaces(s,asset.id),faces=routeFaces[index],first=count;
      count+=faceFor(faces,copies[0]).length;
      return copies.map(card=>({card,first,points:faceFor(faces,card)}));
    });
    return {first:0,last:count-1,sections,radius:.15};
  }
  if(!Object.hasOwn(scales,key))return null;
  const {asset,first=0,points}=scales[key];
  return {first,last:first+points.length-1,radius:.14,
    sections:surfaces(s,tracks[asset].id).filter(o=>o.faceUp!==false).map(card=>({card,first,points}))};
}
function toTable(card,{w,h},[x,y]){
  const dx=(x-.5)*w,dy=(y-.5)*h,angle=card.rotation*Math.PI/180;
  return {x:card.x+dx*Math.cos(angle)-dy*Math.sin(angle),y:card.y+dx*Math.sin(angle)+dy*Math.cos(angle)};
}
function pointForValue(s,track,value,near){
  let best;
  for(const {card,first,points} of track?.sections||[]){
    const xy=points[value-first];
    if(!xy)continue;
    const point=toTable(card,dimensions(s,card),xy);
    if(!near)return point;
    const distance=Math.hypot(point.x-near.x,point.y-near.y);
    if(!best||distance<best.distance)best={point,distance};
  }
  return best?.point;
}
export const tinRealmMarkerPoint=(s,kind,value)=>pointForValue(s,markerTrack(s,kind),value);
export function dropTinRealmMarker(s,o){
  if(o.type!=='token'||o.locked)return;
  const track=markerTrack(s,o.kind);
  if(!track)return;
  let best;
  for(const {card,first,points} of track.sections){
    const size=dimensions(s,card),radius=track.radius*Math.min(size.w,size.h);
    for(const [i,xy] of points.entries()){
      const point=toTable(card,size,xy),distance=Math.hypot(point.x-o.x,point.y-o.y);
      if(distance<=radius&&(!best||distance<best.distance))best={point,value:first+i,distance};
    }
  }
  if(best)Object.assign(o,best.point,{value:best.value});
}
export function adjustTinRealmMarker(s,o,delta){
  const track=markerTrack(s,o.kind),value=o.value+delta;
  o.value=track?Math.max(track.first,Math.min(track.last,value)):Math.max(-999,Math.min(999,value));
  const point=pointForValue(s,track,o.value,o);
  if(point)Object.assign(o,point);
}
