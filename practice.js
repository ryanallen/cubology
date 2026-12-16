import {drawKey} from './board.js?practice';
import {layers,normalized,solved,turn} from './geometry.js?practice';

const $=id=>document.getElementById(id);

function controls(dragging,toggle){
  const guide=$('guide');
  const names={L:'Left',M:'Middle',R:'Right',U:'Up',E:'Equator',D:'Down',F:'Front',S:'Standing',B:'Back'};
  const keys={};
  let active,frame;
  function stop(){
    cancelAnimationFrame(frame);
    if(active) drawKey(keys[active],active);
    active=null;
  }
  function demo(face,reverse){
    stop();
    const canvas=keys[face],sign=reverse?1:-1;
    active=face;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      drawKey(canvas,face,sign*.45);
      return;
    }
    const start=performance.now();
    function step(now){
      const t=Math.max(0,now-start)/1050;
      if(t>=1) return stop();
      drawKey(canvas,face,sign*.72*(1-Math.cos(2*Math.PI*t)));
      frame=requestAnimationFrame(step);
    }
    frame=requestAnimationFrame(step);
  }
  for(const [face,name] of Object.entries(names)){
    const button=document.createElement('button');
    const canvas=document.createElement('canvas');
    keys[face]=canvas;
    canvas.width=canvas.height=192;
    canvas.setAttribute('aria-hidden','true');
    const key=document.createElement('kbd');
    key.textContent=face;
    button.append(canvas,key,' '+name);
    button.onclick=e=>demo(face,e.shiftKey);
    button.onpointerenter=e=>{if(e.pointerType==='mouse') demo(face,e.shiftKey)};
    $('moves').append(button);
    drawKey(canvas,face);
  }
  for(const dialog of [guide,$('result')]){
    dialog.querySelector('.close').onclick=()=>dialog.close();
    dialog.onclick=e=>{
      if(e.target!==dialog) return;
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dialog.close();
    };
  }
  guide.onclose=stop;
  $('keys').onclick=()=>{if(!dragging()) guide.showModal()};
  $('timer').onclick=()=>{if(!dragging()) toggle()};
  document.addEventListener('keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey || $('result').open || dragging()) return;
    const face=e.key.toUpperCase();
    if(e.key==='?'){
      if(!e.repeat) guide.open?guide.close():guide.showModal();
    }else if(face==='P'){
      if(!e.repeat){
        if(guide.open) guide.close();
        toggle();
      }
    }else if(guide.open && Object.hasOwn(keys,face)){
      if(!e.repeat) demo(face,e.shiftKey);
    }else return;
    e.preventDefault();
  });
}

function net(canvas,state){
  const c=canvas.getContext('2d');
  const palette={U:'#fff8ec',D:'#ffda49',F:'#34c989',B:'#4485fa',R:'#ff554d',L:'#ff932b'};
  const offsets=[[1,0],[2,1],[1,1],[1,2],[0,1],[3,1]];
  c.clearRect(0,0,384,288);
  for(let i=0;i<state.length;i++){
    const [x,y]=offsets[Math.floor(i/9)];
    c.fillStyle=palette[state[i]];
    c.beginPath();
    c.roundRect(96*x+31*(i%3)+3,96*y+31*(Math.floor(i/3)%3)+3,28,28,4);
    c.fill();
  }
}

function duration(ms){
  const minutes=Math.floor(ms/60000);
  const seconds=((ms%60000)/1000).toFixed(3);
  return minutes?minutes+':'+seconds.padStart(6,'0'):seconds;
}

// Pair consecutive identical quarter turns without dropping moves or undos.
export function reconstruction(moves){
  const sequence=[];
  for(const m of moves){
    if(m[1]!=='2' && sequence.at(-1)===m) sequence[sequence.length-1]=m[0]+'2';
    else sequence.push(m);
  }
  let htm=0,qtm=0;
  for(const m of sequence){
    const cost=layers[m[0]].depth===0?2:1;
    htm+=cost;
    qtm+=cost*(m[1]==='2'?2:1);
  }
  return {moves:sequence.join(' '),htm,qtm,stm:sequence.length,etm:sequence.length};
}

function average(times,n){
  const sorted=times.slice(-n).sort((a,b)=>a-b);
  return duration(Math.round(sorted.slice(1,-1).reduce((a,b)=>a+b,0)/(n-2)));
}

async function copy(text,target){
  try{
    await navigator.clipboard.writeText(text);
    return 'Copied';
  }catch{
    const range=document.createRange();
    range.selectNodeContents(target);
    const selection=getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return 'Select Copy';
  }
}

