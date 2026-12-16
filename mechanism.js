import {add,dot,rotate} from './geometry.js?practice';

// The film's Blender mesh uses a 19 mm pitch. Each of the 26 homes carries
// a rotation of one mold. The fourth mesh is the hub with its six springs.
function unpack(buffer){
  const homes=new Int8Array(buffer,0,26*9);
  const header=new DataView(buffer);
  let offset=236;
  function mesh(){
    const count=header.getUint32(offset,true),indices=header.getUint32(offset+4,true);
    offset+=8;
    const points=new Int16Array(buffer,offset,count*3);
    const normals=new Int8Array(buffer,offset+count*6,count*4);
    offset+=count*10;
    const triangles=new Uint16Array(buffer,offset,indices);
    offset+=indices*2;
    return {count,points,normals,triangles};
  }
  return {homes,models:[null,mesh(),mesh(),mesh(),mesh()]};
}

// Keep the first playable frame independent of the mechanical parts.
let model;
fetch(new URL('mechanism.bin',import.meta.url))
  .then(r=>r.arrayBuffer()).then(data=>model=unpack(data))
  .catch(error=>console.warn('Could not load the cube mechanism',error));

const identity=[[1,0,0],[0,1,0],[0,0,1]];
const texSize=96;
const square=x=>x*x;
const fourth=x=>square(square(x));
const shine=x=>fourth(fourth(x));

