import {centers,normalized,solved,turn,angleOf,scramble} from './geometry.js?fixed';
import {createBoard,colors} from './board.js?liquid';

export function createGame(onMotion){
  const $=id=>document.getElementById(id);
  const board=createBoard($('puzzle'),manual,()=>!auto && !mixing && !busy,onMotion);
  const mix=$('scramble'),hint=$('hint'),solve=$('solve'),step=$('step'),status=$('turns');
  const keys={};
  let state=solved,position=solved,count=0,worker,solution=[],pending=false,auto=false;
  let busy=false,mixing=false,timer;
  const queue=[];
  const display=move=>move.replace("'","′");
  function message(move){
    const color=colors[centers(state)[move[0]]][0];
    if(move[1]==='2') return 'Turn '+color+' twice';
    return 'Turn '+color+(move[1]?' counterclockwise':' clockwise');
  }
  function update(text,move){
    status.textContent=text;
    for(const f in keys) keys[f].classList.toggle('next',f===move?.[0]);
    step.hidden=!move || auto;
    const unavailable=mixing || position===solved || pending || busy || queue.length>0;
    mix.disabled=mixing || busy || auto;
    hint.disabled=unavailable || auto;
    solve.disabled=!auto && unavailable;
    solve.lastElementChild.textContent=auto?'Stop':'Solve';
    solve.querySelector('path').setAttribute('d',auto?'M5 5h10v10H5Z':'M4 4l6 6-6 6m7-12 6 6-6 6');
  }
  function progress(){
    return count?count+' move'+(count===1?'':'s'):'';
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
    if(!busy) update(position===solved && count?'Solved in '+progress():progress());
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
    update(display(move)+' · '+message(move),move);
    if(auto) timer=setTimeout(()=>animate(move,0,true),330);
  }
  function animate(move,start,commit){
    busy=true;
    const face=move[0];
    const end=commit?angleOf(move):0;
    const manualDuration=start?Math.min(190,Math.abs(end-start)*140):240;
    const duration=start===end || document.documentElement.classList.contains('paused')?0:
      mixing?80:auto?350:queue.length?120:manualDuration;
    if(!auto) update(mixing?'Scrambling…':progress());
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
        if('MES'.includes(face)) labelKeys();
        if(!mixing) count++;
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
      if(position===solved){
        auto=false;
        update(count?'Solved in '+progress():progress());
      }else if(auto) suggest();
      else update(progress()+(commit && count?' · '+display(move):''));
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
    count=0;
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
  step.onclick=()=>manual(solution[0]);
  const names={U:'Top',D:'Bottom',L:'Left',R:'Right',F:'Front',B:'Back'};
  function labelKeys(){
    for(const [face,color] of Object.entries(centers(state))){
      const button=keys[face];
      button.style.setProperty('--color',colors[color][1]);
      button.title=names[face]+' ('+colors[color][0]+')';
      button.setAttribute('aria-label',face+', '+button.title);
    }
  }
  for(const face in names){
    const button=document.createElement('button');
    button.textContent=face;
    button.onclick=e=>manual(face+(e.shiftKey?"'":''));
    keys[face]=button;
    $('faces').append(button);
  }
  labelKeys();
  // Firefox moves focus to the body when the active button is disabled.
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    const face=e.key.toUpperCase();
    if(!keys[face] && !['M','E','S'].includes(face)) return;
    if(!e.repeat) manual(face+(e.shiftKey?"'":''));
    e.preventDefault();
  });
  board.draw(state);
  mix.addEventListener('click',()=>{
    prepare();
    worker?.postMessage(null);
  },{once:true});
  return stop;
}
