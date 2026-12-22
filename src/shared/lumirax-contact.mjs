import {walk} from './core.mjs';

export const LUMIRAX_COMPANY_CONTACT = {
  address: '新北市中和區板南路671號3樓',
  phone: '+886 02 2226 0186',
  email: 'official.team@lumiraxtech.com',
  businessHours: '周一到周五 09:00~18:30',
  taxId: '62254730',
};
const labels = {address: '公司地址', businessHours: '營業時間'};

export function lumiraxPhoneHref(phone) {
  const prefix = phone.trim().startsWith('+') ? '+' : '';
  const digits = phone.replace(/\D/g, '');
  return digits ? 'tel:' + (prefix + digits).replace(/^\+8860/, '+886') : undefined;
}

// Update only contact fields explicitly owned by this site. Ordinary page copy
// and all existing node IDs, layout, animation and media remain intact.
export function updateLumiraxContact(project, changes) {
  if (project.settings.siteIdentity !== 'lumirax') throw new Error('僅適用洸研官網');
  const contact = {...project.settings.companyContact};
  for (const field of Object.keys(LUMIRAX_COMPANY_CONTACT)) {
    if (changes[field] !== undefined) {
      if (typeof changes[field] !== 'string' || changes[field].length > 300) throw new Error('公司聯絡欄位格式不正確');
      contact[field] = changes[field];
    }
  }
  project.settings.companyContact = contact;
  for (const page of project.pages) walk(page.nodes, node => {
    const field = node.props.companyContactField;
    if (node.type === 'text' && Object.hasOwn(labels, field)) {
      node.props.text = `${labels[field]}：${contact[field] || ''}`;
    }
  });
  return project;
}

// Explicit initial content update. Re-running this does not duplicate nodes;
// subsequent edits use updateLumiraxContact without recreating deleted content.
export function installLumiraxContact(project, contact = LUMIRAX_COMPANY_CONTACT) {
  if (project.settings.siteIdentity !== 'lumirax') throw new Error('僅適用洸研官網');
  const targets = [
    ['contact', '公司窗口'], ['inquiry', '聯絡窗口'],
    ['partnership', '聯絡窗口'],
  ];
  const ids = new Set();
  for (const page of project.pages) walk(page.nodes, n => ids.add(n.id));
  for (const [slug, name] of targets) {
    const page = project.pages.find(p => p.slug === slug);
    let container;
    if (page) walk(page.nodes, n => {if (n.type === 'section' && n.name === name) container = n;});
    if (!container) throw new Error(`找不到聯絡資訊位置：${slug}`);
    for (const field of Object.keys(labels)) {
      let node = container.children.find(n => n.props.companyContactField === field);
      if (!node && field === 'address') node = container.children.find(n => n.type === 'text' && n.props.text === '公司地址與接待時間待補。');
      if (!node) {
        const id = `lx-company-contact-${slug}-${field}`;
        if (ids.has(id)) throw new Error(`聯絡資訊節點重複：${id}`);
        node = {id, name: labels[field], type: 'text', props: {}, style: {}, children: []};
        container.children.push(node);ids.add(id);
      }
      node.name = labels[field];
      node.props.companyContactField = field;
      node.props.layoutRole = 'company-contact-value';
    }
  }
  return updateLumiraxContact(project, contact);
}
