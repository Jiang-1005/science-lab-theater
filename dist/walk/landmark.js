/* Plaza-scale armillary sculpture, not a scaled orbit diagram. No texture assets. */
(function(global){
  'use strict';
  function build(T,scene){
    const root=new T.Group(); root.name='walk-armillary'; scene.add(root);
    const TAU=2*Math.PI, center=new T.Vector3(0,2.9,0);
    const mat=(color,more={})=>new T.MeshStandardMaterial({color,roughness:.37,metalness:.18,...more});
    const enamel=mat('#204e54',{metalness:.10}), stone=mat('#d7d8cb',{roughness:.72,metalness:0});
    const gold=mat('#d3a34e',{metalness:.43}), warm=mat('#f0cb80',{metalness:.32,emissive:'#57321a',emissiveIntensity:.19});
    const dark=mat('#375c59'), ocean=mat('#338bb0',{roughness:.31,metalness:.04});
    const green=mat('#74ba8e',{roughness:.55,metalness:0}), moon=mat('#e9dfc4',{roughness:.70,metalness:0});
    const lunarDark=mat('#adae9e',{roughness:.69,metalness:0});
    const glow=mat('#ffce66',{roughness:.48,metalness:.05,emissive:'#ffaf45',emissiveIntensity:.47});
    function mesh(g,m,x=0,y=0,z=0,parent=root){
      const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
    }
    function base(rt,rb,h,y,m){return mesh(new T.CylinderGeometry(rt,rb,h,48),m,0,y,0);}
    const sphere=new T.SphereGeometry(1,26,14), hardwareBall=new T.SphereGeometry(1,14,9);
    function ball(radius,m,x,y,z,parent=root){const o=mesh(radius<.115?hardwareBall:sphere,m,x,y,z,parent);o.scale.setScalar(radius);return o;}
    function tube(a,b,r,m,parent=root){
      const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p);
      const o=mesh(new T.CylinderGeometry(r,r,d.length(),12),m,0,0,0,parent);
      o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
      return o;
    }
    function hoop(r,t,m,x,y,z,parent=root){
      const obj=mesh(new T.TorusGeometry(r,t,t>.045?8:6,72),m,0,0,0,parent);
      obj.rotation.set(x,y,z);return obj;
    }
    // The main meridian is a real thick, closed brass annulus. Its
    // original maximum radius (1.691) and axial thickness (.142) stay
    // fixed. The broad opposed bevelled faces physically seat the
    // original 72 embossed tick solids; the inward lip registers the
    // original smaller circular trim without replacing that ring.
    function primaryMeridian(parent){
      const profile=[
        [1.519,-.033],[1.523,-.052],[1.529,-.065],[1.533,-.071],
        [1.651,-.071],[1.671,-.067],[1.684,-.054],[1.691,-.031],
        [1.691,.031],[1.684,.054],[1.671,.067],[1.651,.071],
        [1.533,.071],[1.529,.065],[1.523,.052],[1.519,.033],[1.519,-.033]
      ],segments=96,n=profile.length,
       geo=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),segments);
      geo.rotateX(Math.PI/2);
      // True face and rolled edge regions of one solid. No second face
      // plate, painted line or overlay; all tessellation is physical.
      const source=geo.index.array,bins=[[],[]],pos=geo.getAttribute('position'),
       a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      for(let j=0;j<source.length;j+=3){
        const ia=source[j],ib=source[j+1],ic=source[j+2];
        a.fromBufferAttribute(pos,ia);b.fromBufferAttribute(pos,ib).sub(a);c.fromBufferAttribute(pos,ic).sub(a);
        if(b.cross(c).lengthSq()<=1e-18)continue;
        const segment=Math.min(ia%n,ib%n,ic%n);
        bins[segment===3||segment===11?1:0].push(ia,ib,ic);
      }
      geo.clearGroups();const idx=[];
      for(const [i,part] of bins.entries()){geo.addGroup(idx.length,part.length,i);for(const j of part)idx.push(j);}
      geo.setIndex(idx);
      // Deterministic, low-contrast metal grain, brushing along the
      // actual local circumference. No photographic or remote assets.
      const tw=128,th=64,grain=new Uint8Array(tw*th*4),rough=new Uint8Array(grain.length),relief=new Uint8Array(grain.length);
      function rand(x,y){let q=Math.imul(x+97,374761393)^Math.imul(y+163,668265263);q=Math.imul(q^(q>>>13),1274126177);return ((q^(q>>>16))>>>0)/4294967295;}
      function tile(u,v,nx,ny){
        const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,
         a=f*f*(3-2*f),b=g*g*(3-2*g),at=(xx,yy)=>rand(xx%nx,yy%ny);
        return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b-.5;
      }
      for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
        const u=x/tw,v=y/th,i=(y*tw+x)*4,patina=.60*tile(u,v,5,7)+.30*tile(u,v,8,19)+.10*tile(u,v,17,32),
         brush=.76*tile(u,v,3,47)+.24*tile(u,v,11,61),
         col=Math.round(242+16*patina+6*brush),r=Math.round(225+25*patina+13*brush),h=Math.round(128+35*brush+17*patina);
        grain.set([col,col-1,col-2,255],i);rough.set([r,r,r,255],i);relief.set([h,h,h,255],i);
      }
      const texture=(data,srgb=false)=>{const t=new T.DataTexture(data,tw,th,T.RGBAFormat,T.UnsignedByteType);
        if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;
        t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;};
      const grainMap=texture(grain,true),roughMap=texture(rough),reliefMap=texture(relief),
       finish=(color,roughness)=>new T.MeshStandardMaterial({color,roughness,metalness:.48,map:grainMap,roughnessMap:roughMap,bumpMap:reliefMap,bumpScale:.00065}),
       finishes=[finish(0xcda154,.46),finish(0xdab164,.40)];
      const uv=geo.getAttribute('uv'),arc=[0],span=.24,repeats=Math.round(2*Math.PI*1.62/span);
      for(let i=1;i<n;i++)arc.push(arc[i-1]+Math.hypot(profile[i][0]-profile[i-1][0],profile[i][1]-profile[i-1][1]));
      for(let i=0;i<uv.count;i++)uv.setXY(i,Math.floor(i/n)/segments*repeats,arc[i%n]/span);
      uv.needsUpdate=true;geo.computeBoundingSphere();
      const band=mesh(geo,finishes,0,0,0,parent);band.name='solid bevelled brass meridian band';
      return band;
    }
    // A set-back stone lip, enamel column and brass bearings are actual solid joins.
    base(.88,.99,.20,.10,stone);base(.80,.88,.10,.25,dark);
    base(.32,.64,.48,.53,enamel);base(.42,.52,.07,.50,gold);
    base(.23,.32,.31,.897,enamel);base(.29,.29,.067,1.074,warm);
    base(.224,.28,.14,1.174,gold);
    for(const s of [-1,1]){
      tube([s*.30,.63,0],[s*.56,.97,0],.075,enamel);
      tube([s*.56,.97,0],[s*.73,1.45,0],.075,gold);
      ball(.099,warm,s*.73,1.45,0);
    }

    const sky=new T.Group();sky.name='walk-armillary-rings';sky.position.copy(center);root.add(sky);
    primaryMeridian(sky); hoop(1.49,.031,warm,0,0,0,sky);
    hoop(1.53,.056,gold,Math.PI/2,0,0,sky);
    const socketRing=hoop(1.43,.039,enamel,Math.PI/2-.30,.37,.26,sky);
    const innerRing=hoop(1.32,.029,warm,.32,.80,-.42,sky);
    // A pair of fixed turned trunnions joins the two real ring planes at
    // their common diameter. The outer and inner ring shapes remain intact;
    // only the two seated brass joints occupy the former clear span.
    const trunnionProfile=[[0,1.337],[.014,1.337],[.018,1.339],[.018,1.344],
      [.024,1.348],[.024,1.352],[.017,1.356],[.017,1.384],
      [.024,1.388],[.024,1.393],[.018,1.396],[.018,1.401],[.014,1.403],[0,1.403]];
    const trunnionGeo=new T.LatheGeometry(trunnionProfile.map(([r,y])=>new T.Vector2(r,y)),32);
    const trunnionIndex=trunnionGeo.index.array,trunnionFaces=[],tn=trunnionProfile.length;
    for(let i=0;i<trunnionIndex.length;i+=3){
      const a=trunnionIndex[i],b=trunnionIndex[i+1],c=trunnionIndex[i+2];
      if(Number(trunnionProfile[a%tn][0]===0)+Number(trunnionProfile[b%tn][0]===0)+Number(trunnionProfile[c%tn][0]===0)<2)
        trunnionFaces.push(a,b,c);
    }
    trunnionGeo.setIndex(trunnionFaces);
    const trunnionAxis=new T.Vector3(0,0,1).applyQuaternion(socketRing.quaternion)
      .cross(new T.Vector3(0,0,1).applyQuaternion(innerRing.quaternion)).normalize();
    for(const sign of [-1,1]){
      const trunnion=mesh(trunnionGeo,gold,0,0,0,sky);
      trunnion.name='seated fixed brass inner-ring trunnion '+(sign<0?'first':'opposed');
      trunnion.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),trunnionAxis.clone().multiplyScalar(sign));
    }
    for(const k of [-1,1]){
      ball(.105,warm,k*1.62,0,0,sky);ball(.090,gold,0,k*1.62,0,sky);
      tube([k*1.48,0,0],[k*1.66,0,0],.085,dark,sky);
    }
    // One merged mesh carries the face and side tick bars.
    const ticks=[],indices=[];
    for(let i=0;i<36;i++){
      const a=i*TAU/36,u=Math.cos(a),v=Math.sin(a),r=1.567,len=i%3===0?.066:.045,w=i%3===0?.024:.013;
      const k=ticks.length/3;
      for(const z of [.066,.084])for(const [along,across] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        ticks.push(u*(r+along*len/2)-v*across*w/2,v*(r+along*len/2)+u*across*w/2,z);
      }
      for(const j of [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7])indices.push(k+j);
    }
    const ruled=new T.BufferGeometry();ruled.setAttribute('position',new T.Float32BufferAttribute(ticks,3));ruled.setIndex(indices);ruled.computeVertexNormals();
    mesh(ruled,warm,0,0,0,sky);const back=mesh(ruled,warm,0,0,0,sky);back.rotation.y=Math.PI;

    ball(.314,glow,0,0,0,sky);
    // A narrow inclined ring holds the little Earth–Moon pair visually together.
    const plane=new T.Group();plane.rotation.set(-.19,.05,.21);sky.add(plane);
    hoop(.94,.016,warm,Math.PI/2,0,0,plane);
    const pair=new T.Group();plane.add(pair);pair.position.x=.94;
    const earth=new T.Group();earth.rotation.z=-.37;pair.add(earth);
    ball(.184,ocean,0,0,0,earth);
    const shellGeo=new T.BufferGeometry(),positions=[],landIndex=[];
    const sph=(a,b)=>[.187*Math.cos(b)*Math.cos(a),.187*Math.sin(b),.187*Math.cos(b)*Math.sin(a)];
    // Small faceted raised enamel inlays, deliberately emblematic rather than geographic.
    for(const [lon,lat,rx,ry,phase] of [[.27,.26,.60,.32,0],[1.84,-.26,.31,.49,1],[3.26,.31,.59,.37,2],[4.46,-.26,.55,.25,3],[5.38,.41,.28,.23,4]]){
      const start=positions.length/3;positions.push(...sph(lon,lat));
      for(let i=0;i<10;i++){const a=i*TAU/10,j=.77+.22*Math.sin(3*a+phase);positions.push(...sph(lon+rx*j*Math.cos(a),lat+ry*j*Math.sin(a)));}
      for(let i=0;i<10;i++)landIndex.push(start,start+1+(i+1)%10,start+1+i);
    }
    shellGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));shellGeo.setIndex(landIndex);shellGeo.computeVertexNormals();
    green.side=T.DoubleSide;mesh(shellGeo,green,0,0,0,earth);
    const lunar=new T.Group();pair.add(lunar);ball(.069,moon,0,0,0,lunar);
    const pock=new T.CircleGeometry(.022,15);
    for(const [x,y,z,s] of [[.2,.35,1,.77],[-.55,-.38,.78,.58],[.65,-.32,.72,.48],[-.70,.48,-.65,.68]]){
      const d=new T.Vector3(x,y,z).normalize();
      const o=mesh(pock,lunarDark,d.x*.0693,d.y*.0693,d.z*.0693,lunar);
      o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d);o.scale.setScalar(s);
    }
    const update=(time)=>{
      const t=Number.isFinite(time)?time:0, a=.70+t*.14,b=.50+t*.45;
      pair.position.set(.94*Math.cos(a),0,.94*Math.sin(a));
      earth.rotation.y=.8+t*.26;
      lunar.position.set(.275*Math.cos(b),.07*Math.sin(b),.275*Math.sin(b));
    };
    update(0);
    return {update, collider:{x:0,z:0,radius:1.06}};
  }
  global.ScienceWalkLandmark=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
