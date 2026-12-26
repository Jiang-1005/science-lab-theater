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
 box(w,.11,d,0,-.063,0,base,'buried workshop floor');
 box(w,lower,wall,0,lower/2,-Z+wall/2,porcelain,'full thickness rear wall');
 box(wall,lower,d-2*wall,-X+wall/2,lower/2,0,porcelain,'full thickness left side wall');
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
