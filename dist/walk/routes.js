(function(g){
'use strict';
function route(start,end,walls,limits){
 const B=limits||{minX:-28,maxX:28,minZ:-28,maxZ:28},step=.65,pad=.45;
 const nx=Math.floor((B.maxX-B.minX)/step),nz=Math.floor((B.maxZ-B.minZ)/step);
 const loc=(i,j)=>({x:B.minX+(i+.5)*step,z:B.minZ+(j+.5)*step});
 const grid=p=>[Math.floor((p.x-B.minX)/step),Math.floor((p.z-B.minZ)/step)];
 // The collision grid is immutable for this synchronous route search.
 const blockedMemo=new Map();
 const blocked=(i,j)=>{if(i<1||i>=nx-1||j<1||j>=nz-1)return true;const key=j*nx+i;if(blockedMemo.has(key))return blockedMemo.get(key);const {x,z}=loc(i,j),hit=walls.some(w=>x>w.minX-pad&&x<w.maxX+pad&&z>w.minZ-pad&&z<w.maxZ+pad);blockedMemo.set(key,hit);return hit;};
 function snap(p){
   const [ix,iz]=grid(p);let best=null,score=Infinity;
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
     const a=ix+i,b=iz+j;if(blocked(a,b))continue;
     const q=loc(a,b),n=(q.x-p.x)**2+(q.z-p.z)**2;
     if(n<score){best=[a,b];score=n;}
   }
   return best;
 }
 const a=snap(start),b=snap(end);if(!a||!b)return [];
 const k=(i,j)=>j*nx+i, startKey=k(...a),endKey=k(...b);
 if(startKey===endKey)return [];
 const open=[a], parent=new Map(), cost=new Map([[startKey,0]]), seen=new Set(),dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
 // Keep the same current cost and strict tie/order semantics, without
 // recomputing the same hypot for every open-list comparison.
 const scores=new Map([[startKey,Math.hypot(a[0]-b[0],a[1]-b[1])]]);
 const score=([i,j])=>scores.get(k(i,j));
 while(open.length){
   let n=0;for(let i=1;i<open.length;i++)if(score(open[i])<score(open[n]))n=i;
   const [x,z]=open.splice(n,1)[0], v=k(x,z);
   if(seen.has(v))continue;
   if(v===endKey){
     const path=[];let p=v;
     while(p!==startKey){path.push(loc(p%nx,Math.floor(p/nx)));p=parent.get(p);}
     return path.reverse();
   }
   seen.add(v);
   for(const [i,j] of dirs){
     if(blocked(x+i,z+j)||(i&&j&&(blocked(x+i,z)||blocked(x,z+j))))continue;
     const v2=k(x+i,z+j),s=cost.get(v)+(i&&j?Math.SQRT2:1);
     if(seen.has(v2)||s>=(cost.get(v2)??Infinity))continue;
     cost.set(v2,s);scores.set(v2,s+Math.hypot(x+i-b[0],z+j-b[1]));parent.set(v2,v);open.push([x+i,z+j]);
   }
 }
 return [];
}
const api={route};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceWalkRoutes=api;
})(globalThis);
