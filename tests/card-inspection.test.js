import test from 'node:test';
import assert from 'node:assert/strict';
import {cardInspectionLayout} from '../src/card-inspection.js';
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} ≈ ${expected}`);

test('upright and upside-down inspections preserve dimensions and table direction',()=>{
  for(const angle of [0,180]){
    const v=cardInspectionLayout(140,254,angle);
    assert.equal(v.angle,angle);near(v.ratio,140/254);near(v.artWidth,100);near(v.artHeight,100);
  }
});

test('sideways portrait and landscape cards swap the dialog bounds without stretching the art',()=>{
  for(const [w,h] of [[140,254],[254,140]])for(const angle of [90,270]){
    const v=cardInspectionLayout(w,h,angle);
    assert.equal(v.angle,angle);near(v.ratio,h/w);near(v.artWidth,100*w/h);near(v.artHeight,100*h/w);
  }
});

test('arbitrary rotations fit every artwork corner inside the preview and retain its proportions',()=>{
  for(const angle of [-375,-15,15,45,135,210,390]){
    const w=140,h=254,v=cardInspectionLayout(w,h,angle),r=v.angle*Math.PI/180;
    const boxW=w*Math.abs(Math.cos(r))+h*Math.abs(Math.sin(r)),boxH=w*Math.abs(Math.sin(r))+h*Math.abs(Math.cos(r));
    near((v.artWidth*boxW)/(v.artHeight*boxH),w/h);
    for(const x of [-w/2,w/2])for(const y of [-h/2,h/2]){
      assert.ok(Math.abs(x*Math.cos(r)-y*Math.sin(r))<=boxW/2+1e-10);
      assert.ok(Math.abs(x*Math.sin(r)+y*Math.cos(r))<=boxH/2+1e-10);
    }
  }
  assert.equal(cardInspectionLayout(140,254,-15).angle,345);
});
