(function(g){'use strict';
function build(T,parent,{w=9.4,d=6.8}={}){
 const root=new T.Group();root.name='Ceramic Wet Laboratory | low circular daylight monitor';parent.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness=.82,metalness=0)=>new S({color,roughness,metalness});
 const palette={clay:M(0xddd4c4),foot:M(0xab9a7f),ivory:M(0xe9deca),teal:M(0x526e65,.58,.08),steel:M(0x3d5550,.59,.28),roof:M(0xa6a38e,.68,.12),saddle:M(0xb29870),tile:[M(0x4d6c81,.50),M(0x57778a,.53),M(0x668597,.53),M(0x56758a,.48)]};
 const clear=new S({color:0xb9d9c8,roughness:.22,transparent:true,opacity:.31,side:T.FrontSide,depthWrite:false});
 const honey=new S({color:0xd4bb7c,roughness:.38,transparent:true,opacity:.4,side:T.FrontSide,depthWrite:false});
 const X=w/2,Z=d/2,H=4.24,deckDepth=.18,wallH=H-deckDepth,wall=.27,doorHalf=1.10,doorTop=2.55;
 const l=1.65,r=Math.min(4.22,X-.32),lo=.67,hi=2.67,wx=(l+r)/2;
 const put=(geo,m,name,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.name=name;o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;root.add(o);return o;};
 const box=(a,b,c,x,y,z,m,n)=>put(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 const cyl=(a,b,h,x,y,z,m,n,steps=48)=>put(new T.CylinderGeometry(a,b,h,steps),m,n,x,y,z);
 const left=-X,right=-doorHalf;
 function wallRun(a,b,y0,y1,m,n){const stop=Math.min(y1,wallH);return box(b-a,stop-y0,wall,(a+b)/2,(y0+stop)/2,Z-wall/2,m,n);}
 box(w,.10,d,0,-.055,0,palette.foot,'buried floor datum');
 box(w,wallH,wall,0,wallH/2,-Z+wall/2,palette.clay,'rear load-bearing masonry');
 for(const s of [-1,1]){
  box(wall,wallH,d,s*(X-wall/2),wallH/2,0,palette.clay,'side load-bearing masonry');
  box(wall+.065,.39,d-.05,s*(X-wall/2),.195,0,palette.foot,'closed stone plinth with noncoplanar end returns');
  box(.115,2.62,.22,s*1.164,1.31,Z-.05,palette.teal,'framed jamb outside 2.2m door');
 }
 wallRun(left,right,0,H,palette.clay,'wet laboratory left full ceramic backing');
 wallRun(-doorHalf,doorHalf,doorTop,H,palette.clay,'bridge masonry above door');
 wallRun(doorHalf,l,0,H,palette.clay,'display left masonry return');
 wallRun(r,X,0,H,palette.clay,'display right masonry return');
 wallRun(l,r,0,lo,palette.foot,'continuous masonry below the display well');
 wallRun(l,r,hi,H,palette.clay,'load-bearing masonry above exhibit');
 // Curved half-round ceramic ribs stand in a closed, increasingly recessed field.
 for(let i=0;i<14;i++){
  const x0=left+.35+i*.207;
  for(let j=0;j<5;j++){
   const profile=new T.Shape(),cx=x0+.09;
   profile.moveTo(x0,Z+.014);profile.quadraticCurveTo(cx,Z-.112,x0+.18,Z+.014);profile.lineTo(x0,Z+.014);
   const geo=new T.ExtrudeGeometry(profile,{depth:.59,bevelEnabled:false,curveSegments:5});
   const tile=put(geo,palette.tile[(i+2*j)%palette.tile.length],'rounded glazed ceramic baguette with embedded rear edge',0,.24+j*.61,0);
   // Extrusion originally follows +z. Turn the x/z section onto x/−z with depth +y.
   tile.rotation.x=-Math.PI/2;
   tile.position.z=2*Z;
  }
 }
 for(const y of [.21,3.29])box(right-left-.19,.095,.09,(left+right)/2,y,Z-.001,palette.ivory,'band tying ceramic rods into the wall');
 box(3.14,.19,.24,0,doorTop+.095,Z-.035,palette.ivory,'solid door lintel and sign backing');
 box(2.20,.024,.26,0,-.004,Z-.03,palette.foot,'near-flush threshold 8mm');
 box(r-l+.08,.095,.31,wx,lo-.038,Z-.105,palette.teal,'solid chamfer-colour porcelain display sill');
 for(const x of [l-.036,r+.036])box(.072,hi-lo+.14,.17,x,(lo+hi)/2,Z-.012,palette.ivory,'solid milled window jamb');
 for(const y of [lo+.004,hi-.004])box(r-l,.008,.12,wx,y,Z-.075,palette.steel,'eight millimetre structural window rebate edge');
 for(const x of [l+.004,r-.004])box(.008,hi-lo,.12,x,(lo+hi)/2,Z-.075,palette.steel,'eight millimetre structural window jamb edge');
 put(new T.PlaneGeometry(r-l-.016,hi-lo-.016),clear,'one bounded street-facing display glazing',wx,(lo+hi)/2,Z-.097);
 // The roof is a true slab with a circular hole; the drum sits over the hole.
 const cX=-1.60,cZ=-1.10, rHole=1.23,rCurb=1.44;
 function flatRing(ro,ri,y,h,m,name){
   const o=new T.Shape();o.absarc(0,0,ro,0,Math.PI*2,false);
   if(ri){const cut=new T.Path();cut.absarc(0,0,ri,0,Math.PI*2,true);o.holes.push(cut);}
   const q=put(new T.ExtrudeGeometry(o,{depth:h,bevelEnabled:false,curveSegments:24}),m,name,cX,y,cZ);q.rotation.x=-Math.PI/2;return q;
 }
 const deck=new T.Shape();deck.moveTo(-X-.12,-Z-.12);deck.lineTo(X+.12,-Z-.12);deck.lineTo(X+.12,Z+.12);deck.lineTo(-X-.12,Z+.12);deck.closePath();
 const hole=new T.Path();hole.absarc(cX,-cZ,rHole,0,Math.PI*2,true);deck.holes.push(hole);
 const flat=put(new T.ExtrudeGeometry(deck,{depth:deckDepth,bevelEnabled:false,curveSegments:24}),palette.roof,'waterproof roof slab with true circular daylight opening',0,wallH,0);flat.rotation.x=-Math.PI/2;
 flatRing(rCurb,rHole,H,.16,palette.saddle,'continuous annular seat contacting roof surface');
 flatRing(1.46,1.21,4.96,.13,palette.ivory,'glazed monitor continuous head collar');
 const rad=1.34,steps=18;
 for(let i=0;i<steps;i++){
   const a=i*2*Math.PI/steps,b=(i+1)*2*Math.PI/steps,mid=(a+b)/2;
   const post=box(.062,.56,.08,cX+rad*Math.sin(a),4.68,cZ+rad*Math.cos(a),palette.steel,'monitor post seated on annular curb');
   post.rotation.y=a;
   const chord=2*rad*Math.sin(Math.PI/steps), midR=rad*Math.cos(Math.PI/steps);
   const prism=put(new T.PlaneGeometry(chord-.055,.56),honey,'single amber daylight block with outward normal',cX+midR*Math.sin(mid),4.68,cZ+midR*Math.cos(mid));
   prism.rotation.y=mid;
 }
 // Low flat copper crown with a central skylight; no decorative dome.
 flatRing(1.55,.81,5.09,.12,palette.teal,'continuous roof monitor crown with central opening');
 const lens=put(new T.CircleGeometry(.813,48),clear,'single flat sky glazing in a steel curb',cX,5.165,cZ);lens.rotation.x=-Math.PI/2;
 return {root,width:w,depth:d,door:{x:0,z:Z,width:2.2,height:2.55},
  aperture:{minX:l,maxX:r,minY:lo,maxY:hi,z:Z,windowPlane:Z-.097,exhibitHint:{x:2.85,z:1.05}},
  drum:{x:cX,z:cZ,roofY:H,baseRadius:rCurb,holeRadius:rHole,crownY:5.21}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceChemistryStructure=api;
})(typeof window==='undefined'?globalThis:window);
