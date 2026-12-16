import {layers,tiles,add,dot,cross,rotate} from './geometry.js?fixed';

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
  gradient(0,192,[0,light],[.12,dark],[.25,dark],[.29,light],
    [.31,dark],[.85,light],[1,dark]);
  gradient(192,0,[0,'#000b'],[.18,'#0001'],[.64,'#fff0'],[.93,'#18030333'],[1,'#000a']);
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
  gradient(92,192,[0,'#fff9'],[.23,'#ffeedb1c'],[.235,'#0002'],
    [.62,'#0000'],[.95,'#fff1'],[1,'#fff9']);
  c.fillStyle='#fff8';
  for(const [x,y,r] of [[37,31,2],[44,27,1.4],[155,43,2.7],[160,38,1],[26,152,1.4]]){
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fill();
  }

  return tile;
}

// Tiles of the same color and tilt can share a single clipped image.
function glass(face,rim){
  const liquid=water(face);
  const flat=texture(192),tilted=texture(192);
  let lastRoll;
  function fill(tile,roll){
    const ctx=tile.getContext('2d');
    ctx.drawImage(rim,0,0);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(11,11,170,170,11);
    ctx.clip();
    ctx.translate(96,96);
    ctx.rotate(roll);
    ctx.drawImage(liquid,-128,-128);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(16,16,160,160,10);
    ctx.strokeStyle='#fff3';
    ctx.lineWidth=2;
    ctx.stroke();
  }
  fill(flat,0);
  return roll=>{
    if(!roll) return flat;
    if(roll!==lastRoll) fill(tilted,roll);
    lastRoll=roll;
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
function surface(tile,spin,angle,mirror=false){
  const transform=v=>spin?rotate(v,spin,angle):v;
  const n=transform(tile.normal);
  const p=add(transform(tile.pos),n,.5);
  const light=dot(n,eye);
  if(dot(n,mirror?mirrorEye:eye)*distance<=dot(n,p)) return;
  const u=transform(tile.u),v=transform(tile.v);
  function corner(i,j){
    const point=add(add(p,u,i),v,j);
    if(mirror) point[1]=-3-point[1];
    return project(point);
  }
  const corners=[corner(-.5,-.5),corner(.5,-.5),corner(.5,.5),corner(-.5,.5)];
  // Transport the front face's down direction onto this plane. At the
  // top it points toward the viewer, and on the sides it points down.
  const vertical=[0,-1,n[1]/(1+n[2])];
  const roll=spin && tile.face?Math.atan2(-dot(u,vertical),dot(v,vertical)):0;
  return {tile,corners,roll,shade:Math.max(0,.19-.13*light-.12*n[1])};
}
const visible=tiles.map(tile=>surface(tile)).filter(Boolean);
const reflected=tiles.map(tile=>surface(tile,null,0,true)).filter(Boolean);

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
  const highlight=texture(256).getContext('2d');
  let state,motion,drag,preview,blocks;

  function paint(ctx,{tile,corners,shade,roll}){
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
    const image=tile.face?materials[state[tile.index]](roll):rim;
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
    if(!turn){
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

  // Cache the stationary pieces behind and in front of the turning layer.
  // A center slice needs both images. An outer layer only needs one.
  const back=document.createElement('canvas'),front=document.createElement('canvas');
  function split(face){
    const {axis,depth}=layers[face];
    const sign=Math.sign(dot(axis,eye));
    const normal=axis.map(x=>sign*x);
    const u=axis[0]?[0,1,0]:[1,0,0],v=cross(normal,u);
    function cut(side){
      const plane=[];
      for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
        const pos=add(add(axis.map(x=>side*x),u,i),v,j);
        plane.push({normal,pos,u,v});
      }
      return plane;
    }
    function cache(image,side){
      if(depth===side) return;
      if(image.width!==canvas.width || image.height!==canvas.height)
        image.width=image.height=canvas.width;
      const layer=image.getContext('2d');
      layer.resetTransform();
      layer.clearRect(0,0,image.width,image.height);
      if(side===-sign){
        for(const tile of cut(depth-sign)) paint(layer,surface(tile));
      }
      for(const projected of visible){
        if((dot(projected.tile.pos,axis)-depth)*side>0) paint(layer,projected);
      }
      return image;
    }
    const moving=tiles.filter(tile=>dot(tile.pos,axis)===depth);
    if(depth!==sign) moving.unshift(...cut(depth));
    return {axis,moving,back:cache(back,-sign),front:cache(front,sign)};
  }

  function draw(colors=state,turn=null){
    if(colors!==state || motion?.face!==turn?.face) blocks=null;
    state=colors;
    motion=turn;
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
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
    draw(state,motion);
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
      draw(state,drag);
    });
  };
  function release(e){
    if(drag?.id!==e.pointerId) return;
    cancelAnimationFrame(preview);
    preview=0;
    if(e.type==='pointerup') track(e);
    const {face,angle,width}=drag;
    drag=null;
    if(!face) return;
    const commit=e.type==='pointerup' && Math.abs(angle)>Math.min(.3,7*17/width);
    onTurn(face+(angle>0?"'":''),angle,commit);
  }
  input.onpointerup=input.onpointercancel=input.onlostpointercapture=release;
  return {
    draw,
    get dragging(){return !!drag},
    set locked(value){input.hidden=value}
  };
}
