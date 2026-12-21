import {readFile,writeFile,readdir} from 'node:fs/promises';import sharp from 'sharp';import {createHash} from 'node:crypto';
const directory='maintenance/records/20261216_產業素材重整',report=[];
const fileNames=await readdir('public/library/generated');
for(const prefix of ['technology','medical','architecture','creative','dining','gaming']){
 const files=fileNames.filter(n=>new RegExp('^gemini-'+prefix+'-\\d+\\.(png|jpe?g|webp)$','i').test(n)).sort((a,b)=>Number(a.match(/-(\d+)\./)[1])-Number(b.match(/-(\d+)\./)[1]));if(!files.length)continue;
 const entries=[];for(const [index,name]of files.entries()){
  const i=index+1,file='public/library/generated/'+name,bytes=await readFile(file),info=await sharp(bytes).metadata();
  if(info.width<1600||info.height<900||info.width/info.height<1.6||info.width/info.height>1.95)throw Error(file+'尺寸不符');
  const sha256=createHash('sha256').update(bytes).digest('hex');if(report.some(r=>r.sha256===sha256))throw Error(file+'與其他成品相同');
  report.push({file,width:info.width,height:info.height,sha256});
  entries.push({input:await sharp(bytes).resize(360,203).jpeg({quality:86}).toBuffer(),left:((i-1)%3)*360,top:Math.floor(((i-1)%12)/3)*203});
 }
 for(let offset=0;offset<entries.length;offset+=12){const part=entries.slice(offset,offset+12);await sharp({create:{width:1080,height:Math.ceil(part.length/3)*203,channels:3,background:'#fff'}}).composite(part).jpeg({quality:90}).toFile(directory+'/'+prefix+'-batch-review-'+(offset/12+1)+'.jpg');}
}
await writeFile(directory+'/image-batch-integrity.json',JSON.stringify(report,null,2));console.log(JSON.stringify({images:report.length,unique:new Set(report.map(r=>r.sha256)).size}));