export function createPractice(initial,dragging){
  const panel=$('practice'),timer=$('timer'),elapsed=$('elapsed'),caption=$('copyStatus');
  const description=caption.textContent;
  let current=initial,round,clock,notice,selected;
  const storage='cubology.practice';
  let history=[];
  try{
    const saved=JSON.parse(sessionStorage.getItem(storage));
    if(Array.isArray(saved)) history=saved;
  }catch{}
  const times=history.filter(s=>!s.assisted).map(s=>s.ms);
  function tick(){
    clearTimeout(clock);
    if(panel.hidden || !round.start || round.finished || round.complete || round.auto) return;
    elapsed.textContent=duration(Math.floor(performance.now()-round.start));
    clock=setTimeout(tick,40);
  }
  function show(state){
    current=state;
    if(!panel.hidden) net($('liveNet'),state);
  }
  controls(dragging,()=>{
    panel.hidden=!panel.hidden;
    if(!panel.hidden && !round.finished) round.timed=true;
    timer.setAttribute('aria-pressed',String(!panel.hidden));
    show(current);
    tick();
  });
  function notation(state,scramble){
    if(round.initial!==state) return;
    round.scramble=scramble;
    $('notation').textContent=scramble || 'Generating scramble…';
    $('copy').disabled=!scramble;
  }
  function reset(state,scramble){
    round={initial:state,expected:state,moves:[]};
    panel.classList.remove('celebrating');
    clearTimeout(notice);
    caption.textContent=description;
    notation(state,scramble);
    show(state);
    const last=history.at(-1);
    $('review').hidden=!last;
    elapsed.textContent=last?duration(last.ms):'0.000';
    $('timing').textContent=last?(last.assisted?'Assisted':'Last time'):'First turn starts the timer';
  }
  reset(initial);
  $('copy').onclick=async()=>{
    const source=round;
    const message=await copy(round.scramble,$('notation'));
    if(source!==round) return;
    caption.textContent=message;
    clearTimeout(notice);
    notice=setTimeout(()=>caption.textContent=description,1600);
  };
  function move(m,started){
    if(!panel.hidden) round.timed=true;
    const end=performance.now();
    const resume=round.auto;
    round.auto=false;
    if(!round.start){
      round.start=started;
      $('timing').textContent=round.assisted?'Assisted':'';
      tick();
    }else if(resume) tick();
    round.end=end;
    round.moves.push(m);
    // The input can run ahead of the animation. Stop on the solving input.
    round.expected=turn(round.expected,m);
    if(normalized(round.expected)===solved){
      round.complete=true;
      clearTimeout(clock);
      elapsed.textContent=duration(Math.round(end-round.start));
    }
  }
  function assist(){
    round.assisted=true;
    $('timing').textContent='Assisted';
    if(!round.start) elapsed.textContent='0.000';
  }
  function finish(){
    clearTimeout(clock);
    round.finished=true;
    panel.classList.add('celebrating');
    if(round.auto){
      elapsed.textContent='—';
      $('timing').textContent='Auto solve';
      return;
    }
    if(!round.timed && panel.hidden) return;
    const ms=Math.round(round.end-round.start);
    const stats=reconstruction(round.moves);
    const {initial,scramble,assisted}=round;
    history.push({...stats,initial,scramble,assisted,ms});
    if(!assisted) times.push(ms);
    try{sessionStorage.setItem(storage,JSON.stringify(history))}catch{}
    elapsed.textContent=duration(ms);
    $('timing').textContent=assisted?'Assisted':'Solved';
    $('review').hidden=false;
    review(history.length-1);
  }
  function review(index){
    selected=index;
    const item=history[index];
    $('older').hidden=$('newer').hidden=history.length<2;
    $('older').disabled=index===0;
    $('newer').disabled=index===history.length-1;
    const title=index===history.length-1?'Last solve':'Solve '+(index+1);
    $('resultTitle').textContent=title+(item.assisted?' · Assisted':'');
    $('finalTime').textContent=duration(item.ms);
    const tps=item.ms?(item.etm*1000/item.ms).toFixed(2):'—';
    $('metrics').replaceChildren();
    const names={HTM:'Half turns',QTM:'Quarter turns',STM:'Slice turns',ETM:'Execution turns',TPS:'Execution turns per second'};
    for(const [label,value] of Object.entries({HTM:item.htm,QTM:item.qtm,STM:item.stm,ETM:item.etm,TPS:tps})){
      const metric=document.createElement('span');
      metric.textContent=value+' '+label;
      metric.title=names[label];
      $('metrics').append(metric);
    }
    const summary=[];
    if(times.length) summary.push('Session best '+duration(Math.min(...times)));
    for(const n of [5,12]) if(times.length>=n) summary.push('Ao'+n+' '+average(times,n));
    $('averages').textContent=summary.join('   ·   ');
    $('previous').textContent=item.scramble || 'Unavailable';
    $('record').textContent=item.moves;
    net($('net'),item.initial);
    $('copyResult').textContent='Copy solve';
  }
  $('older').onclick=()=>review(selected-1);
  $('newer').onclick=()=>review(selected+1);
  $('review').onclick=()=>{
    review(history.length-1);
    $('result').showModal();
  };
  $('copyResult').onclick=async()=>{
    const item=history[selected];
    const text=[$('resultTitle').textContent+' · '+duration(item.ms),'Scramble  '+$('previous').textContent,
      'Moves  '+item.moves,Array.from($('metrics').children,m=>m.textContent).join(' · ')].join('\n');
    $('copyResult').textContent=await copy(text,$('record'));
  };
  return {
    get enabled(){return !panel.hidden},
    get complete(){return round.complete},
    reset,show,notation,move,assist,finish,
    automatic(m){
      round.auto=true;
      assist();
      round.expected=turn(round.expected,m);
      round.moves.push(m);
    },
    unavailable(){if(!round.scramble) $('notation').textContent='Scramble unavailable'}
  };
}
