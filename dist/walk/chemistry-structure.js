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
 // A single flush, seamless pale mineral/resin teaching finish. The
 // original courtyard now has the corresponding true geometric cut-out;
 // this is the actual y=0 surface under the unchanged cabinet and feet,
 // not a raised texture plane or an assertion of laboratory performance.
 // Exact binary edges match the world courtyard cut after its rotation
 // and Float32 batching. The narrow return lies beneath the original walls.
 const floorW=Math.ceil((X-wall)*128)/64,floorD=Math.ceil((Z-wall)*128)/64,
   texSize=256,channels=texSize*texSize*4,
   pigment=new Uint8Array(channels),relief=new Uint8Array(channels);
 function noise(x,y,s){
   let q=Math.imul(x+257,374761393)^Math.imul(y+257,668265263)^Math.imul(s+109,2246822519);
   q=Math.imul(q^(q>>>13),1274126177);return ((q^(q>>>16))>>>0)/4294967295;
 }
 function field(x,y,cells,s){
   const px=x*cells/texSize,py=y*cells/texSize,i=Math.floor(px),j=Math.floor(py),
     a=px-i,b=py-j,u=a*a*(3-2*a),v=b*b*(3-2*b),at=(i,j)=>noise(i%cells,j%cells,s);
   return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
 }
 for(let y=0;y<texSize;y++)for(let x=0;x<texSize;x++){
   const i=(y*texSize+x)*4,f=field(x,y,32,1),g=field(x,y,64,2),grain=noise(x,y,3),
     chip=Math.max(0,(g-.70)/.30),pore=Math.max(0,(.26-g)/.26),
     shade=(f-.5)*9+(grain-.5)*5+chip*13-pore*11;
   pigment[i]=Math.round(184+shade);pigment[i+1]=Math.round(199+shade*.88);pigment[i+2]=Math.round(191+shade*.84);pigment[i+3]=255;
   const bump=Math.round(130+9*(f-.5)+7*(grain-.5)+12*chip-10*pore);
   relief[i]=relief[i+1]=relief[i+2]=bump;relief[i+3]=255;
 }
 function floorTexture(data,color){
   const t=new T.DataTexture(data,texSize,texSize,T.RGBAFormat,T.UnsignedByteType);
   if(color)t.colorSpace=T.SRGBColorSpace;
   t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(floorW/.82,floorD/.82);
   t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
 }
 const floorFinish=new S({color:0xffffff,map:floorTexture(pigment,true),bumpMap:floorTexture(relief,false),
   bumpScale:.0015,roughness:.79,metalness:0});
 const indoorFloor=box(floorW,.16,floorD,0,-.08,0,floorFinish,'wet laboratory | continuous flush mineral finish');
 indoorFloor.userData={flushFloor:true,virtualMaterialIllustration:true};
 // The back wall and the bridge carry their own cut-outs. Each light has a
 // solid glass edge, two glazing stops and a deep reveal on both approaches.
 const enamel=M(0x315b62,.34,.16), bronze=M(0xba8750,.36,.53),
   celadon=M(0x92b9b5,.29,.04), chalk=M(0xdbe5da,.37,.02);
 const lite=new S({color:0xa2d3dd,roughness:.2,transparent:true,opacity:.19,side:T.FrontSide,depthWrite:false});
 function arch(path,x,half,sill,spring,rise){
   path.moveTo(x-half,sill);path.lineTo(x-half,spring);
   path.quadraticCurveTo(x,spring+2*rise,x+half,spring);
   path.lineTo(x+half,sill);path.closePath();return path;
 }
 function solid(section,depth,z,mat,name){
   return put(new T.ExtrudeGeometry(section,{depth,bevelEnabled:false,curveSegments:16}),mat,name,0,0,z);
 }
 function clerestory(a,b,y0,z,centres,half,sill,spring,rise){
   const masonry=new T.Shape();
   masonry.moveTo(a,y0);masonry.lineTo(b,y0);masonry.lineTo(b,wallH);masonry.lineTo(a,wallH);masonry.closePath();
   const mid=z+wall/2;
   for(const x of centres){
     const outline=(path,inset)=>arch(path,x,half-inset,sill+inset,spring-inset,rise);
     masonry.holes.push(outline(new T.Path(),0));
     function surround(start,end,depth,centre,mat,name){
       const profile=outline(new T.Shape(),start);
       profile.holes.push(outline(new T.Path(),end));
       solid(profile,depth,centre-depth/2,mat,name);
     }
     surround(0,.055,.218,mid,enamel,'arched vent | deep enamel sash');
     solid(outline(new T.Shape(),.055),.014,mid-.007,lite,'arched vent | 14 mm cast glass');
     for(const side of [-1,1]){
       surround(.055,.083,.033,mid+side*.0235,palette.steel,'arched vent | inner and outer stops');
       surround(.004,.031,.018,mid+side*.118,bronze,'arched vent | bronze arris');
     }
     // Glazing bars meet the curved head, with a
     // short bottom rail at the spring line, clear of the specimen benches.
     const barX=(half-.08)/3;
     for(const dx of [-barX,barX]){
       const h=spring+rise*(1-(dx/(half-.055))**2)-sill-.106;
       box(.044,h,.098,x+dx,sill+.055+h/2,mid,palette.steel,'arched vent | through glazing bar');
     }
     box(2*half-.11,.046,.102,x,spring-.09,mid,enamel,'arched vent | spring cross rail');
     box(2*half+.12,.054,wall-.006,x,sill-.022,mid,palette.foot,'arched vent | stone stool');
   }
   solid(masonry,wall,z,palette.clay,'bearing wall | through openings');
 }
 clerestory(-X,X,0,-Z,[-2.8,0,2.8],1.19,2.19,3.13,.46);
 // Stack-bonded lower courses with recessed mortar joints.
 function lining(a,b,z,normal,rows,side=false){
   const run=b-a,count=Math.ceil(run/.47),pitch=run/count;
   const block=(x,y,offset,length,height,depth,mat,name)=>{
     const t=z+normal*offset;
     if(side)box(depth,height,length,t,y,x,mat,name);
     else box(length,height,depth,x,y,t,mat,name);
   };
   const centre=(a+b)/2;
   block(centre,.087,.010,run,.174,.024,enamel,'dado | stone toe');
   for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
     const x=a+(i+.5)*pitch;
     block(x,.175+(row+.5)*.208,.006,pitch-.007,.201,.016,
       row===0?enamel:row===rows-1?palette.tile[i%4]:celadon,'fired dado | inset joint');
   }
   const y=.175+rows*.208;
   block(centre,y+.016,.011,run,.036,.031,enamel,'dado | glazed cap');
   block(centre,y+.041,.014,run,.014,.026,bronze,'dado | metal bead');
 }
 const innerZ=Z-wall,innerX=X-wall;
 // A horizontal band seen through a cylinder can look like liquid.
 // End the trim at the side piers and carry the wash finish to the
 // skirting behind the instrument, without a joint in its sight line.
 const wash=2.56;
 lining(-innerX,-wash,-innerZ,1,4);
 lining(wash,innerX,-innerZ,1,4);
 box(2*wash,.174,.024,0,.087,-innerZ+.01,enamel,'dado | central toe');
 box(2*wash,1.89,.028,0,1.119,-innerZ+.012,chalk,'porcelain | seamless instrument backing');
 for(const s of [-1,1]){
   box(.028,1.90,.048,s*wash,1.12,-innerZ+.022,enamel,'porcelain | vertical corner bead');
   const span=innerX-wash;
   box(span,.995,.028,s*(innerX+wash)/2,1.5665,-innerZ+.012,chalk,'porcelain | outer field');
 }
 for(const s of [-1,1])lining(-innerZ+.028,innerZ-.028,s*innerX,-s,4,true);
 lining(-innerX,-1.223,innerZ,-1,4);
 lining(1.223,l,innerZ,-1,4);
 lining(l,r,innerZ,-1,2);
 lining(r,innerX,innerZ,-1,4);
 for(const x of [-2.8,0,2.8]){
   box(2.62,.074,.094,x,2.114,-innerZ+.033,enamel,'high light | internal drip sill');
   const slope=box(2.62,.024,.112,x,2.155,-innerZ+.037,chalk,'high light | splayed porcelain apron');
   slope.rotation.x=.14;
 }
 for(const s of [-1,1]){
  box(wall,wallH,d,s*(X-wall/2),wallH/2,0,palette.clay,'side load-bearing masonry');
  box(wall+.065,.39,d-.05,s*(X-wall/2),.195,0,palette.foot,'closed stone plinth with noncoplanar end returns');
 }
 wallRun(left,right-.112,0,H,palette.clay,'wet laboratory left full ceramic backing');
 clerestory(-doorHalf,doorHalf,doorTop,Z-wall,[0],.982,2.91,3.368,.348);
 wallRun(right-.112,right,doorTop,H,palette.clay,'left bearing at door head');
 wallRun(doorHalf,doorHalf+.112,doorTop,H,palette.clay,'right bearing at door head');
 wallRun(doorHalf+.112,l,0,H,palette.clay,'display left masonry return');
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
 // Continuous jambs line the reveal from street to room. The inside edge
 // stays exactly at the original 1.10 m clear half-width.
 const steel=M(0xacc0bd,.31,.48);
 for(const side of [-1,1]){
   const x=side*(doorHalf+.058);
   box(.116,doorTop,.342,x,doorTop/2,Z-.13,enamel,'door | continuous enamel buck');
   for(const face of [-1,1]){
     const edge=face===1?Z+.046:Z-.307;
     box(.113,doorTop,.022,x,doorTop/2,edge,chalk,'door | rebated ceramic casing');
     box(.025,doorTop-.43,.010,x-side*.032,(doorTop+.43)/2,edge+face*.0085,bronze,'door | captured bead');
     box(.11,.43,.022,x,.215,edge+face*.003,steel,'door | stainless kick plate');
   }
 }
 box(2.44,.105,.346,0,doorTop+.0525,Z-.13,enamel,'door | soffit return');
 for(const side of [-1,1]){
   const z=side>0?Z+.059:Z-.316;
   box(2.63,.157,.05,0,doorTop+.0785,z,enamel,'door | stepped head');
   box(2.69,.035,.043,0,doorTop+.174,z,bronze,'door | metal drip');
   box(2.81,.072,.051,0,doorTop+.224,z,chalk,'door | ceramic lintel cap');
 }
 box(2.20,.024,.26,0,-.004,Z-.03,palette.foot,'near-flush threshold 8mm');
 // The reference plane is the outer face, not the mid-plane. Use a closed
 // box with outward normals; one transparent face is seen from either side.
 const paneDepth=.018,paneZ=Z-.097-paneDepth/2,wy=(lo+hi)/2;
 box(r-l-.016,hi-lo-.016,paneDepth,wx,wy,paneZ,lite,'display | 18 mm through glazing');
 function rebate(x0,x1,y0,y1,section,depth,z,material,part){
   for(const s of [-1,1]){
     box(x1-x0,section,depth,wx,s<0?y0+section/2:y1-section/2,z,material,part);
     box(section,y1-y0-2*section,depth,s<0?x0+section/2:x1-section/2,wy,z,material,part);
   }
 }
 rebate(l-.047,r+.047,lo-.047,hi+.047,.055,.319,Z-.128,enamel,'display | deep jamb');
 for(const face of [-1,1]){
   rebate(l+.008,r-.008,lo+.008,hi-.008,.023,.022,paneZ+face*.020,palette.steel,'display | glazing stop');
   rebate(l-.04,r+.04,lo-.04,hi+.04,.059,.032,face>0?Z+.045:Z-.302,chalk,'display | fired reveal');
   rebate(l-.016,r+.016,lo-.016,hi+.016,.014,.017,face>0?Z+.062:Z-.321,bronze,'display | beaded return');
 }
 box(r-l+.14,.073,.333,wx,lo-.083,Z-.096,enamel,'display | thick stone sill');
 box(r-l+.11,.025,.029,wx,lo-.129,Z+.05,bronze,'display | projecting drip edge');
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
   // One closed 12 mm pane extends inward from the unchanged exterior
   // datum. FrontSide shows one broad face from either approach, without
   // blending two surfaces. The existing post and head/curb seats remain.
   const monitorGlass=new T.BoxGeometry(chord-.055,.56,.012);
   monitorGlass.translate(0,0,-.006);
   const prism=put(monitorGlass,honey,'single amber daylight block with outward normal',cX+midR*Math.sin(mid),4.68,cZ+midR*Math.cos(mid));
   prism.rotation.y=mid;
 }
 // Low flat copper crown with a central skylight; no decorative dome.
 flatRing(1.55,.81,5.09,.12,palette.teal,'continuous roof monitor crown with central opening');
 // A 16 mm closed circular sky pane is seated on the same annular
 // curb (original outer face y=5.165 and original .813 m radius).
 // Keep the pale glazing and single front-facing interface from both sides.
 cyl(.813,.813,.016,cX,5.157,cZ,clear,'single flat sky glazing in a steel curb',48);
 return {root,width:w,depth:d,door:{x:0,z:Z,width:2.2,height:2.55},
  aperture:{minX:l,maxX:r,minY:lo,maxY:hi,z:Z,windowPlane:Z-.097,exhibitHint:{x:2.85,z:1.05}},
  drum:{x:cX,z:cZ,roofY:H,baseRadius:rCurb,holeRadius:rHole,crownY:5.21}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceChemistryStructure=api;
})(typeof window==='undefined'?globalThis:window);
