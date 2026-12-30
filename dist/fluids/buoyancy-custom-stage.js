/* Static hydrostatics bench. Units: cm, g, N. The ideal guide pulley turns
 * the tether through 90°; the tension scale is carried by the moving arm.
 * BuoyancyCustom supplies dimensions, readings and liquid level. No local clock,
 * extra waves, external assets, or depth-buffer shadow passes on interaction. */
(function (root, factory) {
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BuoyancyCustomStage=api;
})(globalThis,function(root){
  'use strict';
  const PI=Math.PI, TAU=2*PI, HALF=PI/2, GLASS=.20;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const finite=(v,f)=>Number.isFinite(v)?v:f;
  const baseMast=-12.1,pulleyRadius=1.27,zero=-8.81,ticksSpan=5.60;
  const ranges=Object.freeze([.001,.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200,500,1000]);
  // This cartridge is selected by the AIR load, never by the current
  // immersion. Raising and lowering one sample must not relabel its ruler.
  const meterRange=weight=>weight>=1.2&&weight<=5?5:ranges.find(n=>n>=weight)??1000;
  function displayNumber(x,d=3){
    if(x===0)return (0).toFixed(d);
    if(Math.abs(x)<Math.pow(10,-d))return '<'+Math.pow(10,-d).toFixed(d);
    return x.toFixed(d);
  }
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}
    catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf3f9fb,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,260);
    const originalBackground=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 44% 34%,#ffffff 3%,#eef8fa 51%,#deebf1 100%)';
    const owned=new Set(), own=obj=>{owned.add(obj);return obj;};
    function add(parent,obj,x=0,y=0,z=0){
      obj.position.set(x,y,z);parent.add(obj);return obj;
    }
    function group(parent,name,...p){
      const g=add(parent,new T.Group(),...p);g.name=name;return g;
    }
    const mesh=(g,geometry,m,...p)=>add(g,new T.Mesh(own(geometry),m),...p);
    const flat=(color,opt={})=>own(new T.MeshBasicMaterial({color,...opt}));
    const gloss=(color,specular='#465e66',shininess=48,opt={})=>
      own(new T.MeshPhongMaterial({color,specular,shininess,...opt}));
    function sheet(w,h,fn){
      const s=root.document.createElement('canvas');s.width=w;s.height=h;
      if(fn)fn(s.getContext('2d'),w,h);return s;
    }
    function texture(w,h,fn){
      const t=own(new T.CanvasTexture(sheet(w,h,fn)));t.colorSpace=T.SRGBColorSpace;
      t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    function print(c,text,x,y,size,col,max=999,align='center'){
      c.fillStyle=col;c.font='bold '+size+'px Arial,"Microsoft YaHei","PingFang SC",sans-serif';
      c.textAlign=align;c.textBaseline='middle';c.fillText(text,x,y,max);
    }
    function gradient(c,w,h,pairs){
      const a=c.createLinearGradient(0,0,0,h);for(const [k,col] of pairs)a.addColorStop(k,col);
      c.fillStyle=a;c.fillRect(0,0,w,h);
    }
    const surface=t=>flat('#ffffff',{map:t});
    const cube=own(new T.BoxGeometry()),plane=own(new T.PlaneGeometry(1,1));
    const cylinder=own(new T.CylinderGeometry(1,1,1,44)),bevels=new Map(),tori=new Map();
    // Constant-radius cast edges, including the edges facing away from the
    // default view. The sample itself remains the full measured prism.
    function box(g,x,y,z,w,h,d,m,r=0){
      if(!r){const o=mesh(g,cube,m,x,y,z);o.scale.set(w,h,d);return o;}
      const key=[w,h,d,r].join('/');
      if(!bevels.has(key)){
        const n=5,dims=[w,h,d],s=new T.Vector3(),p=new T.Vector3();
        const geo=own(new T.BoxGeometry(w,h,d,n,n,n));
        r=Math.min(.499*w,.499*h,.499*d,r);
        const {position:v,normal:no}=geo.attributes;
        for(let i=0;i<v.count;i++){
          s.fromBufferAttribute(v,i);
          for(let j=0;j<3;j++){
            const k=Math.round((s.getComponent(j)/dims[j]+.5)*n);
            p.setComponent(j,(k<3?-1:1)*(dims[j]/2-r));s.setComponent(j,k<3?k-2:k-3);
          }
          s.normalize();no.setXYZ(i,s.x,s.y,s.z);s.multiplyScalar(r).add(p);v.setXYZ(i,s.x,s.y,s.z);
        }
        bevels.set(key,geo);
      }
      return mesh(g,bevels.get(key),m,x,y,z);
    }
    function rod(g,x,y,z,r,h,m,axis='y'){
      const o=mesh(g,cylinder,m,x,y,z);o.scale.set(r,h,r);
      if(axis==='x')o.rotation.z=-HALF;if(axis==='z')o.rotation.x=HALF;return o;
    }
    function torus(g,x,y,z,r,t,m,axis='z'){
      const k=r+'/'+t;if(!tori.has(k))tori.set(k,own(new T.TorusGeometry(r,t,8,48)));
      const o=mesh(g,tori.get(k),m,x,y,z);
      if(axis==='x')o.rotation.y=HALF;if(axis==='y')o.rotation.x=HALF;return o;
    }
    function face(g,x,y,z,w,h,m,order=0,top=false){
      const o=mesh(g,plane,m,x,y,z);o.scale.set(w,h,1);o.renderOrder=order;
      if(top)o.rotation.x=-HALF;return o;
    }
    // Prebaked studio windows on polished metal. Use a small cubemap rather
    // than rendering a second copy of the tank for each reflective part.
    const studio=own(new T.CubeTexture(Array.from({length:6},(_,i)=>sheet(128,128,(c,w,h)=>{
      gradient(c,w,h,[[0,'#ecfaff'],[.23,'#acd7ed'],[.41,'#6891a0'],[.47,'#284651'],
        [.56,'#89a9b3'],[.7,'#e2f1f7'],[1,'#ffffff']]);
      c.fillStyle='#ffffff';if(i===2)c.fillRect(0,0,w,h);
      c.fillRect(i*2,5,23,106);c.fillRect(i*2+27,5,4,106);c.fillRect(72,8,33,49);
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const metal=(col,k=.5)=>gloss(col,'#d9ecf2',104,{envMap:studio,combine:T.MixOperation,reflectivity:k});
    scene.add(new T.HemisphereLight(0xf5fcff,0xc1d3df,1.69));
    add(scene,new T.DirectionalLight(0xfff7ee,1.92),-5,9,7);
    add(scene,new T.DirectionalLight(0xc4e8ff,1.20),4,6,-5);
    const steel=metal('#bcd0dc',.62),darkMetal=metal('#526b7b',.35),
      silver=metal('#ecf7fc',.29),slate=gloss('#344f5b'),ink=gloss('#102d3c'),
      white=gloss('#eff9fc'),ice=gloss('#c9dee9'),teal=gloss('#117874'),
      mint=gloss('#40ac9f'),deep=gloss('#0a555b'),orange=gloss('#ff6c18','#71300c',62),
      orangeDark=gloss('#b8420d'),orangeBright=gloss('#ff9a2f'),cable=gloss('#1d3446'),
      coral=flat('#e84120'),gold=gloss('#e4a040','#f6c479',82);
    const shadowTex=texture(128,128,c=>{
      const a=c.createRadialGradient(64,64,0,64,64,64);
      for(const [p,k] of [[0,.89],[.33,.75],[.63,.35],[.82,.12],[1,0]])a.addColorStop(p,'rgba(17,52,77,'+k+')');
      c.fillStyle=a;c.fillRect(0,0,128,128);
    });
    function shadow(g,x,y,z,w,d,opacity){
      return face(g,x,y,z,w,d,flat('#fff',{map:shadowTex,transparent:true,depthWrite:false,opacity}),-5,true);
    }
    const apparatus=group(scene,'apparatus'),deck=group(apparatus,'deck'),stand=group(apparatus,'stand');
    // Scale the manufactured plinth to the new footprint, not the tank,
    // fittings or scene as a whole. No object is rebuilt as the sample moves.
    const deckShell=group(deck,'deck-shell');
    const baseShade=shadow(deckShell,-3.25,-1.654,0,34,20,.39);
    for(const x of [-13.65,6.53])for(const z of [-6.20,6.20]){
      rod(deckShell,x,-1.34,z,.82,.35,ink);rod(deckShell,x,-1.531,z,.473,.037,steel);
      torus(deckShell,x,-1.507,z,.569,.037,steel,'y');
    }
    const bevel=.215,slab=box(deckShell,-3.54,-1.075,0,22.96,.45,14.57,slate,bevel);
    const solidCore=new T.Box3().setFromObject(slab,true).expandByScalar(-bevel),slabY=slab.position.y;
    box(deckShell,-3.54,-.873,0,23.03,.144,14.62,teal,.063);
    const forceWorktop=box(deckShell,-3.54,-.594,0,23.12,.487,14.72,white,.228);
    const forceWorktopCore=new T.Box3().setFromObject(forceWorktop,true).expandByScalar(-.228),forceWorktopY=forceWorktop.position.y;
    box(deckShell,-3.54,-1.304,0,20.14,.083,12.88,ice,.041);
    for(const z of [-3.8,0,3.8])box(deckShell,-3.54,-1.383,z,18.57,.126,.277,slate,.058);
    for(const x of [-12.69,-5.27,2.12,5.75])box(deckShell,x,-1.382,0,.281,.12,11.78,slate,.058);
    const footplate=group(deck,'vessel-base');
    box(footplate,0,-.30,0,12.84,.116,12.84,darkMetal,.054);
    box(footplate,0,-.21,0,12.66,.084,12.66,mint,.041);
    for(const x of [-14,6.96])for(const z of [-6.49,6.49]){
      rod(deckShell,x,-.345,z,.237,.03,steel);
      box(deckShell,x,-.326,z,.248,.016,.052,slate).rotation.y=.67;
    }
    // The base, shaft and crown are separate, so a tall tank gains travel
    // without stretching its knobs or leaving the clamping screw floating.
    const mastBase=group(stand,'mast-base'),mastRails=group(stand,'mast-rails'),
      mastCrown=group(stand,'mast-crown');
    shadow(mastBase,0,-.347,0,6.23,7.2,.42);
    box(mastBase,0,.02,0,4.96,.708,4.74,deep,.316);
    box(mastBase,0,.393,0,4.67,.206,4.49,teal,.099);
    box(mastBase,0,.557,0,4.19,.197,3.96,ice,.091);
    for(const x of [-1.64,1.64])for(const z of [-1.53,1.53]){
      rod(mastBase,x,.68,z,.225,.063,steel);
      rod(mastBase,x,.719,z,.101,.026,slate);
    }
    box(mastRails,0,12.72,0,.97,24.12,.82,deep,.14);
    for(const x of [-.96,.96]){
      rod(mastRails,x,12.72,0,.333,24.12,steel);
      rod(mastBase,x,.93,0,.551,.55,darkMetal);
      rod(mastBase,x,1.22,0,.479,.102,silver);
      torus(mastBase,x,1.16,0,.467,.04,teal,'y');
      rod(mastCrown,x,-.40,0,.432,.22,darkMetal);
      rod(mastCrown,x,.40,0,.249,.109,steel);
    }
    // Open the inward edge of the crown for the moving horizontal meter.
    // Both fixed sleeve stops and the old outside edge keep their datums.
    const crownRight=1.404;
    box(mastCrown,(crownRight-1.67)*.5,0,0,crownRight+1.67,.685,1.61,teal,.24);
    box(mastCrown,(crownRight-1.65)*.5,-.278,0,crownRight+1.65,.12,1.61,deep,.051);
    const rack=surface(texture(80,1500,(c,w,h)=>{
      c.fillStyle='#204756';c.fillRect(0,0,w,h);
      for(let j=0;j<75;j++){
        c.fillStyle=j%5===0?'#e7f3f5':'#7fadb9';c.fillRect(8,20*j,j%5===0?64:36,5);
      }
    }));
    for(const side of [-1,1])face(mastRails,0,12.72,side*.414,.59,23.84,rack).rotation.y=side===1?0:PI;
    // An integral density plate identifies the comparison liquid without
    // implying that it has a particular chemical composition.
    const plateDock=group(deck,'liquid-console');
    const plate=group(plateDock,'liquid-id',0,.326,.441);plate.rotation.x=-.93;
    box(plate,0,0,0,6.24,2.04,.55,teal,.246);box(plate,0,0,.265,5.96,1.78,.21,ink,.10);
    box(plateDock,0,.012,0,5.74,.719,1.182,deep,.14);
    const rhoMap=texture(660,180);
    face(plate,0,0,.377,5.70,1.55,surface(rhoMap));
    function density(value){
      const c=rhoMap.image.getContext('2d');
      gradient(c,660,180,[[0,'#193e4d'],[1,'#102b38']]);
      const colour=value>1000?'#70f6c2':'#7ce1ff';
      c.fillStyle=colour;c.beginPath();c.moveTo(61,19);c.bezierCurveTo(46,54,-8,110,37,137);
      c.bezierCurveTo(100,169,118,96,61,19);c.fill();
      print(c,displayNumber(value/1000,3),362,97,131,'#f1fcff',242,'right');
      print(c,'g/cm³',512,106,78,colour,236);rhoMap.needsUpdate=true;
      plate.userData.density=value;
    }
    // Four measured internal wall spans meet the rigid bottom. The volume
    // changes in the model, not in a cosmetic water layer at a constant Y.
    const tank=group(apparatus,'tank'),edge=metal('#98d2dd',.37);
    const floor=box(tank,0,-.085,0,1,.17,1,edge);
    floor.name='glass-base';
    const floorMap=texture(768,768);
    const floorGrid=face(tank,0,.003,0,1,1,surface(floorMap),0,true);
    floorGrid.name='tank-interior';
    function drawGrid(width,depth){
      const c=floorMap.image.getContext('2d'),s=768;
      gradient(c,s,s,[[0,'#c3eaf0'],[.48,'#e7fafb'],[1,'#b7e1ed']]);
      for(let i=1;i<width;i++){
        c.fillStyle=i%3===0?'#5790a358':'#6393a437';c.fillRect(i*s/width-1,0,2,s);
      }
      for(let i=1;i<depth;i++){
        c.fillStyle=i%3===0?'#5790a358':'#6393a437';c.fillRect(0,i*s/depth-1,s,2);
      }
      for(let i=1;i<width;i+=2)for(let j=1;j<depth;j+=2){
        c.fillStyle='#4a849960';c.beginPath();c.arc(i*s/width,j*s/depth,2.3,0,TAU);c.fill();
      }
      floorMap.needsUpdate=true;
    }
    const sampleShade=shadow(tank,.22,.013,-.15,1,1,.38);
    const liquid={value:0},wet={value:0};
    const tankSize={value:new T.Vector2(12,12)},blockSize={value:new T.Vector3(4,4,5)};
    // Horizontal sections of the actual hardware at the cap. These visual
    // cut-outs do not count the tether or eye as displaced model volume.
    const hardwareCut={value:Array.from({length:4},()=>new T.Vector3())},
      eyeCut={value:new T.Vector3()};

    const paneVS=[
      'varying vec2 st;varying vec3 eyeN;varying vec3 localP;',
      'void main(){st=uv;eyeN=normalMatrix*normal;localP=position;',
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
    ].join('\n');
    function optical(kind,side){
      return own(new T.ShaderMaterial({
        vertexShader:paneVS,side,depthWrite:false,transparent:true,
        uniforms:{brine:liquid,wetLevel:wet,tankSize,blockSize,hardwareCut,eyeCut},defines:{PART:kind},
        fragmentShader:[
          'varying vec2 st;varying vec3 eyeN;varying vec3 localP;',
          'uniform float brine;uniform float wetLevel;uniform vec2 tankSize;uniform vec3 blockSize;',
          ' #if PART==2',
          ' uniform vec3 hardwareCut[4]; uniform vec3 eyeCut;',
          ' #endif',
          'float stripe(float x,float c,float w){return 1.-smoothstep(.46*w,w,abs(x-c));}',
          'void main(){',
          ' vec3 n=normalize(eyeN);float f=pow(max(0.,1.-abs(n.z)),2.3);',
          ' vec3 milk=vec3(.973,.997,1.);vec3 rim=vec3(.095,.327,.411);',
          ' vec3 deep=mix(vec3(.025,.502,.772),vec3(.024,.577,.551),brine);',
          ' vec3 light=mix(vec3(.396,.923,1.),vec3(.374,.971,.792),brine);',
          ' float line=st.x+.113*st.y+.054*n.x;',
          ' float window=stripe(line,.16,.028)+.42*stripe(line,.206,.011)+.37*stripe(line,.835,.083);',
          ' float xEdge=1.-smoothstep(.0,.049,min(st.x,1.-st.x));',
          ' float topEdge=1.-smoothstep(.0,.039,1.-st.y);',
          ' float foot=1.-smoothstep(.003,.169,st.y);vec3 c;float a;',
          ' #if PART==0',
          '   c=mix(vec3(.71,.876,.917),rim,clamp(.8*xEdge+.42*foot+f,0.,1.));',
          '   c=mix(c,milk,min(1.,1.45*window+.65*topEdge));',
          '   a=.035+.27*f+.227*xEdge+.136*foot+.28*window+.15*topEdge;',
          '   if(!gl_FrontFacing)a*=.55;',
          ' #elif PART==1',
          '   float top=stripe(st.y,.994,.013);',
          '   c=mix(deep,light,.69*st.y+.06);c=mix(c,rim,.20*foot+.27*xEdge);',
          '   c=mix(c,milk,min(1.,.65*top+.38*window));',
          '   a=.232+.090*foot+.14*xEdge+.29*topEdge+.064*window+.07*f;',
          '   if(!gl_FrontFacing)a+=.18;',
          ' #else',
          // The cap has a rectangular contact line only while the liquid
          // actually meets the side of the block. No false waves in air.
          '   vec2 p=(st-.5)*tankSize;',
          '   for(int i=0;i<4;i++){',
          '     vec3 cut=hardwareCut[i];',
          '     if(cut.z>0.&&dot(p-cut.xy,p-cut.xy)<cut.z*cut.z)discard;',
          '   }',
          '   vec3 E=vec3(p.x,eyeCut.x,-p.y);',
          '   float hoop=length(E.yz)-eyeCut.y;',
          '   if(eyeCut.z>0.&&dot(vec2(E.x,hoop),vec2(E.x,hoop))<eyeCut.z*eyeCut.z)discard;',
          '   vec2 border=tankSize*.5-abs(p);',
          '   float edge=min(border.x,border.y);',
          '   float pane=max(abs(p.x)-blockSize.x*.5,abs(p.y)-blockSize.z*.5);',
          '   float contact=(wetLevel>0.&&wetLevel<blockSize.y)?1.:0.;',
          '   float ref=st.x+st.y*.34-n.x*.06;',
          '   float boxLight=.64*stripe(ref,.29,.088)+.51*stripe(ref,.418,.023)+.28*stripe(ref,1.03,.10);',
          '   float film=stripe(edge,.042,.073)+contact*stripe(pane,.043,.076);',
          '   float ring=contact*stripe(pane,.18,.051);',
          '   c=mix(light,deep,clamp(.58-.35*st.y+.26*f,0.,1.));',
          '   c=mix(c,milk,clamp(film+.43*ring+.82*boxLight,0.,1.));',
          '   a=.265+.29*f+.21*boxLight+.45*film+.13*ring;',
          ' #endif',
          ' gl_FragColor=vec4(c,clamp(a,0.,1.));}'
        ].join('\n')
      }));
    }
    const wallBack=optical(0,T.BackSide),wallFront=optical(0,T.FrontSide),
      faceBack=optical(1,T.BackSide),faceFront=optical(1,T.FrontSide),cap=optical(2,T.DoubleSide);
    cap.forceSinglePass=true;
    const water=group(tank,'water');
    // One reusable actual surface. At contact the four strips form a rectangle
    // with a cutout; when the top is clear, their inner vertices meet at the
    // center. A ray and the renderer therefore see the same surface topology.
    const capGeo=own(new T.BufferGeometry()),
      capPositions=new T.BufferAttribute(new Float32Array(24),3).setUsage(T.DynamicDrawUsage),
      capUV=new T.BufferAttribute(new Float32Array(16),2).setUsage(T.DynamicDrawUsage),
      capNormal=new T.BufferAttribute(new Float32Array(24),3),
      corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const capIndices=[];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      capIndices.push(i,j,j+4,i,j+4,i+4);
      capNormal.setXYZ(i,0,0,1);capNormal.setXYZ(i+4,0,0,1);
    }
    capGeo.setAttribute('position',capPositions);capGeo.setAttribute('uv',capUV);capGeo.setAttribute('normal',capNormal);capGeo.setIndex(capIndices);
    const level=mesh(tank,capGeo,cap,0,8,0);
    level.name='water-surface';level.scale.set(12,12,1);level.rotation.x=-HALF;level.renderOrder=4;
    let lastCut='';
    // A directly entered decimal and the corresponding computed height
    // can differ by a few binary64 roundoff units. Resolve only visual
    // contact in world space, never the volume, mode or instrument data.
    const capRoundoff=y=>4*Number.EPSILON*Math.max(1,y);
    function capCut(q){
      const touching=q.mode==='partial'||q.bottom===q.waterline||
        Math.abs(q.bottom+q.blockHeight-q.waterline)<=capRoundoff(q.waterline);
      const rx=touching?q.blockWidth/q.width*.5:0,rz=touching?q.blockDepth/q.depth*.5:0;
      const key=rx+'/'+rz;if(key===lastCut)return;lastCut=key;
      for(let i=0;i<4;i++){
        const [x,z]=corners[i];
        capPositions.setXYZ(i,.5*x,.5*z,0);capUV.setXY(i,.5+.5*x,.5+.5*z);
        capPositions.setXYZ(i+4,rx*x,rz*z,0);capUV.setXY(i+4,.5+rx*x,.5+rz*z);
      }
      capPositions.needsUpdate=capUV.needsUpdate=true;
      capGeo.computeBoundingBox();capGeo.computeBoundingSphere();
      level.userData={excludesCrossingSolid:touching};
    }
    // Each pane has two separated vertical interfaces and top/bottom
    // surfaces. Omit the x faces at the miter joins: neighbour panes meet
    // there rather than rendering two transparent surfaces through each other.
    function glassPrism(){
      const paper=own(new T.BoxGeometry(1,1,1));paper.clearGroups();
      paper.setIndex(Array.from(paper.index.array.slice(12)));
      const xs=Array.from(paper.attributes.position.array);
      return {geo:paper,resize(w){
        const p=paper.attributes.position;
        for(let k=0;k<p.count;k++){
          const x=xs[k*3],z=xs[k*3+2];
          p.setX(k,z>0?x+Math.sign(x)*GLASS/w:x);
        }
        p.needsUpdate=true;paper.computeBoundingBox();paper.computeBoundingSphere();
      }};
    }
    const sideMark=texture(328,1600);
    const marking=flat('#fff',{map:sideMark,depthWrite:false,transparent:true});
    const pointerTex=texture(128,112,(c,w,h)=>{
      for(const [margin,col] of [[0,'#ffffff'],[11,'#df5214']]){
        c.beginPath();c.moveTo(margin,margin);c.lineTo(w-1.9*margin,h/2);c.lineTo(margin,h-margin);c.closePath();
        c.fillStyle=col;c.fill();
      }
    });
    const oldLevelMap=texture(128,34,(c,w,h)=>{
      c.fillStyle='#f7ffff';c.fillRect(2,11,w-4,12);c.fillStyle='#163d52';c.fillRect(2,13,w*.37,8);
      c.fillRect(w*.59,13,w*.38,8);
    });
    const watermark=flat('#fff',{map:pointerTex,depthWrite:false,transparent:true});
    const baseline=flat('#fff',{map:oldLevelMap,depthWrite:false,transparent:true});
    const gauges=[],arrows=[],walls=[];
    const numbered=[];
    let stepCm;
    function drawRuler(H){
      const c=sideMark.image.getContext('2d'),W=328,h=1600;
      c.clearRect(0,0,W,h);
      const step=H<=12?.5:1,major=H<=9?1:H<=16?2:4,scale=h/H;
      numbered.length=0;stepCm=step;
      const labelSize=Math.min(106,scale*.83);
      let firstInk=Infinity,firstBottom=-Infinity,secondInk=Infinity;
      for(let i=0;i*step<=H;i++){
        const v=i*step,y=h-v*scale,big=v%major===0,len=big?108:v%1===0?76:43;
        c.fillStyle='#efffff';c.fillRect(128-len,y-5,len,10);
        c.fillStyle='#145063';c.fillRect(128-len,y-(big?4:2.5),len,big?8:5);
        if(big&&v>=1&&v<H-.3){
          numbered.push(v);
          print(c,String(v),218,y,labelSize,'#f1ffff',179);
          const ink=c.measureText(String(v));
          const ascent=Number.isFinite(ink.actualBoundingBoxAscent)?ink.actualBoundingBoxAscent:labelSize*.5;
          const descent=Number.isFinite(ink.actualBoundingBoxDescent)?ink.actualBoundingBoxDescent:labelSize*.5;
          // The loop marches upwards; retain the two uppermost labels.
          secondInk=firstInk;firstInk=y-ascent;firstBottom=y+descent;
          print(c,String(v),218,y,Math.min(101,scale*.79),'#164759',171);
        }
      }
      // With a fractional tank height, the top printed graduation can
      // occupy the unit's usual position. Keep every numbered graduation
      // at its measured height; use the first clear gap between the upper
      // labels instead of burying the unit near the opaque tank base.
      const unitSize=Math.min(79,scale*.69),topUnit=Math.min(84,scale*.63);
      c.font='bold '+unitSize+'px Arial,"Microsoft YaHei","PingFang SC",sans-serif';
      c.textAlign='center';c.textBaseline='middle';
      const unitInk=c.measureText('cm');
      const ascent=Number.isFinite(unitInk.actualBoundingBoxAscent)?Math.max(0,unitInk.actualBoundingBoxAscent):unitSize*.5;
      const descent=Number.isFinite(unitInk.actualBoundingBoxDescent)?Math.max(0,unitInk.actualBoundingBoxDescent):unitSize*.5;
      const gapStart=firstBottom+ascent+6,gapEnd=secondInk-descent-6;
      const unitY=topUnit+descent+6>firstInk?Math.min(gapStart,gapEnd):topUnit;
      print(c,'cm',206,unitY,unitSize,'#173a4c',132);
      sideMark.needsUpdate=true;
    }
    for(let i=0;i<4;i++){
      const root=group(tank,'wall-'+i),l=group(water,'liquid-'+i);
      root.rotation.y=l.rotation.y=i*HALF;
      const prism=glassPrism(),b=mesh(root,prism.geo,wallBack,0,6,6.1),
        f=mesh(root,prism.geo,wallFront,0,6,6.1);
      b.renderOrder=1;f.renderOrder=6;
      const lB=face(l,0,.5,6,12,1,faceBack,2),lF=face(l,0,.5,6,12,1,faceFront,5);
      const rimBar=box(root,0,0,0,1,.139,.168,edge),
        lightBar=box(root,0,0,0,1,.041,.114,silver),
        seam=box(root,0,.04,0,1,.087,.166,edge),
        corner=box(root,0,6,0,.091,1,.085,edge);
      const graduations=group(root,'water-scale-'+i);gauges.push(graduations);
      const ruler=face(graduations,0,6,0,2,12,marking,7),
        mark=face(graduations,0,8,0,.74,.66,watermark,8),
        datum=face(graduations,0,8,0,1.24,.15,baseline,7);
      rimBar.name='measured-rim-bar';lightBar.name='rim-inset-highlight';
      ruler.name='water-ruler-face-'+i;
      mark.name='water-pointer-'+i;datum.name='initial-water-pointer-'+i;
      arrows.push([mark,datum]);walls.push({prism,b,f,lB,lF,rimBar,lightBar,seam,corner,ruler,mark,datum});
    }
    // A full rectangular prism and correct displacement. Apparent bevels
    // are light/detail only and cannot shave a fraction of the model volume.
    const block=mesh(apparatus,cube,own(new T.ShaderMaterial({
      vertexShader:paneVS,uniforms:{wetLevel:wet,brine:liquid,blockSize},
      fragmentShader:[
        'varying vec2 st; varying vec3 eyeN; varying vec3 localP;',
        'uniform float wetLevel; uniform float brine;uniform vec3 blockSize;',
        'void main(){',
        ' vec3 n=normalize(eyeN);vec2 b=min(st,1.-st);',
        ' float edge=min(b.x,b.y);float lip=1.-smoothstep(.0,.024,edge);',
        ' float light=.49+.31*dot(n,normalize(vec3(-.42,.77,.52)))+.14*n.z;',
        ' float brushed=.019*sin(73.*localP.y*blockSize.y+2.2*localP.x+2.5*localP.z);',
        ' vec3 col=mix(vec3(.58,.224,.044),vec3(1.,.808,.266),light+brushed);',
        ' float shine=pow(max(0.,dot(n,normalize(vec3(.11,.21,.97)))),19.);',
        ' col+=shine*vec3(.094,.084,.052);',
        ' col=mix(col,vec3(1.,.938,.645),lip*.64);',
        ' float y=(localP.y+.5)*blockSize.y;',
        ' if(wetLevel>0.&&y<wetLevel){',
        '    col=mix(col*vec3(.84,.83,.93),mix(vec3(.07,.43,.58),vec3(.03,.51,.43),brine),.14);',
        '    col=mix(col,vec3(.89,1.,.977),.59*(1.-smoothstep(.0,.078,wetLevel-y)));',
        ' }',
        ' gl_FragColor=vec4(col,1.);}'
      ].join('\n')
    })),0,12,0);
    block.name='block';
    const suspension=group(apparatus,'block-fittings');
    const stampMap=texture(420,140),stamp=flat('#fff',{map:stampMap,transparent:true,depthWrite:false});
    function stampMass(mass){
      const c=stampMap.image.getContext('2d');c.clearRect(0,0,420,140);
      print(c,Number(mass.toPrecision(6))+' g',210,72,132,'#fff9d7',405);
      print(c,Number(mass.toPrecision(6))+' g',210,69,126,'#55340c',399);stampMap.needsUpdate=true;
    }
    const stamps=[];
    for(let i=0;i<4;i++){
      const side=group(suspension,'mass-'+i);side.rotation.y=i*HALF;
      stamps.push(face(side,0,1.11,2.511,2.95,.98,stamp,0));
    }
    const hardware=group(suspension,'sample-eye');
    const flange=rod(hardware,0,.06,0,.40,.12,darkMetal),stem=rod(hardware,0,.15,0,.20,.18,steel),
      hoop=torus(hardware,0,.47,0,.301,.074,steel,'x'),ferrule=rod(hardware,0,.801,0,.128,.27,darkMetal);
    const rope=rod(suspension,0,0,0,.065,1,cable);rope.name='tether';
    // The cable is one fixed gauge over the entire legal specimen range.
    // Only widen the mouth of a small termination, strictly above the
    // original eye; retain its lower attachment and axial datum.
    const ferruleBase=.128,ferruleFlareStart=.846,ferruleFlareEnd=.913;
    let ferruleTop=ferruleBase;
    function ferruleRadiusAt(y){
      return ferruleBase+(ferruleTop-ferruleBase)*clamp((y-ferruleFlareStart)/(ferruleFlareEnd-ferruleFlareStart),0,1);
    }
    function resizeFerrule(scale){
      const next=Math.max(ferruleBase,.08/scale);
      if(next===ferruleTop)return;
      if(ferrule.geometry!==cylinder){
        owned.delete(ferrule.geometry);ferrule.geometry.dispose();
      }
      ferruleTop=next;
      if(next===ferruleBase){ferrule.geometry=cylinder;return;}
      const geo=own(new T.CylinderGeometry(1,1,1,cylinder.parameters.radialSegments,4)),
        p=geo.attributes.position,
        ys=[-.5,-.25,(ferruleFlareStart-ferrule.position.y)/ferrule.scale.y,
          (ferruleFlareEnd-ferrule.position.y)/ferrule.scale.y,.5],
        ratio=next/ferruleBase;
      for(let i=0;i<p.count;i++){
        const j=Math.round((p.getY(i)+.5)*4),r=j>=3?ratio:1;
        p.setXYZ(i,p.getX(i)*r,ys[j],p.getZ(i)*r);
      }
      geo.computeVertexNormals();ferrule.geometry=geo;
    }
    const mount=[flange,stem,ferrule],eyeProfile=hoop.geometry.parameters;
    // Inscribed radii in the real tessellated rod and the real torus's
    // minor arc preserve the small grip edges rather than erasing water.
    const bodyInset=Math.cos(PI/cylinder.parameters.radialSegments),
      hoopInset=Math.cos(PI/eyeProfile.radialSegments)*Math.cos(PI/eyeProfile.tubularSegments);
    function cutHardware(levelY,blockTop){
      const size=hardware.scale.y;
      for(let i=0;i<=mount.length;i++){
        const n=i<mount.length?mount[i]:rope,raw=i<mount.length?size:1,
          y=i<mount.length?blockTop+raw*n.position.y:suspension.position.y+n.position.y,
          half=n.scale.y*raw*.5;
        const radius=n===ferrule?ferruleRadiusAt((levelY-blockTop)/size):n.scale.x;
        hardwareCut.value[i].set(0,0,Math.abs(levelY-y)<=half+capRoundoff(levelY)?radius*raw*bodyInset:0);
      }
      eyeCut.value.set(levelY-blockTop-size*hoop.position.y,size*eyeProfile.radius,size*eyeProfile.tube*hoopInset);
    }
    const lift=group(apparatus,'lift'),carriage=group(lift,'carriage');
    // At maximum travel the crown's stop face is 1.73 cm above the moving
    // arm. Both lips must end at that same face rather than pass inside it.
    const sleeveHalf=1.73,lipHeight=.187,neck=sleeveHalf-lipHeight,
      guides=[-.96,.96],bore=.362,port=.394,segments=cylinder.parameters.radialSegments;
    const turn=profile=>own(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments));
    // One real annular section from end to end, with the original outside
    // collar seats. A solid end disc would occupy the fixed guide rod.
    const sleeveLiner=turn([[bore,sleeveHalf],[bore,-sleeveHalf]]);
    // Machine the inboard flats off both sleeve walls and their lips.
    // The turning bores are untouched, as are the two upper stop faces.
    function flatSleeve(profile,side){
      const g=turn(profile),p=g.attributes.position,index=g.index,faces=[],
        a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),dx=new T.Vector3(),dy=new T.Vector3();
      for(let i=0;i<p.count;i++)if(side*p.getX(i)<-.431)p.setX(i,-side*.431);
      for(let i=0;i<index.count;i+=3){
        const j=index.getX(i),k=index.getX(i+1),l=index.getX(i+2);
        a.fromBufferAttribute(p,j);b.fromBufferAttribute(p,k);c.fromBufferAttribute(p,l);
        if(dx.subVectors(b,a).cross(dy.subVectors(c,a)).lengthSq()>1e-16)faces.push(j,k,l);
      }
      g.setIndex(faces);g.computeVertexNormals();return g;
    }
    for(const x of guides){
      const side=Math.sign(x),wall=flatSleeve([[.53,-neck],[.53,neck]],side),
        lower=flatSleeve([[bore,-sleeveHalf],[.563,-sleeveHalf],[.563,-neck],[.53,-neck]],side),
        upper=flatSleeve([[.53,neck],[.563,neck],[.563,sleeveHalf],[bore,sleeveHalf]],side);
      mesh(carriage,wall,darkMetal,baseMast+x,0,0);
      for(const part of [sleeveLiner,lower,upper])mesh(carriage,part,steel,baseMast+x,0,0);
    }
    const size=[3.52,3.41,2.18],fillet=.39,half=size[1]*.5,
      casing=box(carriage,baseMast,0,0,...size,teal,fillet);
    // Keep the old rounded exterior. Retessellate just the two flat faces
    // with through holes, sized outside the bushing so no two liners fight
    // for the same surface. Use the same facets for all mating edges.
    const shell=own(casing.geometry.clone()),p=shell.attributes.position,faces=[],index=shell.index;
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),y=p.getY(a);
      if(Math.abs(Math.abs(y)-half)>1e-6||y!==p.getY(b)||y!==p.getY(c))faces.push(a,b,c);
    }
    shell.setIndex(faces);casing.geometry=shell;
    const x=size[0]*.5-fillet,z=size[2]*.5-fillet,
      outline=new T.Shape([[-x,-z],[x,-z],[x,z],[-x,z]].map(p=>new T.Vector2(...p)));
    for(const offset of guides){
      const points=Array.from({length:segments},(_,i)=>{
        const theta=i*TAU/segments;
        return new T.Vector2(offset+port*Math.sin(theta),port*Math.cos(theta));
      });
      outline.holes.push(new T.Path(points));
    }
    // The stationary engraved center guide also needs a full-depth
    // rectangular passage: neither cap nor the sleeve flats touch it.
    const slotX=.520,slotZ=.451,slotR=.047,slot=[];
    for(let k=0;k<4;k++)for(let i=0;i<=5;i++){
      const sx=k===0||k===3?1:-1,sz=k<2?1:-1,t=(k+i/5)*HALF;
      slot.push(new T.Vector2(sx*(slotX-slotR)+slotR*Math.cos(t),sz*(slotZ-slotR)+slotR*Math.sin(t)));
    }
    outline.holes.push(new T.Path(slot.slice().reverse()));
    const drilled=own(new T.ShapeGeometry(outline)),wall=turn([[port,half],[port,-half]]);
    for(const sign of [-1,1])mesh(casing,drilled,teal,0,sign*half,0).rotation.x=-sign*HALF;
    for(const offset of guides)mesh(casing,wall,teal,offset,0,0);
    const positions=[],uv=[],facesInSlot=[];
    for(let i=0;i<slot.length;i++){
      const a=slot[i],b=slot[(i+1)%slot.length],j=positions.length/3;
      positions.push(a.x,-half,-a.y,a.x,half,-a.y,b.x,half,-b.y,b.x,-half,-b.y);
      uv.push(0,0,0,1,1,1,1,0);facesInSlot.push(j,j+1,j+2,j,j+2,j+3);
    }
    const liner=own(new T.BufferGeometry());
    liner.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    liner.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    liner.setIndex(facesInSlot);liner.computeVertexNormals();mesh(casing,liner,teal);
    const grip=group(carriage,'height-grip',baseMast,0,0);
    box(grip,-1.61,0,0,.42,2.75,1.97,orange,.18);
    // Orange is the only direct lift affordance; the block cannot be
    // dragged and a click on another part of the apparatus starts orbiting.
    const gripMark=surface(texture(256,256,(c,w,h)=>{
      gradient(c,w,h,[[0,'#ff7f1e'],[1,'#e75409']]);
      c.fillStyle='#fff8e6';
      for(const s of [-1,1]){
        c.beginPath();c.moveTo(128,128+s*96);c.lineTo(68,128+s*36);c.lineTo(188,128+s*36);c.closePath();c.fill();
      }
      c.fillRect(111,76,34,104);
    }));
    for(const sign of [-1,1]){
      const side=group(grip,'grip-cap-'+sign);side.rotation.y=sign===1?0:PI;
      rod(side,0,0,1.12,1.546,.193,deep,'z');
      rod(side,0,0,1.28,1.479,.211,silver,'z');
      rod(side,0,0,1.48,1.378,.349,orangeDark,'z');
      rod(side,0,0,1.675,1.294,.256,orange,'z');
      torus(side,0,0,1.787,1.212,.081,orangeBright);
      for(let i=0;i<32;i++){
        const a=i*TAU/32;
        box(side,1.371*Math.cos(a),1.371*Math.sin(a),1.522,.065,.128,.24,orangeBright).rotation.z=a;
      }
      mesh(side,new T.CircleGeometry(1.171,56),gripMark,0,0,1.807);
    }
    // Twin rails support the sheave on both sides of its axle. The cable
    // never crosses a strut; the internal take-up is idealised.
    const meter=group(lift,'spring-meter');
    const panelX=-6.586,panelWidth=8.12;
    // Cut a fully modelled shallow race into the original casting,
    // retaining its exact outside chamfer and the old external rim.
    function easeMeterRace(part,lipLimit) {
      const old=part.geometry,p=old.attributes.position,n=old.attributes.normal,uv=old.attributes.uv;
      const positions=[],normals=[],tex=[];
      const points=i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),uv.getX(i),uv.getY(i)];
      function clip(poly,edge,axis,keepUpper){
        const out=[];
        for(let i=0;i<poly.length;i++){
          const a=poly[i],b=poly[(i+1)%poly.length],u=a[axis]-edge,v=b[axis]-edge;
          const entering=keepUpper?u>=0:u<=0,leaving=keepUpper?v>=0:v<=0;
          if(entering)out.push(a);
          if(entering!==leaving){
            const t=u/(u-v);out.push(a.map((x,k)=>x+(b[k]-x)*t));
          }
        }
        return out;
      }
      const edges=[-Infinity,-.65,-.48,.48,.65,Infinity],cut=lipLimit-part.position.y;
      for(let i=0;i<old.index.count;i+=3){
        const tri=[0,1,2].map(j=>points(old.index.getX(i+j)));
        for(let j=0;j<edges.length-1;j++){
          const lo=edges[j],hi=edges[j+1];let poly=tri;
          if(Number.isFinite(lo))poly=clip(poly,lo,2,true);
          if(Number.isFinite(hi))poly=clip(poly,hi,2,false);
          const sections=j===0||j===4?[poly]:[clip(poly,cut,1,false),clip(poly,cut,1,true)];
          for(const face of sections)for(let k=1;k+1<face.length;k++){
            for(const v of [face[0],face[k],face[k+1]]){
              const pocket=j===0||j===4?0:clamp((.65-Math.abs(v[2]))/.17,0,1),
                dy=Math.max(0,v[1]-cut)*pocket;
              positions.push(v[0],v[1]-dy,v[2]);normals.push(v[3],v[4],v[5]);tex.push(v[6],v[7]);
            }
          }
        }
      }
      const shell=own(new T.BufferGeometry());
      shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      shell.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      shell.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
      shell.computeBoundingBox();shell.computeBoundingSphere();part.geometry=shell;
    }
    easeMeterRace(box(meter,panelX,.014,0,panelWidth,1.762,1.707,teal,.198),.791);
    box(meter,panelX,2.719,0,panelWidth,1.575,1.707,teal,.185);
    const springLeftPost=box(meter,-10.38,1.448,0,.56,2.962,1.687,teal,.164);
    // The fixed spring terminal sits against this actual casting. Replace
    // its flat inside face with a blind stepped seat: the large mouth
    // clears the first turn, and the original .226 cm anchor meets its
    // smaller back seat. Retain every outside bevel and the intact back.
    function boreSpringSeat(part){
      const g=part.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,
        P=Array.from(p.array),N=Array.from(n.array),U=Array.from(uv.array),I=[],corners=[];
      const capX=Math.max(...Array.from({length:p.count},(_,i)=>p.getX(i))),
        centreY=pulleyRadius-part.position.y,outer=.40,pilot=.2265,steps=64;
      for(let j=0;j<g.index.count;j+=3){
        const v=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
        if(v.every(i=>Math.abs(p.getX(i)-capX)<1e-7))corners.push(...v);else I.push(...v);
      }
      if(corners.length!==6)throw Error('spring seat face changed');
      const ymin=Math.min(...corners.map(i=>p.getY(i))),ymax=Math.max(...corners.map(i=>p.getY(i))),
        zmin=Math.min(...corners.map(i=>p.getZ(i))),zmax=Math.max(...corners.map(i=>p.getZ(i)));
      const vertex=(x,y,z,nx,ny,nz)=>{
        const i=P.length/3;P.push(x,y,z);N.push(nx,ny,nz);U.push((y-ymin)/(ymax-ymin),(z-zmin)/(zmax-zmin));return i;
      };
      const angle=i=>i*TAU/steps,point=(x,r,i)=>[x,centreY+r*Math.cos(angle(i)),r*Math.sin(angle(i))];
      const shape=new T.Shape();shape.moveTo(ymin,zmin);shape.lineTo(ymax,zmin);
      shape.lineTo(ymax,zmax);shape.lineTo(ymin,zmax);shape.closePath();
      const hole=new T.Path();hole.moveTo(centreY+outer,0);
      for(let i=steps-1;i>0;i--)hole.lineTo(centreY+outer*Math.cos(angle(i)),outer*Math.sin(angle(i)));
      hole.closePath();shape.holes.push(hole);
      const panel=new T.ShapeGeometry(shape),pv=panel.attributes.position,first=P.length/3;
      for(let i=0;i<pv.count;i++)vertex(capX,pv.getX(i),pv.getY(i),1,0,0);
      for(let i=0;i<panel.index.count;i++)I.push(first+panel.index.getX(i));
      panel.dispose();
      const row=(x,r,inward)=>Array.from({length:steps},(_,i)=>vertex(...point(x,r,i),inward?0:1,
        inward?-Math.cos(angle(i)):0,inward?-Math.sin(angle(i)):0));
      const wall=(a,b,r)=>{
        const front=row(a,r,true),back=row(b,r,true);
        for(let i=0;i<steps;i++){const j=(i+1)%steps;I.push(front[i],back[j],back[i],front[i],front[j],back[j]);}
      };
      const shoulder=capX-.050,stop=capX-.071;
      wall(capX,shoulder,outer);
      const o=row(shoulder,outer,false),s=row(shoulder,pilot,false);
      for(let i=0;i<steps;i++){const j=(i+1)%steps;I.push(o[i],o[j],s[j],o[i],s[j],s[i]);}
      wall(shoulder,stop,pilot);
      const rim=row(stop,pilot,false),c=vertex(stop,centreY,0,1,0,0);
      for(let i=0;i<steps;i++)I.push(c,rim[i],rim[(i+1)%steps]);
      const cut=own(new T.BufferGeometry());
      cut.setAttribute('position',new T.Float32BufferAttribute(P,3));cut.setAttribute('normal',new T.Float32BufferAttribute(N,3));
      cut.setAttribute('uv',new T.Float32BufferAttribute(U,2));cut.setIndex(I);cut.computeBoundingBox();cut.computeBoundingSphere();
      part.geometry=cut;
    }
    boreSpringSeat(springLeftPost);
    // Bore the existing right end post along the actual horizontal cable.
    // Preserve its outside envelope and both housing joins. A painted circle
    // would still put opaque metal in the path of the taut tether.
    const exitX=-2.792,exitY=1.447,postWidth=.536,postBevel=.028,
      postSide=1.69*.5-postBevel,postHalf=2.81*.5-postBevel,postCorner=.153-postBevel;
    const exitOutline=new T.Shape();
    exitOutline.moveTo(-postSide+postCorner,-postHalf);
    exitOutline.lineTo(postSide-postCorner,-postHalf);
    exitOutline.quadraticCurveTo(postSide,-postHalf,postSide,-postHalf+postCorner);
    exitOutline.lineTo(postSide,postHalf-postCorner);
    exitOutline.quadraticCurveTo(postSide,postHalf,postSide-postCorner,postHalf);
    exitOutline.lineTo(-postSide+postCorner,postHalf);
    exitOutline.quadraticCurveTo(-postSide,postHalf,-postSide,postHalf-postCorner);
    exitOutline.lineTo(-postSide,-postHalf+postCorner);
    exitOutline.quadraticCurveTo(-postSide,-postHalf,-postSide+postCorner,-postHalf);
    const cableBore=new T.Path();
    cableBore.absarc(0,pulleyRadius-exitY,.156,0,TAU,true);
    exitOutline.holes.push(cableBore);
    const exit=mesh(meter,new T.ExtrudeGeometry(exitOutline,{
      depth:postWidth-2*postBevel,bevelEnabled:true,bevelSize:postBevel,
      bevelThickness:postBevel,bevelSegments:2,curveSegments:16
    }),teal,exitX-postWidth*.5+postBevel,exitY,0);
    exit.name='meter-cable-exit';exit.rotation.y=HALF;
    // Preserve the helix window at the top of the readout.
    easeMeterRace(box(meter,panelX,.753,0,panelWidth-.29,.18,1.729,ice,.061),.790);
    box(meter,panelX,1.934,0,panelWidth-.29,.124,1.729,ice,.046);
    const digits=texture(624,160),lcd=surface(digits);
    const readout=group(meter,'reading');
    function updateReading(value){
      const c=digits.image.getContext('2d');
      gradient(c,624,160,[[0,'#133842'],[1,'#0a202a']]);
      print(c,displayNumber(value,3),459,86,149,'#adffea',430,'right');
      print(c,'N',543,87,106,'#e7f9ff',116);
      digits.needsUpdate=true;readout.userData.tension=value;
    }
    const marks=[-1,1].map(sign=>({sign,map:texture(1280,218)}));
    function updateMarks(max){
      for(const {sign,map} of marks){
        const c=map.image.getContext('2d'),w=1280,h=218;
        c.fillStyle='#f2fafc';c.fillRect(0,0,w,h);
        const units=w/7.438,milli=max<.2,multiplier=milli?1000:1;
        for(let i=0;i<=50;i++){
          const x=w*.5+sign*(zero+i*ticksSpan/50-panelX)*units,major=i%10===0;
          const l=major?87:i%5===0?66:39;
          c.fillStyle=i===50?'#bf4920':'#193b47';c.fillRect(x-(major?5:3),h-l,major?10:6,l);
          if(major){
            const label=String(Number((multiplier*max*i/50).toPrecision(6)));
            let labelX=x;
            if(i===50){
              // Keep the actual engraved end tick and calibrated pointer
              // exactly where they are. Long numerals at the end of the
              // tape need a small inward offset, not a cropped digit.
              c.font='bold 146px Arial,"Microsoft YaHei","PingFang SC",sans-serif';
              const half=Math.min(161,c.measureText(label).width)*.5,edge=8+half;
              if(x<edge)labelX+=Math.ceil(edge-x);
              else if(x>w-edge)labelX-=Math.ceil(x-(w-edge));
            }
            print(c,label,labelX,67,146,c.fillStyle,161);
          }
        }
        print(c,milli?'mN':'N',w*.5-sign*3.176*units,104,milli?132:145,'#176b63',145);
        map.needsUpdate=true;
      }
      meter.userData={range:max,markStep:max/50,engravedUnit:max<.2?'mN':'N'};
    }
    for(const {sign,map} of marks){
      const side=group(meter,'scale-'+sign);side.rotation.y=sign===1?0:PI;
      face(side,panelX*sign,2.737,.861,7.438,1.267,surface(map));
      box(side,panelX*sign,-.063,.856,5.192,1.466,.168,ink,.081);
      face(side,panelX*sign,-.06,.943,4.909,1.257,lcd);
      for(const x of [panelX-3.405,panelX+3.405]){
        rod(side,x*sign,-.068,.869,.208,.096,steel,'z');
        box(side,x*sign,-.066,.919,.248,.049,.023,slate).rotation.z=.77;
      }
      const support=group(lift,'pulley-bearing-'+sign);support.rotation.y=sign===1?0:PI;
      const bridge=box(support,-1.984*sign,0,.648,2.042,.753,.325,deep,.16);
      bridge.name='sheave-mount';
      rod(support,-pulleyRadius*sign,0,.662,.514,.344,teal,'z');
      rod(support,-pulleyRadius*sign,0,.845,.308,.117,steel,'z');
      rod(support,-pulleyRadius*sign,0,.923,.112,.049,ink,'z');
    }
    // A second window on top is readable when the scale is viewed from above.
    face(meter,panelX,3.511,0,4.744,1.216,lcd,0,true);
    const sheave=group(lift,'guide-pulley',-pulleyRadius,0,0);
    rod(sheave,0,0,0,1.206,.441,steel,'z');
    for(const sign of [-1,1]){
      rod(sheave,0,0,sign*.274,1.289,.118,darkMetal,'z');
      rod(sheave,0,0,sign*.348,1.094,.103,teal,'z');
      torus(sheave,0,0,sign*.389,1.085,.064,silver);
      rod(sheave,0,0,sign*.431,.425,.123,steel,'z');
      for(let i=0;i<6;i++){
        const a=i*TAU/6;
        rod(sheave,.751*Math.cos(a),.751*Math.sin(a),sign*.405,.146,.025,deep,'z');
      }
    }
    mesh(sheave,new T.TorusGeometry(pulleyRadius,.065,8,32,HALF),cable);
    const anchor=-10.084;
    rod(meter,anchor,pulleyRadius,0,.226,.176,steel,'x');
    const head=group(meter,'pointer',zero,pulleyRadius,0);
    // Preserve the spring-side shoulder and the calibrated pointer datum.
    // Shorten only the cable-side shoulder so a full-scale reading cannot
    // penetrate the fixed bored exit post.
    rod(head,-.023,0,0,.411,.278,orangeDark,'x');rod(head,0,0,0,.434,.206,orange,'x');
    const wedge=own(new T.ConeGeometry(.161,.35,16));
    for(const side of [-1,1]){
      box(head,0,0,side*.548,.129,.166,.543,coral,.055);
      box(head,0,.339,side*.837,.114,.804,.088,coral,.043);
      // Same real triangular reading tip and calibrated x/y, now a thin
      // solid blade entirely in front of the printed scale. Its old round
      // cross-section cut through the dial and the instrument shell.
      // The flattened foot stays inside the existing moving red upright.
      const readingTip=mesh(head,wedge,coral,0,.806,side*.873);
      readingTip.scale.z=.035;
    }
    const lead=rod(lift,0,pulleyRadius,0,.065,1,cable,'x');lead.name='horizontal-tether';
    // A wire of constant cross-section. Change pitch, not wire thickness.
    const helixPoints=[],turns=8,rest=zero-anchor;
    for(let i=0;i<=192;i++){
      const u=i/192,a=TAU*turns*u,r=.327*clamp(Math.min(i,192-i)/5,0,1);
      helixPoints.push(new T.Vector3(u*rest,r*Math.cos(a),r*Math.sin(a)));
    }
    const spring=mesh(meter,new T.TubeGeometry(new T.CatmullRomCurve3(helixPoints),192,.061,8),darkMetal,anchor,pulleyRadius,0);
    spring.name='coil';spring.frustumCulled=false;
    const wire=spring.geometry.attributes.position,restWire=wire.array.slice(),stations=[];
    // The scale housing stretches with the tank width. Keep the same
    // surveyed spring centre line and use a real, circular .09 cm wire:
    // the narrowest allowed unloaded cartridge has .100 cm turn spacing.
    // This stock fits that cartridge without interpenetrating adjacent coils.
    const wireRadius=.045;
    for(let i=0;i<wire.count;i+=9){
      const centre=new T.Vector3();
      for(let j=0;j<8;j++)centre.add(new T.Vector3().fromArray(restWire,3*(i+j)));
      centre.multiplyScalar(1/8);
      stations.push({centre,u:clamp(centre.x/rest,0,1),world:new T.Vector3(),
        n:new T.Vector3().fromArray(restWire,3*i).sub(centre),
        b:new T.Vector3().fromArray(restWire,3*(i+2)).sub(centre),tangent:new T.Vector3()});
    }
    const stationTangent=(i,key,v)=>v.copy(stations[Math.min(i+1,stations.length-1)][key])
      .sub(stations[Math.max(0,i-1)][key]).normalize();
    for(let i=0;i<stations.length;i++){
      const s=stations[i];stationTangent(i,'centre',s.tangent);
      s.n.addScaledVector(s.tangent,-s.n.dot(s.tangent)).normalize();
      const side=new T.Vector3().crossVectors(s.tangent,s.n);
      s.b.copy(side.multiplyScalar(side.dot(s.b)<0?-1:1)).normalize();
    }
    const wireTurn=new T.Quaternion(),wireTangent=new T.Vector3(),wireN=new T.Vector3(),wireB=new T.Vector3(),wireCorner=new T.Vector3(),
      wireRing=Array.from({length:9},(_,i)=>[Math.cos((i%8)*TAU/8),Math.sin((i%8)*TAU/8)]);
    let previousWireScale=null,previousWireD=null;
    function formWire(d){
      const sx=meter.scale.x;
      if(sx===previousWireScale&&d===previousWireD)return;
      previousWireScale=sx;previousWireD=d;
      for(const s of stations)s.world.set((s.centre.x+d*s.u)*sx,s.centre.y,s.centre.z);
      for(let i=0;i<stations.length;i++){
        const s=stations[i];stationTangent(i,'world',wireTangent);wireTurn.setFromUnitVectors(s.tangent,wireTangent);
        wireN.copy(s.n).applyQuaternion(wireTurn);wireB.copy(s.b).applyQuaternion(wireTurn);
        for(let j=0;j<wireRing.length;j++){
          const [cx,cy]=wireRing[j];wireCorner.copy(s.world).addScaledVector(wireN,wireRadius*cx).addScaledVector(wireB,wireRadius*cy);
          wire.setXYZ(i*9+j,wireCorner.x/sx,wireCorner.y,wireCorner.z);
        }
      }
      wire.needsUpdate=true;spring.geometry.computeVertexNormals();
      spring.geometry.computeBoundingBox();spring.geometry.computeBoundingSphere();
    }
    function deflect(force,max){
      const pitch=ticksSpan/max,d=force*pitch,tip=zero+d;
      head.position.x=tip;head.userData={zero,pitch,tension:force,max};
      const t=meter.position.x+meter.scale.x*tip;
      lead.scale.y=-pulleyRadius-t;lead.position.x=(t-pulleyRadius)*.5;
      formWire(d);updateReading(force);
    }
    // One visual centimetre per common force scale on all three arrows.
    // Separate parallel indications horizontally in the observer's frame,
    // never rescale short buoyancy vectors to give them a visible minimum.
    const forces=group(scene,'forces');
    // The free-page and SVG use the same presentation-only scale. The
    // CommonJS entry supports original independent geometry QA too.
    const commonArrowScale=root.BuoyancyCustomEvidence?.arrowScale||
      (typeof module==='object'&&module.exports?require('./buoyancy-custom-evidence.js').arrowScale:null);
    let forceScale=1.95;
    const ruler=group(forces,'force-reference-ruler'),rulerInk=flat('#486674',{transparent:true,depthWrite:false,depthTest:false}),
      rulerRod=rod(ruler,0,0,0,.047,1,rulerInk),rulerEnds=[rod(ruler,0,0,0,.047,.28,rulerInk,'x'),rod(ruler,0,0,0,.047,.28,rulerInk,'x')],
      rulerMap=texture(210,76),rulerLabel=add(ruler,new T.Sprite(own(new T.SpriteMaterial({map:rulerMap,transparent:true,depthTest:false,depthWrite:false}))));
    rulerRod.renderOrder=16;rulerEnds.forEach(o=>o.renderOrder=16);rulerLabel.renderOrder=17;
    let rulerValue=null;
    function forceRuler(scale,pixel){
      const length=scale.extent/4,tagSize=clamp(68*pixel,2.20,5.80);
      // A parallel reference is foreshortened exactly as the arrows by
      // orbit. It occupies the empty right-hand lower force comparison side.
      ruler.position.set(Math.max(2.10,pixel*17),-.36,0);
      rulerRod.position.y=-length/2;rulerRod.scale.y=length;
      rulerRod.scale.x=rulerRod.scale.z=clamp(pixel*.56,.044,.16);
      rulerEnds[0].position.y=0;rulerEnds[1].position.y=-length;
      for(const end of rulerEnds){end.scale.x=end.scale.z=rulerRod.scale.x;end.scale.y=clamp(pixel*5,.25,.50);}
      rulerLabel.scale.set(tagSize,tagSize*76/210,1);
      rulerLabel.position.set(tagSize*.61,-length/2,0);
      if(rulerValue!==scale.division){
        rulerValue=scale.division;const ctx=rulerMap.image.getContext('2d');
        ctx.clearRect(0,0,210,76);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,210,76);
        print(ctx,scale.divisionLabel,105,38,49,'#315461',196);rulerMap.needsUpdate=true;
      }
      rulerLabel.visible=true;
      ruler.userData={referenceN:scale.reference,divisionN:scale.division,divisionLabel:scale.divisionLabel,lengthModelCm:length,worldPerNewton:scale.worldPerNewton};
      // Only label placement, never the calibrated reference line, yields
      // to actual force-label screen rectangles near the upper/lower pole.
      forces.updateWorldMatrix(true,true);
      const center=o=>{const p=o.getWorldPosition(new T.Vector3()).project(camera);return [(p.x+1)*width/2,(1-p.y)*height/2];};
      const rectOf=o=>{const p=center(o),x=o.scale.x/pixel/2,y=o.scale.y/pixel/2;return [p[0]-x,p[1]-y,p[0]+x,p[1]+y];};
      const anchor=rulerLabel.getWorldPosition(new T.Vector3()),r0=rectOf(rulerLabel),tw=r0[2]-r0[0],th=r0[3]-r0[1];
      const peers=forces.children.filter(o=>o!==ruler&&o.visible).map(o=>o.children.find(c=>c.isSprite)).filter(Boolean).map(rectOf);
      const fits=(dx,dy)=>{const r=[r0[0]+dx,r0[1]+dy,r0[2]+dx,r0[3]+dy];
        return r[0]>=2&&r[1]>=2&&r[2]<=width-2&&r[3]<=height-2&&peers.every(p=>r[2]+2<=p[0]||p[2]+2<=r[0]||r[3]+2<=p[1]||p[3]+2<=r[1]);};
      const candidates=[[0,0],[0,th*.55],[0,-th*.55],[0,th],[0,-th],[tw*.32,0],[-tw*.32,0],[tw*.32,th*.58],[-tw*.32,th*.58],[tw*.32,-th*.58],[-tw*.32,-th*.58],[0,th*1.55],[0,-th*1.55]];
      const fit=candidates.find(([x,y])=>fits(x,y));
      if(fit){
        const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
        rulerLabel.position.copy(ruler.worldToLocal(anchor.addScaledVector(right,fit[0]*pixel).addScaledVector(up,-fit[1]*pixel)));
      }else rulerLabel.visible=false; // The original adjacent numeric force note still explicitly labels the ruler.
      ruler.userData.labelVisible=rulerLabel.visible;
    }
    // A short unheaded hairline associates a displaced N label with the
    // middle of its reference bar, never with either measured endpoint.
    const keyLine=add(ruler,new T.Line(own(new T.BufferGeometry().setFromPoints([
      new T.Vector3(),new T.Vector3(1,1,1)
    ])),own(new T.LineBasicMaterial({color:'#486674',transparent:true,depthTest:false,depthWrite:false}))));
    keyLine.renderOrder=16;keyLine.visible=false;
    // Project the active tank face into the orthographic eye plane. A
    // sprite can cover both level witnesses even when the arrow it names
    // is far from them. Preserve every force and reference-bar endpoint.
    function clearLevelMarks(pixel){
      keyLine.visible=false;
      const wall=walls[gauges.findIndex(g=>g.visible)];
      if(!wall)return;
      const {ruler:face,mark,datum}=wall,H=face.scale.y,eye=camera.matrixWorldInverse;
      face.parent.updateWorldMatrix(true,true);
      const screen=[camera.left,camera.bottom,camera.right,camera.top];
      const overlaps=(a,b)=>a[0]<b[2]-1e-7&&a[2]>b[0]+1e-7&&a[1]<b[3]-1e-7&&a[3]>b[1]+1e-7;
      const pad=(r,d)=>[r[0]-d,r[1]-d,r[2]+d,r[3]+d];
      const centre=o=>o.getWorldPosition(new T.Vector3()).applyMatrix4(eye);
      const project=(o,x,y0,y1,z)=>{
        const box=new T.Box3(new T.Vector3(-x,y0,-z),new T.Vector3(x,y1,z));
        box.applyMatrix4(new T.Matrix4().multiplyMatrices(eye,o.matrixWorld));
        return [box.min.x,box.min.y,box.max.x,box.max.y];
      };
      const column=pad(project(face,.5,-.5,.5,0),pixel),bands=[];
      for(const witness of [mark,datum]){
        if(!witness.visible)continue;
        const y=witness.position.y,near=numbered.reduce((a,b)=>Math.abs(y-b)<Math.abs(y-a)?b:a,numbered[0]??y);
        const lo=Math.max(0,Math.min(y-stepCm,near-.5)),hi=Math.min(H,Math.max(y+stepCm,near+.5));
        bands.push(pad(project(witness,.5,-.5,.5,0),4*pixel),
          pad(project(face,.5,lo/H-.5,hi/H-.5,0),4*pixel));
      }
      if(!bands.some(b=>overlaps(screen,b)))return;
      const notes=[];
      forces.traverseVisible(o=>{
        if(!o.isSprite)return;
        const p=centre(o),x=o.scale.x*.5,y=o.scale.y*.5;
        notes.push({o,box:[p.x-x,p.y-y,p.x+x,p.y+y]});
      });
      if(!notes.some(n=>bands.some(b=>overlaps(n.box,b))))return;
      // Unit-radius, unit-length shaft, arrowhead and reference meshes.
      // Screen bounds include their caps, including through a pole.
      const obstacles=bands.slice();
      forces.traverseVisible(o=>{if(o.isMesh)obstacles.push(pad(project(o,1,-.5,.5,1),pixel));});
      for(const item of notes){
        const {o,box:r}=item;
        if(!overlaps(r,screen)||!bands.some(b=>overlaps(r,b)))continue;
        const avoid=obstacles.concat(notes.filter(n=>n!==item).map(n=>pad(n.box,4*pixel)));
        const target=centre(o.parent),side=Math.sign(r[0]+r[2]-2*target.x);
        const xs=new Set([0,column[0]-r[2],column[2]-r[0]]),ys=new Set([0]);
        for(const b of avoid){
          xs.add(b[0]-r[2]).add(b[2]-r[0]);ys.add(b[1]-r[3]).add(b[3]-r[1]);
        }
        let best=null;
        for(const dx of xs)for(const dy of ys){
          const q=[r[0]+dx,r[1]+dy,r[2]+dx,r[3]+dy];
          if(q[0]<screen[0]+pixel||q[1]<screen[1]+pixel||q[2]>screen[2]-pixel||q[3]>screen[3]-pixel)continue;
          if(avoid.some(b=>overlaps(q,b)))continue;
          const crosses=(q[0]+q[2]-2*target.x)*side<0;
          // Keep the numeric key on the reference side of the weight.
          const misplaced=o===rulerLabel&&q[0]<target.x+2*pixel;
          // Nearby free space beside the entire scale beats hiding another
          // numeral. A distant label, however, can be mistaken for another force.
          const score=dx*dx+dy*dy+(crosses||misplaced?o.scale.x**2:0)+(overlaps(q,column)?o.scale.y**2*1.6:0);
          if(!best||score<best.score)best={dx,dy,score,q};
        }
        if(!best)continue;
        const shift=new T.Vector3(best.dx,best.dy,0).applyQuaternion(camera.quaternion);
        o.position.copy(o.parent.worldToLocal(o.getWorldPosition(new T.Vector3()).add(shift)));
        item.box=best.q;
      }
      const key=notes.find(n=>n.o===rulerLabel);
      if(!key)return;
      const p=centre(rulerRod),[l,b,,t]=key.box,y=clamp(p.y,b,t);
      // Draw only into a clear gap. At steep angles the marks win.
      if(l-p.x<2*pixel||Math.abs(y-p.y)<5*pixel||Math.hypot(l-p.x,y-p.y)>rulerLabel.scale.x*.67)return;
      const link=[p.x,Math.min(y,p.y),l+3*pixel,Math.max(y,p.y)];
      if(bands.some(a=>overlaps(a,link))||notes.some(n=>n!==key&&overlaps(n.box,link)))return;
      keyLine.position.copy(rulerRod.position);
      const dest=new T.Vector3(link[2],y,p.z).applyMatrix4(camera.matrixWorld);
      keyLine.scale.copy(ruler.worldToLocal(dest).sub(keyLine.position));
      keyLine.visible=true;
    }
    function vector(name,colour,caption,sign,lateral){
      const g=group(forces,name),mat=flat(colour,{transparent:true,depthWrite:false,depthTest:false});
      const shaft=rod(g,0,0,0,.096,1,mat),head=mesh(g,new T.ConeGeometry(1,1,22),mat);
      head.rotation.z=sign===1?0:PI;shaft.renderOrder=head.renderOrder=15;
      const badge=texture(198,106,(c,w,h)=>{
        c.fillStyle=colour;
        c.fillRect(32,3,w-64,h-6);
        for(const x of [35,w-35]){
          c.beginPath();c.ellipse(x,h/2,33,50,0,0,TAU);c.fill();
        }
        print(c,caption,w/2,h/2+1,71,'#fff',169);
      });
      const tag=add(g,new T.Sprite(own(new T.SpriteMaterial({
        map:badge,transparent:true,depthTest:false,depthWrite:false
      }))));
      tag.renderOrder=16;
      return (value,pixel)=>{
        g.visible=value>0;g.userData.value=value;
        if(!g.visible)return;
        const len=value*forceScale,cap=Math.min(len*.484,.533),r=Math.min(.28,.65*cap);
        const shift=Math.max(.72,pixel*10);
        g.position.x=lateral*shift;
        shaft.scale.x=shaft.scale.z=Math.min(.11,.48*r);
        shaft.position.y=sign*(len-cap)*.5;shaft.scale.y=len-cap;
        head.position.y=sign*(len-cap*.5);head.scale.set(r,cap,r);
        const size=clamp(43*pixel,1.48,3.31);
        tag.scale.set(size,size*106/198,1);
        // The two left labels otherwise overlap when the line of sight is
        // nearly vertical. Move the labels only, along camera-up; never alter
        // the calibrated arrows or physical axes to make them look longer.
        const cos=camera.matrixWorld.elements[5],sin=camera.matrixWorld.elements[9],
          face=Math.sign(cos)||1;
        const offset=Math.max(0,size*.36-len*Math.abs(cos));
        tag.position.set((lateral||-1)*(.28+size*.57),sign*(len+face*cos*offset),-sign*face*sin*offset);
      };
    }
    const showW=vector('weight','#974420','重力',-1,0),
      showT=vector('tension','#135fad','拉力',1,-1),showB=vector('buoyancy','#067264','浮力',1,1);
    // Static solid parts of the same finish are a single draw call. Keep
    // moving meshes, readable scales, and transparent layers independent.
    function batch(g,skip=[]){
      g.updateMatrixWorld(true);const parts=new Map(),inv=g.matrixWorld.clone().invert();
      function collect(node){
        if(skip.includes(node))return;
        if(node.isMesh&&!node.material.transparent&&node.geometry.index&&!node.name){
          if(!parts.has(node.material))parts.set(node.material,[]);
          parts.get(node.material).push(node);
        }
        node.children.forEach(collect);
      }
      collect(g);
      for(const [material,items] of parts){
        if(items.length<2)continue;
        const count=items.reduce((n,item)=>n+item.geometry.attributes.position.count,0);
        const nIndex=items.reduce((n,item)=>n+item.geometry.index.count,0);
        const coords=new Float32Array(count*3),normals=new Float32Array(count*3),uv=new Float32Array(count*2);
        const index=count<65536?new Uint16Array(nIndex):new Uint32Array(nIndex);
        let base=0,k=0;
        for(const part of items){
          const matrix=new T.Matrix4().multiplyMatrices(inv,part.matrixWorld);
          const geo=part.geometry.clone().applyMatrix4(matrix),a=geo.attributes;
          coords.set(a.position.array,3*base);normals.set(a.normal.array,3*base);uv.set(a.uv.array,2*base);
          for(const i of geo.index.array)index[k++]=i+base;
          base+=a.position.count;geo.dispose();part.parent.remove(part);
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.BufferAttribute(coords,3));
        geo.setAttribute('normal',new T.BufferAttribute(normals,3));
        geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(new T.BufferAttribute(index,1));
        mesh(g,geo,material);
      }
    }
    batch(deckShell);batch(footplate);batch(mastBase);batch(mastRails);batch(mastCrown);
    batch(carriage,[grip]);batch(grip);batch(meter,[head,spring,...marks.map((_,i)=>meter.getObjectByName('scale-'+[-1,1][i]))]);
    const forceMaterials=new Set(),forceDeck=[],forceSight=new T.Raycaster(),
      forceView=new T.Vector3(),forcePoint=new T.Vector3(),
      forceCoverPlanes=[[solidCore,slabY],[forceWorktopCore,forceWorktopY]];
    forces.traverse(o=>{if(o.material)forceMaterials.add(o.material);});
    deck.traverse(o=>{if(o.isMesh&&!o.material.transparent&&o.material.depthWrite!==false)forceDeck.push(o);});
    function forceBehindDeck(){
      // Preserve the legible diagram from ordinary measuring views. Only
      // from below, when the whole real block projects through the solid
      // interior of either real solid bevelled deck layer, let its depth
      // occlude the diagram. The lower inset slab also serves the grip test.
      camera.getWorldDirection(forceView).negate();
      if(forceView.y>=-1e-8)return false;
      deck.updateWorldMatrix(true,true);block.updateWorldMatrix(true,false);
      const covered=forceCoverPlanes.some(([core,planeY])=>{
        for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
          block.localToWorld(forcePoint.set(x,y,z));
          const d=(planeY-forcePoint.y)/forceView.y;
          if(!(d>0)||!core.containsPoint(deckShell.worldToLocal(forcePoint.addScaledVector(forceView,d))))return false;
        }
        return true;
      });
      if(!covered)return false;
      forceSight.set(block.getWorldPosition(forcePoint),forceView);
      return forceSight.intersectObjects(forceDeck,false).length>0;
    }
    // Only these original printed surfaces can open the read-only close view.
    const meterTargets=[];
    meter.traverse(o=>{const im=o.material?.map?.image;if(o.isMesh&&((im?.width===624&&im.height===160)||(im?.width===1280&&im.height===218)))meterTargets.push(o);});
    let width=1,height=1,dpr=0,dead=false,framed=false,locked=null,previous=null;
    let dimensions=null,geometryKey='',mast=baseMast,liftOffset=10.8,topOfMast=25.04,canLift=true;
    const tmp=new T.Vector3(),cursor=new T.Vector2(),cast=new T.Raycaster();
    const rect=()=>canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
    function project(x,y,z){
      tmp.set(x,y,z).project(camera);
      return [(tmp.x+1)*width*.5,(1-tmp.y)*height*.5];
    }
    function handlePosition(){return [mast,lift.position.y,0];}
    function rail(){
      const r=rect();if(!framed||dead||!canLift||!(r.width>0&&r.height>0))return null;
      const a=project(0,0,0),b=project(0,1,0);
      const dx=(b[0]-a[0])*r.width/width,dy=(b[1]-a[1])*r.height/height;
      const size=dx*dx+dy*dy;
      return size<4?null:{dx,dy,size};
    }
    function verticalDelta(x0,y0,x1,y1){
      if(dead||![x0,y0,x1,y1].every(Number.isFinite))return null;
      const axis=locked||rail();
      return axis?((x1-x0)*axis.dx+(y1-y0)*axis.dy)/axis.size:null;
    }
    // Only the fully hidden underside: project the grip's eight corners
    // onto the solid part of the deck. Keep the original touch margin if
    // even one corner might emerge. Neither glass nor shadows are blockers.
    const gripHull=new T.Box3().setFromObject(grip,true).translate(new T.Vector3(-baseMast,0,0));
    function hiddenByDeck(dir){
      if(dir.y<=0)return false;
      const ends=[gripHull.min,gripHull.max];
      for(const a of ends)for(const b of ends)for(const c of ends){
        tmp.set(a.x,b.y,c.z).applyMatrix4(grip.matrixWorld);
        tmp.addScaledVector(dir,(slabY-tmp.y)/dir.y);
        if(!solidCore.containsPoint(deckShell.worldToLocal(tmp)))return false;
      }
      return true;
    }
    // Transparent liquid and glass are not handles or blockers. These
    // moving/static opaque parts can mask only part of a real orange grip;
    // the full-deck shortcut above is not enough during ordinary orbit.
    const gripOccluders=[],instrumentFaces=new Set(),carrierFaces=[];
    const opaque=o=>o.isMesh&&!o.material.transparent&&o.material.depthWrite!==false;
    for(const assembly of [deckShell,mastBase,mastRails,mastCrown,meter,sheave]){
      assembly.traverse(o=>{
        if(!opaque(o))return;
        gripOccluders.push(o);
        if(assembly!==deckShell&&assembly!==sheave)instrumentFaces.add(o);
      });
    }
    carriage.traverse(o=>{if(opaque(o))carrierFaces.push(o);});
    function pick(x,y){
      if(!Number.isFinite(x)||!Number.isFinite(y)||!rail())return null;
      const r=rect();cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      cast.setFromCamera(cursor,camera);
      if(hiddenByDeck(cast.ray.direction))return null;
      const knob=cast.intersectObject(grip,true)[0],sample=cast.intersectObject(block,false)[0];
      if(sample&&(!knob||sample.distance<knob.distance))return null;
      if(knob){
        const nearest=cast.intersectObjects(gripOccluders,false)[0];
        return nearest&&nearest.distance<knob.distance-1e-6?null:'lift';
      }
      const p=project(...handlePosition()),tol=Math.max(21,1.52*r.height/(camera.top-camera.bottom));
      if(Math.hypot(x-r.left-p[0]*r.width/width,y-r.top-p[1]*r.height/height)>tol)return null;
      const instrument=cast.intersectObjects(gripOccluders,false)[0];
      if(!instrument||!instrumentFaces.has(instrument.object))return 'lift';
      // A visible side of the moving carrier can still share the handle's
      // touch margin. The fixed rails or a bare meter face cannot own it.
      const carrier=cast.intersectObjects(carrierFaces,false)[0];
      return carrier&&carrier.distance<instrument.distance-1e-6?'lift':null;
    }
    function layout(q){
      const {width:W,depth:D,height:H,blockWidth:bw,blockDepth:bd,blockHeight:bh}=q;
      const low=finite(q.lowest,.25),high=finite(q.highest,H);
      const bounds=[W,D,H,bw,bd,bh,low,high].join('/');
      if(bounds===geometryKey)return;
      const old=dimensions;
      geometryKey=bounds;dimensions={W,D,H,bw,bd,bh,low,high};locked=null;
      mast=-(W*.5+6.1);
      liftOffset=Math.max(bh+6.8,H-low+1.65);
      topOfMast=high+liftOffset+2.24;
      const left=mast-3.02,right=W*.5+2.02;
      const v=(right-left)/23.12;
      deckShell.scale.set(v,1,(D+2.72)/14.72);
      deckShell.position.x=(left+right)*.5+3.54*v;
      footplate.scale.set((W+.84)/12.84,1,(D+.84)/12.84);
      plateDock.position.set(mast+1.42,0,Math.max(3.05,D*.5-2.1));
      mastBase.position.x=mast;
      mastRails.scale.y=(topOfMast-1.01)/24.12;
      mastRails.position.set(mast,.66-.66*mastRails.scale.y,0);
      mastCrown.position.set(mast,topOfMast,0);
      carriage.position.x=mast-baseMast;
      meter.scale.x=(-mast-1.43-2.52)/8.15;
      meter.position.x=-2.52*(1-meter.scale.x);
      if(!old||old.W!==W||old.D!==D)drawGrid(W,D);
      if(!old||old.H!==H)drawRuler(H);
      tankSize.value.set(W,D);blockSize.value.set(bw,bh,bd);
      floor.scale.x=W+.42;floor.scale.z=D+.42;
      floorGrid.scale.set(W,D,1);
      level.scale.set(W,D,1);
      block.scale.set(bw,bh,bd);
      const hardwareScale=clamp(Math.min(bw,bd)*.23,.31,1);
      hardware.scale.setScalar(hardwareScale);hardware.position.y=bh*.5;
      resizeFerrule(hardwareScale);
      for(let k=0;k<4;k++){
        const s=stamps[k],wide=k%2===0?bw:bd,orth=k%2===0?bd:bw;
        const labelWidth=Math.min(wide*.76,bh*1.79,4.8);
        s.scale.set(labelWidth,labelWidth/3,1);s.position.set(0,bh*.255,orth*.5+.011);
      }
      for(let k=0;k<4;k++){
        const w=walls[k],wide=k%2===0?W:D,orth=k%2===0?D:W;
        w.prism.resize(wide);
        for(const pane of [w.b,w.f]){
          pane.scale.set(wide,H,GLASS);pane.position.set(0,H*.5,orth*.5+GLASS*.5);
        }
        for(const pane of [w.lB,w.lF]){
          pane.scale.set(wide,1,1);pane.position.z=orth*.5;
        }
        // Trim is outside the wetted opening and flush with its top. In
        // particular, no plastic sticks above a level classified as brim-full.
        w.rimBar.scale.x=wide+.37;w.rimBar.position.set(0,H-.0695,orth*.5+.105);
        w.lightBar.scale.x=wide+.34;w.lightBar.position.set(0,H-.0205,orth*.5+.144);
        w.seam.scale.x=wide+.20;w.seam.position.z=orth*.5+.10;
        w.corner.scale.y=H;w.corner.position.set(wide*.5+.101,H*.5,orth*.5+.105);
        const gw=clamp(wide*.181,1.55,3.72),x=wide*.5-.29-gw*.5,z=orth*.5+GLASS+.011;
        w.ruler.scale.set(gw,H,1);w.ruler.position.set(x,H*.5,z);
        w.mark.scale.set(gw*.37,Math.min(gw*.32,.68),1);w.mark.position.x=x-gw*.67;w.mark.position.z=z+.022;
        w.datum.scale.set(gw*.56,.21,1);w.datum.position.x=x-gw*.60;w.datum.position.z=z+.008;
      }
    }
    function frame(rig,view,vectors){
      const side=view==='side',azimuth=side?0:finite(rig?.azimuth,331),
        elevation=side?0:finite(rig?.elevation,25),zoom=side?1:clamp(finite(rig?.zoom,1),.72,3.2),close=!side&&rig?.focusMeter===true;
      const {W,D,H,bw,bd,bh,high,low}=dimensions,L=mast-3.11,R=W*.5+2.10;
      // Frame the actual moving engraved plates, LCD and needle, not a
      // copy. Keep the full-bench swept bounds unchanged outside this view.
      let focusBox=null;
      if(close){meter.updateWorldMatrix(true,true);focusBox=new T.Box3();
        for(const part of [...meterTargets,head])focusBox.union(new T.Box3().setFromObject(part,true));}
      const target=close?focusBox.getCenter(new T.Vector3()).toArray():[(L+R)*.5,(high+liftOffset+1.98)*.5,0],ratio=width/height;
      const radius=111,shot=orbit.pose({azimuth,elevation},target,radius),look=orbit.angles({azimuth,elevation});
      camera.position.set(...shot.position);camera.up.set(...shot.up);camera.lookAt(...target);
      camera.updateMatrixWorld(true);
      const e=camera.matrixWorldInverse.elements;
      // Fit the entire swept volume once per camera pose, NOT the instantaneous
      // height. The same displacement on screen must still mean the same cm.
      let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
      function bound(x0,x1,y0,y1,z0,z1){
        for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
          const px=e[0]*x+e[4]*y+e[8]*z+e[12],py=e[1]*x+e[5]*y+e[9]*z+e[13];
          left=Math.min(left,px);right=Math.max(right,px);bottom=Math.min(bottom,py);top=Math.max(top,py);
        }
      }
      if(close)bound(focusBox.min.x,focusBox.max.x,focusBox.min.y,focusBox.max.y,focusBox.min.z,focusBox.max.z);
      else{
      const p=D*.5+1.45;
      bound(L,R,-1.66,.91,-p,p);
      bound(-W*.5-.43,W*.5+.43,0,H+.15,-D*.5-.43,D*.5+.43);
      bound(mast-2.51,mast+2.51,-.3,topOfMast+.56,-2.42,2.42);
      bound(mast-1.9,.13,low+liftOffset-1.87,high+liftOffset+3.57,-1.94,1.94);
      // Reserve actual authored reference-ruler and label margin, not
      // an unbounded extension of the load.
      const fx=vectors?Math.max(4.8,bw*.5,bd*.5):bw*.5;
      const fz=vectors?Math.max(4.8,bw*.5,bd*.5):bd*.5;
      bound(-fx,fx,vectors?Math.min(-3.49,low+bh*.5-forceExtent-1.39):low,
        Math.max(high+bh+.9,vectors?high+bh*.5+forceExtent+1.56:high+bh+.9),-fz,fz);
      }
      const margin=close?Math.max(.085,.012*(focusBox.max.x-focusBox.min.x)):.96+.026*Math.max(W,D,topOfMast);
      const span=Math.max((right-left+2*margin)/ratio,top-bottom+2*margin)*.5/zoom;
      const u=(left+right)*.5,v=(bottom+top)*.5;
      camera.left=u-span*ratio;camera.right=u+span*ratio;camera.top=v+span;camera.bottom=v-span;
      camera.updateProjectionMatrix();
      baseShade.visible=look.elevation>0;canLift=!close&&Math.abs(look.elevation)<=82;
      const nearest=((Math.round(look.azimuth/90)%4)+4)%4;
      for(let k=0;k<4;k++)gauges[k].visible=nearest===k&&Math.abs(look.elevation)<82;
      forces.rotation.y=azimuth*PI/180;
      framed=true;
      return 2*span/height;
    }
    // A grip can remain visible when a deliberate orbit crop hides the
    // measuring block. The existing record receipt checks that block;
    // an input lease instead checks the real opaque orange handle itself.
    const nativeGripParts=[];
    grip.traverse(o=>{if(opaque(o))nativeGripParts.push(o);});
    let gripReceipt=null,gripAttempt=null,meterReceipt=null;
    const sameList=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
    function gripSurface(drawing=false){
      const gl=renderer.getContext?.(),state=renderer.info?.render,b=canvas.getBoundingClientRect?.();
      if(dead||canvas.hidden||(!drawing&&canvas.style?.visibility==='hidden')||root.document.hidden||
        gl?.canvas!==canvas||gl.isContextLost?.()!==false||renderer.domElement!==canvas||
        renderer.getRenderTarget?.()!==null||renderer.info?.autoReset!==true||!b||b.width<=1||b.height<=1||
        canvas.clientWidth<=1||canvas.clientHeight<=1||
        ![b.left,b.top,b.width,b.height,canvas.clientWidth,canvas.clientHeight].every(Number.isFinite)||
        ![state?.frame,state?.calls,state?.triangles].every(Number.isSafeInteger))return null;
      return {gl,state,frame:state.frame,layout:[b.left,b.top,b.width,b.height,canvas.clientWidth,canvas.clientHeight]};
    }
    for(const part of nativeGripParts){
      const oldBefore=part.onBeforeRender,oldAfter=part.onAfterRender;
      const owns=args=>args[0]===renderer&&args[1]===scene&&args[2]===camera&&args[3]===part.geometry&&args[4]===part.material;
      part.onBeforeRender=function(...args){
        oldBefore?.apply(this,args);const a=gripAttempt;
        if(a&&owns(args)&&a.state.frame===a.frame+1)a.draws.set(part,[a.state.calls,a.state.triangles]);
      };
      part.onAfterRender=function(...args){
        oldAfter?.apply(this,args);const a=gripAttempt,r=a?.draws.get(part);
        if(r&&owns(args)&&a.state.frame===a.frame+1&&a.state.calls>r[0]&&a.state.triangles>r[1])a.painted=true;
      };
    }
    // A close view is only opened from a real printed surface submitted
    // to the same frame, scene, camera and drawing buffer. This never
    // authorizes the separate block/grip or notebook observation.
    for(const part of meterTargets){
      const oldBefore=part.onBeforeRender,oldAfter=part.onAfterRender;
      const owns=args=>args[0]===renderer&&args[1]===scene&&args[2]===camera&&args[3]===part.geometry&&args[4]===part.material;
      part.onBeforeRender=function(...args){
        oldBefore?.apply(this,args);const a=gripAttempt;
        if(a&&owns(args)&&a.state.frame===a.frame+1)a.meterDraws.set(part,[a.state.calls,a.state.triangles]);
      };
      part.onAfterRender=function(...args){
        oldAfter?.apply(this,args);const a=gripAttempt,r=a?.meterDraws.get(part);
        if(r&&owns(args)&&a.state.frame===a.frame+1&&a.state.calls>r[0]&&a.state.triangles>r[1])
          a.meterPainted.set(part,{geometry:part.geometry,material:part.material,matrix:part.matrixWorld.elements.slice(),
            position:part.geometry.attributes.position,index:part.geometry.index,range:[part.geometry.drawRange.start,part.geometry.drawRange.count]});
      };
    }
    const solidMaterial=m=>m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false&&m.opacity>0;
    function pickInstrument(x,y,model){
      const p=meterReceipt,s=gripSurface();
      if(!p)return null;
      if(!s||p.solution!==model?.solution||p.rig!==model.camera||p.view!==model.view||p.vectors!==model.vectors||
        p.gl!==s.gl||p.state!==s.state||p.frame!==s.frame||!sameList(p.layout,s.layout)||p.key!==geometryKey||
        !sameList(p.pose,camera.matrixWorld.elements)||!sameList(p.projection,camera.projectionMatrix.elements)||
        s.gl.drawingBufferWidth!==canvas.width||s.gl.drawingBufferHeight!==canvas.height){meterReceipt=null;return null;}
      if(![x,y].every(Number.isFinite))return null;
      const r=rect();cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      cast.setFromCamera(cursor,camera);
      const solids=[];scene.traverseVisible(o=>{if(o.isMesh&&[].concat(o.material||[]).some(solidMaterial))solids.push(o);});
      const hit=cast.intersectObjects(solids,false).find(h=>solidMaterial(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material));
      const a=hit&&p.parts.get(hit.object),part=hit?.object;
      if(!a||Math.abs(hit.point.clone().project(camera).z)>1)return null;
      if(a.geometry!==part.geometry||a.material!==part.material||
        a.position!==part.geometry.attributes.position||a.index!==part.geometry.index||!sameList(a.matrix,part.matrixWorld.elements)||
        !sameList(a.range,[part.geometry.drawRange.start,part.geometry.drawRange.count])){meterReceipt=null;return null;}
      return meter.worldToLocal(camera.position.clone()).z<0?'rear':'front';
    }
    function currentGrip(){
      const p=gripReceipt,s=gripSurface();
      return p&&s&&p.gl===s.gl&&p.state===s.state&&p.frame===s.frame&&sameList(p.layout,s.layout)&&
        p.key===geometryKey&&sameList(p.pose,camera.matrixWorld.elements)&&sameList(p.projection,camera.projectionMatrix.elements)&&
        sameList(p.handle,grip.matrixWorld.elements)&&s.gl.drawingBufferWidth===canvas.width&&s.gl.drawingBufferHeight===canvas.height?p:null;
    }
    function takeGrip(model){
      const p=currentGrip();return p&&p.solution===model.solution&&p.rig===model.camera&&p.view===model.view&&p.vectors===model.vectors?p:null;
    }
    function validGrip(lease){
      const p=currentGrip();
      // The current committed q may advance during the original held
      // gesture. A final packet before its next RAF still owns the same
      // actual rail and camera, never a new scene or resized projection.
      return !!(p&&lease&&p.gl===lease.gl&&p.key===lease.key&&p.rig===lease.rig&&p.view===lease.view&&
        p.vectors===lease.vectors&&sameList(p.layout,lease.layout)&&sameList(p.pose,lease.pose)&&sameList(p.projection,lease.projection));
    }
    let forceExtent=3.9;
    function render({solution:q,camera:rig,view='orbit',vectors=false}={}){
      gripReceipt=meterReceipt=null;
      if(dead)return;
      if(!q||q.ok!==true||![q.width,q.depth,q.height,q.blockWidth,q.blockDepth,q.blockHeight,
        q.bottom,q.waterline,q.initialWaterline,q.mass,q.density,q.weight,q.tension,q.buoyancy,q.immersed,q.volume].every(Number.isFinite))
        throw new TypeError('Expected a valid BuoyancyCustom solution');
      const changed=[q.width,q.depth,q.height,q.blockWidth,q.blockDepth,q.blockHeight,
        finite(q.lowest,.25),finite(q.highest,q.height)].join('/')!==geometryKey;
      layout(q);
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>1050?1.5:2,root.devicePixelRatio||1);
      if(w!==width||h!==height||pr!==dpr){
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(width,height,false);
      }
      const max=meterRange(q.weight);
      if(!previous||previous.mass!==q.mass)stampMass(q.mass);
      if(!previous||previous.density!==q.density)density(q.density);
      if(!previous||previous.max!==max)updateMarks(max);
      if(changed||!previous||previous.max!==max||previous.tension!==q.tension)deflect(q.tension,max);
      previous={mass:q.mass,density:q.density,tension:q.tension,max};
      tank.userData={insideWidth:q.width,insideDepth:q.depth,height:q.height,initialLevel:q.initialWaterline};
      const centreY=q.bottom+q.blockHeight*.5;
      block.position.y=suspension.position.y=forces.position.y=centreY;
      block.userData={width:q.blockWidth,depth:q.blockDepth,height:q.blockHeight,bottom:q.bottom,
        mass:q.mass,immersed:q.immersed,mode:q.mode,volume:q.volume};
      wet.value=q.waterline-q.bottom;
      const delta=q.density-1000;liquid.value=delta<=0?0:Math.min(1,Math.sqrt(delta/320));
      lift.position.y=q.bottom+liftOffset;water.scale.y=level.position.y=q.waterline;capCut(q);
      water.userData={waterline:q.waterline,initialWaterline:q.initialWaterline,density:q.density};
      for(const [mark,datum] of arrows){
        mark.position.y=q.waterline;datum.position.y=q.initialWaterline;
        datum.visible=Math.abs(q.waterline-q.initialWaterline)>=.095;
      }
      const y0=q.blockHeight*.5+.935*hardware.scale.y,y1=liftOffset-q.blockHeight*.5;
      rope.position.y=(y0+y1)*.5;rope.scale.y=y1-y0;
      cutHardware(q.waterline,q.bottom+q.blockHeight);
      sampleShade.material.opacity=.32-.24*q.bottom/q.height;
      sampleShade.scale.x=Math.min(q.width,q.blockWidth*1.42+q.bottom*.50);
      sampleShade.scale.y=Math.min(q.depth,q.blockDepth*1.42+q.bottom*.50);
      const arrow=commonArrowScale?.(q);if(!arrow)return;
      forceExtent=arrow.extent;forceScale=arrow.worldPerNewton;
      const pixel=frame(rig,view,!!vectors);
      forces.visible=!!vectors;
      if(vectors){
        showW(q.weight,pixel);showT(q.tension,pixel);showB(q.buoyancy,pixel);forceRuler(arrow,pixel);clearLevelMarks(pixel);
        const occluded=forceBehindDeck();
        for(const material of forceMaterials)material.depthTest=occluded;
      }
      const before=gripSurface(true);
      gripAttempt=before?{...before,draws:new Map(),painted:false,meterDraws:new Map(),meterPainted:new Map()}:null;
      try{renderer.render(scene,camera);}
      finally{
        const a=gripAttempt;gripAttempt=null;const after=gripSurface(true);
        if(a?.painted&&after&&a.gl===after.gl&&a.state===after.state&&after.frame===a.frame+1&&
           sameList(a.layout,after.layout)&&canvas.width>1&&canvas.height>1&&
           after.gl.drawingBufferWidth===canvas.width&&after.gl.drawingBufferHeight===canvas.height)
          gripReceipt={...after,key:geometryKey,solution:q,rig,view,vectors,pose:camera.matrixWorld.elements.slice(),
            projection:camera.projectionMatrix.elements.slice(),handle:grip.matrixWorld.elements.slice()};
        if(a?.meterPainted.size&&after&&a.gl===after.gl&&a.state===after.state&&after.frame===a.frame+1&&
           sameList(a.layout,after.layout)&&canvas.width>1&&canvas.height>1&&
           after.gl.drawingBufferWidth===canvas.width&&after.gl.drawingBufferHeight===canvas.height)
          meterReceipt={...after,key:geometryKey,solution:q,rig,view,vectors,pose:camera.matrixWorld.elements.slice(),
            projection:camera.projectionMatrix.elements.slice(),parts:a.meterPainted};
      }
    }
    function drawRestored(model){
      if(dead)return false;
      const current=()=>{
        const gl=renderer.getContext?.(),state=renderer.info?.render,b=canvas.getBoundingClientRect?.();
        if(gl?.canvas!==canvas||gl.isContextLost?.()!==false||renderer.domElement!==canvas||
           renderer.getRenderTarget?.()!==null||renderer.info?.autoReset!==true||
           !b||b.width<=1||b.height<=1||canvas.clientWidth<=1||canvas.clientHeight<=1||
           ![b.left,b.top,b.width,b.height,canvas.clientWidth,canvas.clientHeight].every(Number.isFinite)||
           ![state?.frame,state?.calls,state?.triangles].every(Number.isSafeInteger))return null;
        return {gl,state,frame:state.frame,layout:[b.left,b.top,b.width,b.height,canvas.clientWidth,canvas.clientHeight]};
      };
      const before=current();
      if(!before)return false;
      const saveBefore=block.onBeforeRender,saveAfter=block.onAfterRender,owns=args=>
        args[0]===renderer&&args[1]===scene&&args[2]===camera&&args[3]===block.geometry&&args[4]===block.material;
      let receipt=null,painted=false;
      // Admit exactly the original measuring block, not an apparatus-free
      // clear or an unrelated user's call on the restored WebGL renderer.
      block.onBeforeRender=function(...args){
        saveBefore?.apply(this,args);
        if(owns(args)&&before.state.frame===before.frame+1)
          receipt=[before.state.calls,before.state.triangles];
      };
      block.onAfterRender=function(...args){
        saveAfter?.apply(this,args);
        if(owns(args)&&receipt&&before.state.frame===before.frame+1&&
           before.state.calls>receipt[0]&&before.state.triangles>receipt[1])painted=true;
      };
      try{render(model);}
      finally{block.onBeforeRender=saveBefore;block.onAfterRender=saveAfter;}
      const after=current();
      return painted&&!!after&&after.gl===before.gl&&after.state===before.state&&after.frame===before.frame+1&&
        before.layout.every((n,i)=>n===after.layout[i])&&canvas.width>1&&canvas.height>1&&
        after.gl.drawingBufferWidth===canvas.width&&after.gl.drawingBufferHeight===canvas.height;
    }
    // Observe only the actual measuring block's synchronous main draw.
    // Borrow the native calls for that one renderer invocation, not a new
    // per-frame instrumentation path and not any other stage permission.
    function reuseBlockDraw(model){
      const start=gripSurface(true);
      if(!start)return false;
      const gl=start.gl,original=renderer.renderBufferDirect,geometry=block.geometry,material=block.material;
      if(typeof original!=='function'||!geometry?.attributes?.position)return false;
      let valid=true,complete=0,ownerRestoration=null;
      function loan(obj,key,watch){
        const d=Object.getOwnPropertyDescriptor(obj,key),fn=obj[key];
        if(typeof fn!=='function'||d&&!('value' in d))throw Error('draw unavailable');
        const wrapped=function(...args){return watch.call(this,fn,args);};
        if(!Reflect.defineProperty(obj,key,d?{...d,value:wrapped}:{value:wrapped,configurable:true,writable:true})||obj[key]!==wrapped)
          throw Error('draw unavailable');
        return ()=>{
          if(obj[key]!==wrapped)valid=false;
          if(!(d?Reflect.defineProperty(obj,key,d):Reflect.deleteProperty(obj,key))||obj[key]!==fn)valid=false;
        };
      }
      function actualSurface(){
        const mask=Array.from(gl.getParameter(gl.COLOR_WRITEMASK)),vp=Array.from(gl.getParameter(gl.VIEWPORT)),sc=Array.from(gl.getParameter(gl.SCISSOR_BOX));
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        return gl===renderer.getContext?.()&&gl.isContextLost?.()===false&&renderer.getRenderTarget?.()===null&&
          gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.DEPTH_WRITEMASK)===true&&gl.isEnabled(gl.DEPTH_TEST)===true&&canvas.width===w&&canvas.height===h&&w>1&&h>1&&
          mask.length===4&&mask.every(x=>x===true)&&vp.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===w&&vp[3]===h&&
          (!gl.isEnabled(gl.SCISSOR_TEST)||sc.length===4&&sc[0]<=0&&sc[1]<=0&&sc[0]+sc[2]>=w&&sc[1]+sc[3]>=h);
      }
      try{
        ownerRestoration=loan(renderer,'renderBufferDirect',function(fn,args){
          const [eye,world,g,m,o,group]=args;
          if(o!==block)return fn.apply(this,args);
          // Other-camera shadow submissions can never supply the main proof.
          if(eye!==camera||world!==scene||g!==geometry||m!==material||group!=null||
            this!==renderer||renderer.info.render.frame!==start.frame+1) {
            valid=false;return fn.apply(this,args);
          }
          const n=g.index?.count??g.attributes.position.count,bytes=g.index?.array?.BYTES_PER_ELEMENT,
            type=bytes===1?gl.UNSIGNED_BYTE:bytes===2?gl.UNSIGNED_SHORT:bytes===4?gl.UNSIGNED_INT:null;
          if(!Number.isSafeInteger(n)||n<=0||n%3||g.drawRange.start!==0||g.drawRange.count<n||
            g.index&&!type||g!==block.geometry||m!==block.material){valid=false;return fn.apply(this,args);}
          let native=0;const undo=[];
          try{
            undo.push(loan(gl,'drawElements',function(draw,p){
              if(this===gl&&g.index&&p[0]===gl.TRIANGLES&&p[1]===n&&p[2]===type&&p[3]===0&&actualSurface())native++;
              else valid=false;
              return draw.apply(this,p);
            }));
            undo.push(loan(gl,'drawArrays',function(draw,p){
              if(this===gl&&!g.index&&p[0]===gl.TRIANGLES&&p[1]===0&&p[2]===n&&actualSurface())native++;
              else valid=false;
              return draw.apply(this,p);
            }));
          }catch(_){valid=false;}
          try{return fn.apply(this,args);}
          finally{
            for(const restore of undo.reverse())try{restore();}catch(_){valid=false;}
            if(native===1&&g===block.geometry&&m===block.material)complete++;else valid=false;
          }
        });
        if(!drawRestored(model))valid=false;
      }catch(_){valid=false;}
      finally{try{ownerRestoration?.();}catch(_){valid=false;}}
      return valid&&complete===1;
    }
    // Only the history-reuse action uses this stricter same-frame witness.
    // The original measurement/record and direct-grip predicates are unchanged.
    function drawForReuse(model){
      if(model?.camera?.focusMeter||!reuseBlockDraw(model))return false;
      const stamp=gripSurface(),s=model.solution;
      if(!stamp||!framed||block.userData.bottom!==s.bottom||
        block.userData.width!==s.blockWidth||block.userData.depth!==s.blockDepth||block.userData.height!==s.blockHeight)return false;
      // The complete authored cuboid must fit this actual camera, and a
      // majority of sampled real face points must be first opaque surfaces.
      // Transparent liquid/glass are not solid blockers.
      const v=new T.Vector3(),clip=new T.Vector3(),ray=new T.Raycaster(),ndc=new T.Vector2();
      let left=1,right=-1,top=-1,bottom=1;
      for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
        clip.copy(block.localToWorld(v.set(x,y,z))).project(camera);
        if(![clip.x,clip.y,clip.z].every(Number.isFinite)||Math.max(Math.abs(clip.x),Math.abs(clip.y),Math.abs(clip.z))>1)return false;
        left=Math.min(left,clip.x);right=Math.max(right,clip.x);top=Math.max(top,clip.y);bottom=Math.min(bottom,clip.y);
      }
      if((right-left)*width*.5<4||(top-bottom)*height*.5<4)return false;
      const solids=[];scene.traverseVisible(o=>{if(o.isMesh&&[].concat(o.material||[]).some(solidMaterial))solids.push(o);});
      if(!solids.includes(block))return false;
      for(let axis=0;axis<3;axis++)for(const sign of [-.5,.5]){
        let seen=0;
        for(const a of [-.24,0,.24])for(const b of [-.24,0,.24]){
          const p=[0,0,0];p[axis]=sign;p[(axis+1)%3]=a;p[(axis+2)%3]=b;
          block.localToWorld(v.set(...p));clip.copy(v).project(camera);
          ray.setFromCamera(ndc.set(clip.x,clip.y),camera);
          const first=ray.intersectObjects(solids,false).find(h=>solidMaterial(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material));
          if(first?.object===block&&first.point.distanceTo(v)<1e-5)seen++;
        }
        if(seen>=5){
          const end=gripSurface();
          return !!end&&end.gl===stamp.gl&&end.state===stamp.state&&end.frame===stamp.frame&&sameList(end.layout,stamp.layout);
        }
      }
      return false;
    }
    function destroy(){
      if(dead)return;dead=true;locked=null;previous=null;
      owned.forEach(a=>a.dispose());owned.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=originalBackground;
    }
    return Object.freeze({render,drawRestored,drawForReuse,pick,pickInstrument,project,handlePosition,verticalDelta,destroy,takeGrip,validGrip,revokeGrip(){gripReceipt=meterReceipt=null;},
      beginDrag(){locked=rail();},endDrag(){locked=null;}});
  }
  return Object.freeze({create,meterRange});
});


