const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motion = document.querySelector('#motion');
let paused = reduced.matches;
let update, resume;
let turning=false;

// Keep full-screen compositing out of the way of pointer and key input.
// Leave the last frame in place between consecutive moves.
export function cubeMotion(active){
  clearTimeout(resume);
  if(active){
    if(!turning) update?.({running:false});
    turning=true;
  }else{
    resume=setTimeout(()=>{turning=false;sync()},450);
  }
}

function sync(){
  const running = !turning && !paused && !document.hidden && !document.querySelector('dialog[open]');
  update?.({running});
  document.documentElement.classList.toggle('paused',paused);
  motion.setAttribute('aria-label',motion.title=paused?'Resume motion':'Pause motion');
  motion.querySelector('path').setAttribute('d',paused?'M4 2L18 10L4 18Z':'M4 2h4v16H4zM12 2h4v16h-4z');
}

async function setup(){
  const image=document.querySelector('.plate');
  const fire=document.querySelector('#fire');
  const embers=document.querySelector('#embers');
  await image.decode();
  const signal=message=>fire.classList.toggle('ready',message==='ready');
  // Send the decoded frame once. Resizing and pointer input need only numbers.
  if(window.Worker && window.createImageBitmap && fire.transferControlToOffscreen){
    const worker=new Worker(new URL('./renderer.js?fixed',import.meta.url),{type:'module'});
    const bitmap=await createImageBitmap(image);
    const a=fire.transferControlToOffscreen();
    const b=embers.transferControlToOffscreen();
    worker.onmessage=({data})=>signal(data);
    worker.onerror=()=>{worker.terminate();signal('lost');update=null};
    worker.postMessage({image:bitmap,fire:a,embers:b},[bitmap,a,b]);
    update=data=>worker.postMessage(data);
  }else{
    const {start}=await import('./renderer.js?fixed');
    update=start({image,fire,embers},signal);
  }
  new ResizeObserver(()=>{
    update?.({size:[fire.clientWidth,fire.clientHeight,devicePixelRatio]});
  }).observe(fire);
  addEventListener('pointermove',e=>{
    if(!turning && !paused && !document.querySelector('dialog[open]'))
      update?.({eye:[e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1]});
  },{passive:true});
  sync();
}

export function animate(){
  let started=false;
  function toggle(off){
    paused=off;
    if(!started && !paused){
      started=true;
      setup().catch(()=>{motion.hidden=true});
    }
    sync();
  }
  motion.onclick=()=>toggle(!paused);
  reduced.addEventListener('change',()=>toggle(reduced.matches));
  document.addEventListener('visibilitychange',sync);
  const observer=new MutationObserver(sync);
  for(const dialog of document.querySelectorAll('dialog'))
    observer.observe(dialog,{attributes:true,attributeFilter:['open']});
  toggle(paused);
}
