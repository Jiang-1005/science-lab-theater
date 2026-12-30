(function(g){'use strict';
function build(T,p,{w=10.8,d=6.1}={}){
 const root=new T.Group();root.name='Information Technology Pavilion | daylight instrument workshop';p.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness=.8,metalness=0)=>new S({color,roughness,metalness});
 const porcelain=M(0xdce0d9,.68),gray=M(0xaebbb6,.73),graphite=M(0x465a5b,.56,.32),edge=M(0x657677,.60,.28),roof=M(0xa2b6ae,.71,.12),base=M(0xaba99a,.88);
 const glass=new S({color:0xbed6d2,roughness:.19,opacity:.33,transparent:true,depthWrite:false,side:T.FrontSide});
 const X=w/2,Z=d/2,wall=.24,lower=3.87,rise=.17,deck=lower+rise,D=1.10,E=2.55;
 const L=1.72,R=Math.min(4.50,X-.42),Y0=.76,Y1=2.44,sz0=-1.86,sz1=.68;
 const put=(g,m,n,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.name=n;o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;root.add(o);return o;};
 const box=(a,b,c,x,y,z,m,n)=>put(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 // Each original exterior plane is now the outside face of one thin
 // physical sheet, seated entirely inward in its existing window rebate.
 // FrontSide still draws one broad glass face from either side, not two
 // blended copies. No change to the original glass pigment or opacity.
 const glazing=(width,height,n,x,y,z)=>{
  const thickness=.010,physical=new T.BoxGeometry(width,height,thickness);
  physical.translate(0,0,-thickness/2);
  return put(physical,glass,n,x,y,z);
 };
 const front=(a,b,c,d0,m,n)=>box(b-a,d0-c,wall,(a+b)/2,(c+d0)/2,Z-wall/2,m,n);
 const side=(a,b,c,d0,m,n)=>box(wall,d0-c,b-a,X-wall/2,(c+d0)/2,(a+b)/2,m,n);
 // One continuous matte blue-gray mineral teaching-workshop surface.
 // The original courtyard owns the matching real geometric cut-out.
 // Keep the original y=0 walking and instrument seat datum. The exact
 // binary return extends a few millimeters beneath the original walls.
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
   const i=(y*texSize+x)*4,f=field(x,y,32,4),g=field(x,y,64,5),grain=noise(x,y,6),
     chip=Math.max(0,(g-.70)/.30),pore=Math.max(0,(.26-g)/.26),
     shade=(f-.5)*9+(grain-.5)*5+chip*13-pore*11;
   pigment[i]=Math.round(183+shade);pigment[i+1]=Math.round(194+shade*.88);pigment[i+2]=Math.round(202+shade*.84);pigment[i+3]=255;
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
   bumpScale:.0012,roughness:.78,metalness:0});
 const indoorFloor=box(floorW,.16,floorD,0,-.08,0,floorFinish,'information workshop | continuous flush mineral finish');
 indoorFloor.userData={flushFloor:true,virtualMaterialIllustration:true};
 // Continue the entrance's small-joint porcelain fabrication on its two
 // previously blank opaque returns. The interior remains the same continuous
 // wall at its original inner face. The exterior skins occupy the outermost
 // 22 mm *inside* that original wall, rather than lying on a second slab.
 const skin=.022,joint=.011,chamfer=.003;
 const seam=M(0xaebbb6,.78);
 const tone=[0xdce0d9,0xd7ddd6,0xe0e3dc,0xdadfd8,0xdfe2dc].map(c=>new T.Color(c));
 function opaqueReturn(isRear,length,count,label){
  const inner=wall-skin,depth=-((isRear?Z:X)-skin-inner/2),materials=Array(6).fill(porcelain);
  materials[isRear?5:1]=seam;
  if(isRear)box(length,lower,inner,0,lower/2,depth,materials,label+' structural core');
  else box(inner,lower,length,depth,lower/2,0,materials,label+' structural core');
  const p=[],colors=[],out=(u,y,t)=>isRear?[u,y,-Z+t]:[-X+t,y,u];
  function panel(u,y,ww,hh,colour){
   const ring=(inset,t)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>out(u+a*(ww/2-inset),y+b*(hh/2-inset),t));
   const face=ring(chamfer,0),edge0=ring(0,chamfer),back=ring(0,skin);
   function triangle(a,b,c){
    if(!isRear)[b,c]=[c,b];
    p.push(...a,...b,...c);for(let k=0;k<3;k++)colors.push(colour.r,colour.g,colour.b);
   }
   function quad(a,b,c,d0){triangle(a,b,c);triangle(a,c,d0);}
   quad(face[3],face[2],face[1],face[0]);quad(back[0],back[1],back[2],back[3]);
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(face[i],face[j],edge0[j],edge0[i]);quad(edge0[i],edge0[j],back[j],back[i]);}
  }
  const ww=length/count;
  for(let i=0;i<count;i++)for(let j=0;j<6;j++)panel(-length/2+(i+.5)*ww,.32+(j+.5)*.50,ww-joint,.50-joint,tone[(i*3+j*2+Math.floor(i/3))%tone.length]);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  // One mesh and one material per return retain its own vertex palette when
  // the campus later consolidates ordinary shared-material static objects.
  put(geometry,new S({color:0xffffff,roughness:.68,metalness:0,vertexColors:true}),label+' closed chamfered porcelain cassettes');
  // Preserve the continuous original foot and head silhouettes. These two
  // solid trim bands share the same outer plane, with their seams set back.
  for(const [a,b] of [[0,.32],[3.32,lower]]){
   const mid=(a+b)/2,h=b-a,t=-(isRear?Z:X)+skin/2;
   if(isRear)box(length,h,skin,0,mid,t,porcelain,label+' flush porcelain trim');
   else box(skin,h,length,t,mid,0,porcelain,label+' flush porcelain trim');
  }
 }
 opaqueReturn(true,w,13,'rear wall');
 opaqueReturn(false,d-2*wall,7,'left side wall');
 side(-Z+wall,sz0,0,lower,porcelain,'side exhibit rear return');
 side(sz1,Z-wall,0,lower,porcelain,'side exhibit front return');
 side(sz0,sz1,0,Y0,gray,'side silled lower wall');
 side(sz0,sz1,Y1,lower,porcelain,'side solid lintel backing');
 front(-X,-D,0,lower,gray,'left entrance full substrate');
 front(D,L,0,lower,porcelain,'pier between portal and exhibition window');
 front(R,X,0,lower,porcelain,'front right exhibition return');
 front(L,R,0,Y0,gray,'exhibit solid lower front wall');
 front(L,R,Y1,lower,porcelain,'exhibit solid upper front wall');
 front(-D,D,E,lower,porcelain,'solid spanning door backing');
 for(const s of [-1,1]){
  box(.13,2.55,.29,s*(D+.071),1.275,Z-.056,graphite,'true doorway metal reveal outside 2.20m clearance');
  box(.24,.20,.32,s*(D+.128),.1,Z-.063,base,'door jamb load-bearing base');
 }
 box(3.31,.18,.31,0,E+.09,Z-.056,edge,'full spanning portal header');
 box(2.2,.024,.27,0,-.004,Z-.05,base,'8mm near flush entry sill');
 // Porcelain cassettes have real 11mm shadow reveals and remain behind fascia.
 for(let i=0;i<5;i++)for(let j=0;j<6;j++){
  const ww=(X-D-.24)/5,x=-X+.12+(i+.5)*ww,y=.32+(j+.5)*.50;
  box(ww-.011,.489,.043,x,y,Z-.0005,porcelain,'real porcelain cassette seated within backing');
 }
 function exhibit(a,b,sideWall){
  const paneW=b-a,mid=(a+b)/2,midY=(Y0+Y1)/2,q=sideWall?X-.104:Z-.104;
  const place=(width,h,d0,x,y,m,label)=>sideWall?box(d0,h,width,q,y,x,m,label):box(width,h,d0,x,y,q,m,label);
  place(paneW+.075,.077,.29,mid,Y0-.035,edge,'physically seated exhibition sill');
  place(paneW,.046,.135,mid,Y1-.023,graphite,'supported exhibition window head');
  for(const u of [a+.018,b-.018])place(.036,Y1-Y0,.142,u,midY,graphite,'narrow graphite exhibition jamb');
  const pane=sideWall?glazing(paneW-.067,Y1-Y0,'one outward side exhibit glazing',q-.006,midY,mid):glazing(paneW-.067,Y1-Y0,'one outward front exhibit glazing',mid,midY,q-.006);
  if(sideWall)pane.rotation.y=Math.PI/2;
 }
 exhibit(L,R,false);exhibit(sz0,sz1,true);
 // Raised instrument lantern sits over a true hole, with four supporting
 // steel edge beams. Each lantern side owns one thin physical glass sheet.
 const ax=-2.42,bx=2.25,az=-1.88,bz=.38;
 const roofStrip=(x1,x2,z1,z2)=>box(x2-x1,rise,z2-z1,(x1+x2)/2,lower+rise/2,(z1+z2)/2,roof,'solid deck strip around real rectangular daylight void');
 roofStrip(-X-.09,ax,-Z-.09,Z+.09);roofStrip(bx,X+.09,-Z-.09,Z+.09);
 roofStrip(ax,bx,-Z-.09,az);roofStrip(ax,bx,bz,Z+.09);
 const cx=(ax+bx)/2,cz=(az+bz)/2,bottom=deck+.18,top=deck+.90;
 for(const z of [az-.077,bz+.077]){
  box(bx-ax+.34,.18,.16,cx,deck+.09,z,graphite,'long lantern footing at deck perimeter');
  box(bx-ax+.20,.112,.136,cx,top-.047,z,graphite,'long lantern cap rail');
 }
 for(const x of [ax-.077,bx+.077]){
  box(.16,.18,bz-az,cx+(x-cx),deck+.09,cz,graphite,'short lantern footing at deck perimeter');
  box(.136,.112,bz-az+.026,x,top-.047,cz,graphite,'short lantern cap rail');
 }
 const qz=az-.077,Qz=bz+.077,qx=ax-.077,Qx=bx+.077;
 for(const z of [qz,Qz])for(let i=0;i<=6;i++){
  const x=qx+(Qx-qx)*i/6;
  box(.065,top-bottom,.093,x,(top+bottom)/2,z,graphite,'narrow raised-lantern graphite post seated between rails');
 }
 for(const x of [qx,Qx])for(let i=1;i<3;i++){
  const z=qz+(Qz-qz)*i/3;box(.093,top-bottom,.064,x,(top+bottom)/2,z,graphite,'short end graphite post seated between rails');
 }
 for(const s of [-1,1]){
  const pane=glazing(Qx-qx,top-bottom,'one outward long clerestory pane',cx,(bottom+top)/2,s<0?qz:Qz);
  if(s<0)pane.rotation.y=Math.PI;
  glazing(Qz-qz,top-bottom,'one outward end clerestory pane',s<0?qx:Qx,(bottom+top)/2,cz).rotation.y=s*Math.PI/2;
 }
 box(Qx-qx+.40,.12,Qz-qz+.37,cx,top+.06,cz,roof,'opaque canopy physically seated on cap rail');
 // A restrained, load-backed exterior sunshade with an explicit offset into
 // the real front wall, edge tie and short members; no freestanding props.
 const shadeZ=Z+.29;
 for(const x of [-.91,.91]){
  box(.116,.16,.59,x,2.89,shadeZ-.05,graphite,'cantilever shoe embedded into solid portal header');
 }
 box(2.31,.073,.62,0,2.98,shadeZ-.055,edge,'sunshade connected to both cantilever shoes');
 box(2.34,.099,.085,0,2.947,Z+.54,graphite,'continuous metal sunshade leading edge');
 for(let i=0;i<9;i++)box(.038,.086,.58,-1.04+i*.26,2.985,shadeZ-.049,graphite,'narrow formed standing seam on sunshade');
 return {root,footprint:{w,d},door:{x:0,z:Z,width:2.20,height:2.55},
 frontAperture:{minX:L,maxX:R,minY:Y0,maxY:Y1,z:Z-.110},
 sideAperture:{minZ:sz0,maxZ:sz1,minY:Y0,maxY:Y1,x:X-.110},centerSight:{x:0,z:-.65},
 lantern:{ax,bx,az,bz,deck,bottom,top}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInformationStructure=api;
})(typeof window==='undefined'?globalThis:window);
