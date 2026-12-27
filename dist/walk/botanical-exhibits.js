/* Real local geometry for the biology conservatory. No UI, light sources, image or shell. */
(function (global) {
'use strict';
function build(T,group,{w=9.4,d=6.8}={}) {
  if(w<8.8||d<5.8)return null;
  const root=new T.Group();root.name='greenhouse-botanical-exhibits';group.add(root);
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const U=V(0,1,0), W=V(0,0,1);
  const m=(c,r=.6,metalness=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness});
  const clay=m('#8d6047'), soil=m('#49372c',.95), cedar=m('#a0825c'), bronze=m('#536658',.44,.23);
  const fernLight=m('#7ba956',.58),fernDark=m('#366638',.60), stem=m('#6b7944');
  const gloss=m('#337655',.26),fresh=m('#65a373',.32), vein=m('#99a962',.51);
  const buffers=new Map(), box=new T.BoxGeometry(1,1,1), rod=new T.CylinderGeometry(1,1,1,5,1,true);
  function surface(material){
    if(!buffers.has(material))buffers.set(material,{p:[],n:[],f:[]});
    return buffers.get(material);
  }
  function geom(geometry,mat,position,size,rot=new T.Quaternion()){
    const b=surface(mat),p=geometry.attributes.position,n=geometry.attributes.normal;
    const model=new T.Matrix4().compose(position,rot,size), normal=new T.Matrix3().getNormalMatrix(model);
    const v=V(),start=b.p.length/3;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(model);b.p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,i).applyMatrix3(normal).normalize();b.n.push(v.x,v.y,v.z);
    }
    for(let i=0;i<(geometry.index?.count??p.count);i++)b.f.push(start+(geometry.index?.getX(i)??i));
  }
  function plank(x,y,z,a,b,c,ma){geom(box,ma,V(x,y,z),V(a,b,c));}
  function rodFrom(a,b,r,ma){
    const d=b.clone().sub(a);if(d.lengthSq()<1e-10)return;
    geom(rod,ma,a.clone().lerp(b,.5),V(r,d.length(),r),new T.Quaternion().setFromUnitVectors(U,d.normalize()));
  }
  function pot(x,z,base,r,h,supportY){ // hollow pottery with a separate soil disk
    // Extend only the bottom foot to its actual supporting plane. Preserve
    // the pottery shoulder/rim, soil, and all attached plant world geometry.
    const footY=supportY-base;
    const glass= new T.LatheGeometry([
      new T.Vector2(0,footY),new T.Vector2(r*.60,footY),new T.Vector2(r*.83,.18*h),
      new T.Vector2(r*.95,.87*h),new T.Vector2(r,h),new T.Vector2(r*.85,h),
      new T.Vector2(r*.79,.88*h),new T.Vector2(r*.62,.14*h),new T.Vector2(0,.14*h)
    ],32);
    geom(glass,clay,V(x,base,z),V(1,1,1));glass.dispose();
    const fill=new T.CylinderGeometry(r*.83,r*.74,.048,26);geom(fill,soil,V(x,base+.87*h,z),V(1,1,1));fill.dispose();
    return V(x,base+.897*h,z);
  }
  function leaf(base,end,width,bulge,thick,ma,rows=8,columns=5,twist=0){
    // Parametric solid blade: asymmetric crown, tapered margins, back face and closed edge.
    const d=end.clone().sub(base), plane=V(d.x,0,d.z);
    if(plane.lengthSq()<1e-8)plane.copy(W);
    const right=plane.normalize().cross(U).normalize(), normal=right.clone().cross(d).normalize().negate(), vertices=[],idx=[];
    if(normal.y<0)normal.negate();
    const ix=(s,j,i)=>(s*rows+j)*columns+i;
    for(let s=0;s<2;s++)for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
      const t=j/(rows-1), edge=2*i/(columns-1)-1, envelope=Math.sin(Math.PI*t)**.68;
      const span=width*(.015+envelope*(1-.32*t));
      const crest=bulge*Math.sin(Math.PI*t)+width*.20*(1-edge*edge)*envelope+twist*edge*t;
      const p=base.clone().addScaledVector(d,t).addScaledVector(right,span*edge).addScaledVector(normal,crest+(s===0?1:-1)*thick*(.24+.76*envelope)/2);
      vertices.push(p.x,p.y,p.z);
    }
    for(let s=0;s<2;s++)for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++){
      const a=ix(s,j,i),b=ix(s,j,i+1),c=ix(s,j+1,i+1),d=ix(s,j+1,i);
      idx.push(...(s===0?[a,b,c,a,c,d]:[a,c,b,a,d,c]));
    }
    const edge=[];
    for(let i=0;i<columns-1;i++)edge.push([0,i,0,i+1]);
    for(let j=0;j<rows-1;j++)edge.push([j,columns-1,j+1,columns-1]);
    for(let i=columns-1;i>0;i--)edge.push([rows-1,i,rows-1,i-1]);
    for(let j=rows-1;j>0;j--)edge.push([j,0,j-1,0]);
    for(const [j,i,k,l] of edge)idx.push(ix(0,j,i),ix(1,k,l),ix(0,k,l),ix(0,j,i),ix(1,j,i),ix(1,k,l));
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();
    geom(g,ma,V(),V(1,1,1));g.dispose();
    const mid=t=>base.clone().addScaledVector(d,t).addScaledVector(normal,bulge*Math.sin(Math.PI*t)+width*.20*Math.sin(Math.PI*t)**.68+thick*.55);
    // A lateral vein follows the native triangulated upper blade. Keep its
    // original in-plane endpoints and radius, with only a shallow real seat
    // in the leaf. Crossing each actual triangle edge avoids a floating
    // straight chord, and one continuous tube retains the same green finish.
    mid.seatSide=(t0,t1,lateral,r)=>{
      const pos=g.attributes.position,triangles=[],cuts=[0,1];
      const point=i=>V().fromBufferAttribute(pos,i),flat=v=>{const a=v.clone().sub(base);return [a.dot(d)/d.lengthSq(),a.dot(right)];};
      for(let i=0;i<(rows-1)*(columns-1)*6;i+=3){
        const vertices=[point(idx[i]),point(idx[i+1]),point(idx[i+2])],[[x,y],[X,Y],[U0,V0]]=vertices.map(flat),
          ax=X-x,ay=Y-y,bx=U0-x,by=V0-y,det=ax*by-ay*bx;
        if(Math.abs(det)<1e-12)continue;
        const weights=t=>{const a=t0+(t1-t0)*t-x,b=lateral*t-y,u=(a*by-b*bx)/det,v=(ax*b-ay*a)/det;return [1-u-v,u,v];};
        const lo=weights(0),hi=weights(1);
        for(let j=0;j<3;j++){const slope=hi[j]-lo[j];if(Math.abs(slope)<1e-12)continue;
          const t=-lo[j]/slope;if(t>1e-7&&t<1-1e-7&&weights(t).every(a=>a>=-1e-7))cuts.push(t);}
        triangles.push({vertices,weights});
      }
      cuts.sort((a,b)=>a-b);const path=[];
      for(const t of cuts.filter((a,i)=>!i||a-cuts[i-1]>1e-7)){
        const face=triangles.find(a=>a.weights(t).every(w=>w>=-1e-7));if(!face)return false;
        const w=face.weights(t),p=V();for(let k=0;k<3;k++)p.addScaledVector(face.vertices[k],w[k]);
        path.push(p.addScaledVector(normal,r*.35));
      }
      const p=[],n=[],f=[],sides=5;
      for(let j=0;j<path.length;j++){
        const tangent=path[Math.min(path.length-1,j+1)].clone().sub(path[Math.max(0,j-1)]).normalize(),
          a=normal.clone().addScaledVector(tangent,-normal.dot(tangent)).normalize(),b=tangent.clone().cross(a).normalize();
        for(let k=0;k<sides;k++){
          const theta=2*Math.PI*k/sides,radial=a.clone().multiplyScalar(Math.cos(theta)).addScaledVector(b,Math.sin(theta));
          p.push(...path[j].clone().addScaledVector(radial,r).toArray());n.push(...radial.toArray());
          if(j<path.length-1){const i=j*sides+k,l=j*sides+(k+1)%sides;f.push(i,l,i+sides,l,l+sides,i+sides);}
        }
      }
      const tube=new T.BufferGeometry();tube.setAttribute('position',new T.Float32BufferAttribute(p,3));tube.setAttribute('normal',new T.Float32BufferAttribute(n,3));tube.setIndex(f);
      geom(tube,vein,V(),V(1,1,1));tube.dispose();return true;
    };
    return mid;
  }
  function fern(p,scale,angle,fronds){
    for(let f=0;f<fronds;f++){
      const a=angle+f*2.399963,L=scale*(.86+(f%3)*.17),R=V(Math.cos(a),0,Math.sin(a)),S=V(-R.z,0,R.x);
      const pt=t=>p.clone().addScaledVector(R,L*t**1.32).addScaledVector(U,L*(.59*Math.sin(t*Math.PI*.72)+(.06+(f%3)*.065)*t));
      for(let j=0;j<7;j++)rodFrom(pt(j/7),pt((j+1)/7),.014-.006*(j/9),stem);
      for(let k=1;k<=7;k++){
        const t=.14+k*.102,base=pt(t),size=L*(.25*Math.sin(Math.PI*t)**.74+.025);
        for(const sign of [-1,1]){
          const endpoint=base.clone().addScaledVector(S,sign*size).addScaledVector(R,size*.67).addScaledVector(U,.018+(f%2)*.024);
          leaf(base,endpoint,size*.21,size*.15,.004,((f+k+(sign>0))%3===0)?fernLight:fernDark,3,3,sign*.017);
        }
      }
      leaf(pt(.88),pt(1.04),L*.043,.019,.005,fernLight,4,3);
    }
  }
  function broad(p,angle,legs,scale=1){
    // Seat the uppermost branch and the emerging rolled leaf on the
    // same existing stalk. Preserve every lower station and leaf pose.
    const crown=Math.max(1.38,.29+.172*(legs-1)+.025);
    for(let j=0;j<3;j++)rodFrom(p.clone().addScaledVector(U,j*.46*scale),p.clone().addScaledVector(U,(j===2?crown:(j+1)*.46)*scale),(.047-.010*j)*scale,stem);
    for(let i=0;i<legs;i++){
      const y=(.29+.172*i)*scale,a=angle+i*2.399963,R=V(Math.cos(a),0,Math.sin(a)),S=V(-R.z,0,R.x);
      const base=p.clone().addScaledVector(U,y),petiole=base.clone().addScaledVector(R,(.24+.043*(i%2))*scale).addScaledVector(U,(.19+.06*(i%3))*scale);
      rodFrom(base,petiole,.023*scale,stem);
      const length=(.73+.09*(i%3))*scale;
      const end=petiole.clone().addScaledVector(R,length).addScaledVector(U,((i%3)-.8)*.19*scale);
      const mid=leaf(petiole,end,scale*(.27+.04*(i%3)),(.12+.02*(i%2))*scale,.022*scale,i%3===1?fresh:gloss,10,5, i%2?.068:-.07);
      for(let j=1;j<=5;j++)rodFrom(mid(j/6),mid((j+1)/6),.007*scale,vein);
      if(i%2)for(const k of [-1,1]){
        const t=.29+(i%3)*.08,lateral=k*.089*scale;
        if(!mid.seatSide(t,t+.17,lateral,.0045))rodFrom(mid(t),mid(t+.17).addScaledVector(S,lateral),.0045,vein);
      }
    }
    // Rolled, upward leaf emerging from the established main stalk.
    const tip=p.clone().addScaledVector(U,1.38*scale);
    leaf(tip,tip.clone().add(V(.11*scale,.61*scale,.19*scale)),.138*scale,.09*scale,.021*scale,fresh,9,5);
  }
  // Local front +z. The clear center remains truly empty; side trays start outside it.
  const lx=-w*.293, rx=w*.294, zFront=d*.221, zBack=-d*.247;
  for(const [x,z,len] of [[lx,zBack,1.86],[rx,-d*.157,2.02]]){
    for(const [dx,dz] of [[-.59,-.49],[-.59,.49],[.59,-.49],[.59,.49]])
      plank(x+dx,.29,z+dz,.083,.58,.083,bronze);
    plank(x,.585,z,1.43,.096,len,cedar);
    for(const dz of [-.49,.49])plank(x,.24,z+dz,1.31,.071,.067,bronze);
  }
  fern(pot(lx-.08,zFront,.010,.62,.63,0),1.04,.31,10);
  // Stagger the broad-leaf plant behind the low foreground so glass shows layers.
  broad(pot(rx+.03,-d*.157,.635,.50,.47,.633),.88,8,1.05);
  fern(pot(lx+.14,zBack,.635,.36,.37,.633),.57,1.3,5);
  broad(pot(rx+.10,d*.257,.012,.58,.50,0),-.52,5,.77);
  // A shallow propagation tray on the empty half of the left bench.
  const tx=lx-.18,tz=zBack+.55;
  // One shallow, closed earthenware tray: the four real walls return
  // around the original soil instead of a solid plate under a raised
  // rectangular soil block. The tiny rounded arrises keep the original
  // 570 x 370 mm footprint; floor/soil meet at their shared surface.
  const trayProfile=[
    [.278,.178,.633],[.285,.185,.641],[.285,.185,.706],
    [.282,.182,.711],[.263,.158,.711],[.260,.155,.708],
    [.260,.155,.6795]
  ],trayVertices=[],trayFaces=[];
  for(const [hx,hz,y] of trayProfile)for(const [x,z] of [[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]])trayVertices.push(x,y,z);
  for(let j=0;j<trayProfile.length-1;j++)for(let i=0;i<4;i++){
    const a=j*4+i,b=j*4+(i+1)%4,d=a+4,c=b+4;
    trayFaces.push(a,d,b,b,d,c);
  }
  const floor=(trayProfile.length-1)*4;
  trayFaces.push(0,1,3,1,2,3,floor,floor+3,floor+1,floor+1,floor+3,floor+2);
  const trayGeo=new T.BufferGeometry();
  trayGeo.setAttribute('position',new T.Float32BufferAttribute(trayVertices,3));trayGeo.setIndex(trayFaces);
  const trayShell=trayGeo.toNonIndexed();trayGeo.dispose();trayShell.computeVertexNormals();
  geom(trayShell,clay,V(tx,0,tz),V(1,1,1));trayShell.dispose();
  plank(tx,.692,tz,.52,.025,.31,soil);
  for(let i=0;i<4;i++){
    const b=V(tx-.17+i*.11,.705,tz+.02*Math.sin(i)),a=b.clone().add(V(-.022,.14+(i%2)*.035,0));
    rodFrom(b,a,.007,stem);
    leaf(a,a.clone().add(V(.082,.051,.033)),.028,.016,.007,fernLight,5,3);
    leaf(a,a.clone().add(V(-.076,.043,-.028)),.025,.014,.007,fresh,5,3);
  }
  let tris=0;
  for(const [ma,b] of buffers){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setIndex(b.f);
    const mesh=new T.Mesh(geo,ma);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);tris+=b.f.length/3;
  }
  for(const geo of [box,rod])geo.dispose();
  return {root,triangles:tris};
}
global.ScienceBotanicalExhibits=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
