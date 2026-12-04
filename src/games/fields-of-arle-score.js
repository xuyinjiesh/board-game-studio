import {deckEntries,pointOnObject} from '../model.js';
import {boardPoint,boardUV,goods,objectFor,tools} from './fields-of-arle-flow.js';
import {arleTravelPoints,farmColumns,tidalDikeRow} from './fields-of-arle-table.js';

// Printed victory points indexed by tool value or by a tile's visible face.
const toolPoints={
  'fish-traps':{6:3},'fleshing-beams':{5:1,6:3},looms:{3:1,4:3,5:4},
  'slaughtering-tables':{3:1,4:2},spades:{7:2},'pottery-wheels':{4:2},
  ovens:{2:1,3:5,4:7},workbenches:{3:1,4:4}
};
const materialPoints={wood:[0,.5],clay:[0,1],linen:[1,2],woolen:[1,2.5],leather:[1,2.5]};
const equipmentPoints={'peat-boat':[1,3],handcart:[0,1],cart:[1,2],carriage:[4,5]};
const landPoints={stall:[2,2],stable:[6,9],forest:[2,6],'small-moor':[-3,-3],'large-moor':[-4,-1]};
const buildingValues={
  'novices-hut':1,'farmers-house':1,'plow-makers-workshop':1,workshop:1,
  'schnapps-distillery':1,'colonists-house':1,'weaving-parlor':1,'wood-trade-station':1,'carpenters-workshop':1,'loading-station':1,junkyard:1,
  bakery:4,smithy:3,cooperage:4,turnery:5,smokehouse:5,
  mill:6,'weaving-mill':7,'textile-house':9,saddlery:8,'waterfront-house':10,joinery:6,
  'farmers-inn':3,'dairy-inn':5,'junk-dealers-inn':4,'sluice-inn':4,'gulf-inn':5,'potters-inn':5,
  'berum-castle':15,'lutetsburg-castle':15,'village-church':15
};
const facePoints=(o,kind,points)=>o.assetId.startsWith(kind)?points[o.assetId.slice(kind.length)]?.[o.faceUp===false?1:0]??0:0;
const goodsPoints=n=>n>=15?3:n>=11?2:n>=7?1:0;
function foodPoints(total){
  let best=0;
  for(let a=Math.max(0,total-15);a<=Math.min(total,15);a++)best=Math.max(best,goodsPoints(a)+goodsPoints(total-a));
  return best;
}
function trackValues(s,seat,role,list,valid){
  return list.map(({id,values})=>{
    const value=s.objects.find(o=>o.type==='token'&&o.arleRole===role&&o.arleSeat===seat&&o.arleKey===id)?.value;
    return valid(value,values)?value:undefined;
  });
}

export function estimateArleScore(s,seat){
  const home=objectFor(s,'home-board',seat),barn=objectFor(s,'travel-board',seat);
  const cards=s.objects.filter(o=>o.type==='card'&&!o.handId);
  const homeCards=home?cards.filter(o=>{
    const [u,v]=boardUV(s,home,o);
    return u>=.14&&u<=.84&&v>=0&&v<=1;
  }):[];
  const barnCards=barn?cards.filter(o=>{
    const [u,v]=boardUV(s,barn,o);
    return u>=.035&&u<=.965&&v>=.46&&v<=1;
  }):[];
  const toolValues=trackValues(s,seat,'tool',tools,(v,values)=>values.includes(v));
  const goodsValues=trackValues(s,seat,'good',goods,v=>Number.isInteger(v)&&v>=0&&v<=15);
  const pieces=[...cards,...s.objects.filter(o=>o.type==='deck'&&!o.fixedPosition&&o.arleRole!=='supply').flatMap(deckEntries)];
  const score={materials:pieces.reduce((sum,o)=>sum+facePoints(o,'arle-resource-',materialPoints),0)};
  if(barn){
    const hasLargeVehicle=barnCards.some(o=>['arle-vehicle-cart','arle-vehicle-carriage'].includes(o.assetId));
    score.barn=barnCards.reduce((sum,o)=>sum+facePoints(o,'arle-vehicle-',equipmentPoints),hasLargeVehicle?0:-3);
  }
  if(toolValues.every(v=>v!==undefined))score.tools=tools.reduce((sum,{id},i)=>sum+(toolPoints[id]?.[toolValues[i]]??0),0);
  if(home&&goodsValues.every(v=>v!==undefined)){
    const hasDepot=homeCards.some(o=>o.assetId==='arle-tile-stall'&&o.faceUp===false);
    score.goods=(foodPoints(goodsValues[0]+goodsValues[1])+goodsValues.slice(2).reduce((sum,v)=>sum+goodsPoints(v),0))*(hasDepot?2:1);
  }
  if(home){
    const dikes=homeCards.filter(o=>o.assetId==='arle-tile-dike');
    const uncovered=farmColumns.filter(u=>{
      const {x,y}=boardPoint(s,home,u,tidalDikeRow);
      return !dikes.some(o=>pointOnObject(s,o,x,y).inside);
    }).length;
    score.home=homeCards.reduce((sum,o)=>{
      const building=o.faceUp!==false&&o.assetId.startsWith('arle-building-')?buildingValues[o.assetId.slice('arle-building-'.length)]??0:0;
      return sum+building+facePoints(o,'arle-tile-',landPoints);
    },-uncovered);
    score.travel=arleTravelPoints(s,home);
    const counts=['horse','cattle','sheep'].map(kind=>homeCards.filter(o=>o.assetId===`arle-resource-${kind}`).length).sort((a,b)=>a-b);
    score.animals=2*counts[0]+counts[1];
  }
  return score;
}
