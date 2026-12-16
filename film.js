const $=id=>document.getElementById(id);
const film=$('film'),screen=$('player');
const play=$('play'),mute=$('mute'),seek=$('seek'),expand=$('expand');
const cuts={wide:'RFj3RGQQqh8',tall:'76RvvgL4wQY'};
let api,player,ticker;

// Connect to YouTube only when someone chooses Watch.
function loadAPI(){
  return api??=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    window.onYouTubeIframeAPIReady=resolve;
    script.src='https://www.youtube.com/iframe_api';
    script.onerror=()=>{script.remove(); api=null; reject()};
    document.head.append(script);
  });
}

function icon(button,label,path){
  if(button.title===label) return;
  button.title=label;
  button.setAttribute('aria-label',label);
  button.querySelector('path:last-child').setAttribute('d',path);
}
function progress(){
  seek.style.setProperty('--progress',100*seek.valueAsNumber/seek.max+'%');
  seek.setAttribute('aria-valuetext',Math.round(seek.valueAsNumber)+' seconds');
}
function sync(){
  const state=player.getPlayerState();
  const playing=state===1 || state===3;
  icon(play,playing?'Pause':state===0?'Replay':'Play',playing?'M6 5h4v14H6zm8 0h4v14h-4z':'M6 4v16l13-8z');
  const muted=player.isMuted();
  icon(mute,muted?'Unmute':'Mute',muted?'M16 9l6 6m0-6-6 6':'M16 9q3 3 0 6m3-9q6 6 0 12');
  const duration=player.getDuration();
  seek.disabled=!duration;
  if(duration && !seek.matches(':active')){
    seek.max=duration;
    seek.value=player.getCurrentTime();
    progress();
  }
}
play.onclick=()=>[1,3].includes(player.getPlayerState())?player.pauseVideo():player.playVideo();
mute.onclick=()=>player.isMuted()?player.unMute():player.mute();
seek.oninput=progress;
seek.onchange=()=>player.seekTo(seek.valueAsNumber,true);
function expanded(full){
  film.classList.toggle('expanded',full);
  icon(expand,full?'Exit full screen':'Full screen',full?'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5':'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5');
}
expand.onclick=()=>{
  if(document.fullscreenElement===screen) return document.exitFullscreen();
  if(film.classList.contains('expanded')) return expanded(false);
  expanded(true);
  // Keep the window-sized view when full screen is unavailable.
  if(document.fullscreenEnabled) screen.requestFullscreen().catch(()=>{});
};
screen.onfullscreenchange=()=>expanded(document.fullscreenElement===screen);

$('watch').onclick=async()=>{
  const tall=innerHeight>innerWidth;
  film.classList.toggle('tall',tall);
  const frame=document.createElement('iframe');
  frame.title='This Cube Controls Time';
  frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
  const url=`https://www.youtube-nocookie.com/embed/${tall?cuts.tall:cuts.wide}?autoplay=1&rel=0&playsinline=1`;
  frame.src=url+'&controls=0&enablejsapi=1&origin='+encodeURIComponent(location.origin);
  screen.append(frame);
  film.showModal();
  try{
    await loadAPI();
    if(!film.open || !frame.isConnected) return;
    player=new YT.Player(frame,{events:{
      onReady:({target})=>{
        if(target!==player) return;
        play.disabled=mute.disabled=false;
        sync();
        ticker=setInterval(sync,250);
      }
    }});
  }catch{
    // Retain playback controls if the API script is blocked.
    if(frame.isConnected) frame.src=url;
  }
};
film.querySelector('.close').onclick=()=>film.close();
film.onclick=e=>{
  if(e.target!==film) return;
  const box=film.getBoundingClientRect();
  if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) film.close();
};
film.onclose=()=>{
  clearInterval(ticker);
  if(document.fullscreenElement===screen) document.exitFullscreen();
  expanded(false);
  player?.destroy();
  player=null;
  screen.querySelector('iframe')?.remove();
  play.disabled=mute.disabled=seek.disabled=true;
  seek.value=0;
  seek.style.removeProperty('--progress');
};
