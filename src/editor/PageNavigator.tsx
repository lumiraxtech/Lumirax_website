import {useState} from 'react';
import {FileText,Search} from 'lucide-react';
import type {Page} from '../shared/types';
export function PageNavigator({pages,current,select}:{pages:Page[];current:string;select:(page:Page)=>void}){
 const [q,setQ]=useState('');
 const filtered=pages.filter(p=>(p.name+' '+p.slug).toLowerCase().includes(q.trim().toLowerCase()));
 const grouped=pages.some(p=>p.group),groups=grouped?[...new Set(filtered.map(p=>p.group||'其他頁面'))]:['全部頁面'];
 const rows=(items:Page[])=>items.map(pg=><button className={'page-row '+(pg.id===current?'active':'')} key={pg.id} onClick={()=>select(pg)}><FileText size={13}/><span>{pg.name}</span>{pg.slug===''&&<small>首頁</small>}</button>);
 return <><label className="page-search"><Search size={14}/><input aria-label="搜尋網站頁面" placeholder="搜尋頁面名稱或網址" value={q} onChange={e=>setQ(e.target.value)}/></label>{groups.map(group=>grouped?<details className="page-folder" open key={group}><summary>{group}<small>{filtered.filter(p=>(p.group||'其他頁面')===group).length}</small></summary>{rows(filtered.filter(p=>(p.group||'其他頁面')===group))}</details>:rows(filtered))}{!filtered.length&&<p className="field-help">找不到符合的頁面。</p>}</>;
}
