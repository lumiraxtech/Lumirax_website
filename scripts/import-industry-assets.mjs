import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import sharp from 'sharp';
import {industryTemplates} from '../src/shared/industry-templates.mjs';
import {execFileSync} from 'node:child_process';
import ffmpeg from 'ffmpeg-static';
import {buildPhotoAssets}from'./photo-catalog.mjs';
import {createImagePreview}from'../server/asset-previews.mjs';
import {openDatabase,putAsset} from '../server/db.mjs';
const folder=resolve(process.env.STUDIO_DATA_DIR||'qa/industry-materials');await mkdir(folder,{recursive:true});
const db=openDatabase(resolve(folder,'studio.sqlite'));
const path='/library/generated/gemini-wafer-inspection.png',bytes=await readFile('public'+path),m=await sharp(bytes).metadata();
const asset={id:'gemini-industry-wafer-inspection',name:'光學晶圓檢測 · 精密工業攝影',type:'image',category:'科技',tags:'科技 高科技 晶圓 半導體 光學 精密 量測 工業 背景',path,license:'自有素材',source:'https://gemini.google.com/app/7ad57691fbf8ae9e',author:'本案原創描述 · Gemini 生成',sha256:createHash('sha256').update(bytes).digest('hex'),meta:{industry:'科技',folder:'科技',styles:['矽基微距光學'],width:m.width,height:m.height,dynamic:false,countsAs:1,origin:'Gemini 網頁協作',productionEvidence:{reviewed:true,method:'Gemini 生成後由原生圖片複製功能匯出 PNG，逐件檢視',date:'2026-12-16',reference:'maintenance/records/20261216_產業素材重整/gemini-research.txt'},prompt:'16:9原創精密晶圓光學檢測平台、矽晶圓、金屬鏡筒、無塵室，左側深海藍柔焦留白，冷白青色側光；無文字商標、不使用抽象線條圓圈。'}};
const assets=[asset];
for(const [i,industry,name] of [[1,'科技','分散式算力 · AI運算機房'],[2,'建築','木構與夕照 · 公共展覽館'],[3,'文創','紙墨與壓印 · 版畫工作室'],[4,'醫療','光學與檢體 · 精密實驗室'],[5,'電競','鍵程與光影 · 透明機械鍵盤'],[6,'餐飲','炭火與季節 · 職人食材']]){
 const path='/library/generated/gemini-industry-0'+i+'.png',bytes=await readFile('public'+path),m=await sharp(bytes).metadata();
 assets.push({...asset,id:'gemini-industry-scene-'+i,name,path,category:industry,tags:industry+' 原創 官網 背景 商業攝影',source:'https://gemini.google.com/app/b6a0e6459514eece',sha256:createHash('sha256').update(bytes).digest('hex'),meta:{...asset.meta,industry,folder:industry,width:m.width,height:m.height,styles:[['分散式節點拓撲','木構公共空間','版畫出版策展','精準臨床研究','鍵盤硬體工藝','炭火職人食材'][i-1]],prompt:'六產業原創背景第'+i+'張，完整描述見 gemini-production.txt。'}});
}
for(const template of industryTemplates()){
 const meta={...template,countsAs:1,origin:'Gemini 規劃協作／本案原創實作',productionEvidence:{reviewed:true,reference:'maintenance/records/20261216_產業素材重整/gemini-research.txt',date:'2026-12-16'}};
 assets.push({id:template.id,name:template.name,type:'template',category:template.industry,tags:template.industry+' '+template.styles.join(' ')+' 整站 原創 四頁 '+(template.dynamic?'動態':'靜態'),path:template.cover,license:'本專案原創',source:'https://gemini.google.com/app/7ad57691fbf8ae9e',author:'官網管理設計工作台 · Gemini 規劃協作',sha256:createHash('sha256').update(JSON.stringify(template.project)).digest('hex'),meta});
 if(!template.dynamic)template.project.pages[0].nodes.forEach((node,i)=>assets.push({id:template.id+'-block-'+i,name:template.industry+' · '+node.name,type:'block',category:template.industry,tags:template.industry+' 區塊 '+node.name,path:template.cover,license:'本專案原創',source:'https://gemini.google.com/app/7ad57691fbf8ae9e',author:'官網管理設計工作台 · Gemini 規劃協作',sha256:createHash('sha256').update(JSON.stringify(node)).digest('hex'),meta:{node,fontCss:template.project.settings.fontCss,industry:template.industry,dynamic:false,custom:false,productionEvidence:meta.productionEvidence}}));
}
for(const [i,name] of ['無塵室天車與載具','黃光微影工作站','液冷歧管與配線','工廠邊緣運算設備','雷射干涉量測桌','黃昏衛星通訊站','智慧倉儲搬運車','電路板光學檢測','溫室感測機器人','精密零件機械手臂','水下機器人測試槽','雷射加工與銅件','量子低溫冷凍機','晶圓微距探針台','矽光子封裝與光纖','光學真空鍍膜腔體','晶體生長研究爐','化學機械研磨平台'].entries()){
 const path='/library/generated/gemini-technology-'+String(i+1).padStart(2,'0')+'.png',bytes=await readFile('public'+path),m=await sharp(bytes).metadata();assets.push({...asset,id:'gemini-technology-scene-'+(i+1),name:name+' · 原創科技攝影',path,sha256:createHash('sha256').update(bytes).digest('hex'),source:'https://gemini.google.com/app/b6a0e6459514eece',meta:{...asset.meta,width:m.width,height:m.height,styles:['高科技應用場景'],prompt:'12個不同科技場景第'+(i+1)+'張；完整提示見 gemini-image-production.txt。'}});
}
for(const[prefix,industry,names]of [
 ['medical','醫療',['自動化細胞培養','研究用磁振造影線圈','手術導航光學追蹤','微流體晶片與流道','精密藥物質譜分析','無菌生物列印']],
 ['architecture','建築',['海岸混凝土美術館','竹構公共圖書館','紅磚工廠再生辦公','坡地階梯住宅群','張拉膜車站大廳','沙漠被動冷卻研究中心']],
])for(const[i,name]of names.entries()){
 const path='/library/generated/gemini-'+prefix+'-'+String(i+1).padStart(2,'0')+'.png',bytes=await readFile('public'+path),m=await sharp(bytes).metadata();
 assets.push({...asset,id:'gemini-'+prefix+'-scene-'+(i+1),name:name+' · 原創產業攝影',category:industry,tags:industry+' 原創 具體場景 官網背景',path,source:'https://gemini.google.com/app/b6a0e6459514eece',sha256:createHash('sha256').update(bytes).digest('hex'),meta:{...asset.meta,folder:industry,industry,width:m.width,height:m.height,styles:['產業空間與設備'],prompt:'六個獨立場景第'+(i+1)+'張；完整描述保留於Gemini協作對話。'}});
}
for(const [id,name,path,prompt,extra] of [['wafer-scan','光學晶圓掃描 · 完整設備動畫','/library/generated/gemini-wafer-scan.mp4','光學掃描頭沿晶圓直線掃描、鏡頭側移，10秒完整動畫。',{}],['overhead-transport','無塵室天車 · 晶圓盒搬運','/library/generated/gemini-overhead-transport.mp4','無塵室天車沿軌道搬運晶圓盒，10秒連續設備動作。',{sourceCompilation:'/library/generated/gemini-video-review-2.mp4',sourceRange:[10,20],duplicatePrefixRemoved:true}]]){
 if(id==='overhead-transport'&&!await access('public'+path).then(()=>true,()=>false))execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-ss','10','-i','public/library/generated/gemini-video-review-2.mp4','-t','10','-an','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','-y','public'+path]);
 const bytes=await readFile('public'+path);assets.push({...asset,id:'gemini-video-'+id,name,type:'video',path,sha256:createHash('sha256').update(bytes).digest('hex'),meta:{...asset.meta,dynamic:true,duration:10,prompt,productionEvidence:{reviewed:true,method:'核對完整MP4及多時點畫面，排除合輯重複前段；不拆影格計數',date:'2026-12-16'},...extra}});
}
for(let index=assets.length-1;index>=0;index--)if(assets[index].type==='image')assets.splice(index,1);
assets.push(...await buildPhotoAssets());
const gifReceipt=JSON.parse(await readFile('maintenance/records/20261216_產業素材重整/gif-download-receipt.json','utf8'));
const gifBytes=await readFile('public'+gifReceipt.path),gifInfo=await sharp(gifBytes,{animated:true}).metadata();
if(gifInfo.pages<2||createHash('sha256').update(gifBytes).digest('hex')!==gifReceipt.sha256)throw Error('動態圖來源或影格不符');
const gifPreview=await createImagePreview(resolve('.'),'gemini-probe-operation',gifBytes,{animated:true});
assets.push({id:'gemini-probe-operation',name:'探針量測平台 · 零件運作',type:'animated-image',category:'科技',tags:'科技 精密 探針 量測 設備 運作 動態 圖片',path:gifReceipt.path,license:'自有素材',source:gifReceipt.source,author:'本案原創描述 · Gemini 生成',sha256:gifReceipt.sha256,meta:{...gifPreview,industry:'科技',folder:'科技',dynamic:true,countsAs:1,width:gifInfo.width,height:gifInfo.pageHeight,frameCount:gifInfo.pages,duration:gifInfo.delay.reduce((a,b)=>a+b,0)/1000,origin:'Gemini 網頁協作',downloadOriginal:gifReceipt.originalName,productionEvidence:{method:'完整GIF解碼與多時點內容覆核，原始640×360、3秒；影格只作內部預覽，不計額外素材',reference:'gif-download-receipt.json',date:'2026-12-16'}}});
for(const a of assets)if(['template','block'].includes(a.type)){
 const content=a.type==='template'?a.meta.project:a.meta.node;
 a.meta.contentFingerprint=createHash('sha256').update(JSON.stringify(content,(key,value)=>key==='id'?undefined:value)).digest('hex');
 a.sha256=createHash('sha256').update(await readFile('public'+a.path)).digest('hex');
}
const refresh=process.env.STUDIO_REFRESH_STAGED_CATALOG==='1'&&folder.startsWith(resolve('qa')+'\\');
for(const asset of assets)if(refresh||!db.prepare('SELECT id FROM assets WHERE id=?').get(asset.id))putAsset(db,asset);
await writeFile('public/library/industry-catalog.json',JSON.stringify(assets,null,2));db.close();console.log(JSON.stringify({directory:folder,assets:assets.length,images:assets.filter(a=>a.type==='image').length,templates:12,blocks:assets.filter(a=>a.type==='block').length}));
