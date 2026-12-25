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
    hoop(1.62,.071,gold,0,0,0,sky); hoop(1.49,.031,warm,0,0,0,sky);
    hoop(1.53,.056,gold,Math.PI/2,0,0,sky);
    hoop(1.43,.039,enamel,Math.PI/2-.30,.37,.26,sky);
    hoop(1.32,.029,warm,.32,.80,-.42,sky);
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
