/* The camera looks through the portrait frame. Ease into a wider field of
   view at the edges so the cube stays square even on wide displays. */
const vertex = `
  attribute vec2 pos;
  varying vec2 uv;
  void main() {
    uv = vec2(pos.x, -pos.y) * .5;
    gl_Position = vec4(pos, 0., 1.);
  }`;

const fragment = `
  precision highp float;
  uniform sampler2D plate;
  uniform vec2 size, eye;
  uniform float t;
  varying vec2 uv;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main() {
    vec2 p = uv * size;
    p *= 1. - .012 * sin(t * .46);
    p += eye * vec2(.006,.004);
    float edge = max(0., abs(p.x)-.29);
    if (edge > 0.) p.x = sign(p.x)*(.29+.205*edge/sqrt(.042+edge*edge));
    float sky = 1.-smoothstep(-.22,-.146,p.y);
    float rock = smoothstep(.19,.39,p.y);
    p += (rock-sky) * eye * .006;
    vec2 st = p * vec2(1.,.5625) + .5;
    vec3 c = texture2D(plate,st).rgb;
    float outside = smoothstep(.19,.215,abs(p.x));
    float warm = smoothstep(.13,.62,c.r-c.b);
    float heat = outside*warm;
    vec2 plume = p*vec2(31.,15.)+vec2(.6*t,2.8*t);
    float n = noise(plume)+.44*noise(plume*2.7)-.72;
    vec2 air = vec2(n,noise(plume+9.)-.5);
    float shimmer = outside*(1.-smoothstep(.05,.32,abs(p.y+.09)));
    c = texture2D(plate, st+air*(.0026*shimmer + .0035*heat)).rgb;
    float fire = .5+.3*sin(t*2.9)+.2*sin(t*6.2);
    c *= 1.+heat*(n*.34+fire*.1);
    c += vec3(1.,.28,.048)*heat*(.05+.14*fire);
    float cone = length((p-vec2(.40,-.145))*vec2(.76,1.));
    c += vec3(1.,.34,.045)*exp(-cone*12.)*(.10+.28*fire+n*.19);
    // Glints travel across the glass when the viewing angle changes.
    float light = abs(p.x+.36*p.y-.46*sin(.54*t-.9)-eye.x*.16);
    float gloss = smoothstep(.38,.96,max(max(c.r,c.g),c.b));
    c += (1.-outside)*gloss*vec3(1.,.87,.72)*.36*exp(-light*42.);
    c *= 1.-smoothstep(.407,.62,abs(uv.x*size.x));
    gl_FragColor = vec4(c,1.);
  }`;

function landscape(canvas, image) {
  const gl = canvas.getContext('webgl', { alpha:false, antialias:false, depth:false });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex], [gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program,'pos');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  const [time,size,eye]=['t','size','eye'].map(name=>gl.getUniformLocation(program,name));
  return (t,x,y,w,h)=>{
    const span = w<=h ? Math.min(w*1.56,h*1.08) : Math.max(h*1.12,Math.min(w*1.03,h*1.36));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(size,w/span,h/span);
    gl.uniform2f(eye,x,y);
    gl.uniform1f(time,t);
    gl.drawArrays(gl.TRIANGLES,0,3);
    canvas.style.visibility='visible';
  };
}

export async function animate() {
  const image = document.querySelector('.plate');
  const fire = document.querySelector('#fire');
  const embers = document.querySelector('#embers');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  await image.decode();
  let render = landscape(fire,image);
  const ctx = embers.getContext('2d');
  let w, h, id, last=0, time=0, x=0, y=0, tx=0, ty=0;
  const sparks = Array.from({length:185},()=>({
    x:Math.random()-.5,z:.6+Math.random()*2.3,phase:Math.random(),
    speed:.035+Math.random()*.078,seed:Math.random()*80
  }));
  const glow = ctx.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,'#fff1a3');
  glow.addColorStop(.14,'#ff9a31');
  glow.addColorStop(.3,'#fe4c0bb0');
  glow.addColorStop(1,'#ff380000');
  function draw() {
    render?.(time,x,y,w,h);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    for (const s of sparks) {
      const life = (s.phase+time*s.speed/s.z)%1;
      const wind = Math.sin(time*.84+s.seed);
      const px = w*(.5+s.x)+(wind*13-x*22+life*48)/s.z;
      const py = h*(.98-life)+(y*-19+Math.sin(time+s.seed)*6)/s.z;
      const alpha = Math.sin(life*Math.PI)*(.65+.35*Math.cos(time*3+s.seed));
      const radius = (s.z<.72?6:4.2)/s.z;
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(.27+wind*.47);
      ctx.scale(radius,radius*(1.48+.8*wind));
      ctx.fillStyle=glow;
      ctx.globalAlpha=alpha*(s.z<.8?.6:1);
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
  }
  function resize() {
    w=embers.clientWidth; h=embers.clientHeight;
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(3000000/(w*h)));
    for(const el of [fire,embers]){
      el.width=Math.round(w*ratio);
      el.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    draw();
  }
  function frame(now) {
    id=requestAnimationFrame(frame);
    if(now-last<1000/32) return;
    time+=Math.min(.07,(now-last)/1000);
    last=now;
    x+=(tx-x)*.075;
    y+=(ty-y)*.075;
    draw();
  }
  function sync() {
    cancelAnimationFrame(id);
    if (!still.matches && !document.hidden && !document.querySelector('dialog[open]')) {
      id=requestAnimationFrame(frame);
    }
  }
  addEventListener('pointermove',e=>{
    tx=e.clientX/w*2-1;
    ty=e.clientY/h*2-1;
  });
  fire.addEventListener('webglcontextlost',e=>{e.preventDefault();fire.style.visibility='hidden';render=null});
  fire.addEventListener('webglcontextrestored',()=>{render=landscape(fire,image);draw()});
  for(const dialog of document.querySelectorAll('dialog')) new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',sync);
  still.addEventListener('change',sync);
  new ResizeObserver(resize).observe(embers);
  resize();
  sync();
}


