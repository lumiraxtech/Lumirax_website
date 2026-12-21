import test from'node:test';import assert from'node:assert/strict';import sharp from'sharp';import{createHash}from'node:crypto';
import{editRasterImage,editAnimatedSvg}from'../server/image-edit.mjs';
test('動態圖裁切與90度旋轉保留全部不同畫面、原延遲及循環，來源位元組不變',async()=>{
 const frames=[];for(const colour of['#f00000','#00f000','#0000f0'])frames.push(await sharp({create:{width:16,height:12,channels:4,background:colour}}).png().toBuffer());
 const input=await sharp(frames,{join:{animated:true}}).gif({delay:[40,80,120],loop:2}).toBuffer(),before=createHash('sha256').update(input).digest('hex');
 const output=await editRasterImage(input,{crop:{left:2,top:2,width:10,height:8},rotate:90,width:8},true),metadata=await sharp(output,{animated:true}).metadata();
 assert.equal(metadata.pages,3);assert.equal(metadata.width,8);assert.equal(metadata.pageHeight,10);assert.deepEqual(metadata.delay,[40,80,120]);assert.equal(metadata.loop,2);assert.equal(createHash('sha256').update(input).digest('hex'),before);
 const colours=[];for(let page=0;page<3;page++){const data=await sharp(output,{page,pages:1}).raw().toBuffer();colours.push([...data.slice(0,3)].indexOf(Math.max(...data.slice(0,3))));}assert.deepEqual(colours,[0,1,2]);
});
test('動態SVG裁切、旋轉與調色保留原始零件動畫，邊界錯誤不產生結果',async()=>{
 const input=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect x="2" y="2" width="44" height="28" fill="#00ff00"/><g><circle cx="12" cy="12" r="4" fill="#000000"/><animateTransform attributeName="transform" type="translate" values="0 0;4 0;0 0" dur="2s" repeatCount="indefinite"/></g></svg>');
 const output=await editAnimatedSvg(input,{crop:{left:0,top:0,width:48,height:32},rotate:90,brightness:.5});
 assert.match(output.toString(),/<animateTransform/);assert.match(output.toString(),/values="0 0;4 0;0 0"/);assert.match(output.toString(),/fill="#008000"/);const metadata=await sharp(output).metadata();assert.equal(metadata.width,32);assert.equal(metadata.height,48);
 await assert.rejects(()=>editAnimatedSvg(input,{crop:{left:60,top:0,width:40,height:32}}),/邊界/);
});
