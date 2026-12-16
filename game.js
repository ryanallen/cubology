import {layers,centers,normalized,solved,turn,angleOf,randomState,align} from './geometry.js?practice';
import {createBoard,colors} from './board.js?slices';
import {createPractice} from './practice.js?slices';

function createGame(){
  const $=id=>document.getElementById(id);
  const puzzle=$('puzzle');
  const board=createBoard(puzzle,$('reflection'),manual);
  const hint=$('hint'),solve=$('solve'),status=$('turns');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let state=randomState();
  const practice=createPractice(state,()=>board.dragging);
  let next;
  let position=normalized(state),worker,solution=[],pending=false,auto=false;
  let busy=false,mixing=false,timer;
  const queue=[];
  let audio,horn;
  // Unlock playback during a gesture, even if the last turn happens later.
  function enableSound(){
    if(!window.AudioContext) return;
    try{
      if(!audio){
        audio=new AudioContext();
        horn=fetch('./horn.wav').then(r=>r.arrayBuffer())
          .then(data=>audio.decodeAudioData(data)).catch(()=>null);
      }
      if(audio.state==='suspended') audio.resume().catch(()=>{});
    }catch{}
  }
  puzzle.parentElement.addEventListener('pointerdown',clearPreview,true);
  puzzle.parentElement.addEventListener('pointerup',enableSound,true);
  solve.addEventListener('click',enableSound);

  const bloom=document.createElement('canvas');
  bloom.width=bloom.height=384;
  bloom.className='bloom';
  bloom.setAttribute('aria-hidden','true');
  puzzle.after(bloom);
  function light(source){
    const c=bloom.getContext('2d');
    c.clearRect(0,0,384,384);
    c.filter='blur(14px) brightness(190%)';
    c.drawImage(source,32,32,320,320);
    c.filter='blur(2px)';
    c.drawImage(source,32,32,320,320);
  }
  function celebrate(){
    auto=false;
    mixing=true;
    practice.finish();
    next={state:randomState()};
    prepare();
    worker?.postMessage({scramble:next.state});
    update();
    light(puzzle);
    const pulse=bloom.animate(reduced.matches?[{opacity:.48},{opacity:.48}]:
      [{opacity:0},{opacity:.93,offset:.36},{opacity:.38,offset:.78},{opacity:0}],reduced.matches?1150:500);
    horn?.then(buffer=>{
      if(!buffer || pulse.playState!=='running' || audio.state!=='running') return;
      const note=audio.createBufferSource();
      note.buffer=buffer;
      note.connect(audio.destination);
      note.start();
    });
    if(reduced.matches) return setTimeout(shuffle,1700);
    const start=performance.now();
    function frame(now){
      const ms=now-start-480;
      if(ms>=1540){
        board.draw(state);
        setTimeout(shuffle,180);
        return;
      }
      if(ms>0){
        const t=Math.min(1,ms/790,(1540-ms)/590);
        board.burst(1-(1-t)**3.2);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function shuffle(){
    solution=[];
    if(!next.scramble){
      // Even a slow or unavailable worker must never strand a solved board.
      state=next.state;
      position=state;
      board.draw(state);
      finishShuffle();
      update();
      return;
    }
    queue.push(...align(state),...next.scramble.split(' '));
    animate(queue.shift(),0,true);
  }
  function finishShuffle(){
    mixing=false;
    practice.reset(state,next.scramble);
    next=null;
  }
  const names={U:'top',D:'bottom',L:'left',R:'right',F:'front',B:'back'};
  function message(move){
    const face=move[0],color=colors[centers(state)[face]][0];
    const direction=move[1]==='2'?'twice':move[1]?'counterclockwise':'clockwise';
    return 'Turn the '+names[face]+' face ('+color+') '+direction+'.';
  }
  function update(text=''){
    status.textContent=text;
    const unavailable=mixing || position===solved || pending || busy || queue.length>0;
    board.locked=mixing || busy || auto;
    hint.disabled=unavailable || auto;
    solve.disabled=!auto && unavailable;
    solve.textContent=auto?'Stop':'Solve';
  }
  function prepare(){
    if(worker) return;
    try{
      worker=new Worker(new URL('./solver.js?practice',import.meta.url));
      worker.onmessage=({data})=>{
        if(data.scramble){
          if(next?.state===data.state) next.scramble=data.scramble;
          else practice.notation(data.state,data.scramble);
          return;
        }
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
    practice.unavailable();
    const waiting=pending;
    auto=pending=false;
    if(waiting) update('Could not find a move. Try again.');
  }
  function stop(){
    clearPreview();
    clearTimeout(timer);
    auto=pending=false;
    if(!busy) update();
  }
  let preview,hold;
  function clearPreview(){
    if(!preview && !hold) return;
    cancelAnimationFrame(preview);
    clearTimeout(hold);
    preview=hold=0;
    bloom.style.opacity='';
    board.draw(state);
  }
  function previewMove(move){
    const face=move[0];
    const twice=move[1]==='2';
    const tilt=move[1]==="'" ? .31 : -.31;
    function show(angle,intensity){
      light(board.draw(state,{face,angle,highlight:true}));
      bloom.style.opacity=intensity;
    }
    if(reduced.matches){
      show(0,.9);
      hold=setTimeout(clearPreview,1300);
      return;
    }
    const start=performance.now();
    function frame(now){
      const t=Math.max(0,now-start)/(twice?830:1100);
      if(t>=(twice?2:1)) return clearPreview();
      const ease=.5-.5*Math.cos(2*Math.PI*t);
      show(tilt*ease,Math.min(1,ease*2));
      preview=requestAnimationFrame(frame);
    }
    preview=requestAnimationFrame(frame);
  }
  function suggest(){
    clearPreview();
    if(!solution.length){
      pending=true;
      update('Finding a move…');
      prepare();
      worker?.postMessage(position);
      return;
    }
    const move=solution[0];
    update(auto?'':message(move));
    if(auto) timer=setTimeout(()=>animate(move,0,true),reduced.matches?120:35);
    else if(!board.dragging){
      practice.assist();
      previewMove(move);
    }
  }
  function animate(move,start,commit){
    busy=true;
    if(auto) practice.automatic(move);
    const face=move[0];
    const end=commit?angleOf(move):0;
    const manualDuration=start?Math.min(190,Math.abs(end-start)*140):240;
    const fast=practice.enabled && !auto && !mixing;
    const duration=start===end || reduced.matches?0:
      mixing?65:auto?(move[1]==='2'?205:155):fast?(queue.length?45:75):queue.length?120:manualDuration;
    if(!auto && !mixing) update();
    // A late frame after idle must not consume the rest of the turn.
    const maxStep=start?32:Math.min(32,duration/(mixing || fast?3:6));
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
        practice.show(state);
        // Keep a hint only along the verified solution, including a half
        // turn played by hand as two separate quarter turns.
        if(solution[0]===move) solution.shift();
        else if(solution[0]===face+'2') solution[0]=move;
        else solution=[];
      }
      busy=false;
      if(queue.length) return animate(queue.shift(),0,true);
      board.draw(state,null,reduced.matches?null:{face,angle:end});
      if(mixing) finishShuffle();
      if(commit && position===solved) return celebrate();
      if(auto) suggest();
      else update();
    }
    frame(previous);
  }
  function manual(move,angle=0,commit=true,started=performance.now()){
    if(mixing || auto || board.dragging || practice.complete) return;
    if(commit) practice.move(move,started);
    if(busy){
      queue.push(move);
      return;
    }
    stop();
    animate(move,angle,commit);
  }
  hint.onclick=()=>{if(!board.dragging) suggest()};
  solve.onclick=()=>{
    if(auto) return stop();
    if(board.dragging) return;
    auto=true;
    suggest();
  };
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    const face=e.key.toUpperCase();
    if(!Object.hasOwn(layers,face)) return;
    if(!e.repeat){
      enableSound();
      manual(face+(e.shiftKey?"'":''));
    }
    e.preventDefault();
  });
  board.draw(state);
  update();
  prepare();
  worker?.postMessage({scramble:state});
}

createGame();
