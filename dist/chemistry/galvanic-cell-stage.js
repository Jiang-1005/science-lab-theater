/* Virtual Zn/Cu cell, not an apparatus or solution preparation guide.
 * Each direction cue is an ideal topology diagram, never a particle tally. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.GalvanicCellStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,H=PI/2,N=104,CX=4.24,R=2.89,FR=.63,LIQ=4.76,LIP=6.56,
    ELECTRODE_TOP=8.13,AP=-.954,BP=.954,Y_SWITCH=10.82,Z_SWITCH=-2.48,Z_SALT=.85,
    // Keep the parked bridge above the fully raised knife switch even
    // in exact front projection: the two intended grips must not overlap.
    STOW_Z=-6.10,STOW_DY=3.75,BRIDGE_CROWN=9.04,PARK_PITCH=-11*PI/60;
  const defaults=Object.freeze({azimuth:348,elevation:17,zoom:1});
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const kits={
    zn:{x:-CX,id:'zinc',sign:'−',symbol:'Zn',inky:'#526b62',pale:'#e1eadd',
      glass:'#d9eef3',metal:'#adbdc8',shade:'#718492',sampleX:-.99},
    cu:{x:CX,id:'copper',sign:'＋',symbol:'Cu',inky:'#9c624a',pale:'#f0e5d5',
      glass:'#409ee7',metal:'#cf7745',shade:'#91452c',sampleX:.99}
  };
  function create(canvas){return buildModel(canvas,null);}
  function buildInHall(T,parent){return buildModel(null,{T,parent});}
  function buildModel(canvas,host){
    const T=host?host.T:root.THREE,O=root.BuoyancyOrbit;
    if(!T||!root.document?.createElement||(!host&&(!O||!canvas))||(host&&!host.parent?.isObject3D))return null;
    let renderer=null,former;
    if(!host){
      try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe8f1e9,0);
      if(renderer.shadowMap)renderer.shadowMap.enabled=false;
      former=canvas.style?.background;
      if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 26%,#ffffff 0%,#f3fafa 60%,#e1eff2 100%)';
    }
    // The hall owns the actual renderer, world and eye. Only the original apparatus is mounted.
    const scene=host?new T.Group():new T.Scene(),camera=host?null:new T.OrthographicCamera(-1,1,1,-1,.027,132),assets=new Set();
    const keep=x=>{assets.add(x);return x;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const simple=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const polished=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,specular:'#c5d7c8',shininess:37,...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',num='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function art(w,h,draw){const c=root.document.createElement('canvas');c.width=w;c.height=h;if(draw)draw(c.getContext('2d'),w,h);return c;}
    function tex(w,h,draw){
      const a=keep(new T.CanvasTexture(art(w,h,draw)));a.colorSpace=T.SRGBColorSpace;
      a.minFilter=T.LinearFilter;a.generateMipmaps=false;a.anisotropy=Math.min(8,renderer?.capabilities?.getMaxAnisotropy?.()||1);return a;
    }
    function text(c,s,x,y,k,fg,max,f=cn){c.font='700 '+k+'px '+f;c.textBaseline='middle';c.textAlign='center';c.fillStyle=fg;c.fillText(s,x,y,max);}
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>art(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(8,0,w,h);g.addColorStop(0,'#fffceb');g.addColorStop(.37,'#d8ece3');
      g.addColorStop(.70,'#849f98');g.addColorStop(1,'#bdd2c9');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffff5';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(8+i*3,4,17,80);c.fillRect(72,13,10,60);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(c,r=.25,o={})=>polished(c,{envMap:studio,combine:T.MixOperation,reflectivity:r,...o});
    if(!host){
      scene.add(new T.HemisphereLight(0xfcfff4,0xbdd8cb,1.49));
      put(scene,new T.DirectionalLight(0xffe9cf,1.64),-10,20,13);
      put(scene,new T.DirectionalLight(0xd1f5f7,.78),10,7,-12);
    }
    const clear={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const glass=alloy('#bce3dc',.33,{...clear,opacity:.155,shininess:105}),
      glint=alloy('#8dc8bc',.39,{...clear,opacity:.68,shininess:126}),
      floorGlass=alloy('#a2cfc3',.31,{...clear,opacity:.196,shininess:102}),
      bridgeGlass=alloy('#6796cf',.178,{...clear,opacity:.51,shininess:111}),
      innerGlass=alloy('#c9e2d9',.21,{...clear,opacity:.275,shininess:89}),
      bridgeMedium=alloy('#dce4ff',.162,{...clear,opacity:.50,shininess:76}),
      porousCeramic=alloy('#fbebba',.20,{side:T.DoubleSide,shininess:52}),
      shell=alloy('#d7e6d7',.25),ice=alloy('#eeefdf',.28),green=alloy('#5a8277',.24),
      dark=alloy('#3c5d56',.22),steel=alloy('#abc4b7',.40),ochre=alloy('#b48251',.27),
      brass=alloy('#d6a873',.38),cer=alloy('#e2d6b9',.23),silk=alloy('#809c91',.18),
      jacket=alloy('#293f50',.16),grip=alloy('#ed710e',.09),bridgeGrip=alloy('#3871c8',.14);
    const cube=keep(new T.BoxGeometry()),plane=keep(new T.PlaneGeometry()),rad=keep(new T.CylinderGeometry(1,1,1,56)),
      tubeSide=keep(new T.CylinderGeometry(R,R,1,N,1,true)),liquidPlane=keep(new T.CircleGeometry(R,N)),
      sphere=keep(new T.SphereGeometry(1,21,14)),cone=keep(new T.ConeGeometry(1,1,26)),rings=new Map();
    function block(p,id,w,h,d,m,x,y,z=0){
      const n=mesh(p,cube,m,id,x,y,z);n.scale.set(w,h,d);return n;
    }
    function plaque(p,id,w,h,m,x,y,z=0){
      const n=mesh(p,plane,m,id,x,y,z);n.scale.set(w,h,1);return n;
    }
    function rod(p,id,r,h,m,x,y,z=0){
      const n=mesh(p,rad,m,id,x,y,z);n.scale.set(r,h,r);return n;
    }
    function ring(p,id,r,t,m,x,y,z=0){
      const key=r+':'+t;
      if(!rings.has(key))rings.set(key,keep(new T.TorusGeometry(r,t,11,N)));
      const n=mesh(p,rings.get(key),m,id,x,y,z);n.rotation.x=-H;return n;
    }
    const vec=([x,y,z])=>new T.Vector3(x,y,z);
    const curve=points=>new T.CatmullRomCurve3(points.map(vec),false,'centripetal');
    const tube=(p,id,path,r,m,n=92,k=15)=>mesh(p,keep(new T.TubeGeometry(path,n,r,k,false)),m,id);
    function spindle(p,id,r,m,A,B){
      const a=vec(A),b=vec(B),d=b.clone().sub(a),n=rod(p,id,r,d.length(),m,0,0,0);
      n.position.copy(a).addScaledVector(d,.5);n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return n;
    }
    const lathe=profile=>keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),N));
    const rig=group(scene,'galvanic-cell-model'),liquids=group(rig,'uncovered-half-cells'),
      loop=group(rig,'independent-external-loop'),hybrid=group(rig,'independent-ion-bridge'),
      installed=group(hybrid,'salt-bridge-installed'),parked=group(hybrid,'salt-bridge-parked',0,BRIDGE_CROWN+STOW_DY,STOW_Z),
      retire=group(rig,'nonconducting-bridge-cradle'),ornament=group(rig,'readable-device-markings');
    const bg=tex(112,112,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(53,96,83,.29)');g.addColorStop(.60,'rgba(53,96,83,.13)');g.addColorStop(1,'rgba(53,96,83,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const shadeMat=simple('#fff',{map:bg,...clear}),shadows=[];
    // One continuous material boundary: keep the old calibrated floor,
    // inner radius and rolled mouth. The two old closed profiles overlapped
    // at the heel and left a narrow detached glass lip near the base.
    const cupProfile=[[0,FR-.292],[R-.043,FR-.292],[R+.027,FR-.278],
      [R+.103,FR-.247],[R+.145,FR-.152],[R+.145,LIP-.176],[R+.167,LIP-.111],
      [R+.138,LIP-.017],[R+.083,LIP+.027],[R+.028,LIP-.034],[R,LIP-.126],
      [R,FR+.086],[R,FR],[0,FR]];
    const wholeCup=new T.LatheGeometry(cupProfile.map(([r,y])=>new T.Vector2(r,y)),N);
    function cupPart(rows){
      // Share the exact vertices and normals of the parent skin at both
      // material seams. Neither region has a closing face through the other.
      const count=cupProfile.length,segments=wholeCup.parameters.segments,
        mapping=new Map(),part=new T.BufferGeometry(),indices=[];
      for(let j=0;j<=segments;j++)for(const row of rows)
        mapping.set(j*count+row,mapping.size);
      for(const [name,a] of Object.entries(wholeCup.attributes)){
        const values=new a.array.constructor(mapping.size*a.itemSize);
        for(const [source,target] of mapping)for(let k=0;k<a.itemSize;k++)
          values[target*a.itemSize+k]=a.array[source*a.itemSize+k];
        part.setAttribute(name,new T.BufferAttribute(values,a.itemSize,a.normalized));
      }
      const src=wholeCup.index.array;
      for(let i=0;i<src.length;i+=3){
        const a=mapping.get(src[i]),b=mapping.get(src[i+1]),c=mapping.get(src[i+2]);
        if(a!==undefined&&b!==undefined&&c!==undefined)indices.push(a,b,c);
      }
      part.setIndex(indices);
      part.parameters={segments,points:rows.map(i=>wholeCup.parameters.points[i])};
      return keep(part);
    }
    const bowl=cupPart([3,4,5,6,7,8,9,10,11,12]),bottom=cupPart([0,1,2,3,12,13]);
    wholeCup.dispose();
    // The rolled mouth and curved heel already belong to the closed cup.
    // Polish their real external/peripheral surfaces without embedding
    // another closed transparent solid. The lower coat follows the old
    // heel's meridian on the actual skin, including its narrow outer sole.
    for(const cupSurface of [glass,floorGlass]){
      cupSurface.customProgramCacheKey=()=> 'galvanic-single-cup-polish-v2';
      cupSurface.onBeforeCompile=shader=>{
        shader.uniforms.galvCupRadius={value:R};
        shader.uniforms.galvCupLipY={value:LIP-.037};
        shader.uniforms.galvCupHeelY={value:FR-.16};
        shader.uniforms.galvCupPolishAlpha={value:glint.opacity};
        shader.uniforms.galvCupPolishTint={value:glint.color};
        shader.vertexShader=shader.vertexShader
          .replace('#include <common>','#include <common>\nvarying vec3 vGalvCupPoint;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvGalvCupPoint = position;');
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <common>','#include <common>\nvarying vec3 vGalvCupPoint;\nuniform float galvCupRadius;\nuniform float galvCupLipY;\nuniform float galvCupHeelY;\nuniform float galvCupPolishAlpha;\nuniform vec3 galvCupPolishTint;')
          .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'
            +'float rimRadius = length(vGalvCupPoint.xz);\n'
            +'float lipPolish = 1.0-smoothstep(0.033,0.082,abs(vGalvCupPoint.y-galvCupLipY));\n'
            +'float heelDistance = length(vec2(rimRadius-(galvCupRadius+0.079),vGalvCupPoint.y-galvCupHeelY));\n'
            +'float heelPolish = (1.0-smoothstep(0.13,0.22,heelDistance))*smoothstep(galvCupRadius-0.20,galvCupRadius-0.08,rimRadius);\n'
            +'float coat = galvCupPolishAlpha * max(lipPolish,heelPolish);\n'
            +'if (coat > 0.0) {\n'
            +'  float combined = diffuseColor.a + coat*(1.0-diffuseColor.a);\n'
            +'  diffuseColor.rgb = mix(diffuseColor.rgb,galvCupPolishTint,coat/max(combined,0.000001));\n'
            +'  diffuseColor.a = combined;\n'
            +'}');
      };
    }
    const ids=new Map(),labels={};
    // Qualitative tint only, not a calibrated transmission or absorbance model.
    const copperPale=new T.Color('#d6e8f6'),copperDefault=new T.Color(kits.cu.glass),copperDeep=new T.Color('#1b60b8');
    const topPoint={zinc:null,copper:null};
    // An insulated clip has a genuine folded metal jaw on each exposed face.
    // Its toe grips the rolled electrode cap; its shoulder joins the lead jaw.
    const collectorProfile=new T.Shape();
    for(const [i,[z,y]] of [[.109,.285],[.184,.290],[.215,.263],[.215,-.076],
      [.181,-.137],[.060,-.137],[.060,-.076],[.137,-.063],
      [.143,-.045],[.143,.199],[.109,.227]].entries()){
      if(i===0)collectorProfile.moveTo(z,y);else collectorProfile.lineTo(z,y);
    }
    collectorProfile.closePath();
    const collector=keep(new T.ExtrudeGeometry(collectorProfile,{depth:.28,steps:1,
      bevelEnabled:true,bevelSize:.012,bevelThickness:.011,bevelSegments:2}));
    // Each electrode has a separate insulating rim clamp. A flexible wire
    // remains an electrical connection, not a load-bearing hanger. The two
    // removable half-cell assemblies share neither a bar nor a contact.
    const dryCeramic=polished('#e5e9d8',{shininess:36,specular:'#b3beb3'}),
      seatLiner=polished('#526f66',{shininess:12,specular:'#71867a'});
    const clampGeometries=new Map();
    function mouldedStrip(parent,id,w,h,d,mat,x,y,z,rad){
      const key=[w,h,d,rad].join(':');
      if(!clampGeometries.has(key)){
        const path=new T.Shape(),l=-w/2,r=w/2,b=-h/2,t=h/2,k=Math.min(rad,w*.24,h*.24);
        path.moveTo(l+k,b);path.lineTo(r-k,b);path.quadraticCurveTo(r,b,r,b+k);path.lineTo(r,t-k);
        path.quadraticCurveTo(r,t,r-k,t);path.lineTo(l+k,t);path.quadraticCurveTo(l,t,l,t-k);
        path.lineTo(l,b+k);path.quadraticCurveTo(l,b,l+k,b);
        const geo=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:false,curveSegments:3});
        geo.translate(0,0,-d/2);clampGeometries.set(key,keep(geo));
      }
      return mesh(parent,clampGeometries.get(key),mat,id,x,y,z);
    }
    const seatRise=.148,cutStep=TAU/N,seatSegment=11,crownR=R+.083,
      sideRailX=crownR*Math.sin(seatSegment*cutStep),rimZ=crownR*Math.cos(seatSegment*cutStep);
    // The lower face follows four of the ORIGINAL vessel facets and both
    // slopes of the rolled glass. It is closed at both ends; no floating
    // box resting on one vertex and no solid ring driven through the glass.
    function lipSeat(center){
      const u=[[R-.024,-.078],[R+.010,-.078],[R+.028,-.034],[R+.083,.027],
        [R+.138,-.017],[R+.163,-.090],[R+.188,-.090],[R+.188,seatRise-.016],
        [R+.171,seatRise],[R-.008,seatRise],[R-.024,seatRise-.016]];
      const start=center-2,steps=4,points=[],tri=(a,b,c)=>points.push(...a,...b,...c),
        pos=(j,k)=>{const [r,y]=u[j],a=(start+k)*cutStep;return [r*Math.sin(a),LIP+y,r*Math.cos(a)];};
      for(let k=0;k<steps;k++)for(let j=0;j<u.length;j++){
        const n=(j+1)%u.length;tri(pos(j,k),pos(j,k+1),pos(n,k+1));tri(pos(j,k),pos(n,k+1),pos(n,k));
      }
      for(let [a,b,c] of T.ShapeUtils.triangulateShape(u.map(([x,y])=>new T.Vector2(x,y)),[])){
        if((u[b][0]-u[a][0])*(u[c][1]-u[a][1])-(u[b][1]-u[a][1])*(u[c][0]-u[a][0])<0)[b,c]=[c,b];
        tri(pos(a,0),pos(b,0),pos(c,0));tri(pos(a,steps),pos(c,steps),pos(b,steps));
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.computeVertexNormals();g.computeBoundingSphere();return keep(g);
    }
    function supportElectrode(work,cfg){
      const id=cfg.id,s=cfg.sampleX<0?-1:1,x=Math.abs(cfg.sampleX),z=-.197,
        g=group(work,'electrode-rim-holder-'+id),y=LIP+seatRise+.086;
      g.userData={mechanicalSupportOnly:true,insulating:true};
      for(const [name,index] of [['front',s*seatSegment],['rear',N/2-s*seatSegment]])
        mesh(g,lipSeat(index),seatLiner,'rim-liner-'+name+'-'+id);
      mouldedStrip(g,'dielectric-rim-beam-'+id,.218,.185,2*(rimZ+.215),dryCeramic,s*sideRailX,y,0,.034);
      const tip=x+.360,far=sideRailX+.071,span=far-tip;
      for(const f of [-1,1]){
        const face=f>0?'front':'rear';
        mouldedStrip(g,'dielectric-jaw-'+id+'-'+face,span,.228,.146,dryCeramic,s*(tip+span/2),y+.032,z+f*.215,.043);
        // The feet touch the two original brushed faces; no jaw passes through
        // the plate. A third insulating pad bears against its bare metal edge.
        mouldedStrip(g,'electrode-face-pad-'+id+'-'+face,.228,.158,.076,seatLiner,s*(tip+.136),y+.037,z+f*.132,.022);
      }
      const edge=x+.660,end=sideRailX-.058;
      mouldedStrip(g,'electrode-edge-pad-'+id,end-edge,.166,.174,seatLiner,s*(edge+end)/2,y+.026,z,.015);
    }
    // A glass cup sits on an open peripheral ledge, not inside a metal torus.
    // Shared 104-sector profiles register with the real glass heel. The
    // lower ledge carries only its outer flat band; the lip locates the
    // vertical wall. Polished layers meet face-to-face without sharing volume.
    const shoeTop=.243+.055/2,glassFloor=FR-.292;
    const cradlePieces=[
      [green,[[-.245,shoeTop+.027],[-.225,shoeTop+.007],[-.199,shoeTop],[.176,shoeTop],
        [.211,shoeTop+.009],[.231,shoeTop+.034],[.239,.398],[.225,.423],[.205,.438],[.166,.438],
        [.157,.420],[.151,.391],[.135,.368],[.089,.345],[.027,.327],[-.041,.327],
        [-.069,glassFloor],[-.22,glassFloor],[-.245,.327]]],
      [steel,[[.170,.438],[.205,.438],[.218,.445],[.228,.454],[.228,.495],[.216,.509],
        [.202,.512],[.173,.512],[.163,.505],[.160,.461]]],
      [glint,[[.170,.512],[.202,.512],[.215,.523],[.222,.537],[.220,.558],[.204,.578],
        [.176,.585],[.157,.579],[.145,.565],[.145,.539],[.153,.520]]]
    ].map(([material,path])=>({material,geo:lathe([...path,path[0]].map(([r,y])=>[R+r,y]))}));
    // Both surfaces belong to the original solid electrode, not a pair
    // of floating artwork planes. Its 24 stock vertices and triangles
    // remain the same; only the actual per-face UVs select the finish.
    const electrodeStock=keep(cube.clone()),electrodeUv=electrodeStock.attributes.uv,electrodeNormal=electrodeStock.attributes.normal;
    for(let i=0;i<electrodeUv.count;i++){
      if(Math.abs(electrodeNormal.getZ(i))>.99)
        electrodeUv.setXY(i,(4+236*electrodeUv.getX(i))/256,(4+504*electrodeUv.getY(i))/512);
      else electrodeUv.setXY(i,.984,.5);
    }
    electrodeUv.needsUpdate=true;
    for(const cfg of Object.values(kits)){
      const k=cfg.id,work=group(liquids,k+'-cell',cfg.x),support=group(work,k+'-open-cradle'),
        beaker=group(work,k+'-beaker'),
        fluid=group(work,k+'-electrolyte'),plate=group(work,'electrode-'+k,cfg.sampleX,0,-.197);
      const sh=plaque(work,'subtle-shadow',7.83,7.27,shadeMat,0,-.42,0);sh.rotation.x=-H;sh.renderOrder=-20;shadows.push(sh);
      for(const {geo,material} of cradlePieces)mesh(support,geo,material,'open-glass-cradle');
      for(let i=0;i<3;i++){
        const a=i*TAU/3+.3,foot=group(support,'nonoccluding-foot',Math.cos(a)*3.14,0,Math.sin(a)*3.14);
        foot.rotation.y=-a;
        block(foot,'rubber-stage-stand',1.38,.160,.77,dark,.31,-.17);
        // The native table is at the original parking-foot datum, y=-.36.
        // Keep this shoe and the standalone apparatus unchanged; carry its
        // existing sole to the same actual table with a rubber lower layer.
        if(host)block(foot,'native-cup-floor-sole',1.38,.110,.77,dark,.31,-.305);
        block(foot,'porcelain-pad',1.18,.329,.74,ice,.30,.065);
        block(foot,'perimeter-trim',.89,.055,.588,shell,.26,.243);
        cylinderBadge(foot);
      }
      function cylinderBadge(f){rod(f,'small-fastener',.096,.061,steel,.53,.26);block(f,'fastener-cut',.110,.012,.024,green,.53,.30);}
      supportElectrode(work,cfg);
      mesh(beaker,bowl,glass,'glass-wall-'+k).renderOrder=13;
      mesh(beaker,bottom,floorGlass,'clear-bottom-'+k).renderOrder=11;
      const film=alloy(cfg.glass,.183,{...clear,opacity:.292,shininess:84}),
        ftop=alloy(cfg.glass,.195,{...clear,opacity:.51,shininess:111}),
        levelInk=simple(k==='zinc'?'#599e94':'#5599af',{...clear,opacity:.72});
      const body=mesh(fluid,tubeSide,film,'solution-column-'+k,0,(FR+LIQ)*.5);body.scale.y=LIQ-FR;body.renderOrder=3;
      const surface=mesh(fluid,liquidPlane,ftop,'solution-plane-'+k,0,LIQ);surface.rotation.x=-H;surface.renderOrder=7;
      const lo=mesh(fluid,liquidPlane,film,'solution-bottom-'+k,0,FR);lo.rotation.x=-H;lo.renderOrder=3;
      ring(fluid,'solution-meniscus-'+k,R-.019,.016,levelInk,0,LIQ).renderOrder=9;
      fluid.userData={sameFixedHeight:LIQ,notAConcentrationMeter:true};
      // A drawn central highlight makes a planar sheet read as a round
      // rod. Keep the original Zn/Cu diffuse colors; subtle longitudinal
      // brush variation is surface finish, not simulated corrosion.
      const finish=tex(256,512,(c,w,h)=>{
        const rgb=[1,3,5].map(i=>parseInt(cfg.metal.slice(i,i+2),16));
        const data=c.createImageData(w,h),hash=(x,y)=>{
          let a=Math.imul(x+173,1597334677)^Math.imul(y+97,3812015801);
          a^=a>>>13;a=Math.imul(a,1274126177);return ((a^a>>>16)>>>0)/4294967295;
        };
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const i=(y*w+x)*4,face=x<244,
            v=face?5.2*(hash(x,0)-.5)+1.8*Math.sin(x*.21+y*.009)+1.4*(hash(x,y)-.5):0;
          for(let j=0;j<3;j++)data.data[i+j]=Math.round(Math.max(0,Math.min(255,rgb[j]+v)));
          data.data[i+3]=255;
        }
        c.putImageData(data,0,0);
      });
      const metalMat=alloy('#fff',k==='zinc'?.31:.25,{shininess:61,map:finish}),edgeMat=alloy(cfg.shade,.29);
      const bodyPlate=block(plate,'physical-plate-'+k,1.32,6.36,.181,metalMat,0,4.86,0);
      bodyPlate.geometry=electrodeStock;
      block(plate,'metal-cap-rolled-end',1.362,.120,.212,edgeMat,0,8.003);
      const raised=group(plate,k+'-wire-clamp',0,8.119,0);
      block(raised,'wire-clamp-insulator',.622,.316,.343,cfg.id==='zinc'?green:ochre,0,.104);
      block(raised,'conducting-jaw',.556,.187,.334,brass,0,.268);
      rod(raised,'fastener-cap',.106,.061,steel,0,.386);
      // The sleeved cable centerline terminates inside the same metal seat,
      // not just beyond the cap of the bare terminal.
      rod(raised,'lead-mechanical-seat',.16,.210,brass,0,.430,-.042);
      for(const side of [-1,1]){
        const fork=mesh(raised,collector,brass,'conductive-collector-'+(side>0?'front':'rear'),side*.14,0,0);
        fork.rotation.y=-side*H;
      }
      const mini=tex(355,134,(c,w,h)=>{
        c.fillStyle=cfg.pale;c.fillRect(0,0,w,h);c.strokeStyle='#8eada0';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
        text(c,cfg.symbol,w*.30,h*.53,77,cfg.inky,149,num);text(c,cfg.sign,w*.714,h*.56,71,cfg.inky,121);
      });
      const m=simple('#fff',{map:mini});
      for(const s of [-1,1]){
        block(plate,'electrode-label-rivet-bed',1.257,.66,.050,shell,0,7.58,s*.112);
        const n=plaque(plate,'electrode-label-'+k,1.21,.55,m,0,7.577,s*.147);if(s<0)n.rotation.y=PI;
      }
      topPoint[k]=[cfg.x+cfg.sampleX,ELECTRODE_TOP+.475,-.240];
      plate.userData={element:cfg.symbol,polarity:k==='zinc'?'negative':'positive',
        substrateUnchangingModel:true,electrolyteVolumeNotFromPalette:true};
      ids.set(k,{work,plate,fluid,solutionInk:[film,ftop]});
      const spriteTex=tex(416,139,(c,w,h)=>{
        c.fillStyle='#f9faee';c.fillRect(0,0,w,h);c.strokeStyle='#a0bdb1';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
        c.fillStyle=cfg.pale;c.fillRect(9,9,113,h-18);
        text(c,cfg.symbol,64,h*.53,67,cfg.inky,103,num);
        text(c,k==='zinc'?'锌 · 负极':'铜 · 正极',265,h*.53,51,cfg.inky,258);
      });
      const sprite=put(ornament,new T.Sprite(keep(new T.SpriteMaterial({map:spriteTex,transparent:true,depthWrite:false,depthTest:false}))));
      sprite.name='caption-'+k;sprite.renderOrder=108;sprite.userData={role:plate.userData.polarity,element:cfg.symbol};
      labels[k]=sprite;
    }

    // External wire sleeves terminate at independent contacts; only a visible
    // moving conductor can close the physical gap between them.
    const A=[AP,Y_SWITCH,Z_SWITCH],B=[BP,Y_SWITCH,Z_SWITCH],L=topPoint.zinc,C=topPoint.copper;
    const leftCurve=curve([L,[L[0],8.97,-.46],[-5.84,9.66,-1.18],[-5.42,10.49,-2.14],
      [-4.07,Y_SWITCH,Z_SWITCH],[-2.51,Y_SWITCH,Z_SWITCH],[-1.37,Y_SWITCH,Z_SWITCH],A]);
    const rightCurve=curve([B,[1.32,Y_SWITCH,Z_SWITCH],[2.16,Y_SWITCH,Z_SWITCH],[3.78,Y_SWITCH,Z_SWITCH],
      [5.28,10.48,-2.10],[5.81,9.68,-1.20],[C[0],8.99,-.47],C]);
    // The ideal path still reaches A and B. Only the visible insulating jackets
    // end on the outer faces of the two fixed terminal blocks.
    const lugFace=.340;
    // The insulated leads physically stop at two different socket bores.
    // Only the conceptual conduction path runs through the instrument.
    const loadX=2.87,loadHalf=.695;
    function crossing(path,x,lo,hi){
      for(let j=0;j<29;j++){const mid=(lo+hi)*.5;if(path.getPoint(mid).x<x)lo=mid;else hi=mid;}
      return(lo+hi)*.5;
    }
    const limits=[-1,1].map(side=>crossing(rightCurve,loadX+side*loadHalf+side*.145,0,3/7));
    function sectionOf(path,a,b){
      return new class extends T.Curve{
        getPoint(t,out=new T.Vector3()){return path.getPoint(a+(b-a)*t,out);}
      }();
    }
    tube(loop,'external-wire-from-zinc',sectionOf(leftCurve,0,crossing(leftCurve,AP-lugFace,6/7,1)),.112,jacket,100);
    tube(loop,'external-wire-to-load',sectionOf(rightCurve,crossing(rightCurve,BP+lugFace,0,1/7),limits[0]),.112,jacket,47);
    tube(loop,'external-wire-to-copper',sectionOf(rightCurve,limits[1],1),.112,jacket,86);
    const ePath=new T.CurvePath();
    ePath.add(leftCurve);ePath.add(new T.LineCurve3(vec(A),vec(B)));ePath.add(rightCurve);
    const directionGuide=group(loop,'electronic-route-zinc-to-copper');
    directionGuide.userData={path:ePath,nominalFrom:'Zn',nominalTo:'Cu',notConventionalCurrent:true};
    const switchBed=group(loop,'external-mechanical-switch',0,Y_SWITCH-.483,Z_SWITCH);
    block(switchBed,'molded-switch-porcelain',3.01,.238,1.30,ice,0,0);
    block(switchBed,'switch-edge',3.10,.085,1.41,green,0,-.162);
    block(switchBed,'switch-carved-track',2.28,.067,.412,silk,0,.134);
    // The ceramic feet carry the brass plinths, below the swept hinge.
    for(const x of [AP,BP])rod(switchBed,'switch-ceramic-standoff',.17,.140,ice,x,.179);
    const anchorSupport=group(loop,'open-switch-rear-support',0,0,-4.09);
    for(const x of [-2.24,2.24]){
      block(anchorSupport,'switch-support-foot',1.22,.23,1.26,ice,x,-.05);
      if(host)block(anchorSupport,'native-switch-floor-sole',1.22,.195,1.26,dark,x,-.2625);
      rod(anchorSupport,'switch-support-upright',.102,Y_SWITCH-.67,steel,x,(Y_SWITCH-.64)*.5);
      block(anchorSupport,'upper-support-chock',.52,.385,.473,green,x,Y_SWITCH-.588);
      spindle(anchorSupport,'switch-arch-connect',.071,steel,[x,Y_SWITCH-.61,0],[x*.643,Y_SWITCH-.60,1.615]);
    }
    const fixedLeft=rod(loop,'wire-fixed-zinc-terminal',.266,.082,brass,AP,Y_SWITCH-.193,Z_SWITCH),
      fixedRight=rod(loop,'wire-receiving-contact',.146,.0855,steel,BP,Y_SWITCH-.10925,Z_SWITCH);
    rod(loop,'stand-off-contact-gold',.271,.082,brass,BP,Y_SWITCH-.193,Z_SWITCH);
    for(const [x,sign] of [[AP,-1],[BP,1]]){
      mouldedStrip(loop,'switch-cable-lug',.18,.304,.264,brass,x+sign*(lugFace-.09),Y_SWITCH,Z_SWITCH,.024);
    }
    const blade=group(loop,'wire-moving-blade',AP,Y_SWITCH,Z_SWITCH);
    // A perforated eye rotates between two fixed cheeks. Their contact faces
    // are at z = ±.153; the pin passes through all three bores along Z.
    function pierced(shape,depth){
      const bore=new T.Path();bore.absarc(0,0,.058,0,TAU,true);shape.holes.push(bore);
      return keep(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:28}));
    }
    const cheek=new T.Shape(),eye=new T.Shape();
    cheek.absarc(0,0,.132,0,PI,false);cheek.lineTo(-.132,-.152);cheek.lineTo(.132,-.152);cheek.closePath();
    eye.absarc(0,0,.114,H,3*H,false);eye.lineTo(.05,-.114);eye.lineTo(.168,-.0665);
    eye.lineTo(.168,.0665);eye.lineTo(.05,.114);eye.closePath();
    const ear=pierced(cheek,.059),washer=lathe([[.058,.212],[.096,.212],[.096,.231],[.085,.242],[.058,.242],[.058,.212]]);
    for(const side of [-1,1]){
      const face=side>0?'front':'rear';
      mesh(loop,ear,brass,'switch-hinge-cheek-'+face,AP,Y_SWITCH,Z_SWITCH+(side>0 ? .153 : -.212));
      mesh(loop,washer,green,'switch-hinge-keeper-'+face,AP,Y_SWITCH,Z_SWITCH).rotation.x=side*H;
    }
    spindle(loop,'switch-hinge-pin',.057,steel,[AP,Y_SWITCH,Z_SWITCH-.246],[AP,Y_SWITCH,Z_SWITCH+.246]);
    const pivotEye=mesh(blade,pierced(eye,.306),brass,'switch-moving-eye',0,0,-.153);
    // Close the silver toe flush against the fixed pad at -0.0665.
    const end=BP-AP-.1515;
    block(blade,'external-switch-metal-lever',end-.168,.133,.306,brass,(end+.168)*.5,0,0);
    block(blade,'reinforced-switch-tip',.277,.133,.250,steel,(BP-AP)-.013,0,0);
    const moving=group(blade,'wire-moving-contact',BP-AP,0,0);
    // The orange grip is on the moving lever, not the pivot: room to actually tap it.
    if(host){
      block(blade,'soft-switch-lift-tab',.795,.448,.603,grip,1.07,.204,0);
      for(const x of [.85,1.07,1.29])block(blade,'switch-grip-hatching',.063,.038,.45,ice,x,.438,0);
    }else{
      // One closed moulded insulator with real rounded edges on all six
      // sides. The modest outer allowance keeps the entire old grip
      // inside it, including the thumb contact on its former corners.
      // The same metal lever, hinge, free contact and opening angle remain.
      function mouldedGrip(w,h,d,r){
        // Span each flat midsection without splitting it at the grip axis.
        // A ray along a redundant centre seam can pass through both faces.
        const g=keep(new T.BoxGeometry(w,h,d,7,7,7)),dim=[w,h,d],
          pos=g.attributes.position,norm=g.attributes.normal,p=new T.Vector3(),seat=new T.Vector3();
        const stations=dim.map(v=>{const a=v*.5;return [-a,-a+.35*r,-a+.70*r,-a+r,a-r,a-.70*r,a-.35*r,a];});
        for(let i=0;i<pos.count;i++){
          p.fromBufferAttribute(pos,i);
          for(let j=0;j<3;j++){
            const v=stations[j][Math.round((p.getComponent(j)/dim[j]+.5)*7)];
            p.setComponent(j,v);seat.setComponent(j,Math.max(-dim[j]*.5+r,Math.min(dim[j]*.5-r,v)));
          }
          p.sub(seat).normalize();norm.setXYZ(i,p.x,p.y,p.z);p.multiplyScalar(r).add(seat);pos.setXYZ(i,p.x,p.y,p.z);
        }
        return g;
      }
      grip.shininess=24;grip.reflectivity=.06;
      mesh(blade,mouldedGrip(.901,.554,.709,.108),grip,'soft-switch-lift-tab',1.07,.204,0);
      // The three old visual grip ridges are still solid and seated on
      // the same moving orange body, now with eased edges of their own.
      const ridge=mouldedGrip(.063,.038,.45,.008);
      for(const x of [.85,1.07,1.29])mesh(blade,ridge,ice,'switch-grip-hatching',x,.491,0);
    }
    const loadBlock=group(loop,'variable-external-load',loadX,Y_SWITCH,Z_SWITCH);
    // Keep the existing inline contacts and upper face. Deepen only the
    // insulated body downwards so both classroom-facing walls can carry
    // the same physical resistance reading; the upper legend still works from above.
    const loadHeight=.925,loadMid=.269-loadHeight/2,loadDepth=.662;
    block(loadBlock,'round-bodied-insulated-limiter',1.39,loadHeight,loadDepth,green,0,loadMid,0);
    const loadLabel=tex(455,138),sideReading=tex(454,242);
    const p=plaque(loadBlock,'load-value-plate',1.281,.377,simple('#fff',{map:loadLabel}),0,.273,0);p.rotation.x=-H;
    const sideInk=simple('#fff',{map:sideReading});
    for(const [side,sign] of [['front',1],['rear',-1]]){
      const face=plaque(loadBlock,'load-value-face-'+side,1.287,.803,sideInk,0,loadMid,sign*(loadDepth/2+.002));
      if(sign<0)face.rotation.y=PI;
      face.userData.notHardware=true; // the opaque load body, not its ink, is a real blocker
    }
    for(const x of [-.481,.481])rod(loadBlock,'external-load-clasp',.067,.049,steel,x,.292);
    const testLugs={};
    for(const [i,sign,key] of [[0,-1,'in'],[1,1,'out']]){
      const bore=rightCurve.getPoint(limits[i]),center=v=>[v.x-loadX,v.y-Y_SWITCH,v.z-Z_SWITCH];
      const along=rightCurve.getTangent(limits[i]).multiplyScalar(sign);
      const point=d=>center(bore.clone().addScaledVector(along,d));
      testLugs[key]=point(-.142);
      // Separate inset metal lugs; each rubber jacket is relieved before
      // the insulating housing, not a visible straight bypass through it.
      spindle(loadBlock,'external-load-terminal-'+key,.099,brass,point(-.194),point(.040));
      const sleeve=(name,co,inside,outside,min,max)=>{
        const g=lathe([[inside,min],[outside-.009,min],[outside,min+.009],
          [outside,max-.009],[outside-.009,max],[inside,max],[inside,min]]);
        const n=mesh(loadBlock,g,co,'external-load-'+name+'-'+key,...point(0));
        n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),along);
      };
      sleeve('collar',cer,.104,.156,-.187,-.077);
      sleeve('shoulder',dark,.115,.136,-.025,.050);
      sleeve('strain-relief',jacket,.115,.129,.035,.129);
      for(const d of [.064,.116])sleeve('relief-ridge',jacket,.128,.139,d-.012,d+.012);
      const socket=group(loadBlock,'external-load-bore-'+key,...point(0));
      socket.userData={side:key,insulatedJacketEnds:true};
    }
    // An insulated keybed is seated in the back shoulder of the same load.
    // Its two detents change the existing resistor model by 1 Ω; neither is
    // a contact to the external lead, a new current path, or a screen button.
    // A real insulating cantilever takes the finger load back to the existing
    // switch stand. The flexible leads and the two electrical sockets stay free.
    const loadFoot=loadMid-loadHeight*.5+Y_SWITCH,backZ=Z_SWITCH-anchorSupport.position.z,
      deltaX=loadX-2.24,rest=group(anchorSupport,'dry-load-key-bracket');
    const carrier=block(rest,'nonconducting-cantilever',.304,.180,Math.hypot(deltaX,backZ)+.080,
      dryCeramic,(2.24+loadX)*.5,loadFoot-.124,backZ*.5);
    carrier.rotation.y=Math.atan2(deltaX,backZ);
    block(rest,'resistor-undercase-seat',.992,.105,.494,seatLiner,loadX,loadFoot-.050,backZ);
    spindle(rest,'dry-load-brace',.076,dryCeramic,[2.24,loadFoot-.571,0],
      [loadX-.057,loadFoot-.167,backZ-.126]);
    const loadPod=group(loadBlock,'resistor-adjustment-keybed',0,.510,-.68);
    loadPod.rotation.x=.64;
    // True recesses use the original rounded XY casing profile, with the
    // wet-free openings cut only through the central Z band. The uncut
    // end cheeks close each cavity fore and aft, and the solid floor
    // meets the depressed cap instead of intersecting its travel.
    const recessWidth=.820,recessDepth=.734;
    function keyRecess(parent,id,w,h,d,mat,y,centres,floor){
      const l=-w/2,r=w/2,b=-h/2,t=h/2,k=Math.min(.065,w*.24,h*.24),
        openings=centres.map(x=>[x-recessWidth/2,x+recessWidth/2]).sort((a,b)=>a[0]-b[0]),pieces=[];
      function profile(lo,hi,cut=[]){
        const left=lo===l,right=hi===r,p=new T.Shape(),kl=left?k:0,kr=right?k:0;
        p.moveTo(lo+kl,b);p.lineTo(hi-kr,b);
        if(right)p.quadraticCurveTo(hi,b,hi,b+kr);
        p.lineTo(hi,t-kr);
        if(right)p.quadraticCurveTo(hi,t,hi-kr,t);
        for(const [x0,x1] of cut.slice().reverse()){
          p.lineTo(x1,t);p.lineTo(x1,floor);p.lineTo(x0,floor);p.lineTo(x0,t);
        }
        p.lineTo(lo+kl,t);
        if(left)p.quadraticCurveTo(lo,t,lo,t-kl);
        p.lineTo(lo,b+kl);
        if(left)p.quadraticCurveTo(lo,b,lo+kl,b);
        p.closePath();return p;
      }
      function extrude(p,depth,z){
        const g=new T.ExtrudeGeometry(p,{depth,bevelEnabled:false,curveSegments:3});
        g.translate(0,0,z);pieces.push(g);
      }
      // Preserve both original external end faces; these cheeks also form
      // the real two side walls of each opening.
      const full=profile(l,r),cheek=(d-recessDepth)*.5;
      extrude(full,cheek,-d*.5);extrude(full,cheek,recessDepth*.5);
      if(floor>b)extrude(profile(l,r,openings),recessDepth,-recessDepth*.5);
      else{
        // The separate dark trim is an actual through-frame, not another
        // puck laid above the casing opening.
        let x=l;
        for(const [a,b] of openings){extrude(profile(x,a),recessDepth,-recessDepth*.5);x=b;}
        extrude(profile(x,r),recessDepth,-recessDepth*.5);
      }
      const g=keep(new T.BufferGeometry());
      for(const key of ['position','normal','uv']){
        const values=pieces.map(p=>p.getAttribute(key)),size=values[0].itemSize,
          data=new Float32Array(values.reduce((n,v)=>n+v.array.length,0));
        let off=0;for(const v of values){data.set(v.array,off);off+=v.array.length;}
        g.setAttribute(key,new T.BufferAttribute(data,size));
      }
      pieces.forEach(p=>p.dispose());return mesh(parent,g,mat,id,0,y,0);
    }
    const depressedBottom=.071-.022+.043-.136/2;
    keyRecess(loadPod,'insulated-keybed-shell',1.97,.146,1.17,green,0,[-.484,.484],depressedBottom);
    const loadKeys=new Map();
    for(const [id,step,x] of [['load-less',-1,-.484],['load-more',1,.484]]){
      const well=group(loadPod,'key-seat-'+id,x,.071,0);
      keyRecess(well,'key-well-'+id,.885,.048,.803,dark,.004,[0],-.048/2);
      const key=group(well,'resistor-key-'+id,0,.034,0);
      mouldedStrip(key,'insulating-cap-'+id,.810,.136,.724,ice,0,.043,0,.06);
      const mark=tex(192,112,(c,w,h)=>{
        c.fillStyle='#eff3e6';c.fillRect(0,0,w,h);
        c.strokeStyle='#a4b4a5';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
        text(c,step<0?'−1 Ω':'+1 Ω',w*.5,h*.54,78,'#284e45',w*.90,num);
      });
      const ink=simple('#fff',{map:mark}),face=plaque(key,'key-legend-'+id,.775,.684,ink,0,.1125,0);
      face.rotation.x=-H;
      loadKeys.set(key,{id,step,ink});
    }
    function loadLimit(q,id){
      const exact=q?.paramsExact?.load??String(q?.params?.load);
      return (id==='load-less'&&exact==='1')||(id==='load-more'&&exact==='30');
    }
    let requestedKey=null,paintedKey=null,finishedLoad=null;
    function showKeyPress(id){
      requestedKey=id==='load-less'||id==='load-more'?id:null;
    }
    let oldLoad='';
    function paintLoad(q){
      const rounded=String(Number(q.params.load.toFixed(4))),exact=q.paramsExact?.load??String(q.params.load);
      // The physical +/- keys use the exact model endpoints. A four-place
      // display must not announce a reached endpoint until it really is one.
      // Preserve the ordinary compact instrument text at other loads.
      const shown=rounded==='1'&&exact!=='1'?'>1':rounded==='30'&&exact!=='30'?'<30':rounded;
      const s=shown+' Ω';
      if(s===oldLoad)return;
      oldLoad=s;
      const im=loadLabel.image,c=im.getContext('2d'),w=im.width,h=im.height;
      c.fillStyle='#eaf1e5';c.fillRect(0,0,w,h);c.strokeStyle='#98b4a8';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
      // Keep both existing texts clear of the fixed end clasps and the
      // raised rear controls in the uncut centre of the original plaque.
      text(c,'外载',w*.5,h*.33,54,'#58786d',167);
      text(c,s,w*.5,h*.785,76,'#315b54',224,num);loadLabel.needsUpdate=true;
      const imSide=sideReading.image,g=imSide.getContext('2d'),ww=imSide.width,hh=imSide.height;
      g.fillStyle='#eef4e8';g.fillRect(0,0,ww,hh);g.strokeStyle='#89a69a';g.lineWidth=7;g.strokeRect(4,4,ww-8,hh-8);
      text(g,s,ww*.5,hh*.53,218,'#26483f',ww-36,num);sideReading.needsUpdate=true;
    }

    // A removable, ideal differential teaching meter across the existing load.
    // No new source or conductive branch is added to the electrochemical solver.
    // Its two take-offs physically meet the actual left and right metal lugs.
    let meterBits=null,applyMeter=null,meterSide=null;
    const probeMeshes=[],probeKind=new Map();
    function buildMeter(){
    const probePins=new Map(),probeShapes=new Map();
    meterBits=group(loadBlock,'load-voltage-probe-observation');
    const redGrip=polished('#bb4035'),comGrip=polished('#36474a'),probeLight=alloy('#e1e4dc',.36);
    meterBits.visible=false;
    const display=tex(768,274),displayInk=simple('#fff',{map:display});
    const caseX=0,caseY=2.24,caseZ=.20;
    // Two real insulated stanchions carry the teaching meter above the
    // load, clear of the real foreground salt bridge. No flexible cord bears its weight.
    // A narrow fluted center truss keeps both original ±1 Ω keys exposed.
    for(const x of [-.043,.043]){
      const foot=.250,head=caseY-.465;block(meterBits,'meter-rigid-strap',.059,head-foot,.169,green,x,(head+foot)*.5,.246);
      block(meterBits,'meter-strap-hook',.072,.090,.182,dark,x,.271,.244);
      rod(meterBits,'meter-strap-stop',.021,.036,steel,x,.324,.245);
    }
    block(meterBits,'meter-stand-upper-crosshead',1.34,.090,.163,green,0,caseY-.485,.254);
    const caseG=group(meterBits,'voltmeter-case',caseX,caseY,caseZ);
    mouldedStrip(caseG,'voltmeter-bumper',2.36,1.03,.48,green,0,0,0,.13);
    // A real recessed screen assembly on the existing bumper. The old
    // dark slab intersected the solid case and stood above it. Leave the
    // original signed display plane, its markings and both input sockets
    // exactly where they were; seat its back on the actual case front.
    function displayProfile(p,w,h,r,y){
      const l=-w*.5,h0=y-h*.5,h1=y+h*.5;
      p.moveTo(l+r,h0);p.lineTo(-l-r,h0);p.quadraticCurveTo(-l,h0,-l,h0+r);
      p.lineTo(-l,h1-r);p.quadraticCurveTo(-l,h1,-l-r,h1);
      p.lineTo(l+r,h1);p.quadraticCurveTo(l,h1,l,h1-r);
      p.lineTo(l,h0+r);p.quadraticCurveTo(l,h0,l+r,h0);p.closePath();return p;
    }
    const screenLip=displayProfile(new T.Shape(),2.11,.715,.080,.060);
    screenLip.holes.push(displayProfile(new T.Path(),1.99,.650,.050,.064));
    const screenBezel=keep(new T.ExtrudeGeometry(screenLip,{depth:.054,bevelEnabled:true,
      bevelSize:.008,bevelThickness:.008,bevelSegments:2,curveSegments:8,steps:1}));
    mesh(caseG,screenBezel,green,'voltmeter-screen-protection-bezel',0,0,.248);
    mouldedStrip(caseG,'voltmeter-lcd-recess',1.97,.626,.050,dark,0,.064,.265,.039);
    const lcd=plaque(caseG,'voltmeter-differential-lcd',1.88,.600,displayInk,0,.064,.291);
    const labelTex=(word,ink)=>simple('#fff',{map:tex(160,102,(c,w,h)=>{
      c.fillStyle='#f1f2e6';c.fillRect(0,0,w,h);text(c,word,w*.5,h*.53,74,ink,w-16,num);
    })});
    const legends={red:labelTex('V','#993a2d'),com:labelTex('COM','#283d3d')};
    for(const [type,x,ink]of [['red',.81,redGrip],['com',-.81,comGrip]]){
      const b=group(caseG,'voltmeter-input-'+type,x,-.35,0);
      // This visible plug seats in a real blind opening, not in a full
      // solid cylinder. The original colored pin, case and cable remain in
      // their authored positions; only the insulating socket is relieved.
      const receptacle=mesh(b,lathe([[0,.16],[.10,.16],[.10,.33],[.075,.33],
        [.0705,.324],[.0705,.28],[0,.28]]),dark,'meter-input-bushing-'+type);
      receptacle.rotation.x=H;
      spindle(b,'meter-input-plug-'+type,.068,ink,[0,0,.28],[0,0,.44]);
      plaque(caseG,'voltmeter-input-legend-'+type,.39,.174,legends[type],x*.56,-.400,.255);
    }
    const seats={};
    for(const [id,key] of [['zn','in'],['cu','out']]){
      const [x,y,z]=testLugs[key],sgn=Math.sign(x),ax=x+.045*sgn;
      const pG=group(meterBits,'measurement-socket-'+id);
      spindle(pG,'take-off-contact-'+id,.062,brass,[x,y,z],[ax,y,.386]);
      const mouth=mesh(pG,lathe([[.057,0],[.108,0],[.115,.011],[.115,.097],[.106,.107],[.057,.107],[.057,0]]),steel,'meter-test-jack-'+id,ax,y,.338);
      mouth.rotation.x=H; // actual 0.057 bore surrounds the 0.050 sliding metal plug.
      spindle(pG,'meter-spring-seat-'+id,.057,brass,[ax,y,.373],[ax,y,.396]);
      const wall=(id==='zn'?-1:1),holder=group(pG,'meter-contact-tag-'+id,ax+wall*.239,y+.330,.335);
      spindle(pG,'meter-tag-post-'+id,.047,shell,[ax,y+.07,.302],[ax+wall*.226,y+.250,.300]);
      block(holder,'meter-tag-support-'+id,.514,.202,.073,ice,0,0,0);
      plaque(holder,'meter-side-label-'+id,.488,.182,labelTex(id==='zn'?'Zn':'Cu','#284d48'),0,0,.038);
      const a=[ax,y,.436];seats[id]=a;probePins.set(pG,'probe-'+id);
    }
    // Keep every authored tube ring and its visible route. Complete only
    // the short hidden end joins into the existing grip and case plug. An
    // oblique open ring could otherwise leave a visible cut-off notch at
    // the end face when the teacher turns this virtual instrument around.
    function sealLead(geo,intoGrip,intoCase){
      const {tubularSegments:N,radialSegments:M,path}=geo.parameters,
        P=geo.attributes.position,normal=geo.attributes.normal,uv=geo.attributes.uv,
        xyz=Array.from(P.array),nor=Array.from(normal.array),tex=Array.from(uv.array),idx=Array.from(geo.index.array);
      for(const [row,shift,start] of [[0,intoGrip,true],[N,intoCase,false]]){
        const old=row*(M+1),ring=xyz.length/3,end=ring+M+1,
          face=path.getTangentAt(start?0:1).multiplyScalar(start?-1:1),center=path.getPointAt(start?0:1).add(shift);
        for(let i=0;i<=M;i++){
          const k=old+i;xyz.push(P.getX(k)+shift.x,P.getY(k)+shift.y,P.getZ(k)+shift.z);
          nor.push(normal.getX(k),normal.getY(k),normal.getZ(k));tex.push(uv.getX(k),uv.getY(k));
        }
        for(let i=0;i<M;i++){
          const a=old+i,b=ring+i;
          if(start)idx.push(b,a,b+1,a,a+1,b+1);else idx.push(a,b,a+1,b,b+1,a+1);
        }
        // A separate flat cap avoids disturbing the original smooth normals.
        for(let i=0;i<=M;i++){
          const j=(ring+i)*3;xyz.push(xyz[j],xyz[j+1],xyz[j+2]);nor.push(face.x,face.y,face.z);
          const a=i*TAU/M;tex.push(.5+.5*Math.cos(a),.5+.5*Math.sin(a));
        }
        const tip=xyz.length/3;xyz.push(center.x,center.y,center.z);nor.push(face.x,face.y,face.z);tex.push(.5,.5);
        for(let i=0;i<M;i++)if(start)idx.push(tip,end+i,end+i+1);else idx.push(tip,end+i+1,end+i);
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geo.setIndex(idx);
      geo.computeBoundingBox();geo.computeBoundingSphere();
    }
    // Two actual routings, exactly one visible: both insulated leads keep a
    // real metal tip against the same two take-offs. The crossed configuration
    // separates the cables in depth to avoid an implied electrical junction.
    for(const redAt of ['cu','zn']){
      const route=group(meterBits,'voltmeter-configuration-red-'+redAt);
      for(const [type,sgn,ink]of [['red',1,redGrip],['com',-1,comGrip]]){
        const id=type==='red'?redAt:(redAt==='cu'?'zn':'cu'),[x,y,z]=seats[id],side=Math.sign(x);
        const gripG=group(route,'voltmeter-probe-'+type+'-at-'+id);
        probePins.set(gripG,'probe-'+id);
        spindle(gripG,'voltmeter-contact-tip-'+type,.050,probeLight,[x,y,z-.050],[x,y,z+.12]);
        spindle(gripG,'voltmeter-finger-stop-'+type,.160,ink,[x,y,z+.084],[x,y,z+.18]);
        const grip=spindle(gripG,'voltmeter-insulated-grip-'+type,.121,ink,[x,y,z+.16],[x+side*.040,y-.03,z+.445]);
        for(const dd of [.226,.315])spindle(gripG,'voltmeter-grip-rib-'+type,.13,ink,[x+side*.016,y-.014,z+dd],[x+side*.019,y-.016,z+dd+.026]);
        const zz=redAt==='cu'?(type==='red'?1.18:1.05):(type==='red'?1.28:.89);
        const start=[x+side*.04,y-.03,z+.43],dest=[sgn*.81,caseY-.35,caseZ+.43];
        // Lead reversal crosses in a free band above the original adjustment
        // caps, not over the actual −1 Ω/+1 Ω ink or metal contacts.
        const pts=redAt==='cu'
          ?[start,[x+side*.24,.08,zz],[1.52*side,.47,zz],[1.58*side,1.06,zz],[1.40*sgn,1.55,zz-.03],[sgn*.91,caseY-.55,.85],dest]
          :[start,[x+side*.26,.08,zz],[1.43*side,.34,zz],[1.56*side,.80,zz],[1.51*side,1.23,zz],
            [1.12*side,1.455,zz],[.39*side,1.54,zz],[.64*sgn,1.55,zz],[1.41*sgn,1.57,zz-.05],[1.47*sgn,1.72,zz-.10],[sgn*.93,caseY-.505,.80],dest];
        const path=curve(pts);
        const lead=tube(route,'voltmeter-lead-'+type,path,.044,ink,68,10);
        // Both shift vectors stay inside the separately rendered connector
        // bodies; they do not reroute the visible lead or the model circuit.
        sealLead(lead.geometry,new T.Vector3(0,-.046,0).applyQuaternion(grip.quaternion),new T.Vector3(0,0,-.045));
        lead.userData.measurementLead={type,probeEndpoint:id,electrochemicalSolverUnchanged:true};
      }
      probeShapes.set(redAt,route);
    }
    meterBits.traverse(n=>{
      if(!n.isMesh)return;
      probeMeshes.push(n);
      for(let t=n;t;t=t.parent)if(probePins.has(t)){probeKind.set(n,probePins.get(t));break;}
    });
    let lcdKey='',meterValue=null;
    applyMeter=q=>{
      meterBits.visible=!!meterSide;
      for(const [k,o]of probeShapes)o.visible=k===meterSide;
      if(!meterSide)return;
      const src=q.readings?.loadVoltage;
      meterValue=q.conducting&&Number.isFinite(src)?(meterSide==='cu'?src:-src):null;
      const reading=meterValue===null?'—':(meterValue>=0?'+':'−')+Math.abs(meterValue).toFixed(3)+' V';
      lcd.userData={reading,signedVolts:meterValue,redAt:meterSide,blackAt:meterSide==='cu'?'zn':'cu',idealSteadyLoadOnly:true};
      if(lcdKey===reading)return;lcdKey=reading;
      const im=display.image,c=im.getContext('2d'),w=im.width,h=im.height;
      c.fillStyle='#dce8d9';c.fillRect(0,0,w,h);c.fillStyle='#c6d7c8';c.fillRect(0,0,w,5);
      text(c,'外载直流电压',w*.5,h*.21,43,'#466157',w*.89);
      text(c,reading,w*.5,h*.63,112,'#1b3d36',w*.90,num);display.needsUpdate=true;
    };
    }
    function paintMeter(q,redAt){
      meterSide=redAt==='cu'||redAt==='zn'?redAt:null;
      if(!meterBits){if(!meterSide)return;buildMeter();}
      applyMeter(q);
    }

    function bridgeLine(){
      const route=new T.CurvePath(),z=Z_SALT,x=CX-.73,elbow=1.14,yTop=BRIDGE_CROWN,lo=3.46;
      const pt=(x,y)=>new T.Vector3(x,y,z);
      route.add(new T.LineCurve3(pt(-x,lo),pt(-x,yTop-elbow)));
      route.add(new T.QuadraticBezierCurve3(pt(-x,yTop-elbow),pt(-x,yTop),pt(-x+elbow,yTop)));
      route.add(new T.LineCurve3(pt(-x+elbow,yTop),pt(x-elbow,yTop)));
      route.add(new T.QuadraticBezierCurve3(pt(x-elbow,yTop),pt(x,yTop),pt(x,yTop-elbow)));
      route.add(new T.LineCurve3(pt(x,yTop-elbow),pt(x,lo)));
      return route;
    }
    // The parking collars capture the unchanged straight crown on its
    // axis; the free tips lean out of the installed sightline from the rear.
    parked.rotation.x=PARK_PITCH;
    const salt=bridgeLine(),pipe=group(installed,'salt-bridge-u'),
      bridgeInner=tube(pipe,'salt-bridge-liquid',salt,.146,bridgeMedium,152),
      wallInside=tube(pipe,'salt-bridge-inner-wall',salt,.191,innerGlass,152,12),
      bridgeOuter=tube(pipe,'salt-bridge-see-through-wall',salt,.235,bridgeGlass,152);
    bridgeInner.renderOrder=11;wallInside.renderOrder=14;bridgeOuter.renderOrder=17;
    pipe.userData={centreline:salt,independentFromExternalCircuit:true,containsNoElectronRoute:true};
    // Two distinct handling collars leave the ionic centreline unobstructed.
    for(const x of [-.675,.675]){
      const collar=ring(pipe,'salt-collar',.26,.074,bridgeGrip,x,BRIDGE_CROWN,Z_SALT);
      collar.rotation.set(0,H,0);
    }
    const ends=[['zinc',salt.getPointAt(0)],['copper',salt.getPointAt(1)]];
    for(const [id,point] of ends){
      ring(pipe,'bridge-open-filter-rim-'+id,.211,.031,glint,point.x,point.y+.026,point.z).renderOrder=19;
      // Seat the porous insert against the inner wall all the way around.
      // Porosity is schematic, not optical transparency: keep the porous
      // ceramic in the depth buffer so only nearer electrolyte coats it.
      const porous=rod(pipe,'bridge-porous-end-'+id,.193,.117,porousCeramic,point.x,point.y+.085,point.z);
      porous.userData={oneClosedTubeDoesNotSupplyElectrons:true};
    }
    // In the parked pose the straight crown sits in a real saddle. Reuse a
    // radial section of the rendered glass so the notch follows its facets,
    // not a second cylinder that could interpenetrate the transparent tube.
    const seatWidth=.401,seatDepth=.390,seatTop=-.195,seatBase=-.353,
      crownY=BRIDGE_CROWN+STOW_DY,cf=Math.cos(PARK_PITCH),sf=Math.sin(PARK_PITCH),
      section=bridgeOuter.geometry.parameters.radialSegments,
      middle=Math.floor(bridgeOuter.geometry.parameters.tubularSegments/2)*(section+1),
      glassXYZ=bridgeOuter.geometry.attributes.position;
    const sectionZY=Array.from({length:section+1},(_,i)=>{
      const dy=glassXYZ.getY(middle+i)-BRIDGE_CROWN,dz=glassXYZ.getZ(middle+i)-Z_SALT;
      return [dy*sf+dz*cf,dy*cf-dz*sf];
    });
    const offsets=new Set([-seatWidth/2,seatWidth/2]);
    for(let i=0;i<section;i++){
      const [z,y]=sectionZY[i],[nextZ,nextY]=sectionZY[i+1];
      if(Math.abs(z)<seatWidth/2)offsets.add(z);
      if((y-seatTop)*(nextY-seatTop)<0){
        const u=z+(nextZ-z)*(seatTop-y)/(nextY-y);
        if(Math.abs(u)<seatWidth/2)offsets.add(u);
      }
    }
    const shape=new T.Shape(),seatMargin=.0000025;
    [...offsets].sort((a,b)=>a-b).forEach((z,i)=>{
      let top=seatTop;
      for(let j=0;j<section;j++){
        const [a,y]=sectionZY[j],[b,w]=sectionZY[j+1];
        if(a!==b&&z>=Math.min(a,b)&&z<=Math.max(a,b))top=Math.min(top,y+(w-y)*(z-a)/(b-a)-seatMargin);
      }
      if(i===0)shape.moveTo(z,top);else shape.lineTo(z,top);
    });
    shape.lineTo(seatWidth/2,seatBase);shape.lineTo(-seatWidth/2,seatBase);shape.closePath();
    const saddle=keep(new T.ExtrudeGeometry(shape,{depth:seatDepth,bevelEnabled:false,steps:1}));
    // A removable U-tube cannot pass through a closed retaining hoop.
    // Keep the former lower half-torus and cast rounded solid ends. The
    // shape sits in the same saddle; its open throat clears the glass.
    function openParkingCuff(){
      const R=.321,r=.041,sides=11,bends=52,cap=4,positions=[],normals=[],indices=[];
      const vertex=(x,y,z,nx,ny,nz)=>{
        positions.push(x,y,z);normals.push(nx,ny,nz);return positions.length/3-1;
      };
      const ringAt=(u,a)=>{
        const X=Math.cos(u),Y=Math.sin(u),c=Math.cos(a),s=Math.sin(a);
        for(let j=0;j<sides;j++){
          const v=TAU*j/sides,k=Math.cos(v)*c,nx=X*k,ny=Y*k+s,nz=Math.sin(v)*c;
          vertex(R*X+r*nx,R*Y+r*ny,r*nz,nx,ny,nz);
        }
      };
      const left=vertex(-R,r,0,0,1,0),first=left+1;
      for(let i=cap-1;i>0;i--)ringAt(PI,H*i/cap);
      for(let i=0;i<=bends;i++)ringAt(PI+PI*i/bends,0);
      for(let i=1;i<cap;i++)ringAt(TAU,H*i/cap);
      const right=vertex(R,r,0,0,1,0),last=right-sides;
      for(let j=0;j<sides;j++){
        const k=(j+1)%sides;
        indices.push(left,first+j,first+k,last+j,right,last+k);
        for(let b=first;b<last;b+=sides)
          indices.push(b+j,b+sides+j,b+sides+k,b+j,b+sides+k,b+k);
      }
      const shape=new T.BufferGeometry();
      shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      shape.setIndex(indices);return keep(shape);
    }
    const openCradle=openParkingCuff();
    for(const x of [-2.07,2.07]){
      const r=group(retire,'removable-bridge-parking-yoke',x,0,STOW_Z);
      block(r,'parking-foot',.83,.24,.823,shell,0,-.24);
      // Extend only the rail ends into the original foot and saddle solids.
      const lo=-.16,hi=crownY+seatBase+.027;
      rod(r,'parking-upper-rail',.106,hi-lo,steel,0,(hi+lo)*.5);
      const collar=mesh(r,openCradle,green,'bridge-parking-bracket',0,crownY-.023,0);
      collar.rotation.y=H;
      mesh(r,saddle,shell,'collar-fixation',seatDepth/2,crownY).rotation.y=-H;
    }
    const parkLabel=tex(408,128,(c,w,h)=>{
      c.fillStyle='#eaeedb';c.fillRect(0,0,w,h);c.strokeStyle='#a3b49f';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
      text(c,'盐桥停放处',w*.5,h*.52,69,'#4b6d62',w*.85);
    });
    const standLabel=plaque(retire,'bridge-holding-plate',2.07,.643,simple('#fff',{map:parkLabel}),0,9.86,STOW_Z+.28);standLabel.rotation.x=-.29;
    // Seat the existing printed label on two end shoes.  The centre
    // remains open behind its original decal, keeping the parked bridge's
    // genuine underside sightline free.
    for(const side of [-1,1]){
      rod(retire,'parking-label-supported-side-tie',.072,1.47,steel,side*1.335,9.86,STOW_Z).rotation.z=H;
      const x=side*.83,shoe=block(retire,'parking-label-seated-end-shoe',.31,.36,.082,shell,0,0,0);
      shoe.quaternion.copy(standLabel.quaternion);
      shoe.position.copy(standLabel.position).add(new T.Vector3(x,0,0)).addScaledVector(new T.Vector3(0,0,1).applyQuaternion(standLabel.quaternion),-.04125);
      rod(retire,'parking-label-seated-standoff',.045,.196,shell,x,9.86,STOW_Z+.129).rotation.x=H;
    }

    // The installed glass U needs a nonconducting mechanical seat too.
    // Stay between the two real vessels and behind the removable handle.
    // None of this stand is in the electronic/ionic path or touch target.
    const holder=group(rig,'immersed-bridge-rigid-holder');
    holder.userData={mechanicalSupportOnly:true,insulatesBothPaths:true};
    block(holder,'immersed-bridge-holder-foot',.96,.236,1.354,cer,0,-.133,-.41);
    if(host)block(holder,'native-bridge-floor-sole',.96,.109,1.354,dark,0,-.3055,-.41);
    block(holder,'immersed-bridge-holder-boot',.55,.234,.65,ice,0,.043,-.42);
    rod(holder,'immersed-bridge-holder-post',.106,8.672,cer,0,4.282,-.42);
    block(holder,'immersed-bridge-holder-brace',.255,.237,1.44,ice,0,8.553,.215);
    // Follow the radial facets of the same installed crown, not a nominal
    // ring through the glass. The upward-open saddle remains when it is lifted.
    const fitWidth=.333,fitDepth=.402,fitEdge=-.188,fitFloor=-.468,installedProfile=new T.Shape(),fitZ=new Set([-fitWidth,fitWidth]),
      liftedMargin=.0000018,sectionOnBench=Array.from({length:section+1},(_,i)=>
        [glassXYZ.getZ(middle+i)-Z_SALT,glassXYZ.getY(middle+i)-BRIDGE_CROWN]);
    for(let j=0;j<section;j++){
      const [z,y]=sectionOnBench[j],[b,d]=sectionOnBench[j+1];
      fitZ.add(z);
      if((y-fitEdge)*(d-fitEdge)<0)fitZ.add(z+(b-z)*(fitEdge-y)/(d-y));
    }
    [...fitZ].sort((a,b)=>a-b).forEach((z,i)=>{
      let y=fitEdge;
      for(let j=0;j<section;j++){
        const [a,b]=sectionOnBench[j],[d,e]=sectionOnBench[j+1];
        if(d!==a&&z>=Math.min(a,d)&&z<=Math.max(a,d))y=Math.min(y,b+(e-b)*(z-a)/(d-a)-liftedMargin);
      }
      if(i===0)installedProfile.moveTo(z,y);else installedProfile.lineTo(z,y);
    });
    installedProfile.lineTo(fitWidth,fitFloor);installedProfile.lineTo(-fitWidth,fitFloor);installedProfile.closePath();
    mesh(holder,keep(new T.ExtrudeGeometry(installedProfile,{depth:fitDepth,bevelEnabled:false})),cer,
      'immersed-bridge-support-saddle',fitDepth/2,BRIDGE_CROWN,Z_SALT).rotation.y=-H;

    // Labels and short direction tips have constant cadence and nominal counts.
    // The cue coloring never represents concentration or current magnitude.
    const electronBand=group(rig,'electron-symbols'),
      negative=group(pipe,'anion-symbols-to-zinc'),positive=group(pipe,'cation-symbols-to-copper');
    const symbolMat=(word,shape,fg,bg)=>{
      const tx=tex(150,150,(c,w,h)=>{
        c.strokeStyle=fg;c.lineWidth=5;c.fillStyle=bg;c.beginPath();
        if(shape==='diamond'){c.moveTo(w*.50,6);c.lineTo(w-6,h*.50);c.lineTo(w*.50,h-6);c.lineTo(6,h*.50);c.closePath();}
        else c.arc(w*.5,h*.5,w*.45,0,TAU);c.fill();c.stroke();
        text(c,word,w*.5,h*.53,shape==='electron'?69:98,fg,w*.76);
      });
      return keep(new T.SpriteMaterial({map:tx,transparent:true,depthWrite:false,depthTest:true}));
    };
    const eInk=simple('#007e65'),aInk=simple('#204392'),cInk=simple('#b74b13');
    const mats={
      electron:symbolMat('e⁻','electron','#346456','#eaf2df'),
      anion:symbolMat('−','round','#4a6b85','#e2edf0'),
      cation:symbolMat('＋','diamond','#8a5b46','#f1e6d3')
    };
    const tetherInk=keep(new T.LineBasicMaterial({color:0x566d70,transparent:true,opacity:.62,depthWrite:false}));
    function markers(parent,k,n,col){
      const all=[];
      for(let i=0;i<n;i++){
        const g=group(parent,k+'-position-'+i),point=mesh(g,sphere,col,k+'-contact-symbol');point.scale.setScalar(.097);
        // Small markers used to sit *inside* the opaque wire. Cone bases now
        // clear the conductor and transparent salt tube, even on a narrow projection.
        const tip=mesh(g,cone,col,k+'-path-direction-head');tip.scale.set(.307,.58,.307);
        const spr=put(g,new T.Sprite(mats[k]));spr.scale.set(k==='electron'?.92:.83,k==='electron'?.92:.83,1);
        spr.position.y=.46;spr.position.z=.078;point.renderOrder=20;tip.renderOrder=20;spr.renderOrder=31;
        const stub=keep(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(6,3)));
        const tether=put(g,new T.Line(stub,tetherInk));tether.name=k+'-moving-label-tether';
        tether.visible=false;tether.frustumCulled=false;tether.renderOrder=30;
        all.push({g,tip,spr,tether,kind:k,world:new T.Vector3(),screen:new T.Vector3()});
      }
      return all;
    }
    const electric=markers(electronBand,'electron',4,eInk),minus=markers(negative,'anion',3,aInk),plus=markers(positive,'cation',3,cInk);
    const UP=new T.Vector3(0,1,0),scratch=new T.Vector3(),tangent=new T.Vector3(),sourceP=new T.Vector3();
    function tracks(items,g,cv,sign,t,enabled,start,end,speed){
      g.visible=enabled;
      for(const [i,o] of items.entries()){
        const phase=((t*.001*speed+i/items.length)%1+1)%1,
          q=sign>0?start+(end-start)*phase:end-(end-start)*phase;
        if(enabled){
          scratch.copy(cv.getPointAt(q));tangent.copy(cv.getTangentAt(q));
          tangent.normalize().multiplyScalar(sign);o.g.position.copy(scratch);
          o.tip.position.copy(tangent).multiplyScalar(.395);o.tip.quaternion.setFromUnitVectors(UP,tangent);
          o.g.userData={pathParameter:q,trajectoryPoint:scratch.toArray(),direction:tangent.toArray(),
            iconsDoNotCountParticles:true};
        }
        o.spr.position.set(0,.46,.078);o.spr.visible=enabled;o.tether.visible=false;
        o.g.visible=enabled;
      }
    }

    const labelItems=[...electric,...minus,...plus],labelLive=[],labelPlaced=[],
      labelSide=new T.Vector3(),labelUp=new T.Vector3(),labelWorld=new T.Vector3(),
      labelProbe=new T.Raycaster(),labelNdc=new T.Vector2(),labelHit=new T.Vector3(),labelRooms=new Map();
    const labelSteps=[[0,0],[.94,0],[-.94,0],[.65,.68],[-.65,.68],[.65,-.68],[-.65,-.68],
      [0,1.04],[0,-1.04],[1.18,0],[-1.18,0]];
    let labelBoundsFor=null;
    function movingLabels(){
      labelLive.length=labelPlaced.length=0;
      for(const a of labelItems){
        if(!a.g.visible)continue;
        a.spr.getWorldPosition(a.world);
        a.screen.copy(a.world).project(camera);
        a.x=a.screen.x*camera.right;a.y=a.screen.y*camera.top;a.r=a.spr.scale.x*.49;
        a.admitted=false;labelLive.push(a);
      }
      const clash=(a,b,x,y,u=b.u,v=b.v)=>{
        if(a.kind===b.kind)return false;
        const r=a.r+b.r+.018;
        return (x-u)**2+(y-v)**2<r*r;
      };
      let conflict=false;
      for(let i=0;i<labelLive.length&&!conflict;i++)for(let j=0;j<i&&!conflict;j++){
        const a=labelLive[i],b=labelLive[j];
        conflict=clash(a,b,a.x,a.y,b.x,b.y);
      }
      if(!conflict)return;
      labelLive.sort((a,b)=>a.screen.z-b.screen.z);
      labelSide.setFromMatrixColumn(camera.matrixWorld,0);labelUp.setFromMatrixColumn(camera.matrixWorld,1);
      function clear(a,x,y){
        labelNdc.set(x/camera.right,y/camera.top);labelProbe.setFromCamera(labelNdc,camera);
        labelProbe.far=labelWorld.copy(a.world).sub(labelProbe.ray.origin).dot(labelProbe.ray.direction)-.001;
        for(const n of labelHardware){
          const box=labelRooms.get(n);
          if(!box||!labelProbe.ray.intersectBox(box,labelHit))continue;
          const far=labelProbe.far+1e-6;
          // Only discard boxes whose *nearest* hit is behind the finite ray.
          // A ray starting inside/on a box must still test its actual faces.
          if(far>=0&&!box.containsPoint(labelProbe.ray.origin)&&labelHit.distanceToSquared(labelProbe.ray.origin)>far*far)continue;
          if(labelProbe.intersectObject(n,false).length)return false;
        }
        return true;
      }
      if(labelBoundsFor!==q0){
        labelRooms.clear();
        for(const n of labelHardware){
          let shown=true;for(let p=n;p;p=p.parent)if(!p.visible){shown=false;break;}
          if(shown)labelRooms.set(n,new T.Box3().setFromObject(n));
        }
        labelBoundsFor=q0;
      }
      function fitLabel(a){
        for(const [u,v] of labelSteps){
          const dx=u*a.spr.scale.x,dy=v*a.spr.scale.y,x=a.x+dx,y=a.y+dy,shifted=!!(dx||dy);
          if(Math.abs(x)+a.r>camera.right||Math.abs(y)+a.r>camera.top||
            labelPlaced.some(b=>clash(a,b,x,y)))continue;
          if(!clear(a,x,y))continue;
          a.admitted=true;a.u=x;a.v=y;labelPlaced.push(a);
          if(shifted){
            labelWorld.copy(a.world).addScaledVector(labelSide,dx).addScaledVector(labelUp,dy);
            a.spr.position.copy(a.g.worldToLocal(labelWorld));
            const p=a.tether.geometry.attributes.position;
            p.setXYZ(0,0,.075,.025);p.setXYZ(1,...a.spr.position.toArray());p.needsUpdate=true;a.tether.visible=true;
          }
          return true;
        }
        return false;
      }
      // On an exact side view both ion paths can project onto the same line.
      // Keep one honestly anchored sign for each path before placing repeats.
      for(const kind of ['electron','anion','cation'])labelLive.some(a=>a.kind===kind&&fitLabel(a));
      for(const a of labelLive)if(!a.admitted)a.spr.visible=fitLabel(a);
    }

    // An annotation is not an extra circuit or a moving charge. With animation
    // off, sit each arrow on the actual carrier and show its sign alongside it.
    // Reversing the camera reverses the visible direction, not the physical one.
    const steady=group(rig,'stationary-directions');
    const fixedGuides=[
      ['electron',ePath,.29,1,eInk,mats.electron,1,[.048,.065,.083],[.961,.942,.921,.978]],
      ['conventional',ePath,.80,-1,simple('#344c76'),symbolMat('I','round','#344c76','#edf2ff'),1,[.162,.149,.134],[.844,.86,.878]],
      ['anion',salt,.385,-1,aInk,mats.anion,-1,[.26,.24,.22],[.155,.184,.208]],
      ['cation',salt,.615,1,cInk,mats.cation,-1,[.845,.819,.79],[.74,.763,.786]]
    ].map(([key,path,at,sign,ink,texture,offset,zincSide,copperSide])=>{
      const head=mesh(steady,cone,ink,key+'-steady-direction-head');
      head.userData={at,notHardware:true};
      const glyph=put(steady,new T.Sprite(texture));glyph.name=key+'-steady-label';glyph.renderOrder=32;
      const tether=put(steady,new T.Line(keep(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(6,3))),tetherInk));
      tether.name=key+'-steady-label-tether';tether.renderOrder=30;tether.visible=false;tether.frustumCulled=false;
      const slot=u=>({u,point:path.getPointAt(u),axis:path.getTangentAt(u).normalize().multiplyScalar(sign)});
      return {head,glyph,tether,offset,home:slot(at),zincSide:zincSide.map(slot),copperSide:copperSide.map(slot),projected:new T.Vector3()};
    });
    const guideUp=new T.Vector3(),guideRight=new T.Vector3(),guideProject=new T.Vector3();
    function sideGuideLayout(unit,diameter,radius){
      // When looking down the Zn–Cu axis, the straight segments collapse
      // to dots. Use real curved portions of the nearer wire for e⁻ and I,
      // and the respective original salt-bridge arms for the ion signs.
      // Keep the usual stationary presentation everywhere it is legible.
      const radiusPx=radius/unit,minAxial=Math.max(.58,8.05/(2.2*radiusPx)),
        sine=p=>Math.sqrt(Math.max(0,1-look.dot(p.axis)**2));
      if(Math.abs(look.x)<.78||fixedGuides.every(({home})=>sine(home)>.56))return null;
      const options=fixedGuides.map(g=>(look.x<0?g.copperSide:g.zincSide).map(slot=>{
        guideProject.copy(slot.point).project(camera);
        return {slot,x:(guideProject.x+1)*W*.5,y:(1-guideProject.y)*He*.5};
      }).filter(p=>sine(p.slot)>=minAxial&&p.x>radiusPx&&p.x<W-radiusPx&&p.y>radiusPx&&p.y<He-radiusPx));
      const sites=[],labels=[],gap=diameter*.5+radiusPx+2.5;
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
      const directions=offset=>[[0,offset],[.85,offset*.55],[-.85,offset*.55],[1,0],[-1,0],
        [0,-offset],[.85,-offset*.55],[-.85,-offset*.55]];
      let labelBudget=256;
      function labelAt(i){
        if(i===sites.length)return true;
        const p=sites[i];
        for(const [dx,dy] of directions(fixedGuides[i].offset)){
          if(labelBudget--<=0)return false;
          const entry={x:p.x+gap*dx,y:p.y-gap*dy,dx:gap*dx,dy:gap*dy},margin=diameter*.5+1;
          if(entry.x<margin||entry.x>W-margin||entry.y<margin||entry.y>He-margin||
             labels.some(other=>distance(other,entry)<diameter+1)||
             sites.some(other=>other!==p&&distance(other,entry)<diameter*.5+radiusPx*.9))continue;
          labels.push(entry);if(labelAt(i+1))return true;labels.pop();
        }
        return false;
      }
      function place(i){
        if(i===options.length)return labelAt(0);
        for(const p of options[i]){
          if(sites.some(other=>distance(other,p)<radiusPx*2.07))continue;
          sites.push(p);if(place(i+1))return true;sites.pop();
        }
        return false;
      }
      return place(0)?{sites,labels}:null;
    }
    const guidePoint=new T.Vector3(),guideWorld=new T.Vector3(),guideNdc=new T.Vector2(),guideRay=new T.Raycaster(),guideHit=new T.Vector3(),guideRooms=new Map();
    let guideRoomsFor=null;
    const guideTurn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    function guideHull(points){
      points.sort((a,b)=>a.x-b.x||a.y-b.y);
      const half=list=>{const out=[];for(const p of list){while(out.length>1&&guideTurn(out[out.length-2],out[out.length-1],p)<=0)out.pop();out.push(p);}return out;};
      const lo=half(points),hi=half([...points].reverse());lo.pop();hi.pop();return lo.concat(hi);
    }
    const guideDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    function guideSegmentDist(p,a,b){
      const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy,t=d2?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/d2,0,1):0;
      return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
    }
    function guideDiskHits(p,r,hull){
      if(!hull.length)return false;
      if(hull.length>2&&hull.every((a,i)=>guideTurn(a,hull[(i+1)%hull.length],p)>=-1e-8))return true;
      return hull.some((a,i)=>guideSegmentDist(p,a,hull[(i+1)%hull.length])<r);
    }
    function guideScreen(world){
      guidePoint.copy(world).project(camera);
      return {x:(guidePoint.x+1)*W*.5,y:(1-guidePoint.y)*He*.5};
    }
    function guideClear(world){
      if(guideRoomsFor!==q0){
        guideRooms.clear();
        for(const n of labelHardware){
          let shown=true;for(let p=n;p;p=p.parent)if(!p.visible){shown=false;break;}
          if(shown)guideRooms.set(n,new T.Box3().setFromObject(n));
        }
        guideRoomsFor=q0;
      }
      guidePoint.copy(world).project(camera);
      guideNdc.set(guidePoint.x,guidePoint.y);guideRay.setFromCamera(guideNdc,camera);
      guideRay.far=guideWorld.copy(world).sub(guideRay.ray.origin).dot(guideRay.ray.direction)-.001;
      for(const [n,box] of guideRooms){
        if(!guideRay.ray.intersectBox(box,guideHit))continue;
        const far=guideRay.far+1e-6;
        if(far>=0&&!box.containsPoint(guideRay.ray.origin)&&guideHit.distanceToSquared(guideRay.ray.origin)>far*far)continue;
        if(guideRay.intersectObject(n,false).length)return false;
      }
      return true;
    }
    function separateSteadyLabels(unit,diameter,radius){
      // Project the actual cone silhouette, not its nominal path point.
      // Keep every originally clear label and every original cone transform.
      const rr=diameter*.49+.75,sites=fixedGuides.map(g=>{
        g.head.updateWorldMatrix(true,false);
        const a=g.head.geometry.attributes.position,pts=[];
        for(let j=0;j<a.count;j++){
          guideWorld.fromBufferAttribute(a,j).applyMatrix4(g.head.matrixWorld);
          pts.push(guideScreen(guideWorld));
        }
        return {g,hull:guideHull(pts),center:guideScreen(g.head.position),old:guideScreen(g.glyph.position)};
      });
      const clash=(p,idx,own=false)=>sites.some((s,j)=>(own||j!==idx)&&guideDiskHits(p,rr,s.hull)),
        inside=p=>p.x>rr&&p.x<W-rr&&p.y>rr&&p.y<He-rr;
      const moving=[],placed=[];
      for(const [i,s] of sites.entries()){
        if(!s.g.glyph.visible)continue;
        if(clash(s.old,i,false))moving.push(i);else placed.push({p:s.old,i,anchor:null});
      }
      if(!moving.length)return;
      guideRight.set(1,0,0).applyQuaternion(camera.quaternion);
      const againstLabels=p=>placed.some(a=>guideDist(a.p,p)<2*rr),
        pathClear=(start,finish,idx)=>{
          // The short own-carrier association is not a current/ion path.
          // Keep it outside all other cone silhouettes and label disks.
          for(const a of placed)if(a.i!==idx&&guideSegmentDist(a.p,start,finish)<rr+1)return false;
          const span=guideDist(start,finish),steps=Math.max(1,Math.ceil(span/1.6));
          for(let k=0;k<=steps;k++){
            const p={x:start.x+(finish.x-start.x)*k/steps,y:start.y+(finish.y-start.y)*k/steps};
            if(sites.some((s,j)=>j!==idx&&guideDiskHits(p,1.6,s.hull)))return false;
            if(placed.some(a=>a.anchor&&guideSegmentDist(p,a.anchor,a.p)<1.6))return false;
          }
          return true;
        };
      function readableLink(site,p,world){
        const span=guideDist(site.center,p),steps=Math.max(1,Math.ceil(span/.5)),outside=[];
        for(let k=0;k<=steps;k++){
          const t=k/steps,v={x:site.center.x+(p.x-site.center.x)*t,y:site.center.y+(p.y-site.center.y)*t};
          if(!guideDiskHits(v,.45,site.hull)&&guideDist(v,p)>rr)outside.push(t);
        }
        // The exposed part of the tether has to be legible between the
        // real cone's silhouette and the opaque sign, not a token two-pixel
        // notch. The actual nearby apparatus still occludes the line.
        if(outside.length*span/steps<5.5)return false;
        for(const j of [0,Math.floor(outside.length/2),outside.length-1]){
          const q=site.g.head.position.clone().lerp(world,outside[j]);
          if(!guideClear(q))return false;
        }
        return true;
      }
      for(const i of moving){
        const s=sites[i],{head,glyph,tether}=s.g,angle=Math.atan2(s.old.y-s.center.y,s.old.x-s.center.x),
          startGap=diameter*.5+radius/unit*1.42+2.5;
        let accepted=false;
        outer:for(const preferOwn of [true,false])
          for(const gap of [startGap,startGap+5,startGap+10,startGap+15])
          for(const turn of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
            const a=angle+turn*PI/6,p={x:s.center.x+gap*Math.cos(a),y:s.center.y+gap*Math.sin(a)};
            if(preferOwn&&sites.some((o,j)=>j!==i&&guideDist(o.center,p)<guideDist(s.center,p)))continue;
            if(!inside(p)||clash(p,i,true)||againstLabels(p)||!pathClear(s.center,p,i))continue;
            const world=head.position.clone().addScaledVector(guideRight,(p.x-s.center.x)*unit).addScaledVector(guideUp,(s.center.y-p.y)*unit);
            if(!guideClear(world)||!readableLink(s,p,world))continue;
            glyph.position.copy(world);glyph.visible=true;
            const xyz=tether.geometry.attributes.position;
            xyz.setXYZ(0,...head.position.toArray());xyz.setXYZ(1,...glyph.position.toArray());xyz.needsUpdate=true;tether.visible=true;
            placed.push({p,i,anchor:s.center});accepted=true;break outer;
          }
        if(!accepted)glyph.visible=false;
      }
    }
    function placeGuides(visible){
      steady.visible=visible;
      for(const g of fixedGuides)g.tether.visible=false;
      if(!visible)return;
      const unit=(camera.top-camera.bottom)/He,diameter=clamp(1.46/unit,16,31),icon=diameter*unit,
        radius=clamp(.385/unit,5.6,14)*unit,up=guideUp.set(0,1,0).applyQuaternion(camera.quaternion);
      const nearSide=sideGuideLayout(unit,diameter,radius);
      if(nearSide)guideRight.set(1,0,0).applyQuaternion(camera.quaternion);
      for(const [index,{head,glyph,offset,projected,home}] of fixedGuides.entries()){
        const measure=nearSide?.sites[index].slot??home;
        head.position.copy(measure.point);head.quaternion.setFromUnitVectors(UP,measure.axis);head.userData.at=measure.u;
        head.scale.set(radius,2.2*radius,radius);glyph.scale.set(icon,icon,1);
        if(nearSide){
          const p=nearSide.labels[index];
          glyph.position.copy(head.position).addScaledVector(guideRight,p.dx*unit).addScaledVector(up,p.dy*unit);
          glyph.visible=true;
          continue;
        }
        glyph.position.copy(head.position).addScaledVector(up,(icon*.55+radius)*offset);
        projected.copy(glyph.position).project(camera);
        // At edge-on angles where no legible positions fit, omit colliding
        // labels rather than attaching them to the wrong conductor.
        glyph.visible=Math.abs(projected.x)*W+diameter<W&&Math.abs(projected.y)*He+diameter<He;
        for(let i=0;i<index&&glyph.visible;i++){
          const other=fixedGuides[i],p=other.projected;
          if(other.glyph.visible&&Math.hypot((projected.x-p.x)*W,(projected.y-p.y)*He)<2*diameter)glyph.visible=false;
        }
      }
      separateSteadyLabels(unit,diameter,radius);
    }
    // A close-up is for observing the actual specimens, not for covering
    // them with the overview captions. Test the original projected glass
    // and electrode triangles against the opaque caption rectangles.
    let captionBodies=null,captionVisibilityKey='',captionBlocked=[false,false];
    function captionTriangleHits(x0,y0,x1,y1,x2,y2,rect){
      const [x,y,a,b]=rect;
      x0-=x;x1-=x;x2-=x;y0-=y;y1-=y;y2-=y;
      if(Math.max(x0,x1,x2)<-a||Math.min(x0,x1,x2)>a||
         Math.max(y0,y1,y2)<-b||Math.min(y0,y1,y2)>b)return false;
      const apart=(u,v)=>{
        const p=u*x0+v*y0,q=u*x1+v*y1,r=u*x2+v*y2,half=a*Math.abs(u)+b*Math.abs(v);
        return Math.max(p,q,r)<-half||Math.min(p,q,r)>half;
      };
      return !apart(y0-y1,x1-x0)&&!apart(y1-y2,x2-x1)&&!apart(y2-y0,x0-x2);
    }
    function captionBoundsHits(box,m,rect){
      const [x,y,z,a,b,c]=box,[u,v,w,h]=rect,
        cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],
        hw=Math.abs(m[0])*a+Math.abs(m[4])*b+Math.abs(m[8])*c,
        hh=Math.abs(m[1])*a+Math.abs(m[5])*b+Math.abs(m[9])*c;
      return Math.abs(u-cx)<=hw+w+1e-9&&Math.abs(v-cy)<=hh+h+1e-9;
    }
    function captionOcclusion(m,rects){
      const k=m.join(',')+';'+rects.flat().join(',');
      if(k===captionVisibilityKey)return captionBlocked;
      if(!captionBodies){
        liquids.updateMatrixWorld(true);
        captionBodies=[];
        const local=new T.Vector3();
        liquids.traverse(o=>{
          if(!o.isMesh||!(/^(glass-wall-|clear-bottom-|solution-(column|plane|bottom)-|physical-plate-|electrode-label-)/.test(o.name)||
             o.name==='brushed-electrode-surface'))return;
          const source=o.geometry.attributes.position,n=source.count,points=new Float64Array(n*3),index=o.geometry.index?.array;
          for(let i=0;i<n;i++)local.fromBufferAttribute(source,i).applyMatrix4(o.matrixWorld).toArray(points,i*3);
          const count=index?index.length:n,blocks=[];
          function bounds(start,end){
            let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,d=Infinity,f=-Infinity;
            for(let j=start;j<end;j++){
              const i=(index?index[j]:j)*3,x=points[i],y=points[i+1],z=points[i+2];
              l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);d=Math.min(d,z);f=Math.max(f,z);
            }
            return [(l+r)*.5,(b+t)*.5,(d+f)*.5,(r-l)*.5,(t-b)*.5,(f-d)*.5];
          }
          // Preserve every actual triangle. Static groups merely skip
          // whole batches that cannot project into either caption.
          for(let start=0;start<count;start+=72){
            const end=Math.min(count,start+72);
            blocks.push({start,end,box:bounds(start,end)});
          }
          captionBodies.push({points,index,blocks,box:bounds(0,count)});
        });
      }
      const hit=[false,false];
      for(const g of captionBodies){
        if(hit[0]&&hit[1])break;
        const possible=rects.map((r,i)=>!hit[i]&&captionBoundsHits(g.box,m,r));
        if(!possible[0]&&!possible[1])continue;
        const {points,index,blocks}=g;
        for(const block of blocks){
          const can=rects.map((r,i)=>possible[i]&&!hit[i]&&captionBoundsHits(block.box,m,r));
          if(!can[0]&&!can[1])continue;
          for(let i=block.start;i<block.end;i+=3){
            const a=(index?index[i]:i)*3,b=(index?index[i+1]:i+1)*3,c=(index?index[i+2]:i+2)*3,
              x0=m[0]*points[a]+m[4]*points[a+1]+m[8]*points[a+2]+m[12],
              y0=m[1]*points[a]+m[5]*points[a+1]+m[9]*points[a+2]+m[13],
              x1=m[0]*points[b]+m[4]*points[b+1]+m[8]*points[b+2]+m[12],
              y1=m[1]*points[b]+m[5]*points[b+1]+m[9]*points[b+2]+m[13],
              x2=m[0]*points[c]+m[4]*points[c+1]+m[8]*points[c+2]+m[12],
              y2=m[1]*points[c]+m[5]*points[c+1]+m[9]*points[c+2]+m[13];
            for(let j=0;j<2;j++)if(can[j]&&!hit[j]&&captionTriangleHits(x0,y0,x1,y1,x2,y2,rects[j]))hit[j]=true;
            if((hit[0]||!can[0])&&(hit[1]||!can[1]))break;
          }
          if((hit[0]||!possible[0])&&(hit[1]||!possible[1]))break;
        }
      }
      captionVisibilityKey=k;captionBlocked=hit;return hit;
    }
    let W=1,He=1,Dpr=0,dead=false,q0=null;
    const v=new T.Vector3(),shift=new T.Vector3(),look=new T.Vector3();
    function fit(o,q){
      if(meterSide){
        const aspect=W/He,c=o.camera||{},aim=[loadX,Y_SWITCH+1.03,Z_SWITCH+.17];
        const pose=O.pose({azimuth:finite(c.azimuth,0),elevation:finite(c.elevation,9)},aim,54);
        camera.position.set(...pose.position);camera.up.set(...pose.up);camera.lookAt(...aim);camera.updateMatrixWorld(true);
        const f=Math.max(2.20,2.23/aspect)/clamp(finite(c.zoom,1),.70,2.4);
        camera.top=f;camera.bottom=-f;camera.right=f*aspect;camera.left=-f*aspect;camera.updateProjectionMatrix();camera.getWorldDirection(look);
        for(const s of Object.values(labels))s.visible=false;
        for(const n of shadows)n.visible=look.y<-.042;
        return;
      }
      for(const s of Object.values(labels))s.visible=true;
      const view=o.view??'orbit',c=o.camera??{},aspect=W/He,
        // Use the union of both positions: removing the bridge is not a camera move.
        top=BRIDGE_CROWN+STOW_DY+.56,zNeg=-6.84,aim=[0,top*.42,-1.21];
      if(view==='top'){camera.position.set(0,aim[1]+54,aim[2]);camera.up.set(0,0,-1);}
      else if(view==='front'||view==='side'){
        const az=view==='side'?PI*.5:0;camera.position.set(54*Math.sin(az),aim[1],aim[2]+54*Math.cos(az));camera.up.set(0,1,0);
      }else{
        const s=O.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},aim,54);
        camera.position.set(...s.position);camera.up.set(...s.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;
      const boxes=[
        [-8.07,8.07,-.32,LIP+.11,-3.84,3.65],[-5.98,5.98,7.10,12.19,-3.75,.98],
        [-2.90,2.90,-.30,top,zNeg,-3.30],
      ];
      const bridgeBounds=[-3.83,3.83,3.28,9.66,.46,1.26];
      boxes.push(bridgeBounds);
      let L=Infinity,Rx=-Infinity,B0=Infinity,U=-Infinity;
      function bound(x,y,z){
        const u=m[0]*x+m[4]*y+m[8]*z+m[12],t=m[1]*x+m[5]*y+m[9]*z+m[13];
        L=Math.min(L,u);Rx=Math.max(Rx,u);B0=Math.min(B0,t);U=Math.max(U,t);
      }
      for(const [xa,xb,ya,yb,za,zb] of boxes)for(const x of [xa,xb])for(const y of [ya,yb])for(const z of [za,zb])bound(x,y,z);
      const [xa,xb,ya,yb,za,zb]=bridgeBounds;
      for(const x of [xa,xb])for(const y of [ya,yb])for(const z of [za,zb]){
        parked.localToWorld(v.set(x,y-BRIDGE_CROWN,z-Z_SALT));bound(v.x,v.y,v.z);
      }
      const labelW=Math.min(W*.421,192),labelH=labelW*.331,reserve=labelH+18,
        useW=W*.922,useH=Math.max(He*.75,He-reserve-15),
        half=Math.max((Rx-L)*He/(2*useW),(U-B0)*He/(2*useH)),
        // A fixed teaching view must still show both half-cells.
        // Only retire inherited free-view cropping, not the free camera itself.
        requestedZoom=clamp(finite(c.zoom,1),.63,2.63),
        zoom=c.allowCrop&&(view==='front'||view==='side'||view==='top')?Math.min(1,requestedZoom):requestedZoom,
        f=c.allowCrop?half/zoom:Math.max(half*.971,half/zoom),
        cx=(L+Rx)*.5,cy=(B0+U)*.5-reserve*f/He;
      shift.set(m[0]*cx+m[1]*cy,m[4]*cx+m[5]*cy,m[8]*cx+m[9]*cy);
      camera.position.add(shift);camera.updateMatrixWorld(true);
      camera.top=f;camera.bottom=-f;camera.right=f*aspect;camera.left=-f*aspect;
      camera.updateProjectionMatrix();camera.getWorldDirection(look);
      for(const n of shadows)n.visible=look.y<-.042;
      const px=2*f/He,sep=(2*CX*m[0])/px;
      // Follow the visible plate ordering, not the previous screen width or context.
      // Exactly edge-on, use the same tie on every zoom and context restore.
      const bLeft=m[0]<-1e-7;
      const spread=Math.min(W*.5-labelW*.5-10,Math.max(labelW*.53,Math.abs(sep)*.43));
      const captionY=-f+(labelH*.5+9)*px,halfW=labelW*px*.5,halfH=labelH*px*.5;
      const obscured=c.allowCrop===true&&zoom>1?captionOcclusion(m,[
        [-spread*px,captionY,halfW,halfH],[spread*px,captionY,halfW,halfH]
      ]):[false,false];
      for(const [k,s] of Object.entries(labels)){
        const left=k==='zinc'?!bLeft:bLeft;
        s.visible=!obscured[left?0:1];
        v.set((left?-spread:spread)*px,captionY,-10).applyMatrix4(camera.matrixWorld);
        s.position.copy(v);s.scale.set(labelW*px,labelH*px,1);s.userData.screenSide=left?'left':'right';
      }
    }
    function paintModel(o,q){
      const on=q.conducting===true&&q.params.bridge===true&&q.params.wire===true,
        wOn=q.params.wire===true,bOn=q.params.bridge===true;
      paintMeter(q,o.probeRedAt);
      if(q!==q0){
        q0=q;blade.rotation.z=wOn?0:.698;
        switchBed.userData={physicallyClosed:wOn,actualIndependentContact:true,teachesContinuityNotExposedConstruction:true};
        installed.visible=bOn;parked.visible=!bOn;retire.visible=true;
        const parent=bOn?installed:parked;
        if(pipe.parent!==parent){
          parent.add(pipe);
          pipe.position.set(0,bOn?0:-BRIDGE_CROWN,bOn?0:-Z_SALT);
        }
        paintLoad(q);
        for(const [id,fit] of ids){
          const c=id==='zinc'?q.params.zinc:q.params.copper;
          fit.fluid.userData.modelConcentration=c;
          if(!host&&id==='copper'){
            const shade=Number.isFinite(c)&&c>0?clamp(Math.log10(c/.1),-1,1):0;
            // Keep the original 0.1 model tint. Both the submerged film and
            // the surface share the qualitative cue; opacity and volume stay fixed.
            for(const ink of fit.solutionInk)ink.color.lerpColors(shade<0?copperPale:copperDefault,
              shade<0?copperDefault:copperDeep,shade<0?shade+1:shade);
          }
        }
        pipe.userData.positionMode=bOn?'immersed':'removed-into-parking-cradle';
        loop.userData={wireClosed:wOn,picksIndependentOfSaltBridge:true};
      }
      if(finishedLoad!==q||paintedKey!==requestedKey){
        finishedLoad=q;paintedKey=requestedKey;
        for(const [key,k] of loadKeys){
          const locked=loadLimit(q,k.id),pressed=!locked&&requestedKey===k.id;
          k.ink.color.setHex(locked?0x9da9a2:pressed?0xb6d4bf:0xffffff);
          key.position.y=locked?.015:pressed?-.022:.034;
        }
        // Depressed cap is real geometry. Never ray-pick a cached old cap.
        bounded=null;labelBoundsFor=null;guideRoomsFor=null;
      }
      const t=finite(o.elapsedMs,0),
        actualE=on&&q.directions.electrons==='zn-to-cu'&&o.showElectrons!==false,
        actualN=on&&q.directions.anions==='to-zn'&&o.showIons!==false,
        actualP=on&&q.directions.cations==='to-cu'&&o.showIons!==false;
      tracks(electric,electronBand,ePath,1,t,actualE,.009,.990,.34);
      tracks(minus,negative,salt,-1,t,actualN,.018,.486,.38);
      tracks(plus,positive,salt,1,t,actualP,.514,.982,.38);
      electronBand.userData={direction:actualE?'zn-to-cu':null,notConventionalCurrent:true,nominalRoute:ePath,constantCadence:true};
      negative.userData={direction:actualN?'to-zn':null,chargeSign:'−',belongsInSaltBridge:true};
      positive.userData={direction:actualP?'to-cu':null,chargeSign:'+',belongsInSaltBridge:true};
      scene.userData={status:q.status,stageIsVirtualOnly:true,conducting:on,externalWire:wOn,saltBridge:bOn,
        markerTallyNotConcentration:true,noPhysicalCalibrationOrProtocol:true};
      return {on,actualE,actualN,actualP};
    }
    // A standalone pick is a receipt for the actually submitted view, not
    // just for a newly mutated scene. The shared hall keeps its own receipt.
    let submitted=null,cellProof=null;
    const surfaceRect=()=>canvas?.getBoundingClientRect?.()??{width:canvas?.clientWidth,height:canvas?.clientHeight},
      validSurface=r=>!!r&&Number.isFinite(r.width)&&Number.isFinite(r.height)&&r.width>1&&r.height>1,
      sameSurface=(a,b)=>validSurface(a)&&validSurface(b)&&a.width===b.width&&a.height===b.height,
      drawingSize=gl=>[gl?.drawingBufferWidth,gl?.drawingBufferHeight],
      contextLive=gl=>(!renderer?.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&!gl?.isContextLost?.(),
      contextReady=gl=>contextLive(gl)&&drawingSize(gl).every(n=>n===undefined||(Number.isFinite(n)&&n>1)),
      identified=gl=>!!gl&&(!!gl.canvas||drawingSize(gl).some(n=>n!==undefined)),
      sameContext=(a,b)=>a===b||!identified(a)&&!identified(b);
    function hasPresented(){
      if(host||dead||!submitted)return false;
      const gl=renderer.getContext?.(),rect=surfaceRect();
      if(canvas.hidden||submitted.q!==q0||!sameSurface(rect,submitted.rect)||
         !sameContext(gl,submitted.gl)||!contextReady(gl)||
         drawingSize(gl).some((n,i)=>n!==submitted.buffer[i])||
         Number.isFinite(submitted.frame)&&renderer.info?.render?.frame!==submitted.frame){
        submitted=null;return false;
      }
      return true;
    }
    function render(o={}){
      submitted=null;cellProof=null;
      const q=o.solution??o.snapshot??o.model;
      if(host||dead||q?.ok!==true||!q.params||!q.directions)return false;
      const gl=renderer.getContext?.(),rect=surfaceRect();
      if(canvas.hidden||!validSurface(rect)||!contextLive(gl))return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        dpr=Math.min(root.devicePixelRatio||1,w>=920?1.48:1.69);
      if(w!==W||h!==He||dpr!==Dpr){W=w;He=h;Dpr=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
      if(!contextReady(gl)||!sameContext(gl,renderer.getContext?.()))return false;
      const buffer=drawingSize(gl);
      const {on,actualE,actualN,actualP}=paintModel(o,q);
      fit(o,q);
      if(!meterSide&&(actualE||actualN||actualP))movingLabels();
      if(meterSide)for(const a of labelLive){a.spr.visible=false;a.tether.visible=false;}
      placeGuides(!meterSide&&o.showStationary===true&&on&&!actualE&&!actualN&&!actualP&&q.directions.electrons==='zn-to-cu'&&
        q.directions.current==='cu-to-zn'&&q.directions.anions==='to-zn'&&q.directions.cations==='to-cu');
      const before=renderer.info?.render?.frame;
      renderer.render(scene,camera);
      const after=renderer.info?.render?.frame,done=renderer.getContext?.(),box=surfaceRect();
      if(canvas.hidden||!sameSurface(rect,box)||!contextReady(done)||!sameContext(gl,done)||
         drawingSize(done).some((n,i)=>n!==buffer[i])||
         Number.isFinite(before)&&(!Number.isFinite(after)||after<=before))return false;
      submitted={q,gl:done,rect:{width:box.width,height:box.height},buffer:drawingSize(done),frame:after};
      return true;
    }
    function project(id){
      if(dead||!q0)return null;
      if(id==='zn'||id==='zinc'){sourceP.set(...topPoint.zinc);}
      else if(id==='cu'||id==='copper'){sourceP.set(...topPoint.copper);}
      else if(id==='bridge'){sourceP.copy(salt.getPointAt(.5));pipe.localToWorld(sourceP);}
      else if(id==='switch'){moving.getWorldPosition(sourceP);}
      else return null;
      sourceP.project(camera);
      const rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width:W,height:He};
      return {x:rect.left+(sourceP.x+1)*rect.width*.5,y:rect.top+(1-sourceP.y)*rect.height*.5,
        visible:Math.abs(sourceP.x)<=1&&Math.abs(sourceP.y)<=1&&Math.abs(sourceP.z)<=1};
    }
    // Projected points are insufficient: at shallow angles a beaker, stand
    // or electrode can actually be in front. Only the nearest hardware wins.
    const ray=new T.Raycaster(),mouse=new T.Vector2(),pickMeshes=[],kind=new Map();
    rig.traverse(node=>{
      if(!node.isMesh||node.userData.notHardware||node.renderOrder<0||node.name.endsWith('-contact-symbol')||node.name.endsWith('-path-direction-head'))return;
      pickMeshes.push(node);
      for(let parent=node;parent;parent=parent.parent){
        if(loadKeys.has(parent)){kind.set(node,loadKeys.get(parent).id);break;}
        if(parent===pipe){kind.set(node,'bridge');break;}
        // Pointing at a fixed electrical contact does not move the knife. It
        // remains in pickMeshes to block a lever behind it, including touch slop.
        // The new hub at the pivot blocks hits too, including from directly above.
        if(parent===fixedLeft||parent===fixedRight||parent===pivotEye||parent.name==='stand-off-contact-gold')break;
        if(parent===blade){kind.set(node,'wire');break;}
      }
    });
    // Continuous hover must not do triangle tests on every glass wall. The
    // subset of hardware meshes only changes when one of the paths changes.
    const labelHardware=pickMeshes.filter(n=>!n.material.transparent&&n.material.depthTest&&n.material.depthWrite),
      bounds=pickMeshes.map(()=>new T.Box3()),candidates=[];
    let bounded=null;
    function pick(x,y,slop=0){
      if(dead||!q0||!hasPresented()||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const box=canvas.getBoundingClientRect?.();
      if(!box||!(box.width>0&&box.height>0))return null;
      if(meterSide){
        const live=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
        const objects=pickMeshes.concat(probeMeshes).filter(n=>live(n)&&n.material.depthTest!==false&&n.material.opacity>.10&&n.material.colorWrite!==false);
        function sample(px,py){
          const u=(px-box.left)/box.width,v=(py-box.top)/box.height;
          if(u<0||v<0||u>1||v>1)return 'blocked';
          mouse.set(u*2-1,1-v*2);ray.setFromCamera(mouse,camera);
          const front=ray.intersectObjects(objects,false)[0];
          if(!front)return null;
          const k=kind.get(front.object);
          return probeKind.get(front.object)||(k==='load-less'||k==='load-more'?k:'blocked');
        }
        const hit=sample(x,y);if(hit)return hit==='blocked'?null:hit;
        let result=null;const r=clamp(finite(slop,0),0,5);if(r)for(const [dx,dy]of [[r,0],[-r,0],[0,r],[0,-r]]){
          const v=sample(x+dx,y+dy);if(!v||v==='blocked')continue;if(result&&result!==v)return null;result=v;}
        return result;
      }
      if(bounded!==q0){
        for(let j=0;j<pickMeshes.length;j++){
          const n=pickMeshes[j];if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
          bounds[j].copy(n.geometry.boundingBox).applyMatrix4(n.matrixWorld);
        }
        bounded=q0;
      }
      function sample(x,y){
        const u=(x-box.left)/box.width,v=(y-box.top)/box.height;
        if(u<0||u>1||v<0||v>1)return 'blocked';
        // Captions float over the bench. Never activate a hidden control through them.
        for(const n of Object.values(labels)){
          if(!n.visible)continue;
          sourceP.copy(n.position).project(camera);
          if(Math.abs(u*2-1-sourceP.x)<=n.scale.x/(camera.right-camera.left)
              &&Math.abs(1-v*2-sourceP.y)<=n.scale.y/(camera.top-camera.bottom))return 'blocked';
        }
        mouse.set(u*2-1,1-v*2);ray.setFromCamera(mouse,camera);
        candidates.length=0;let nearControl=false;
        for(let j=0;j<pickMeshes.length;j++){
          if(!ray.ray.intersectsBox(bounds[j]))continue;
          candidates.push(pickMeshes[j]);nearControl||=kind.has(pickMeshes[j]);
        }
        if(!nearControl&&!slop)return null;
        const head=ray.intersectObjects(candidates,false)[0];
        if(!head)return null;
        const hit=kind.get(head.object);
        return !hit||loadLimit(q0,hit)?'blocked':hit;
      }
      const exact=sample(x,y);
      if(exact)return exact==='blocked'?null:exact;
      // Limited forgiveness on empty glass-free background; ambiguous taps do nothing.
      const r=clamp(finite(slop,0),0,5);if(!r)return null;
      let target=null;
      for(const [dx,dy] of [[r,0],[-r,0],[0,r],[0,-r]]){
        const nearby=sample(x+dx,y+dy);
        if(!nearby||nearby==='blocked')continue;
        if(target&&nearby!==target)return null;
        target=nearby;
      }
      return target;
    }
    // Cup selection is only an edit-field shortcut. It never changes solution,
    // contacts, probe readings, records or the existing pick()/hall contracts.
    const cellWalls=new Map(['zinc','copper'].map(k=>[rig.getObjectByName('glass-wall-'+k),k])),
      cellRay=new T.Raycaster(),cellUV=new T.Vector2();let cellBroken=false;
    const cellLive=o=>{for(let n=o;n;n=n.parent){if(n.visible===false)return false;if(n===scene)return true;}return false;};
    function currentCellHardware(){
      const a=[];scene.traverseVisible(n=>{
        if(n.isMesh&&!n.userData.notHardware&&n.renderOrder>=0&&!n.name.endsWith('-contact-symbol')&&!n.name.endsWith('-path-direction-head')&&n.layers.test(camera.layers))a.push(n);
      });return a;
    }
    function cellHit(x,y,requireFrame=true){
      if(host||dead||meterSide||cellBroken||requireFrame&&!hasPresented()||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const rect=surfaceRect();if(!validSurface(rect))return null;
      const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height;
      if(u<0||u>1||v<0||v>1)return null;
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      for(const n of Object.values(labels)){
        if(!n.visible)continue;
        sourceP.copy(n.position).project(camera);
        if(Math.abs(u*2-1-sourceP.x)<=n.scale.x/(camera.right-camera.left)&&
           Math.abs(1-v*2-sourceP.y)<=n.scale.y/(camera.top-camera.bottom))return null;
      }
      cellUV.set(u*2-1,1-v*2);cellRay.setFromCamera(cellUV,camera);cellRay.near=camera.near;cellRay.far=camera.far;
      const visible=m=>m&&m.visible!==false&&m.depthTest!==false&&m.colorWrite!==false&&m.opacity>0,
        hitMaterial=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material,
        hits=cellRay.intersectObjects(currentCellHardware().filter(n=>[n.material].flat().some(visible)),false).filter(h=>visible(hitMaterial(h))),
        wall=hits[0]?.object,id=cellWalls.get(wall);
      if(!id||wall.material!==glass||wall.geometry!==bowl)return null;
      // Do not choose a cup through an overlapping second vessel or an
      // apparently solid electrode/stand seen inside the first glass wall.
      const far=hits.filter(h=>h.object===wall).at(-1)?.distance;
      if(!Number.isFinite(far)||hits.some(h=>cellWalls.has(h.object)&&h.object!==wall||
        h.distance>hits[0].distance+1e-6&&h.distance<far-1e-6&&h.object!==wall&&
        (!hitMaterial(h).transparent||hitMaterial(h).opacity>=.80)))return null;
      return {id,wall};
    }
    const pickCell=(x,y)=>cellHit(x,y)?.id??null;
    const sameProperty=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
    function cellBorrow(owner,key,run){
      const original=owner?.[key],own=Object.getOwnPropertyDescriptor(owner,key);if(typeof original!=='function'||own&&!Object.hasOwn(own,'value'))return null;
      const wrapper=function(...args){return run(original,this,args);},desc=own?{...own,value:wrapper}:{value:wrapper,writable:true,enumerable:false,configurable:true};
      try{Object.defineProperty(owner,key,desc);if(owner[key]!==wrapper)return null;}catch(_){return null;}
      return ()=>{try{if(!sameProperty(desc,Object.getOwnPropertyDescriptor(owner,key)))return false;
        if(own)Object.defineProperty(owner,key,own);else if(!Reflect.deleteProperty(owner,key))return false;
        return owner[key]===original&&sameProperty(own,Object.getOwnPropertyDescriptor(owner,key));}catch(_){return false;}};
    }
    function cellStamp(){
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      return [q0?.paramsExact?.zinc,q0?.paramsExact?.copper,...camera.matrixWorld.elements,...camera.projectionMatrix.elements,
        ...currentCellHardware().flatMap(n=>{const g=n.geometry,m=n.material;return [n.id,cellLive(n),n.layers.mask,g?.id,g?.attributes?.position?.version,g?.index?.version,
          g?.drawRange?.start,g?.drawRange?.count,...[m].flat().flatMap(t=>[t?.id,t?.visible,t?.opacity,t?.transparent,t?.depthTest,t?.colorWrite,t?.side]),...n.matrixWorld.elements];}),
        ...Object.values(labels).flatMap(n=>[n.id,n.visible,...n.matrixWorld.elements])].join('|');
    }
    function currentCellProof(id){
      const a=cellProof,r=surfaceRect(),gl=renderer.getContext?.();
      return !!a&&a.id===id&&a.source===q0&&renderer.info?.render?.frame===a.frame&&gl===a.gl&&contextReady(gl)&&
        sameSurface(a.rect,r)&&a.rect.left===r.left&&a.rect.top===r.top&&drawingSize(gl).every((n,i)=>n===a.buffer[i])&&cellStamp()===a.stamp;
    }
    function verifyCell(x,y,id,keepPress=false){
      const mayRead=hasPresented()||currentCellProof(id);cellProof=null;
      if(!mayRead)return false;
      const hit=cellHit(x,y,false);if(hit?.id!==id)return false;
      const n=hit.wall,g=n.geometry,m=n.material,pos=g.attributes.position,index=g.index,count=index?.count,gl=renderer.getContext?.(),rect=surfaceRect(),
        size=drawingSize(gl),frame=renderer.info?.render?.frame,source=q0,stamp=cellStamp(),
        pa=pos.array,ia=index?.array,pv=pos.version,iv=index?.version,side=m.side,matrix=n.matrixWorld.clone();
      if(!index||!Number.isSafeInteger(count)||count<=0||count%3||g.drawRange.start!==0||g.drawRange.count<count||!gl||
        !size.every(v=>Number.isSafeInteger(v)&&v>1)||!Number.isSafeInteger(frame)||!m.transparent||!m.forceSinglePass||m.opacity<=0||!m.colorWrite||!m.depthTest)return false;
      const same=()=>cellLive(n)&&n.geometry===g&&n.material===m&&g.attributes.position===pos&&g.index===index&&
        pos.array===pa&&index.array===ia&&pos.version===pv&&index.version===iv&&index.count===count&&g.drawRange.start===0&&g.drawRange.count>=count&&
        m.visible===true&&m.transparent&&m.forceSinglePass&&m.opacity>0&&m.colorWrite&&m.depthTest&&m.side===side&&n.matrixWorld.equals(matrix);
      const defaultSurface=()=>{try{
        const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
        return renderer.getContext()===gl&&gl.isContextLost()===false&&renderer.getRenderTarget()===null&&renderer.getScissorTest()===false&&
          gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.isEnabled(gl.SCISSOR_TEST)===false&&
          vp?.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===size[0]&&vp[3]===size[1]&&mask?.length===4&&Array.from(mask).every(v=>v===true);
      }catch(_){return false;}};
      let good=true,running=false,calls=0,after=0,complete=0;const releases=[];
      const retain=u=>{if(u)releases.push(u);else good=false;};
      retain(cellBorrow(renderer,'renderBufferDirect',(direct,owner,args)=>{
        if(running){good=false;return Reflect.apply(direct,owner,args);}
        const [eye,world,geo,mat,obj,group]=args;if(obj!==n)return Reflect.apply(direct,owner,args);
        if(owner!==renderer||eye!==camera||world!==scene||geo!==g||mat!==m||group!==null||!same()||renderer.info.render.frame!==frame+1)good=false;
        calls++;let primitives=0,finished=0;const inner=[],before=renderer.info.render.triangles;
        for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
          if(typeof gl[key]!=='function'){if(!key.endsWith('Instanced'))good=false;continue;}
          const release=cellBorrow(gl,key,(raw,self,a)=>{
            primitives++;
            const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[ia.BYTES_PER_ELEMENT];
            if(key!=='drawElements'||self!==gl||a.length!==4||a[0]!==gl.TRIANGLES||a[1]!==count||a[2]!==type||a[3]!==0||!defaultSurface())good=false;
            let ok=false;try{const v=Reflect.apply(raw,self,a);ok=true;return v;}finally{if(ok)finished++;else good=false;}
          });
          if(release)inner.push(release);else good=false;
        }
        running=true;try{return Reflect.apply(direct,owner,args);}finally{
          running=false;for(const r of inner.reverse())if(!r()){good=false;cellBroken=true;}
          if(primitives!==1||finished!==1||renderer.info.render.triangles-before!==count/3||!same())good=false;
        }
      }));
      retain(cellBorrow(n,'onAfterRender',(orig,owner,a)=>{
        const r=Reflect.apply(orig,owner,a);
        if(owner===n&&a[0]===renderer&&a[1]===scene&&a[2]===camera&&a[3]===g&&a[4]===m&&a[5]===null&&calls===1&&same())after++;
        return r;
      }));
      retain(cellBorrow(scene,'onAfterRender',(orig,owner,a)=>{
        const r=Reflect.apply(orig,owner,a);
        if(owner===scene&&a[0]===renderer&&a[1]===scene&&a[2]===camera&&renderer.info.render.frame===frame+1)complete++;
        return r;
      }));
      // This extra draw is solely the explicit focus request. Retire the old
      // general stage receipt; the ordinary controller schedules its own draw.
      submitted=null;try{if(good)renderer.render(scene,camera);}catch(_){good=false;}
      finally{for(const r of releases.reverse())if(!r()){good=false;cellBroken=true;}}
      const next=surfaceRect(),now=drawingSize(gl);
      if(!good||cellBroken||calls!==1||after!==1||complete!==1||renderer.info.render.frame!==frame+1||!defaultSurface()||
        q0!==source||!same()||!sameSurface(rect,next)||rect.left!==next.left||rect.top!==next.top||now.some((n,i)=>n!==size[i])||cellStamp()!==stamp)return false;
      if(cellHit(x,y,false)?.wall!==n)return false;
      if(keepPress)cellProof={id,source,gl,rect:{left:next.left,top:next.top,width:next.width,height:next.height},buffer:now,frame:frame+1,stamp};
      return true;
    }
    const retireCellProof=()=>{cellProof=null;};
    // Hall projection is performed from the existing world eye, not a second renderer.
    // Screen-pinned captions belong only to the standalone viewport. The same
    // engraved electrode labels, apparatus, particles and signed LCD stay here.
    let hallState=null,prepared=null;
    const hallCast=new T.Raycaster(),hallUV=new T.Vector2(),hallInv=new T.Matrix4(),hallUp=new T.Vector3(),hallRight=new T.Vector3(),hallLift=new T.Vector3(),hallScale=new T.Vector3(),hallP=new T.Vector3(),hallPX=new T.Vector3(),hallPY=new T.Vector3();
    const inWorld=n=>{for(let p=n;p;p=p.parent)if(!p.visible)return false;return true;};
    function hallRect(r){return !!r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0;}
    function updateHall(o={}){
      const q=o.solution??o.snapshot??o.model;
      if(!host||dead||q?.ok!==true||!q.params||!q.directions)return false;
      prepared=null;
      const f=paintModel(o,q);
      hallState={q,stationary:!meterSide&&o.showStationary===true&&f.on&&!f.actualE&&!f.actualN&&!f.actualP&&q.directions.electrons==='zn-to-cu'&&q.directions.current==='cu-to-zn'&&q.directions.anions==='to-zn'&&q.directions.cations==='to-cu'};
      for(const s of Object.values(labels))s.visible=false;
      for(const n of shadows)n.visible=false;
      if(meterSide)for(const a of labelItems){a.spr.visible=false;a.tether.visible=false;}
      steady.visible=hallState.stationary;
      return true;
    }
    function presentHall(view,rect){
      prepared=null;
      if(!host||dead||!hallState||!view?.isCamera||!hallRect(rect)||!inWorld(scene))return false;
      view.updateWorldMatrix(true,false);scene.updateWorldMatrix(true,true);
      hallInv.copy(rig.matrixWorld).invert();hallUp.setFromMatrixColumn(view.matrixWorld,1).normalize();
      hallRight.setFromMatrixColumn(view.matrixWorld,0).normalize();hallLift.copy(hallUp).transformDirection(hallInv);
      const signs=[];
      if(hallState.stationary){
        const radius=.385,icon=1.46;
        for(const g of fixedGuides){
          const {head,glyph,home,offset}=g;
          head.position.copy(home.point);head.quaternion.setFromUnitVectors(UP,home.axis);head.userData.at=home.u;
          head.scale.set(radius,2.2*radius,radius);glyph.scale.set(icon,icon,1);
          glyph.position.copy(head.position).addScaledVector(hallLift,(icon*.55+radius)*offset);
          glyph.visible=true;signs.push({sprite:glyph,kind:glyph.name});
        }
      }else if(!meterSide){
        for(const a of labelItems){
          a.tether.visible=false;a.spr.visible=a.g.visible;
          if(a.g.visible)signs.push({sprite:a.spr,kind:a.kind});
        }
      }
      scene.updateWorldMatrix(true,true);
      // Retain the actual moving markers. At overlapping projections omit an
      // ambiguous billboard, never move it to the other carrier. Prefer one
      // unambiguous sign per direction before admitting the extra copies.
      const positions=[];
      for(const row of signs){const s=row.sprite;s.visible=false;s.getWorldPosition(hallP);s.getWorldScale(hallScale);
        hallPX.copy(hallP).addScaledVector(hallRight,hallScale.x*.5).project(view);
        hallPY.copy(hallP).addScaledVector(hallUp,hallScale.y*.5).project(view);
        hallP.project(view);
        const x=hallP.x,y=hallP.y,dx=Math.abs(hallPX.x-x),dy=Math.abs(hallPY.y-y);
        if([x,y,dx,dy,hallP.z].every(Number.isFinite)&&Math.abs(hallP.z)<1&&Math.abs(x)+dx<1&&Math.abs(y)+dy<1)positions.push({...row,x,y,dx,dy,depth:hallP.z});
      }
      positions.sort((a,b)=>a.depth-b.depth);const accepted=[];
      const admit=p=>{if(accepted.includes(p)||accepted.some(o=>Math.abs(p.x-o.x)<p.dx+o.dx+3/rect.width&&Math.abs(p.y-o.y)<p.dy+o.dy+3/rect.height))return false;accepted.push(p);p.sprite.visible=true;return true;};
      for(const k of new Set(positions.map(p=>p.kind)))positions.some(p=>p.kind===k&&admit(p));
      for(const p of positions)admit(p);
      prepared={q:q0,view,world:view.matrixWorld.clone(),projection:view.projectionMatrix.clone(),model:scene.matrixWorld.clone(),rect:[rect.left,rect.top,rect.width,rect.height]};
      return true;
    }
    // Geometry only: the Walk host must separately confirm that its renderer
    // actually submitted this view before granting a pointer/record lease.
    function pickHall(world,view,rect,x,y){
      const d=prepared;
      if(!host||dead||!d||d.q!==q0||d.view!==view||!world?.isScene||world.getObjectById(scene.id)!==scene||!hallRect(rect)||!Number.isFinite(x)||!Number.isFinite(y)||
        ![rect.left,rect.top,rect.width,rect.height].every((n,i)=>n===d.rect[i])||x<rect.left||x>=rect.left+rect.width||y<rect.top||y>=rect.top+rect.height||!inWorld(scene))return null;
      view.updateWorldMatrix(true,false);scene.updateWorldMatrix(true,true);
      if(!view.matrixWorld.equals(d.world)||!view.projectionMatrix.equals(d.projection)||!scene.matrixWorld.equals(d.model))return null;
      const objects=(meterSide?pickMeshes.concat(probeMeshes):pickMeshes).filter(n=>inWorld(n)&&n.material.depthTest!==false&&n.material.opacity>.10&&n.material.colorWrite!==false),hardware=new Set(objects);
      hallUV.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);hallCast.setFromCamera(hallUV,view);hallCast.near=0;hallCast.far=Infinity;
      const hit=hallCast.intersectObjects(objects,false)[0];if(!hit)return null;
      const k=kind.get(hit.object),target=meterSide?probeKind.get(hit.object)||(k==='load-less'||k==='load-more'?k:null):k;
      if(!target||loadLimit(q0,target))return null;
      hallCast.far=hit.distance+1e-6;
      const first=hallCast.intersectObject(world,true).find(h=>{
        const n=h.object,m=Array.isArray(n.material)?n.material[h.face?.materialIndex??0]:n.material;
        if(!n.isMesh||!inWorld(n)||!m||m.visible===false||m.depthTest===false||m.colorWrite===false||m.opacity<=.10)return false;
        if(scene.getObjectById(n.id)===n)return hardware.has(n);
        return !n.userData.notHardware&&n.renderOrder>=0;
      });
      hallCast.far=Infinity;
      return first?.object===hit.object?target:null;
    }
    function destroy(){if(dead)return;dead=true;submitted=null;prepared=null;hallState=null;if(host)scene.removeFromParent();scene.clear();assets.forEach(x=>x.dispose());assets.clear();renderer?.dispose();
      if(canvas?.style)canvas.style.background=former??'';}
    if(host){scene.name='Original virtual galvanic-cell apparatus in shared scene';host.parent.add(scene);return Object.freeze({root:scene,update:updateHall,present:presentHall,pick:pickHall,showKeyPress,destroy});}
    return Object.freeze({render,hasPresented,project,pick,pickCell,verifyCell,retireCellProof,showKeyPress,destroy});
  }
  return Object.freeze({create,buildInHall,defaults,liquidSurfaceY:LIQ,leftElectrodeX:-CX-.99,rightElectrodeX:CX+.99});
});
