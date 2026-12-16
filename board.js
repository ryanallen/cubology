import {faces,layers,tiles,add,dot,cross,rotate} from './geometry.js?practice';
import {flight} from './flight.js';
import {createMechanism} from './mechanism.js';

export const colors={
  U:['white','#fff6e6','#b5abac'], R:['red','#ff3830','#a20012'],
  F:['green','#32e683','#007843'], D:['yellow','#ffec36','#d09800'],
  L:['orange','#ff8b25','#c53b02'], B:['blue','#4195ff','#152bb2']
};

function texture(size){
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  return tile;
}

// The square frame turns with the piece. Its rim looks the same after
// a quarter turn so it can meet the next face without changing edges.
function frame(){
  const tile=texture(192);
  const c=tile.getContext('2d');
  c.fillStyle='#0d0708';
  c.fillRect(0,0,192,192);
  const edge=c.createRadialGradient(96,96,90,96,96,131);
  edge.addColorStop(0,'#211818');
  edge.addColorStop(.7,'#69402f');
  edge.addColorStop(1,'#ffc393');
  for(const [p,r,stroke,width] of [[2,18,edge,4],[9,13,'#050407',3],[10,12,'#fff6',2]]){
    c.beginPath();
    c.roundRect(p,p,192-2*p,192-2*p,r);
    c.strokeStyle=stroke;
    c.lineWidth=width;
    c.stroke();
  }
  return tile;
}

// Cover the diagonal of the glass so the water and highlights can stay
// upright even when the corners of a tile point straight up and down.
function water(face){
  const tile=texture(256);
  const c=tile.getContext('2d');
  c.translate(32,32);
  function gradient(x,y,...stops){
    const g=c.createLinearGradient(0,0,x,y);
    for(const [offset,color] of stops) g.addColorStop(offset,color);
    c.fillStyle=g;
    c.fillRect(-32,-32,256,256);
  }
  const [,light,dark]=colors[face];
  gradient(0,192,[0,light],[.22,dark],[.38,dark],[.85,light],[1,dark]);
  gradient(192,0,[0,'#000b'],[.18,'#0001'],[.64,'#fff0'],[.93,'#18030333'],[1,'#000a']);
  // Small bubbles catch the light below the surface.
  let seed=face.charCodeAt(0);
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<170;i++){
    const x=14+164*random(),y=12+168*random(),r=.4+random()**5*3;
    c.fillStyle='rgba(255,249,216,'+random()*.32+')';
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
  }
  gradient(92,192,[0,'#fff9'],[.23,'#ffeedb1c'],[.48,'#0000'],[.95,'#fff1'],[1,'#fff9']);
  c.fillStyle='#fff8';
  for(const [x,y,r] of [[37,31,2],[44,27,1.4],[155,43,2.7],[160,38,1],[26,152,1.4]]){
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
  }

  return tile;
}

// The area above a horizontal cut through a tilted square is a trapezoid
// or a triangle. Keep one third air even when the tank stands on a corner.
function level(angle){
  const x=Math.abs(Math.cos(angle)),y=Math.abs(Math.sin(angle));
  const a=Math.max(x,y),b=Math.min(x,y);
  return 85*(b<=2*a/3?-a/3:Math.sqrt(8*a*b/3)-a-b);
}

function wave(ctx,angle,coverage,swell,ripple,light,air){
  ctx.rotate(angle);
  const h=level(angle);
  const path=new Path2D();
  const bubbles=new Path2D();
  for(let i=-16;i<=16;i++){
    const x=i/11;
    const y=h+swell*Math.sin(x*1.57)+ripple*Math.cos(x*3.14)
      -Math.min(4,4*x**8)+.2*swell*Math.sin(x*5);
    path.lineTo(x*85,y);
    if(i%4===1 || i===6 || i===-6){
      const r=.65+Math.abs(Math.sin(i*41))*(1+Math.abs(ripple)*.18);
      const cy=y+4+Math.abs(Math.cos(i*73))*(6+Math.abs(swell)*.32);
      bubbles.moveTo(x*85+r,cy);
      bubbles.arc(x*85,cy,r,0,2*Math.PI);
    }
  }
  const cap=new Path2D(path);
  cap.lineTo(128,-128);
  cap.lineTo(-128,-128);
  ctx.globalAlpha=coverage;
  ctx.fillStyle=air;
  ctx.fill(cap);
  ctx.fillStyle='#170d2073';
  ctx.fill(cap);
  ctx.fillStyle='#fff8';
  ctx.fill(bubbles);
  // A thin lens of light follows the moving crest. With the window flat
  // the water spreads over it, leaving only a faint moving caustic.
  ctx.globalAlpha=coverage+(1-coverage)*Math.min(.32,Math.abs(swell)*.014);
  ctx.strokeStyle=light+'88';
  ctx.lineWidth=12;
  ctx.stroke(path);
  ctx.strokeStyle=light;
  ctx.lineWidth=3;
  ctx.stroke(path);
  ctx.translate(0,-4);
  ctx.strokeStyle='#fffc';
  ctx.lineWidth=1.4;
  ctx.stroke(path);
}

