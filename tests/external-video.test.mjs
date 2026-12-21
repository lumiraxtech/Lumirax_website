import test from 'node:test';
import assert from 'node:assert/strict';
import {youtubeVideoId,youtubeEmbedUrl} from '../src/shared/external-video.mjs';
import {setMaterialMedia,applyMaterialAt} from '../src/shared/canvas-design.mjs';
import {createSeed} from '../src/shared/seed.mjs';

test('YouTube 分享、一般、短片與嵌入網址只取出影片ID，拒絕其他來源及不完整ID',()=>{
 const id='QwnYb2P-bXk';
 for(const value of [id,`https://youtu.be/${id}?si=share`, `https://www.youtube.com/watch?v=${id}&autoplay=1`, `https://m.youtube.com/watch?v=${id}`, `https://www.youtube.com/shorts/${id}`, `https://www.youtube-nocookie.com/embed/${id}`])assert.equal(youtubeVideoId(value),id);
 for(const value of [null,42,'',`https://youtube.com.evil.example/watch?v=${id}`,`https://evil.example/embed/${id}`,`javascript:alert(1)`,`https://user@youtube.com/watch?v=${id}`,`https://youtube.com:8443/watch?v=${id}`,`http://youtube.com/watch?v=${id}`,`https://youtu.be/${id}/extra`,'https://youtube.com/watch?v=short'])assert.equal(youtubeVideoId(value),'');
 const embed=new URL(youtubeEmbedUrl(`https://youtu.be/${id}?autoplay=1&origin=https://evil.example`,'http://127.0.0.1:5221/preview/lumirax/news'));
 assert.equal(embed.origin,'https://www.youtube-nocookie.com');assert.equal(embed.pathname,'/embed/'+id);assert.equal(embed.searchParams.get('playsinline'),'1');assert.equal(embed.searchParams.get('origin'),'http://127.0.0.1:5221');assert.equal(embed.searchParams.has('autoplay'),false);
 assert.equal(youtubeEmbedUrl('https://evil.example/watch?v='+id),'');
});

test('拖入本機影片與選擇影片素材共用來源替換規則，保留封面及其他節點',()=>{
 const asset={id:'local-film',type:'video',name:'本機影片',path:'/library/test.mp4',meta:{}};
 const props={provider:'youtube',youtubeUrl:'https://youtu.be/QwnYb2P-bXk',poster:'/library/cover.webp',controls:true};
 setMaterialMedia(props,'src',asset);assert.equal(props.provider,undefined);assert.equal(props.youtubeUrl,undefined);assert.equal(props.poster,'/library/cover.webp');assert.equal(props.src,asset.path);
 const p=createSeed(),page=p.pages[0];page.nodes.push({id:'youtube-film',type:'video',name:'影片',props:{provider:'youtube',youtubeUrl:'https://youtu.be/QwnYb2P-bXk',poster:'/library/cover.webp'},style:{},children:[]});const original=structuredClone(p);
 const applied=applyMaterialAt(p,page.id,asset,{nodeId:'youtube-film'}).project;const result=applied.pages[0].nodes.at(-1);
 assert.equal(result.props.provider,undefined);assert.equal(result.props.src,asset.path);assert.equal(result.props.poster,'/library/cover.webp');assert.deepEqual(applied.pages[0].nodes.slice(0,-1),p.pages[0].nodes.slice(0,-1));assert.deepEqual(p,original);
 const posterProps={provider:'youtube',youtubeUrl:'https://youtu.be/QwnYb2P-bXk'};setMaterialMedia(posterProps,'poster',{...asset,type:'image',path:'/library/new-cover.webp'});assert.equal(posterProps.provider,'youtube');
});
