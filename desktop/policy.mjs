import {FLATICON_LOGIN_URL} from '../src/shared/flaticon-browser.mjs';
export function flaticonUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      ["flaticon.com", "www.flaticon.com"].includes(u.hostname) &&
      !u.port && !u.username &&
      !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}
export function flaticonEntryUrl(value) {
  return value===FLATICON_LOGIN_URL ? FLATICON_LOGIN_URL : flaticonUrl(value);
}
export function browserBounds(value, content) {
  if (
    !value ||
    !["x", "y", "width", "height"].every((k) => Number.isFinite(value[k]))
  )
    throw new Error("瀏覽區域不正確");
  const x = Math.max(0, Math.min(content.width - 1, Math.round(value.x))),
    y = Math.max(0, Math.min(content.height - 1, Math.round(value.y)));
  return {
    x,
    y,
    width: Math.max(1, Math.min(content.width - x, Math.round(value.width))),
    height: Math.max(1, Math.min(content.height - y, Math.round(value.height))),
  };
}
export const iconDownload = (name) => /\.(png|svg|gif|webp)$/i.test(name);
export function allowedWebNavigation(value) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      !u.username&&!u.password&&
      (u.hostname==='accounts.google.com'||
        (u.hostname==='id.magnific.com' && (!u.searchParams.has('client_id') || u.searchParams.getAll('client_id').every(id=>id==='flaticon')))||
        ["flaticon.com", "freepik.com"].some(
        (d) => u.hostname === d || u.hostname.endsWith("." + d),
      ))
    );
  } catch {
    return false;
  }
}
// Only public page identity crosses the bridge; OAuth query values stay native.
export function browserDisplayUrl(value) {
  try {
    const u=new URL(value);
    if(!allowedWebNavigation(value))return '';
    const display=new URL(u.origin+u.pathname);
    if(flaticonUrl(value) && u.pathname==='/search' && u.searchParams.has('word'))
      display.searchParams.set('word',u.searchParams.get('word'));
    return display.href;
  } catch { return ''; }
}
