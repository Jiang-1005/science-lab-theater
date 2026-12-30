/* Static hydrostatics bench. Units: cm, g, N. The ideal guide pulley turns
 * the tether through 90°; the tension scale is carried by the moving arm.
 * BuoyancyCore supplies all readings and the actual level. No local clock,
 * extra waves, external assets, or depth-buffer shadow passes on interaction. */
(function (root, factory) {
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BuoyancyStage=api;
})(globalThis,function(root){
  'use strict';
  const PI=Math.PI, TAU=2*PI, HALF=PI/2;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const finite=(v,f)=>Number.isFinite(v)?v:f;
  const mast=-12.1, liftHeight=10.8, pulleyRadius=1.27, zero=-8.81, pitch=1.12;
  // Renderer-free source of the actual original scientific apparatus. Build
  // in an identity datum so existing per-material geometry merging produces
  // the same model bytes even when its final parent is a scaled room carrier.
  function buildModel(T,parent,{document,maxAnisotropy=1,core=null,legacyRect,legacyCamera=null,specimenShapes=false}={}){
    if(!T||!parent?.isObject3D||!document?.createElement)return null;
    const orbit=root.BuoyancyOrbit,neutral=new T.Group();
    let camera=legacyCamera,viewSpace=null;
    const owned=new Set(), own=obj=>{owned.add(obj);return obj;};
    let attached=[];
    try{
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
      const s=document.createElement('canvas');s.width=w;s.height=h;
      if(fn)fn(s.getContext('2d'),w,h);return s;
    }
    function texture(w,h,fn){
      const t=own(new T.CanvasTexture(sheet(w,h,fn)));t.colorSpace=T.SRGBColorSpace;
      t.anisotropy=Math.min(8,maxAnisotropy);return t;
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
    const apparatus=group(neutral,'apparatus'),deck=group(apparatus,'deck'),stand=group(apparatus,'stand');
    const baseShade=shadow(deck,-3.25,-1.526,0,34,20,.39);
    for(const x of [-13.65,6.53])for(const z of [-6.20,6.20]){
      rod(deck,x,-1.34,z,.682,.35,ink);rod(deck,x,-1.255,z,.7,.125,steel);
    }
    box(deck,-3.54,-1.075,0,22.96,.45,14.57,slate,.215);
    box(deck,-3.54,-.873,0,23.03,.144,14.62,teal,.063);
    box(deck,-3.54,-.594,0,23.12,.487,14.72,white,.228);
    box(deck,0,-.30,0,12.84,.116,12.84,darkMetal,.054);
    box(deck,0,-.21,0,12.66,.084,12.66,mint,.041);
    for(const x of [-14,6.96])for(const z of [-6.49,6.49]){
      rod(deck,x,-.345,z,.237,.03,steel);
      box(deck,x,-.326,z,.248,.016,.052,slate).rotation.y=.67;
    }
    // Twin guide rods make the motion axis unambiguous at all azimuths.
    shadow(stand,mast,-.349,0,6.23,7.2,.42);
    box(stand,mast,-.003,0,4.96,.754,4.74,deep,.316); // Keep the casting top; seat its foot in the deck.
    box(stand,mast,.393,0,4.67,.206,4.49,teal,.099);
    box(stand,mast,.557,0,4.19,.197,3.96,ice,.091);
    for(const x of [mast-1.64,mast+1.64])for(const z of [-1.53,1.53]){
      rod(stand,x,.68,z,.225,.063,steel);
      rod(stand,x,.719,z,.101,.026,slate);
    }
    const guideTop=25.04;
    box(stand,mast,12.72,0,.97,24.12,.82,deep,.14);
    for(const sign of [-1,1]){
      const x=mast+sign*.96;
      rod(stand,x,12.72,0,.333,24.12,steel);
      rod(stand,x,.93,0,.551,.55,darkMetal);
      rod(stand,x,1.22,0,.479,.102,silver);
      torus(stand,x,1.16,0,.467,.04,teal,'y');
      rod(stand,x,24.64,0,.432,.22,darkMetal);
      rod(stand,x,25.44,0,.249,.109,steel);
    }
    box(stand,mast,guideTop,0,3.34,.685,1.61,teal,.24);
    box(stand,mast,24.762,0,3.30,.12,1.61,deep,.051);
    const rack=surface(texture(80,1500,(c,w,h)=>{
      c.fillStyle='#204756';c.fillRect(0,0,w,h);
      for(let j=0;j<75;j++){
        c.fillStyle=j%5===0?'#e7f3f5':'#7fadb9';c.fillRect(8,20*j,j%5===0?64:36,5);
      }
    }));
    for(const side of [-1,1])face(stand,mast,12.72,side*.414,.59,23.84,rack).rotation.y=side===1?0:PI;
    // An integral density plate identifies the comparison liquid without
    // implying that it has a particular chemical composition.
    const plate=group(deck,'liquid-id',-10.69,.401,4.34);plate.rotation.x=-.93;
    box(plate,0,0,0,6.24,2.04,.55,teal,.246);box(plate,0,0,.265,5.96,1.78,.21,ink,.10);
    // Ground the inclined instrument in a machined shoe, with its upper
    // bearing face following the actual back of the original sloped case.
    // The earlier horizontal block pierced the case and the lower edge of
    // the case went through the bench. Restore the physical clearance only.
    const backZ=-.275,plateSin=Math.sin(plate.rotation.x),plateCos=Math.cos(plate.rotation.x),
      bearingY=z=>plate.position.y+plateCos*(z-plate.position.z-plateCos*backZ)/plateSin-plateSin*backZ+.012,
      za=3.62,zb=4.68,footY=-.3555,shoeProfile=new T.Shape([
        [za,footY+.035],[za+.035,footY],[zb-.035,footY],[zb,footY+.035],
        [zb,bearingY(zb)-.018],[zb-.025,bearingY(zb-.025)],
        [za+.025,bearingY(za+.025)],[za,bearingY(za)-.018]
      ].map(([z,y])=>new T.Vector2(-z,y)));
    const shoeGeometry=new T.ExtrudeGeometry(shoeProfile,{depth:5.54,steps:1,bevelEnabled:false});
    shoeGeometry.translate(0,0,-2.77);shoeGeometry.rotateY(HALF);
    mesh(deck,shoeGeometry,deep,-10.69,0,0).name='liquid-id-inclined-shoe';
    const rhoMap=texture(660,180);
    face(plate,0,0,.377,5.70,1.55,surface(rhoMap));
    function density(value){
      const c=rhoMap.image.getContext('2d');
      gradient(c,660,180,[[0,'#193e4d'],[1,'#102b38']]);
      const colour=value>1000?'#70f6c2':'#7ce1ff';
      c.fillStyle=colour;c.beginPath();c.moveTo(61,19);c.bezierCurveTo(46,54,-8,110,37,137);
      c.bezierCurveTo(100,169,118,96,61,19);c.fill();
      print(c,(value/1000).toFixed(2),362,97,131,'#f1fcff',242,'right');
      print(c,'g/cm³',512,106,78,colour,236);rhoMap.needsUpdate=true;
      plate.userData.density=value;
    }
    // The calibrated open tank is 12×12 on the inside. Walls are drawn in
    // back-to-front layers, so a rear graduation never bleeds onto the sample.
    const tank=group(apparatus,'tank');
    tank.userData={insideWidth:12,insideDepth:12,height:12,initialLevel:8};
    const edge=metal('#98d2dd',.37);
    box(tank,0,-.085,0,12.42,.17,12.42,edge,.081);
    const floorMap=texture(768,768,(c,w,h)=>{
      gradient(c,w,h,[[0,'#c3eaf0'],[.48,'#e7fafb'],[1,'#b7e1ed']]);
      for(let i=0;i<=12;i++){
        c.fillStyle=i%3===0?'#5790a358':'#6393a437';
        c.fillRect(i*64-1,0,2,h);c.fillRect(0,i*64-1,w,2);
      }
      for(let i=1;i<12;i++)for(let j=1;j<12;j++){
        c.fillStyle='#4a849960';c.beginPath();c.arc(i*64,j*64,2.3,0,TAU);c.fill();
      }
    });
    face(tank,0,.003,0,12,12,surface(floorMap),0,true);
    const sampleShade=shadow(tank,.31,.013,-.17,8.2,9.4,.38);
    const liquid={value:0},wet={value:0};
    const paneVS=[
      'varying vec2 st;varying vec3 eyeN;varying vec3 localP;',
      'void main(){st=uv;eyeN=normalMatrix*normal;localP=position;',
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
    ].join('\n');
    function optical(kind,side){
      return own(new T.ShaderMaterial({
        vertexShader:paneVS,side,depthWrite:false,transparent:true,
        uniforms:{brine:liquid,wetLevel:wet},defines:{PART:kind},
        fragmentShader:[
          'varying vec2 st;varying vec3 eyeN;varying vec3 localP;',
          'uniform float brine;uniform float wetLevel;',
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
          '   vec2 p=(st-.5)*12.;float edge=max(abs(p.x),abs(p.y));',
          '   float pane=max(abs(p.x)-2.,abs(p.y)-2.5);',
          '   float contact=(wetLevel>0.&&wetLevel<4.)?1.:0.;',
          '   float ref=st.x+st.y*.34-n.x*.06;',
          '   float boxLight=.64*stripe(ref,.29,.088)+.51*stripe(ref,.418,.023)+.28*stripe(ref,1.03,.10);',
          '   float film=stripe(edge,5.958,.073)+contact*stripe(pane,.043,.076);',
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
    // Optional equal-section teaching specimen. Keep the original square
    // shader, material and vertices exactly in its default mode.
    const sides=96,roundRadius=specimenShapes?Math.sqrt(2*(core?.blockArea??20)/(sides*Math.sin(TAU/sides))):0;
    let specimenKey='rectangular',roundCap=null;
    if(specimenShapes){
      if(Math.abs(core?.blockArea-20)>1e-12||core?.blockHeight!==4||!(roundRadius>0))throw Error('equal specimen area');
      roundCap=own(cap.clone());roundCap.uniforms={brine:liquid,wetLevel:wet};roundCap.forceSinglePass=true;
      // The rendered polygon has 96 exact edges, so the actual water
      // contact highlight follows its support lines rather than the
      // original square perimeter or a guessed circle.
      roundCap.fragmentShader=cap.fragmentShader.replace('float pane=max(abs(p.x)-2.,abs(p.y)-2.5);',
        'float seg='+String(TAU/sides)+';float phase=mod(atan(p.x,p.y),seg)-.5*seg;float pane=length(p)*cos(phase)-'+String(roundRadius*Math.cos(PI/sides))+';');
    }
    const water=group(tank,'water');
    const level=face(tank,0,8,0,12,12,cap,4,true);level.name='water-surface';
    const sideMark=texture(200,1200,(c,w,h)=>{
      function line(x,y,dx,t,col){c.fillStyle=col;c.fillRect(x,y-t*.5,dx,t);}
      for(let i=0;i<=24;i++){
        const y=h-50*i,main=i%4===0,len=main?74:i%2===0?47:23;
        line(80-len,y,len,main?13:9,'#eeffff');line(80-len,y,len,main?7:4,'#135065');
        if(main&&i&&i<24){
          // Readable printed numerals on the same real cm scale. The 200px
          // major spacing and original tick/pointer positions stay exact.
          print(c,String(i/2),134,y,124,'#f2ffff',108);
          print(c,String(i/2),134,y,116,'#135065',101);
        }
      }
      print(c,'cm',130,75,60,'#143c4e',115);
    });
    const marking=flat('#fff',{map:sideMark,depthWrite:false,transparent:true});
    const pointerTex=texture(128,112,(c,w,h)=>{
      for(const [margin,col] of [[0,'#ffffff'],[11,'#df5214']]){
        c.beginPath();c.moveTo(margin,margin);c.lineTo(w-1.9*margin,h/2);c.lineTo(margin,h-margin);c.closePath();
        c.fillStyle=col;c.fill();
      }
    });
    const watermark=flat('#fff',{map:pointerTex,depthWrite:false,transparent:true});
    const gauges=[],arrows=[];
    for(let i=0;i<4;i++){
      const f=group(tank,'wall-'+i),l=group(water,'liquid-'+i);
      f.rotation.y=l.rotation.y=i*HALF;
      // The vessel is 12 cm across on its wet side. Its inside pane
      // meets the liquid; the outside pane still joins the original rim.
      face(f,0,6,6,12,12,wallBack,1).name='tank-inner-glass-'+i;
      face(f,0,6,6.10,12.2,12,wallFront,6).name='tank-outer-glass-'+i;
      face(l,0,.5,6,12,1,faceBack,2);
      face(l,0,.5,6,12,1,faceFront,5);
      // Polished cap, bottom seam and a narrow transparent corner fillet.
      box(f,0,12,6.1,12.23,.139,.202,edge,.067);
      box(f,0,12.065,6.094,12.22,.041,.114,silver,.019);
      box(f,0,.04,6.10,12.2,.087,.166,edge,.042);
      box(f,6.101,6,6.105,.091,12,.085,edge,.041);
      const graduations=group(f,'water-scale-'+i);gauges.push(graduations);
      face(graduations,4.68,6,6.153,2,12,marking,7);
      arrows.push(face(graduations,3.30,8,6.175,.74,.66,watermark,8));
    }
    // The block has a hard 4 × 5 cm footprint and a 4 cm height; bevel
    // highlights are in the shader. Do not reduce its displaced volume.
    const block=mesh(apparatus,new T.BoxGeometry(4,4,5),own(new T.ShaderMaterial({
      vertexShader:paneVS,uniforms:{wetLevel:wet,brine:liquid},
      fragmentShader:[
        'varying vec2 st; varying vec3 eyeN; varying vec3 localP;',
        'uniform float wetLevel; uniform float brine;',
        'void main(){',
        ' vec3 n=normalize(eyeN);vec2 b=min(st,1.-st);',
        ' float edge=min(b.x,b.y);float lip=1.-smoothstep(.0,.024,edge);',
        ' float light=.49+.31*dot(n,normalize(vec3(-.42,.77,.52)))+.14*n.z;',
        ' float brushed=.014*sin(586.*localP.y+localP.x*.23+localP.z*.37);',
        ' vec3 col=mix(vec3(.58,.224,.044),vec3(1.,.808,.266),light+brushed);',
        ' float shine=pow(max(0.,dot(n,normalize(vec3(.11,.21,.97)))),19.);',
        ' col+=shine*vec3(.094,.084,.052);',
        ' col=mix(col,vec3(1.,.938,.645),lip*.64);',
        ' float y=localP.y+2.;',
        ' if(wetLevel>0.&&y<wetLevel){',
        '    col=mix(col*vec3(.84,.83,.93),mix(vec3(.07,.43,.58),vec3(.03,.51,.43),brine),.14);',
        '    col=mix(col,vec3(.89,1.,.977),.59*(1.-smoothstep(.0,.078,wetLevel-y)));',
        ' }',
        ' gl_FragColor=vec4(col,1.);}'
      ].join('\n')
    })),0,12,0);
    block.name='block';
    const rectangularGeo=block.geometry,rectangularMat=block.material,
      roundGeo=specimenShapes?own(new T.CylinderGeometry(roundRadius,roundRadius,4,sides,1,false)):null,
      roundMat=specimenShapes?own(rectangularMat.clone()):null;
    if(roundMat){
      roundMat.uniforms={wetLevel:wet,brine:liquid};
      roundMat.fragmentShader=rectangularMat.fragmentShader.replace(
        'float edge=min(b.x,b.y);float lip=1.-smoothstep(.0,.024,edge);',
        'float endEdge=2.-abs(localP.y);float rimEdge=abs('+String(roundRadius)+'-length(localP.xz));float lip=(1.-smoothstep(.0,.075,endEdge))*(1.-smoothstep(.0,.09,rimEdge));');
    }
    const suspension=group(apparatus,'block-fittings');
    const stampMap=texture(420,140),stamp=flat('#fff',{map:stampMap,transparent:true,depthWrite:false});
    function stampMass(mass){
      const c=stampMap.image.getContext('2d');c.clearRect(0,0,420,140);
      print(c,mass+' g',210,72,132,'#fff9d7',405);
      print(c,mass+' g',210,69,126,'#55340c',399);stampMap.needsUpdate=true;
    }
    const rectangleLabels=[],roundLabels=[];
    for(let i=0;i<4;i++){
      const side=group(suspension,'mass-'+i);side.rotation.y=i*HALF;
      rectangleLabels.push(side);face(side,0,1.11,i%2?2.011:2.511,2.95,.98,stamp,0);
      if(specimenShapes){
        // Same original mass ink but genuinely wrapped over the curved
        // surface. The transparent decal is slightly outside its exact
        // polygon; none of the old flat rectangular labels floats in air.
        const arc=2.95/roundRadius,geo=new T.CylinderGeometry(roundRadius+.012,roundRadius+.012,.98,24,1,true,i*HALF-arc*.5,arc);
        const label=mesh(suspension,geo,stamp,0,1.11,0);label.name='round-mass-'+i;label.visible=false;roundLabels.push(label);
      }
    }
    const flange=rod(suspension,0,2.06,0,.40,.12,darkMetal),
      stud=rod(suspension,0,2.15,0,.20,.18,steel),eye=torus(suspension,0,2.47,0,.301,.074,steel,'x');
    const ropeBottom=4.745;
    const rope=rod(suspension,0,(ropeBottom+liftHeight)*.5-2,0,.065,liftHeight-ropeBottom,cable),
      ferrule=rod(suspension,0,2.801,0,.128,.27,darkMetal);
    rope.name='tether';

    // A single free face: omit the solid section in actual triangles.
    // Keep the ruled 12 cm domain and the model's displacement unchanged.
    const baseCap=level.geometry,capTolerance=1e-8;
    const sections=[flange,stud,eye,ferrule,rope].map(part=>{
      part.updateMatrix();
      const stock=part.geometry,p=stock.attributes.position,k=stock.index,v=new T.Vector3();
      const vertices=Array.from({length:p.count},(_,i)=>v.fromBufferAttribute(p,i).applyMatrix4(part.matrix).toArray());
      return Array.from({length:(k?.count??p.count)/3},(_,i)=>{
        const tri=[0,1,2].map(j=>vertices[k?k.getX(3*i+j):3*i+j]);
        return [Math.min(...tri.map(p=>p[1])),Math.max(...tri.map(p=>p[1])),tri];
      });
    });
    const keyFor=p=>p.map(x=>Math.round(x/capTolerance)).join(',');
    function sectionAt(triangles,y){
      const boundaries=new Map();
      for(const [lo,hi,tri] of triangles){
        if(y<lo-capTolerance||y>hi+capTolerance||hi-lo<capTolerance)continue;
        const pts=new Map(),add=(x,z)=>{const p=[x,z];pts.set(keyFor(p),p);};
        for(let i=0;i<3;i++){
          const a=tri[i],b=tri[(i+1)%3],da=a[1]-y,db=b[1]-y;
          if(Math.abs(da)<=capTolerance){add(a[0],a[2]);continue;}
          if(da*db<0&&Math.abs(db)>capTolerance){
            const t=da/(da-db);add(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t);
          }
        }
        if(pts.size===2){
          const a=[...pts.values()];
          boundaries.set([...pts.keys()].sort().join(';'),a);
        }
      }
      return [...boundaries.values()];
    }
    const inner=[[-2,-2.5],[2,-2.5],[2,2.5],[-2,2.5]];
    const blockOutline=inner.map((a,i)=>[a,inner[(i+1)%4]]);
    // The cutout uses the exact rendered Float32 perimeter, not an
    // idealized circle or a rectangular hole hidden behind glass.
    const circularPerimeter=[];
    if(roundGeo){
      const p=roundGeo.attributes.position,seen=new Map();
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(Math.abs(y-2)>1e-7||Math.hypot(x,z)<1e-6)continue;
        seen.set([x,z].map(v=>Math.round(v*1e7)).join(','),[x,z]);
      }
      circularPerimeter.push(...[...seen.values()].sort((a,b)=>Math.atan2(a[0],a[1])-Math.atan2(b[0],b[1])));
      const area=Math.abs(circularPerimeter.reduce((n,a,i)=>{const b=circularPerimeter[(i+1)%circularPerimeter.length];return n+a[0]*b[1]-a[1]*b[0];},0))*.5;
      if(circularPerimeter.length!==sides||Math.abs(area-20)>1e-5)throw Error('rendered specimen cross-section');
    }
    const roundOutline=circularPerimeter.map((a,i)=>[a,circularPerimeter[(i+1)%circularPerimeter.length]]);
    function exposedTrapezoids(outlines){
      // Each contour edge is linear through one x strip; add every
      // crossing between parts so overlapping fittings are unioned.
      const xs=[-6,6],lines=outlines.map(edges=>edges.flatMap(([a,b])=>{
        const [l,r]=a[0]<=b[0]?[a,b]:[b,a];xs.push(l[0],r[0]);
        if(r[0]-l[0]<=capTolerance)return [];
        const slope=(r[1]-l[1])/(r[0]-l[0]);
        return [{l:l[0],r:r[0],slope,constant:l[1]-slope*l[0]}];
      }));
      // Crossings only matter while both actual contour edges cover the
      // same x interval. Sweep the existing edge starts instead of testing
      // every pair from every fitting on every height adjustment.
      const starts=lines.flatMap((edges,i)=>edges.map(e=>({e,i}))).sort((a,b)=>a.e.l-b.e.l),
        active=lines.map(()=>[]);
      for(const {e,i} of starts){
        for(let j=0;j<active.length;j++){
          const prior=active[j];let n=0;
          for(const entry of prior){
            if(entry.r<=e.l)continue;
            prior[n++]=entry;
            if(j===i)continue;
            // Keep the original fitting order and crossing arithmetic.
            const a=i<j?e:entry,b=i<j?entry:e;
            if(a.slope===b.slope)continue;
            const x=(b.constant-a.constant)/(a.slope-b.slope);
            if(x>Math.max(a.l,b.l)+capTolerance&&x<Math.min(a.r,b.r)-capTolerance)xs.push(x);
          }
          prior.length=n;
        }
        active[i].push(e);
      }
      const xCuts=xs.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>capTolerance),
        polygons=[],evaluate=(f,x)=>f.slope*x+f.constant,flat=z=>({slope:0,constant:z});
      for(let i=1;i<xCuts.length;i++){
        const l=xCuts[i-1],r=xCuts[i],mid=(l+r)*.5,z=f=>evaluate(f,mid),inside=[];
        for(const edges of lines){
          const active=edges.filter(e=>mid>e.l&&mid<e.r).sort((a,b)=>z(a)-z(b));
          for(let j=0;j+1<active.length;j+=2)if(z(active[j+1])-z(active[j])>capTolerance)
            inside.push([active[j],active[j+1]]);
        }
        inside.sort((a,b)=>z(a[0])-z(b[0]));
        const emit=(lo,hi)=>{if(z(hi)-z(lo)>capTolerance)
          polygons.push([[l,evaluate(lo,l)],[r,evaluate(lo,r)],[r,evaluate(hi,r)],[l,evaluate(hi,l)]]);};
        let current=flat(-6);
        for(const [lo,hi] of inside){
          emit(current,lo);if(z(hi)>z(current))current=hi;
        }
        emit(current,flat(6));
      }
      return polygons;
    }
    let sampledCap=null,capCapacity=0,lastSection=null;
    const blockCap=exposedTrapezoids([blockOutline]),roundBlockCap=roundGeo?exposedTrapezoids([roundOutline]):null;
    function setWaterCap(q){
      const y=q.waterline-(q.bottom+2),tol=4*Number.EPSILON*Math.max(1,q.waterline,q.bottom),
        touches=y>=-2-tol&&y<=2+tol,key=touches?(specimenKey==='rectangular'?'sample':'sample:round'):y< -2?'air':y;
      if(key===lastSection)return;lastSection=key;
      const hit=touches?[]:y>2?sections.map(s=>sectionAt(s,y)).filter(e=>e.length):[];
      if(!touches&&!hit.length){level.geometry=baseCap;return;}
      const quads=touches?(specimenKey==='round'?roundBlockCap:blockCap):exposedTrapezoids(hit),count=quads.length*6;
      if(count>capCapacity){
        if(sampledCap){owned.delete(sampledCap);sampledCap.dispose();}
        capCapacity=Math.max(240,2**Math.ceil(Math.log2(count)));
        sampledCap=own(new T.BufferGeometry());
        sampledCap.setAttribute('position',new T.BufferAttribute(new Float32Array(capCapacity*3),3).setUsage(T.DynamicDrawUsage));
        sampledCap.setAttribute('uv',new T.BufferAttribute(new Float32Array(capCapacity*2),2).setUsage(T.DynamicDrawUsage));
        const normals=new Float32Array(capCapacity*3);
        for(let i=2;i<normals.length;i+=3)normals[i]=1;
        sampledCap.setAttribute('normal',new T.BufferAttribute(normals,3));
        sampledCap.boundingBox=new T.Box3(new T.Vector3(-.5,-.5,0),new T.Vector3(.5,.5,0));
        sampledCap.boundingSphere=new T.Sphere(new T.Vector3(),Math.SQRT1_2);
      }
      const pos=sampledCap.attributes.position,uv=sampledCap.attributes.uv;
      let i=0;
      for(const vertices of quads)for(const k of [0,2,1,0,3,2]){
        const [x,z]=vertices[k],u=x/12,v=-z/12;
        pos.setXYZ(i,u,v,0);uv.setXY(i++,.5+u,.5+v);
      }
      sampledCap.setDrawRange(0,count);pos.needsUpdate=uv.needsUpdate=true;level.geometry=sampledCap;
    }
    const lift=group(apparatus,'lift');
    // At the 12 cm upper setting the centre is at 22.8 cm. The sleeve
    // and lip both end at the stop's 24.53 cm lower face, not inside it.
    const sleeveHalf=1.73,flangeHeight=.187,guideBore=.357,innerFlat=.449;
    function solidTriangle(p,[i,j,k]){
      const ax=p.getX(j)-p.getX(i),ay=p.getY(j)-p.getY(i),az=p.getZ(j)-p.getZ(i),
        bx=p.getX(k)-p.getX(i),by=p.getY(k)-p.getY(i),bz=p.getZ(k)-p.getZ(i);
      return (ay*bz-az*by)**2+(az*bx-ax*bz)**2+(ax*by-ay*bx)**2>1e-15;
    }
    function bearing(outer,h,mouth,side){
      const s=h*.5,l=.012;
      // A real, hollow radial section. Both end faces keep the actual
      // stop height and overlap the sleeve as machined collars.
      const profile=[[mouth,-s],[outer-l,-s],[outer,-s+l],[outer,s-l],[outer-l,s],
        [mouth,s],[guideBore,s-l],[guideBore,-s+l],[mouth,-s]];
      const g=own(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64)),
        p=g.getAttribute('position'),old=g.index,faces=[];
      // Mill the inboard side clear of the independent rack. This is a
      // closed D-section on the outside; the co-axial bore is untouched.
      for(let i=0;i<p.count;i++)if(side*p.getX(i)<-innerFlat)p.setX(i,-side*innerFlat);
      for(let i=0;i<old.count;i+=3){
        const ids=[old.getX(i),old.getX(i+1),old.getX(i+2)];
        if(solidTriangle(p,ids))faces.push(...ids);
      }
      g.setIndex(faces);g.computeVertexNormals();return g;
    }
    for(const side of [-1,1]){
      const x=mast+.96*side,sleeve=bearing(.53,2*(sleeveHalf-flangeHeight+.025),guideBore,side),
        collar=bearing(.563,flangeHeight,.377,side);
      mesh(lift,sleeve,darkMetal,x,0,0);
      for(const k of [-1,1])mesh(lift,collar,steel,x,k*(sleeveHalf-flangeHeight*.5),0);
    }
    // Open the same casting all the way through: two co-axial bearing
    // seats and a separate relieved path for the stationary engraved rack.
    // In particular, a ring on the exterior alone would leave a solid plug.
    function rectangularSection(p,x,z,r){
      p.moveTo(-x+r,-z);p.lineTo(x-r,-z);p.quadraticCurveTo(x,-z,x,-z+r);
      p.lineTo(x,z-r);p.quadraticCurveTo(x,z,x-r,z);p.lineTo(-x+r,z);
      p.quadraticCurveTo(-x,z,-x,z-r);p.lineTo(-x,-z+r);
      p.quadraticCurveTo(-x,-z,-x+r,-z);p.closePath();return p;
    }
    const castWidth=3.52,castH=3.41,castDepth=2.18,castRadius=.39,
      endX=castWidth*.5-castRadius,endZ=castDepth*.5-castRadius,endY=castH*.5;
    // The three openings fit completely within the two original flat
    // end faces. Retain every outside curved face of the existing casting:
    // approximating those corners by an extrusion can block the real grip.
    const casting=new T.Shape();
    casting.moveTo(-endX,-endZ);casting.lineTo(endX,-endZ);casting.lineTo(endX,endZ);
    casting.lineTo(-endX,endZ);casting.closePath();
    casting.holes.push(rectangularSection(new T.Path(),.520,.449,.070));
    for(const x of [-.96,.96]){
      const seat=new T.Path();seat.absarc(x,0,.376,0,TAU,true);casting.holes.push(seat);
    }
    const carriage=box(lift,mast,0,0,castWidth,castH,castDepth,teal,castRadius);
    carriage.name='lift-machined-carriage';
    const lining=new T.ExtrudeGeometry(casting,{depth:castH,bevelEnabled:false,curveSegments:16});
    lining.translate(0,0,-endY);lining.rotateX(-HALF);
    const points=[],normals=[],uv=[];
    function copyFaces(g,excluded){
      const p=g.getAttribute('position'),n=g.getAttribute('normal'),u=g.getAttribute('uv'),index=g.index;
      for(let i=0;i<(index?.count??p.count);i+=3){
        const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
        if(excluded(p,ids)||!solidTriangle(p,ids))continue;
        for(const j of ids){
          points.push(p.getX(j),p.getY(j),p.getZ(j));
          normals.push(n.getX(j),n.getY(j),n.getZ(j));uv.push(u.getX(j),u.getY(j));
        }
      }
    }
    const onCapPlane=(get,indices,value)=>indices.every(i=>Math.abs(get(i)-value)<1e-6);
    copyFaces(carriage.geometry,(p,ids)=>onCapPlane(i=>p.getY(i),ids,endY)||onCapPlane(i=>p.getY(i),ids,-endY));
    // Keep only the holed end plates and their wall lining, not the
    // artificial outside faces of the temporary extrusion inside the body.
    copyFaces(lining,(p,ids)=>[-1,1].some(s=>onCapPlane(i=>p.getX(i),ids,s*endX)||onCapPlane(i=>p.getZ(i),ids,s*endZ)));
    lining.dispose();
    const cut=own(new T.BufferGeometry());
    cut.setAttribute('position',new T.Float32BufferAttribute(points,3));
    cut.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    cut.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    carriage.geometry=cut;
    box(lift,mast-1.61,0,0,.42,2.75,1.97,orange,.18);
    // The two matching grips work from either side; the toothed rim is also
    // visible edge-on. The glyph is a physical marking, not a floating button.
    const grip=group(lift,'height-grip',mast,0,0);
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
    // Recess the fixed casing end by 0.07 cm. Both wheel flanges stay
    // outside the solid meter shell; its left seat and dial stay fixed.
    const shellX=panelX-.035,shellWidth=panelWidth-.07;
    // The moving scale hub sweeps the centre of this window. Relieve
    // the centre of the fixed lower casing, not the calibrated pointer.
    // Retain both higher lips on the exterior faces of the same housing.
    box(meter,shellX,-.038,0,shellWidth,1.658,1.707,teal,.198);
    for(const side of [-1,1])
      box(meter,shellX,.821,side*.758,shellWidth-.09,.148,.191,teal,.038);
    box(meter,shellX,2.719,0,shellWidth,1.575,1.707,teal,.185);
    box(meter,-10.38,1.448,0,.56,2.962,1.687,teal,.164);
    // The exit plate wraps around the live cable instead of being solid
    // across it. The through-bore stays concentric with the sheave tangent.
    const exitFace=new T.Shape(),port=new T.Path(),ew=.845,eh=1.405,er=.153,ey=1.447;
    exitFace.moveTo(-ew+er,-eh);exitFace.lineTo(ew-er,-eh);
    exitFace.quadraticCurveTo(ew,-eh,ew,-eh+er);exitFace.lineTo(ew,eh-er);
    exitFace.quadraticCurveTo(ew,eh,ew-er,eh);exitFace.lineTo(-ew+er,eh);
    exitFace.quadraticCurveTo(-ew,eh,-ew,eh-er);exitFace.lineTo(-ew,-eh+er);
    exitFace.quadraticCurveTo(-ew,-eh,-ew+er,-eh);
    port.absarc(0,pulleyRadius-ey,.151,0,TAU,true);
    exitFace.holes.push(port);
    const exit=mesh(meter,new T.ExtrudeGeometry(exitFace,{depth:.536,bevelEnabled:false,curveSegments:16}),teal,-3.13,ey,0);
    exit.name='meter-cable-exit';exit.rotation.y=HALF;
    // Preserve the helix window at the top of the readout.
    for(const side of [-1,1])
      box(meter,shellX,.753,side*.758,shellWidth-.29,.18,.213,ice,.061);
    box(meter,shellX,1.934,0,shellWidth-.29,.124,1.729,ice,.046);
    const digits=texture(624,160),lcd=surface(digits);
    const readout=group(meter,'reading');
    function updateReading(value){
      const c=digits.image.getContext('2d');
      gradient(c,624,160,[[0,'#133842'],[1,'#0a202a']]);
      print(c,value.toFixed(3),459,86,149,'#adffea',430,'right');
      print(c,'N',543,87,106,'#e7f9ff',116);
      digits.needsUpdate=true;readout.userData.tension=value;
    }
    function marks(sign){
      return surface(texture(1280,218,(c,w,h)=>{
        c.fillStyle='#f2fafc';c.fillRect(0,0,w,h);
        const units=w/7.438;
        for(let i=0;i<=50;i++){
          const x=w*.5+sign*(zero+i*.1*pitch-panelX)*units,major=i%10===0;
          const l=major?87:i%5===0?66:39;
          c.fillStyle=i===50?'#bf4920':'#193b47';c.fillRect(x-(major?5:3),h-l,major?10:6,l);
          if(major)print(c,String(i/10),x,73,120,c.fillStyle,122);
        }
        print(c,'N',w*.5-sign*3.176*units,108,121,'#176b63',145);
      }));
    }
    for(const sign of [-1,1]){
      const side=group(meter,'scale-'+sign);side.rotation.y=sign===1?0:PI;
      face(side,panelX*sign,2.737,.861,7.438,1.267,marks(sign));
      box(side,panelX*sign,-.063,.856,5.192,1.466,.168,ink,.081);
      face(side,panelX*sign,-.06,.943,4.909,1.257,lcd);
      for(const x of [panelX-3.405,panelX+3.405]){
        rod(side,x*sign,-.068,.869,.208,.096,steel,'z');
        box(side,x*sign,-.066,.919,.248,.049,.023,slate).rotation.z=.77;
      }
      box(side,-1.984*sign,0,.648,2.042,.753,.325,deep,.16);
      rod(side,-pulleyRadius*sign,0,.662,.514,.344,teal,'z');
      rod(side,-pulleyRadius*sign,0,.845,.308,.117,steel,'z');
      rod(side,-pulleyRadius*sign,0,.923,.112,.049,ink,'z');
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
    rod(head,0,0,0,.411,.324,orangeDark,'x');rod(head,0,0,0,.434,.206,orange,'x');
    // The scale is on the exposed face at |z|=.861. A conical pointer
    // submerged its base into the instrument cover, and its apex sat
    // .040 cm clear of the graduations: normal oblique views read more
    // than half a 0.1N division away. Keep the real translating hub;
    // bring each solid pointer vane close to the engraved dial instead.
    const vaneShape=new T.Shape();
    vaneShape.moveTo(-.161,-.175);vaneShape.lineTo(.161,-.175);
    vaneShape.lineTo(0,.175);vaneShape.closePath();
    const wedge=own(new T.ExtrudeGeometry(vaneShape,{depth:.012,bevelEnabled:false}));
    for(const side of [-1,1]){
      // Bridge through the existing open spring window, then continue
      // outside the solid housing (including the .8645 cm glazing lip).
      box(head,0,0,side*.58125,.129,.166,.6095,coral,.055);
      box(head,0,.339,side*.885,.114,.804,.024,coral,.009);
      const vane=mesh(head,wedge,coral,0,.806,side*.869);
      vane.rotation.y=side===1?0:PI;vane.name='scale-pointer-vane';
    }
    const lead=rod(meter,0,pulleyRadius,0,.065,1,cable,'x');
    // A wire of constant cross-section. Change pitch, not wire thickness.
    const helixPoints=[],turns=8,rest=zero-anchor;
    for(let i=0;i<=192;i++){
      const u=i/192,a=TAU*turns*u,r=.327*clamp(Math.min(i,192-i)/5,0,1);
      helixPoints.push(new T.Vector3(u*rest,r*Math.cos(a),r*Math.sin(a)));
    }
    const spring=mesh(meter,new T.TubeGeometry(new T.CatmullRomCurve3(helixPoints),192,.061,8),darkMetal,anchor,pulleyRadius,0);
    spring.name='coil';spring.frustumCulled=false;
    const wire=spring.geometry.attributes.position,restWire=wire.array.slice(),uWire=[];
    for(let i=0;i<wire.count;i+=9){
      let x=0;for(let j=0;j<8;j++)x+=wire.getX(i+j);
      uWire.push(clamp(x/(8*rest),0,1));
    }
    // The TubeGeometry repeats its first radial vertex for the UV seam.
    // Join the area-weighted normals of those coincident vertices after
    // the real spring changes length. Keep every wire position and UV.
    const wireNormal=spring.geometry.attributes.normal,wireIndex=spring.geometry.index,
      wireSeamFaces=Array.from({length:uWire.length},()=>[]),
      seamA=new T.Vector3(),seamB=new T.Vector3(),seamC=new T.Vector3(),seamSum=new T.Vector3();
    for(let i=0;i<wireIndex.count;i+=3){
      const face=[wireIndex.getX(i),wireIndex.getX(i+1),wireIndex.getX(i+2)];
      for(const j of face)if(j%9===0||j%9===8)wireSeamFaces[Math.floor(j/9)].push(face);
    }
    function smoothWireSeam(){
      for(let i=0;i<wireSeamFaces.length;i++){
        seamSum.set(0,0,0);
        for(const [a,b,c] of wireSeamFaces[i]){
          seamA.fromBufferAttribute(wire,a);
          seamB.fromBufferAttribute(wire,b).sub(seamA);
          seamC.fromBufferAttribute(wire,c).sub(seamA);
          seamSum.add(seamB.cross(seamC));
        }
        seamSum.normalize();
        for(const j of [9*i,9*i+8])wireNormal.setXYZ(j,seamSum.x,seamSum.y,seamSum.z);
      }
      wireNormal.needsUpdate=true;
    }
    function deflect(force){
      const d=force*pitch,tip=zero+d;
      head.position.x=tip;head.userData={zero,pitch,tension:force};
      lead.scale.y=-pulleyRadius-tip;lead.position.x=(tip-pulleyRadius)*.5;
      for(let i=0;i<wire.count;i++)wire.setX(i,restWire[3*i]+d*uWire[Math.floor(i/9)]);
      wire.needsUpdate=true;spring.geometry.computeVertexNormals();smoothWireSeam();updateReading(force);
    }
    // One visual centimetre per common force scale on all three arrows.
    // Separate parallel indications horizontally in the observer's frame,
    // never rescale short buoyancy vectors to give them a visible minimum.
    const forces=group(neutral,'forces'),forceScale=1.95,forceMaterials=[],forceTags=[];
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
        c.fillStyle='#fff';c.font='bold 71px "Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif';
        c.textAlign='center';c.textBaseline='middle';c.fillText(caption,w/2,h/2+1,169);
      });
      const tag=add(g,new T.Sprite(own(new T.SpriteMaterial({
        map:badge,transparent:true,depthTest:false,depthWrite:false
      }))));
      tag.renderOrder=16;
      forceMaterials.push(mat,tag.material);forceTags.push({g,tag});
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
        const cos=camera.matrixWorld.elements[5],sin=camera.matrixWorld.elements[9];
        // Beyond a pole screen-up is world-down. Keep the offset on the
        // tip's projected side; exactly axial views have no signed projection.
        const face=cos < -1e-12 ? -1 : 1;
        const offset=face*Math.max(0,size*.36-len*Math.abs(cos));
        tag.position.set((lateral||-1)*(.28+size*.57),sign*(len+cos*offset),-sign*sin*offset);
      };
    }
    const showW=vector('weight','#974420','重力',-1,0),
      showT=vector('tension','#135fad','拉力',1,-1),showB=vector('buoyancy','#067264','浮力',1,1);
    function protectWaterReading(pixel){
      const i=gauges.findIndex(g=>g.visible);
      if(i<0)return;
      const gauge=gauges[i],arrow=arrows[i],mark=gauge.children[0];
      gauge.updateWorldMatrix(true,true);forces.updateWorldMatrix(true,true);
      // Work in the actual orthographic camera plane. Protect the needle,
      // adjacent half-centimetre graduations and the nearest major number
      // on its real scale. The number itself is printed about .82 cm high.
      // This never changes the arrow, water plane, force lengths or axes.
      const toEye=p=>(viewSpace?p.applyMatrix4(viewSpace.model.inverse):p).applyMatrix4(camera.matrixWorldInverse),
        bounds=points=>({l:Math.min(...points.map(p=>p.x)),r:Math.max(...points.map(p=>p.x)),
          b:Math.min(...points.map(p=>p.y)),t:Math.max(...points.map(p=>p.y))});
      const major=Math.round(arrow.position.y/2)*2,points=[],
        low=(Math.min(arrow.position.y-.5,major-.5)-mark.position.y)/mark.scale.y,
        high=(Math.max(arrow.position.y+.5,major+.5)-mark.position.y)/mark.scale.y;
      for(const x of [-.5,.5])for(const y of [-.5,.5])
        points.push(toEye(arrow.localToWorld(new T.Vector3(x,y,0))));
      for(const x of [-.5,.5])for(const y of [low,high])
        points.push(toEye(mark.localToWorld(new T.Vector3(x,clamp(y,-.5,.5),0))));
      const target=bounds(points),padding=2.5*pixel;
      const safe={l:target.l-padding,r:target.r+padding,b:target.b-padding,t:target.t+padding};
      const screen={l:camera.left,r:camera.right,b:camera.bottom,t:camera.top};
      const overlaps=(a,b)=>a.l<b.r&&a.r>b.l&&a.b<b.t&&a.t>b.b;
      if(!overlaps(safe,screen))return;
      const rectFor=(tag)=>{const p=toEye(tag.getWorldPosition(new T.Vector3()));
        return {l:p.x-tag.scale.x*.5,r:p.x+tag.scale.x*.5,b:p.y-tag.scale.y*.5,t:p.y+tag.scale.y*.5};};
      const moved=(r,x,y)=>({l:r.l+x,r:r.r+x,b:r.b+y,t:r.t+y});
      const within=r=>r.l>=screen.l+pixel&&r.r<=screen.r-pixel&&r.b>=screen.b+pixel&&r.t<=screen.t-pixel;
      const active=forceTags.filter(({g})=>g.visible).map(x=>({...x,rect:rectFor(x.tag)}));
      for(const item of active){
        if(!overlaps(item.rect,safe))continue;
        const avoid=[safe,...active.filter(x=>x!==item).map(x=>({l:x.rect.l-pixel,r:x.rect.r+pixel,b:x.rect.b-pixel,t:x.rect.t+pixel}))];
        const r=item.rect,xs=[0,screen.l+pixel-r.l,screen.r-pixel-r.r],
          ys=[0,screen.b+pixel-r.b,screen.t-pixel-r.t];
        for(const b of avoid){xs.push(b.l-r.r,b.r-r.l);ys.push(b.b-r.t,b.t-r.b);}
        const axis=toEye(item.g.getWorldPosition(new T.Vector3())).x,direction=item.g.name==='buoyancy'?1:-1;
        let best=null;
        for(const x of xs)for(const y of ys){
          const z=moved(r,x,y);
          if(!within(z)||avoid.some(b=>overlaps(z,b)))continue;
          // Keep the badge near its own force and prefer its existing side.
          const cross=((z.l+z.r)*.5-axis)*direction<0?item.tag.scale.x**2:0;
          const cost=x*x+y*y+cross;
          if(!best||cost<best.cost)best={x,y,cost,rect:z};
        }
        if(!best)continue; // Do not force a label off-screen at an extreme crop.
        const delta=new T.Vector3(best.x,best.y,0).applyQuaternion(camera.quaternion);
        if(viewSpace)delta.applyMatrix3(new T.Matrix3().setFromMatrix4(viewSpace.model.matrix));
        const world=item.tag.getWorldPosition(new T.Vector3()).add(delta);
        item.tag.position.copy(item.tag.parent.worldToLocal(world));
        item.tag.updateWorldMatrix(true,false);item.rect=best.rect;
      }
    }
    // Behind an opaque meter or sheave, the hidden grip must not catch a
    // drag, even if it lies within the touch margin. Preserve the source's
    // actual triangle ranges when the render meshes are batched by finish.
    const instrumentSolids=new Set(),solidInstrumentFaces=new WeakMap();
    for(const g of [meter,sheave])g.traverse(o=>{if(o.isMesh&&!o.material.transparent)instrumentSolids.add(o);});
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
        const solidFaces=[];
        for(const part of items){
          if(instrumentSolids.delete(part))
            solidFaces.push([k/3,(k+part.geometry.index.count)/3]);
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
        const merged=mesh(g,geo,material);
        if(solidFaces.length){instrumentSolids.add(merged);solidInstrumentFaces.set(merged,solidFaces);}
      }
    }
    batch(deck,[plate]);batch(stand);batch(tank,[water]);batch(grip);batch(lift,[grip,lead,head,spring]);
    const deckSolids=[],forceSight=new T.Raycaster(),forceOrigin=new T.Vector3(),forceView=new T.Vector3();
    deck.updateWorldMatrix(true,true);
    deck.traverse(o=>{if(o.isMesh&&!o.material.transparent)deckSolids.push(o);});
    function depthTestForceGuides(){
      // Regular measurement views keep their deliberately legible overlay.
      // From below, stop painting that overlay on the underside of the
      // bench when the sample's reference point is actually behind it.
      camera.getWorldDirection(forceView).negate();
      if(forceView.y>=0)return false;
      if(viewSpace)forceView.transformDirection(viewSpace.model.matrix);
      forceSight.set(block.getWorldPosition(forceOrigin),forceView);
      return forceSight.intersectObjects(deckSolids,false).length>0;
    }
    // Presses pass through clear glass and liquid, never the vessel's actual
    // solid metal rim or posts. Cache only rigid opaque parts; no large
    // per-pixel pick volume that would also cover the adjacent glass.
    const liftForeground=[block,...deckSolids];
    tank.traverse(o=>{if(o.isMesh&&!o.material.transparent)liftForeground.push(o);});
    const instrumentPickTargets=[...instrumentSolids];
    let width=1,height=1,dead=false,framed=false,locked=null,previous=null;
    const tmp=new T.Vector3(),cursor=new T.Vector2(),cast=new T.Raycaster();
    const rect=()=>legacyRect?.()||{left:0,top:0,width,height};
    function project(x,y,z){
      tmp.set(x,y,z).project(camera);
      return [(tmp.x+1)*width*.5,(1-tmp.y)*height*.5];
    }
    function handlePosition(){return [mast,lift.position.y,0];}
    function rail(){
      const r=rect();if(!framed||dead||!(r.width>0&&r.height>0))return null;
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
    function pick(x,y){
      if(!Number.isFinite(x)||!Number.isFinite(y)||!rail())return null;
      const r=rect();cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      cast.setFromCamera(cursor,camera);
      const knob=cast.intersectObject(grip,true)[0];
      if(!knob){
        const p=project(...handlePosition()),tol=Math.max(21,1.52*r.height/(camera.top-camera.bottom));
        if(Math.hypot(x-r.left-p[0]*r.width/width,y-r.top-p[1]*r.height/height)>tol)return null;
      }
      // The touch margin belongs to the grip plane, not the foreground
      // block or solid deck. A block behind the grip must not mask it.
      const depth=knob?.distance??tmp.setFromMatrixPosition(grip.matrixWorld).sub(cast.ray.origin).dot(cast.ray.direction);
      if(cast.intersectObjects(liftForeground,false)[0]?.distance<depth)return null;
      if(cast.intersectObjects(instrumentPickTargets,false).some(hit=>{
        if(hit.distance>=depth-1e-5)return false;
        const ranges=solidInstrumentFaces.get(hit.object);
        return !ranges||ranges.some(([a,b])=>a<=hit.faceIndex&&hit.faceIndex<b);
      }))return null;
      return 'lift';
    }
    function pickInstrument(x,y){
      if(dead||!framed||![x,y].every(Number.isFinite))return null;
      const r=rect();if(!saneRect(r))return null;
      cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      cast.setFromCamera(cursor,camera);
      const scene=sceneOf(parent),solids=[];
      if(!scene)return null;
      scene.traverseVisible(o=>{if(o.isMesh&&[].concat(o.material||[]).some(opaque))solids.push(o);});
      // No invisible hitbox, projected rectangle or new gauge. Reuse
      // the original real meter/sheave triangle attribution after batch.
      const hit=cast.intersectObjects(solids,false).find(h=>shown(h.object)&&opaque(hitMaterial(h)));
      if(!hit||Math.abs(hit.point.clone().project(camera).z)>1||!instrumentSolids.has(hit.object))return null;
      const ranges=solidInstrumentFaces.get(hit.object);
      if(ranges&&!ranges.some(([a,b])=>a<=hit.faceIndex&&hit.faceIndex<b))return null;
      return camera.position.z<0?'rear':'front';
    }
    function frameLegacy(activeCamera,rig,view,w,h){
      camera=activeCamera;viewSpace=null;width=w;height=h;
      const side=view==='side',azimuth=side?0:finite(rig?.azimuth,331),
        elevation=side?0:finite(rig?.elevation,25),zoom=side?1:clamp(finite(rig?.zoom,1),.72,3.2),
        close=!side&&rig?.focusMeter===true;
      // Only the explicit close view follows the same moving meter.
      // The original whole-sweep framing below is left unchanged.
      const target=close?[-5.31,lift.position.y+1.06,0]:[-3.54,11.66,0],ratio=width/height;
      const shot=orbit.pose({azimuth,elevation},target,72),look=orbit.angles({azimuth,elevation});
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
      if(close)bound(-10.72,.1,lift.position.y-1.46,lift.position.y+3.58,-.96,.96);
      else{
        bound(-15.12,8.04,-1.54,.87,-7.37,7.37);bound(-6.28,6.28,0,12.15,-6.28,6.28);
        bound(-14.04,-10.2,0,25.6,-1.84,1.84);bound(-10.72,.1,12.34,26.38,-.96,.96);
        bound(-2,2,3,17,-2.5,2.5);
      }
      const span=Math.max((right-left+1.92)/ratio,top-bottom+1.82)*.5/zoom;
      const u=(left+right)*.5,v=(bottom+top)*.5;
      camera.left=u-span*ratio;camera.right=u+span*ratio;camera.top=v+span;camera.bottom=v-span;
      camera.updateProjectionMatrix();
      baseShade.visible=look.elevation>0;
      const nearest=((Math.round(look.azimuth/90)%4)+4)%4;
      for(let k=0;k<4;k++)gauges[k].visible=nearest===k&&Math.abs(look.elevation)<82;
      forces.rotation.y=azimuth*PI/180;
      framed=true;
      return 2*span/height;
    }
    function applyPhysical(q){
      if(!previous||previous.mass!==q.mass)stampMass(q.mass);
      if(!previous||previous.density!==q.density)density(q.density);
      if(!previous||previous.tension!==q.tension)deflect(q.tension);
      previous={mass:q.mass,density:q.density,tension:q.tension};
      block.position.y=suspension.position.y=forces.position.y=q.bottom+2;
      block.userData={bottom:q.bottom,mass:q.mass,immersed:q.immersed,mode:q.mode,volume:q.volume};
      wet.value=q.waterline-q.bottom;liquid.value=clamp((q.density-1000)/120,0,1);
      lift.position.y=q.bottom+liftHeight;water.scale.y=level.position.y=q.waterline;setWaterCap(q);
      water.userData.waterline=q.waterline;water.userData.density=q.density;
      for(const mark of arrows)mark.position.y=q.waterline;
      sampleShade.material.opacity=.43-.026*q.bottom;
      sampleShade.scale.x=(specimenKey==='round'?6.23:5.6)+.42*q.bottom;sampleShade.scale.y=(specimenKey==='round'?6.23:6.86)+.42*q.bottom;
    }
    function paintForces(q,pixel,vectors){
      forces.visible=!!vectors;
      if(vectors){
        showW(q.weight,pixel);showT(q.tension,pixel);showB(q.buoyancy,pixel);
        const occluded=depthTestForceGuides();
        for(const material of forceMaterials)material.depthTest=occluded;
        if(!occluded)protectWaterReading(pixel);
      }
    }
    // The physical root and optional force overlay become siblings of
    // the caller's original scene/room node only after neutral construction.
    attached=[apparatus,forces];parent.add(...attached);
    // The shared API is geometry-only. A Walk owner must still bind the
    // ticket to its own successful, visible draw before granting input or
    // publishing an observation. No scene, renderer, canvas or timer is
    // created or owned by this model. All scientific lengths remain cm.
    let sharedFrame=null,sharedGrip=null;
    const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
    const shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
    const sceneOf=o=>{for(let p=o;p;p=p.parent)if(p.isScene)return p;return null;};
    const saneRect=r=>r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>1&&r.height>1;
    const rectValues=r=>[r.left,r.top,r.width,r.height];
    function checkedSolution(q){
      if(!q||typeof core?.solve!=='function'||![q.bottom,q.mass,q.density].every(Number.isFinite))return null;
      const exact=core.solve({bottom:q.bottom,mass:q.mass,density:q.density});
      return Object.keys(exact).every(k=>exact[k]===q[k])?Object.freeze({...exact}):null;
    }
    function mounted(){
      return !dead&&apparatus.parent===parent&&forces.parent===parent&&shown(apparatus)&&
        apparatus.position.lengthSq()===0&&apparatus.quaternion.x===0&&apparatus.quaternion.y===0&&
        apparatus.quaternion.z===0&&apparatus.quaternion.w===1&&apparatus.scale.x===1&&apparatus.scale.y===1&&apparatus.scale.z===1&&
        forces.position.x===0&&forces.position.z===0&&forces.rotation.x===0&&forces.rotation.z===0&&
        forces.scale.x===1&&forces.scale.y===1&&forces.scale.z===1&&apparatus.matrixAutoUpdate===true&&forces.matrixAutoUpdate===true;
    }
    function uniformFrame(){
      parent.updateWorldMatrix(true,false);
      const matrix=parent.matrixWorld.clone(),p=new T.Vector3(),rot=new T.Quaternion(),s=new T.Vector3();
      if(!matrix.elements.every(Number.isFinite)||matrix.determinant()<=0)return null;
      matrix.decompose(p,rot,s);
      if(!Number.isFinite(s.x)||s.x<=0||Math.abs(s.y-s.x)>s.x*1e-8||Math.abs(s.z-s.x)>s.x*1e-8)return null;
      const check=new T.Matrix4().compose(p,rot,s);
      if(matrix.elements.some((v,i)=>Math.abs(v-check.elements[i])>1e-8*Math.max(1,Math.abs(v))))return null;
      return {matrix,inverse:matrix.clone().invert(),scale:s.x,rot};
    }
    function cameraFrame(external,r){
      if(!mounted()||!sceneOf(parent)||!saneRect(r)||!(external?.isOrthographicCamera||external?.isPerspectiveCamera)||
        !Number.isFinite(external.near)||!Number.isFinite(external.far)||external.near<=0||external.far<=external.near)return null;
      const space=uniformFrame();if(!space)return null;
      external.updateWorldMatrix(true,false);
      const world=external.matrixWorld.clone(),lens=external.projectionMatrix.clone();
      if(!world.elements.every(Number.isFinite)||!lens.elements.every(Number.isFinite)||world.determinant()<=0||lens.determinant()===0)return null;
      const cp=new T.Vector3(),cq=new T.Quaternion(),cs=new T.Vector3();
      world.decompose(cp,cq,cs);
      const orthogonal=new T.Matrix4().compose(cp,cq,cs);
      if(cs.toArray().some(v=>Math.abs(v-1)>1e-8)||world.elements.some((v,i)=>
        Math.abs(v-orthogonal.elements[i])>1e-8*Math.max(1,Math.abs(v))))return null;
      const relation=space.inverse.clone().multiply(world),pos=new T.Vector3(),rotation=new T.Quaternion(),sz=new T.Vector3();
      relation.decompose(pos,rotation,sz);
      const direction=new T.Vector3(0,0,1).applyQuaternion(rotation).normalize(),
        yaw=Math.atan2(direction.x,direction.z),elevation=Math.asin(clamp(direction.y,-1,1));
      const e=lens.elements;
      // A normal perspective view can expose the true water and spring
      // instruments and real grip. Camera-plane force badges use only the
      // settled orthographic optics (not a hybrid approach projection).
      const ortho=external.isOrthographicCamera&&e[0]>0&&e[5]>0&&
        [1,2,3,4,6,7,8,9,11].every(k=>Math.abs(e[k])<1e-12)&&Math.abs(e[15]-1)<1e-12;
      const perspective=external.isPerspectiveCamera&&e[0]>0&&e[5]>0&&
        [1,2,3,4,6,7,12,13,15].every(k=>Math.abs(e[k])<1e-12)&&Math.abs(e[11]+1)<1e-12;
      if(!ortho&&!perspective)return null;
      let local=null;
      if(ortho){
        const a=space.scale,left=(-1-e[12])/e[0]/a,right=(1-e[12])/e[0]/a,
          bottom=(-1-e[13])/e[5]/a,top=(1-e[13])/e[5]/a;
        local=new T.OrthographicCamera(left,right,top,bottom,external.near/a,external.far/a);
        local.position.copy(pos);local.quaternion.copy(rotation);local.updateMatrixWorld(true);
      }
      return {external,rect:Object.freeze({left:r.left,top:r.top,width:r.width,height:r.height}),
        model:space,world,lens,local,yaw,elevation};
    }
    function unchanged(a,b){
      return !!a&&!!b&&a.external===b.external&&equal(rectValues(a.rect),rectValues(b.rect))&&
        equal(a.model.matrix.elements,b.model.matrix.elements)&&equal(a.world.elements,b.world.elements)&&equal(a.lens.elements,b.lens.elements);
    }
    function physicalMatches(q){
      return q&&(!specimenShapes||(block.geometry===(specimenKey==='round'?roundGeo:rectangularGeo)&&
        block.material===(specimenKey==='round'?roundMat:rectangularMat)&&level.material===(specimenKey==='round'?roundCap:cap)&&
        rectangleLabels.every(o=>o.visible===(specimenKey==='rectangular'))&&roundLabels.every(o=>o.visible===(specimenKey==='round'))))&&
        block.userData.bottom===q.bottom&&block.userData.mass===q.mass&&block.userData.immersed===q.immersed&&
        block.userData.volume===q.volume&&block.position.y===q.bottom+2&&lift.position.y===q.bottom+liftHeight&&
        readout.userData.tension===q.tension&&level.position.y===q.waterline&&water.userData.density===q.density&&water.userData.waterline===q.waterline;
    }
    // Pointer moves need only exact live matrices, not another local camera
    // allocation or decomposition. A prepared lens can be reused when its
    // real projection, viewport and uniform parent have not changed.
    function liveView(view,external,r){
      if(!view||external!==view.external||!mounted()||!sceneOf(parent)||!saneRect(r)||!equal(rectValues(r),rectValues(view.rect)))return false;
      parent.updateWorldMatrix(true,false);external.updateWorldMatrix(true,false);
      return equal(view.model.matrix.elements,parent.matrixWorld.elements)&&
        equal(view.world.elements,external.matrixWorld.elements)&&equal(view.lens.elements,external.projectionMatrix.elements);
    }
    function liveFrame(ticket,currentRect=ticket?.rect){
      return !!sharedFrame&&sharedFrame.ticket===ticket&&sharedFrame.specimen===specimenKey&&physicalMatches(ticket.solution)&&liveView(sharedFrame.view,ticket.camera,currentRect);
    }
    function retireSharedView(){sharedFrame=null;sharedGrip=null;viewSpace=null;forces.visible=false;}
    // Owner-authorized geometry only. Never change the accepted science
    // state; reject a stale or different q. The mounted host must bind
    // this provisional shape to its own next actual renderer submission
    // (and roll it back if cancelled or not fully presented).
    function setSpecimenShape(next,q){
      const actual=checkedSolution(q);
      if(!specimenShapes||!['rectangular','round'].includes(next)||!mounted()||!actual||!physicalMatches(actual))return false;
      if(next===specimenKey)return true;
      retireSharedView();specimenKey=next;
      const round=next==='round';
      block.geometry=round?roundGeo:rectangularGeo;block.material=round?roundMat:rectangularMat;
      level.material=round?roundCap:cap;
      for(const o of rectangleLabels)o.visible=!round;
      for(const o of roundLabels)o.visible=round;
      applyPhysical(actual);apparatus.updateWorldMatrix(true,true);forces.updateWorldMatrix(true,true);
      return physicalMatches(actual);
    }
    function applySharedSolution(q){
      const actual=checkedSolution(q);
      retireSharedView();if(!mounted()||!actual)return false;
      applyPhysical(actual);baseShade.visible=false;forces.visible=false;
      apparatus.updateWorldMatrix(true,true);forces.updateWorldMatrix(true,true);
      return true;
    }
    function prepareShared(q,external,r,{vectors=false,grip=null}={}){
      const actual=checkedSolution(q),last=sharedFrame?.view,view=liveView(last,external,r)?last:cameraFrame(external,r);
      if(!actual||!view||vectors&&!view.local){retireSharedView();return null;}
      if(sharedGrip&&!(grip===sharedGrip.token&&unchanged(sharedGrip.view,view)&&
        actual.mass===sharedGrip.mass&&actual.density===sharedGrip.density))sharedGrip=null;
      sharedFrame=null;applyPhysical(actual);
      camera=view.local;viewSpace=view; // local optical math only; no camera draw owns the scene.
      baseShade.visible=false;
      const nearest=((Math.round(view.yaw/PI*2)%4)+4)%4;
      for(let k=0;k<4;k++)gauges[k].visible=nearest===k&&Math.abs(view.elevation*180/PI)<82;
      forces.rotation.y=view.yaw;
      apparatus.updateWorldMatrix(true,true);forces.updateWorldMatrix(true,true);
      paintForces(actual,view.local?(view.local.top-view.local.bottom)/view.rect.height:0,!!vectors);
      apparatus.updateWorldMatrix(true,true);forces.updateWorldMatrix(true,true);
      const ticket=Object.freeze({solution:actual,rect:view.rect,camera:external,vectors:!!vectors});
      sharedFrame={ticket,view,specimen:specimenKey};return ticket;
    }
    function projectedShared(view,x,y,z){
      const v=new T.Vector3(x,y,z).applyMatrix4(view.model.matrix).project(view.external),r=view.rect;
      if(![v.x,v.y,v.z].every(Number.isFinite))return null;
      return Object.freeze({x:r.left+(v.x+1)*r.width*.5,y:r.top+(1-v.y)*r.height*.5,
        z:v.z,visible:Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&Math.abs(v.z)<=1});
    }
    function projectShared(ticket,x,y,z){
      return [x,y,z].every(Number.isFinite)&&liveFrame(ticket)?projectedShared(sharedFrame.view,x,y,z):null;
    }
    function hitMaterial(hit){
      const m=hit.object.material;return Array.isArray(m)?m[hit.face?.materialIndex??0]:m;
    }
    function opaque(m){return m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false&&(m.opacity??1)>.999;}
    function outsideOpaque(roots,distance,epsilon){
      const visited=new Set();
      for(const root of roots){
        if(!root?.isObject3D||!shown(root))continue;
        root.updateWorldMatrix(true,true);
        const scan=o=>{
          if(visited.has(o)||o===apparatus||o===forces||o.visible===false)return false;
          visited.add(o);
          if(o.isMesh&&[].concat(o.material||[]).some(opaque)&&cast.intersectObject(o,false).some(h=>h.distance<distance-epsilon&&opaque(hitMaterial(h))))return true;
          return o.children.some(scan);
        };
        if(scan(root))return true;
      }
      return false;
    }
    function sharedHit(ticket,x,y,opaqueRoots,currentRect){
      if(!saneRect(currentRect)||!liveFrame(ticket,currentRect)||![x,y].every(Number.isFinite)||!Array.isArray(opaqueRoots)||!opaqueRoots.includes(sceneOf(parent)))return null;
      const view=sharedFrame.view,r=view.rect;
      cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      cast.setFromCamera(cursor,view.external);
      // In a shared room require a real visible grip triangle. The larger
      // legacy touch margin is deliberately not an invisible room hitbox.
      const hit=cast.intersectObject(grip,true).find(h=>shown(h.object));
      if(!hit)return null;
      const projected=hit.point.clone().project(view.external);
      if(Math.abs(projected.z)>1)return null;
      const depth=hit.distance,epsilon=1e-5*view.model.scale;
      if(cast.intersectObjects(liftForeground,false).some(h=>h.distance<depth-epsilon&&shown(h.object)))return null;
      if(cast.intersectObjects(instrumentPickTargets,false).some(h=>{
        if(h.distance>=depth-epsilon||!shown(h.object))return false;
        const ranges=solidInstrumentFaces.get(h.object);
        return !ranges||ranges.some(([a,b])=>a<=h.faceIndex&&h.faceIndex<b);
      }))return null;
      if(outsideOpaque(opaqueRoots,depth,epsilon))return null;
      return hit;
    }
    function pickShared(ticket,x,y,opaqueRoots,currentRect){return sharedHit(ticket,x,y,opaqueRoots,currentRect)?'lift':null;}
    function beginSharedGrip(ticket,x,y,opaqueRoots,currentRect){
      if(sharedGrip||!sharedHit(ticket,x,y,opaqueRoots,currentRect))return null;
      const view=sharedFrame.view,rect=view.rect,origin=handlePosition(),p=projectedShared(view,...origin),
        n=projectedShared(view,origin[0],origin[1]+1,origin[2]);
      if(!p||!n)return null;
      const dx=n.x-p.x,dy=n.y-p.y,size=Math.hypot(dx,dy);
      if(size<2)return null; // real screen axis is indeterminate at a pole.
      const transform=new T.Matrix4().multiplyMatrices(view.lens,view.world.clone().invert()).multiply(view.model.matrix),
        a=new T.Vector4(origin[0],origin[1],origin[2],1).applyMatrix4(transform),b=new T.Vector4(0,1,0,0).applyMatrix4(transform);
      if(![...a.toArray(),...b.toArray()].every(Number.isFinite)||Math.abs(a.w)<1e-12)return null;
      const token=Object.freeze({action:'lift'});
      sharedGrip={token,view,mass:ticket.solution.mass,density:ticket.solution.density,x,y,p,ux:dx/size,uy:dy/size,a,b,
        useX:Math.abs(dx)/rect.width>=Math.abs(dy)/rect.height};
      return token;
    }
    function sharedGripDelta(token,x,y,currentRect){
      const g=sharedGrip;
      if(!saneRect(currentRect)||!g||g.token!==token||!sharedFrame||!liveFrame(sharedFrame.ticket,currentRect)||!unchanged(g.view,sharedFrame.view)||![x,y].every(Number.isFinite))return null;
      const {a,b,view,p,ux,uy}=g,r=view.rect,d=(x-g.x)*ux+(y-g.y)*uy,
        nx=2*(p.x+ux*d-r.left)/r.width-1,ny=1-2*(p.y+uy*d-r.top)/r.height;
      const u=g.useX?nx:ny,ca=g.useX?a.x:a.y,cb=g.useX?b.x:b.y,den=u*b.w-cb;
      if(Math.abs(den)<1e-12)return null;
      const cm=(ca-u*a.w)/den;
      return Number.isFinite(cm)&&Math.abs(a.w+cm*b.w)>1e-12&&Math.sign(a.w+cm*b.w)===Math.sign(a.w)?cm:null;
    }
    function endSharedGrip(token){
      if(!sharedGrip||sharedGrip.token!==token)return false;
      sharedGrip=null;return true;
    }
    function dispose(){
      if(dead)return false;dead=true;locked=null;previous=null;retireSharedView();
      apparatus.removeFromParent();forces.removeFromParent();owned.forEach(a=>a.dispose());owned.clear();return true;
    }
    const sharedAPI={root:apparatus,forceOverlay:forces,applySolution:applySharedSolution,
      prepareShared,projectShared,pickShared,beginSharedGrip,sharedGripDelta,endSharedGrip,retireSharedView,dispose};
    if(specimenShapes){
      sharedAPI.setSpecimenShape=setSpecimenShape;
      Object.defineProperty(sharedAPI,'specimenShape',{enumerable:true,get:()=>specimenKey});
      sharedAPI.specimenWitnesses=()=>Object.freeze({shape:specimenKey,body:block,waterCap:level,
        massLabels:Object.freeze(specimenKey==='round'?[...roundLabels]:rectangleLabels.map(g=>g.children[0]))});
    }
    const shared=Object.freeze(sharedAPI);
    return {shared,applyPhysical,frameLegacy,paintForces,pick,pickInstrument,project,handlePosition,verticalDelta,
      beginDrag(){locked=rail();},endDrag(){locked=null;},matches(q){return physicalMatches(q);},dispose};
    }catch(_){
      for(const object of attached)object.removeFromParent();
      for(const object of owned)try{object.dispose();}catch(_){}
      owned.clear();return null;
    }
  }
  function buildApparatus(T,parent,{document=root.document,maxAnisotropy=1,core=root.BuoyancyCore,specimenShapes=false}={}){
    if(typeof core?.solve!=='function')return null;
    return buildModel(T,parent,{document,maxAnisotropy,core,specimenShapes:specimenShapes===true})?.shared??null;
  }
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}
    catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf3f9fb,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,160);
    const originalBackground=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 44% 34%,#ffffff 3%,#eef8fa 51%,#deebf1 100%)';
    // Lighting and framebuffer remain standalone view concerns, exactly
    // as in the original, and are never created by buildApparatus.
    scene.add(new T.HemisphereLight(0xf5fcff,0xc1d3df,1.69));
    const warm=new T.DirectionalLight(0xfff7ee,1.92),cool=new T.DirectionalLight(0xc4e8ff,1.20);
    warm.position.set(-5,9,7);cool.position.set(4,6,-5);scene.add(warm,cool);
    const kit=buildModel(T,scene,{document:root.document,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,
      legacyRect:()=>canvas.getBoundingClientRect?.(),legacyCamera:camera,core:root.BuoyancyCore,specimenShapes:true});
    if(!kit){renderer.dispose();if(canvas.style)canvas.style.background=originalBackground;return null;}
    let width=1,height=1,dpr=0,dead=false,presented=null;
    const rect=()=>canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
    function render({solution:q,camera:rig,view='orbit',vectors=false,shape='rectangular'}={},verifyShape=false){
      presented=null;
      if(dead||!q||shape!==kit.shared.specimenShape)return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      // Limit the first (and later) framebuffer to a modest pixel budget; keep
      // every physical mesh, material, tick and ray test at original fidelity.
      const pr=Math.min(w>1050?1.5:2,root.devicePixelRatio||1,Math.max(1,Math.sqrt(1100000/(w*h))));
      if(w!==width||h!==height||pr!==dpr){
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(width,height,false);
      }
      kit.applyPhysical(q);
      const pixel=kit.frameLegacy(camera,rig,view,width,height);
      kit.paintForces(q,pixel,vectors);
      if(!verifyShape){renderer.render(scene,camera);return true;}
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      const witnesses=kit.shared.specimenWitnesses(),label=witnesses.massLabels.find(visiblePart),
        digits=[];kit.shared.root.traverse(o=>{const im=o.material?.map?.image;if(o.isMesh&&im?.width===624&&im?.height===160)digits.push(o);});
      const gauge=digits.find(visiblePart);
      if(witnesses.shape!==shape||!label||!gauge||!visiblePart(witnesses.body)||!visiblePart(witnesses.waterCap))return false;
      const proof=watchShapeDraw([witnesses.body,witnesses.waterCap,label,gauge]);
      if(!proof)return false;
      try{renderer.render(scene,camera);}finally{proof.restore();}
      return !root.document?.hidden&&!canvas.hidden&&proof.valid()&&visiblePart(witnesses.body)&&visiblePart(witnesses.waterCap)&&visiblePart(label)&&visiblePart(gauge);
    }
    // A restored notification by itself does not imply a usable 3D bench.
    // Require a real, nonempty draw to this canvas and screen, in the same
    // dimensions, before replacing the working SVG. A cropped block may be
    // legitimately out of view, so do not require a particular mesh hit.
    function inspect(){
      if(dead)return null;
      const gl=renderer.getContext?.(),state=renderer.info?.render,r=rect();
      if(gl?.canvas!==canvas||renderer.domElement!==canvas||gl.isContextLost?.()!==false||
         renderer.getRenderTarget?.()!==null||renderer.info?.autoReset!==true||
         ![state?.frame,state?.calls].every(Number.isSafeInteger)||!Number.isFinite(state?.triangles)||state.triangles<0||
         ![r.left,r.top,r.width,r.height,canvas.clientWidth,canvas.clientHeight].every(Number.isFinite)||
         Math.min(r.width,r.height,canvas.clientWidth,canvas.clientHeight)<=1)return null;
      return {gl,state,frame:state.frame,calls:state.calls,triangles:state.triangles,
        rect:[r.left,r.top,r.width,r.height,canvas.clientWidth,canvas.clientHeight]};
    }
    function bufferMatches(a){
      return canvas.width>1&&canvas.height>1&&a.gl.drawingBufferWidth===canvas.width&&a.gl.drawingBufferHeight===canvas.height;
    }
    function canSubmit(){const ok=!!inspect();if(!ok)presented=null;return ok;}
    const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
    function visiblePart(o){
      if(!o?.isMesh||!visible(o)||o.material?.visible===false||o.material?.colorWrite===false||!o.layers.test(camera.layers))return false;
      const r=rect(),a=o.geometry?.attributes.position,k=o.geometry?.index,n=k?.count??a?.count??0,
        start=o.geometry?.drawRange.start??0,end=Math.min(n,start+(o.geometry?.drawRange.count??n)),ray=new T.Raycaster(),
        solids=[],inFrame=v=>Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<.999;
      scene.traverseVisible(m=>{const z=m.material;if(m.isMesh&&z?.visible!==false&&!z?.transparent&&z?.depthWrite!==false&&z?.colorWrite!==false&&(z?.opacity??1)>.999)solids.push(m);});
      for(let i=start;i+2<end;i+=3*Math.max(1,Math.floor((end-start)/72))){
        const p=new T.Vector3();
        for(let j=0;j<3;j++)p.add(new T.Vector3().fromBufferAttribute(a,k?k.getX(i+j):i+j));
        o.localToWorld(p.multiplyScalar(1/3));const v=p.clone().project(camera);
        if(!inFrame(v))continue;
        const x=r.left+r.width*(v.x+1)/2,y=r.top+r.height*(1-v.y)/2;
        if(root.document?.elementFromPoint?.(x,y)!==canvas)continue;
        ray.setFromCamera(v,camera);const d=p.clone().sub(ray.ray.origin).dot(ray.ray.direction);
        ray.far=d+.0002;
        if(ray.intersectObject(o,false).some(h=>Math.abs(h.distance-d)<.0002)&&
           !ray.intersectObjects(solids,false).some(h=>h.distance<d-.0002))return true;
      }
      return false;
    }
    // Standalone counterpart of the donor hall's native primitive receipt.
    // Observe the actual body, water face, mass mark and meter.
    function watchShapeDraw(parts){
      const old=inspect(),gl=old?.gl,targets=new Map(),seen=new Set(),saved=[],eye=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone();
      if(!old||!bufferMatches(old)||root.document?.hidden||canvas.hidden||renderer.getScissorTest?.()!==false)return null;
      let active=null,bad=false,closed=false;
      for(const o of new Set(parts)){
        const g=o.geometry,m=o.material,pos=g.attributes.position,idx=g.index,n=idx?.count??pos.count,
          start=g.drawRange.start,count=Math.min(n-start,g.drawRange.count);
        if(!o.isMesh||!visible(o)||o.isInstancedMesh||Array.isArray(m)||m.visible===false||m.colorWrite===false||m.opacity<=0||
          !Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(count)||count<3||count%3)return null;
        targets.set(o,{g,m,pos,idx,version:pos.version,iv:idx?.version,array:pos.array,ia:idx?.array,start,count,matrix:o.matrixWorld.clone(),ink:[m.map,m.map?.version,m.opacity,m.side,m.transparent]});
      }
      const frame=()=>renderer.info.render,present=()=>frame().frame===old.frame+1&&renderer.getContext()===gl&&gl.canvas===canvas&&
        !root.document?.hidden&&!canvas.hidden&&gl.isContextLost()===false&&renderer.getRenderTarget()===null&&renderer.getScissorTest()===false&&
        gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isEnabled(gl.SCISSOR_TEST)&&eye.equals(camera.matrixWorld)&&lens.equals(camera.projectionMatrix),
        colour=()=>{try{const m=Array.from(gl.getParameter(gl.COLOR_WRITEMASK)),v=Array.from(gl.getParameter(gl.VIEWPORT));
          return m.length===4&&m.every(x=>x===true)&&v.length===4&&v.every((x,i)=>x===[0,0,gl.drawingBufferWidth,gl.drawingBufferHeight][i]);}catch(_){return false;}},
        correct=(o,t)=>o.geometry===t.g&&o.material===t.m&&o.matrixWorld.equals(t.matrix)&&visible(o)&&
          t.g.attributes.position===t.pos&&t.pos.version===t.version&&t.pos.array===t.array&&t.g.index===t.idx&&
          t.idx?.version===t.iv&&t.idx?.array===t.ia&&t.g.drawRange.start===t.start&&
          Math.min((t.idx?.count??t.pos.count)-t.start,t.g.drawRange.count)===t.count&&t.m.visible!==false&&t.m.colorWrite!==false&&t.m.opacity>0&&t.ink.every((v,i)=>v===[t.m.map,t.m.map?.version,t.m.opacity,t.m.side,t.m.transparent][i]);
      function borrow(o,key,make){const d=Object.getOwnPropertyDescriptor(o,key),old=o[key];if(typeof old!=='function'||d&&!('value' in d))throw Error('shape witness');
        const wrap=make(old);if(!Reflect.defineProperty(o,key,d?{...d,value:wrap}:{value:wrap,writable:true,configurable:true}))throw Error('shape witness');saved.push({o,key,d,wrap});}
      function restore(){if(closed)return !bad;closed=true;for(const {o,key,d,wrap} of saved.reverse()){if(o[key]!==wrap)bad=true;
        if(!(d?Reflect.defineProperty(o,key,d):Reflect.deleteProperty(o,key)))bad=true;}return !bad;}
      try{
        for(const k of ['drawArrays','drawElements'])borrow(gl,k,fn=>function(...args){
          const a=active;if(a){a.calls++;const t=a.t,i=t.idx,ty=i&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[i.array.BYTES_PER_ELEMENT]);
            if(this!==gl||!present()||!colour()||args[0]!==gl.TRIANGLES||!correct(a.o,t)||
              (i?k!=='drawElements'||args.length!==4||args[1]!==t.count||args[2]!==ty||args[3]!==t.start*i.array.BYTES_PER_ELEMENT:
                 k!=='drawArrays'||args.length!==3||args[1]!==t.start||args[2]!==t.count))a.ok=false;}
          const result=Reflect.apply(fn,this,args);if(a)a.done++;return result;
        });
        borrow(renderer,'renderBufferDirect',fn=>function(cam,world,g,m,o,group){
          const t=targets.get(o);if(!t)return Reflect.apply(fn,this,arguments);
          if(active||this!==renderer||cam!==camera||world!==scene||g!==t.g||m!==t.m||group||!correct(o,t)||!present()){bad=true;return Reflect.apply(fn,this,arguments);}
          const a={o,t,calls:0,done:0,ok:true},f=frame(),tri=f.triangles,calls=f.calls;active=a;
          try{return Reflect.apply(fn,this,arguments);}finally{active=null;const now=frame();
            if(a.ok&&a.calls===1&&a.done===1&&present()&&now.calls===calls+1&&now.triangles===tri+t.count/3&&correct(o,t))seen.add(o);else bad=true;}
        });
      }catch(_){restore();return null;}
      return {restore,valid:()=>closed&&!bad&&seen.size===targets.size&&[...targets].every(([o,t])=>correct(o,t))};
    }
    function drawRestored(model,verifyShape=false){
      presented=null;
      if(dead||!model?.solution)return false;
      const before=inspect();if(!before)return false;
      if(render(model,verifyShape)!==true)return false;
      const after=inspect();
      if(!(after&&after.gl===before.gl&&after.state===before.state&&after.frame===before.frame+1&&
        after.calls>0&&after.triangles>0&&before.rect.every((n,i)=>n===after.rect[i])&&
        bufferMatches(after)&&kit.matches(model.solution)&&(model.shape??'rectangular')===kit.shared.specimenShape))return false;
      presented={after,solution:model.solution,rig:model.camera,view:model.view??'orbit',vectors:!!model.vectors,shape:kit.shared.specimenShape,
        width:canvas.width,height:canvas.height,pixelRatio:root.devicePixelRatio||1};
      return true;
    }
    function hasPresented(model){
      const p=presented;
      if(!p||!model||p.solution!==model.solution||p.rig!==model.camera||p.view!==(model.view??'orbit')||
        p.vectors!==!!model.vectors||p.shape!==(model.shape??'rectangular')||p.shape!==kit.shared.specimenShape)return false;
      const a=inspect(),b=p.after;
      // An ordinary page scroll does not change the already submitted
      // camera projection or buffer size. A size/GL/frame change retires
      // this particular receipt, even if the fault later disappears.
      const ok=!!a&&a.gl===b.gl&&a.state===b.state&&a.frame===b.frame&&a.calls===b.calls&&a.triangles===b.triangles&&
        a.rect.slice(2).every((n,i)=>n===b.rect[i+2])&&p.width===canvas.width&&p.height===canvas.height&&
        p.pixelRatio===(root.devicePixelRatio||1)&&bufferMatches(a)&&kit.matches(model.solution);
      if(!ok)presented=null;
      return ok;
    }
    function changeSpecimen(next,model){
      const previous=kit.shared.specimenShape;
      if(!['rectangular','round'].includes(next)||model?.shape!==previous||model?.view!=='orbit'||model?.camera?.focusMeter||
        !hasPresented(model)||root.document?.hidden||canvas.hidden)return false;
      if(next===previous)return true;
      let accepted=false;
      try{
        if(!kit.shared.setSpecimenShape(next,model.solution))return false;
        accepted=drawRestored({...model,shape:next},true);
        return accepted;
      }catch(_){return false;}
      finally{
        if(!accepted){
          presented=null;
          if(kit.shared.specimenShape!==previous){
            if(!kit.shared.setSpecimenShape(previous,model.solution)){kit.shared.applySolution(model.solution);kit.shared.setSpecimenShape(previous,model.solution);}
          }
          try{drawRestored(model);}catch(_){}
        }
      }
    }
    function recordRound(model){try{return model?.shape==='round'&&hasPresented(model)&&drawRestored(model,true);}catch(_){presented=null;return false;}}
    function destroy(){
      if(dead)return;dead=true;presented=null;kit.dispose();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=originalBackground;
    }
    return Object.freeze({render,drawRestored,hasPresented,canSubmit,changeSpecimen,recordRound,retirePresented(){presented=null;},pick:kit.pick,pickInstrument(x,y,model){return hasPresented(model)?kit.pickInstrument(x,y):null;},project:kit.project,handlePosition:kit.handlePosition,verticalDelta:kit.verticalDelta,destroy,
      beginDrag:kit.beginDrag,endDrag:kit.endDrag});
  }
  return Object.freeze({create,buildApparatus});
});

