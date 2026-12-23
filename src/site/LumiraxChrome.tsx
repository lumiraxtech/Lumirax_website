import {Fragment,useEffect,useRef,useState,type CSSProperties} from 'react';
import {ArrowRight,ArrowUpRight,ChevronDown,Menu,X,Search,ArrowUp,MapPin,Phone,Mail,Clock,Hash,Pencil,ScanLine} from 'lucide-react';
import type {Project,Page} from '../shared/types';
import {assetPath, safeLink} from '../shared/core.mjs';
import {LUMIRAX_COMPANY_CONTACT, lumiraxPhoneHref} from '../shared/lumirax-contact.mjs';
import {lumiraxFooterSettings,orderedFooterNavigation} from '../shared/lumirax-footer';
import {FooterCanvasSections} from './FooterCanvasSections';
import whiteLogoSvg from './assets/lumirax-logo-white.svg?raw';
import './lumirax-menu.css';

// Bundle the existing transparent white company mark with the site runtime so
// previews and exported sites share the same footer without an external file.
const whiteLogo='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(whiteLogoSvg);
type Props={project:Project;page:Page;link:(path:string)=>string};
type MenuLink = { label: string; labelEn?: string; href: string; description?: string };
type MenuGroup = { label: string; href?: string; image?: string; items: MenuLink[] };
type MenuItem = MenuLink & { groups?: MenuGroup[] };

const productSections = [
  { label: '產品介紹', anchor: 'overview' },
  { label: '應用場域', anchor: 'applications' },
  { label: '成像與分析流程', anchor: 'technology' },
  { label: '產品規格', anchor: 'specifications' },
];

