import {dimensions,pointOnObject} from '../model.js';
import {pile,run} from './one-deck-dungeon-flow.js';
import {dungeonCover} from './one-deck-dungeon-table.js';

// Each row lists challenge widths in columns. A dash is rules text;
// T and L are trap layouts with centered or left-aligned challenge boxes.
// The second set of 22 encounters uses the same challenge boxes as the first.
const encounters={
  base:[
    'T','-/21/111','T','-/111/111','T','T','-/111/21','T','T','-/111/111','-/21/111',
    '-/21/111','T','21/21/21','-/111/111','T','-/21/111','T','-/21/111','-/111/111','T','-/21/111'
  ],
  forest:[
    'T','-/111/111','-/111/12','-/12/12','-/111/111','-/12/12','L','-/111/111','-/21/111','L','T',
    '-/111/21','T','L','-/111/111','T','-/111/111','T','-/111/111','T','L','111/111/111'
  ]
};
const dungeons={
  'dragons-cave':['1/1/2','111/21/21'],
  'hydras-reef':['1/11/1','21/21/21'],
  'yetis-cavern':['11/1/11','21/111/111'],
  'lichs-tomb':['11/1/2','12/12/12'],
  'minotaurs-maze':['11/11/2','21/111/111'],
  'the-mudlands':['11/1/2','111/21/21'],
  'realm-of-venom':['1/11/11','21/111/21'],
  'the-vile-roots':['2/11/11','21/21/21'],
  'lair-of-indrax':['2/2/2','21/21/21'],
  'smoldering-ruins':['11/1/2','21/21/21'],
  'phoenixs-den':['11/1/11','21/21/111']
};

// Bounds are percentages of the entire, uncropped WebP face.
const encounterColumns=[54,68.4,82.8,97.2];
const encounterRows=[12.5,32.6,52.8,72.8];
const floorColumns=[68.6,83,97.4];
const floorRows=[31.7,53.2,74.7,96.2];
function rowBoxes(layout,columns,rows){
  return layout.flatMap((widths,row)=>{
    if(widths==='-')return [];
    let column=0;
    return Array.from(widths,n=>{
      const left=columns[column];column+=Number(n);
      return {left,top:rows[row],right:columns[column],bottom:rows[row+1],places:Number(n)};
    });
  });
}
export function dungeonChallengeBoxes(id,faceUp){
  const encounter=/^odd-(base|forest)-encounter-(\d{2})$/.exec(id);
  if(encounter&&faceUp){
    const index=Number(encounter[2]);
    if(index<1||index>44)return [];
    const layout=encounters[encounter[1]][(index-1)%22];
    if(layout==='T'||layout==='L'){
      const left=layout==='L'?54.5:61.9;
      return [[21.8,42],[52.7,72.8]].map(([top,bottom])=>({left,top,right:left+28.7,bottom,places:2}));
    }
    return rowBoxes(layout.split('/'),encounterColumns,encounterRows);
  }
  const dungeon=/^odd-(?:base|forest|promo)-dungeon-(.+?)(?:(-table)|-floor-([23]))?$/.exec(id);
  if(!dungeon||!Object.hasOwn(dungeons,dungeon[1]))return [];
  const [,name,full,floor]=dungeon,[floors,boss]=dungeons[name];
  if(!faceUp)return floor?[]:rowBoxes(boss.split('/'),encounterColumns,encounterRows);
  const rows=floors.split('/').slice(0,full?3:Number(floor||1));
  return [
    ...rowBoxes(rows.map(()=>'1'),[5.7,20.3],floorRows),
    ...rowBoxes(rows,floorColumns,floorRows)
  ];
}

function activeFaces(s){
  const active=pile(s,'active'),encounterId=run(s)?.activeEncounter;
  const loose=encounterId&&!active?.cards.length?s.objects.find(o=>o.type==='card'&&o.assetId===encounterId):null;
  return [loose||active,pile(s,'dungeon')].filter(Boolean);
}

export function dungeonDicePlacement(s,die){
  if(s.mode!=='play'||die?.type!=='die'||die.locked)return;
  const {w:dieW,h:dieH}=dimensions(s,die);
  const cover=dungeonCover(s);
  let best;
  for(const face of activeFaces(s)){
    const {px,py,w,h}=pointOnObject(s,face,die.x,die.y);
    const id=face.type==='deck'?face.cards.at(-1):face.assetId;
    const angle=face.rotation*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle);
    for(const box of dungeonChallengeBoxes(id,face.faceUp!==false)){
      const left=(box.left/100-.5)*w,right=(box.right/100-.5)*w;
      const top=(box.top/100-.5)*h,bottom=(box.bottom/100-.5)*h;
      const bx=(left+right)/2,by=(top+bottom)/2;
      if(face.oddRole==='dungeon'&&cover&&pointOnObject(s,cover,face.x+bx*c-by*sn,face.y+bx*sn+by*c).inside)continue;
      const distance=Math.hypot(Math.max(left-px,0,px-right),Math.max(top-py,0,py-bottom));
      if(distance>6||best&&distance>=best.distance)continue;
      best={face,px,left,right,top,bottom,places:box.places,distance};
    }
  }
  if(!best)return;
  const {face,px,left,right,top,bottom,places}=best,spacing=(right-left)/places;
  // Imported or resized cards can have narrower challenge boxes than the dice.
  if(dieW>spacing+2||dieH>bottom-top+2)return;
  const placedDice=s.objects.filter(o=>o.type==='die'&&o.id!==die.id).map(o=>{
    const {px,py}=pointOnObject(s,face,o.x,o.y);
    return {px,py,...dimensions(s,o)};
  });
  const slots=Array.from({length:places},(_,i)=>left+spacing*(i+.5)).sort((a,b)=>Math.abs(a-px)-Math.abs(b-px));
  const y=(top+bottom)/2;
  const x=slots.find(x=>!placedDice.some(o=>Math.abs(o.px-x)<(o.w+dieW)/2-2&&Math.abs(o.py-y)<(o.h+dieH)/2-2));
  if(x===undefined)return;
  const angle=face.rotation*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle);
  return {kind:'dice',x:face.x+x*c-y*sn,y:face.y+x*sn+y*c,rotation:face.rotation};
}
