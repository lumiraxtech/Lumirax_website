import{clone,walk,validateProject}from'./core.mjs';import{createSeed}from'./seed.mjs';import{blockFromSpec}from'./block-spec.mjs';import{motionFromMaterial}from'./motion-material.mjs';
const industries=['科技','建築','文創','醫療','電競','餐飲'],slugs=['','discover','story','contact'];
const fonts={sans:'"Noto Sans TC Variable",sans-serif',serif:'"Noto Serif TC",serif',mono:'Consolas,"Microsoft JhengHei",monospace'};
export function compileSiteBlueprint(row,motions=[]){
 if(!row||!/^[a-z0-9-]{3,70}$/.test(row.id)||!industries.includes(row.industry)||typeof row.brand!=='string'||!row.brand.trim()||row.brand.length>70||typeof row.tagline!=='string'||row.tagline.length>80||typeof row.artDirection!=='string'||row.artDirection.length>220||!fonts[row.font])throw Error('整站識別、產業或品牌資料不正確');
 for(const key of ['accent','background','foreground'])if(!/^#[a-f\d]{6}$/i.test(row[key]||''))throw Error('整站色彩不正確');
 if(!Array.isArray(row.pages)||row.pages.length!==4||new Set(row.pages.map(p=>p.slug)).size!==4||slugs.some(s=>!row.pages.some(p=>p.slug===s)))throw Error('整站需要首頁、方案、故事與聯絡四頁');
 const base=createSeed();base.brand=row.brand;base.tagline=row.tagline;base.collections={};base.components=[];
 base.theme={dark:row.foreground,accent:row.accent,background:row.background,font:fonts[row.font],radius:8};
 base.settings={...base.settings,siteUrl:'https://'+row.id+'.example',navigation:slugs.filter(slug=>slug!=='contact').map(slug=>({label:row.pages.find(p=>p.slug===slug).name,href:'/'+slug})),fontCss:row.font==='serif'?['/library/fonts/families/noto-serif-tc/family.css']:[],footerText:row.brand+' · 虛構品牌原創範本',materialAttributions:[]};
 let effects=0;const media=new Set();
 base.pages=slugs.map((slug,index)=>{
  const p=row.pages.find(p=>p.slug===slug);if(typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.sections)||p.sections.length<2||p.sections.length>5)throw Error('整站每頁需要2至5個內容區域');
  if(!Array.isArray(p.effects)||p.effects.length<1)throw Error('整站每頁需有局部動態設計');
  const root=blockFromSpec({name:p.name,tree:['section',{}, {padding:'0'},p.sections]},row.id+'-'+index);root.responsive.mobile.padding='0';
  walk(root.children,n=>{if(n.type==='section')n.responsive={...n.responsive,mobile:{...n.responsive?.mobile,padding:'42px 6%'}};for(const k of ['src','backgroundImage'])if(n.props[k])media.add(n.props[k]);if(n.props.href&&!/^(\/|#|mailto:|tel:)/.test(n.props.href))throw Error('範本按鈕不使用外部網站');});
  for(const e of p.effects||[]){if(!Array.isArray(e.path)||e.path.length>10||e.path.some(i=>!Number.isInteger(i)||i<0))throw Error('整站動畫目標不正確');let target=root;for(const i of e.path)target=target?.children?.[i];const a=motions.find(a=>a.id===e.id);if(!target||!a)throw Error('整站動畫目標或效果不存在');target.motion=motionFromMaterial(a);effects++;}
  return {id:row.id+'-page-'+index,name:p.name,slug,locale:'zh-Hant',seo:{title:p.name+'｜'+row.brand,description:String(p.description||row.tagline).slice(0,300)},nodes:[root]};
 });
 if(!effects||!media.size)throw Error('整站需包含實際影像及局部動畫設計');
 return [false,true].map(dynamic=>{const project=clone(base);project.name=row.brand+' · '+(dynamic?'動態敘事':'靜態精選');if(!dynamic)for(const p of project.pages)walk(p.nodes,n=>{delete n.motion;});const errors=validateProject(project);if(errors.length)throw Error(errors.join('；'));return {id:'gemini-site-'+row.id+(dynamic?'-dynamic':'-static'),name:project.name,project,industry:row.industry,folder:row.industry,styles:[row.artDirection],dynamic,pageCount:4,media:[...media],cover:[...media][0]};});
}
