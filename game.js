import {layers,centers,normalized,solved,turn,angleOf,scramble} from './geometry.js?fixed';
import {createBoard,colors} from './board.js?minimal';

export function createGame(onMotion){
  const $=id=>document.getElementById(id);
  const board=createBoard($('puzzle'),manual,()=>!auto && !mixing && !busy,onMotion);
  const mix=$('scramble'),hint=$('hint'),solve=$('solve'),status=$('turns');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let state=solved,position=solved,worker,solution=[],pending=false,auto=false;
  let busy=false,mixing=false,timer;
  const queue=[];
  const names={U:'top',D:'bottom',L:'left',R:'right',F:'front',B:'back'};
  function message(move){
    const face=move[0],color=colors[centers(state)[face]][0];
    const direction=move[1]==='2'?'twice':move[1]?'counterclockwise':'clockwise';
    return 'Turn the '+names[face]+' face ('+color+') '+direction+'.';
  }
  function update(text=''){
    status.textContent=text;
    const unavailable=mixing || position===solved || pending || busy || queue.length>0;
    mix.disabled=mixing || busy || auto;
    hint.disabled=unavailable || auto;
    solve.disabled=!auto && unavailable;
    solve.lastElementChild.textContent=auto?'Stop':'Solve';
    solve.querySelector('path').setAttribute('d',auto?'M5 5h10v10H5Z':'M4 4l6 6-6 6m7-12 6 6-6 6');
  }
  function prepare(){
    if(worker) return;
    try{
      worker=new Worker(new URL('./solver.js?fixed',import.meta.url));
      worker.onmessage=({data})=>{
        if(data.state!==position || !pending) return;
        pending=false;
        solution=data.moves;
        suggest();
      };
      worker.onerror=failed;
    }catch{failed()}
  }
  function failed(){
    worker?.terminate();
    worker=null;
    const waiting=pending;
    auto=pending=false;
    if(waiting) update('Could not find a move. Try again.');
  }
  function stop(){
    clearTimeout(timer);
    auto=pending=false;
    if(!busy) update();
  }
  function suggest(){
    if(!solution.length){
      pending=true;
      update('Finding a move…');
      prepare();
      worker?.postMessage(position);
      return;
    }
    const move=solution[0];
    update(auto?'':message(move));
    if(auto) timer=setTimeout(()=>animate(move,0,true),330);
  }
  function animate(move,start,commit){
    busy=true;
    const face=move[0];
    const end=commit?angleOf(move):0;
    const manualDuration=start?Math.min(190,Math.abs(end-start)*140):240;
    const duration=start===end || reduced.matches?0:
      mixing?80:auto?350:queue.length?120:manualDuration;
    if(!auto) update();
    // A late frame after idle must not consume the rest of the turn.
    const maxStep=start?32:Math.min(32,duration/6);
    let previous=performance.now(),elapsed=0;
    function frame(now){
      elapsed+=Math.min(Math.max(0,now-previous),maxStep);
      previous=now;
      const t=duration?Math.min(1,elapsed/duration):1;
      if(t<1){
        const angle=start+(end-start)*(.5-.5*Math.cos(Math.PI*t));
        board.draw(state,{face,angle});
        requestAnimationFrame(frame);
        return;
      }
      if(commit){
        state=turn(state,move);
        position=normalized(state);
        // Keep a hint only along the verified solution, including a half
        // turn played by hand as two separate quarter turns.
        if(solution[0]===move) solution.shift();
        else if(solution[0]===face+'2') solution[0]=move;
        else solution=[];
      }
      busy=false;
      if(queue.length) return animate(queue.shift(),0,true);
      board.draw(state);
      mixing=false;
      if(position===solved) auto=false;
      if(auto) suggest();
      else update();
    }
    frame(previous);
  }
  function manual(move,angle=0,commit=true){
    if(mixing || auto || board.dragging) return;
    if(busy){
      queue.push(move);
      return;
    }
    stop();
    animate(move,angle,commit);
  }
  mix.onclick=()=>{
    if(board.dragging) return;
    stop();
    solution=[];
    mixing=true;
    const moves=scramble();
    queue.push(...moves.splice(-5));
    state=moves.reduce(turn,state);
    animate(queue.shift(),0,true);
  };
  hint.onclick=()=>{if(!board.dragging) suggest()};
  solve.onclick=()=>{
    if(auto) return stop();
    if(board.dragging) return;
    auto=true;
    suggest();
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey) return;
    const face=e.key.toUpperCase();
    if(!Object.hasOwn(layers,face)) return;
    if(!e.repeat) manual(face+(e.shiftKey?"'":''));
    e.preventDefault();
  });
  board.draw(state);
  mix.addEventListener('click',()=>{
    prepare();
    worker?.postMessage(null);
  },{once:true});
}
