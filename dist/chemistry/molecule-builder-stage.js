/* Ball-and-stick construction stage. Core provides the graph, draft positions
 * and model match. No inferred chemical stability or atomic-size measurement. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MoleculeBuilderStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,MAX=8;
  const defaults=Object.freeze({azimuth:340,elevation:17,zoom:1});
  const elements={
    H:{radius:.246,body:'#e9e8d4',shade:'#586860',wash:'#e9ece1'},
    C:{radius:.385,body:'#597775',shade:'#345952',wash:'#dce8df'},
    N:{radius:.364,body:'#6b9ec6',shade:'#3d6b90',wash:'#e0e9ef'},
    O:{radius:.379,body:'#ce7f64',shade:'#925941',wash:'#f1e5d7'}
  };
  const finite=(n,d)=>Number.isFinite(n)?n:d,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const isPos=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
  const safeId=id=>typeof id==='string'&&id.length>0&&id.length<=32;
  function create(canvas){
    const T=root.THREE,Orbit=root.BuoyancyOrbit;
    if(!T||!Orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf3f7ec,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const display=root.ChemistryPresentation.create(renderer,canvas);
    const prior=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 46% 35%,#fffff4 0%,#f1f7ed 58%,#e6f2e8 100%)';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.024,125),assets=new Set();
    const keep=g=>{assets.add(g);return g;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const basic=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const satin=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:24,specular:'#afc4b7',...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif', mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function art(w,h,fn){
      const c=root.document.createElement('canvas');c.width=w;c.height=h;if(fn)fn(c.getContext('2d'),w,h);return c;
    }
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(art(w,h,draw)));t.colorSpace=T.SRGBColorSpace;
      t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    function text(c,s,x,y,h,fill,w,font=cn){
      c.font='700 '+h+'px '+font;c.textBaseline='middle';c.textAlign='center';c.fillStyle=fill;c.fillText(s,x,y,w);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>art(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(0,3,w,h);g.addColorStop(0,'#fcfff2');g.addColorStop(.36,'#dcecdf');
      g.addColorStop(.75,'#9ab5a9');g.addColorStop(1,'#bfd4cb');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffef5';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(9+i*2,5,18,78);c.fillRect(72,14,10,53);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const glaze=(c,r=.15,o={})=>satin(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xfffff6,0xb5d0c3,1.57));
    put(scene,new T.DirectionalLight(0xffeccd,1.45),-4,9,7);
    put(scene,new T.DirectionalLight(0xd0f4f4,.88),6,2,-8);
    const atlas=new Map(Object.entries(elements).map(([id,sty])=>{
      const porcelain=tex(150,104,(c,w,h)=>{
        c.fillStyle='#fffaf1';c.fillRect(0,0,w,h);
        for(let i=0;i<730;i++){
          c.fillStyle=i%2?'rgba(131,160,149,.10)':'rgba(253,250,238,.24)';
          c.fillRect((i*449.371)%w,(i*323.475)%h,1+(i%3),1+(i%2));
        }
      });
      return [id,glaze(sty.body,id==='H'?.086:.095,{map:porcelain,shininess:21,specular:'#8ba698'})];
    }));
    const single=glaze('#b3aa91',.265,{shininess:46}),
      doubled=glaze('#7f9e93',.245,{shininess:43}),tripled=glaze('#68867c',.213,{shininess:40}),
      domainMat=glaze('#866ea4',.088,{transparent:true,opacity:.275,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,shininess:26}),
      domainEdge=basic('#7f72a1',{transparent:true,opacity:.56,depthWrite:false}),
      pickRingMat=basic('#9b632f',{transparent:true,opacity:.93,depthWrite:false,depthTest:true});
    // Offset the sphere's tessellation poles from the canonical instrument
    // axes; an exact bottom-view ray then crosses faces, not a float seam.
    const sphere=keep(new T.SphereGeometry(1,44,30).rotateZ(.088).rotateX(.067)),rod=keep(new T.CylinderGeometry(1,1,1,32)),cube=keep(new T.BoxGeometry());
    const domainGeom=keep(new T.SphereGeometry(1,30,20));
    const model=group(scene,'molecule-builder-model'),atoms=group(model,'atom-spheres'),
      bonds=group(model,'bond-rods'),domain=group(model,'lone-pair-domains'),
      choices=group(scene,'selected-atom-brackets'),placement=group(scene,'noncolor-atom-labels');
    let W=1,He=1,Dpr=0,dead=false,shown=[],bondNodes=[],domainNodes=[],validMesh=[],drawKey=null,labelShown=true,ready=false;
    const atomMap=new Map(),bondMap=new Map(),domainMap=[],axisUp=new T.Vector3(0,1,0),
      home=Orbit.pose(defaults,[0,0,0],1).position,ref=new T.Vector3(...home);
    const scratch=new T.Vector3(),cursor=new T.Vector2(),ray=new T.Raycaster();
    const emptyMap=tex(420,114,(c,w,h)=>{
      c.clearRect(0,0,w,h);text(c,'先放一个原子',w*.5,h*.5,61,'#698578',w*.93);
    });
    const empty=put(placement,new T.Sprite(keep(new T.SpriteMaterial({map:emptyMap,transparent:true,depthWrite:false,depthTest:false}))));
    empty.name='empty-construction-hint';empty.renderOrder=109;empty.visible=false;
    function builtAtom(id){
      const g=group(atoms,'atom-'+id),m=mesh(g,sphere,atlas.get('H'),'sphere-'+id),
        positionGroup=group(placement,'atom-labeling-'+id),
        texture=tex(190,95),sprite=put(positionGroup,new T.Sprite(keep(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false}))));
      sprite.name='identity-'+id;sprite.renderOrder=114;
      const Lg=keep(new T.BufferGeometry()),p=new T.Float32BufferAttribute(new Float32Array(9),3);
      Lg.setAttribute('position',p);
      const Lm=keep(new T.LineBasicMaterial({color:'#648b7e',opacity:.687,transparent:true,depthWrite:false,depthTest:false}));
      const lead=put(positionGroup,new T.Line(Lg,Lm));lead.name='label-pointer-'+id;lead.renderOrder=112;lead.frustumCulled=false;
      const cue=group(choices,'selected-atom-'+id),pieces=[];
      for(let i=0;i<4;i++){
        const hinge=group(cue,'selection-quadrant-'+i);hinge.rotation.z=TAU*i/4+PI*.25;
        const long0=mesh(hinge,cube,pickRingMat,'outer-selection-stroke'),long1=mesh(hinge,cube,pickRingMat,'other-selection-stroke');
        long0.scale.set(.174,.029,.018);long0.position.x=.958;long0.position.y=.113;
        long1.scale.set(.028,.176,.018);long1.position.x=1.033;long1.position.y=.035;
        pieces.push(long0,long1);
      }
      for(const mark of pieces)mark.renderOrder=19;
      return {id,g,m,positionGroup,sprite,texture,Lm,lineGeometry:Lg,lead,p,cue,kind:'H',radius:0,wordKey:null,degenerate:false};
    }
    function resizeLabel(n,on){
      const key=[n.id,n.kind,on].join('|');if(key===n.wordKey)return;
      n.wordKey=key;const skin=elements[n.kind],im=n.texture.image,c=im.getContext('2d'),w=im.width,h=im.height;
      c.fillStyle=on?'#fff0cf':'#f8faef';c.fillRect(0,0,w,h);
      c.fillStyle=skin.wash;c.fillRect(6,6,86,h-12);
      c.strokeStyle=on?'#a87542':'#9dbcae';c.lineWidth=on?6:3;c.strokeRect(2,2,w-4,h-4);
      text(c,n.kind,49,h*.54,56,skin.shade,72,mono);
      const word=n.id.replace(/^a(\d+)$/i,'$1');
      text(c,word,140,h*.53,word.length<=3?42:33,'#4a6a60',80,mono);
      c.fillStyle=on?'#a87542':'#b1c9bd';c.fillRect(91,18,3,h-37);
      n.texture.needsUpdate=true;n.Lm.color.set(on?'#9d693a':skin.shade);
      n.sprite.userData={elementsAndNumber:true,id:n.id,label:n.kind+' '+word,selected:on};
    }
    function builtBond(id){
      const g=group(bonds,'bond-'+id),physical=[];
      for(let i=0;i<3;i++)physical.push(mesh(g,rod,single,'bond-rod'));
      return {id,g,physical};
    }
    function buildDomain(i){
      const g=group(domain,'optional-domain-'+i),
        lobe=mesh(g,domainGeom,domainMat,'electron-domain-volume'),
        stamp=mesh(g,domainGeom,domainEdge,'domain-soft-rim');
      lobe.renderOrder=9;stamp.renderOrder=8;return {g,lobe,stamp};
    }
    function placeRod(mesh,left,right,radius){
      const V=scratch.copy(right).sub(left),length=V.length();
      if(!Number.isFinite(length)||length<=1e-7){mesh.visible=false;return;}
      mesh.position.copy(right).add(left).multiplyScalar(.5);
      mesh.scale.set(radius,length,radius);mesh.quaternion.setFromUnitVectors(axisUp,V.normalize());mesh.visible=true;
    }
    function resolve(o){
      const state=o.graph??{},result=o.result??{},l=o.layout??result.positions??{},
        raw=Array.isArray(state.atoms)?state.atoms:[],rawB=Array.isArray(state.bonds)?state.bonds:[];
      const atoms=raw.filter(a=>safeId(a?.id)&&Object.hasOwn(elements,a?.element)&&isPos(l[a.id])).slice(0,MAX)
        .map(a=>({id:a.id,kind:a.element,p:l[a.id]}));
      const ids=new Set(atoms.map(a=>a.id)),bonds=rawB.filter(b=>ids.has(b?.a)&&ids.has(b?.b)&&b.a!==b.b&&[1,2,3].includes(b.order))
        .map(b=>({id:safeId(b.id)?b.id:[b.a,b.b].sort().join('-'),a:b.a,b:b.b,order:b.order}));
      const matched=result.status==='matched'&&safeId(result.matched),
        domains=o.showLonePairs===true&&matched&&Array.isArray(result.model?.lonePairDomains)
        ?result.model.lonePairDomains.filter(p=>ids.has(p?.center)&&isPos(p?.direction))
        :[];
      return {atoms,bonds,domains,matched,resultId:matched?result.model?.id??result.matched:null};
    }
    const validKind=new Set(['H','C','N','O']);
    function sync(all){
      const key=JSON.stringify([all.atoms,all.bonds,all.domains,all.resultId]);
      if(key===drawKey)return;
      drawKey=key;validMesh=[];shown=[];bondNodes=[];domainNodes=[];
      const atomIds=new Set(all.atoms.map(x=>x.id));
      for(const [id,n] of atomMap)if(!atomIds.has(id)){
        n.g.removeFromParent();n.positionGroup.removeFromParent();n.cue.removeFromParent();atomMap.delete(id);
        for(const asset of [n.texture,n.sprite.material,n.Lm,n.lineGeometry]){assets.delete(asset);asset.dispose();}
      }
      const bIds=new Set(all.bonds.map(x=>x.id));
      for(const [id,n] of bondMap)if(!bIds.has(id)){n.g.removeFromParent();bondMap.delete(id);}
      let ratio=1;
      for(let i=0;i<all.atoms.length;i++)for(let j=i+1;j<all.atoms.length;j++){
        const A=all.atoms[i],B=all.atoms[j],d=Math.hypot(...A.p.map((x,k)=>x-B.p[k]));
        if(d>1e-8)ratio=Math.min(ratio,d*.795/(elements[A.kind].radius+elements[B.kind].radius));
      }
      for(const a0 of all.atoms){
        if(!validKind.has(a0.kind))continue;
        let n=atomMap.get(a0.id);
        if(!n){n=builtAtom(a0.id);atomMap.set(a0.id,n);}
        const conflict=shown.some(other=>other.g.position.distanceToSquared(scratch.set(...a0.p))<=1e-16);
        n.kind=a0.kind;n.g.position.set(...a0.p);n.radius=elements[a0.kind].radius*ratio;
        n.m.scale.setScalar(n.radius);n.m.material=atlas.get(n.kind);n.g.visible=!conflict;
        n.degenerate=conflict;n.m.userData={atomId:n.id,element:n.kind,physicalPick:true};
        n.g.userData={id:n.id,element:n.kind,radius:n.radius,coordinates:a0.p.slice(),
          notLiteralAtomicRadius:true,holdingCorePosition:true};
        if(!conflict)validMesh.push(n.m);
        shown.push(n);
      }
      for(const b of all.bonds){
        let R=bondMap.get(b.id);if(!R){R=builtBond(b.id);bondMap.set(b.id,R);}
        const A=atomMap.get(b.a),B=atomMap.get(b.b),av=A.g.position,bv=B.g.position,
          d=new T.Vector3().subVectors(bv,av),length=d.length();
        R.g.visible=length>1e-8&&A.g.visible&&B.g.visible;
        R.g.userData={a:b.a,b:b.b,order:b.order,axisLength: length,oneElectronDomainForMultipleBond:true};
        if(!R.g.visible)continue;
        d.divideScalar(length);
        const perp=new T.Vector3().crossVectors(d,ref),alt=new T.Vector3();
        if(perp.lengthSq()<1e-6)perp.crossVectors(d,Math.abs(d.y)<.86?axisUp:new T.Vector3(0,0,1));
        perp.normalize();alt.crossVectors(d,perp).normalize();
        const m=Math.min(A.radius,B.radius),radius=m*(b.order===1?.278:b.order===2?.175:.147);
        const offsets=b.order===1?[[0,0]]:b.order===2?[[-.367,0],[.367,0]]:[[-.626,-.174],[0,.348],[.626,-.174]],
          mat=b.order===1?single:b.order===2?doubled:tripled;
        for(const [i,rod] of R.physical.entries()){
          if(i>=offsets.length){rod.visible=false;continue;}
          const [x,y]=offsets[i],offset=new T.Vector3().addScaledVector(perp,m*x).addScaledVector(alt,m*y),
            s=offset.lengthSq();
          // Hide the whole end cap in the faceted atom, not just its center.
          // The 44×30 sphere encloses a .99-radius ball; leave the shaft axis unchanged.
          const inset=R=>Math.min(Math.sqrt(Math.max(0,R*R-s))*.859,
            Math.sqrt(Math.max(0,(.99*R)**2-(Math.sqrt(s)+radius)**2)));
          const p=av.clone().add(offset).addScaledVector(d,inset(A.radius)),
            q=bv.clone().add(offset).addScaledVector(d,-inset(B.radius));
          rod.material=mat;placeRod(rod,p,q,radius);
          rod.userData={bondId:b.id,order:b.order,offset:offset.toArray(),realRodRadius:radius,
            worldEndpoints:[p.toArray(),q.toArray()],notARadiusOrLengthMeasurement:true};
          if(rod.visible)validMesh.push(rod);
        }
        bondNodes.push(R);
      }
      for(const n of domainMap)n.g.visible=false;
      for(const [i,d] of all.domains.entries()){
        const a0=atomMap.get(d.center),p=new T.Vector3(...d.direction),base=a0.radius;
        if(p.lengthSq()<1e-8||a0.degenerate)continue;
        if(!domainMap[i])domainMap[i]=buildDomain(i);
        const item=domainMap[i];p.normalize();item.g.visible=true;
        item.g.position.copy(a0.g.position).addScaledVector(p,base*1.56);
        item.g.quaternion.setFromUnitVectors(axisUp,p);
        item.lobe.scale.set(base*.61,base*.96,base*.61);
        item.stamp.visible=false;
        item.g.userData={center:d.center,normalizedDirection:p.toArray(),isNotAStationaryElectron:true,
          illustrativeSpace:true};
        domainNodes.push(item);
      }
      model.userData={matched:all.matched,modelId:all.resultId,coordinateIsNotAngstrom:true,
        shownAtMost:MAX,anInvalidDrawingRemainsADraft:true,doesNotClaimStability:true};
    }

    // A protractor belongs to the plane through the three selected nuclei.
    // Its radius is a drawing aid and does not encode a physical bond length.
    const ruler=group(model,'bond-protractor'),rim=basic('#a44719'),
      wash=basic('#f1a053',{transparent:true,opacity:.34,depthWrite:false,side:T.DoubleSide});
    const faceNormal=new T.Vector3(),faceUp=new T.Vector3();
    let activeAngle=null,reading=null;
    function measureAngle(o){
      const angle=o.result?.status==='matched'?o.result.model?.angles?.[o.angleIndex]:null;
      ruler.visible=!!angle;reading=null;
      if(angle===activeAngle)return;
      activeAngle=angle;
      for(const part of [...ruler.children]){
        if(part.geometry!==rod){assets.delete(part.geometry);part.geometry.dispose();}
        part.removeFromParent();
      }
      if(!angle)return;
      const {a,center,b}=angle,c=atomMap.get(center).g.position;
      const u=atomMap.get(a).g.position.clone().sub(c).normalize(),
        v=atomMap.get(b).g.position.clone().sub(c).normalize();
      faceNormal.crossVectors(u,v);
      const theta=Math.atan2(faceNormal.length(),u.dot(v));
      // A straight angle has no unique plane. Pick one containing both bonds.
      if(faceNormal.lengthSq()<1e-14)faceNormal.crossVectors(u,Math.abs(u.y)<.9?axisUp:new T.Vector3(0,0,1));
      faceNormal.normalize();
      const tangent=new T.Vector3().crossVectors(faceNormal,u);
      faceUp.copy(u).multiplyScalar(Math.cos(theta/2)).addScaledVector(tangent,Math.sin(theta/2));
      ruler.position.copy(c);
      ruler.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u,tangent,faceNormal));
      const radius=.57;
      mesh(ruler,keep(new T.RingGeometry(.413,radius,72,1,0,theta)),wash,'angle-sector');
      mesh(ruler,keep(new T.TorusGeometry(radius,.014,9,72,theta)),rim,'angle-rim');
      const at=(t,r)=>new T.Vector3(r*Math.cos(t),r*Math.sin(t),0);
      for(let d=15;d<theta*180/PI-2;d+=15){
        const t=d*PI/180;
        placeRod(mesh(ruler,rod,rim,'angle-graduation'),at(t,d%45?.53:.486),at(t,radius),.009);
      }
      ruler.userData={a,center,b,degrees:theta*180/PI};
    }
    function readProjection(){
      if(!ruler.visible)return;
      const {a,b,center,degrees}=ruler.userData;
      const xy=id=>{
        const v=atomMap.get(id).g.getWorldPosition(new T.Vector3()).project(camera);
        return new T.Vector2(v.x*W*.5,v.y*He*.5);
      };
      const c=xy(center),first=xy(a).sub(c),second=xy(b).sub(c);
      // In an end-on view the projected direction is undefined at pixel scale.
      const projected=Math.min(first.length(),second.length())<2?null:
        Math.atan2(Math.abs(first.cross(second)),first.dot(second))*180/PI;
      reading={degrees,projected};
    }
    const gathered=[],P=new T.Vector3(),Q=new T.Vector3(),S=new T.Vector3(),camRot=new T.Quaternion(),move=new T.Vector3();
    function frame(o){
      const c=o.camera??{},view=o.view??'orbit',as=W/He;
      let X=0,Y=0,Z=0,n=0;
      for(const atom of shown)if(!atom.degenerate){X+=atom.g.position.x;Y+=atom.g.position.y;Z+=atom.g.position.z;n++;}
      if(n){X/=n;Y/=n;Z/=n;}
      const goal=[X,Y,Z],planeRead=view==='plane'&&ruler.visible;
      if(planeRead){
        camera.position.set(X,Y,Z).addScaledVector(faceNormal,28);camera.up.copy(faceUp);
      }else if(view==='top'){camera.position.set(X,Y+28,Z);camera.up.set(0,0,-1);}
      else if(view==='front'||view==='side'){camera.position.set(X+(view==='side'?28:0),Y,Z+(view==='side'?0:28));camera.up.set(0,1,0);}
      else{
        const p=Orbit.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},goal,28);
        camera.position.set(...p.position);camera.up.set(...p.up);
      }
      camera.lookAt(...goal);camera.updateMatrixWorld(true);
      const matrix=camera.matrixWorldInverse.elements;
      let L=Infinity,R=-Infinity,B=Infinity,U=-Infinity;
      gathered.length=0;
      for(const at of shown)if(!at.degenerate)gathered.push([at.g.position,at.radius*1.15]);
      for(const v of domainNodes)gathered.push([v.g.position,v.lobe.scale.y]);
      if(ruler.visible)gathered.push([ruler.position,.59]);
      if(!gathered.length)gathered.push([new T.Vector3(X,Y,Z),.85]);
      for(const [p,r] of gathered){
        const x=matrix[0]*p.x+matrix[4]*p.y+matrix[8]*p.z+matrix[12],
          y=matrix[1]*p.x+matrix[5]*p.y+matrix[9]*p.z+matrix[13];
        L=Math.min(L,x-r);R=Math.max(R,x+r);B=Math.min(B,y-r);U=Math.max(U,y+r);
      }
      const labelW=clamp(W*.145,44,68),labelH=labelW*.485,pad=W<420?12:18,
        widthAvail=labelShown?Math.max(W*.56,W-2*(labelW+pad+11)):W*.935,
        heightAvail=He*(He<440?.87:.83),
        // An explicit angle inspection has its own full-fit lens. The
        // user's free-orbit zoom/crop remains unchanged for the return.
        zoom=planeRead?1:clamp(finite(c.zoom,1),.65,2.52),crop=!planeRead&&c.allowCrop,
        marginFit=Math.max((R-L)*He/(2*widthAvail),(U-B)*He/(2*heightAvail),
          shown.length===1?1.09:shown.length===2?1.07:.91),
        minFull=Math.max((R-L)/(2*as*(labelShown?.86:.97)),(U-B)/(2*.96),.75),
        F=crop?marginFit/zoom:Math.max(minFull,marginFit/zoom),
        cx=(L+R)*.5,cy=(B+U)*.5;
      if(!Number.isFinite(F)||F<=0)return false;
      move.set(matrix[0]*cx+matrix[1]*cy,matrix[4]*cx+matrix[5]*cy,matrix[8]*cx+matrix[9]*cy);
      camera.position.add(move);camera.updateMatrixWorld(true);
      camera.top=F;camera.bottom=-F;camera.right=F*as;camera.left=-F*as;camera.updateProjectionMatrix();
      camera.getWorldQuaternion(camRot);
      return {F,labelW,labelH,worldPerPx:2*F/He,aspect:as,cropped:crop===true};
    }
    function adjust(rail,low,high,spacing){
      rail.sort((a,b)=>a.py-b.py || a.n.id.localeCompare(b.n.id,undefined,{numeric:true}));
      if(!rail.length)return;
      for(let i=0;i<rail.length;i++){
        const v=rail[i];v.y=clamp(v.py,low,high);
        if(i)v.y=Math.max(v.y,rail[i-1].y+spacing);
      }
      if(rail.at(-1).y>high){
        rail.at(-1).y=high;
        for(let i=rail.length-2;i>=0;i--)rail[i].y=Math.min(rail[i].y,rail[i+1].y-spacing);
      }
    }
    const css=(tmp,p)=>{tmp.copy(p).project(camera);return [(tmp.x+1)*W*.5,(1-tmp.y)*He*.5,tmp.z];};
    function unprojectWorld(x,y,mm,f,to){return to.set((x-W*.5)*f.worldPerPx,(He*.5-y)*f.worldPerPx,mm).applyMatrix4(camera.matrixWorld);}
    function placeUI(f,selected){
      const choose=selected instanceof Set?selected:new Set(Array.isArray(selected)?selected:[selected]),
        active=shown.filter(n=>!n.degenerate),left=[],right=[],half=f.labelW*.5;
      empty.visible=active.length===0;empty.position.copy(unprojectWorld(W*.5,He*.51,-10,f,P));
      const ew=clamp(W*.49,130,197);empty.scale.set(ew*f.worldPerPx,ew*.276*f.worldPerPx,1);
      let x0=Infinity,x1=-Infinity;
      const data=[];
      for(const n of shown){
        const is=choose.has(n.id),p=css(P,n.g.position),pr=n.radius/f.worldPerPx;
        n.positionGroup.visible=labelShown&&!n.degenerate;
        n.cue.visible=is&&!n.degenerate;
        if(n.cue.visible){
          n.cue.position.copy(n.g.position);n.cue.quaternion.copy(camRot);n.cue.scale.setScalar(n.radius*1.18);
          n.cue.userData={atomId:n.id,nonColorSelection:true};
        }
        if(n.degenerate)continue;
        resizeLabel(n,is);
        x0=Math.min(x0,p[0]-pr);x1=Math.max(x1,p[0]+pr);
        data.push({n,px:p[0],py:p[1],pr,y:0});
      }
      if(!labelShown||!data.length)return;
      // Reserve the projected measuring arc, even when the centre atom's
      // preferred label position falls in the gap between the two bonds.
      const marks=[];
      if(ruler.visible){
        const sweep=ruler.userData.degrees*PI/180;
        ruler.updateMatrixWorld(true);
        for(let i=0;i<=48;i++){
          const t=i*sweep/48,point=Q.set(.57*Math.cos(t),.57*Math.sin(t),0).applyMatrix4(ruler.matrixWorld);
          const [px,py]=css(P,point),pr=.032/f.worldPerPx;
          marks.push({px,py,pr});x0=Math.min(x0,px-pr);x1=Math.max(x1,px+pr);
        }
      }
      const obstacles=data.concat(marks);
      const hh=f.labelH*.5,xL=clamp(x0-half-12,half+9,W*.5-half-8),xR=clamp(x1+half+12,W*.5+half+8,W-half-9);
      const endXLeft=xL+half-1,endXRight=xR-half+1;
      const topo=new Map();
      for(const {g} of bondNodes)for(const id of [g.userData.a,g.userData.b])topo.set(id,(topo.get(id)||0)+1);
      function diskBox(atom,x,y){
        const dx=Math.max(0,Math.abs(atom.px-x)-half-2),dy=Math.max(0,Math.abs(atom.py-y)-hh-2);
        return dx*dx+dy*dy<(atom.pr+3)**2;
      }
      function fromSphere(atom,to){
        const dx=to[0]-atom.px,dy=to[1]-atom.py,n=Math.max(Math.hypot(dx,dy),1);
        return [atom.px+dx*(atom.pr+1.6)/n,atom.py+dy*(atom.pr+1.6)/n];
      }
      function isClear(atom,A,B){
        const dx=B[0]-A[0],dy=B[1]-A[1],span=dx*dx+dy*dy;
        return obstacles.every(other=>{
          if(other===atom)return true;
          const q=span<1e-5?0:clamp(((other.px-A[0])*dx+(other.py-A[1])*dy)/span,0,1);
          return Math.hypot(other.px-(A[0]+q*dx),other.py-(A[1]+q*dy))>=other.pr+1.6;
        });
      }
      function dock(atom,x,y,side,points){
        const item=atom.n,mark=item.sprite;
        // Explicit magnification can move the real subject into a side rail.
        // Opaque identity cards are not selectable atoms; never cover an
        // actual sphere, or a click on the printed H may hit oxygen below.
        // The original atom list remains available and fit restores cards.
        if(f.cropped&&data.some(other=>diskBox(other,x,y))){
          item.positionGroup.visible=false;
        }
        item.lead.visible=points!==null;
        if(points){
          for(let i=0;i<3;i++){
            const [x,y]=points[i];unprojectWorld(x,y,-10.3,f,P);item.p.setXYZ(i,P.x,P.y,P.z);
          }
          item.p.needsUpdate=true;
        }
        mark.position.copy(unprojectWorld(x,y,-10,f,P));mark.scale.set(f.labelW*f.worldPerPx,f.labelH*f.worldPerPx,1);
        mark.userData.screenSide=side;mark.userData.anchorIsOriginalAtom=true;
        mark.userData.hasClearLeader=points!==null;
      }
      // Bond hubs usually read more clearly immediately above or below. This
      // is especially important for a central atom in a horizontal molecule;
      // a side leader would go straight through its more external neighbor.
      const centered=[],used=new Set(),near=data.filter(a=>(topo.get(a.n.id)||0)>=2)
        .sort((a,b)=>Math.abs(a.px-W*.5)-Math.abs(b.px-W*.5) || (topo.get(b.n.id)||0)-(topo.get(a.n.id)||0));
      for(const a of near){
        if(a.px-half<xL+half+9||a.px+half>xR-half-9)continue;
        for(const sign of (a.py>=He*.44?[-1,1]:[1,-1])){
          const y=a.py+sign*(a.pr+hh+12),end=[a.px,y-sign*hh],start=fromSphere(a,end);
          if(y-hh<9||y+hh>He-9||obstacles.some(p=>diskBox(p,a.px,y))||
             centered.some(o=>Math.abs(o.x-a.px)<2*half+7&&Math.abs(o.y-y)<2*hh+7)||!isClear(a,start,end))continue;
          dock(a,a.px,y,sign<0?'above':'below',[start,end,end]);
          centered.push({x:a.px,y});used.add(a);break;
        }
      }
      const rest=data.filter(a=>!used.has(a));rest.sort((a,b)=>a.px-b.px||a.py-b.py||a.n.id.localeCompare(b.n.id,undefined,{numeric:true}));
      const first=Math.ceil(rest.length/2);
      for(const [i,entry] of rest.entries())(i<first&&rest.length>1?left:right).push(entry);
      const gap=Math.max(f.labelH+7,16),low=hh+10,high=He-low;
      adjust(left,low,high,gap);adjust(right,low,high,gap);
      for(const [rail,x,front,side] of [[left,xL,endXLeft,'left'],[right,xR,endXRight,'right']]){
        for(const a of rail){
          const end=[front,a.y],start=fromSphere(a,end);
          let points=isClear(a,start,end)?[start,end,end]:null;
          // If a perspective overlap leaves no sound route, keep the
          // readable label but do not falsely trace over a different ball.
          if(!points)for(const y of [a.py-a.pr-8,a.py+a.pr+8,
            Math.min(...data.map(o=>o.py-o.pr))-7,Math.max(...data.map(o=>o.py+o.pr))+7]){
            if(y<7||y>He-7)continue;
            const bend=[a.px,y],head=fromSphere(a,bend);
            if(isClear(a,head,bend)&&isClear(a,bend,end)){points=[head,bend,end];break;}
          }
          dock(a,x,a.y,side,points);
        }
      }
    }
    const hasPresented=()=>!dead&&ready&&display.current();
    function render(o={}){
      ready=false;reading=null;display.revoke();
      if(dead)return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        d=Math.min(root.devicePixelRatio||1,w>=850?1.45:1.62);
      if(w!==W||h!==He||d!==Dpr){W=w;He=h;Dpr=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
      labelShown=o.showLabels!==false;
      const state=resolve(o);sync(state);
      measureAngle(o);
      const f=frame(o);if(!f)return false;
      placeUI(f,o.selected);
      scene.userData={controlsDoNotSynthesizeAnyGeometry:true,fullyThreeDimensional:true,
        atomCount:shown.length,bondCount:bondNodes.length,displayLoneDomains:domainNodes.length,
        mathDraftIsNotASpecifiedMolecule:!state.matched};
      scene.updateMatrixWorld(true);
      ready=display.submit(scene,camera,W,He,Dpr);
      if(ready)readProjection();
      return true;
    }
    function pick(clientX,clientY){
      if(!hasPresented()||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const r=canvas.getBoundingClientRect?.()??{left:0,top:0,width:W,height:He},x=clientX-r.left,y=clientY-r.top;
      if(!r.width||!r.height||x<0||x>r.width||y<0||y>r.height)return null;
      cursor.set(2*x/r.width-1,1-2*y/r.height);ray.setFromCamera(cursor,camera);
      const hit=ray.intersectObjects(validMesh,false)[0];return hit?.object?.userData?.atomId??null;
    }
    function project(id){
      if(!hasPresented())return null;
      const atom=atomMap.get(id);if(!atom?.g.visible)return null;
      const out=css(P,atom.g.position),rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width:W,height:He},
        x=rect.left+out[0]*rect.width/W,y=rect.top+out[1]*rect.height/He;
      return {x,y,visible:out[0]>=0&&out[0]<=W&&out[1]>=0&&out[1]<=He&&Math.abs(out[2])<=1,selectable:pick(x,y)===id};
    }
    function destroy(){if(dead)return;dead=true;display.destroy();scene.clear();assets.forEach(g=>g.dispose());assets.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=prior??'';}
    return Object.freeze({render,pick,project,destroy,hasPresented,angleReading:()=>hasPresented()?reading:null});
  }
  return Object.freeze({create,defaults});
});
