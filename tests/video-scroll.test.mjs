import test from 'node:test';
import assert from 'node:assert/strict';
import {scrollVideoProgress,scrollVideoTime,createScrollVideoSeeker} from '../src/shared/video-scroll.mjs';

test('捲動影片依完整停駐行程雙向定位，邊界及短容器不跳到結尾',()=>{
 assert.equal(scrollVideoProgress(100,2400,800),0);
 assert.equal(scrollVideoProgress(-800,2400,800),.5);
 assert.equal(scrollVideoProgress(-1600,2400,800),1);
 assert.equal(scrollVideoProgress(-400,2400,800),.25);
 assert.equal(scrollVideoProgress(-3000,2400,800),1);
 assert.equal(scrollVideoProgress(-1,400,844),0);
 assert.equal(scrollVideoProgress(NaN,2400,800),0);
 assert.equal(scrollVideoTime(0,5,30),0);
 assert.equal(scrollVideoTime(1,5,30),5-1/30);
 assert.ok(scrollVideoTime(.7,5)>scrollVideoTime(.3,5));
 assert.equal(scrollVideoTime(.5,NaN),0);
 assert.ok(scrollVideoTime(1,.01)<.01);
});

class Media extends EventTarget{
 readyState=0;duration=NaN;seeking=false;time=0;requests=[];
 get currentTime(){return this.time;}
 set currentTime(value){this.requests.push(value);this.time=value;this.seeking=true;}
 finish(){this.seeking=false;this.dispatchEvent(new Event('seeked'));}
}
test('影片等候metadata，seek進行中保留最後進度，反向與停止時保持正確畫面',()=>{
 const video=new Media(),control=createScrollVideoSeeker(video,30);
 control.setProgress(.2);assert.deepEqual(video.requests,[]);
 video.readyState=1;video.duration=5;video.dispatchEvent(new Event('loadedmetadata'));
 assert.equal(video.requests.length,1);
 control.setProgress(.4);control.setProgress(.9);assert.equal(video.requests.length,1);
 video.finish();assert.equal(video.requests.length,2);assert.equal(video.currentTime,scrollVideoTime(.9,5));
 video.finish();control.setProgress(.1);assert.equal(video.currentTime,scrollVideoTime(.1,5));
 video.finish();const count=video.requests.length;control.setProgress(.1);assert.equal(video.requests.length,count);
 control.dispose();control.setProgress(1);video.finish();assert.equal(video.requests.length,count);
});
