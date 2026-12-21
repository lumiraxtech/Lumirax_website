import sharp from 'sharp';import{writeFile,mkdir}from'node:fs/promises';
const files=Array.from({length:6},(_,i)=>'public/library/generated/gemini-industry-'+String(i+1).padStart(2,'0')+'.png');
const composite=await Promise.all(files.map(async(file,i)=>({input:await sharp(file).resize(480,270,{fit:'inside'}).png().toBuffer(),left:(i%3)*480,top:Math.floor(i/3)*300})));
await mkdir('maintenance/records/20261216_產業素材重整',{recursive:true});await sharp({create:{width:1440,height:600,channels:3,background:'#ffffff'}}).composite(composite).jpeg({quality:90}).toFile('maintenance/records/20261216_產業素材重整/background-review.jpg');console.log('僅驗收縮圖，不列入素材庫。');
