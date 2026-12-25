(function(g){'use strict';
function build(T,parent,{w=9,d=6.2}={}){
 const root=new T.Group();root.name='Geography pavilion | solid local strata and tactile landforms';parent.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness=.84,metalness=0)=>new S({color,roughness,metalness});
 const strata=[M(0x77664d),M(0x9a7a57),M(0xc3aa81)];
 const ochre=M(0xc5a982),chalk=M(0xdad0b2),slate=M(0x536361,.7,.16),roofM=M(0x7c8170,.79,.11),innerRoof=M(0x858477);
 const glass=new S({color:0xbdd4c0,roughness:.27,transparent:true,opacity:.28,depthWrite:false,side:T.FrontSide});
 const X=w/2,Z=d/2,D=.25,wallH=3.90,doorHalf=1.10,doorTop=2.55,step=.70;
 const opening={minX:Math.max(-4.12,-X+.31),maxX:-1.64,minY:.72,maxY:2.48,planeZ:Z-.083};
 const portal={x:0,z:Z,width:2.20,height:2.55};
 function put(geometry,material,name,x=0,y=0,z=0){const o=new T.Mesh(geometry,material);o.name=name;o.position.set(x,y,z);o.castShadow=!material.transparent;o.receiveShadow=true;root.add(o);return o;}
 const box=(a,b,c,x,y,z,m,n)=>put(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 function stoneSection(a,b,y0,y1,back,dz,phase=0){
  // Three interlocking closed extrusions. Boundaries are bedding planes,
  // deliberately asymmetrical; no displacement texture or terrain data.
  const profile=x=>.048*Math.sin(x*.76+phase)+.024*Math.sin(x*1.71+phase);
  const n=Math.max(3,Math.ceil((b-a)*3)),xs=Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  const frac=[0,.31,.64,1],h=y1-y0;
  for(let layer=0;layer<3;layer++){
   const low=x=>y0+frac[layer]*h+(layer===0?0:profile(x)*Math.min(1,h));
   const high=x=>y0+frac[layer+1]*h+(layer===2?0:profile(x)*Math.min(1,h));
   const sh=new T.Shape();xs.forEach((x,i)=>i?sh.lineTo(x,low(x)):sh.moveTo(x,low(x)));
   [...xs].reverse().forEach(x=>sh.lineTo(x,high(x)));sh.closePath();
   put(new T.ExtrudeGeometry(sh,{depth:dz,bevelEnabled:false,curveSegments:1}),strata[layer],'solid interlocking bedding layer '+layer,0,0,back);
  }
 }
 box(w,.09,d,0,-.055,0,ochre,'buried geography foundation');
 // Avoid duplicate corner faces: side walls stop at the inner faces of
 // the front and back walls. Butt joints share opposing normals only.
 stoneSection(-X,X,0,wallH,-Z,D,1.4);
 for(const x of [-X+D/2,X-D/2]){
  const heights=[0,1.13,2.49,wallH];
  for(let i=0;i<3;i++)box(D,heights[i+1]-heights[i],d-D*2,x,(heights[i+1]+heights[i])/2,0,strata[i],'solid side sediment band '+i);
 }
 const win=opening;
 for(const [a,b,y0,y1,phase] of [
  [-X,win.minX,0,wallH,.43],[win.maxX,-doorHalf,0,wallH,.54],[doorHalf,X,0,wallH,.67],
  [win.minX,win.maxX,0,win.minY,.75],[win.minX,win.maxX,win.maxY,wallH,1.1],
  [-doorHalf,doorHalf,doorTop,wallH,.82]
 ])stoneSection(a,b,y0,y1,Z-D,D,phase);
 const winW=win.maxX-win.minX,winH=win.maxY-win.minY,winX=(win.minX+win.maxX)/2,winY=(win.minY+win.maxY)/2;
 box(winW+.12,.085,.31,winX,win.minY-.045,Z-.098,ochre,'physical relief window sill');
 for(const x of [win.minX+.006,win.maxX-.006])box(.012,winH,.19,x,winY,Z-.064,slate,'solid side jamb of geology display aperture');
 for(const y of [win.minY+.006,win.maxY-.006])box(winW-.024,.012,.19,winX,y,Z-.064,slate,'solid header and base of geology display aperture');
 put(new T.PlaneGeometry(winW-.024,winH-.024),glass,'bounded outlook onto non-curricular relief display',winX,winY,win.planeZ);
 for(const s of [-1,1]){
  box(.21,2.55,.32,s*(doorHalf+.109),1.275,Z-.033,chalk,'geography entrance stone jamb');
  box(.30,.23,.31,s*(doorHalf+.150),.115,Z-.031,ochre,'door jamb foot outside clearance');
 }
 box(3.20,.22,.35,0,doorTop+.11,Z-.027,chalk,'stone portal lintel supporting centered placard');
 box(3.16,.093,.28,0,2.93,Z-.048,slate,'recessed metal joint over portal');
 box(2.2,.023,.26,0,-.0035,Z-.03,ochre,'8mm near flush doorway sill');
 // Low stepped landform-inspired cap, no sawtooth or circular lantern.
 const roofData=[[-X-.12,step,4.13,4.38], [step,X+.12,4.56,4.72]],edge=Z+.125,thickness=.16;
 function fillCap(a,b,h0,h1,z){
  const sh=new T.Shape();sh.moveTo(a,wallH);sh.lineTo(b,wallH);sh.lineTo(b,h1);sh.lineTo(a,h0);sh.closePath();
  put(new T.ExtrudeGeometry(sh,{depth:D,bevelEnabled:false}),strata[2],'solid closure between roof and wall',0,0,z);
 }
 for(const [a,b,y0,y1] of roofData){
  const geo=new T.BufferGeometry(),points=[a,y0,-edge,b,y1,-edge,b,y1,edge,a,y0,edge,a,y0-thickness,-edge,b,y1-thickness,-edge,b,y1-thickness,edge,a,y0-thickness,edge];
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex([0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5]);
  const sharp=geo.toNonIndexed();geo.dispose();sharp.computeVertexNormals();
  for(let i=0;i<6;i++)sharp.addGroup(i*6,6,i===1?1:i===0?0:2);
  put(sharp,[roofM,innerRoof,slate],'closed asymmetrical stepped roof slab');
  const hAt=x=>y0+(y1-y0)*(x-a)/(b-a)-thickness;
  for(const z of [-Z,Z-D])fillCap(Math.max(a,-X),Math.min(b,X),hAt(Math.max(a,-X)),hAt(Math.min(b,X)),z);
 }
 // Side closures stop precisely under the upper roof, rather than filling air
 // above the low roof. The lengthwise step riser sits on the lower roof cap.
 const leftH=4.13+(4.38-4.13)*.12/(step+X+.12)-thickness;
 box(D,leftH-wallH,d-D*2,-X+D/2,(wallH+leftH)/2,0,strata[2],'left internal side closure under roof');
 const rightH=4.56+(4.72-4.56)*(X-step)/(X+.12-step)-thickness;
 box(D,rightH-wallH,d-D*2,X-D/2,(wallH+rightH)/2,0,strata[2],'right internal side closure under roof');
 box(.15,.19,d,step+.075,4.305,0,slate,'solid lengthwise ledge closing the asymmetric roof step');
 return {root,footprint:{w,d},door:portal,aperture:opening,roof:{stepX:step,eaves:[4.13,4.72],thickness},entrySight:{x:0,z:-.65}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceGeographyStructure=api;
})(typeof window==='undefined'?globalThis:window);
