(function(g){
'use strict';
function build(T,parent,{w=9.4,d=6.8}={}){
 const site=new T.Group();site.name='botanical forecourt | stone joints and flush entry';parent.add(site);
 const stone=[
  new T.MeshStandardMaterial({color:'#b4aaa0',roughness:.9}),
  new T.MeshStandardMaterial({color:'#a79b8b',roughness:.9}),
  new T.MeshStandardMaterial({color:'#c1b4a4',roughness:.91}),
  new T.MeshStandardMaterial({color:'#baab9b',roughness:.84}),
  new T.MeshStandardMaterial({color:'#bcb1a3',roughness:.88}),
 ];
 const dark=new T.MeshStandardMaterial({color:'#5d5d53',roughness:.93});
 const edging=new T.MeshStandardMaterial({color:'#76786b',roughness:.8});
 const grate=new T.MeshStandardMaterial({color:'#606456',metalness:.32,roughness:.76});
 const footprint={minX:-1.77,maxX:1.77,minZ:d/2+.04,maxZ:d/2+3.2};
 function rect(label,geo,mat,x,y,z){
   const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.name=label;o.receiveShadow=true;site.add(o);return o;
 }
 const slabW=.48,slabD=.43,cols=7,rows=7,end=d/2+.065;
 const stoneGeo=new T.BoxGeometry(slabW-.009,.042,slabD-.009),m=new T.Matrix4();
 // The bed is coplanar with the adjacent plaza paving. Joints are physical gaps between the slabs.
 rect('dark joint bed',new T.BoxGeometry(cols*slabW+.12,.024,rows*slabD+.09),dark,0,-.003,end+rows*slabD/2);
 for(let k=0;k<stone.length;k++){
   const loc=[];
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)if((i*17+j*11+(i*j%7))%stone.length===k)
     loc.push([slabW*(i-(cols-1)/2),.006+(((i+3*j)%3)-1)*.0006,end+slabD*(j+.5)]);
   const o=new T.InstancedMesh(stoneGeo,stone[k],loc.length);o.name='honed limestone with tight joints';o.receiveShadow=true;
   loc.forEach(([x,y,z],i)=>o.setMatrixAt(i,m.makeTranslation(x,y,z)));o.instanceMatrix.needsUpdate=true;site.add(o);
 }
 const sideW=cols*slabW/2+.027,z=end+rows*slabD/2;
 for(let sign of [-1,1]){
   rect('flush stone trim',new T.BoxGeometry(.046,.04,rows*slabD+.02),edging,sign*sideW,.009,z);
   const channel=rect('recessed metal drain channel',new T.BoxGeometry(.112,.030,1.54),dark,sign*1.85,.006,d/2+1.43);
   const slats=new T.InstancedMesh(new T.BoxGeometry(.11,.022,.019),grate,25);slats.name='individual exposed drain cover bars';
   for(let i=0;i<25;i++)slats.setMatrixAt(i,m.makeTranslation(channel.position.x,.028,d/2+.70+i*.06));
   slats.instanceMatrix.needsUpdate=true;site.add(slats);
 }
 if(typeof document!=='undefined'){
   const pad=document.createElement('canvas');pad.width=64;pad.height=64;
   const ctx=pad.getContext('2d');if(ctx){
     const f=ctx.createRadialGradient(32,33,1,32,33,32);
     for(const [stop,alpha] of [[0,.31],[.47,.22],[.76,.09],[1,0]])f.addColorStop(stop,`rgba(37,48,43,${alpha})`);
     ctx.fillStyle=f;ctx.fillRect(0,0,64,64);
     const texture=new T.CanvasTexture(pad),contact=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
     const shade=rect('soft ground contact only',new T.PlaneGeometry(w+1.15,d+1.15),contact,0,.032,-.10);shade.rotation.x=-Math.PI/2;
   }
 }
 return {root:site,footprint};
}
function environment(T,renderer){
 // Local, procedural reflection source for this hall only; it is not a scene backdrop.
 const room=new T.Scene();
 room.background=new T.Color('#b4c9cd');
 const panel=(w,h,x,y,z,color)=>{
   const object=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
   object.position.set(x,y,z);object.lookAt(0,0,0);room.add(object);
 };
 panel(19,12,-6,9,3,new T.Color(2.5,2.2,1.8));
 panel(14,10,7,5,-10,new T.Color(.85,1.12,1.33));
 panel(35,12,0,-10,2,new T.Color(.38,.35,.24));
 const generator=new T.PMREMGenerator(renderer);
 try{return generator.fromScene(room,.035,.1,150);}
 finally{generator.dispose();room.traverse(x=>{x.geometry?.dispose();x.material?.dispose();});}
}
function applyEnvironment(T,renderer,greenhouse){
 if(!greenhouse||!renderer||typeof T.PMREMGenerator!=='function')return null;
 try{
   const map=environment(T,renderer),set=new Set();
   greenhouse.traverse(mesh=>{
     const materials=Array.isArray(mesh.material)?mesh.material:mesh.material?[mesh.material]:[];
     for(const mat of materials){if(!mat.isMeshStandardMaterial||set.has(mat))continue;set.add(mat);mat.envMap=map.texture;mat.envMapIntensity=mat.transparent?.30:mat.metalness>.16?.62:.25;mat.needsUpdate=true;}
   });
   return map;
 }catch(_){return null;}
}
const api={build,applyEnvironment};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceBotanicalContext=api;
})(globalThis);
