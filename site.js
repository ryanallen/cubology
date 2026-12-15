import {animate} from './atmosphere.js';
import {films} from './films.js';

const $ = id => document.getElementById(id);
const notes = $('notes'), cinema = $('cinema'), ambient = $('ambience');
const sound = $('sound'), expand = $('expand');
let enabled=false;
async function ambience(){
  const play = enabled && !document.hidden && !cinema.open;
  if(play){
    try { await ambient.play(); }
    catch(error){ if(error.name!=='AbortError') enabled=false; }
  } else ambient.pause();
  sound.setAttribute('aria-pressed',enabled);
  sound.lastElementChild.textContent=enabled?'Sound on':'Sound off';
}
sound.onclick=()=>{enabled=!enabled;ambience()};
document.addEventListener('visibilitychange',ambience);
expand.hidden=!document.fullscreenEnabled;
expand.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.addEventListener('fullscreenchange',()=>{
  expand.setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Enter full screen');
});
for(const dialog of [notes,cinema]) dialog.querySelector('.close').onclick=()=>dialog.close();
$('info').onclick=()=>{
  if(!$('glass').childElementCount) buildCube();
  notes.showModal();
};
function buildCube(){
  const faces=['rotateY(0deg)','rotateY(90deg)','rotateY(180deg)','rotateY(270deg)','rotateX(90deg)','rotateX(-90deg)'];
  for(let row=-1;row<=1;row++){
    const layer=document.createElement('div');
    layer.className='layer';
    layer.style.setProperty('--row',row);
    for(let x=-1;x<=1;x++) for(let z=-1;z<=1;z++){
      const block=document.createElement('div');
      block.className='block';
      block.style.setProperty('--x',x);
      block.style.setProperty('--z',z);
      for(const face of faces){
        const side=document.createElement('i');
        side.style.setProperty('--rotate',face);
        block.append(side);
      }
      layer.append(block);
    }
    $('glass').append(layer);
  }
}
$('copy').onclick=async()=>{
  const link=document.querySelector('link[rel=canonical]').href;
  try{
    await navigator.clipboard.writeText(link);
    $('copy').lastElementChild.textContent='Link copied';
    setTimeout(()=>$('copy').lastElementChild.textContent='Copy page link',2200);
  }catch{window.prompt('Copy the link to Cubology',link)}
};

function play(film){
  const video=document.createElement('video');
  video.controls=true;
  video.playsInline=true;
  video.src=film.url;
  video.setAttribute('aria-label',film.label);
  $('screen').replaceChildren(video);
  if(!cinema.open) cinema.showModal();
  ambience();
  for(const b of $('formats').children) b.setAttribute('aria-pressed',b.textContent===film.label);
  video.play().catch(()=>{});
}
cinema.onclose=()=>{$('screen').replaceChildren();ambience()};
if(films.length){
  $('soon').hidden=true;
  $('watch').hidden=false;
  $('watch').onclick=()=>play(films.find(f=>!!f.portrait===(innerHeight>innerWidth))||films[0]);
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
