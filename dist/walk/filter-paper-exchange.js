/* Isolated pre-run geometry candidate. Reuses the actual v641 cone shells
 * and funnel seat. Both papers have the same external size; no visual
 * perforations or assertion that their pores are visible at scene scale. */
(function(g){'use strict';
const exactA='0.1',exactB='0.02',names=['seated dry pleated-paper cone with physical thickness','pressed paper seam'];
function build(T,stage){
 const root=stage?.root,paper=root?.getObjectByName(names[0]);
 if(!paper||paper.parent!==root)return null;
 const originals=root.children.filter(o=>names.includes(o.name));
 if(originals.length!==9)return null;
 const at=paper.position.clone(),park=new T.Vector3(.488,1.065-.25,0);
 const original=new T.Group(),alternative=new T.Group(),fixture=new T.Group();
 original.name='paper A original geometry';alternative.name='paper B compatible alternative';fixture.name='grounded spare-filter cradle';
 root.add(original,alternative,fixture);
 for(const o of originals){
  const q=o.clone();
  q.material=o.material.clone();q.material.color.set(o===paper?'#dedfcf':'#9ea992');
  original.add(o);alternative.add(q);
  o.position.sub(at);q.position.copy(o.position);
  o.userData.keepInstanceTransform=true;q.userData.keepInstanceTransform=true;
 }
 const groups={[exactA]:original,[exactB]:alternative};
 const mat=new T.MeshStandardMaterial({color:'#405b58',roughness:.68,metalness:.22});
 const footmat=new T.MeshStandardMaterial({color:'#303e39',roughness:.86,metalness:.05});
 function add(n,geo,m,x,y,z){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.name=n;o.userData.keepInstanceTransform=true;fixture.add(o);return o;}
 const coneRadius=y=>.03635+(.1966-.03635)*(y-park.y-.251)/(.550-.251);
 const seat=1.257,low=seat-.012,hi=seat+.012;
 const ringProfile=[[coneRadius(low)+.002,low-seat],[.161,low-seat],[.169,low-seat+.004],[.169,hi-seat-.003],[.164,hi-seat],[coneRadius(hi),hi-seat],[coneRadius(low)+.002,low-seat]];
 const ring=add('open tapered saddle carrying the spare paper edge',
   new T.LatheGeometry(ringProfile.map(([r,y])=>new T.Vector2(r,y)),64),mat,park.x,seat,park.z);
 const tabletop=.945;
 for(let i=0;i<3;i++){
   const a=.3+i*Math.PI*2/3,x=park.x+Math.cos(a)*.136,z=park.z+Math.sin(a)*.136;
   const bottom=tabletop+.011,top=low+.004;
   add('rubber foot seated flat on stone',new T.CylinderGeometry(.019,.023,.014,24),footmat,x,tabletop+.007,z);
   add('spare-paper stand upright attached to outer saddle',new T.CylinderGeometry(.011,.013,top-bottom,24),mat,x,(bottom+top)*.5,z);
 }
 let preset=exactA;
 function paint(n){
  preset=n;groups[n].position.copy(at);groups[n===exactA?exactB:exactA].position.copy(park);
 }
 function preRun(q){return q?.running===false&&q.progress===0&&(q.progressExact??q.solution?.paramsExact?.progress)==='0';}
 function choose(n,q){
  if(n==='0.10')n=exactA;
  if(!preRun(q)|| !Object.prototype.hasOwnProperty.call(groups,n))return false;
  if(preset!==n)paint(n);
  return true;
 }
 function pick(ray,q,{opaqueRoots=[]}={}){
  if(!preRun(q)||!ray?.ray)return null;
  const next=preset===exactA?exactB:exactA,spare=groups[next],pickables=spare.children;
  root.updateWorldMatrix(true,true);
  const hit=ray.intersectObjects(pickables,false).find(h=>shown(h.object));if(!hit)return null;
  const solid=new Set();
  for(const start of [root,...opaqueRoots])start?.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||pickables.includes(o)||!shown(o))return;
   if((Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.visible!==false&&m?.depthWrite!==false&&m?.transparent!==true))solid.add(o);
  });
  return ray.intersectObjects([...solid],false).some(h=>h.distance<hit.distance-.0006)?null:next;
 }
 function destroy(){
  for(const o of originals){o.position.add(at);root.add(o);}
  for(const o of alternative.children)o.material.dispose();
  for(const o of fixture.children)o.geometry.dispose();
  mat.dispose();footmat.dispose();original.removeFromParent();alternative.removeFromParent();fixture.removeFromParent();
 }
 paint(exactA);
 return {root,ring,fixture,groups,choose,pick,destroy,getPreset:()=>preset,positions:{funnel:at,cradle:park},coneRadius};
}
function shown(o){for(;o;o=o.parent)if(o.visible===false)return false;return true;}
g.ScienceFilterPaperExchange=Object.freeze({build});
})(globalThis);