function glass(face,rim){
  const liquid=water(face);
  const [,light,dark]=colors[face];
  const flat=texture(192),upright=texture(192),tilted=texture(192);
  const air=flat.getContext('2d').createLinearGradient(0,-90,0,-12);
  air.addColorStop(0,light);
  air.addColorStop(.27,dark);
  air.addColorStop(.6,dark+'c9');
  air.addColorStop(1,light+'66');
  function fill(tile,roll,angle,coverage,swell,ripple){
    const ctx=tile.getContext('2d');
    ctx.drawImage(rim,0,0);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(11,11,170,170,11);
    ctx.clip();
    ctx.translate(96,96);
    ctx.save();
    ctx.rotate(roll);
    ctx.drawImage(liquid,-128,-128);
    ctx.restore();
    if(coverage || swell) wave(ctx,angle,coverage,swell,ripple,light,air);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(16,16,160,160,10);
    ctx.strokeStyle='#fff3';
    ctx.lineWidth=2;
    ctx.stroke();
  }
  fill(flat,0,0,0,0,0);
  fill(upright,0,0,1,0,0);
  let last;
  return (roll,angle,coverage,swell,ripple)=>{
    if(!roll && !angle && !swell && !ripple) return coverage?upright:flat;
    if(!last || last.roll!==roll || last.angle!==angle || last.coverage!==coverage ||
      last.swell!==swell || last.ripple!==ripple){
      fill(tilted,roll,angle,coverage,swell,ripple);
      last={roll,angle,coverage,swell,ripple};
    }
    return tilted;
  };
}

// A fixed camera looks slightly down at the front and right faces.
const yaw=-.72, pitch=.405, distance=17;
const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
const right=[cy,0,sy],down=[-sy*sp,-cp,cy*sp],eye=[-sy*cp,sp,cy*cp];
function project(p){
  const scale=distance/(distance-dot(p,eye))/5.35;
  return [.5+dot(p,right)*scale,.5+dot(p,down)*scale];
}

// The camera reflected across the bottom of the cube sees the underside.
const mirrorEye=[eye[0],-eye[1]-3/distance,eye[2]];
function surface(tile,spin,angle,mirror=false,piece=null,projectCorners=true){
  const transform=v=>spin?rotate(v,spin,angle):v;
  const n=transform(tile.normal);
  const size=piece?.size??1;
  const p=add(piece?.pos??transform(tile.pos),n,.5*size);
  const light=dot(n,eye);
  if(dot(n,mirror?mirrorEye:eye)*distance<=dot(n,p)) return;
  const u=transform(tile.u),v=transform(tile.v);
  function corner(i,j){
    const point=add(add(p,u,i*size),v,j*size);
    if(mirror) point[1]=-3-point[1];
    const xy=project(point);
    if(piece && !mirror) return xy.map(x=>.5+(x-.5)/1.4);
    return xy;
  }
  const corners=projectCorners?[corner(-.5,-.5),corner(.5,-.5),corner(.5,.5),corner(-.5,.5)]:null;
  // Transport the front face's down direction onto this plane. At the
  // top it points toward the viewer, and on the sides it points down.
  const vertical=[0,-1,n[1]/(1+n[2])];
  const roll=spin && tile.face?Math.atan2(-dot(u,vertical),dot(v,vertical)):0;
  const coverage=Math.min(1,Math.hypot(u[1],v[1])*2);
  const gravity=coverage?Math.atan2(u[1],-v[1]):0;
  return {tile,corners,roll,gravity,coverage,shade:Math.max(0,.19-.13*light-.12*n[1])};
}
const visible=tiles.map(tile=>surface(tile)).filter(Boolean);
const reflected=tiles.map(tile=>surface(tile,null,0,true)).filter(Boolean);
const clearance={0:[-1.6,-.35],3:[3.7,-.25],10:[-1,0],22:[.6,.6],25:[-1,-.22]};

