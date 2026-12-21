const unit=value=>Number.isFinite(value)?Math.min(1,Math.max(0,value)):0;

export function scrollVideoProgress(top,height,viewport){
 if(![top,height,viewport].every(Number.isFinite)||height<=viewport)return 0;
 return unit(-top/(height-viewport));
}

export function scrollVideoTime(progress,duration,frameRate=30){
 if(!Number.isFinite(duration)||duration<=0)return 0;
 const fps=Number.isFinite(frameRate)&&frameRate>0?frameRate:30;
 // Keep the end inside the final source frame rather than seeking past EOF.
 const last=Math.max(0,duration-Math.min(1/fps,duration/2));
 return unit(progress)*last;
}

export function createScrollVideoSeeker(video,frameRate=30){
 let progress=0,disposed=false;
 const flush=()=>{
  if(disposed||video.readyState<1||video.seeking||!Number.isFinite(video.duration)||video.duration<=0)return;
  const target=scrollVideoTime(progress,video.duration,frameRate);
  if(Math.abs(video.currentTime-target)>.004)video.currentTime=target;
 };
 video.addEventListener('loadedmetadata',flush);
 video.addEventListener('seeked',flush);
 return {
  setProgress(value){progress=unit(value);flush();},
  dispose(){disposed=true;video.removeEventListener('loadedmetadata',flush);video.removeEventListener('seeked',flush);},
 };
}
