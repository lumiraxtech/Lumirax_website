// Only a video ID is retained. User-supplied hosts and query strings never
// become an iframe destination or player configuration.
export function youtubeVideoId(value) {
  if (typeof value !== 'string') return '';
  const input=value.trim(),valid=id=>/^[A-Za-z0-9_-]{11}$/.test(id||'')?id:'';
  if (valid(input)) return input;
  try {
    const url=new URL(input);
    if(url.protocol!=='https:'||url.username||url.password||url.port) return '';
    if(url.hostname==='youtu.be') return valid(url.pathname.slice(1));
    if(!['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(url.hostname)) return '';
    if(url.pathname==='/watch') return valid(url.searchParams.get('v'));
    const match=url.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})\/?$/);
    return match?match[1]:'';
  }catch{return '';}
}

export function youtubeEmbedUrl(value, origin='') {
  const id=youtubeVideoId(value);
  if(!id)return '';
  const url=new URL('https://www.youtube-nocookie.com/embed/'+id);
  url.searchParams.set('playsinline','1');
  url.searchParams.set('rel','0');
  try{
    const page=new URL(origin);
    if(['http:','https:'].includes(page.protocol)&&!page.username&&!page.password)url.searchParams.set('origin',page.origin);
  }catch{/* A static file has no HTTP origin. */}
  return url.href;
}
