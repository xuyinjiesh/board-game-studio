import test from 'node:test';
import assert from 'node:assert/strict';
import {bindModalControls,bindOpeningCardPreview} from '../src/modal-controls.js';

test('modal close and backdrop clicks work without importing the workspace',()=>{
  let click,closed=0,prevented=0,stopped=0;
  const modal={addEventListener(name,handler){assert.equal(name,'click');click=handler;},close(){closed++;},closest(){return null;},getBoundingClientRect:()=>({left:20,right:100,top:30,bottom:120})};
  bindModalControls(modal);
  click({target:{closest:()=>({})},preventDefault(){prevented++;},stopPropagation(){stopped++;}});
  assert.equal(closed,1);assert.equal(prevented,1);assert.equal(stopped,1);
  click({target:modal,clientX:50,clientY:60});assert.equal(closed,1);
  click({target:modal,clientX:10,clientY:60});assert.equal(closed,2);
  click({target:{closest:()=>null},clientX:10,clientY:60});assert.equal(closed,2);
});

test('opening card preview uses the right-clicked image and closes separately from the choices',()=>{
  const listeners={},previewListeners={},title={},image={};
  const modal={open:true,dataset:{kind:'game'},addEventListener:(name,handler)=>listeners[name]=handler};
  const preview={open:false,querySelector:selector=>selector==='h2'?title:image,
    addEventListener:(name,handler)=>previewListeners[name]=handler,
    showModal(){this.open=true;},close(){this.open=false;}};
  const option={querySelector:selector=>selector==='img'?{currentSrc:'/assets/first.webp'}:{textContent:' 混合牌库 '}};
  const card={alt:'',currentSrc:'/assets/second.webp'};
  let prevented=0;
  const event={target:{closest:selector=>selector==='img'?card:option},preventDefault(){prevented++;}};
  bindOpeningCardPreview(modal,preview);
  listeners.contextmenu(event);
  assert.equal(preview.open,false);
  assert.equal(prevented,0);
  modal.dataset.kind='expansion-choice';
  listeners.contextmenu(event);
  assert.equal(preview.open,true);
  assert.equal(prevented,1);
  assert.equal(image.src,'/assets/second.webp');
  assert.equal(title.textContent,'混合牌库');
  previewListeners.click({target:{closest:()=>({})},preventDefault(){},stopPropagation(){}});
  assert.equal(preview.open,false);
  assert.equal(modal.open,true);
});
