// Cube.js 1.3.2 (MIT, vendor/cubejs/LICENSE) searches the current 54 colors.
importScripts('vendor/cubejs/cube.js','vendor/cubejs/solve.js');

// A two-phase search can take a long way around even one turn from
// solved. Meet in the middle to find the shortest finish within six turns.
function nearby(start,visit){
  let level=[{cube:start,path:[]}];
  for(let depth=0;depth<=3;depth++){
    const next=[];
    for(const {cube,path} of level){
      const result=visit(cube.asString(),path);
      if(result) return result;
      if(depth===3) continue;
      for(const face of 'URFDLB'){
        if(path.at(-1)?.[0]===face) continue;
        for(const move of [face,face+"'",face+'2']){
          next.push({cube:cube.clone().move(move),path:[...path,move]});
        }
      }
    }
    level=next;
  }
}

const finishes=new Map();
nearby(new Cube(),(state,path)=>{
  if(!finishes.has(state)) finishes.set(state,Cube.inverse(path.join(' ')));
});

self.onmessage=({data:state})=>{
  // Warm the search tables on scramble. Short hints can skip them entirely.
  if(!state) return Cube.initSolver();
  const cube=Cube.fromString(state);
  const short=nearby(cube,(position,path)=>{
    if(finishes.has(position)) return [...path,finishes.get(position)].join(' ').trim();
  });
  if(!short) Cube.initSolver();
  const moves=short || cube.solve();
  if(!cube.clone().move(moves).isSolved()) throw Error('Invalid solution');
  self.postMessage({state,moves:moves.split(' ')});
};
