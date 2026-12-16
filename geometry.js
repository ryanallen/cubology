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

// Middle slices follow L, D and F respectively in standard cube notation.
export const layers=Object.fromEntries(Object.entries(faces).map(([face,[axis]])=>[face,{axis,depth:1}]));
for(const [slice,face] of Object.entries({M:'L',E:'D',S:'F'})){
  layers[slice]={axis:faces[face][0],depth:0};
}

// A middle turn moves four centers. Give the solver the colors relative
// to the current centers so it can finish in any orientation.
export function centers(state){
  return Object.fromEntries(Object.keys(faces).map((f,i)=>[f,state[i*9+4]]));
}
export function normalized(state){
  const byColor={};
  for(const [face,color] of Object.entries(centers(state))) byColor[color]=face;
  return Array.from(state,color=>byColor[color]).join('');
}

// Snap a finished turn to an exact permutation. No floating point drift
// reaches the solver, however many times a visitor turns a layer.
const permutations={};
for(const [face,{axis,depth}] of Object.entries(layers)){
  for(const move of [face,face+"'",face+'2']){
    const back=v=>rotate(v,axis,-angleOf(move)).map(Math.round);
    permutations[move]=tiles.map(({pos,normal,index})=>{
      if(dot(pos,axis)!==depth) return index;
      const p=back(pos), n=back(normal);
      return tiles.find(t=>dot(t.normal,n)===1 && t.pos.every((x,i)=>x===p[i])).index;
    });
  }
}
export function turn(state,move){
  return permutations[move].map(i=>state[i]).join('');
}

// Sample legal cubie permutations and orientations, excluding the solved
// state and its 18 neighbors. The worker finds the notation independently.
const tooClose=new Set([solved]);
for(const face in faces) for(const suffix of ['',"'","2"]) tooClose.add(turn(solved,face+suffix));
export function randomState(){
  let state;
  do state=Cube.random().asString(); while(tooClose.has(state));
  return state;
}

// After a slice solve, bring white up and green forward one layer at a time.
// That keeps every scramble reproducible from the same starting orientation.
export function align(state){
  const axes={x:"R M' L'",y:"U E' D'",z:"F S B'"};
  const moves=[];
  for(const rotation of Cube.fromString(state).upright().split(' ')){
    if(!rotation) continue;
    const layers=axes[rotation[0]];
    if(rotation[1]==='2') moves.push(...layers.split(' ').map(m=>m[0]+'2'));
    else moves.push(...(rotation[1]?Cube.inverse(layers):layers).split(' '));
  }
  return moves;
}
