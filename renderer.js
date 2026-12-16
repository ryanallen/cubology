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
  const gl = canvas.getContext('webgl', { alpha:false, antialias:false, depth:false, failIfMajorPerformanceCaveat:true, powerPreference:'low-power' });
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
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  const [time,size,eye]=['t','size','eye'].map(name=>gl.getUniformLocation(program,name));
  return (t,x,y,w,h)=>{
    const span = w<=h ? Math.min(w*1.56,h*1.08) : Math.max(h*1.12,Math.min(w*1.03,h*1.36));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(size,w/span,h/span);
    gl.uniform2f(eye,x,y);
    gl.uniform1f(time,t);
    gl.drawArrays(gl.TRIANGLES,0,3);

  };
}


export function start({image,fire,embers},send){
  let render = landscape(fire,image);
  const ctx = embers.getContext('2d');
  let w=0,h=0,count=0,id,last=0,time=0,x=0,y=0,tx=0,ty=0;
  const sparks = Array.from({length:185},()=>({
    x:Math.random()-.5,z:.6+Math.random()*2.3,phase:Math.random(),
    speed:.035+Math.random()*.078,seed:Math.random()*80
  }));
  const sprite=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(36,36):document.createElement('canvas');
  sprite.width=sprite.height=36;
  const brush=sprite.getContext('2d');
  const glow = brush.createRadialGradient(18,18,0,18,18,18);
  glow.addColorStop(0,'#fff1a3');
  glow.addColorStop(.14,'#ff9a31');
  glow.addColorStop(.3,'#fe4c0bb0');
  glow.addColorStop(1,'#ff380000');
  brush.fillStyle=glow;
  brush.fillRect(0,0,36,36);
  let sparkRatio;
  function draw() {
    render?.(time,x,y,w,h);
    ctx.resetTransform();ctx.clearRect(0,0,embers.width,embers.height);
    ctx.globalCompositeOperation='source-over';
    for (let i=0; i<count; i++) {
      const s=sparks[i];
      const life = (s.phase+time*s.speed/s.z)%1;
      const wind = Math.sin(time*.84+s.seed);
      const px = w*(.5+s.x)+(wind*13-x*22+life*48)/s.z;
      const py = h*(.98-life)+(y*-19+Math.sin(time+s.seed)*6)/s.z;
      const alpha = Math.sin(life*Math.PI)*(.65+.35*Math.cos(time*3+s.seed));
      const radius = (s.z<.72?6:4.2)/s.z;
      const angle=.27+wind*.47;
      const a=radius*sparkRatio*Math.cos(angle),b=radius*sparkRatio*Math.sin(angle);
      const length=1.48+.8*wind;
      ctx.setTransform(a,b,-b*length,a*length,px*sparkRatio,py*sparkRatio);
      ctx.globalAlpha=alpha*(s.z<.8?.6:1);
      ctx.drawImage(sprite,-1,-1,2,2);
    }
  }

  function resize(width,height,scale) {
    w=width; h=height;
    count=Math.min(sparks.length,Math.round(46+w*.1));
    const ratio=Math.min(scale,1.5,Math.sqrt(1400000/(w*h)));
    sparkRatio=Math.min(1.25,ratio,Math.sqrt(600000/(w*h)));
    if(render) fire.width=Math.round(w*ratio);
    if(render) fire.height=Math.round(h*ratio);
    embers.width=Math.round(w*sparkRatio);
    embers.height=Math.round(h*sparkRatio);

    draw();
    if(render) send('ready');
  }
  function frame(now) {
    id=requestAnimationFrame(frame);

    // Slow drifting embers do not need a full repaint at display refresh rate.
    if(now-last<32) return;
    const dt=Math.min(.08,(now-last)/1000);
    time+=dt;
    last=now;
    const ease=1-Math.exp(-dt*3.2);
    x+=(tx-x)*ease;
    y+=(ty-y)*ease;
    draw();
  }
  fire.addEventListener('webglcontextlost',e=>{e.preventDefault();render=null;send('lost')});
  fire.addEventListener('webglcontextrestored',()=>{
    render=landscape(fire,image);
    draw();
    if(render) send('ready');
  });
  return ({size,eye,running})=>{
    if(size) resize(...size);
    if(eye) [tx,ty]=eye;
    if(running!==undefined){
      cancelAnimationFrame(id);
      if(running) id=requestAnimationFrame(frame);
    }
  };
}

if(typeof document==='undefined'){
  let update;
  self.onmessage=({data})=>{
    if(data.image) update=start(data,message=>self.postMessage(message));
    else update(data);
  };
}
