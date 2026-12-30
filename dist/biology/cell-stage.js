/* Hand-built conceptual plant-cell exhibit; not a micrograph and not to
 * physical scale. The known assembly and the current world-Z section are
 * two separate controls; changing the viewpoint does not cut the model. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CellStage=api;
})(globalThis,function make(root){
  'use strict';
  const PI=Math.PI,HALF=PI/2,TAU=PI*2,N=36;
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const finite=(v,d=0)=>Number.isFinite(v)?v:d;
  const IDS=['wall','membrane','cytoplasm','nucleus','vacuole','chloroplast'];
  const names={wall:'细胞壁',membrane:'细胞膜',cytoplasm:'细胞质',nucleus:'细胞核',vacuole:'液泡',chloroplast:'叶绿体'};
  const colors={wall:'#d7b785',membrane:'#489a7b',cytoplasm:'#aac397',nucleus:'#a479a2',vacuole:'#84cbd3',chloroplast:'#538757'};
  const standard={azimuth:348,elevation:24,zoom:1};
  // Factory owns only model nodes/assets. It never creates a renderer or
  // installs a hall station. Angles, layout and all section biology stay in
  // the original specimen coordinate system even under a real host transform.
  function buildApparatus(T,{parent,document,orbit,maxAnisotropy=()=>1,standalone=false}={}){
    if(!T?.OrthographicCamera||!parent?.isObject3D||!document?.createElement||!orbit?.pose||
       typeof maxAnisotropy!=='function'||standalone&&!parent.isScene)return null;
    const scene=parent,camera=new T.OrthographicCamera(-1,1,1,-1,.01,70),sharedEye=new T.OrthographicCamera();
    const own=new Set(),roots=[],priorData=scene.userData,identity=new T.Matrix4(),modelInverse=new T.Matrix4(),modelMatrix=new T.Matrix4(),
      modelQuaternion=new T.Quaternion(),modelPosition=new T.Vector3(),modelScale=new T.Vector3();
    let transformed=false;
    const keep=o=>{own.add(o);return o;};
    const at=(p,o,x=0,y=0,z=0)=>{
      // A shared room's recursive raycast can visit hidden placeholder
      // nodes, unlike the original isolated specimen picker. Empty stock
      // contains no physical primitive; keep its exact geometry, but never
      // ask Three to intersect nonexistent position data. A billboard
      // annotation likewise has no ray shape without an actual camera.
      if(!standalone&&(o.isMesh||o.isLine||o.isSprite)){
        const originalRaycast=o.raycast;
        o.raycast=function(ray,hits){
          if(this.isSprite?!ray?.camera:!this.geometry?.attributes?.position?.count)return;
          return originalRaycast.call(this,ray,hits);
        };
      }
      p.add(o);if(p===scene)roots.push(o);o.position.set(x,y,z);return o;
    };
    const sectionNodes=new Set();
    const markSection=o=>{if(standalone)o.layers.enable(SECTION_LAYER);else sectionNodes.add(o);};
    const unmarkSection=o=>{if(standalone)o.layers.disable(SECTION_LAYER);else sectionNodes.delete(o);};
    function frameSpace(){
      // Standalone identity takes the original arithmetic path unchanged.
      scene.updateWorldMatrix(true,false);modelMatrix.copy(scene.matrixWorld);
      transformed=!modelMatrix.equals(identity);
      if(!transformed){modelInverse.identity();return true;}
      modelMatrix.decompose(modelPosition,modelQuaternion,modelScale);
      const {x,y,z}=modelScale,scale=Math.max(Math.abs(x),Math.abs(y),Math.abs(z));
      if(!(scale>0&&x>0&&y>0&&z>0&&Math.abs(x-y)<scale*1e-10&&Math.abs(x-z)<scale*1e-10))return false;
      const reconstructed=new T.Matrix4().compose(modelPosition,modelQuaternion,modelScale);
      if(!reconstructed.elements.every((v,i)=>Math.abs(v-modelMatrix.elements[i])<=1e-9*Math.max(1,Math.abs(v))))return false;
      modelInverse.copy(modelMatrix).invert();return true;
    }
    function toModel(point){return transformed?point.applyMatrix4(modelInverse):point;}
    function worldCamera(){
      if(!transformed)return camera;
      const scale=modelScale.x;
      sharedEye.copy(camera,false);
      sharedEye.position.copy(camera.position).applyMatrix4(modelMatrix);
      sharedEye.quaternion.copy(modelQuaternion).multiply(camera.quaternion);
      sharedEye.up.copy(camera.up).transformDirection(modelMatrix);
      sharedEye.scale.setScalar(1);
      for(const k of ['left','right','top','bottom','near','far'])sharedEye[k]=camera[k]*scale;
      sharedEye.updateMatrixWorld(true);sharedEye.updateProjectionMatrix();
      return sharedEye;
    }
    const group=(p,name,...pos)=>{const o=at(p,new T.Group(),...pos);o.name=name;return o;};
    const mesh=(p,q,m,...pos)=>at(p,new T.Mesh(keep(q),m),...pos);
    const flat=(col,opt={})=>keep(new T.MeshBasicMaterial({color:col,...opt}));
    const mat=(col,spec='#6e8594',slick=49,opt={})=>keep(new T.MeshPhongMaterial({color:col,specular:spec,shininess:slick,...opt}));
    function canvasTile(w,h,draw){
      const p=document.createElement('canvas');p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);return p;
    }
    function paint(w,h,draw){
      const map=keep(new T.CanvasTexture(canvasTile(w,h,draw)));
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,maxAnisotropy()||1);return map;
    }
    function text(c,value,x,y,size,color,w=Infinity,weight='700',font='Arial, Microsoft YaHei, sans-serif'){
      c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      if(Number.isFinite(w))c.fillText(value,x,y,w);else c.fillText(value,x,y);
    }
    function grad(c,w,h,colors,horizontal=false){
      const g=c.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
      for(const [i,col] of colors)g.addColorStop(i,col);
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    const studioFaces=Array.from({length:6},(_,i)=>canvasTile(128,128,(c,w,h)=>{
      grad(c,w,h,[[0,'#faffff'],[.29,'#cce3ea'],[.43,'#8aa8b6'],[.52,'#385963'],[.62,'#a0bfc6'],[1,'#edf6f8']]);
      c.fillStyle='#fffffd';
      if(i===2)c.fillRect(0,0,w,h);
      else{c.fillRect(7+i*4,6,24,85);c.fillRect(71,15,41,43);c.fillRect(20,95,74,7);}
    }));
    // The four side faces share one bottom edge colour. Match that actual
    // colour at the lower cube face: metal should not flash at an image
    // boundary while its continuous bevel turns through the same light.
    // Only the lower face perimeter fades; the interior cards stay intact.
    const edgeLight=studioFaces[0].getContext('2d').getImageData(0,127,1,1).data,
      lower=studioFaces[3].getContext('2d'),tile=lower.getImageData(0,0,128,128),d=tile.data;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const distance=Math.min(x,y,127-x,127-y);
      if(distance>=14)continue;
      const t=distance/14,mix=t*t*(3-2*t),i=(y*128+x)*4;
      for(let k=0;k<3;k++)d[i+k]=edgeLight[k]+mix*(d[i+k]-edgeLight[k]);
    }
    lower.putImageData(tile,0,0);
    const studio=keep(new T.CubeTexture(studioFaces));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(col,reflectivity=.45,extras={})=>mat(col,'#deeff7',96,
      {envMap:studio,combine:T.MixOperation,reflectivity,...extras});
    if(standalone){
      const sky=new T.HemisphereLight(0xf8ffff,0xc9dce0,1.62);scene.add(sky);roots.push(sky);
      at(scene,new T.DirectionalLight(0xfffbeb,1.86),-6,12,8);
      at(scene,new T.DirectionalLight(0xcbe9ff,.91),9,5,-8);
    }
    const steel=alloy('#b4c7d2'),aluminium=alloy('#88a4b2',.21),
      ice=mat('#cfdee3'),bone=mat('#e8f1f2'),white=mat('#f8fcf9'),ink=mat('#28434f'),
      rubber=mat('#233a46','#324e5a',17),acrylic=mat('#e5f8fa','#fcffff',120);
    const unit=keep(new T.PlaneGeometry(1,1)),cube=keep(new T.BoxGeometry()),
      cy=keep(new T.CylinderGeometry(1,1,1,80)),rings=new Map(),boxes=new Map();
    function box(g,w,h,d,m,x=0,y=0,z=0,r=0){
      let geo=cube;
      if(r){
        const key=[w,h,d,r].join('|');geo=boxes.get(key);
        if(!geo){
          const n=5,s=[w,h,d],v=new T.Vector3(),p=new T.Vector3();
          r=Math.min(w*.49,h*.49,d*.49,r);geo=new T.BoxGeometry(w,h,d,n,n,n);
          const {position:a,normal:b}=geo.attributes;
          for(let i=0;i<a.count;i++){
            v.fromBufferAttribute(a,i);
            for(let k=0;k<3;k++){
              const j=Math.round(n*(v.getComponent(k)/s[k]+.5));
              p.setComponent(k,(j<3?-1:1)*(s[k]*.5-r));
              v.setComponent(k,j<3?j-2:j-3);
            }
            v.normalize();b.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(p);a.setXYZ(i,v.x,v.y,v.z);
          }
          boxes.set(key,geo);
        }
      }
      const o=mesh(g,geo,m,x,y,z);
      if(!r)o.scale.set(w,h,d);
      return o;
    }
    function disc(g,r,h,m,x,y,z){
      const o=mesh(g,cy,m,x,y,z);o.scale.set(r,h,r);return o;
    }
    function ring(g,r,w,m,x,y,z){
      const k=r+':'+w;if(!rings.has(k))rings.set(k,new T.TorusGeometry(r,w,9,72));
      const o=mesh(g,rings.get(k),m,x,y,z);o.rotation.x=-HALF;return o;
    }
    function face(g,w,h,m,x,y,z,tilt=0){
      const o=mesh(g,unit,m,x,y,z);o.scale.set(w,h,1);o.rotation.x=tilt;return o;
    }
    function fastener(g,x,y,z,r=.116,under=false){
      const sign=under?-1:1;
      disc(g,r*1.12,.033,ink,x,y,z);disc(g,r,.036,steel,x,y+sign*.021,z);
      box(g,r*1.48,.008,r*.27,rubber,x,y+sign*.042,z).rotation.y=x*z>0?.7:-.56;
    }
    const shadeMap=paint(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
      for(const [a,b] of [[0,.80],[.53,.57],[.75,.17],[1,0]])g.addColorStop(a,'rgba(38,75,91,'+b+')');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const contact=flat('#fff',{map:shadeMap,transparent:true,depthWrite:false,opacity:.55});
    const bench=group(scene,'cell-bench'),guide=group(scene,'placement-guide');
    const insert=group(bench,'removable-display-plate'),frame=group(bench,'open-inspection-frame');
    const inspectionRails=[],inspectionFeet=[],ends=new Map(),sides=new Map();
    const bw=25.40,bd=13.70,ground=-5.40;
    box(insert,bw-.28,.57,bd-.20,aluminium,0,-5.94,0,.170);
    box(insert,bw,.34,bd,white,0,-5.59,0,.146);
    box(insert,bw-.85,.13,bd-.81,ice,0,-6.23,0,.054);
    // An unobstructed opening at the exact pole is not enough. The
    // inspection frame's near rail can cover real organelles on the way
    // down; its attached trim withdraws with it while the far rails remain.
    for(const side of [-1,1]){
      const zRail=group(frame,'inspection-z-'+side),xRail=group(frame,'inspection-x-'+side);
      ends.set(side,zRail);sides.set(side,xRail);
      inspectionRails.push({g:zRail,axis:10,side},{g:xRail,axis:8,side});
      box(zRail,bw-.12,.29,.66,aluminium,0,-5.93,side*(bd*.5-.38),.088);
      box(xRail,.69,.29,bd-1.21,aluminium,side*(bw*.5-.41),-5.93,0,.088);
      box(zRail,bw-.12,.16,.53,ice,0,-5.711,side*(bd*.5-.38),.038);
      box(xRail,.55,.16,bd-1.21,ice,side*(bw*.5-.41),-5.711,0,.038);
    }
    const baseMat=paint(1390,749,(c,w,h)=>{
      grad(c,w,h,[[0,'#fcfbf2'],[.62,'#f2f5e9'],[1,'#e6eadc']]);
      c.strokeStyle='#b6c1a7';c.lineWidth=2;c.strokeRect(18,16,w-36,h-32);
      for(let x=25;x<w-20;x+=30)for(let y=24;y<h-20;y+=28){
        c.fillStyle=x%5===0?'#a9bdb06a':'#a6b6a535';c.fillRect(x,y,1.5,1.5);
      }
      const line=c.createRadialGradient(w*.50,h*.46,0,w*.50,h*.46,w*.42);
      line.addColorStop(0,'#75928442');line.addColorStop(.69,'#92a88a28');line.addColorStop(1,'#a9c1aa00');
      c.fillStyle=line;c.fillRect(0,0,w,h);
    });
    face(insert,bw-.28,bd-.22,flat('#fff',{map:baseMat}),0,-5.416,0,-HALF);
    const supports=group(bench,'inspection-supports');
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=sx*11.70,z=sz*5.84,g=group(supports,'corner-support-'+sx+'-'+sz);
      disc(g,.32,.18,rubber,x,-6.31,z).name='rubber-foot';
      disc(g,.22,.062,steel,x,-6.405,z).name='heel-cap';
      // A small mounting shoe joins the floor pad and captive screw to
      // both adjacent frame rails. Each fork retracts with its own rail.
      disc(g,.148,.864,aluminium,x,-5.827,z).name='upright-shoe';
      fastener(group(g,'corner-fastener'),x,-5.409,z,.112);
      const linkX=box(g,.66,.23,.22,aluminium,x+sx*.28,-5.93,z,.022);
      const linkZ=box(g,.22,.23,.64,aluminium,x,-5.93,z+sz*.26,.022);
      linkX.name='shoe-x-link';linkZ.name='shoe-z-link';
      inspectionFeet.push({g,linkX,linkZ,railX:sides.get(sx),railZ:ends.get(sz)});
    }
    for(const z of [-5.93,5.93]){
      const side=Math.sign(z),rail=ends.get(side);
      box(rail,22.66,.11,.226,aluminium,0,-6.34,z,.029);
      // The low stiffener belongs to the retained rail, not the removable
      // plate. Two short return links seat in both pieces away from the
      // specimen opening and turn out with this rail.
      const low=-6.34,high=-6.012,outer=side*(bd*.5-.60);
      for(const x of [-10.8,10.8]){
        const link=box(rail,.37,Math.hypot(high-low,outer-z)+.11,.17,aluminium,
          x,(low+high)*.5,(z+outer)*.5,.035);
        link.name='underframe-return-link';
        link.rotation.x=Math.atan2(outer-z,high-low);
      }
      for(const x of [-10.8,0,10.8])fastener(rail,x,-6.41,z,.074,true);
    }
    const plaque=paint(665,128,(c,w,h)=>{
      c.fillStyle='#dfe8df';c.fillRect(0,0,w,h);c.strokeStyle='#adbfb0';c.lineWidth=2;c.strokeRect(6,6,w-12,h-12);
      text(c,'BIOLOGY   /   CELL MODEL',w*.5,h*.52,45,'#446345',w*.92);
    });
    // These two front labels are mounted on the removable display plate,
    // so they leave with that plate during an underside inspection.
    face(insert,4.23,.75,flat('#fff',{map:plaque}),0,-5.40,bd*.5-.59,-HALF);
    // The underside inscription follows the actual retained rear rail's
    // flat underside. Trim only its blank backing to the rail's flat depth;
    // the same printed legend retains its physical lettering dimensions.
    const rearPlaque=paint(830,98,(c,w,h)=>{
      c.fillStyle='#dfe8df';c.fillRect(0,0,w,h);c.strokeStyle='#adbfb0';c.lineWidth=2.5;c.strokeRect(7,5,w-14,h-10);
      text(c,'BIOLOGY   /   CELL MODEL',w*.5,h*.53,56,'#446345',w*.92);
    });
    face(ends.get(-1),4.23,.46,flat('#fff',{map:rearPlaque}),0,-5.93-.29*.5-.002,-(bd*.5-.38),HALF).name='rear-bench-inscription';
    const typeMap=paint(710,137);
    const typePlaque=group(insert,'sample-plate',0,-5.087,bd*.5-.86);
    typePlaque.rotation.x=-.71;
    box(typePlaque,4.86,.93,.293,aluminium,0,0,0,.070);
    face(typePlaque,4.58,.78,flat('#fff',{map:typeMap}),0,0,.150).name='sample-caption';
    const modelDef={
      // This flattened, irregular animal outline and all dimensions are schematic.
      cheek:{animal:true,rx:8.65,ry:4.35,rz:1.27,cy:-.24,ex:2.38,jitter:.078,phase:.62,
        nuc:{x:.72,y:-.25,z:.03,rx:1.42,ry:1.09,rz:.82},name:'人的口腔上皮细胞'},
      onion:{rx:9.57,ry:4.24,rz:3.43,cy:-.15,ex:6,jitter:.033,phase:1.3,
        vac:{x:-.83,y:.08,z:-.11,rx:6.79,ry:3.03,rz:2.63},
        nuc:{x:7.54,y:-.91,z:.23,rx:1.25,ry:1.13,rz:.88},name:'洋葱鳞片叶内表皮'},
      leaf:{rx:7.38,ry:4.78,rz:3.66,cy:.22,ex:3.2,jitter:.095,phase:.48,
        vac:{x:-.49,y:.43,z:-.13,rx:5.11,ry:3.31,rz:2.67},
        nuc:{x:5.12,y:-2.18,z:.59,rx:1.11,ry:1.11,rz:.87},name:'典型绿色叶肉细胞'}
    };
    const phi=Array.from({length:N},(_,i)=>TAU*i/N);
    const circle=phi.map(t=>[Math.cos(t),Math.sin(t)]);
    const signPow=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
    function contourPoint(def,p){
      const m=1+def.jitter*(.64*Math.sin(5*p+def.phase)+.36*Math.sin(7*p-def.phase));
      const u=signPow(Math.cos(p),2/def.ex)*m,v=signPow(Math.sin(p),2/def.ex)*m;
      return [u-.046*v,v+.026*u];
    }
    function contour(def){return phi.map(p=>contourPoint(def,p));}
    function refinedPlantContour(def,stations){
      // Keep the original 36 biological placement stations exactly. Spend
      // additional angular samples only where the *authored* irregular
      // contour bows away from its chord in specimen units. All three
      // nested plant envelopes use one contour and the same real seams.
      const rim=[],tolerance=.010,scaled=p=>[p[0]*def.rx,p[1]*def.ry];
      function span(lo,hi,a,b,depth){
        const [ax,ay]=scaled(a),[bx,by]=scaled(b),dx=bx-ax,dy=by-ay,ll=dx*dx+dy*dy;
        let error=0;
        for(let j=1;j<8;j++){
          const [x,y]=scaled(contourPoint(def,lo+(hi-lo)*j/8)),u=clamp(((x-ax)*dx+(y-ay)*dy)/(ll||1));
          error=Math.max(error,Math.hypot(x-ax-u*dx,y-ay-u*dy));
        }
        if(error>tolerance&&depth<6){
          const mid=(lo+hi)/2,q=contourPoint(def,mid);
          span(lo,mid,a,q,depth+1);span(mid,hi,q,b,depth+1);
        }else rim.push(a);
      }
      for(let i=0;i<N;i++)span(phi[i],i+1===N?TAU:phi[i+1],stations[i],stations[(i+1)%N],0);
      return rim;
    }
    const origin=(p={},mode='ellipsoid')=>({x:p.x||0,y:p.y||0,z:p.z||0,rx:p.rx,ry:p.ry,rz:p.rz,
      angle:p.angle||0,mode,outline:p.outline||circle});
    function shellOutline(def,points,xy,z){
      return origin({x:0,y:def.cy,z:0,rx:def.rx*xy,ry:def.ry*xy,rz:def.rz*z,outline:points},def.animal?'ellipsoid':'softcell');
    }
    const zMin=s=>s.z-s.rz,zMax=s=>s.z+s.rz;
    const cutPlane=(front,pct)=>front-(front+.51)*pct/100;
    function section(s,z,authoredContour=false){
      if(s.sliceProfile&&!authoredContour){
        const p=s.sliceProfile;let a=0,b=p.length-1;
        while(b-a>1){const i=(a+b)>>1;if(p[i].z<=z)a=i;else b=i;}
        const A=p[a],B=p[b];
        if(Math.abs(z-A.z)<1e-9)return A.rim;
        if(Math.abs(z-B.z)<1e-9)return B.rim;
        // The added fixed section shapes retain the actual Float32 skin
        // coordinates. Use its represented Z plane too, so the closed cap
        // meets the clipped triangles rather than a subpixel ideal surface.
        const exact=s.preserveWholeAnchor,lo=exact?Math.fround(A.z):A.z,hi=exact?Math.fround(B.z):B.z,
          plane=exact?Math.fround(z):z,t=clamp((plane-lo)/(hi-lo),0,1);
        return A.rim.map(([x,y],i)=>[x+(B.rim[i][0]-x)*t,y+(B.rim[i][1]-y)*t,plane]);
      }
      const t=clamp((z-s.z)/s.rz,-1,1),m=s.mode==='softcell'?1-.166*Math.pow(Math.abs(t),7):Math.max(.018,Math.sqrt(Math.max(0,1-t*t)));
      const a=Math.cos(s.angle),b=Math.sin(s.angle);
      return s.outline.map(([x,y])=>[s.x+(a*x*s.rx-b*y*s.ry)*m,s.y+(b*x*s.rx+a*y*s.ry)*m,z]);
    }
    function withData(pos,index){
      const g=keep(new T.BufferGeometry());
      g.setAttribute('position',new T.Float32BufferAttribute(pos.flat(),3));
      if(index){g.setIndex(index);g.computeVertexNormals();}
      return g;
    }
    function mainSkin(s,cut,steps=15,flipped=false,fromProfile=true){
      const min=zMin(s),max=Math.min(zMax(s),cut);
      if(max-min<1e-6)return null;
      if(fromProfile&&s.sliceProfile){
        const band=s.sliceProfile.findIndex(p=>Math.abs(p.z-max)<1e-9||
          (s.preserveWholeAnchor&&Math.fround(p.z)===Math.fround(max)));
        if(band>=0){
          // The curved surface already exists. Expose a prefix of that same
          // mesh, including its original normals; the separate cut stays flat.
          const ref=s.profileSkins||(s.profileSkins=[]),dir=flipped?1:0;
          const full=ref[dir]||(ref[dir]=mainSkin(s,zMax(s),steps,flipped,false));
          const g=keep(new T.BufferGeometry()),n=s.outline.length;
          for(const key of ['position','normal'])g.setAttribute(key,new T.BufferAttribute(
            full.attributes[key].array.subarray(0,(band+1)*n*3),3));
          g.setIndex(new T.BufferAttribute(full.index.array.subarray(0,band*n*6),1));
          return g;
        }
        if(s.fixedSectionCut){
          // Clip just the intersected ring band of the original complete
          // solid. All retained full triangles, vertices, and normals stay
          // unchanged, including the original diagonal of each curved quad.
          const upper=s.sliceProfile.findIndex(p=>p.z>max),lower=upper-1;
          if(lower>=0){
            const ref=s.profileSkins||(s.profileSkins=[]),dir=flipped?1:0;
            const full=ref[dir]||(ref[dir]=mainSkin(s,zMax(s),steps,flipped,false));
            const n=s.outline.length,kept=upper*n,P=full.attributes.position.array,N=full.attributes.normal.array,I=full.index.array,
              pos=Array.from(P.subarray(0,kept*3)),norm=Array.from(N.subarray(0,kept*3)),
              indices=Array.from(I.subarray(0,lower*n*6)),crossings=new Map();
            if(flipped&&s.preserveWholeAnchor){
              // Shared cavity and installed neighboring body are the same
              // original surface. Reuse the canonical clipped triangulation,
              // reversing winding and normals, including new diagonal edges.
              const g=mainSkin(s,max,steps,false),index=g.index.array,normal=g.attributes.normal.array;
              for(let j=0;j<index.length;j+=3)[index[j+1],index[j+2]]=[index[j+2],index[j+1]];
              for(let j=kept*3;j<normal.length;j++)normal[j]=-normal[j];
              normal.set(N.subarray(0,kept*3));return g;
            }
            const plane=s.preserveWholeAnchor?Math.fround(max):max,
              level=id=>s.preserveWholeAnchor?P[3*id+2]:s.sliceProfile[Math.floor(id/n)].z;
            const intersection=(a,b)=>{
              const key=Math.min(a,b)+':'+Math.max(a,b);
              if(crossings.has(key))return crossings.get(key);
              const t=clamp((plane-level(a))/(level(b)-level(a))),j=pos.length/3;
              pos.push(P[3*a]+(P[3*b]-P[3*a])*t,P[3*a+1]+(P[3*b+1]-P[3*a+1])*t,plane);
              // The original vertex normal remains exact; only a newly
              // exposed vertex interpolates the two original edge normals.
              const v=new T.Vector3(N[3*a],N[3*a+1],N[3*a+2]).lerp(new T.Vector3(N[3*b],N[3*b+1],N[3*b+2]),t).normalize();
              norm.push(v.x,v.y,v.z);crossings.set(key,j);return j;
            };
            for(let i=lower*n*6;i<upper*n*6;i+=3){
              const tri=[I[i],I[i+1],I[i+2]],poly=[];
              let previous=tri[2],inside=level(previous)<plane;
              for(const current of tri){
                const next=level(current)<plane;
                if(inside!==next)poly.push(intersection(previous,current));
                if(next)poly.push(current);
                previous=current;inside=next;
              }
              for(let j=1;j+1<poly.length;j++)indices.push(poly[0],poly[j],poly[j+1]);
            }
            const g=keep(new T.BufferGeometry());
            g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
            g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
            g.setIndex(indices);return g;
          }
        }
      }
      const rings=[];
      if(s.sliceProfile){
        for(const band of s.sliceProfile){if(band.z>=max-1e-9)break;rings.push(...band.rim);}
        rings.push(...section(s,max));
      }else for(let j=0;j<=steps;j++)rings.push(...section(s,min+(max-min)*j/steps));
      const idx=[],n=s.outline.length,lastRing=rings.length/n-1;
      for(let j=0;j<lastRing;j++)for(let i=0;i<n;i++){
        const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;
        if(flipped)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);
      }
      return withData(rings,idx);
    }
    function planeCap(shape,inner,z,reverse=false){
      if(z<zMin(shape)-1e-8||z>zMax(shape)+1e-8)return null;
      const a=section(shape,z),n=a.length,idx=[];
      const cavity=inner&&z>zMin(inner)+1e-7&&z<zMax(inner)-1e-7;
      if(cavity){
        const b=section(inner,z);
        // A refined vacuole owns the same real contour as the cytoplasm's
        // cavity. Its board-facing cut may have more points than the cell's
        // outer rim. Triangulate that actual hole without reindexing either
        // rim; unchanged equal-density envelopes retain their old quads.
        if(b.length!==n){
          const planar=rim=>rim.map(([x,y])=>new T.Vector2(x,y));
          const faces=T.ShapeUtils.triangulateShape(planar(a),[planar(b)]),indices=faces.flat();
          if(reverse)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
          return withData(a.concat(b),indices);
        }
        for(let i=0;i<n;i++){
          const j=(i+1)%n;idx.push(i,j,i+n,j,j+n,i+n);
        }
        if(reverse)for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];
        return withData(a.concat(b),idx);
      }
      const center=[shape.x,shape.y,z];
      for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(n,reverse?j:i,reverse?i:j);}
      return withData(a.concat([center]),idx);
    }
    // A cut shows exactly one material at each point: nest the cutouts
    // at their immediate host, not at every containing surface. Only the
    // currently installed parts intersecting this plane contribute holes.
    function exposedCap(shape,inner,z,pockets) {
      const slices=pockets?.filter(s=>z>zMin(s)+1e-5&&z<zMax(s)-1e-6);
      if(!slices?.length)return planeCap(shape,inner,z);
      const outer=section(shape,z);
      const holes=slices.map(s=>section(s,z));
      if(inner&&z>zMin(inner)+1e-7&&z<zMax(inner)-1e-7)holes.unshift(section(inner,z));
      const planar=p=>p.map(([x,y])=>new T.Vector2(x,y));
      const faces=T.ShapeUtils.triangulateShape(planar(outer),holes.map(planar));
      return withData(outer.concat(...holes),faces.flat());
    }
    const stock=keep(new T.BufferGeometry());
    function geomObj(g,name,m,order){
      const o=at(g,new T.Mesh(stock,m));o.name=name;o.renderOrder=order;o.visible=false;return o;
    }
    function replace(obj,g){
      const a=obj.geometry;
      if(a!==stock&&a!==g){own.delete(a);a.dispose();}
      obj.geometry=g||stock;obj.visible=!!g;
    }
    function filmColor(col,opacity,side,extra={}){
      return mat(col,'#eef7ef',80,{transparent:true,depthWrite:false,opacity,side,
        envMap:studio,reflectivity:.09,combine:T.MixOperation,...extra});
    }
    const SECTION_LAYER=1,cutPaint=new Map(),mattePaint=new Map(),wholeOutlineMarks=[];
    // The animal cell has shallow indentations: some facing transitions
    // disappear behind nearer membrane. Its closed solid is star-shaped about
    // its centre, so every projected radial line has one outermost crossing.
    // Split only where projected mesh edges start/end/cross; every emitted
    // point stays on its own actual triangle edge, not a convex hull or HUD.
    function cheekBoundary(geo,surface,ids,centre){
      const p=surface.attributes.position,U=new T.Vector3(),V=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),Z=new T.Vector3(centre.x,centre.y,centre.z);
      let positions;
      const reserve=n=>{
        if(positions&&positions.count>=n)return;
        positions=new T.BufferAttribute(new Float32Array(3*Math.max(128,2**Math.ceil(Math.log2(n)))),3);
        positions.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',positions);
      };
      reserve(2);if(!surface.boundingSphere)surface.computeBoundingSphere();geo.boundingSphere=surface.boundingSphere.clone();
      return (view,used)=>{
        U.set(Math.abs(view.x)<.8?1:0,Math.abs(view.x)<.8?0:1,0).cross(view).normalize();V.crossVectors(view,U);
        const edges=[],turns=[-Math.PI,Math.PI];
        // Bucket the short, positive radial arc of each projected edge.
        // Bounds use the same t-tolerance as the exact ray test; neighbouring
        // buckets deliberately overlap, so they reject no boundary sample.
        const count=96,scale=count/(2*Math.PI),bins=Array.from({length:count},()=>[]);
        const add=(e,a,b)=>{
          if(Math.abs(b-a)>Math.PI){if(a<b)a+=2*Math.PI;else b+=2*Math.PI;}
          const lo=Math.floor((Math.min(a,b)+Math.PI)*scale)-1,hi=Math.floor((Math.max(a,b)+Math.PI)*scale)+1;
          if(hi-lo>=count-1){for(const bin of bins)bin.push(e);return;}
          for(let i=lo;i<=hi;i++)bins[(i%count+count)%count].push(e);
        };
        for(let j=0;j<used;j+=2){
          const ia=ids[j],ib=ids[j+1];A.fromBufferAttribute(p,ia).sub(Z);B.fromBufferAttribute(p,ib).sub(Z);
          const x=A.dot(U),y=A.dot(V),z=A.dot(view),bx=B.dot(U),by=B.dot(V),dx=bx-x,dy=by-y,
            c=x*dy-y*dx;
          if(Math.abs(c)<1e-12)continue; // This edge covers no turn about the interior point.
          const e={ia,ib,x,y,z,dx,dy,dz:B.dot(view)-z,c,minX:Math.min(x,bx),maxX:Math.max(x,bx),minY:Math.min(y,by),maxY:Math.max(y,by)};
          edges.push(e);
          // If the extended segment is nearly radial through the origin,
          // retain it for every bucket instead of assuming a short arc.
          const sx=x-dx*1e-9,sy=y-dy*1e-9,ex=bx+dx*1e-9,ey=by+dy*1e-9;
          const t=clamp(-(sx*dx+sy*dy)/(dx*dx+dy*dy),0,1+2e-9);
          if(Math.hypot(sx+t*dx,sy+t*dy)<1e-7){for(const bin of bins)bin.push(e);}
          else add(e,Math.atan2(sy,sx),Math.atan2(ey,ex));
          turns.push(Math.atan2(y,x),Math.atan2(by,bx));
        }
        for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
          const a=edges[i],b=edges[j];
          if(a.maxX+1e-9<b.minX||b.maxX+1e-9<a.minX||a.maxY+1e-9<b.minY||b.maxY+1e-9<a.minY)continue;
          const den=a.dx*b.dy-a.dy*b.dx;
          if(Math.abs(den)<1e-12)continue;
          const x=b.x-a.x,y=b.y-a.y,t=(x*b.dy-y*b.dx)/den,u=(x*a.dy-y*a.dx)/den;
          if(t>1e-9&&t<1-1e-9&&u>1e-9&&u<1-1e-9)turns.push(Math.atan2(a.y+t*a.dy,a.x+t*a.dx));
        }
        turns.sort((a,b)=>a-b);
        const runs=[];let prev=null;
        for(let i=1;i<turns.length;i++){
          const lo=turns[i-1],hi=turns[i];if(hi-lo<1e-10)continue;
          const mid=(lo+hi)/2,ux=Math.cos(mid),uy=Math.sin(mid);let best=null,far=0,front=-Infinity;
          for(const e of bins[clamp(Math.floor((mid+Math.PI)*scale),0,count-1)]){
            const den=ux*e.dy-uy*e.dx;if(Math.abs(den)<1e-12)continue;
            const t=(e.x*uy-e.y*ux)/den;if(t< -1e-9||t>1+1e-9)continue;
            const r=e.c/den,z=e.z+t*e.dz;
            if(r>far+1e-9||(r>0&&Math.abs(r-far)<=1e-9&&z>front)){
              best=e;far=r;front=z;
            }
          }
          if(!best){prev=null;continue;}
          if(prev&&prev.e===best)prev.hi=hi;else{prev={e:best,lo,hi};runs.push(prev);}
        }
        reserve(2*runs.length);
        let at=0;for(const {e,lo,hi} of runs)for(const angle of [lo,hi]){
          const ux=Math.cos(angle),uy=Math.sin(angle),t=clamp((e.x*uy-e.y*ux)/(ux*e.dy-uy*e.dx),0,1);
          A.fromBufferAttribute(p,e.ia).lerp(B.fromBufferAttribute(p,e.ib),t);positions.setXYZ(at++,A.x,A.y,A.z);
        }
        geo.setDrawRange(0,at);positions.needsUpdate=true;
      };
    }
    // Trace actual ring sides rather than the tiny cap of a rounded body.
    function organelleHorizon(surface,columns,mark,irregular=null){
      const p=surface.attributes.position,bands=p.count/columns-1,faces=bands*columns;
      const normals=new Float64Array((faces+2)*3),facing=new Uint8Array(faces+2);
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
      for(let j=0;j<bands;j++)for(let i=0;i<columns;i++){
        const u=j*columns+i,v=j*columns+(i+1)%columns;
        a.fromBufferAttribute(p,u);b.fromBufferAttribute(p,v);
        c.fromBufferAttribute(p,u+columns);d.fromBufferAttribute(p,v+columns);
        // The two triangles of each ring quad are coplanar by construction.
        d.sub(a).cross(c.sub(b)).normalize().toArray(normals,u*3);
      }
      normals[faces*3+2]=-1;normals[faces*3+5]=1;
      const g=keep(new T.BufferGeometry()),indices=new Uint16Array((2*bands+1)*columns*2);
      // Separate attribute ownership; the original vertex coordinates are immutable.
      const outer=irregular?cheekBoundary(g,surface,indices,irregular):null;
      const index=new T.BufferAttribute(indices,1);index.setUsage(T.DynamicDrawUsage);
      if(!outer){g.setAttribute('position',new T.BufferAttribute(p.array,3));g.setIndex(index);}g.setDrawRange(0,0);
      const view=new T.Vector3(),last=new T.Vector3(NaN,NaN,NaN),inv=new T.Matrix4();
      return {geometry:g,trace(camera){
        mark.updateWorldMatrix(true,false);
        view.setFromMatrixColumn(camera.matrixWorld,2);
        if(transformed)inv.multiplyMatrices(modelInverse,mark.matrixWorld);
        else inv.copy(mark.matrixWorld);
        view.transformDirection(inv.invert());
        if(view.distanceToSquared(last)<1e-20)return;
        last.copy(view);
        for(let i=0;i<facing.length;i++)
          facing[i]=normals[3*i]*view.x+normals[3*i+1]*view.y+normals[3*i+2]*view.z>1e-10?1:0;
        let used=0;
        for(let j=0;j<=bands;j++)for(let i=0;i<columns;i++){
          const u=j*columns+i,v=j*columns+(i+1)%columns;
          if(facing[j?u-columns:faces]!==facing[j<bands?u:faces+1]){
            indices[used++]=u;indices[used++]=v;
          }
          if(j<bands&&facing[u]!==facing[j*columns+(i+columns-1)%columns]){
            indices[used++]=u;indices[used++]=u+columns;
          }
        }
        if(outer)outer(view,used);else{g.setDrawRange(0,used);index.needsUpdate=true;}
      }};
    }
    function component(g,n,outer,inner,{color=colors[n],opacity=.32,sectionOpacity=.75,base=4,
      steps=14,innerSteps=steps,edge='#78997a',specular='#e1f1e2'}={}){
      const parent=group(g,n);
      const back=geomObj(parent,'rear-'+n,filmColor(color,opacity*.58,T.BackSide),base);
      const front=geomObj(parent,'front-'+n,filmColor(color,opacity,T.FrontSide),base+10);
      const cavity=inner?geomObj(parent,'inner-'+n,filmColor(color,opacity*.30,T.DoubleSide),base+7):null;
      // The flat ends of a plant envelope's inner contour have real area.
      // The cavity wall alone leaves those ends open after the next part is
      // taken out. Use its exact rims and let the same cavity own the films:
      // refitting the neighbouring part must not paint their interface twice.
      let cavityBack=null,cavityFront=null;
      if(cavity&&inner.mode==='softcell'){
        cavityBack=geomObj(cavity,'cavity-back-'+n,cavity.material,base+7);
        cavityFront=geomObj(cavity,'cavity-front-'+n,cavity.material,base+7);
        replace(cavityBack,planeCap(inner,null,zMin(inner)));
        replace(cavityFront,planeCap(inner,null,zMax(inner),true));
      }
      const foot=geomObj(parent,'base-film-'+n,filmColor(color,opacity*.50,T.DoubleSide),base+1);
      const lid=geomObj(parent,'face-film-'+n,filmColor(color,opacity*.71,T.DoubleSide),base+10.5);
      const cut=geomObj(parent,'section-'+n,filmColor(color,sectionOpacity,T.DoubleSide,{specular}),base+20);
      markSection(cut);cutPaint.set(cut,{film:cut.material,color});
      const lining=at(parent,new T.LineLoop(stock,keep(new T.LineBasicMaterial({color:edge,transparent:true,
        opacity:.9,depthWrite:false}))));lining.name='cut-rim-'+n;lining.renderOrder=base+25;lining.visible=false;
      // Selected cell envelopes are whole structures, not just their front
      // cap. Their slightly irregular contours use the actual projected mesh
      // boundary, as the established animal membrane already does.
      const cellEnvelope=['wall','membrane','cytoplasm'].includes(n),traceEnvelope=cellEnvelope||n==='vacuole'||n==='nucleus'||n.startsWith('plastid-');
      const MarkLine=traceEnvelope?T.LineSegments:T.LineLoop;
      const highlight=at(parent,new MarkLine(stock,keep(new T.LineBasicMaterial({color:'#b87842',
        transparent:true,opacity:.85,depthWrite:false}))));highlight.name='selected-outline-'+n;highlight.renderOrder=base+26;highlight.visible=false;
      let last,lastPockets=null,wholeMark=null,lastOuterDetail,lastInnerDetail;
      function retune(plane,enabled,selected,pockets=null){
        const zz=Math.min(finite(plane,zMax(outer)),zMax(outer));
        const viable=enabled&&zz>zMin(outer)+.00001;
        parent.visible=viable;parent.userData={part:n,extent:[zMin(outer),zMax(outer)],sectionZ:zz,
          measuredOutline:outer.outline.length,hollow:!!inner};
        if(!viable)return;
        const depthChanged=zz!==last||outer.detailVersion!==lastOuterDetail||
          inner?.detailVersion!==lastInnerDetail,isCut=zz<zMax(outer)-1e-6;
        if(depthChanged){
          // Both facings refer to actual rebuilt vertices, never two screen
          // masks or rotations of the whole model pretending to be section.
          const surface=mainSkin(outer,zz,steps);
          const old=back.geometry;
          if(old!==stock){own.delete(old);old.dispose();}
          back.geometry=front.geometry=surface||stock;back.visible=front.visible=!!surface;
          if(cavity)replace(cavity,mainSkin(inner,zz,innerSteps,true));
          if(cavityBack){
            cavityBack.visible=zz>zMin(inner)+1e-6;
            cavityFront.visible=zz>zMax(inner)+1e-6;
          }
          replace(foot,planeCap(outer,null,zMin(outer),true));
          replace(lid,isCut?null:planeCap(outer,null,zz));
          replace(lining,isCut?withData(section(outer,zz)):null);
          wholeMark=null;
          const rim=section(outer,zz),line=withData(rim);
          if(traceEnvelope)line.setIndex(rim.flatMap((_,i)=>[i,(i+1)%rim.length]));
          replace(highlight,line);
          // A pointed nucleus uses its existing physical contour in the
          // exact cut too. A retained, uncut outline is not on that plane.
          if(n==='nucleus'){
            if(isCut)markSection(highlight);
            else unmarkSection(highlight);
          }
        }
        if(depthChanged||pockets!==lastPockets){
          last=zz;lastPockets=pockets;lastOuterDetail=outer.detailVersion;lastInnerDetail=inner?.detailVersion;
          replace(cut,isCut?exposedCap(outer,inner,zz,pockets):null);
        }
        if(traceEnvelope&&selected&&!isCut){
          if(!wholeMark){wholeMark=organelleHorizon(front.geometry,outer.outline.length,highlight,cellEnvelope?outer:null);replace(highlight,wholeMark.geometry);}
          wholeOutlineMarks.push(wholeMark);
        }
        highlight.visible=!!selected;
      }
      return {parent,tune:retune,shape:outer,cavity,rim:lining,cap:cut};
    }
    function anchorSurface(points,x,y,z,sx,sy){
      return points.map(([px,py])=>[x+px*sx,y+py*sy,z]);
    }
    function cradleContact(wall,mid){
      // At Z=0 the outer wall has its largest contour; section peeling
      // retains virtually the same contour just behind Z=0. Find its lowest
      // point over the flat part of this pad, not a nominal cell-wide height.
      const rim=section(wall,0,true),left=mid-1.84,right=mid+1.84;
      let floor=Infinity;
      for(let i=0;i<rim.length;i++){
        const [x,y]=rim[i],[xx,yy]=rim[(i+1)%rim.length];
        const lo=Math.max(left,Math.min(x,xx)),hi=Math.min(right,Math.max(x,xx));
        if(hi<lo)continue;
        if(Math.abs(xx-x)<1e-9){floor=Math.min(floor,y,yy);continue;}
        floor=Math.min(floor,y+(yy-y)*(lo-x)/(xx-x),y+(yy-y)*(hi-x)/(xx-x));
      }
      // A small contact fit belongs within the wall only, well outside the
      // membrane. Retain an inset from the pad's rounded, non-flat shoulder.
      return floor+.022;
    }
    // The thin cheek specimen can lose its Z=0 contour in a deep cut.
    // Seat its independent teaching cradle on the retained, drawn outer
    // membrane, not on a removed slice of the original whole cell.
    function retainedCradleContact(geometry,mid){
      const pos=geometry.attributes.position,index=geometry.index;
      const left=mid-1.84,right=mid+1.84;
      let floor=Infinity;
      for(let i=0;i<(index?.count??pos.count);i+=3){
        for(let k=0;k<3;k++){
          const a=index?index.getX(i+k):i+k,b=index?index.getX(i+(k+1)%3):i+(k+1)%3,
            x=pos.getX(a),y=pos.getY(a),xx=pos.getX(b),yy=pos.getY(b);
          if(x>=left&&x<=right)floor=Math.min(floor,y);
          if(Math.abs(xx-x)<1e-12)continue;
          for(const edge of [left,right])if(edge>Math.min(x,xx)&&edge<Math.max(x,xx))
            floor=Math.min(floor,y+(yy-y)*(edge-x)/(xx-x));
        }
      }
      return floor+.022;
    }
    function followCheekCradle(sample,actual){
      const membrane=sample.parts.membrane.parent,skin=membrane.getObjectByName('front-membrane').geometry;
      const drawn=actual>0&&membrane.visible&&skin!==stock?skin:null;
      if(sample.cradleSkin===drawn)return;
      sample.cradleSkin=drawn;
      for(const support of sample.cradles){
        const kept=drawn?retainedCradleContact(drawn,support.x):support.original,
          y=Number.isFinite(kept)&&kept>support.original+1e-6?kept:support.original,delta=y-support.original;
        if(delta===support.delta)continue;
        support.delta=delta;
        // Extend the old plinth while keeping its lower face fixed. The
        // seat and its existing fastening screws move as a single part.
        support.baseMesh.scale.y=(support.baseHeight+delta)/support.baseHeight;
        support.baseMesh.position.y=support.baseCentre+delta*.5;
        support.seatMesh.position.y=support.original-.06+delta;
        for(const {node,y:baseY} of support.fasteners)node.position.y=baseY+delta;
      }
    }
    // The independent plant can keep the original wide cradle and seat a
    // small clear shim beneath its retained membrane after the wall is out.
    // Locate the bottom of the actual triangle surface within the flat pad;
    // do not lift the entire broad support into a learner's line of sight.
    function plantMembraneContact(geometry,mid){
      const pos=geometry.attributes.position,index=geometry.index,p=new T.Vector3(),
        left=mid-1.84,right=mid+1.84;
      let floor=Infinity;
      const take=(x,y,z)=>{if(y<floor){floor=y;p.set(x,y,z);}};
      for(let i=0;i<(index?.count??pos.count);i+=3){
        for(let k=0;k<3;k++){
          const a=index?index.getX(i+k):i+k,b=index?index.getX(i+(k+1)%3):i+(k+1)%3,
            x=pos.getX(a),y=pos.getY(a),z=pos.getZ(a),xx=pos.getX(b),yy=pos.getY(b),zz=pos.getZ(b);
          if(x>=left&&x<=right)take(x,y,z);
          if(Math.abs(xx-x)<1e-12)continue;
          for(const edge of [left,right])if(edge>Math.min(x,xx)&&edge<Math.max(x,xx)){
            const t=(edge-x)/(xx-x);take(edge,y+(yy-y)*t,z+(zz-z)*t);
          }
        }
      }
      return Number.isFinite(floor)?p:null;
    }
    function followPlantShims(sample){
      const membrane=sample.parts.membrane.parent,skin=membrane.getObjectByName('front-membrane').geometry,
        drawn=!sample.parts.wall.parent.visible&&membrane.visible&&skin!==stock?skin:null;
      if(sample.shimSkin===drawn)return;
      sample.shimSkin=drawn;
      for(const {shim,x,seat} of sample.plantShims){
        shim.visible=false;
        if(!drawn)continue;
        const contact=plantMembraneContact(drawn,x);
        if(!contact||Math.abs(contact.z)>2.70||!(contact.y>seat))continue;
        // Keep the entire .34-wide shim on the seat, including the sample
        // whose true low point lies very near its inner edge. The existing
        // knife travel fits the same short front/back pad interval.
        const xx=clamp(contact.x,x-1.695,x+1.695),zz=clamp(-.23,contact.z-.335,contact.z+.335),
          low=seat-.018,high=contact.y+.022;
        shim.position.set(xx,(low+high)*.5,zz);shim.scale.y=high-low;
        shim.visible=true;
      }
    }
    const ledge=mat('#d8e4cf','#eff8e0',73,{transparent:true,opacity:.37,depthWrite:false});
    // Fixed semantic order in the view plane, not fixed in the world XY
    // plane, so labels stay separable when world Y becomes camera depth.
    const viewRows={wall:.62,vacuole:.23,cytoplasm:-.17,membrane:.56,chloroplast:.17,nucleus:-.23};
    const levelsBySide={wall:-1,membrane:1,cytoplasm:-1,nucleus:1,vacuole:-1,chloroplast:1};
    function tag(g,id,hypothesis=false,swatch=colors[id]){
      const isHyp=hypothesis&&id==='chloroplast',glyph=paint(isHyp?650:450,137,(c,w,h)=>{
        c.fillStyle=isHyp?'#f8ead1':'#fcfaf1';c.fillRect(0,0,w,h);
        c.strokeStyle=isHyp?'#9f6944':'#8ba18c';c.lineWidth=5;c.strokeRect(7,7,w-14,h-14);
        c.fillStyle=swatch;c.fillRect(23,18,17,h-36);
        text(c,isHyp?'叶绿体 · 建模件':names[id],w*.55,h*.53,isHyp?80:89,'#304b3e',w*.78,'700','"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif');
      });
      const image=at(g,new T.Sprite(keep(new T.SpriteMaterial({map:glyph,depthTest:false,depthWrite:false,transparent:true}))));
      image.scale.set(isHyp?5.02:3.63,1.06,1);image.renderOrder=130;
      const wire=at(g,new T.Line(withData([[0,0,0],[0,0,0]]),keep(new T.LineBasicMaterial({color:'#507d69',transparent:true,opacity:.72,
        depthWrite:false,depthTest:false}))));wire.renderOrder=129;wire.frustumCulled=false;
      markSection(image);markSection(wire);
      return {g,image,wire,id,labelWidth:isHyp?5.02:3.63,anchor:new T.Vector3()};
    }
    const backs=new Map(),plastidByGroup=new WeakMap();
    function chloroplasts(g,key,def,points){
      const host=group(g,'chloroplast'),n=key==='leaf'?14:7,children=[];
      // At the periphery, each elongated chloroplast follows the local
      // direction of the tissue contour. There is no free sphere pile.
      for(let i=0;i<n;i++){
        // Spaced over the actual contour, not a regular ellipse. Tangent to
        // neighbouring vertices, inset from the cytoplasm boundary, and
        // behind the nucleus in its quadrant. Depth is model space, so
        // rotation and sectioning do not pull a plastid into another organelle.
        const j=(Math.round(i*N/n)+(key==='leaf'?3:6))%N,point=points[j];
        const left=points[(j+N-1)%N],right=points[(j+1)%N];
        const a=Math.atan2((right[1]-left[1])*def.ry,(right[0]-left[0])*def.rx)-HALF;
        const x=point[0]*def.rx*.819,y=def.cy+point[1]*def.ry*.804,r=.52+.072*(i%4);
        const z=(x>3&&y<1?-1:i%2?1:-1)*(1.24+(i%3)*.19);
        const form=origin({x,y,z,rx:r,ry:.326+.045*(i%3),rz:.29+.03*(i%3),angle:a+HALF});
        fixedSectionSkin(form,9,true);
        const envelope=component(host,'plastid-'+i,form,null,
          {color:i%3?'#58955b':'#6c9e55',opacity:.80,sectionOpacity:.89,base:5,steps:9,edge:'#375f3a'});
        envelope.parent.userData.peripheral=true;
        plastidByGroup.set(envelope.parent,envelope.parent);
        children.push({envelope,loops:[]});
        for(let k=-1;k<=1;k++){
          const lamella=origin({x:x+Math.cos(a+HALF)*k*.102,y:y+Math.sin(a+HALF)*k*.102,z:z+k*.092,
            rx:r*.66,ry:form.ry*.61,rz:.036,angle:a+HALF});
          fixedSectionSkin(lamella,3,true);
          const layer=component(host,'lamella-'+i+'-'+k,lamella,null,
            {color:'#426c47',opacity:.65,sectionOpacity:.80,base:7,steps:3,edge:'#5c7b4e'});
          plastidByGroup.set(layer.parent,envelope.parent);children[i].loops.push(layer);
        }
        children[i].cuts=children[i].loops.map(l=>l.shape);
      }
      return {parent:host,children,shape:children[1].envelope.shape,
        tune(z,shown,selected){
          host.visible=shown;
          if(!shown)return;
          for(const c of children){
            c.envelope.tune(z,true,selected,c.cuts);for(const l of c.loops)l.tune(z,true,false);
          }
          host.userData={part:'chloroplast',hypothesis:key==='onion',plural:n};
        }};
    }
    function fixedSectionSkin(shape,steps,preserveWholeAnchor=false){
      // Keep the original complete shape and its original ring spacing.
      // Its cut rim is the intersection of that very same faceted solid.
      const lo=zMin(shape),hi=zMax(shape);
      shape.sliceProfile=Array.from({length:steps+1},(_,j)=>{
        const z=lo+(hi-lo)*j/steps,rim=section(shape,z);
        return {z,rim:preserveWholeAnchor?rim.map(v=>v.map(Math.fround)):rim};
      });
      shape.fixedSectionCut=true;
      shape.preserveWholeAnchor=preserveWholeAnchor;
    }
    // The plant's Z cut is the far face when looking through the base.
    // Keep each transparent skin around its contents, including when a
    // neighbouring layer is out. The isolated flat cut retains its own pass.
    function plantFilms(parts,nucleolus){
      function skin(p){
        const node=k=>p.parent.getObjectByName(k+'-'+p.parent.name),
          rear=node('rear'),front=node('front'),base=node('base-film'),lid=node('face-film'),
          cutOrder=p.cap.renderOrder;
        return (positive,section,far,near)=>{
          rear.renderOrder=far;front.renderOrder=near;
          base.renderOrder=positive?far:near;lid.renderOrder=positive?near:far;
          p.cap.renderOrder=section?cutOrder:lid.renderOrder;
          p.rim.renderOrder=lid.renderOrder+.01;
        };
      }
      function socket(p){
        // The socket normals point inwards. Split the original two-sided
        // draw without duplicating the surface or changing its two end caps.
        const q=p.cavity,near=at(q,new T.Mesh(stock,keep(q.material.clone()))),
          base=q.getObjectByName('cavity-back-'+p.parent.name),lid=q.getObjectByName('cavity-front-'+p.parent.name);
        q.material=keep(q.material.clone());q.material.side=T.FrontSide;
        near.material.side=T.BackSide;near.name='near-'+q.name;
        return (positive,section,a,b)=>{
          near.geometry=q.geometry;q.renderOrder=a;near.renderOrder=b;
          if(base){base.renderOrder=positive?a:b;lid.renderOrder=positive?b:a;}
        };
      }
      const shell=[skin(parts.wall),socket(parts.wall),skin(parts.membrane),socket(parts.membrane),skin(parts.cytoplasm)];
      const v=parts.vacuole.shape,body=(p,inside)=>({s:p.shape,outer:skin(p),inside,depth:0});
      const bodies=[body(parts.vacuole,[socket(parts.cytoplasm)]),body(parts.nucleus,[skin(nucleolus)]),
        ...parts.chloroplast.children.map(p=>body(p.envelope,p.loops.map(skin)))];
      return (positive,eye,section)=>{
        shell.forEach((draw,i)=>draw(positive,section,i,24-i));
        // In unit-vacuole coordinates each pair of these authored solids
        // separates along its centre difference. Transform the view vector
        // too, so that overlapping projections follow that same separating
        // plane on a full orbit. A cut only removes material.
        const x=eye[8]/(v.rx*v.rx),y=eye[9]/(v.ry*v.ry),z=eye[10]/(v.rz*v.rz);
        for(const p of bodies)p.depth=p.s.x*x+p.s.y*y+p.s.z*z;
        bodies.sort((a,b)=>a.depth-b.depth);
        bodies.forEach(({outer,inside},i)=>{
          const a=5+i*15/bodies.length;
          outer(positive,section,a,a+.8);
          // Lamellae occupy disjoint Z intervals in each plastid.
          inside.forEach((draw,j)=>{
            const b=a+.1+.2*(positive?j:inside.length-1-j);
            draw(positive,section,b,b+.1);
          });
        });
      };
    }
    function buildSample(key){
      const d=modelDef[key],g=group(scene,'sample-'+key),points=contour(d),
        rim=!d.animal?refinedPlantContour(d,points):points;
      const wall=shellOutline(d,rim,1,1);
      const membrane=d.animal?wall:shellOutline(d,rim,.953,.924),innerMem=d.animal?shellOutline(d,rim,.982,.956):shellOutline(d,rim,.944,.910);
      // The cytoplasm fills the membrane up to its inner surface. Otherwise
      // the first peel through the membrane exposes an empty disc.
      // The independent specimen retains its original fine circle. The
      // shared teaching specimen starts with the original lower density.
      const vacOutline=standalone?Array.from({length:N*2},(_,i)=>[Math.cos(TAU*i/(N*2)),Math.sin(TAU*i/(N*2))]):circle;
      const cyto=innerMem,vac=d.animal?null:origin({...d.vac,outline:vacOutline}),nuc=origin(d.nuc);
      fixedSectionSkin(wall,d.animal?14:13,true);
      if(membrane!==wall)fixedSectionSkin(membrane,14,true);
      fixedSectionSkin(cyto,14,true);
      fixedSectionSkin(nuc,14);
      if(standalone){
        // Preserve the original 15 axial stations and 36 angular stations.
        // The two end bands have the largest silhouette chord at a real
        // close view. Bisect only their ellipsoid angles. Both the retained
        // nucleus skin and its existing cytoplasm hole use this one profile.
        const rings=nuc.sliceProfile,angle=z=>Math.asin(clamp((z-nuc.z)/nuc.rz,-1,1));
        const middle=(a,b)=>{
          const z=nuc.z+nuc.rz*Math.sin((angle(a.z)+angle(b.z))*.5);
          return {z,rim:section(nuc,z,true)};
        };
        nuc.sliceProfile=[rings[0],middle(rings[0],rings[1]),...rings.slice(1,-1),
          middle(rings.at(-2),rings.at(-1)),rings.at(-1)];
      }
      let tuneVacResolution=null;
      if(vac){
        // One exact solid at either density: retain the same axial stations
        // and all knife detents. The cytoplasm cavity uses this very shape.
        const lo=zMin(vac),hi=zMax(vac),front=zMax(wall);
        const levels=Array.from({length:15},(_,j)=>lo+(hi-lo)*j/14);
        for(let pct=0;pct<=100;pct++){
          const z=cutPlane(front,pct);if(z>lo+1e-9&&z<hi-1e-9)levels.push(z);
        }
        levels.sort((a,b)=>a-b);
        const stations=levels.filter((z,i)=>i===0||z-levels[i-1]>1e-9),profiles=new Map();
        tuneVacResolution=detail=>{
          const version=standalone||detail?N*2:N;
          if(vac.detailVersion===version)return;
          let p=profiles.get(version);
          if(!p){
            const outline=version===N?circle:standalone?vacOutline:
              Array.from({length:N*2},(_,i)=>[Math.cos(TAU*i/(N*2)),Math.sin(TAU*i/(N*2))]);
            const shape={...vac,outline};
            p={outline,profile:stations.map(z=>({z,rim:section(shape,z,true)})),skins:[]};
            profiles.set(version,p);
          }
          // Atomically change one shape, not two independently drawn rims.
          // The next synchronous component retune invalidates both the
          // installed body and host cavity before a new frame is prepared.
          vac.outline=p.outline;vac.sliceProfile=p.profile;vac.profileSkins=p.skins;vac.detailVersion=version;
        };
        tuneVacResolution(standalone);
      }
      const parts=d.animal?{
        membrane:component(g,'membrane',membrane,innerMem,{color:'#ba87a8',opacity:.25,sectionOpacity:.96,base:2,edge:'#79536c'}),
        cytoplasm:component(g,'cytoplasm',cyto,null,{color:'#edd0d4',opacity:.24,sectionOpacity:.82,base:4,edge:'#b88a99'}),
        nucleus:component(g,'nucleus',nuc,null,{color:'#90658f',opacity:.84,sectionOpacity:.92,base:6,edge:'#694766'})
      }:{
        // The intact teaching specimen has no air band between the wall
        // and the membrane. Use the same rim and side tessellation.
        wall:component(g,'wall',wall,membrane,{color:key==='onion'?'#c9aa7f':'#a0a880',
          opacity:.22,sectionOpacity:.91,base:0,steps:13,innerSteps:14,edge:key==='onion'?'#ad885f':'#708856'}),
        membrane:component(g,'membrane',membrane,innerMem,{opacity:.23,sectionOpacity:.95,base:2,edge:'#36836e'}),
        cytoplasm:component(g,'cytoplasm',cyto,vac,{color:key==='onion'?'#bfc997':'#b3cf96',
          opacity:.20,sectionOpacity:.77,base:4,edge:'#779861'}),
        nucleus:component(g,'nucleus',nuc,null,{opacity:.82,sectionOpacity:.88,base:6,edge:'#875a84'}),
        vacuole:component(g,'vacuole',vac,null,{opacity:.23,sectionOpacity:.56,base:3,edge:'#6ab1bd'}),
        chloroplast:chloroplasts(g,key,d,points)
      };
      const nucleolus=origin({x:nuc.x+.28,y:nuc.y+.20,z:nuc.z+.11,rx:.42,ry:.36,rz:.31});
      fixedSectionSkin(nucleolus,9);
      const innerNuc=component(g,'nucleolus',nucleolus,null,{color:standalone?'#714d76':'#956b9b',opacity:.87,sectionOpacity:.96,steps:9,edge:'#79507d',base:6.6});
      // The cheek specimen is a nesting of translucent convex volumes. Draw
      // their far walls outside-in, then their near walls inside-out. With no
      // depth writes the outer membrane otherwise paints *behind* the nucleus.
      let orderFaces=null;
      if(d.animal){
        const rows=[parts.membrane,parts.cytoplasm,parts.nucleus,innerNuc].map((p,i)=>{
          const node=stem=>p.parent.getObjectByName(stem+'-'+p.parent.name),far=2+i*2,near=18-i*2;
          node('rear').renderOrder=far;node('front').renderOrder=near;
          return {far,near,base:node('base-film'),lid:node('face-film'),cut:p.cap};
        });
        // When the cytoplasm is out, its socket has two inward-wound faces.
        // Split the original double-sided draw, sharing its one actual skin.
        const pocket=parts.membrane.cavity,nearPocket=at(pocket,new T.Mesh(stock,keep(pocket.material.clone())));
        nearPocket.name='near-inner-membrane';pocket.material.side=T.FrontSide;nearPocket.material.side=T.BackSide;
        pocket.renderOrder=3;nearPocket.renderOrder=17;
        orderFaces=fromFront=>{
          nearPocket.geometry=pocket.geometry;
          for(const r of rows){
            r.base.renderOrder=fromFront?r.far:r.near;
            r.lid.renderOrder=r.cut.renderOrder=fromFront?r.near:r.far;
          }
        };
      }else if(standalone)orderFaces=plantFilms(parts,innerNuc);
      const stageGrip=group(guide,'guide-'+key);
      // A neutral platform and thin working alignment paths are clearly not
      // a biological wall. The cradles are manufactured physical supports.
      const pedSpan=key==='onion'?4.2:3.6,cradles=[],plantShims=[];
      for(const s of [-1,1]){
        const x=s*pedSpan,seat=cradleContact(wall,x),base=-5.47,footTop=seat-.092;
        const baseMesh=box(stageGrip,3.9,footTop-base,6.2,ledge,x,(base+footTop)*.5,0,.17);
        baseMesh.name='specimen-cradle-base';
        const seatMesh=box(stageGrip,3.83,.12,6.15,ledge,x,seat-.06,0,.038);
        seatMesh.name='specimen-cradle-seat';
        const first=stageGrip.children.length;
        for(const z of [-2.9,2.9])fastener(stageGrip,s*(pedSpan+.84),seat+.004,z,.079);
        if(d.animal)cradles.push({x,original:seat,baseMesh,seatMesh,baseHeight:footTop-base,
          baseCentre:baseMesh.position.y,fasteners:stageGrip.children.slice(first).map(node=>({node,y:node.position.y})),delta:0});
        if(standalone&&!d.animal){
          const shim=box(stageGrip,.34,1,.72,ledge,x,seat,-.23);
          shim.name='specimen-membrane-support-shim';shim.visible=false;
          plantShims.push({shim,x,seat});
        }
      }
      const scaffold=at(stageGrip,new T.LineLoop(withData(anchorSurface(points,0,ground,0,d.rx*1.023,d.rz*1.30).map(([x,y,z])=>[x,ground+.032,y-ground])),
        keep(new T.LineBasicMaterial({color:'#91a28b',transparent:true,opacity:.48,depthWrite:false}))));scaffold.name='neutral-placement-outline';
      const tags={};
      const ids=Object.keys(parts);
      for(const id of ids){
        // A homogeneous component's key follows its own authored section
        // material. Plastids have several greens: keep the category key.
        const swatch=cutPaint.get(parts[id].cap)?.color??colors[id];
        tags[id]=tag(group(scene,'label-'+key+'-'+id),id,key==='onion',swatch);
      }
      const labelAlt=!d.animal&&tag(group(scene,key==='onion'?'hypothesis-placard':'hypothesis-placard-leaf'),'chloroplast',true);
      if(labelAlt)labelAlt.g.visible=false;
      const chloroplastCuts=parts.chloroplast?.children.map(c=>c.envelope.shape)||[];
      // Cache the four assembly choices so changing selection/labels never
      // replaces a cut that has not moved.
      const cutouts={nucleolus:[nucleolus],both:[nuc,...chloroplastCuts],plastids:chloroplastCuts,nucleus:[nuc]};
      backs.set(key,{g,d,wall,parts,ids,innerNuc,stageGrip,tags,labelAlt,cutouts,orderFaces,cradles,cradleSkin:null,plantShims,shimSkin:null,tuneVacResolution});
    }
    buildSample('onion');buildSample('leaf');
    const cutDirection=group(scene,'slice-ruler');
    const guideMat=keep(new T.LineBasicMaterial({color:'#879e8c',transparent:true,opacity:.72,depthWrite:false}));
    const cutPositionMarker=at(cutDirection,new T.LineLoop(stock,guideMat));
    cutPositionMarker.name='slice-contact-outline';cutPositionMarker.renderOrder=54;
    let signature='',descriptor=null,visibleTags=[],sectionHidden=[],sectionMissed=[],sectionPaint=[];
    const hasCap=p=>p?.parent.visible&&p.cap.visible&&p.cap.geometry.index?.count>=3;
    function anchorOnCap(mesh,side,out){
      const {attributes:{position:a},index}=mesh.geometry;
      let best=-Infinity,at=-1;
      for(let i=0;i<index.count;i+=3){
        const j=index.getX(i),k=index.getX(i+1),l=index.getX(i+2);
        const x=a.getX(j),y=a.getY(j),u=a.getX(k)-x,v=a.getY(k)-y,r=a.getX(l)-x,s=a.getY(l)-y;
        if(Math.abs(u*s-v*r)<1e-10)continue;
        const px=x+(u+r)/3,py=y+(v+s)/3,score=side*px+.12*py;
        if(score>best){best=score;at=i;out.set(px,py,a.getZ(j));}
      }
      if(at<0)return false;
      toModel(mesh.localToWorld(out));return true;
    }
    function tune(state,marked,sectionView,pointPart,detailVac){
      if(state.sample==='cheek'&&!backs.has('cheek'))buildSample('cheek');
      const key=backs.has(state.sample)?state.sample:'onion', active=backs.get(key);
      active.tuneVacResolution?.(detailVac);
      const placed=new Set(Array.isArray(state.placed)?state.placed:state.placed instanceof Set?state.placed:[]),
        actual=clamp(finite(state.slice),0,100);
      const front=zMax(active.wall), back=zMin(active.wall);
      const cut=cutPlane(front,actual);
      // Report the actual axial cut across the reference wall, not the
      // travel fraction of a control which intentionally retains material.
      const referenceCutDepth=(front-cut)/(front-back);
      visibleTags=[];sectionPaint=[];wholeOutlineMarks.length=0;
      for(const [k,s] of backs){
        s.g.visible=s.stageGrip.visible=k===key;
        for(const id of s.ids)s.tags[id].g.visible=false;
        if(s.labelAlt)s.labelAlt.g.visible=false;
        if(k!==key)continue;
        const holes=s.cutouts,withPlastids=placed.has('chloroplast');
        const cytosol=placed.has('nucleus')?(withPlastids?holes.both:holes.nucleus):(withPlastids?holes.plastids:null);
        for(const id of s.ids)s.parts[id].tune(cut,placed.has(id),marked===id,
          id==='cytoplasm'?cytosol:id==='nucleus'?holes.nucleolus:null);
        if(s.d.animal)followCheekCradle(s,actual);
        else if(standalone)followPlantShims(s);
        // Only the independent direct point can expose the existing
        // vacuole/plastid contours on the isolated planar section pass.
        // Ordinary assembly and both shared room section consumers retain
        // their earlier layer membership, including the original nucleus.
        if(standalone){
          const mark=(part,id)=>{
            const line=part?.parent.getObjectByName('selected-outline-'+part.parent.name);
            if(!line)return;
            if(pointPart===id&&sectionView&&hasCap(part)&&part.parent.visible)markSection(line);
            else unmarkSection(line);
          };
          mark(s.parts.vacuole,'vacuole');
          mark(s.parts.cytoplasm,'cytoplasm');
          for(const p of s.parts.chloroplast?.children??[])mark(p.envelope,'chloroplast');
        }
        // Model cavities remain available with the next part removed.
        // When both are present, only the inner part paints the shared side
        // surface instead of blending two coincident translucent films.
        const {wall,membrane,cytoplasm,vacuole}=s.parts;
        if(wall)wall.cavity.visible=wall.parent.visible&&wall.cavity.geometry!==stock&&!membrane.parent.visible;
        membrane.cavity.visible=membrane.parent.visible&&membrane.cavity.geometry!==stock&&!cytoplasm.parent.visible;
        if(cytoplasm.cavity)cytoplasm.cavity.visible=cytoplasm.parent.visible&&cytoplasm.cavity.geometry!==stock&&!vacuole.parent.visible;
        s.innerNuc.tune(cut,placed.has('nucleus'),false);
        // A retained object behind the cut is not an intersection. A mounted
        // plastid label must point to one cut plastid, not a retained whole one.
        const exposed=new Map();
        if(sectionView)for(const id of s.ids)if(placed.has(id)){
          const p=s.parts[id],body=id==='chloroplast'?p.children.find(p=>hasCap(p.envelope))?.envelope:p;
          if(hasCap(body))exposed.set(id,body.cap);
        }
        if(sectionView)s.g.traverseVisible(mesh=>{
          // Only original, current cut triangles in the exact-section pass.
          // Retained bodies behind this plane cannot nominate a caption move.
          if(cutPaint.has(mesh)&&mesh.geometry.index?.count)sectionPaint.push(mesh);
        });
        const reporting=s.ids.filter(id=>placed.has(id)&&(sectionView?exposed.has(id):s.parts[id].parent.visible));
        sectionHidden=Object.freeze(s.ids.filter(id=>placed.has(id)&&!s.parts[id].parent.visible));
        sectionMissed=Object.freeze(sectionView?s.ids.filter(id=>placed.has(id)&&!exposed.has(id)):[]);
        for(const id of reporting){
          const isHyp=k==='onion'&&id==='chloroplast';
          const node=isHyp&&!state.labels?s.labelAlt:s.tags[id];
          node.g.visible=!!state.labels||isHyp;
          if(!node.g.visible)continue;
          if(sectionView){
            if(!anchorOnCap(exposed.get(id),levelsBySide[id],node.anchor)){node.g.visible=false;continue;}
            node.selectedBody=null;node.referent=null;node.visibilityBody=null;
          }else{
            const visiblePlastid=id==='chloroplast'?s.parts[id].children.find(p=>p.envelope.parent.visible):null;
            node.referent=visiblePlastid?.envelope.parent??null;
            const side=levelsBySide[id],shape=visiblePlastid?.envelope.shape||s.parts[id].shape;
            const lower=zMin(shape),upper=Math.min(zMax(shape),cut),atZ=lower+(upper-lower)*.62;
            const rim=section(shape,atZ,shape.preserveWholeAnchor&&upper>=zMax(shape)-1e-9);
            const tip=rim.reduce((best,p)=>(side*(p[0]-best[0])+.12*(p[1]-best[1]))>0?p:best);
            node.anchor.set(...tip);
            node.selectedBody=marked===id?s.parts[id].parent:null;
            node.visibilityBody=s.parts[id].parent;
          }
          visibleTags.push(node);
        }
        // The guide is contact with a real outer cut, never the outline of
        // a removed wall or an imaginary cut ahead of the first installed layer.
        const contact=[wall,membrane,cytoplasm].find(layer=>
          layer?.parent.visible&&layer.rim.visible&&layer.rim.geometry!==stock);
        cutDirection.visible=actual>0&&!!contact;
        // Share the current contour; only the component owns/disposes it.
        cutPositionMarker.geometry=cutDirection.visible?contact.rim.geometry:stock;
        const label=s.d.name,logo=typeMap.image.getContext('2d');
        if(label!==descriptor){
          descriptor=label;logo.fillStyle='#e9f0e3';logo.fillRect(0,0,typeMap.image.width,typeMap.image.height);
          text(logo,label,typeMap.image.width*.5,typeMap.image.height*.53,72,'#315944',typeMap.image.width*.9,'700','"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif');typeMap.needsUpdate=true;
        }
        scene.userData={sample:key,placed:[...placed],slice:actual,sliceZ:cut,referenceCutDepth,sectionDirection:'positive-z',
          label:!!state.labels,illustrative:true};
      }
    }
    let width=1,height=1,dead=false,prepared=null,sharedSectionDrawing=false,detailVac=false;
    const anchorClip=new T.Vector3(), surfacePoint=new T.Vector3(), surfaceClip=new T.Vector3(), eyeClip=new T.Matrix4();
    function visibleSelectionAnchor(tag){
      tag.pointedBody=tag.referent;
      const body=tag.selectedBody||tag.visibilityBody;
      if(!body)return tag.anchor;
      anchorClip.copy(tag.anchor).project(camera);
      let offX=Math.abs(anchorClip.x)>1,offY=Math.abs(anchorClip.y)>1;
      if(!offX&&!offY)return tag.anchor;
      const signX=Math.sign(anchorClip.x),signY=Math.sign(anchorClip.y);
      let sawSurface=false,nearest=null,best=Infinity;
      eyeClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      body.updateWorldMatrix(true,true);
      body.traverseVisible(o=>{
        const p=o.isMesh&&o.geometry.attributes.position;
        if(!p?.count)return;
        for(let i=0;i<p.count;i++){
          sawSurface=true;
          toModel(surfacePoint.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld));
          surfaceClip.copy(surfacePoint).applyMatrix4(eyeClip);
          if(offX&&surfaceClip.x*signX<=1)offX=false;
          if(offY&&surfaceClip.y*signY<=1)offY=false;
          if(Math.max(Math.abs(surfaceClip.x),Math.abs(surfaceClip.y),Math.abs(surfaceClip.z))>1)continue;
          const d=surfacePoint.distanceToSquared(tag.anchor);
          if(d<best){
            best=d;(nearest ||= new T.Vector3()).copy(surfacePoint);
            if(tag.id==='chloroplast')tag.pointedBody=plastidByGroup.get(o.parent)||tag.referent;
          }
        }
      });
      // A shared outside half-plane proves the selected solid and its
      // anchor are offscreen. Keep possible partial triangle intersections.
      if(sawSurface&&(offX||offY))return null;
      return nearest||tag.anchor;
    }
    function modelWindow(body){
      eyeClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      body.updateWorldMatrix(true,true);
      let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
      const seen=new Set();
      body.traverseVisible(o=>{
        const a=o.isMesh&&o.geometry.attributes.position;
        if(!a?.count||seen.has(o.geometry))return;
        seen.add(o.geometry);
        for(let i=0;i<a.count;i++){
          toModel(surfacePoint.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)).applyMatrix4(eyeClip);
          const x=(surfacePoint.x+1)*width*.5,y=(1-surfacePoint.y)*height*.5;
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
      });
      if(left>=width||right<=0||top>=height||bottom<=0)return null;
      // Protect the selected model, not a translucent shell or a decoration.
      return {left:left-3,right:right+3,top:top-3,bottom:bottom+3};
    }
    // First-point captions may not take away another exposed cut. Project
    // the original cap triangles once, subtract the existing opaque cards,
    // then forbid their remaining vertical bands within each card's column.
    // A card can reuse previously covered space, never newly cover tissue.
    function openCutBands(labels,caps){
      const rects=labels.map(n=>[n.x-n.w*.5,n.x+n.w*.5,n.row-n.h*.5,n.row+n.h*.5]),
        bands=new Map(labels.map(n=>[n,[]])),pieces=[];
      const clip=(poly,axis,value,sign)=>{
        const out=[];let a=poly[poly.length-1];if(!a)return out;
        let f=sign*(a[axis]-value);
        for(const b of poly){
          const g=sign*(b[axis]-value);
          if((f>=0)!==(g>=0)){const t=f/(f-g);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
          if(g>=0)out.push(b);a=b;f=g;
        }
        return out;
      };
      const area=p=>{let a=0;for(let i=0;i<p.length;i++){const u=p[i],v=p[(i+1)%p.length];a+=u[0]*v[1]-u[1]*v[0];}return Math.abs(a)*.5;},
        valid=p=>p.length>2&&area(p)>1e-7,
        insideRect=(p,r)=>clip(clip(clip(clip(p,0,r[0],1),0,r[1],-1),1,r[2],1),1,r[3],-1),
        subtract=(poly,r)=>{
          if(!valid(insideRect(poly,r)))return [poly];
          const mid=clip(clip(poly,0,r[0],1),0,r[1],-1);
          return [clip(poly,0,r[0],-1),clip(poly,0,r[1],1),clip(mid,1,r[2],-1),clip(mid,1,r[3],1)].filter(valid);
        };
      eyeClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      for(const cap of caps){
        cap.updateWorldMatrix(true,false);
        const g=cap.geometry,p=g.attributes.position,index=g.index,screen=[];
        if(!p?.count||!index?.count)continue;
        for(let i=0;i<p.count;i++){
          toModel(surfacePoint.fromBufferAttribute(p,i).applyMatrix4(cap.matrixWorld)).applyMatrix4(eyeClip);
          screen.push([(surfacePoint.x+1)*width*.5,(1-surfacePoint.y)*height*.5]);
        }
        for(let i=0;i+2<index.count;i+=3){
          const tri=insideRect([screen[index.getX(i)],screen[index.getX(i+1)],screen[index.getX(i+2)]],[0,width,0,height]);
          if(!valid(tri))continue;
          let free=[tri];for(const r of rects){free=free.flatMap(p=>subtract(p,r));if(!free.length)break;}
          pieces.push(...free);
        }
      }
      for(const node of labels){
        const spans=bands.get(node),left=node.x-node.w*.5,right=node.x+node.w*.5;
        for(const poly of pieces){
          const p=clip(clip(poly,0,left,1),0,right,-1);if(!valid(p))continue;
          spans.push([Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[1]))]);
        }
        spans.sort((a,b)=>a[0]-b[0]);let j=0;
        for(const s of spans){if(j&&s[0]<=spans[j-1][1]+1e-7)spans[j-1][1]=Math.max(spans[j-1][1],s[1]);else spans[j++]=s;}
        spans.length=j;
      }
      return bands;
    }
    function keepDetailUncovered(labels,target,protectedCaps=null){
      const bands=protectedCaps?.length&&labels.some(n=>n.x+n.w*.5>target.left&&n.x-n.w*.5<target.right&&n.row+n.h*.5>target.top&&n.row-n.h*.5<target.bottom)?openCutBands(labels,protectedCaps):null;
      for(const side of [-1,1]){
        const column=labels.filter(node=>node.side===side).sort((a,b)=>a.row-b.row);
        if(!column.length)continue;
        const half=column[0].h*.5,lo=Math.ceil(half+6),hi=Math.floor(height-half-6),pitch=Math.ceil(2*half+5);
        if(hi-lo<(column.length-1)*pitch)continue;
        const horizontal=node=>Math.max(0,Math.min(node.x+node.w*.5,target.right)-Math.max(node.x-node.w*.5,target.left));
        const overlap=(node,y)=>horizontal(node)*Math.max(0,Math.min(y+half,target.bottom)-Math.max(y-half,target.top));
        if(!column.some(node=>overlap(node,node.row)>0))continue;
        // Pick the nearest set of rows leaving the indicated tissue clear. Preserve
        // column order and spacing; only run when the old rows cover tissue.
        let prior=null;
        const rows=[];
        for(const node of column){
          const costs=new Float64Array(hi+1).fill(Infinity),from=new Int16Array(hi+1).fill(-1);
          let best=Infinity,at=-1;
          for(let y=lo;y<=hi;y++){
            if(prior&&y-pitch>=lo&&prior[y-pitch]<best){best=prior[y-pitch];at=y-pitch;}
            const blocked=bands?.get(node)?.some(([a,b])=>y+half>a+1e-7&&y-half<b-1e-7);
            if((!prior||at>=0)&&!blocked){
              costs[y]=overlap(node,y)*1e6+(y-node.row)**2+(prior?best:0);
              from[y]=at;
            }
          }
          rows.push(from);prior=costs;
        }
        let row=lo;
        for(let y=lo+1;y<=hi;y++)if(prior[y]<prior[row])row=y;
        if(!Number.isFinite(prior[row]))continue;
        const next=Array(column.length);
        for(let i=column.length-1;i>=0;i--){next[i]=row;row=rows[i][row];}
        // On first pointing, keep the original column if the nucleus cannot
        // be cleared without losing another exposed section.
        if(bands&&column.some((n,i)=>overlap(n,next[i])>1e-7))continue;
        for(let i=0;i<column.length;i++)column[i].row=next[i];
      }
    }
    function freeSectionCaptions(labels){
      if(!sectionPaint.length||!labels.length)return;
      const small=sectionPaint.filter(o=>/^section-(plastid-|nucleus$|nucleolus$)/.test(o.name))
        .map(o=>({name:o.name,box:modelWindow(o)})).filter(o=>o.box);
      if(!small.length)return;
      const overlaps=(a,b)=>b.right>a.left&&b.left<a.right&&b.bottom>a.top&&b.top<a.bottom;
      const span=(node,row=node.row,pad=0)=>({left:node.x-node.w*.5-pad,right:node.x+node.w*.5+pad,
        top:row-node.h*.5-pad,bottom:row+node.h*.5+pad});
      const needs=labels.filter(node=>small.some(o=>overlaps(o.box,span(node))));
      if(!needs.length)return;
      const tissues=sectionPaint.map(o=>modelWindow(o)).filter(Boolean);
      // Nearly full blank bands already exist above and below the exact
      // section. Only move a covering label into a genuinely blank area;
      // an impossible layout must not merely move the cover to another part.
      for(const node of needs){
        const own=node.tag.id,others=labels.filter(o=>o!==node),column=others.filter(o=>o.side===node.side),
          inOrder=(row)=>column.every(o=>Math.sign(node.row-o.row)===Math.sign(row-o.row));
        const p=node.anchor.clone().project(camera),origin={x:(1+p.x)*width*.5,y:(1-p.y)*height*.5};
        const lo=Math.ceil(6+node.h*.5),hi=Math.floor(height-6-node.h*.5);
        let best=null,cost=Infinity;
        for(let row=lo;row<=hi;row++){
          if(!inOrder(row))continue;
          const distance=Math.abs(row-node.row);
          if(distance>=cost)continue;
          const r=span(node,row,2);
          if(tissues.some(o=>overlaps(o,r))||others.some(o=>overlaps(span(o),r)))continue;
          // The old anchor is not redrawn or re-associated. A shifted card
          // connects to its nearest horizontal edge, not diagonally through
          // the small structure we have just uncovered.
          const edge={x:clamp(origin.x,node.x-node.w*.5+2,node.x+node.w*.5-2),
            y:row+Math.sign(origin.y-row)*node.h*.5};
          const enters=(b)=>{
            let t0=0,t1=1;
            for(const [a,v,L,U] of [[origin.x,edge.x-origin.x,b.left,b.right],[origin.y,edge.y-origin.y,b.top,b.bottom]]){
              if(Math.abs(v)<1e-10){if(a<L||a>U)return false;continue;}
              const t=(L-a)/v,u=(U-a)/v;t0=Math.max(t0,Math.min(t,u));t1=Math.min(t1,Math.max(t,u));
              if(t1<t0)return false;
            }
            return true;
          };
          if(small.some(({name,box})=>!(own==='chloroplast'&&name.startsWith('section-plastid-'))&&
            !(own==='nucleus'&&(name==='section-nucleus'||name==='section-nucleolus'))&&enters(box)))continue;
          best={row,edge};cost=distance;
        }
        if(best){node.row=best.row;node.edge=best.edge;}
      }
    }
    function cameraFrame(rig,view,protectExposedNucleus=false,addedNucleus=false,lens=null){
      const centre=[0,.511,0],r={azimuth:finite(rig?.azimuth,standard.azimuth),elevation:finite(rig?.elevation,standard.elevation)};
      if(view==='front'||view==='side'){camera.position.set(0,.511,37);camera.up.set(0,1,0);}
      else {
        const pose=orbit.pose(r,centre,37);camera.position.set(...pose.position);camera.up.set(...pose.up);
      }
      camera.lookAt(...centre);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements,aspect=width/height;
      let lx=Infinity,ly=Infinity,rx=-Infinity,ry=-Infinity;
      function boxFit(x1,x2,y1,y2,z1,z2){
        for(const x of [x1,x2])for(const y of [y1,y2])for(const z of [z1,z2]){
          const a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[1]*x+m[5]*y+m[9]*z+m[13];
          lx=Math.min(lx,a);rx=Math.max(rx,a);ly=Math.min(ly,b);ry=Math.max(ry,b);
        }
      }
      boxFit(-bw/2,bw/2,-6.52,-4.39,-bd/2,bd/2);
      boxFit(-10.15,10.15,-4.98,5.5,-3.79,3.79);
      const dx=(lx+rx)*.5,dy=(ly+ry)*.5;
      camera.position.x+=m[0]*dx+m[1]*dy;camera.position.y+=m[4]*dx+m[5]*dy;camera.position.z+=m[8]*dx+m[9]*dy;
      camera.updateMatrixWorld(true);
      const zoom=lens?lens.zoom:clamp(finite(rig?.zoom,1),.72,2.5);
      const fr=Math.max(((rx-lx)*.5+.33+(visibleTags.length?.65:0))/aspect,(ry-ly)*.5+.27)/zoom;
      camera.top=fr;camera.bottom=-fr;camera.right=fr*aspect;camera.left=-fr*aspect;camera.updateProjectionMatrix();
      // Only the independent section observation lens may crop the
      // board. Anchor the real specimen plane, not the canvas image.
      if(lens){
        const X=fr*aspect,Y=fr,x=camera.position.x,y=camera.position.y;
        camera.position.x=clamp(lens.x-lens.u*X,x-X*(zoom-1),x+X*(zoom-1));
        camera.position.y=clamp(lens.y-lens.v*Y,y-Y*(zoom-1),y+Y*(zoom-1));
        camera.updateMatrixWorld(true);
      }
      // A newly placed nucleus is an explicit teacher action. If its
      // actual retained body lies wholly outside the chosen high-magnification
      // window, reveal it by the smallest camera-plane translation. Keep
      // angle and scale, and do not recenter a partially visible body.
      if(standalone&&addedNucleus&&zoom>1){
        const body=backs.get(scene.userData.sample)?.parts.nucleus?.parent;
        if(body?.visible){
          const bounds=[Infinity,-Infinity,Infinity,-Infinity],v=new T.Vector3();
          body.updateWorldMatrix(true,true);
          body.traverseVisible(n=>{
            if(!n.isMesh||n.material?.visible===false||!n.geometry?.attributes?.position?.count)return;
            const pos=n.geometry.attributes.position;
            for(let i=0;i<pos.count;i++){
              toModel(v.fromBufferAttribute(pos,i).applyMatrix4(n.matrixWorld)).applyMatrix4(camera.matrixWorldInverse);
              bounds[0]=Math.min(bounds[0],v.x);bounds[1]=Math.max(bounds[1],v.x);
              bounds[2]=Math.min(bounds[2],v.y);bounds[3]=Math.max(bounds[3],v.y);
            }
          });
          const [l,r,b,t]=bounds,X=fr*aspect;
          if(bounds.every(Number.isFinite)&&(l>X||r<-X||b>fr||t<-fr)){
            // One CSS pixel of space beyond the actual new body.
            const margin=2*fr/height,fit=(lo,hi,half)=>{
              const low=hi-half+margin,high=lo+half-margin;
              return low<=high?clamp(0,low,high):null;
            };
            const x=fit(l,r,X),y=fit(b,t,fr);
            if(x!==null&&y!==null){
              const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),
                up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
              camera.position.addScaledVector(right,x).addScaledVector(up,y);
              camera.updateMatrixWorld(true);
            }
          }
        }
      }
      const eye=camera.matrixWorld.elements,down=-eye[9],below=down>.035;
      backs.get(scene.userData.sample)?.orderFaces?.(eye[10]>=0,eye,view==='front');
      for(const mark of wholeOutlineMarks)mark.trace(camera);
      insert.visible=!below;
      guide.visible=!below;
      // Exactly underneath, the full perimeter already lies outside the
      // viewing rays. Only turn out a rail in the approach direction.
      for(const rail of inspectionRails)
        rail.g.visible=!below||rail.side*eye[rail.axis]<=.10*down;
      for(const foot of inspectionFeet){
        foot.linkX.visible=foot.railX.visible;foot.linkZ.visible=foot.railZ.visible;
        foot.g.visible=foot.linkX.visible||foot.linkZ.visible;
      }
      scene.userData.underView=below;
      // Keep specimen tags legible at board/phone scale. The world-space
      // tag used to project to just 8–10 CSS px high on a phone, including
      // its margins. Do not let the enlarged plates consume the centre.
      const minHeightPx=Math.min(20,width*.069,height*.155);
      const labelScale=Math.max(1/Math.max(1,zoom),minHeightPx*2*fr/(height*1.06));
      const labels=[],unitPx=height/(2*fr);
      let detail=null;
      for(const tag of visibleTags){
        const anchor=visibleSelectionAnchor(tag);tag.g.visible=!!anchor;
        if(!anchor)continue;
        const side=levelsBySide[tag.id],w=tag.labelWidth*labelScale,hh=1.06*labelScale;
        const x=side*(camera.right-w*.5-.26*labelScale),row=(1-viewRows[tag.id])*height*.5;
        if(tag.selectedBody){
          if(tag.id==='nucleus')detail=tag.selectedBody;
          // Protect the one real plastid the leader points to after orbiting,
          // not the whole perimeter occupied by the assembly part.
          else if(tag.id==='chloroplast')detail=tag.pointedBody;
        }
        labels.push({tag,anchor,side,x:(x+camera.right)*unitPx,w:w*unitPx,h:hh*unitPx,row});
      }
      let target=detail&&modelWindow(detail),protectedCaps=null;
      // A teacher can point to an actually exposed nucleus without having
      // selected it first. In the narrow shared 3D classroom, a caption
      // can otherwise completely hide that evidence even though the cap
      // was submitted. Reuse the existing row solver for the two genuine
      // exposed caps; preserve selected-body protection and exact section.
      if(!target&&protectExposedNucleus&&eye[10]>.035&&labels.length){
        const specimen=backs.get(scene.userData.sample);
        if(specimen&&hasCap(specimen.parts.nucleus)){
          const exposed=[specimen.parts.nucleus,specimen.innerNuc].filter(hasCap).map(p=>modelWindow(p.cap)).filter(Boolean);
          if(exposed.length){
            target={left:Math.min(...exposed.map(x=>x.left)),right:Math.max(...exposed.map(x=>x.right)),
              top:Math.min(...exposed.map(x=>x.top)),bottom:Math.max(...exposed.map(x=>x.bottom))};
            if(standalone){
              const plastids=specimen.parts.chloroplast?.children||[];
              protectedCaps=[specimen.parts.vacuole,...plastids.flatMap(p=>[p.envelope,...p.loops])]
                .filter(p=>p&&hasCap(p)).map(p=>p.cap);
            }
          }
        }
      }
      if(target)keepDetailUncovered(labels,target,protectedCaps);
      freeSectionCaptions(labels);
      for(const {tag,anchor,side,x,w,h,row,edge} of labels){
        const xW=x/unitPx-camera.right,y=fr-row/unitPx,wW=w/unitPx;
        const eye=anchor.clone().applyMatrix4(camera.matrixWorldInverse);
        tag.image.scale.set(wW,h/unitPx,1);
        tag.image.position.set(xW,y,eye.z).applyMatrix4(camera.matrixWorld);
        const rim=new T.Vector3(edge?edge.x/unitPx-camera.right:xW-side*wW*.50,
          edge?fr-edge.y/unitPx:y,eye.z).applyMatrix4(camera.matrixWorld);
        const p=tag.wire.geometry.attributes.position;
        p.setXYZ(0,anchor.x,anchor.y,anchor.z);p.setXYZ(1,rim.x,rim.y,rim.z);p.needsUpdate=true;
      }
    }
    function prepare(o={},w=1,h=1){return prepareFrame(o,w,h,false);}
    function prepareSharedSection(o={},w=1,h=1){
      if(standalone||o.view!=='section'||!(o.state?.slice>0))return null;
      return prepareFrame(o,w,h,true);
    }
    function prepareFrame(o,w,h,sharedSection){
      if(sharedSectionDrawing)return null;
      prepared=null;
      if(dead||!o.state||!(Number.isFinite(w)&&w>0&&Number.isFinite(h)&&h>0)||!frameSpace())return null;
      const sectionView=o.view==='section'&&o.state.slice>0;
      const requested=standalone&&sectionView?o.observationLens:null,
        lens=requested&&[requested.zoom,requested.x,requested.y,requested.u,requested.v].every(Number.isFinite)&&
          requested.zoom>1&&requested.zoom<=4&&Math.abs(requested.u)<=1&&Math.abs(requested.v)<=1?requested:null;
      // Only the original independent renderer has an isolated section
      // pass. A shared factory host is not authorized to put the room into
      // the donor's private Section Layer.
      if(sectionView&&!standalone&&!sharedSection)return null;
      width=w;height=h;
      // Only the currently requested native close magnification, or the
      // real shared section pass, warrants extra rim samples. Hysteresis
      // keeps a small pinch fluctuation from rebuilding the two surfaces.
      const magnification=finite(o.camera?.zoom,1);
      if(!standalone)detailVac=sharedSection||magnification>=1.7||detailVac&&magnification>1.5;
      const next=JSON.stringify([o.state.sample,o.state.placed instanceof Set?[...o.state.placed]:o.state.placed,o.state.slice,o.state.labels,o.selected,sectionView,standalone?o.pointPart:null,detailVac]);
      if(next!==signature){tune(o.state,o.selected,sectionView,o.pointPart,detailVac);signature=next;}
      // The standalone orbit also accepts a first tap on the exposed nucleus.
      // Reserve its cut before selection. Shared hosts still opt in explicitly.
      cameraFrame(o.camera,sectionView?'front':o.view,!sectionView&&(standalone?!o.selected:o.protectExposedNucleus===true),
        standalone&&!sectionView&&o.state.slice===0&&o.addedNucleus===true,lens);
      const view=worldCamera();
      prepared=Object.freeze({owner:scene,camera:view,sectionView,
        sectionHidden,sectionMissed,underView:scene.userData.underView,referenceCutDepth:scene.userData.referenceCutDepth,
        ...(lens?{observationLens:true}:{}),
        ...(sharedSection?{sectionCaps:Object.freeze([...sectionPaint])}:{})});
      return prepared;
    }
    function benchNode(o){for(let p=o;p&&p!==scene;p=p.parent)if(p===bench)return true;return false;}
    function sharedSectionNode(o){return sectionNodes.has(o)||benchNode(o);}
    function withSharedSection(receipt,draw){
      // Keep the real apparatus on its physical bench in the same room.
      // Render the original planar section surface and its annotation with
      // no second renderer, scene, layer or camera state change. Suppress
      // only renderables owned by this apparatus, for this submission.
      if(dead||standalone||sharedSectionDrawing||prepared!==receipt||!receipt.sectionCaps||typeof draw!=='function')return null;
      scene.updateWorldMatrix(true,false);if(!modelMatrix.equals(scene.matrixWorld))return null;
      const hidden=[],painted=[];sharedSectionDrawing=true;
      try{
        for(const node of roots)node.traverseVisible(o=>{
          if(!(o.isMesh||o.isLine||o.isSprite))return;
          if(!sharedSectionNode(o)){hidden.push(o);o.visible=false;return;}
          const p=cutPaint.get(o);
          if(p&&o.geometry.index?.count){
            if(!mattePaint.has(p.color))mattePaint.set(p.color,flat(p.color,{side:T.DoubleSide,toneMapped:false}));
            painted.push([o,o.material]);o.material=mattePaint.get(p.color);
          }
        });
        return draw();
      }finally{
        for(const [o,m] of painted)o.material=m;
        for(const o of hidden)o.visible=true;
        sharedSectionDrawing=false;
      }
    }
    function withOriginalSection(receipt,draw){
      if(dead||!standalone||prepared!==receipt||!receipt.sectionView||typeof draw!=='function'||scene.children.some(o=>!roots.includes(o)))return null;
      // Keep exactly the original isolated section pass and temporary
      // material replacement. Nothing in another host scene or camera is
      // touched, even if the caller's own renderer throws.
      const layers=camera.layers.mask,painted=[];
      try{
        camera.layers.set(SECTION_LAYER);
        const specimen=backs.get(scene.userData.sample).g;
        specimen.traverseVisible(mesh=>{
          const p=cutPaint.get(mesh);
          if(!p)return;
          if(!mattePaint.has(p.color))mattePaint.set(p.color,flat(p.color,{side:T.DoubleSide,toneMapped:false}));
          painted.push(mesh);mesh.material=mattePaint.get(p.color);
        });
        return draw(camera);
      }finally{
        for(const mesh of painted)mesh.material=cutPaint.get(mesh).film;
        camera.layers.mask=layers;
      }
    }
    function pickExposedNucleus(raycaster,receipt,pointLayers){
      if(dead||!raycaster?.ray||prepared!==receipt||!pointLayers)return false;
      for(let p=scene;p;p=p.parent)if(!p.visible)return false;
      scene.updateWorldMatrix(true,false);if(!modelMatrix.equals(scene.matrixWorld))return false;
      const sample=backs.get(scene.userData.sample),nucleus=sample?.parts.nucleus;
      if(!hasCap(nucleus))return false;
      const targets=[nucleus.cap];
      if(hasCap(sample.innerNuc))targets.push(sample.innerNuc.cap);
      // Direction test remains in the original specimen coordinates. The
      // actual mesh/label ray uses the caller's transformed world camera.
      const direction=transformed?raycaster.ray.direction.clone().transformDirection(modelInverse):raycaster.ray.direction;
      if(direction.z>=0)return false;
      const pointRay=raycaster,oldFar=pointRay.far,oldLayers=pointRay.layers.mask;
      try{
        pointRay.layers.mask=pointLayers;pointRay.far=Infinity;
        const hit=pointRay.intersectObjects(targets,false)[0];
        if(!hit)return false;
        const solids=[],labels=[];
        for(const node of roots)node.traverseVisible(o=>{
          if(!o.layers.test(pointRay.layers)||!o.material?.visible||receipt.sectionCaps&&!sharedSectionNode(o))return;
          if(o.isSprite)labels.push(o);
          else if(o.isMesh&&!targets.includes(o))solids.push(o);
        });
        // Screen-space caption tiles render without depth testing. Do not
        // click through them just because their anchors are behind a face.
        if(pointRay.intersectObjects(labels,false).length)return false;
        pointRay.far=hit.distance+1e-6*(transformed?modelScale.x:1);
        return pointRay.intersectObjects(solids,false).length===0;
      }finally{pointRay.far=oldFar;pointRay.layers.mask=oldLayers;}
    }
    // A second independent selection path, for the actual exposed cut
    // of the existing organelle. Keep the shared/standalone nucleus picker
    // unchanged, and do not pick the transparent whole cell silhouette.
    function sectionCytoplasm(receipt){
      if(!standalone||dead||prepared!==receipt||!receipt.sectionView)return null;
      const part=backs.get(scene.userData.sample)?.parts.cytoplasm;
      return hasCap(part)?part.cap:null;
    }
    function pickExposedOrganelle(raycaster,receipt,pointLayers,cytoplasmOnly=false){
      if(!standalone||dead||!raycaster?.ray||prepared!==receipt||!pointLayers)return null;
      for(let p=scene;p;p=p.parent)if(!p.visible)return null;
      scene.updateWorldMatrix(true,false);if(!modelMatrix.equals(scene.matrixWorld)||raycaster.ray.direction.z>=0)return null;
      const sample=backs.get(scene.userData.sample),parts=new Map();
      if(!sample?.g?.visible)return null;
      if(cytoplasmOnly){
        const cap=sectionCytoplasm(receipt);if(!cap)return null;
        parts.set(cap,'cytoplasm');
      }else{
        if(hasCap(sample.parts.vacuole))parts.set(sample.parts.vacuole.cap,'vacuole');
        const plastids=sample.parts.chloroplast;
        if(plastids?.parent.visible)for(const item of plastids.children){
          for(const part of [item.envelope,...item.loops])if(hasCap(part))parts.set(part.cap,'chloroplast');
        }
      }
      if(!parts.size)return null;
      const ray=raycaster,oldFar=ray.far,oldLayers=ray.layers.mask;
      try{
        ray.layers.mask=pointLayers;ray.far=Infinity;
        const hit=ray.intersectObjects([...parts.keys()],false)[0];
        if(!hit)return null;
        const id=parts.get(hit.object),solids=[],labels=[];
        for(const node of roots)node.traverseVisible(o=>{
          if(!o.layers.test(ray.layers)||!o.material?.visible)return;
          if(o.isSprite)labels.push(o);
          else if(o.isMesh&&parts.get(o)!==id)solids.push(o);
        });
        if(ray.intersectObjects(labels,false).length)return null;
        // A different organelle or opaque/translucent foreground surface
        // never grants this point. Same organelle's exposed sublayers are
        // one teaching part (e.g. the cut chloroplast and its lamellae).
        ray.far=hit.distance+1e-6;
        return ray.intersectObjects(solids,false).length?null:id;
      }finally{ray.far=oldFar;ray.layers.mask=oldLayers;}
    }

    // A separate, read-only shared-section lookup. It neither grants a
    // point nor changes the standalone organelle/nucleus observation paths.
    function sharedSectionParts(receipt){
      if(standalone||dead||prepared!==receipt||!receipt?.sectionView||!receipt.sectionCaps)return [];
      for(let p=scene;p;p=p.parent)if(!p.visible)return [];
      scene.updateWorldMatrix(true,false);if(!modelMatrix.equals(scene.matrixWorld))return [];
      const sample=backs.get(scene.userData.sample),out=[];
      if(!sample?.g?.visible)return [];
      const add=(part,id)=>{if(hasCap(part)&&receipt.sectionCaps.includes(part.cap))out.push(Object.freeze({id,mesh:part.cap}));};
      add(sample.parts.vacuole,'vacuole');
      const plastids=sample.parts.chloroplast;
      if(plastids?.parent.visible)for(const item of plastids.children)
        for(const part of [item.envelope,...item.loops])add(part,'chloroplast');
      return Object.freeze(out);
    }
    function pickSharedSectionPart(raycaster,receipt,pointLayers){
      if(!raycaster?.ray||!raycaster.camera||!pointLayers)return null;
      const parts=new Map(sharedSectionParts(receipt).map(x=>[x.mesh,x.id]));
      if(!parts.size)return null;
      const direction=transformed?raycaster.ray.direction.clone().transformDirection(modelInverse):raycaster.ray.direction;
      if(direction.z>=0)return null;
      const ray=raycaster,oldFar=ray.far,oldLayers=ray.layers.mask;
      try{
        ray.layers.mask=pointLayers;ray.far=Infinity;
        const hit=ray.intersectObjects([...parts.keys()],false)[0];if(!hit)return null;
        const id=parts.get(hit.object),solids=[],labels=[];
        // Precisely the renderables of the temporary shared section pass,
        // not the restored transparent whole-cell shell behind this view.
        for(const node of roots)node.traverseVisible(o=>{
          if(!sharedSectionNode(o)||!o.layers.test(ray.layers)||!o.material?.visible)return;
          if(o.isSprite)labels.push(o);
          else if(o.isMesh&&parts.get(o)!==id)solids.push(o);
        });
        if(ray.intersectObjects(labels,false).length)return null;
        ray.far=hit.distance+1e-6*(transformed?modelScale.x:1);
        if(ray.intersectObjects(solids,false).length)return null;
        return Object.freeze({id,mesh:hit.object,distance:hit.distance,point:Object.freeze(hit.point.toArray())});
      }finally{ray.far=oldFar;ray.layers.mask=oldLayers;}
    }
    function destroy(){
      if(dead)return;dead=true;prepared=null;
      own.forEach(x=>x.dispose());own.clear();sectionNodes.clear();
      for(const node of roots)node.removeFromParent();
      roots.length=0;scene.userData=priorData;
    }
    return Object.freeze({root:scene,prepare,prepareSharedSection,withSharedSection,withOriginalSection,pickExposedNucleus,...(standalone?{pickExposedOrganelle,sectionCytoplasm}:{sharedSectionParts,pickSharedSectionPart}),destroy,
      get prepared(){return prepared;},get disposed(){return dead;}});
  }
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe8f5f7,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 43% 37%,#fffdf5 0%,#f4efe0 52%,#e5ebe4 100%)';
    const scene=new T.Scene(),apparatus=buildApparatus(T,{parent:scene,document:root.document,orbit,
      maxAnisotropy:()=>renderer.capabilities?.getMaxAnisotropy?.()||1,standalone:true});
    if(!apparatus){renderer.dispose();if(canvas.style)canvas.style.background=original||'';return null;}
    let width=1,height=1,px=0,dead=false,pointLayers=0,receipt=null,organellesPresented=null,cytoplasmPresented=null;
    const nativeGL=renderer.getContext?.(),nativeMethods=new Map(['drawElements','drawArrays'].map(k=>[k,nativeGL?.[k]]));
    function cytoplasmStamp(mesh){
      const g=mesh?.geometry,idx=g?.index,a=g?.attributes;
      if(!mesh?.visible||!mesh?.parent?.visible||!g?.isBufferGeometry||!idx?.count||idx.count%3||
         g.drawRange.start!==0||g.drawRange.count<idx.count||!a?.position)return null;
      return {mesh,g,idx,count:idx.count,iv:idx.version,ia:idx.array,world:mesh.matrixWorld.clone(),
        attrs:Object.entries(a).map(([k,x])=>[k,x,x.array,x.version,x.count])};
    }
    function sameCytoplasm(s){
      const n=s&&cytoplasmStamp(s.mesh);
      return !!n&&s.g===n.g&&s.idx===n.idx&&s.count===n.count&&s.iv===n.iv&&s.ia===n.ia&&s.world.equals(n.world)&&
        s.attrs.length===n.attrs.length&&s.attrs.every((a,i)=>a.every((v,j)=>v===n.attrs[i][j]));
    }
    // Only the new independent cross-section point needs a local native
    // receipt. Its original matte cap must actually write all triangles to
    // the same canvas, not merely share the stage's positive triangle count.
    function drawCytoplasm(mesh,eye,gl,w,h){
      const original=cytoplasmStamp(mesh),mat=mesh?.material,changes=[];
      let valid=!!original&&gl===nativeGL&&Array.from(nativeMethods.values()).every(fn=>typeof fn==='function')&&mat?.visible===true&&mat.colorWrite===true&&
        mat.depthWrite===true&&mat.depthTest===true&&!mat.transparent&&mat.opacity===1&&!mat.wireframe,
        active=true,inTarget=false,attempts=0,done=0;
      const eyeWorld=eye.matrixWorld.clone(),lens=eye.projectionMatrix.clone();
      const wrap=(owner,key,make,expected=null)=>{
        const old=owner[key],desc=Object.getOwnPropertyDescriptor(owner,key);
        if(typeof old!=='function'||expected&&expected!==old)throw Error('draw owner');
        const fn=make(old);Object.defineProperty(owner,key,desc&&Object.hasOwn(desc,'value')?
          {...desc,value:fn}:{value:fn,writable:true,configurable:true,enumerable:desc?.enumerable??false});
        if(owner[key]!==fn)throw Error('draw owner');
        changes.push({owner,key,fn,desc});
      };
      function painted(name,self,args){
        try{
          const mask=gl.getParameter(gl.COLOR_WRITEMASK),vp=gl.getParameter(gl.VIEWPORT),
            type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[original.idx.array.BYTES_PER_ELEMENT];
          return self===gl&&name==='drawElements'&&args.length===4&&args[0]===gl.TRIANGLES&&args[1]===original.count&&
            type!==undefined&&args[2]===type&&args[3]===0&&renderer.getContext()===gl&&!gl.isContextLost()&&
            renderer.getRenderTarget()===null&&gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&
            gl.isEnabled(gl.DEPTH_TEST)&&gl.getParameter(gl.DEPTH_WRITEMASK)===true&&!gl.isEnabled(gl.SCISSOR_TEST)&&
            mask?.length===4&&Array.from(mask).every(x=>x===true)&&vp?.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===w&&vp[3]===h;
        }catch(_){return false;}
      }
      try{
        if(valid){
          for(const key of ['drawElements','drawArrays'])wrap(gl,key,old=>function(...args){
            if(!active||!inTarget)return old.apply(this,args);
            attempts++;const ok=painted(key,this,args),out=old.apply(this,args);if(ok)done++;return out;
          },nativeMethods.get(key));
          wrap(renderer,'renderBufferDirect',old=>function(c,s,g,m,o,group){
            if(!active||o!==mesh)return old.apply(this,arguments);
            const matches=this===renderer&&c===eye&&s===scene&&g===original.g&&m===mat&&group==null&&
              mesh.material===mat&&sameCytoplasm(original);
            if(!matches)valid=false;
            const before=renderer.info.render.calls;inTarget=matches;
            try{return old.apply(this,arguments);}
            finally{inTarget=false;if(renderer.info.render.calls!==before+1)valid=false;}
          });
        }
      }catch(_){valid=false;}
      try{renderer.render(scene,eye);}
      finally{
        active=false;
        for(const {owner,key,fn,desc} of changes.reverse()){
          if(owner[key]!==fn){valid=false;continue;}
          try{if(desc)Object.defineProperty(owner,key,desc);else if(!Reflect.deleteProperty(owner,key))valid=false;}
          catch(_){valid=false;}
        }
      }
      return valid&&attempts===1&&done===1&&sameCytoplasm(original)&&eyeWorld.equals(eye.matrixWorld)&&lens.equals(eye.projectionMatrix)?
        {original,eyeWorld,lens}:null;
    }
    const contextLost=()=>dead||renderer.getContext?.()?.isContextLost?.()===true;
    function render(o={}){
      pointLayers=0;receipt=null;organellesPresented=null;cytoplasmPresented=null;
      if(!o.state||contextLost())return null;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const dpr=Math.min(root.devicePixelRatio||1,w>=860?1.32:1.6);
      if(w!==width||h!==height||dpr!==px){width=w;height=h;px=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
      const p=apparatus.prepare(o,width,height);
      if(!p)return null;
      const camera=p.camera,before=renderer.info?.render?.frame,gl=renderer.getContext?.(),
        dw=Math.floor(w*dpr),dh=Math.floor(h*dpr);
      const surface=()=>{const box=canvas.getBoundingClientRect?.();
        return !contextLost()&&gl&&gl===renderer.getContext?.()&&renderer.domElement===canvas&&
          (!gl.canvas||gl.canvas===canvas)&&!canvas.hidden&&box?.width>1&&box.height>1&&
          dw>1&&dh>1&&gl.drawingBufferWidth===dw&&gl.drawingBufferHeight===dh?box:null;
      };
      const start=surface();if(!start){px=0;return null;}
      let presented=false,localCytoplasm=null;
      const cap=p.sectionView?apparatus.sectionCytoplasm(p):null,capMaterial=cap?.material;
      const submit=eye=>{
        // Match the actual dedicated scene/camera submitted by the native
        // renderer, including the original isolated section pass.
        const prior=scene.onAfterRender;
        scene.onAfterRender=function(r,actual,view,...rest){
          if(r===renderer&&actual===scene&&view===eye)presented=true;
          prior?.call(this,r,actual,view,...rest);
        };
        try{if(cap)localCytoplasm=drawCytoplasm(cap,eye,gl,dw,dh);else renderer.render(scene,eye);}finally{scene.onAfterRender=prior;}
      };
      if(!p.sectionView)submit(camera);
      else apparatus.withOriginalSection(p,submit);
      const box=surface(),frame=renderer.info?.render?.frame,triangles=renderer.info?.render?.triangles,
        placed=o.state.placed instanceof Set?o.state.placed.size:o.state.placed?.length??0,
        emptySection=p.sectionView&&p.sectionMissed.length===placed;
      // A deliberately uncut/empty planar section is a genuine clear
      // frame; an ordinary or populated section must submit real triangles.
      if(!box){px=0;return null;}
      if(!presented||!Number.isSafeInteger(before)||!Number.isSafeInteger(frame)||frame<=before||
         box.width!==start.width||box.height!==start.height||!(triangles>0||emptySection&&triangles===0))return null;
      pointLayers=p.observationLens?0:p.sectionView?1<<1:camera.layers.mask;receipt=p;
      organellesPresented={receipt:p,gl,frame,width:box.width,height:box.height,dw,dh};
      if(localCytoplasm&&cap.material===capMaterial&&sameCytoplasm(localCytoplasm.original))
        cytoplasmPresented={...localCytoplasm,material:capMaterial,presentation:organellesPresented};
      return {sectionHidden:p.sectionHidden,sectionMissed:p.sectionMissed,underView:p.underView,referenceCutDepth:p.referenceCutDepth};
    }
    const pointRay=new T.Raycaster(),pointUV=new T.Vector2();
    function pickExposedNucleus(x,y){
      const box=canvas.getBoundingClientRect?.();
      if(contextLost()||!receipt||!pointLayers||!box?.width||!box.height||x<box.left||x>box.left+box.width||y<box.top||y>box.top+box.height)return false;
      pointUV.set(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height);
      pointRay.setFromCamera(pointUV,receipt.camera);
      return apparatus.pickExposedNucleus(pointRay,receipt,pointLayers);
    }
    function hasCytoplasmPresentation(){
      const c=cytoplasmPresented,p=organellesPresented,box=canvas.getBoundingClientRect?.();
      return !!c&&c.presentation===p&&!receipt?.observationLens&&!contextLost()&&!root.document?.hidden&&!canvas.hidden&&
        p.receipt===receipt&&apparatus.sectionCytoplasm(receipt)===c.original.mesh&&c.original.mesh.material===c.material&&
        sameCytoplasm(c.original)&&c.eyeWorld.equals(receipt.camera.matrixWorld)&&c.lens.equals(receipt.camera.projectionMatrix)&&
        p.gl===renderer.getContext?.()&&renderer.info?.render?.frame===p.frame&&
        p.gl.drawingBufferWidth===p.dw&&p.gl.drawingBufferHeight===p.dh&&box?.width===p.width&&box.height===p.height;
    }
    // Observation coordinates are available only for a current,
    // actually submitted section. They confer no point/check authority.
    function sectionWindow(){
      const p=organellesPresented,b=canvas.getBoundingClientRect?.();
      if(!receipt?.sectionView||!p||contextLost()||root.document?.hidden||canvas.hidden||
         canvas.style?.visibility==='hidden'||p.receipt!==receipt||p.gl!==renderer.getContext?.()||
         renderer.info?.render?.frame!==p.frame||p.gl.drawingBufferWidth!==p.dw||p.gl.drawingBufferHeight!==p.dh||
         b?.width!==p.width||b.height!==p.height)return null;
      const c=receipt.camera;return {x:c.position.x,y:c.position.y,X:c.right,Y:c.top};
    }
    function pickExposedOrganelle(x,y){
      const p=organellesPresented,box=canvas.getBoundingClientRect?.();
      if(contextLost()||root.document?.hidden||!pointLayers||!p||p.receipt!==receipt||p.gl!==renderer.getContext?.()||
         renderer.info?.render?.frame!==p.frame||p.gl.drawingBufferWidth!==p.dw||p.gl.drawingBufferHeight!==p.dh||
         box?.width!==p.width||box.height!==p.height||canvas.hidden||
         !Number.isFinite(x)||!Number.isFinite(y)||x<box.left||x>box.left+box.width||y<box.top||y>box.top+box.height)return null;
      pointUV.set(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height);
      pointRay.setFromCamera(pointUV,receipt.camera);
      const old=apparatus.pickExposedOrganelle(pointRay,receipt,pointLayers);
      return old??(hasCytoplasmPresentation()?apparatus.pickExposedOrganelle(pointRay,receipt,pointLayers,true):null);
    }
    function destroy(){
      if(dead)return;dead=true;receipt=null;pointLayers=0;apparatus.destroy();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original||'';
    }
    return Object.freeze({render,pickExposedNucleus,pickExposedOrganelle,hasCytoplasmPresentation,sectionWindow,destroy});
  }
  return Object.freeze({create,buildApparatus});
});
