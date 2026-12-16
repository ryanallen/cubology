const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
  const running = !turning && !reduced.matches && !document.hidden;
  update?.({running});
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
    if(!turning && !reduced.matches)
      update?.({eye:[e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1]});
  },{passive:true});
  sync();
}

export function animate(){
  let started=false;
  function refresh(){
    if(!started && !reduced.matches){
      started=true;
      setup().catch(()=>{document.querySelector('#fire').classList.remove('ready')});
    }
    sync();
  }
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',sync);
  refresh();
}