function MegaMenu({item, project, link}: { item: MenuItem; project: Project; link: Props['link'] }) {
 const groups = item.groups || [];
 const industries = item.href === '/industries';
 const products = item.href === '/products';
 const technologies = item.href === '/technologies';
 const overview = project.pages.find(p => `/${p.slug}` === item.href);
 const homeIndustries = industries ? project.pages.find(p => !p.slug)?.nodes.find(n => n.props.layoutRole === 'industries') : undefined;
 const industryCards = homeIndustries?.children.find(n => n.props.layoutRole === 'industry-cards')?.children || [];
 const covers = new Map(industryCards.map(card => [card.props.href, assetPath(card.children.find(n => n.type === 'image')?.props.src)]));
 return <div className={`lx-mega-inner${products ? ' lx-mega-products' : ''}${technologies ? ' lx-mega-technologies' : ''}`}>
  <div className="lx-menu-intro">
   <h2>{item.label}</h2>
   {overview?.seo.description && <p>{overview.seo.description}</p>}
   <a href={link(item.href)}>{industries ? '查看所有產業' : `查看${item.label}總覽`}<ArrowUpRight size={16}/></a>
  </div>
  {industries ? <ul className="lx-industry-menu">
   {groups.flatMap(group => group.items).map(child => <li key={child.href}>
    <a href={link(child.href)}>
     {covers.get(child.href) && <img src={covers.get(child.href)} alt="" loading="lazy"/>}
     <span className="lx-industry-menu-name">{child.label}{typeof child.labelEn === 'string' && child.labelEn && <small lang="en">{child.labelEn}</small>}</span><ArrowUpRight size={16} aria-hidden="true"/>
    </a>
   </li>)}
  </ul> : <div className="lx-mega-grid">
   {groups.map(group => {
    const anchor = group.href?.split('#')[1];
    const technologySection = technologies && anchor ? overview?.nodes.find(node => node.props.anchor === anchor) : undefined;
    const technologyCards = technologySection?.children.find(node => node.props.layoutRole === 'cards')?.children || [];
    const groupEnglish = technologySection?.children.find(node => node.props.layoutRole === 'eyebrow')?.props.text;
    if (technologies) return <section className="lx-menu-group" key={group.label}>
     <h3>{group.href ? <a href={link(group.href)}>{group.label}</a> : group.label}
      {groupEnglish && <small lang="en">{groupEnglish}</small>}
     </h3>
     <ul className="lx-technology-menu">
      {group.items.map((child, index) => {
       const destinationAnchor = child.href.split('#')[1];
       const card = technologyCards.find(node => destinationAnchor && node.props.anchor === destinationAnchor)
        ?? technologyCards.find(node => node.name === child.label);
       const image = assetPath(card?.children.find(node => node.type === 'image')?.props.src);
       const copy = card?.children.find(node => node.props.layoutRole === 'card-copy');
       const english = child.labelEn || copy?.children.find(node => node.props.layoutRole === 'eyebrow')?.props.text;
       const title = <>
        {image ? <img src={image} alt="" loading="lazy"/> : <span className="lx-technology-menu-icon"><ScanLine size={20} aria-hidden="true"/></span>}
        <span className="lx-industry-menu-name">{child.label}{english && <small lang="en">{english}</small>}</span>
       </>;
       return <li key={index}>{child.href === '#' ? <div>{title}</div> : <a href={link(child.href)}>{title}<ArrowUpRight size={16} aria-hidden="true"/></a>}</li>;
      })}
     </ul>
    </section>;
    return <section className="lx-menu-group" key={group.label}>
    {products && assetPath(group.image) && <div className="lx-menu-product-visual"><img src={assetPath(group.image)} alt="" loading="lazy"/></div>}
    <div className="lx-menu-group-body">
     <h3>{group.href ? <a href={link(group.href)}>{group.label}</a> : group.label}</h3>
     {group.items.map((child, index) => {
      if (child.href === '#') return <div key={index} className="lx-menu-entry">
       <span className="lx-menu-link lx-menu-label">{child.label}</span>
      </div>;
      const destination = products ? project.pages.find(p => `/${p.slug}` === child.href) : undefined;
      const sections = destination ? productSections.filter(({anchor}) => destination.nodes.some(n => n.props.anchor === anchor)) : [];
      return <div key={child.href} className="lx-menu-entry">
       <a className="lx-menu-link" href={link(child.href)}><span>{child.label}{child.description && <small>{child.description}</small>}</span><ArrowUpRight size={16} aria-hidden="true"/></a>
       {sections.length > 0 && <div className="lx-product-shortcuts">
        {sections.map(({label,anchor}) => <a key={anchor} href={link(`${child.href}#${anchor}`)}>{label}</a>)}
       </div>}
      </div>;
     })}
    </div>
   </section>;})}
  </div>}
 </div>;
}

