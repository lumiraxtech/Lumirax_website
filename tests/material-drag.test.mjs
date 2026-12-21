import test from 'node:test';
import assert from 'node:assert/strict';
import {canvasDropPoint} from '../src/shared/material-drag.mjs';
test('desktop release maps to the correct canvas object at fit, enlarged and scrolled positions',()=>{
  const viewport={width:1440,height:1200};
  assert.deepEqual(canvasDropPoint({clientX:550,clientY:450},{left:450,top:200,width:720,height:600},viewport),{x:200,y:500});
  assert.deepEqual(canvasDropPoint({clientX:750,clientY:575},{left:450,top:-175,width:2160,height:1800},viewport),{x:200,y:500});
  assert.deepEqual(canvasDropPoint({clientX:650,clientY:700},{left:450,top:200,width:1440,height:1200},viewport),{x:200,y:500});
});
test('release outside the canvas, invalid geometry and non-finite coordinates cannot apply a material',()=>{
  const rect={left:450,top:200,width:720,height:600},viewport={width:1440,height:1200};
  for(const [clientX,clientY] of [[449,300],[500,199],[1170,300],[500,800],[0,0],[NaN,300],[500,Infinity]]) assert.equal(canvasDropPoint({clientX,clientY},rect,viewport),null);
  assert.equal(canvasDropPoint({clientX:500,clientY:300},{...rect,width:0},viewport),null);
  assert.equal(canvasDropPoint({clientX:500,clientY:300},rect,{...viewport,height:NaN}),null);
});
