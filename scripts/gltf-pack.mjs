export async function packGltf(source,read){
 const doc=structuredClone(source);if(doc?.asset?.version!=='2.0'||!Array.isArray(doc.meshes)||!doc.meshes.length||!Array.isArray(doc.buffers)||doc.buffers.length>30)throw Error('模型格式不正確');
 if((doc.extensionsRequired||[]).includes('KHR_draco_mesh_compression'))throw Error('此模型需要未啟用的壓縮解碼器');
 const uri=value=>{if(typeof value!=='string'||!value||value.length>300||/[\\:\0]/.test(value)||value.startsWith('/')||value.split('/').some(x=>x==='..'))throw Error('模型來源路徑不正確');return value;};
 const chunks=[],offsets=[];let length=0;
 const append=bytes=>{const at=length;chunks.push(bytes);length+=bytes.length;const pad=(4-length%4)%4;if(pad){chunks.push(Buffer.alloc(pad));length+=pad;}if(length>35_000_000)throw Error('模型超過本次網頁素材限制');return at;};
 const buffers=[];for(const buffer of doc.buffers){const bytes=Buffer.from(await read(uri(buffer.uri)));if(bytes.length!==buffer.byteLength)throw Error('模型緩衝長度不符');offsets.push(append(bytes));buffers.push(bytes);}
 for(const view of doc.bufferViews||[]){if(!Number.isInteger(view.buffer)||!buffers[view.buffer]||!Number.isInteger(view.byteLength)||(view.byteOffset||0)<0||(view.byteOffset||0)+view.byteLength>buffers[view.buffer].length)throw Error('模型緩衝範圍不正確');view.byteOffset=(view.byteOffset||0)+offsets[view.buffer];view.buffer=0;}
 doc.bufferViews=doc.bufferViews||[];
 for(const image of doc.images||[])if(image.uri){const path=uri(image.uri),mime=/\.png$/i.test(path)?'image/png':/\.jpe?g$/i.test(path)?'image/jpeg':/\.webp$/i.test(path)?'image/webp':null;if(!mime)throw Error('模型貼圖格式不正確');const bytes=Buffer.from(await read(path));image.bufferView=doc.bufferViews.length;doc.bufferViews.push({buffer:0,byteOffset:append(bytes),byteLength:bytes.length});image.mimeType=mime;delete image.uri;}
 doc.buffers=[{byteLength:length}];const raw=Buffer.from(JSON.stringify(doc)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),bin=Buffer.concat(chunks),out=Buffer.alloc(12+8+json.length+8+bin.length);out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(json.length,12);out.writeUInt32LE(0x4e4f534a,16);json.copy(out,20);out.writeUInt32LE(bin.length,20+json.length);out.writeUInt32LE(0x004e4942,24+json.length);bin.copy(out,28+json.length);return out;
}