export function LumiraxHeader({project,page,link}:Props){
 const [open,setOpen]=useState<number|null>(null),[mobile,setMobile]=useState(false),[search,setSearch]=useState(false),[query,setQuery]=useState('');
 const header=useRef<HTMLElement>(null),buttons=useRef<Array<HTMLButtonElement|null>>([]),searchButton=useRef<HTMLButtonElement>(null),mobileButton=useRef<HTMLButtonElement>(null);
 const hoverClose=useRef<number>(undefined);
 const navigation: MenuItem[]=project.settings.navigation||[];
 const phone=project.settings.companyContact?.phone??LUMIRAX_COMPANY_CONTACT.phone;
 useEffect(()=>()=>window.clearTimeout(hoverClose.current),[]);
 useEffect(()=>{setOpen(null);setMobile(false);},[page.id]);
 useEffect(()=>{
  if(!location.hash)return;
  let id:string;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  // The preview loads its document asynchronously, after the browser's native
  // fragment navigation. Restore that destination once the site has mounted.
  const frame=requestAnimationFrame(()=>{
   const target=document.getElementById(id);
   if(target?.closest('.site-lumirax main'))target.scrollIntoView({block:'start',behavior:'instant'});
  });
  return()=>cancelAnimationFrame(frame);
 },[page.id]);
 useEffect(()=>{const close=(e:PointerEvent)=>{if(!header.current?.contains(e.target as Node)){setOpen(null);setSearch(false);}};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[]);
 const results=query.trim()?project.pages.filter(p=>(p.name+' '+p.seo.description).toLowerCase().includes(query.trim().toLowerCase())).slice(0,8):[];
 return <header className="lx-header" ref={header} onKeyDown={e=>{if(e.key==='Escape'&&(open!==null||search||mobile)){e.preventDefault();if(open!==null){buttons.current[open]?.focus();setOpen(null);}else if(search){searchButton.current?.focus();setSearch(false);}else{mobileButton.current?.focus();setMobile(false);}}}}>
  <div className="lx-utility"><span lang="en">See beyond the surface</span><div><a href={link('/documents')}>產品文件</a>{phone&&<a href={lumiraxPhoneHref(phone)}>{phone}</a>}<span>繁體中文</span></div></div>
  <div className="lx-nav-row"><a className="lx-brand" href={link('/')} aria-label="洸研科技 首頁"><img src={assetPath(project.settings.logo)} alt="LUMIRAX 洸研科技股份有限公司"/></a>
   <nav className={'lx-nav'+(mobile?' is-open':'')} aria-label="主選單" onClick={e=>{if((e.target as Element).closest('a')){setOpen(null);setMobile(false);setSearch(false);}}}>
    {navigation.map((item,i)=><div className="lx-nav-item" key={item.href} data-open={open===i || undefined}
     onPointerEnter={event=>{
      if(event.pointerType!=='mouse'||matchMedia('(max-width: 980px)').matches)return;
      window.clearTimeout(hoverClose.current);
      setOpen(item.groups?.length?i:null);
      if(item.groups?.length)setSearch(false);
     }}
     onPointerLeave={event=>{
      if(event.pointerType!=='mouse'||matchMedia('(max-width: 980px)').matches)return;
      const itemElement=event.currentTarget;
      window.clearTimeout(hoverClose.current);
      hoverClose.current=window.setTimeout(()=>{
       if(!itemElement.querySelector(':focus-visible'))setOpen(current=>current===i?null:current);
      },160);
     }}
     onBlur={event=>{
      if(!event.currentTarget.contains(event.relatedTarget)&&!event.currentTarget.matches(':hover')){
       setOpen(current=>current===i?null:current);
      }
     }}>
     <div className="lx-nav-control"><a href={link(item.href)} aria-current={'/'+page.slug===item.href?'page':undefined}>{item.label}</a>{!!item.groups?.length&&<button ref={el=>{buttons.current[i]=el;}} aria-label={'展開'+item.label} aria-expanded={open===i} aria-controls={'lx-menu-'+i} onClick={()=>{setSearch(false);setOpen(open===i?null:i);}}><ChevronDown size={14}/></button>}</div>
     {!!item.groups?.length&&<div className="lx-mega" id={'lx-menu-'+i} hidden={open!==i}>
      <MegaMenu item={item} project={project} link={link}/>
     </div>}
    </div>)}
   </nav>
   <div className="lx-nav-actions"><button ref={searchButton} aria-label="搜尋網站" aria-expanded={search} onClick={()=>{setSearch(!search);setOpen(null);}}><Search size={21}/></button><button ref={mobileButton} className="lx-mobile-toggle" aria-label={mobile?'關閉選單':'開啟選單'} aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>{mobile?<X/>:<Menu/>}</button></div>
  </div>
  {search&&<section className="lx-search"><label htmlFor="lx-search-input">您想了解什麼？</label><input autoFocus id="lx-search-input" type="search" placeholder="搜尋產品、產業、技術或支援" value={query} onChange={e=>setQuery(e.target.value)}/><div role="status">{query&&results.length===0?'找不到相關頁面，請試試其他關鍵字。':''}</div>{results.map(p=><a key={p.id} href={link('/'+p.slug)}>{p.name}<ArrowRight size={16}/></a>)}</section>}
  {open!==null&&<button className="lx-menu-backdrop" aria-label="收合分類選單" onClick={()=>setOpen(null)}/>}
 </header>;
}
export function LumiraxFooter({project,link,onEdit,onReorder}:Pick<Props,'project'|'link'>&{
 onEdit?:()=>void;
 onReorder?:React.ComponentProps<typeof FooterCanvasSections>['onReorder'];
}){
 const contact={...LUMIRAX_COMPANY_CONTACT, ...project.settings.companyContact};
 const footer=lumiraxFooterSettings(project);
 const actionLink=safeLink(footer.actionHref.trim());
 const privacyLink=safeLink(footer.privacyHref.trim());
 const careers=(project.settings.navigation as MenuItem[]|undefined)?.find(item=>item.href==='/careers');
 const logo=assetPath(footer.logo.trim())||assetPath(project.settings.logo);
 const footerLogo=logo==='/library/lumirax/logo-horizontal.png'?whiteLogo:logo;
 const contactRows=[
  {label:'公司地址', value:contact.address, Icon:MapPin},
  {label:'連絡電話', value:contact.phone, url:lumiraxPhoneHref(contact.phone), Icon:Phone},
  {label:'聯絡信箱', value:contact.email, url:'mailto:' + contact.email, Icon:Mail},
  {label:'營業時間', value:contact.businessHours, Icon:Clock},
  {label:'統一編號', value:contact.taxId, Icon:Hash},
 ];
 const sections = {
  message: (footer.title || footer.english || (footer.actionLabel && actionLink !== '#')) && <div className="lx-footer-lead">
   <div>
    {footer.title && <h2>{footer.title}</h2>}
    {footer.english && <p lang="en">{footer.english}</p>}
   </div>
   {footer.actionLabel && actionLink !== '#' && <a href={link(actionLink)}>{footer.actionLabel}<ArrowUpRight size={24}/></a>}
  </div>,
  details: <div className="lx-footer-grid" data-navigation-hidden={!footer.showNavigation || undefined}><div className="lx-footer-company">
   <a className="lx-brand" href={link('/')}><img src={footerLogo} alt={`${project.brand} ${footer.legalName}`.trim()}/></a>
   <dl className="lx-footer-contact">
    {contactRows.map(({label,value,url,Icon})=>value&&<div key={label}>
     <dt><Icon size={14} aria-hidden="true"/>{label}</dt><dd>{url?<a href={url}>{value}</a>:value}</dd>
    </div>)}
   </dl>
  </div>
  {footer.showNavigation && orderedFooterNavigation(project).map(item=><div key={item.href}><h3><a href={link(item.href)}>{item.label}</a></h3>{footer.showNavigationChildren && (item.groups||[]).flatMap(group=>group.items).filter(child=>child.href!=='#').map(child=><a key={child.href} href={link(child.href)}>{child.label}</a>)}</div>)}</div>,
  legal: <div className="lx-footer-bottom"><span>© {new Date().getFullYear()} {footer.legalName}</span>{footer.notice && <span>{footer.notice}</span>}{!footer.showNavigation && careers && <a href={link(careers.href)}>{careers.label}</a>}{footer.privacyLabel && privacyLink !== '#' && <a href={link(privacyLink)}>{footer.privacyLabel}</a>}<button onClick={()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})} aria-label="回到頂端"><ArrowUp size={18}/></button></div>,
 };
 const {order, alignment, contactArrangement, spacing, logoWidth} = footer.layout;
 return <footer className="lx-footer" data-editable-footer={onEdit ? 'true' : undefined}
  data-alignment={alignment} data-contact-arrangement={contactArrangement} data-spacing={spacing}
  style={{"--footer-logo-width": `${logoWidth}px`} as CSSProperties}
  onClickCapture={onEdit ? event=>{
   const target = event.target as Element;
   if (target.closest('.lx-footer-grip') || target.matches('.lx-footer-canvas-sections')) return;
   event.preventDefault();
   event.stopPropagation();
   onEdit();
  } : undefined}>
  {onEdit && <button type="button" className="lx-footer-edit"><Pencil size={15}/>編輯共用頁尾</button>}
  {onReorder
   ? <FooterCanvasSections order={order} sections={sections} onReorder={onReorder}/>
   : order.map(section => <Fragment key={section}>{sections[section]}</Fragment>)}
 </footer>;
}
