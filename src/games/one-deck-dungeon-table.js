import {appendDeckEntries,assetFor,baseObject,canReceiveCards,deckEntries,dimensions,pointOnObject,replaceDeckEntries,setDeckFace} from '../model.js';
import {claimDungeonLoot,doorRoles,marker,pile,run} from './one-deck-dungeon-flow.js';
import {addDungeonMarkerSupplies,dungeonPotionX,setDungeonMarkerCount,stairsMarkerPosition} from './one-deck-dungeon-markers.js';

const experienceEdge=18;
const itemEdge=28;
const supportCardSize=[139,200];
export const dungeonLayoutVersion=4;
// Centers and maximum card dimensions in tabletop coordinates.
export const dungeonSlots={
  ...Object.fromEntries(doorRoles.map((role,i)=>[role,[430+i*213,170,196,140]])),
  draw:[1254,170,140,100],discard:[1404,170,140,100],stairs:[1237,407,...supportCardSize],
  dungeon:[398,387,252,179,4,0],active:[734,387,318,226],
  'hero-1':[606,682,196,282,8],level:[964,668,176,254,8],
  // Encounter cards at this scale match the four printed stat rows of the hero.
  'item-1':[584,622,208,148,6],'skill-1':[606,795,190,135,3],
  // A clockwise turn places the XP pips printed along the top on the exposed right edge.
  xp:[964+experienceEdge,668,248,176,5,90],'potion-loot':[964,766,190,135,3],
  'spent-xp':[1375,665,132,98],'old-level':[1375,821,82,118],
  'potion-start':[1193,661,99,118],
  'basic-skill':[139,658,136,100],'basic-potion':[139,807,136,100],
  campaign:[1405,407,...supportCardSize]
};
export const dungeonReferenceSlot={x:1069,y:407,width:supportCardSize[0],height:supportCardSize[1],rotation:0};
export const previousReferenceSlot={x:1094,y:407,width:175,height:252,rotation:0};
export const dungeonDicePosition=(i,row)=>({x:48+(i%4)*43+Math.floor(i/4)*21,y:135+row*68+Math.floor(i/4)*33});
export const dungeonBounds={x:749,y:485,width:1460,height:950};
export const dungeonCover=s=>s.objects.find(o=>o.type==='card'&&o.oddRole==='reference-cover');

const floorCuts=[.532,.747,.965,1];
function coverPosition(s,dungeon,card,floor){
  const {h}=dimensions(s,dungeon),angle=dungeon.rotation*Math.PI/180;
  const sideways=dungeon.oddLayout>=3;
  const offset=h*(floorCuts[floor-1]-.5)+(sideways?card.width:card.height)/2;
  return {x:dungeon.x-Math.sin(angle)*offset,y:dungeon.y+Math.cos(angle)*offset,rotation:(dungeon.rotation+(sideways?90:0))%360};
}

function sidewaysCoverSize(s,dungeon){
  const {w}=dimensions(s,dungeon),art=assetFor(s,'odd-reference');
  return {width:Math.round(w*art.width/art.height),height:w};
}

export function makeDungeonCover(s,dungeon,faceUp,floor){
  const {w:width}=dimensions(s,dungeon),art=assetFor(s,'odd-reference');
  const {width:w,height:h}=dungeon.oddLayout>=3
    ?floor?sidewaysCoverSize(s,dungeon):dungeonReferenceSlot
    :{width,height:Math.round(width*art.height/art.width)};
  const size={width:w,height:h};
  const position=floor?coverPosition(s,dungeon,size,floor):dungeonReferenceSlot;
  return {...baseObject('card',position.x,position.y,dungeon.z+1),assetId:art.id,oddRole:'reference-cover',...size,rotation:position.rotation,faceUp,setupFace:'fixed'};
}

const resourceStacks={
  'item-1':{x:-1,y:0,label:'物品',step:itemEdge},
  'skill-1':{x:0,y:1,label:'技能'},
  xp:{x:1,y:0,label:'经验',step:experienceEdge},
  'potion-loot':{x:0,y:1,label:'药剂'}
};
export function resourceStack(s,o){
  if(s.mode!=='play'||!(pile(s,'dungeon')?.oddLayout>=2)||!Object.hasOwn(resourceStacks,o.oddRole))return;
  const direction=resourceStacks[o.oddRole];
  const step=direction.step??Math.min(24,Math.floor(90/Math.max(1,Math.min(6,o.cards.length-1))));
  return {...direction,step};
}

export function fitDungeonSlot(o,slot,asset){
  const [x,y,w,h,z=4,rotation]=slot;
  const scale=Math.min(w/asset.width,h/asset.height);
  Object.assign(o,{x,y,width:Math.round(asset.width*scale),height:Math.round(asset.height*scale),z});
  if(rotation!==undefined)o.rotation=rotation;
  return o;
}

