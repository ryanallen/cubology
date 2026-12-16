import {faces,tiles,add,dot,cross,rotate} from './geometry.js';

export const colors={
  U:['white','#fff6e6','#b5abac'], R:['red','#ff3830','#a20012'],
  F:['green','#32e683','#007843'], D:['yellow','#ffec36','#d09800'],
  L:['orange','#ff8b25','#c53b02'], B:['blue','#4195ff','#152bb2']
};

// Paint the glass once at high resolution, then project it onto each tile.
function glass(face,center){
  const tile=document.createElement('canvas');
  tile.width=tile.height=192;
  const c=tile.getContext('2d');
  function inset(p,r,fill,stroke,width=2){
    c.beginPath();
    c.roundRect(p,p,192-2*p,192-2*p,r);
    c.fillStyle=fill;
    c.fill();
    if(stroke){
      c.strokeStyle=stroke;
      c.lineWidth=width;
      c.stroke();
    }
  }
  function gradient(x,y,...stops){
    const g=c.createLinearGradient(0,0,x,y);
    for(const [offset,color] of stops) g.addColorStop(offset,color);
    return g;
  }
  c.fillStyle='#0d0708';
  c.fillRect(0,0,192,192);
  const edge=gradient(67,192,[0,'#ffd2a7'],[.12,'#352524'],[.43,'#140f10'],[.88,'#090608'],[1,'#ad6540']);
  inset(2,18,'#100b0b',edge,4);
  if(!face) return tile;
  const [,light,dark]=colors[face];
  const liquid=gradient(0,192,[0,light],[.12,dark],[.25,dark],[.29,light],
    [.31,dark],[.85,light],[1,dark]);
  inset(9,13,liquid,'#050407',3);
  c.clip();
  const shade=gradient(192,0,[0,'#000b'],[.18,'#0001'],[.64,'#fff0'],[.93,'#18030333'],[1,'#000a']);
  c.fillStyle=shade;
  c.fillRect(0,0,192,192);
  // Small bubbles catch the light below the surface.
  let seed=face.charCodeAt(0);
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<170;i++){
    const x=14+164*random(),y=58+122*random(),r=.4+random()**5*3;
    c.fillStyle='rgba(255,249,216,'+random()*.32+')';
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
  }
  const reflection=gradient(92,192,[0,'#fff9'],[.23,'#ffeedb1c'],[.235,'#0002'],
    [.62,'#0000'],[.95,'#fff1'],[1,'#fff9']);
  inset(10,13,reflection,'#fff6',2);
  inset(16,10,'transparent','#fff3');
  c.fillStyle='#fff8';
  for(const [x,y,r] of [[37,31,2],[44,27,1.4],[155,43,2.7],[160,38,1],[26,152,1.4]]){
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
  }
  if(center){
    c.font='bold 66px Arial';
    c.textAlign='center';
    c.fillStyle='#140906bb';
    c.fillText(face,96,121);
  }
  return tile;
}