export function createMechanism({right,down,eye,distance},glass){
  const atlas=document.createElement('canvas');
  atlas.width=texSize;
  atlas.height=54*texSize;
  const windows=atlas.getContext('2d',{willReadFrequently:true});
  const buffer=document.createElement('canvas');
  const output=buffer.getContext('2d');
  let width,depth,image,pixels,texels;
  // Screen coordinates, reciprocal distance, and lighting or texture coordinates.
  let vertices;
  function project(i,x,y,z){
    const inv=1/(distance-x*eye[0]-y*eye[1]-z*eye[2]);
    const scale=width*distance/(5.35*1.4)*inv;
    vertices[i]=width/2+scale*(x*right[0]+z*right[2]);
    vertices[i+1]=width/2+scale*(x*down[0]+y*down[1]+z*down[2]);
    vertices[i+2]=inv;
  }

  // A depth buffer keeps the connectors behind the correct glass even
  // where the feet of spinning pieces cross the center of the cube.
  function triangle(a,b,c,texture=-1){
    const ax=vertices[a],ay=vertices[a+1],bx=vertices[b],by=vertices[b+1],cx=vertices[c],cy=vertices[c+1];
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(det>=-.001) return;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.max(ax,bx,cx));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(width-1,Math.max(ay,by,cy));
    const ux=(cy-ay)/det,uy=(ax-cx)/det,vx=(ay-by)/det,vy=(bx-ax)/det;
    const za=vertices[a+2],zb=vertices[b+2]-za,zc=vertices[c+2]-za;
    const sa=vertices[a+3],sb=vertices[b+3]-sa,sc=vertices[c+3]-sa;
    const ta=vertices[a+4],tb=vertices[b+4]-ta,tc=vertices[c+4]-ta;
    for(let y=y0;y<=y1;y++){
      let u=(x0-ax)*ux+(y-ay)*uy,v=(x0-ax)*vx+(y-ay)*vy;
      for(let x=x0;x<=x1;x++,u+=ux,v+=vx){
        if(u<-.00001 || v<-.00001 || u+v>1.00001) continue;
        const index=y*width+x,z=za+u*zb+v*zc;
        if(z<=depth[index]) continue;
        depth[index]=z;
        const s=sa+u*sb+v*sc,t=ta+u*tb+v*tc;
        if(texture>=0){
          pixels[index]=texels[texture+Math.round(t/z)*texSize+Math.round(s/z)];
        }else{
          pixels[index]=0xff000000 | Math.min(255,s+t) |
            (Math.min(255,s*.98+t*.7)<<8) | (Math.min(255,s*1.05+t*.43)<<16);
        }
      }
    }
  }

  function plastic(mesh,basis,pos,size){
    const {points,normals,triangles,count}=mesh;
    const [i,j,k]=basis,scale=size/16384;
    for(let v=0;v<count;v++){
      const n=v*4,p=v*3,h=v*5;
      const x=points[p],y=points[p+1],z=points[p+2];
      project(h,pos[0]+scale*(x*i[0]+y*j[0]+z*k[0]),
        pos[1]+scale*(x*i[1]+y*j[1]+z*k[1]),pos[2]+scale*(x*i[2]+y*j[2]+z*k[2]));
      const a=normals[n],b=normals[n+1],c=normals[n+2];
      const nx=(a*i[0]+b*j[0]+c*k[0])/127;
      const ny=(a*i[1]+b*j[1]+c*k[1])/127;
      const nz=(a*i[2]+b*j[2]+c*k[2])/127;
      const metal=normals[n+3];
      const rim=Math.max(0,1-nx*eye[0]-ny*eye[1]-nz*eye[2]);
      const sky=Math.max(0,ny*.82+nz*.55-nx*.15);
      const glint=Math.max(0,ny*.76+nz*.64+nx*.1);
      const warm=Math.max(0,nx*.88+ny*.47-nz*.04);
      vertices[h+3]=12+metal*73+sky*(45+metal*80)+shine(glint)*132;
      vertices[h+4]=Math.min(1,fourth(rim))*93+shine(warm)*115;
    }
    for(let f=0;f<triangles.length;f+=3) triangle(triangles[f]*5,triangles[f+1]*5,triangles[f+2]*5);
  }

  function sticker(piece,tile,index){
    const spin=v=>rotate(v,piece.axis,piece.angle);
    const center=add(piece.pos,spin(tile.normal),piece.size*.5);
    const u=spin(tile.u),v=spin(tile.v);
    for(let i=0;i<4;i++){
      const x=i%2,y=i>>1,h=i*5;
      project(h,...add(add(center,u,(x-.5)*piece.size*.97),v,(y-.5)*piece.size*.97));
      vertices[h+3]=x*(texSize-1)*vertices[h+2];
      vertices[h+4]=y*(texSize-1)*vertices[h+2];
    }
    const offset=index*texSize*texSize;
    triangle(0,10,5,offset);
    triangle(5,10,15,offset);
  }

  return (target,poses,origin)=>{
    if(!model) return false;
    vertices??=new Float32Array(Math.max(...model.models.slice(1).map(m=>m.count))*5);
    const w=Math.min(800,Math.round(target.canvas.width*1.25));
    if(width!==w){
      width=buffer.width=buffer.height=w;
      image=output.createImageData(w,w);
      pixels=new Uint32Array(image.data.buffer);
      depth=new Float32Array(w*w);
    }
    depth.fill(0);
    pixels.fill(0);
    plastic(model.models[4],identity,origin,poses[0].size);
    const stickers=[];
    for(const piece of poses){
      const base=piece.index*9;
      const basis=identity.map((_,i)=>rotate([model.homes[base+i],model.homes[base+3+i],
        model.homes[base+6+i]],piece.axis,piece.angle));
      plastic(model.models[piece.kind],basis,piece.pos,piece.size);
      for(const tile of piece.sides){
        if(!tile.face) continue;
        const material=glass(tile,piece);
        if(!material) continue;
        const y=stickers.length*texSize;
        windows.fillStyle='#080306';
        windows.fillRect(0,y,texSize,texSize);
        windows.globalAlpha=1-material.shade;
        windows.drawImage(material.image,0,y,texSize,texSize);
        windows.globalAlpha=1;
        stickers.push([piece,tile]);
      }
    }
    if(stickers.length){
      texels=new Uint32Array(windows.getImageData(0,0,texSize,stickers.length*texSize).data.buffer);
      stickers.forEach(([piece,tile],index)=>sticker(piece,tile,index));
    }
    output.putImageData(image,0,0);
    target.globalAlpha=1;
    target.drawImage(buffer,0,0,target.canvas.width,target.canvas.height);
    return true;
  };
}