function within(s,o,x,y){return o&&pointOnObject(s,o,x,y).inside;}
function onResource(s,o,x,y){
  if(!o)return false;
  if(within(s,o,x,y))return true;
  const spread=resourceStack(s,o);
  if(!spread)return false;
  const offset=Math.min(6,Math.max(0,o.cards.length-1))*spread.step;
  return within(s,o,x-spread.x*offset,y-spread.y*offset);
}

export function dungeonCardDrop(s,moving,{source,x,y}){
  const data=run(s);
  if(s.mode!=='play'||moving?.type!=='card'||moving.locked||!data)return;
  if(moving.oddRole==='reference-cover'){
    const dungeon=pile(s,'dungeon');
    const sideways=dungeon.oddLayout>=3,resize=dungeon.oddLayout===dungeonLayoutVersion;
    const home=resize?dungeonReferenceSlot:previousReferenceSlot;
    const size=resize?sidewaysCoverSize(s,dungeon):moving;
    const parked=sideways&&Math.abs(moving.x-home.x)<=home.width/2&&Math.abs(moving.y-home.y)<=home.height/2;
    const guides=(sideways?floorCuts.slice(0,3):floorCuts).map((_,i)=>coverPosition(s,dungeon,size,i+1));
    let floor;
    if(dungeon.faceUp!==false){
      floor=guides.find(p=>{
        const {px,py}=pointOnObject(s,{...dungeon,x:p.x,y:p.y},moving.x,moving.y);
        return Math.abs(px)<=(sideways?64:28)&&Math.abs(py)<=(sideways?18:13);
      });
      if(!floor&&resize&&moving.width===home.width&&moving.height===home.height){
        const {inside,py}=pointOnObject(s,dungeon,moving.x,moving.y);
        if(inside&&py>=0)floor=guides[0];
      }
    }
    const snap=parked?{x:home.x,y:home.y,rotation:home.rotation}:floor;
    if(resize&&snap){
      const {width,height}=parked?home:size;
      Object.assign(snap,{width,height});
    }
    const position=snap?{...snap,kind:'edge',guides:[]}:{x:moving.x,y:moving.y,rotation:moving.rotation};
    return {placement:{...position,z:dungeon.z+1}};
  }
  const active=pile(s,'active');
  const encounter=active&&!active.cards.length&&data.phase==='encounter'&&
    (source===active||data.activeEncounter===moving.assetId);
  const isEncounterCard=assetFor(s,moving.assetId)?.group==='encounter';
  if(!isEncounterCard&&!encounter)return;

  // The hero and level faces cover the inner halves of the resource cards.
  let role;
  const stacked=pile(s,'dungeon')?.oddLayout>=2;
  if(stacked&&within(s,pile(s,'hero-1'),x,y))role='item-1';
  else if(stacked&&within(s,pile(s,'level'),x,y))role='xp';
  else role=Object.keys(resourceStacks).find(key=>onResource(s,pile(s,key),x,y));
  const target=role&&pile(s,role);
  if(target&&canReceiveCards(target,1)){
    const label=`松手叠为${resourceStacks[role].label}`;
    if(encounter&&isEncounterCard&&claimDungeonLoot(s,role,moving,{checkOnly:true})){
      return {target,label,commit:()=>claimDungeonLoot(s,role,moving)};
    }
    if(!encounter&&source?.oddRole!=='active')return {target,label};
  }
  if(encounter)return {target:active,label:'放回当前遭遇',commit:()=>{
    appendDeckEntries(active,[{assetId:moving.assetId,faceUp:true}]);
    s.objects=s.objects.filter(o=>o!==moving);
  }};
  const spent=pile(s,'spent-xp');
  if(within(s,spent,x,y)&&canReceiveCards(spent,1))return {target:spent,label:'松手放入已用经验'};
}

const previousCenters={
  draw:[1375,170],discard:[1375,328],stairs:[1375,507],
  dungeon:[354,412],active:[879,387],campaign:[1193,821]
};
function matchSupportCardSizes(s,dungeon,cover){
  const stairs=pile(s,'stairs'),campaign=pile(s,'campaign');
  const stairsArt=assetFor(s,'odd-stairs'),campaignArt=assetFor(s,'odd-campaign');
  if(stairsArt&&stairs?.x===1268&&stairs.y===407&&stairs.rotation===0){
    const oldSpots=[0,1].map(i=>stairsMarkerPosition(stairs,i));
    fitDungeonSlot(stairs,dungeonSlots.stairs,stairsArt);
    for(const o of s.objects.filter(o=>o.assetId==='odd-marker-stairs')){
      const index=oldSpots.findIndex(({x,y})=>x===o.x&&y===o.y);
      if(index>=0)Object.assign(o,stairsMarkerPosition(stairs,index));
    }
  }
  if(campaignArt&&campaign?.x===1404&&campaign.y===407&&campaign.rotation===0){
    fitDungeonSlot(campaign,dungeonSlots.campaign,campaignArt);
  }
  if(cover?.x===previousReferenceSlot.x&&cover.y===previousReferenceSlot.y&&cover.rotation===0){
    Object.assign(cover,dungeonReferenceSlot);
  }
  dungeon.oddLayout=dungeonLayoutVersion;
}

