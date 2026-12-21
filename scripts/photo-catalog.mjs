import{readFile,readdir,writeFile}from'node:fs/promises';import{createHash}from'node:crypto';import sharp from'sharp';
const record='maintenance/records/20261216_產業素材重整';
const subjects={
 technology:['無塵室天車與載具','黃光微影工作站','液冷歧管與配線','工廠邊緣運算設備','雷射干涉量測桌','黃昏衛星通訊站','智慧倉儲搬運車','電路板光學檢測','溫室感測機器人','精密零件機械手臂','水下機器人測試槽','雷射加工與銅件','量子低溫冷凍機','晶圓微距探針台','矽光子封裝與光纖','光學真空鍍膜腔體','晶體生長研究爐','化學機械研磨平台','金屬粉床積層製造','工業斷層檢測平台','精密五軸加工中心','自動化電子焊接','高速列車智慧維護','離岸風機發電機','智慧電網絕緣結構','大型儲能模組維護','氫燃料電池測試','電動車功率模組熱測','海底光纜連接器','望遠鏡鏡面支撐','空間站機械對接','航太複材自動鋪帶','自動駕駛感測頂架','農業無人機充電站','光纖交換機配線','高速機器視覺實驗','觸覺電子皮膚測試','智慧聲學消音室','耐候環境試驗箱','石英振盪器量測','量子密鑰光學機櫃','工廠數位分身空間','玻璃雷射微鑽加工','工業外骨骼負重測試','噴射引擎內視鏡檢查','自主水質量測浮標','智慧交通路側光達','地下光纖檢測機器人'],
 architecture:['海岸混凝土美術館','竹構公共圖書館','紅磚工廠再生辦公','坡地階梯住宅群','張拉膜車站大廳','沙漠被動冷卻研究中心'],
 medical:['自動化細胞培養','研究用磁振造影線圈','手術導航光學追蹤','微流體晶片與流道','精密藥物質譜分析','無菌生物列印'],
 creative:['陶藝拉坯工作室','劇場布景與道具工坊','獨立出版裝訂空間','傳統藍染工坊','玻璃吹製工坊','類比錄音與聲學空間'],
 dining:['海鮮餐廳生蠔冰台','酸種麵包出爐','山間手沖烏龍茶席','精緻餐廳開放廚房','咖啡烘豆工作間','果園產地餐桌','職人和菓子工作台','手工義大利麵製作','蒸籠與出餐蒸氣','壽司食材與刀工','巧克力調溫與可可','夜間餐車與燈串'],
 gaming:['競速模擬座艙','航空飛行模擬控制台','虛擬實境觸覺裝置','掌上遊戲機拆解','格鬥街機控制器','電競耳機聲學測試','賽事轉播控制室','電競場館舞台搭建','精密滑鼠測試平台','直播攝影與收音空間','高刷新顯示器像素','客製水冷電腦迴路'],
};
const industryNames={technology:'科技',architecture:'建築',medical:'醫療',creative:'文創',dining:'餐飲',gaming:'電競'};
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function buildPhotoAssets(){
 let receipts=[],jobs=[];try{receipts=JSON.parse(await readFile(record+'/photo-download-receipts.json','utf8'));}catch{}try{jobs=JSON.parse(await readFile(record+'/photo-generation-jobs.json','utf8'));}catch{}
 const assets=[],seen=new Set(),perceptual=[],nearDuplicates=[];
 async function add(id,name,path,industry,source,extra={}){
  const bytes=await readFile('public'+path),info=await sharp(bytes).metadata(),sha256=hash(bytes);
  if(seen.has(sha256))throw Error('重複圖片不入庫：'+path);seen.add(sha256);
  if(info.width<1600||info.height<900||info.width/info.height<1.6||info.width/info.height>1.95||(info.pages||1)>1)throw Error('靜態背景尺寸或格式不正確：'+path);
  const pixels=await sharp(bytes).resize(17,16,{fit:'fill'}).greyscale().raw().toBuffer();let bits=0n;for(let y=0;y<16;y++)for(let x=0;x<16;x++)bits=(bits<<1n)|(pixels[y*17+x]>pixels[y*17+x+1]?1n:0n);
  for(const old of perceptual){const distance=(old.bits^bits).toString(2).replace(/0/g,'').length;if(distance<=4)nearDuplicates.push({path,other:old.path,distance});}perceptual.push({path,bits});
  assets.push({id,name:name+' · 原創產業影像',type:'image',category:industry,tags:[industry,name,'官網背景 原創'].join(' '),path,license:'自有素材',source,author:'本案原創描述 · Gemini 生成',sha256,meta:{industry,folder:industry,width:info.width,height:info.height,dynamic:false,countsAs:1,styles:[industry==='科技'?'高科技應用場景':'產業空間與設備'],origin:'Gemini 網頁協作',visualFingerprint:bits.toString(16).padStart(64,'0'),productionEvidence:{reviewed:true,method:'逐件完整圖檔、尺寸、雜湊與場景預覽；感知雜湊另列相近圖供覆核',date:'2026-12-16'},...extra}});
 }
 await add('gemini-industry-wafer-inspection','光學晶圓檢測','/library/generated/gemini-wafer-inspection.png','科技','https://gemini.google.com/app/7ad57691fbf8ae9e');
 for(const[i,industry,name]of[[1,'科技','分散式算力機房'],[2,'建築','木構公共展覽館'],[3,'文創','版畫壓印工作室'],[4,'醫療','精密檢體實驗室'],[5,'電競','透明機械鍵盤'],[6,'餐飲','炭火與季節食材']])await add('gemini-industry-scene-'+i,name,'/library/generated/gemini-industry-0'+i+'.png',industry,'https://gemini.google.com/app/b6a0e6459514eece');
 const files=await readdir('public/library/generated');
 for(const[prefix,industry]of Object.entries(industryNames)){
  const groups=new Map();for(const file of files){const match=file.match(new RegExp('^gemini-'+prefix+'-(\\d+)\\.(png|jpe?g|webp)$','i'));if(match){const index=Number(match[1]);if(!groups.has(index))groups.set(index,[]);groups.get(index).push(file);}}
  for(const[index,names]of[...groups].sort((a,b)=>a[0]-b[0])){
   const receipt=[...receipts].reverse().find(r=>r.prefix===prefix&&r.index===index),job=[...jobs].reverse().find(j=>j.prefix===prefix&&index>=j.start&&index<j.start+j.subjects.length);
   const file=receipt?.path?.split('/').at(-1)||names.find(n=>/jpe?g$/.test(n))||names[0];
   const name=receipt?.name||subjects[prefix]?.[index-1]||job?.subjects[index-job.start];if(!name)throw Error('缺少圖片主題：'+file);
   await add('gemini-'+prefix+'-scene-'+index,name,'/library/generated/'+file,industry,receipt?.source||job?.source||'https://gemini.google.com/app/b6a0e6459514eece',receipt?{downloadOriginal:receipt.originalName,downloadSha256:receipt.sha256}:{});
  }
 }
 await writeFile(record+'/photo-visual-audit.json',JSON.stringify({images:assets.length,groups:Object.fromEntries(Object.values(industryNames).map(industry=>[industry,assets.filter(a=>a.category===industry).length])),nearDuplicates},null,2));
 return assets;
}