export function createBoard(canvas,onTurn,canTurn){
  const ctx=canvas.getContext('2d');
  const materials={};
  for(const f in faces) materials[f]=[glass(f,false),glass(f,true)];
  const inside=glass();
  let yaw=-.64, pitch=.51, state, motion, drag;
  let targets=[];

  function draw(colors=state,turn=null){
    state=colors;
    motion=turn;
    const size=canvas.width, unit=size/5.35;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const right=[cy,0,sy],down=[-sy*sp,-cp,cy*sp],eye=[-sy*cp,sp,cy*cp];
    const project=p=>[dot(p,right),dot(p,down)];
    ctx.resetTransform();
    ctx.clearRect(0,0,size,size);
    targets=[];

    function paint(tile,texture,spin){
      const transform=v=>spin?rotate(v,turn.axis,turn.angle):v;
      const normal=transform(tile.normal);
      const light=dot(normal,eye);
      if(light<.001) return;
      const [a,b]=project(transform(tile.u)),[c,d]=project(transform(tile.v));
      const [x,y]=project(add(transform(tile.pos),normal,.5));
      const ox=.5+(x-(a+c)/2)/5.35, oy=.5+(y-(b+d)/2)/5.35;
      ctx.setTransform(a*unit,b*unit,c*unit,d*unit,ox*size,oy*size);
      ctx.drawImage(texture,-.003,-.003,1.006,1.006);
      ctx.fillStyle='rgba(8,3,6,'+Math.max(0,.19-.13*light-.12*normal[1])+')';
      ctx.fillRect(0,0,1,1);
      if(!turn) targets.push({tile,ox,oy,a,b,c,d});
    }
    function layer(moving){
      // The cut exposes two dark inner surfaces while the layer turns.
      if(turn){
        const n=turn.axis;
        const [,u,v]=faces[turn.face];
        for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
          paint({normal:moving?n.map(x=>-x):n,u,v,
            pos:add(add(u.map(x=>x*i),v,j),n,moving?1:0)},inside,moving);
        }
      }
      for(const tile of tiles){
        if(turn && (dot(tile.pos,turn.axis)===1)!==moving) continue;
        paint(tile,materials[state[tile.index]][tile.index%9===4?1:0],moving);
      }
    }
    if(turn){
      const near=dot(turn.axis,eye)>0;
      layer(!near);
      layer(near);
    }else layer(false);
  }
  new ResizeObserver(()=>{
    if(!canvas.clientWidth) return;
    canvas.width=canvas.height=Math.min(1500,Math.round(canvas.clientWidth*Math.max(1.5,devicePixelRatio)));
    draw(state,motion);
  }).observe(canvas);

  function look(x,y){
    yaw=x;
    pitch=Math.max(-1.48,Math.min(1.48,y));
    draw(state,motion);
  }
  function hit(x,y){
    return targets.find(({ox,oy,a,b,c,d})=>{
      const det=a*d-b*c;
      const u=5.35*((x-ox)*d-(y-oy)*c)/det;
      const v=5.35*((y-oy)*a-(x-ox)*b)/det;
      return u>=0 && u<=1 && v>=0 && v<=1;
    });
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || motion) return;
    const rect=canvas.getBoundingClientRect();
    const x=e.clientX,y=e.clientY;
    const target=canTurn() && hit((x-rect.left)/rect.width,(y-rect.top)/rect.height);
    canvas.setPointerCapture(e.pointerId);
    drag={x,y,yaw,pitch,target,width:rect.width,id:e.pointerId};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    const {target,width}=drag;
    if(!target || target.tile.index%9===4){
      look(drag.yaw+dx*5/width,drag.pitch+dy*4/width);
      return;
    }
    if(!drag.axis){
      if(Math.hypot(dx,dy)<7) return;
      const {tile,a,b,c,d}=target;
      // Compare the swipe with the projected row and column. Only the
      // outer layers have a fixed center to turn around.
      const choices=[
        {along:tile.u,x:a,y:b},{along:tile.v,x:c,y:d}
      ].map(({along,x,y})=>{
        const axis=cross(tile.normal,along);
        const side=dot(tile.pos,axis);
        const length=Math.hypot(x,y);
        return {axis:axis.map(t=>t*side),x:x*side/length,y:y*side/length,
          score:Math.abs(side*(x*dx+y*dy)/length)};
      });
      const best=choices.sort((p,q)=>q.score-p.score)[0];
      if(best.score<3) return;
      drag.axis=best.axis;
      drag.face=Object.keys(faces).find(f=>dot(faces[f][0],best.axis)===1);
      drag.dir=best;
    }
    const distance=drag.dir.x*dx+drag.dir.y*dy;
    drag.angle=Math.max(-Math.PI/2,Math.min(Math.PI/2,distance*7/width));
    draw(state,drag);
  };
  function release(e){
    if(drag?.id!==e.pointerId) return;
    const {face,angle,width}=drag;
    drag=null;
    if(!face) return;
    const commit=e.type==='pointerup' && Math.abs(angle)>Math.min(.3,7*17/width);
    onTurn(face+(angle>0?"'":''),angle,commit);
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
  return {
    draw,
    look:(dx,dy)=>{if(!drag) look(yaw+dx,pitch+dy)},
    get dragging(){return !!drag}
  };
}