// Each piece carries its stickers and the dark sides exposed during flight.
const pieces=flight.map(([home,velocity,rotation],index)=>{
  const angle=Math.hypot(...rotation);
  const axis=rotation.map(n=>n/angle);
  const sides=Object.entries(faces).map(([face,[normal,u,v]])=>
    tiles.find(t=>t.face===face && t.pos.every((n,i)=>n===home[i])) || {normal,u,v});
  return {home,velocity,axis,angle,sides,index,kind:dot(home,home)};
});

// A slice is a solid slab. Only its outer stickers and the plane exposed
// between slices can face the camera. The seams inside a slab stay hidden.
function cut(axis,side,sign){
  const normal=axis.map(x=>sign*x);
  const u=axis[0]?[0,1,0]:[1,0,0],v=cross(normal,u);
  const plane=[];
  for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
    const pos=add(add(axis.map(x=>side*x),u,i),v,j);
    plane.push({normal,pos,u,v});
  }
  return plane;
}

function sliceTiles(axis,depth,sign){
  const outer=tiles.filter(tile=>dot(tile.pos,axis)===depth);
  return depth===sign?outer:cut(axis,depth,sign).concat(outer);
}

export function drawKey(canvas,face,angle=0){
  const ctx=canvas.getContext('2d');
  const {axis,depth}=layers[face];
  const sign=Math.sign(dot(axis,eye));
  ctx.resetTransform();
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // The far corners reach past the resting outline midway through a turn.
  const inset=canvas.width*.025;
  const size=canvas.width-2*inset;
  ctx.setTransform(size,0,0,size,inset,inset);
  ctx.lineWidth=.015;
  ctx.lineJoin='round';
  ctx.strokeStyle='#101114';
  for(const layer of [-sign,0,sign]){
    const active=layer===depth;
    for(const tile of sliceTiles(axis,layer,sign)){
      const view=surface(tile,active?axis:null,angle);
      if(!view) continue;
      const {corners,shade}=view;
      const tone=Math.max(0,1-shade*3-Math.abs(corners[1][1]-corners[0][1])*.6);
      ctx.fillStyle=!tile.face?'#17191b':active
        ?`hsl(43 88% ${49+tone*34}%)`:`hsl(220 6% ${20+tone*21}%)`;
      ctx.beginPath();
      for(const point of corners) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function hit(x,y){
  return visible.find(({corners})=>corners.every(([a,b],i)=>{
    const [c,d]=corners[(i+1)%4];
    return (c-a)*(y-b)>=(d-b)*(x-a);
  }));
}

// Swiping along a projected row selects the perpendicular axis and the
// slice under the pointer. Center tiles belong to two middle slices.
function swipe({tile,corners},dx,dy){
  const [a,b,c,d]=corners;
  const choices=[tile.u,tile.v].map((along,i)=>{
    const across=cross(tile.normal,along);
    const [face,{axis}]=Object.entries(layers).find(([,layer])=>
      Math.abs(dot(layer.axis,across))===1 && dot(tile.pos,layer.axis)===layer.depth);
    const x=(i?d:b)[0]+c[0]-a[0]-(i?b:d)[0];
    const y=(i?d:b)[1]+c[1]-a[1]-(i?b:d)[1];
    const scale=dot(axis,across)/Math.hypot(x,y);
    return {face,x:x*scale,y:y*scale,score:Math.abs((dx*x+dy*y)*scale)};
  });
  return choices[0].score>choices[1].score?choices[0]:choices[1];
}

export function createBoard(canvas,reflection,onTurn){
  const ctx=canvas.getContext('2d');
  const mirror=reflection.getContext('2d');
  // Limit pointer input to the six projected corners. The canvas stays
  // unclipped so a turning slice can extend beyond the resting cube.
  const input=document.createElement('div');
  input.className='grip';
  const outline=[[-1,1,-1],[1,1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,1]]
    .map(corner=>project(corner.map(x=>1.5*x)))
    .map(([x,y])=>x*100+'% '+y*100+'%');
  input.style.clipPath='polygon('+outline.join(',')+')';
  canvas.after(input);
  const rim=frame(),materials={};
  for(const f in colors) materials[f]=glass(f,rim);
  const inside=texture(192),liner=inside.getContext('2d');
  liner.drawImage(rim,0,0);
  const graphite=liner.createLinearGradient(0,0,95,192);
  for(const [offset,color] of [[0,'#665b51'],[.3,'#242427'],[.65,'#101014'],[1,'#403632']])
    graphite.addColorStop(offset,color);
  liner.fillStyle=graphite;
  liner.beginPath();
  liner.roundRect(11,11,170,170,11);
  liner.fill();
  const highlight=texture(256).getContext('2d');
  let state,motion,drag,preview,blocks;
  const mechanics=createMechanism({right,down,eye,distance},(tile,piece)=>{
    const view=surface(tile,piece.axis,piece.angle,false,piece,false);
    if(!view) return;
    const {roll,gravity,coverage,shade}=view;
    return {image:materials[state[tile.index]](roll,gravity,coverage,0,0),shade};
  });

  // Turning excites a broad swell and a faster wave reflected by the walls.
  // Advance both by elapsed time so slow frames don't change their frequency.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let wake,settle;
  function slosh(face,delta,coast){
    const now=performance.now();
    if(!wake || face!==wake.face){
      wake={face,time:now,layer:layers[face],modes:[[0,0],[0,0]]};
    }
    const dt=(now-wake.time)/1000;
    wake.time=now;
    const impulse=reduced.matches?0:delta;
    wake.modes.forEach(([x,y],i)=>{
      const phase=dt*(i?24:13),decay=Math.exp(-dt*(i?5.6:4.3));
      const c=Math.cos(phase)*decay,s=Math.sin(phase)*decay;
      wake.modes[i]=[x*c-y*s+impulse*(i?7:23),y*c+x*s];
    });
    wake.swell=25*Math.tanh(wake.modes[0][0]/25);
    wake.ripple=10*Math.tanh(wake.modes[1][0]/10);
    if(wake.modes.some(([x,y])=>Math.hypot(x,y)>.16)){
      if(coast) settle=requestAnimationFrame(()=>draw(state,motion));
    }else wake=null;
  }

  function paint(ctx,{tile,corners,shade,roll,gravity,coverage}){
    const size=ctx.canvas.width;
    const [a,b,c,d]=corners;
    // Fill the projected outline, then shade the glass over this dark base.
    const ux=(b[0]+c[0]-a[0]-d[0])/2,uy=(b[1]+c[1]-a[1]-d[1])/2;
    const vx=(d[0]+c[0]-a[0]-b[0])/2,vy=(d[1]+c[1]-a[1]-b[1])/2;
    ctx.setTransform(size,0,0,size,0,ctx===mirror?-.65*size:0);
    ctx.globalAlpha=1;
    ctx.fillStyle='#080306';
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.lineTo(...d);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=1-shade;
    ctx.transform(ux,uy,vx,vy,(a[0]+b[0]+c[0]+d[0])/4,(a[1]+b[1]+c[1]+d[1])/4);
    const moving=wake && tile.face && dot(tile.pos,wake.layer.axis)===wake.layer.depth;
    const image=tile.face?materials[state[tile.index]](roll,gravity,coverage,
      moving?wake.swell:0,moving?wake.ripple:0):inside;
    ctx.drawImage(image,-.49,-.49,.98,.98);
  }

  // Fade from the two edges that touch the glass, following their slopes.
  const fade=document.createElement('canvas');
  function sizeReflection(size){
    const w=Math.min(640,Math.round(size*.6));
    reflection.width=fade.width=w;
    reflection.height=fade.height=Math.round(w*.5);
    const mask=fade.getContext('2d');
    const [cx,cy]=project([1.5,-1.5,1.5]);
    mask.setTransform(w,0,0,w,0,-.65*w);
    for(const [x,y] of [project([-1.5,-1.5,1.5]),project([1.5,-1.5,-1.5])]){
      const slope=(y-cy)/(x-cx);
      const g=mask.createLinearGradient(cx,cy,cx-slope*.17,cy+.17);
      g.addColorStop(0,'#fff');
      g.addColorStop(.38,'#fff6');
      g.addColorStop(1,'transparent');
      mask.fillStyle=g;
      mask.fillRect(x<cx?0:cx,.65,x<cx?cx:1-cx,.5);
    }
  }
  function reflect(turn){
    mirror.resetTransform();
    mirror.clearRect(0,0,reflection.width,reflection.height);
    if(turn?.pieces){
      scatter(mirror,turn.pieces);
    }else if(!turn){
      for(const view of reflected) paint(mirror,view);
    }else{
      const {axis,depth}=layers[turn.face];
      const sign=Math.sign(dot(axis,mirrorEye));
      for(const side of [-sign,0,sign]){
        if(side===depth){
          for(const tile of blocks.moving){
            const view=surface(tile,axis,turn.angle,true);
            if(view) paint(mirror,view);
          }
        }else{
          for(const view of reflected){
            if(dot(view.tile.pos,axis)===side) paint(mirror,view);
          }
        }
      }
    }
    mirror.resetTransform();
    mirror.globalAlpha=1;
    mirror.globalCompositeOperation='destination-in';
    mirror.drawImage(fade,0,0);
    mirror.globalCompositeOperation='source-over';
  }

  function scatter(target,poses){
    const mirrored=target===mirror;
    const view=mirrored?mirrorEye:eye;
    poses.sort((a,b)=>dot(a.pos,view)-dot(b.pos,view));
    for(const piece of poses){
      for(const side of piece.sides){
        const projected=surface(side,piece.axis,piece.angle,mirrored,piece);
        if(!projected) continue;
        if(mirrored && projected.corners.every(([,y])=>y>1.15)) continue;
        // Reuse the resting glass for the faint reflection as it fades.
        if(mirrored) projected.roll=projected.gravity=0;
        paint(target,projected);
      }
    }
  }

  function burst(t){
    // Frame the widest part of the flight and keep each rotated bottom
    // corner above the glass. The same poses drive the reflection.
    const width=canvas.clientWidth;
    if(t===motion?.spread && width===motion.width && canvas.width===motion.resolution) return;
    const narrow=Math.max(0,Math.min(1,(1.4-innerWidth/width)/.36));
    const size=1/(1+t*(.55+.45*narrow));
    const origin=right.map(n=>-.12*t*n);
    const poses=pieces.map(({home,velocity,axis,angle,sides,index,kind})=>{
      let pos=add(origin,add(home,velocity,t),size);
      // Leave a sightline to the hub from the fixed camera.
      const offset=clearance[index];
      if(offset) pos=add(add(pos,right,offset[0]*size*t),down,offset[1]*size*t);
      const up=rotate([0,1,0],axis,-angle*t);
      const height=Math.abs(up[0])+Math.abs(up[1])+Math.abs(up[2]);
      pos[1]=Math.max(pos[1],-1.5+size*height/2);
      return {pos,size,axis,angle:angle*t,sides,index,kind};
    });
    draw(state,{pieces:poses,spread:t,width,resolution:canvas.width,origin});
  }

  // Cache the stationary pieces behind and in front of the turning layer.
  // A center slice needs both images. An outer layer only needs one.
  const back=document.createElement('canvas'),front=document.createElement('canvas');
  function split(face){
    const {axis,depth}=layers[face];
    const sign=Math.sign(dot(axis,eye));
    function cache(image,side){
      if(depth===side) return;
      if(image.width!==canvas.width || image.height!==canvas.height)
        image.width=image.height=canvas.width;
      const layer=image.getContext('2d');
      layer.resetTransform();
      layer.clearRect(0,0,image.width,image.height);
      if(side===-sign){
        for(const tile of cut(axis,depth-sign,sign)) paint(layer,surface(tile));
      }
      for(const projected of visible){
        if((dot(projected.tile.pos,axis)-depth)*side>0) paint(layer,projected);
      }
      return image;
    }
    const moving=sliceTiles(axis,depth,sign);
    return {axis,moving,back:cache(back,-sign),front:cache(front,sign)};
  }

  function draw(colors=state,turn=null,finish=null){
    cancelAnimationFrame(settle);
    if(turn?.face || finish){
      const {face,angle}=turn || finish;
      slosh(face,angle-(motion?.face===face?motion.angle:0),!turn || drag);
    }else if(wake && !turn && !motion) slosh(wake.face,0,true);
    else wake=null;
    if(colors!==state || motion?.face!==turn?.face) blocks=null;
    state=colors;
    motion=turn;
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(turn?.pieces){
      canvas.style.transform='scale(1.4)';
      const opacity=.37*Math.max(0,1-turn.spread*1.65)**2;
      reflection.style.opacity=opacity;
      if(opacity) reflect(turn);
      if(!mechanics(ctx,turn.pieces,turn.origin)) scatter(ctx,turn.pieces);
      return;
    }
    if(canvas.style.transform){
      canvas.style.transform='';
      reflection.style.opacity='';
    }
    if(turn) blocks??=split(turn.face);
    reflect(turn);
    if(!turn){
      for(const projected of visible) paint(ctx,projected);
      return;
    }
    ctx.globalAlpha=1;
    if(blocks.back) ctx.drawImage(blocks.back,0,0);
    if(turn.highlight){
      highlight.resetTransform();
      highlight.clearRect(0,0,256,256);
    }
    for(const tile of blocks.moving){
      const projected=surface(tile,blocks.axis,turn.angle);
      if(!projected) continue;
      paint(ctx,projected);
      if(turn.highlight) paint(highlight,projected);
    }
    if(blocks.front){
      ctx.resetTransform();
      ctx.globalAlpha=1;
      ctx.drawImage(blocks.front,0,0);
    }
    if(turn.highlight){
      // Hide the parts of a far layer covered by stationary pieces.
      if(blocks.front){
        highlight.resetTransform();
        highlight.globalAlpha=1;
        highlight.globalCompositeOperation='destination-out';
        highlight.drawImage(blocks.front,0,0,256,256);
        highlight.globalCompositeOperation='source-over';
      }
      return highlight.canvas;
    }
  }
  new ResizeObserver(()=>{
    if(!canvas.clientWidth) return;
    const size=Math.min(1200,Math.round(canvas.clientWidth*Math.min(2,Math.max(1.25,devicePixelRatio))));
    if(canvas.width===size && canvas.height===size) return;
    canvas.width=canvas.height=size;
    sizeReflection(size);
    blocks=null;
    if(motion?.pieces) burst(motion.spread);
    else draw(state,motion);
  }).observe(canvas);

  input.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || drag || motion || input.hidden) return;
    const rect=canvas.getBoundingClientRect();
    const x=e.clientX,y=e.clientY;
    const target=hit((x-rect.left)/rect.width,(y-rect.top)/rect.height);
    if(!target) return;
    input.setPointerCapture(e.pointerId);
    drag={x,y,target,width:rect.width,id:e.pointerId};
  };
  function track(e){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.dir){
      if(Math.hypot(dx,dy)<7) return;
      drag.started=performance.now();
      drag.dir=swipe(drag.target,dx,dy);
      drag.face=drag.dir.face;
    }
    const distance=drag.dir.x*dx+drag.dir.y*dy;
    const angle=Math.max(-Math.PI/2,Math.min(Math.PI/2,distance*7/drag.width));
    if(angle===drag.angle) return;
    drag.angle=angle;
    return true;
  }
  input.onpointermove=e=>{
    if(drag?.id!==e.pointerId || !track(e)) return;
    if(!preview) preview=requestAnimationFrame(()=>{
      preview=0;
      draw(state,{face:drag.face,angle:drag.angle});
    });
  };
  function release(e){
    if(drag?.id!==e.pointerId) return;
    cancelAnimationFrame(preview);
    preview=0;
    if(e.type==='pointerup') track(e);
    const {face,angle,width,started}=drag;
    drag=null;
    if(!face) return;
    const commit=e.type==='pointerup' && Math.abs(angle)>Math.min(.3,7*17/width);
    onTurn(face+(angle>0?"'":''),angle,commit,started);
  }
  input.onpointerup=input.onpointercancel=input.onlostpointercapture=release;
  return {
    draw,burst,
    get dragging(){return !!drag},
    set locked(value){input.hidden=value}
  };
}