function updateDungeonLayout(s,{opening}){
  const dungeon=pile(s,'dungeon'),cover=dungeonCover(s);
  if(dungeon.oddLayout===3){
    matchSupportCardSizes(s,dungeon,cover);
    return;
  }
  if(dungeon.oddLayout!==2)return;
  const oldDungeon={...dungeon};
  const coveredFloor=cover?floorCuts.findIndex((_,i)=>{
    const guide=coverPosition(s,oldDungeon,cover,i+1);
    return Math.abs(guide.x-cover.x)<=1&&Math.abs(guide.y-cover.y)<=1&&guide.rotation===cover.rotation;
  })+1:0;
  for(const [role,[x,y]] of Object.entries(previousCenters)){
    const deck=pile(s,role);
    if(deck?.x!==x||deck.y!==y||deck.rotation!==0)continue;
    const art=assetFor(s,deck.cards.at(-1)||'odd-base-encounter-01');
    if(!art)continue;
    const old={...deck};
    fitDungeonSlot(deck,dungeonSlots[role],art);
    if(role==='stairs'){
      for(const o of s.objects.filter(o=>o.assetId==='odd-marker-stairs'&&o.x===x-84)){
        const index=(o.y-(y-18))/9;
        if(index===0||index===1)Object.assign(o,stairsMarkerPosition(deck,index));
      }
    }
    if(role==='dungeon'||role==='active'){
      const {w,h}=dimensions(s,old);
      for(const o of s.objects){
        if(o.type==='die'&&within(s,old,o.x,o.y)){
          o.x=deck.x+(o.x-x)*deck.width/w;
          o.y=deck.y+(o.y-y)*deck.height/h;
        }
      }
    }
  }
  for(const o of s.objects.filter(o=>o.assetId==='odd-marker-potion')){
    const column=(o.x-1024)/25;
    if((o.y===517&&Number.isInteger(column)&&column>=0&&column<5)||(o.y===526&&column===0))o.x=dungeonPotionX+column*25;
  }
  dungeon.oddLayout=dungeonLayoutVersion;
  if(!cover)return;
  const untouched=coveredFloor===1&&run(s).phase==='between'&&pile(s,'draw')?.cards.length===44&&
    !pile(s,'discard')?.cards.length&&doorRoles.every(role=>!pile(s,role)?.cards.length);
  const park=opening||untouched||coveredFloor===4;
  const layout=makeDungeonCover(s,dungeon,cover.faceUp,park?undefined:coveredFloor);
  Object.assign(cover,{width:layout.width,height:layout.height});
  if(park||coveredFloor)Object.assign(cover,{x:layout.x,y:layout.y,rotation:layout.rotation});
}

