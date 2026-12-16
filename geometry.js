// Positions and outward normals use right, up and front as the positive axes.
// Each pair of tangents follows the rows and columns of Cube.js's face string.
export const faces = {
  U: [[0,1,0],  [1,0,0],  [0,0,1]],
  R: [[1,0,0],  [0,0,-1], [0,-1,0]],
  F: [[0,0,1],  [1,0,0],  [0,-1,0]],
  D: [[0,-1,0], [1,0,0],  [0,0,-1]],
  L: [[-1,0,0], [0,0,1],  [0,-1,0]],
  B: [[0,0,-1], [-1,0,0], [0,-1,0]]
};

export const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const add = (a,b,k=1) => a.map((x,i)=>x+k*b[i]);
export const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];

export function rotate(v,axis,angle){
  const c=Math.cos(angle), s=Math.sin(angle);
  return add(add(v.map(x=>x*c),cross(axis,v),s),axis,dot(v,axis)*(1-c));
}

export const tiles=[];
for(const [face,[normal,u,v]] of Object.entries(faces)){
  for(let row=-1;row<=1;row++) for(let col=-1;col<=1;col++){
    tiles.push({face,normal,u,v,pos:add(add(normal,u,col),v,row),index:tiles.length});
  }
}
export const solved=tiles.map(t=>t.face).join('');
export const angleOf=move=>move[1]==='2'?Math.PI:move[1]==="'"?Math.PI/2:-Math.PI/2;

// Snap a finished turn to an exact permutation. No floating point drift
// reaches the solver, however many times a visitor turns a layer.
const permutations={};
for(const [face,[axis]] of Object.entries(faces)){
  for(const move of [face,face+"'",face+'2']){
    const back=v=>rotate(v,axis,-angleOf(move)).map(Math.round);
    permutations[move]=tiles.map(({pos,normal,index})=>{
      if(dot(pos,axis)!==1) return index;
      const p=back(pos), n=back(normal);
      return tiles.find(t=>dot(t.normal,n)===1 && t.pos.every((x,i)=>x===p[i])).index;
    });
  }
}
export function turn(state,move){
  return permutations[move].map(i=>state[i]).join('');
}

export function scramble(){
  const moves=[];
  let last;
  for(let i=0;i<25;i++){
    const choices=Object.keys(faces).filter(f=>!last || !dot(faces[f][0],faces[last][0]));
    last=choices[Math.floor(Math.random()*choices.length)];
    moves.push(last+['',"'",'2'][Math.floor(Math.random()*3)]);
  }
  return moves;
}
