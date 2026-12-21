import {clone,safeStyle,assetPath,safeLink} from './core.mjs';
const propsByType={section:['backgroundImage'],grid:['backgroundImage'],heading:['text','level'],text:['text'],image:['src','alt'],button:['text','href'],spacer:[],icon:['src','size','alt'],form:['title','button','success'],tabs:['title','items','presentation'],accordion:['items']};
export function blockFromSpec(row,prefix='generated'){
 if(!row||typeof row.name!=='string'||!Array.isArray(row.tree))throw Error('區塊資料不完整');
 let index=0;
 const parse=(value,depth=0)=>{
  if(depth>10||!Array.isArray(value)||value.length!==4)throw Error('區塊層級或節點欄位不正確');
  const[type,rawProps,rawStyle,children]=value;
  if(!propsByType[type]||!rawProps||Array.isArray(rawProps)||!rawStyle||Array.isArray(rawStyle)||!Array.isArray(children))throw Error('區塊包含不支援的節點');
  if(Object.keys(rawProps).some(k=>!propsByType[type].includes(k)))throw Error('區塊屬性不支援：'+Object.keys(rawProps).filter(k=>!propsByType[type].includes(k)).join(','));
  const style=safeStyle(rawStyle);
  if(Object.keys(style).length!==Object.keys(rawStyle).length)throw Error('區塊樣式含不支援或不安全的欄位：'+Object.keys(rawStyle).filter(k=>!(k in style)).join(','));
  if(style.position==='fixed'||style.position==='absolute')throw Error('區塊不使用覆蓋畫面的定位');
  const props=clone(rawProps);
  if(!['section','grid'].includes(type)&&children.length)throw Error('文字與互動元件不接受未呈現的子圖層');
  if(['tabs','accordion'].includes(type)){
   if(!Array.isArray(props.items)||props.items.length<(type==='tabs'?2:1)||props.items.length>12||props.items.some(item=>!item||Object.keys(item).some(k=>!['title','body'].includes(k))||typeof item.title!=='string'||!item.title.trim()||item.title.length>120||typeof item.body!=='string'||!item.body.trim()||item.body.length>2000))throw Error('分頁或摺疊內容不正確');
   if(type==='tabs'){if(props.title!==undefined&&(typeof props.title!=='string'||props.title.length>120))throw Error('分頁標題不正確');if(props.presentation&&props.presentation!=='content')throw Error('素材分頁使用可編輯內容呈現');props.presentation='content';}
  }
  for(const key of ['src','backgroundImage'])if(props[key]&&!assetPath(props[key]))throw Error('區塊素材僅接受本地路徑');
  if(props.href&&safeLink(props.href)!==props.href)throw Error('區塊連結不正確');
  if(['heading','text','button'].includes(type)&&(typeof props.text!=='string'||!props.text.trim()||props.text.length>1800))throw Error('區塊缺少可閱讀的文字');
  const node={id:prefix+'-'+(++index),name:String(props.text||props.alt||row.name).slice(0,80),type,props,style,children:[]};
  if(type==='grid'||style.display==='grid'){node.style.display='grid';node.responsive={tablet:{gridTemplateColumns:'1fr'},mobile:{gridTemplateColumns:'1fr',gap:20}};}
  if(type==='heading')node.responsive={mobile:{fontSize:props.level===1?38:28}};
  if(type==='image')node.responsive={mobile:{height:'auto',maxHeight:430}};
  node.children=children.map(v=>parse(v,depth+1));return node;
 };
 let node;
 if(typeof row.tree[0]==='string')node=parse(row.tree);
 else if(row.tree.length===1)node=parse(row.tree[0]);
 else node=parse(['section',{}, {padding:'0'},row.tree]);
 if(node.type!=='section'||index<5||index>100)throw Error('區塊需有完整區域與有意義的內容');
 node.name=row.name;node.responsive={...node.responsive,mobile:{...node.responsive?.mobile,padding:'40px 6%',height:'auto',minHeight:0}};
 return node;
}
export function blockStructure(node){
 const excluded=new Set(['color','background','backgroundColor','borderColor','boxShadow']);
 return {type:node.type,style:Object.fromEntries(Object.entries(node.style||{}).filter(([k])=>!excluded.has(k))),props:{level:node.props.level,background:!!node.props.backgroundImage},children:(node.children||[]).map(blockStructure)};
}
