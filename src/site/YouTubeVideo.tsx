import {Play} from 'lucide-react';
import type {StudioNode} from '../shared/types';
import {assetPath} from '../shared/core.mjs';
import {youtubeEmbedUrl} from '../shared/external-video.mjs';
import './youtube-video.css';

export function YouTubeVideo({node,design}:{node:StudioNode;design:boolean}) {
  const src=youtubeEmbedUrl(node.props.youtubeUrl,window.location.origin);
  const title=node.props.title||node.name||'YouTube 影片';
  if(!src)return <div className="empty-media">請輸入有效的 YouTube 影片網址</div>;
  return <div className="youtube-video">
    {design?<div className="youtube-video-design">
      {assetPath(node.props.poster)&&<img src={assetPath(node.props.poster)} alt={title+'封面'}/>}
      <span><Play size={32}/><strong>{title}</strong><small>在官網預覽中播放</small></span>
    </div>:<iframe
      src={src}
      title={title}
      loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin"
      allow="encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
    />}
  </div>;
}
