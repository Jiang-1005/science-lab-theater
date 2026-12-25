/* Exact shared old physical support snapshot for owner rollback. Not a new
 * support model or a physical measurement. Root calls capture before retire
 * and verify before/after host restoration; a false restore poisons owner. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePorcelainSupportProof=api;})(globalThis,function(){'use strict';
const F=Object.freeze,eq=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]),nums=a=>a?.every?.(Number.isFinite)===true;
const shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return !!o;};
const bounds=r=>[r?.minX,r?.maxX,r?.minZ,r?.maxZ];
function capture({scene,wet,rear,holder,door}={}){
 if(!scene?.isScene||wet?.name!=='chemistry pavilion'||rear?.name!=='Wet Lab rear sink and storage'||holder?.name!=='Original weak-acid virtual comparison on rear porcelain'||rear.parent!==wet||holder.parent!==wet||!shown(rear)||!shown(holder)||scene.getObjectById?.(wet.id)!==wet||scene.getObjectById?.(rear.id)!==rear||scene.getObjectById?.(holder.id)!==holder||!Array.isArray(door?.rects)||!door.rects.includes(door.rearBench))return null;
 const rectValues=door.rects.flatMap(bounds);if(!nums(rectValues))return null;
 wet.updateWorldMatrix(true,true);
 const structure=[],meshes=[];let bad=false;
 rear.traverse(o=>{structure.push(o,o.parent,o.visible,o.children.length,...o.children,...o.matrixWorld.elements);if(!nums(o.matrixWorld.elements))bad=true;if(!o.isMesh)return;
   const g=o.geometry;if(!g?.attributes?.position){bad=true;return;}
   const a=[];for(const k of Object.keys(g.attributes).sort()){const x=g.attributes[k];a.push(k,x,x.array??x.data?.array,x.count,x.itemSize,x.normalized,x.version??x.data?.version??null);}
   const index=g.index;a.push(index,index?.array??null,index?.count??null,index?.version??null);
   const m=[].concat(o.material??[]);if(!m.length){bad=true;return;}
   const mat=m.flatMap(x=>[x,x?.visible,x?.transparent,x?.opacity,x?.colorWrite,x?.depthWrite,x?.depthTest,x?.side,x?.version,x?.map??null,x?.map?.version??null]);
   meshes.push(o,g,o.isInstancedMesh,o.count??null,o.instanceMatrix??null,o.instanceMatrix?.version??null,a.length,...a,mat.length,...mat);
 });
 if(bad||!meshes.length||!nums(wet.matrixWorld.elements)||!nums(holder.matrixWorld.elements))return null;
 return F({scene,wet,rear,holder,door,rects:door.rects,rearBench:door.rearBench,rectItems:F(door.rects.slice()),rectValues:F(rectValues),wetOrder:F(wet.children.slice()),wetMatrix:F(wet.matrixWorld.elements.slice()),holderMatrix:F(holder.matrixWorld.elements.slice()),structure:F(structure),meshes:F(meshes)});
}
function verify(snapshot,actual){if(!snapshot)return false;try{const r=capture(actual);if(!r)return false;return ['scene','wet','rear','holder','door','rects','rearBench'].every(k=>r[k]===snapshot[k])&&['rectItems','rectValues','wetOrder','wetMatrix','holderMatrix','structure','meshes'].every(k=>eq(r[k],snapshot[k]));}catch(_){return false;}}
return F({capture,verify});});
