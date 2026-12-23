import type {Project} from '../shared/types';
import {Input,Select} from './Fields';
export function NavigationEditor({project,change}:{project:Project;change:(fn:(p:Project)=>void)=>void}){
 const nav=project.settings.navigation||[],choices=project.pages.map(p=>['/'+p.slug,p.name]);
 const technologyAnchors = project.pages.find(page=>page.slug==='technologies')?.nodes.flatMap(section=>
  section.children.filter(node=>node.props.layoutRole==='cards').flatMap(grid=>
   grid.children.filter(card=>typeof card.props.anchor==='string').map(card=>
    ['/technologies#'+card.props.anchor, '技術應用／'+card.name]))) ?? [];
 const destinations=(href:string,sectionHref:string)=>{
  const targets=sectionHref==='/technologies' ? [...choices,...technologyAnchors] : choices;
  return [
   ['#','無連結'],
   ...targets,
   ...(href==='#'||targets.some(([path])=>path===href)?[]:[[href,href]]),
  ];
 };
 const edit=(fn:(items:any[])=>void)=>change(p=>fn(p.settings.navigation));
 return <section className="navigation-editor"><h3>網站分類導覽</h3><p className="field-help">展開主分類可修改名稱、連結與子項目。所有變更會套用至全站。</p>
 {nav.map((item:any,i:number)=><details key={i}><summary>{item.label}<small>{(item.groups||[]).reduce((n:number,g:any)=>n+g.items.length,0)} 個子項目</small></summary><div className="field-grid"><Input label="主分類名稱" value={item.label} onChange={v=>edit(a=>{a[i].label=v;})}/><Select label="主分類連結" value={item.href} options={choices} onChange={v=>edit(a=>{a[i].href=v;})}/></div>
 <div className="row-buttons"><button disabled={i===0} onClick={()=>edit(a=>{[a[i-1],a[i]]=[a[i],a[i-1]];})}>上移</button><button disabled={i===nav.length-1} onClick={()=>edit(a=>{[a[i+1],a[i]]=[a[i],a[i+1]];})}>下移</button></div>
 {(item.groups||[]).map((g:any,j:number)=><fieldset key={j}><legend>區塊 {j+1}</legend><Input label="區塊名稱" value={g.label} onChange={v=>edit(a=>{a[i].groups[j].label=v;})}/>{g.image!==undefined&&<Input label="區塊圖片路徑" value={g.image} onChange={v=>edit(a=>{a[i].groups[j].image=v;})}/>}
 {g.items.map((child:any,k:number)=><div className="navigation-child" key={k}><div className="field-grid"><Input label="子項目名稱" value={child.label} onChange={v=>edit(a=>{a[i].groups[j].items[k].label=v;})}/><Select label="子項目連結" value={child.href} options={destinations(child.href,item.href)} onChange={v=>edit(a=>{a[i].groups[j].items[k].href=v;})}/></div>
 {item.href==='/industries'&&<Input label="產業英文名稱" value={typeof child.labelEn==='string'?child.labelEn:''} maxLength={120} onChange={v=>edit(a=>{a[i].groups[j].items[k].labelEn=v;})}/>}
 {child.description!==undefined&&<Input label="子項目說明" value={child.description} onChange={v=>edit(a=>{a[i].groups[j].items[k].description=v;})}/>}<button className="small-button" onClick={()=>edit(a=>{a[i].groups[j].items.splice(k,1);})}>移除此子項目</button></div>)}
 <button className="small-button" onClick={()=>edit(a=>{a[i].groups[j].items.push({label:'新子項目',href:choices[0][0]});})}>＋子項目</button></fieldset>)}
 <button className="small-button" onClick={()=>edit(a=>{a[i].groups??=[];a[i].groups.push({label:'新區塊',items:[]});})}>＋分類區塊</button></details>)}
 </section>;
}
