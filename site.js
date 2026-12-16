import {animate} from './atmosphere.js';
import {films} from './films.js';

const $ = id => document.getElementById(id);
const notes = $('notes'), cinema = $('cinema'), ambient = $('ambience');
const game = $('game'), panels = [notes,cinema,game];
const sound = $('sound'), expand = $('expand');
let enabled = false;
function ambience(){
  if(enabled && !document.hidden && !cinema.open){
    ambient.play().catch(error=>{
      if(error.name==='AbortError') return;
      enabled=false;
      sound.setAttribute('aria-pressed','false');
      sound.lastElementChild.textContent='Retry sound';
    });
  } else ambient.pause();
  sound.setAttribute('aria-pressed',enabled);
  sound.lastElementChild.textContent=enabled?'Sound on':'Sound off';
}
sound.onclick=()=>{enabled=!enabled;ambience()};
document.addEventListener('visibilitychange',ambience);
addEventListener('pagehide',()=>ambient.pause());
addEventListener('pageshow',ambience);

expand.hidden=!document.fullscreenEnabled;
expand.onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {expand.hidden=true}
};
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement;
  expand.setAttribute('aria-label',full?'Exit full screen':'Enter full screen');
  expand.querySelector('path').setAttribute('d',full
    ?'M2 9H9V2M15 2V9H22M22 15H15V22M9 22V15H2'
    :'M2 9V2H9M15 2H22V9M22 15V22H15M9 22H2V15');
});

function show(dialog){
  if(dialog.open) return;
  if(history.state?.panel!==dialog.id) history.pushState({panel:dialog.id},'',location.href);
  dialog.showModal();
  dialog.scrollTop=0;
}
for(const dialog of panels){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    if(history.state?.panel===dialog.id) history.back();
  });
}
addEventListener('popstate',()=>{
  for(const dialog of panels){
    if(dialog.open && history.state?.panel!==dialog.id) dialog.close();
  }
  if(history.state?.panel==='notes') openInfo();
  if(history.state?.panel==='game') openGame();
  if(history.state?.panel==='cinema' && films.length) watch();
});
let puzzle,model;
function openGame(){
  show(game);
  puzzle??=import('./game.js').then(({createGame})=>createGame(game));
}
$('play').onclick=openGame;
function openInfo(){
  show(notes);
  model??=import('./cube.js').then(({createCube})=>createCube($('glass'),notes));
}
$('info').onclick=openInfo;
let copied;
$('copy').onclick=async()=>{
  const link=document.querySelector('link[rel=canonical]').href;
  try{
    await navigator.clipboard.writeText(link);
    $('copy').lastElementChild.textContent='Link copied';
    clearTimeout(copied);
    copied=setTimeout(()=>$('copy').lastElementChild.textContent='Copy page link',2200);
  }catch{window.prompt('Copy the link to Cubology',link)}
};

const screen=$('screen');
function clearScreen(){
  const video=screen.querySelector('video');
  if(video){
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  screen.replaceChildren();
}
function play(film){
  const previous=screen.querySelector('video');
  const time=previous?.currentTime||0;
  const resume=!previous || !previous.paused;
  if(previous?.getAttribute('src')===film.url) return;
  clearScreen();
  show(cinema);
  ambience();
  for(const b of $('formats').children) b.setAttribute('aria-pressed',b.textContent===film.label);
  if(film.embed){
    const frame=document.createElement('iframe');
    frame.allow='autoplay; fullscreen; picture-in-picture';
    frame.title='Cubology, '+film.label;
    frame.src=film.embed;
    screen.append(frame);
    return;
  }
  const video=document.createElement('video');
  video.controls=true;
  video.playsInline=true;
  video.loop=true;
  video.setAttribute('aria-label','Cubology, '+film.label);
  video.onloadedmetadata=()=>{if(time>0 && time<video.duration) video.currentTime=time};
  video.onerror=()=>{
    if(!video.isConnected) return;
    const message=document.createElement('p');
    message.textContent='This film could not play here. ';
    const link=document.createElement('a');
    link.textContent='Open the video';
    link.href=film.url;
    message.append(link);
    screen.replaceChildren(message);
  };
  screen.append(video);
  video.src=film.url;
  if(resume) video.play().catch(()=>{});
}
function watch(){
  play(films.find(f=>!!f.portrait===(innerHeight>innerWidth))||films[0]);
}
cinema.onclose=()=>{clearScreen();ambience()};
if(films.length){
  $('soon').hidden=true;
  $('watch').hidden=false;
  $('watch').onclick=watch;
  for(const film of films){
    const link=document.createElement('a');
    link.textContent=film.label+' \u2197';
    link.href=film.url;
    $('links').append(link);
    if(films.length>1){
      const button=document.createElement('button');
      button.textContent=film.label;
      button.onclick=()=>play(film);
      $('formats').append(button);
    }
  }
}
animate();
