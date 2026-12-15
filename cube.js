/* Orthographic projection keeps each row parallel. Draw the lowest layer first
   so the top layer can rise and turn independently of the other two. */
export function createCube(canvas, dialog){
  const ctx=canvas.getContext('2d');
  const half=Math.PI/2;
  let yaw=-.7, pitch=.39, time=0, last=0, id=0, drag=null;
  let width, unit;
  // The bevel and its reflection are the same on every tile.
  function material(top){
    const tile=document.createElement('canvas');
    tile.width=tile.height=192;
    const c=tile.getContext('2d');
    const glass=c.createLinearGradient(28,0,135,192);
    const colors=top?['#ffc48a','#cf591c','#67240d','#af441c']:['#8f3912','#401404','#140805','#451306'];
    colors.forEach((color,i)=>glass.addColorStop(i/3,color));
    c.beginPath();
    c.roundRect(2,2,188,188,14);
    c.fillStyle=glass;
    c.fill();
    c.clip();
    c.shadowColor='#ff6a16';
    c.shadowBlur=30;
    c.lineWidth=5;
    c.strokeStyle='#ff9140';
    c.stroke();
    c.shadowBlur=10;
    c.strokeStyle='#ffdfb8';
    c.lineWidth=2;
    c.stroke();
    c.shadowBlur=0;
    const glint=c.createLinearGradient(0,0,180,180);
    glint.addColorStop(0,'#ffedc4ac');
    glint.addColorStop(.36,'#ff943a12');
    glint.addColorStop(.37,'#390a0033');
    glint.addColorStop(.9,'#ffd89755');
    glint.addColorStop(1,'#ffc374d9');
    c.beginPath();
    c.roundRect(8,8,176,176,10);
    c.fillStyle=glint;
    c.globalAlpha=.25;
    c.fill();
    c.globalAlpha=.72;
    c.strokeStyle=glint;
    c.lineWidth=1.8;
    c.stroke();
    return tile;
  }
  const front=material(false), lid=material(true);
  const cells=[];
  for(let x=-1;x<=1;x++) for(let z=-1;z<=1;z++) cells.push({x,z});
  function face(cx,cy,u,v,texture){
    const a=u[0]*unit,b=u[1]*unit,c=v[0]*unit,d=v[1]*unit;
    ctx.setTransform(a,b,c,d,cx-(a+c)*.5,cy-(b+d)*.5);
    ctx.drawImage(texture,0,0,1,1);
  }
  function paint(){
    const sp=Math.sin(pitch), cp=Math.cos(pitch);
    const t=time%7;
    const ease=x=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(x,1)));
    const turn=ease((t-.7)/1.8)+ease((t-4)/1.8);
    const lift=ease((t-.2)/1.5)-ease((t-4.6)/1.6);
    ctx.resetTransform();
    ctx.clearRect(0,0,width,width);
    for(let row=1;row>=-1;row--){
      const theta=yaw+(row===-1?turn*half:0);
      const s=Math.sin(theta),c=Math.cos(theta);
      const X=[c,-s*sp,-s*cp],Y=[0,cp,-sp],Z=[s,c*sp,c*cp];
      const height=row*1.055+(row===-1?-.42:.05)*lift;
      const sx=Math.sign(X[2]),sz=Math.sign(Z[2]);
      cells.sort((a,b)=>(a.x-b.x)*X[2]+(a.z-b.z)*Z[2]);
      for(const {x,z} of cells){
        const cx=width*.5+unit*1.055*(x*X[0]+z*Z[0]);
        const cy=width*.52+unit*(height*cp+1.055*(x*X[1]+z*Z[1]));
        if(sx*x===1) face(cx+sx*X[0]*unit*.5,cy+sx*X[1]*unit*.5,Z,Y,front);
        if(sz*z===1) face(cx+sz*Z[0]*unit*.5,cy+sz*Z[1]*unit*.5,X,Y,front);
        if(row!==1) face(cx,cy-cp*unit*.5,X,Z,row===-1?lid:front);
      }
    }
  }
  function frame(now){
    id=requestAnimationFrame(frame);
    const dt=now-last;

    last=now;
    const delta=Math.min(.05,dt*.001);
    time+=delta;
    yaw+=delta*.25;
    paint();
  }
  function sync(){
    cancelAnimationFrame(id);
    if(dialog.open && !drag && !document.hidden && !document.documentElement.classList.contains('paused')){
      last=performance.now();
      id=requestAnimationFrame(frame);
    }
  }
  new ResizeObserver(()=>{
    if(!canvas.clientWidth) return;
    width=Math.min(1000,Math.round(canvas.clientWidth*Math.min(2,Math.max(1.6,devicePixelRatio))));
    canvas.width=canvas.height=width;
    unit=width/5.32;
    paint();
  }).observe(canvas);
  sync();
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',sync);
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,yaw,pitch};
    sync();
  };
  canvas.onpointermove=e=>{
    if(!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    yaw=drag.yaw+(e.clientX-drag.x)*.011;
    pitch=Math.max(.15,Math.min(.95,drag.pitch+(e.clientY-drag.y)*.006));
    paint();
  };
  canvas.onlostpointercapture=()=>{drag=null;sync()};
}