export function migrateDungeonTable(s,objects,diceRows,{reposition=true,opening=false}={}){
  const table={...s,objects},floor=marker(table,'floor'),dungeon=pile(table,'dungeon');
  if(!dungeon)return objects;
  if(dungeon.oddRun){
    if(reposition)updateDungeonLayout(table,{opening});
    return objects;
  }
  if(!floor?.oddRun)return objects;
  const full=assetFor(s,`${dungeon.oddDungeon}-table`);
  if(!full)return objects;
  const encounterArt=assetFor(s,'odd-base-encounter-01');
  if(reposition&&floor.oddLayout===2){
    const xp=pile(table,'xp');
    const items=pile(table,'item-1');
    if(xp&&xp.rotation!==90&&encounterArt)fitDungeonSlot(xp,dungeonSlots.xp,encounterArt);
    if(items?.x===548&&items.y===655&&encounterArt)fitDungeonSlot(items,dungeonSlots['item-1'],encounterArt);
    if(items)items.z=dungeonSlots['item-1'][4];
    for(const o of objects.filter(o=>o.type==='die')){
      const row=diceRows.findIndex(d=>d.name===o.name);
      const index=row<0?-1:Array.from({length:diceRows[row].count},(_,i)=>i)
        .findIndex(i=>o.x===62+(i%4)*48+Math.floor(i/4)*23&&o.y===135+row*68+Math.floor(i/4)*33);
      if(index>=0)Object.assign(o,dungeonDicePosition(index,row));
    }
  }else if(reposition){
    objects=migrateLegacyPositions(table,objects,diceRows,encounterArt);
  }
  const oldState={...table,objects},reference=pile(oldState,'reference');
  const oldMap={...dungeon},boss=floor.value===4||dungeon.faceUp===false;
  if(reposition)fitDungeonSlot(dungeon,[...previousCenters.dungeon,...dungeonSlots.dungeon.slice(2)],full);
  replaceDeckEntries(dungeon,[{assetId:full.id,faceUp:!boss}]);
  dungeon.oddRun={...floor.oddRun};
  if(dungeon.oddRun.phase==='boss')dungeon.oddRun.phase='between';
  dungeon.oddLayout=2;
  for(const o of objects.filter(o=>o.type==='die'&&within(s,oldMap,o.x,o.y))){
    o.x+=dungeon.x-oldMap.x;o.y+=dungeon.y-oldMap.y;
  }
  const cover=makeDungeonCover(s,dungeon,reference?.faceUp!==false,boss?4:Math.min(3,Math.max(1,floor.value)));
  const savedSetup=floor.id===undefined;
  if(savedSetup)delete cover.id;
  const keepReference=reference&&objects.some(o=>reference.setupKey&&o.sourceKey===reference.setupKey||
    reference.drawKey&&o.drawTarget?.deckKey===reference.drawKey);
  if(!savedSetup&&!keepReference&&reference?.id)cover.id=reference.id;
  const legacyKinds=['floor','stairs','potion','wounds-1','wounds-2','poison-1','poison-2','boss','pending'];
  const next={...s,objects:[...objects.filter(o=>(o!==reference||keepReference)&&
    !(o.type==='token'&&legacyKinds.some(key=>o.kind===`odd-${key}`))),cover]};
  if(reposition)updateDungeonLayout(next,{opening});
  addDungeonMarkerSupplies(next,!!marker(oldState,'poison-1'));
  for(const key of ['stairs','potion','wounds-1','poison-1','boss']){
    const value=marker(oldState,key)?.value;
    if(Number.isInteger(value)&&value>0)setDungeonMarkerCount(next,key,Math.min(value,99));
  }
  if(savedSetup)for(const o of next.objects)delete o.id;
  return next.objects;
}

function migrateLegacyPositions(table,objects,diceRows,encounterArt){
  const s=table;
  if(pile(table,'hero-2')){
    for(const [from,to] of [['item-2','item-1'],['skill-2','skill-1']]){
      const old=pile(table,from),target=pile(table,to);
      if(old&&target&&target.cards.length+old.cards.length<=(target.maxCards??500)){
        appendDeckEntries(target,deckEntries(old));
        objects=objects.filter(o=>o!==old);
      }
    }
    const wounds=marker(table,'wounds-1'),pending=marker(table,'pending');
    if(wounds&&pending)wounds.value=Math.min(99,wounds.value+pending.value);
    for(const role of ['hero-1','level','old-level']){
      const o=pile(table,role);if(o)setDeckFace(o,true);
    }
    objects=objects.filter(o=>o!==pile(table,'hero-2')&&
      !(o.type==='token'&&['odd-wounds-2','odd-poison-2','odd-pending'].includes(o.kind)));
  }
  const oldSurfaces=['active','dungeon','hero-1','level'].map(role=>pile(table,role)).filter(Boolean)
    .map(o=>({old:{...o},next:o}));
  for(const o of objects){
    if(o.type==='deck'&&Object.hasOwn(dungeonSlots,o.oddRole)&&o.oddRole!=='dungeon'){
      const art=(Object.hasOwn(resourceStacks,o.oddRole)?encounterArt:assetFor(s,o.oddDungeon||o.cards.at(-1)))||
        (o.oddRole==='old-level'?assetFor(s,'odd-level-1'):encounterArt);
      if(art)fitDungeonSlot(o,dungeonSlots[o.oddRole],art);
      if(Object.hasOwn(resourceStacks,o.oddRole))o.name=resourceStacks[o.oddRole].label;
      if(o.oddRole==='hero-1'&&art)o.name=art.name;
      if(o.oddRole==='level')o.name='当前等级';
    }
  }
  for(const o of objects){
    if(o.type==='die'){
      const row=diceRows.findIndex(d=>d.name===o.name);
      const index=(o.x-1365)/43;
      if(row>=0&&Number.isInteger(index)&&index>=0&&index<diceRows[row].count&&o.y===154+row*68){
        Object.assign(o,dungeonDicePosition(index,row));
        continue;
      }
    }
    if(!['card','die'].includes(o.type))continue;
    const surface=oldSurfaces.find(({old})=>within(s,old,o.x,o.y));
    if(surface){
      const {old,next}=surface;
      o.x=next.x+(o.x-old.x)*(next.width/(old.width||next.width));
      o.y=next.y+(o.y-old.y)*(next.height/(old.height||next.height));
    }
  }
  return objects;
}
