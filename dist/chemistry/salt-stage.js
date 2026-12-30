/* Two tared balances and a receiving tray. Only SaltCore's masses enter the
 * readouts. Fill height is a qualitative cue, not a density/volume conversion.
 * All pours are evaluations of an absolute progress value; no local clock. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SaltStage = api;
})(globalThis, function (root) {
  'use strict';
  const PI=Math.PI, TAU=2*PI, half=PI/2;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const finite=(n,d=0)=>Number.isFinite(n)?n:d;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=(t,a=0,b=1)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q);};
  const mass=(q,d=0)=>Math.max(0,finite(q?.mass,d));
  // Leave a real separation between the right scale and the separate catch tray.
  const L=-2.83,R=.88,Z=-.49, D=.708, S=3.86, F=.155, H=2.81, I=1.065;
  // Keep the glass and all wet surfaces on their authored trajectories.
  // The porcelain dish has a shallower foot than the glass on the same pan.
  const sole=.035,dishSole=.016,panTop=D+sole,dishHome=panTop-dishSole;
  // The catch cup holds half the authored full beaker amount. Preserve
  // the SAME schematic volume per mass unit after a rigid uniform scale:
  // 100 g fills one catch just as 200 g fills an A/B vessel.
  const sampleY=.226,sampleScale=Math.cbrt(.5),sampleTop=sampleY+sole*sampleScale,
    catchPourY=2.724+(sampleScale-.612)*H;
  const width=10.03, length=4.47, benchX=.11;
  function create(canvas){return buildModel(canvas,null);}
  function buildInHall(T,parent){return buildModel(null,{T,parent});}
  function buildModel(canvas,host){
    const T=host?host.T:root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!root.document?.createElement||(host?!host.parent?.isObject3D:!orbit||!canvas))return null;
    let renderer=null,oldBG;
    if(!host){
      try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}
      catch(_){return null;}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe6f3f6,0);
      if(renderer.shadowMap)renderer.shadowMap.enabled=false;
      oldBG=canvas.style?.background;
      if(canvas.style)canvas.style.background='radial-gradient(ellipse at 42% 30%,#ffffff 0%,#eff8fa 43%,#dcebf2 100%)';
    }
    // Host owns scene, renderer, camera and observation authority. Only the
    // original macro apparatus is donated; its independent ion view stays independent.
    const scene=host?new T.Group():new T.Scene(),cam=host?null:new T.OrthographicCamera(-1,1,1,-1,.01,70);
    const resources=new Set(),own=r=>{resources.add(r);return r;};
    const place=(g,o,x=0,y=0,z=0)=>{g.add(o);o.position.set(x,y,z);return o;};
    const group=(g,name,...p)=>{const o=place(g,new T.Group(),...p);o.name=name;return o;};
    const mesh=(g,geo,mat,...p)=>place(g,new T.Mesh(own(geo),mat),...p);
    const flat=(color,opt={})=>own(new T.MeshBasicMaterial({color,...opt}));
    const phong=(color,specular='#415662',shininess=48,opt={})=>own(new T.MeshPhongMaterial({color,specular,shininess,...opt}));
    function sheet(w,h,fn){
      const s=root.document.createElement('canvas');s.width=w;s.height=h;
      if(fn)fn(s.getContext('2d'),w,h);return s;
    }
    function paint(w,h,fn){
      const tex=own(new T.CanvasTexture(sheet(w,h,fn)));
      tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=Math.min(8,renderer?.capabilities?.getMaxAnisotropy?.()||1);return tex;
    }
    function label(c,t,x,y,size,col,max=999,align='center'){
      c.fillStyle=col;c.font='700 '+size+'px Arial, "Microsoft YaHei","PingFang SC",sans-serif';
      c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y,max);
    }
    function shade(c,w,h,stops,horizontal=false){
      const g=c.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
      for(const [k,v] of stops)g.addColorStop(k,v);
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    const studio=own(new T.CubeTexture(Array.from({length:6},(_,i)=>sheet(128,128,(c,w,h)=>{
      shade(c,w,h,[[0,'#e8f6ff'],[.24,'#c9e3ee'],[.44,'#5f899f'],[.5,'#244557'],[.56,'#98b6c9'],[1,'#f9ffff']]);
      c.fillStyle='#fff';if(i===2)c.fillRect(0,0,w,h);
      else{c.fillRect(5+i*3,10,18,95);c.fillRect(29+i*3,10,4,95);c.fillRect(80,6,34,58);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const metal=(col,r=.46)=>phong(col,'#e9fcff',104,{envMap:studio,combine:T.MixOperation,reflectivity:r});
    if(!host){
      scene.add(new T.HemisphereLight(0xf4faff,0xc4d9e4,1.64));
      place(scene,new T.DirectionalLight(0xfff7eb,1.88),-4,8,5);
      place(scene,new T.DirectionalLight(0xb7e4ff,.91),5,5,-3);
    }
    const steel=metal('#b6c7d4'),chrome=metal('#8faab9',.69),ice=phong('#dcebef'),
      slate=phong('#3a5666'),ink=phong('#122e3a'),mist=phong('#bdcfd6'),white=phong('#f5f9fa'),
      deep=phong('#11645f'),teal=phong('#268880'),aqua=flat('#76ffe1'),saffron=phong('#df9241'),
      ceramic=phong('#f1f7f7','#9db8cb',110),glaze=phong('#166971','#b1d7e6',85);
    const plane=own(new T.PlaneGeometry(1,1)),cyl=own(new T.CylinderGeometry(1,1,1,80)),
      cube=own(new T.BoxGeometry()),fillet=new Map(),rings=new Map();
    function box(g,x,y,z,w,h,d,m,r=0){
      if(!r){const o=mesh(g,cube,m,x,y,z);o.scale.set(w,h,d);return o;}
      const key=[w,h,d,r].join('/');
      let geo=fillet.get(key);
      if(!geo){
        const n=7,dims=[w,h,d],v=new T.Vector3(),q=new T.Vector3();
        r=Math.min(.499*w,.499*h,.499*d,r);
        geo=new T.BoxGeometry(w,h,d,n,n,n);
        const {position:p,normal:no}=geo.attributes;
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i);
          for(let j=0;j<3;j++){
            const k=Math.round((v.getComponent(j)/dims[j]+.5)*n);
            q.setComponent(j,(k<4?-1:1)*(dims[j]*.5-r));
            v.setComponent(j,k<4?k-3:k-4);
          }
          v.normalize();no.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(q);p.setXYZ(i,v.x,v.y,v.z);
        }
        fillet.set(key,geo);
      }
      return mesh(g,geo,m,x,y,z);
    }
    function disk(g,x,y,z,r,h,m){const o=mesh(g,cyl,m,x,y,z);o.scale.set(r,h,r);return o;}
    function ring(g,x,y,z,r,t,m){
      const k=r+':'+t;if(!rings.has(k))rings.set(k,new T.TorusGeometry(r,t,9,88));
      const o=mesh(g,rings.get(k),m,x,y,z);o.rotation.x=half;return o;
    }
    function plate(g,x,y,z,w,h,m,top=true){
      const o=mesh(g,plane,m,x,y,z);o.scale.set(w,h,1);if(top)o.rotation.x=-half;return o;
    }
    const shadowTex=paint(128,128,c=>{
      const a=c.createRadialGradient(64,64,0,64,64,64);
      for(const [p,k] of [[0,.86],[.38,.75],[.64,.36],[.84,.11],[1,0]])a.addColorStop(p,'rgba(28,68,83,'+k+')');
      c.fillStyle=a;c.fillRect(0,0,128,128);
    });
    function shadow(g,x,y,z,w,d,alpha){
      const o=plate(g,x,y,z,w,d,flat('#ffffff',{map:shadowTex,transparent:true,depthWrite:false,opacity:alpha}));
      o.renderOrder=-5;return o;
    }
    // Soft manufactured edges, a dark seam under the deck and a quiet cool
    // worktop. The balancing pans are individually turned, not flat decals.
    const bench=group(scene,'salt-workbench');
    const benchShadow=shadow(bench,.12,-.302,.16,13.85,6.36,.33);benchShadow.name='salt-bench-floor-shadow';
    if(host)benchShadow.visible=false; // actual museum tabletop supplies the support, not this studio reflection
    // Keep the left edge fixed; the separate tray gains only the needed right shelf.
    box(bench,benchX,-.186,0,width-.12,.164,length-.12,slate,.078);
    box(bench,benchX,-.119,0,width-.05,.07,length-.05,teal,.034);
    box(bench,benchX,-.062,0,width,.13,length,white,.064);
    const turnMap=paint(512,512,(c,w,h)=>{
      const a=c.createRadialGradient(266,248,0,256,256,252);
      for(const [k,v] of [[0,'#c3d6df'],[.39,'#e8f0f6'],[.63,'#b4cad6'],[.87,'#f6fcff'],[1,'#a3b9c1']])a.addColorStop(k,v);
      c.fillStyle=a;c.fillRect(0,0,w,h);c.lineWidth=.78;c.strokeStyle='rgba(33,69,84,.16)';
      for(let i=4;i<256;i+=2.17){c.beginPath();c.arc(256,256,i,0,TAU);c.stroke();}
    });
    const surface=phong('#eaf4f6','#a3b7c2',44,{map:turnMap});
    const turn=own(new T.CircleGeometry(1.364,96));
    const buttonMap=paint(160,136,(c,w,h)=>{
      c.fillStyle='#1c726a';c.fillRect(0,0,w,h);
      label(c,'去皮',80,48,49,'#f4ffff',138);label(c,'TARE',80,103,32,'#c7f5e9');
    });
    const button=flat('#fff',{map:buttonMap});
    function balance(side,x){
      const g=group(bench,'balance-'+side,x,0,0);
      shadow(g,.02,.007,.05,4.98,5,.54);
      for(const dx of [-1.37,1.37])for(const z of [-1.46,1.52])disk(g,dx,.064,z,.165,.112,ink);
      box(g,0,.219,0,3.49,.28,3.89,slate,.136);
      box(g,0,.318,0,3.51,.116,3.91,ice,.056);
      box(g,0,.424,-.47,3.48,.211,2.948,white,.105);
      disk(g,0,.539,Z,1.509,.04,mist);disk(g,0,.567,Z,1.457,.036,ink);
      disk(g,0,.594,Z,1.311,.054,chrome);disk(g,0,(.59+panTop)/2,Z,1.41,panTop-.59,steel);
      ring(g,0,.672,Z,1.386,.025,chrome);
      mesh(g,turn,surface,0,panTop+.00018,Z).rotation.x=-half;
      ring(g,0,panTop-.008,Z,1.36,.009,steel);
      shadow(g,.018,panTop+.001,Z,2.82,2.72,.39);
      const display=group(g,'tared-display-'+side,0,.485,1.39);
      display.rotation.x=-.983;
      box(display,0,0,0,3.41,1.04,.212,ice,.104);
      box(display,0,0,.053,3.27,.928,.168,ink,.079);
      const readout=paint(768,224,()=>{});
      plate(display,-.324,0,.142,2.42,.712,flat('#fff',{map:readout}),false);
      box(display,1.218,0,.128,.635,.658,.126,deep,.062);
      plate(display,1.218,0,.194,.566,.52,button,false);
      const led=box(g,-1.467,.533,.704,.276,.016,.073,aqua,.007);
      const marks=group(g,'calibration-led');marks.add(led);
      let previous='';
      return function set(name,weight,on,col){
        led.material=on?aqua:slate;
        const figure=weight==null?'···':weight.toFixed(Math.abs(weight*10-Math.round(weight*10))>1e-7?2:1);
        const key=[name,figure,on,col].join('/');
        if(previous===key)return;previous=key;
        const c=readout.image.getContext('2d');
        shade(c,768,224,[[0,'#132f3a'],[1,'#0a232e']]);
        c.fillStyle=col;c.fillRect(12,35,9,154);
        label(c,name,124,115,name.length>2?68:92,col,186);
        c.fillStyle='#335864';c.fillRect(236,31,4,162);
        label(c,figure,662,117,139,on?'#a9ffdf':'#f1fcff',395,'right');
        label(c,'g',713,130,79,'#c1dbe2',71);readout.needsUpdate=true;
        display.userData={name,mass:weight,tared:true};
      };
    }
    const left=balance('left',L),right=balance('right',R);
    const tray=group(bench,'sample-tray',S,0,0);
    shadow(tray,0,.009,0,3.26,5.38,.34);
    box(tray,0,.076,0,2.398,.126,3.96,mist,.06);
    const trayDeckY=.144,trayDeckH=.109;
    box(tray,0,trayDeckY,0,2.369,trayDeckH,3.937,ceramic,.054);
    for(const x of [-1.13,1.13])box(tray,x,.238,0,.115,.168,3.87,white,.055);
    for(const z of [-1.877,1.877])box(tray,0,.238,z,2.27,.168,.127,white,.056);
    disk(tray,-.106,(.1965+sampleTop)/2,-.57,.85,sampleTop-.1965,ice).name="catch-original-continuous-seat";
    ring(tray,-.106,sampleTop-.028,-.57,.817,.022,steel).name="catch-seat-rim-below-glass";
    shadow(tray,-.086,sampleTop+.001,-.57,2.18,2.19,.34);
    // Park the shaft between the catch cup and the tray lip. The open
    // saddles share its centreline and touch the shaft at the groove floor.
    const rodX=.925,rodY=.36,rodR=.059,deckY=trayDeckY+trayDeckH*.5;
    const grooveY=rodY-rodR-deckY,restDepth=.218;
    const form=new T.Shape();
    form.moveTo(-.09,0);form.lineTo(.09,0);
    form.quadraticCurveTo(.11,0,.11,.02);form.lineTo(.11,.16);
    form.quadraticCurveTo(.11,.18,.093,.18);form.quadraticCurveTo(.075,.18,.075,.16);
    form.quadraticCurveTo(.075,grooveY,.017,grooveY);form.lineTo(-.017,grooveY);
    form.quadraticCurveTo(-.075,grooveY,-.075,.16);
    form.quadraticCurveTo(-.075,.18,-.093,.18);form.quadraticCurveTo(-.11,.18,-.11,.16);
    form.lineTo(-.11,.02);form.quadraticCurveTo(-.11,0,-.09,0);form.closePath();
    const saddle=new T.ExtrudeGeometry(form,{depth:restDepth,curveSegments:6,bevelEnabled:false});
    for(const z of [-1.25,1.25])mesh(tray,saddle,glaze,rodX,deckY,z-restDepth*.5).name='stir-rod-saddle';
    // Meridian profiles around +Y. The rolled rim and the little pinched
    // pouring spout share the same profile as the body, including its back.
    function profile(rows,shape,n=112){
      const vertices=[],uv=[],idx=[];
      rows.forEach(([r,y],k)=>{
        for(let j=0;j<n;j++){
          const t=TAU*j/n,cs=Math.cos(t),sn=Math.sin(t);
          vertices.push(...shape(r,y,cs,sn));uv.push(j/n,k/(rows.length-1));
          if(k){
            const a=(k-1)*n+j,b=(k-1)*n+(j+1)%n;
            idx.push(a,a+n,b,b,a+n,b+n);
          }
        }
      });
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return own(g);
    }
    const glassShape=(r,y,cs,sn)=>{
      const q=ease(y,2.41,2.86)*Math.pow(Math.max(0,cs),38);
      return [cs*r+.223*q,y-.028*q,r*sn];
    };
    // Four oriented glass surfaces, rather than the old outside only.
    // The 0.045 wall and 0.120 centre bottom are real mesh separation;
    // the inner radius and floor still match the authored liquid I and F.
    const outerWall=profile([[1.002,.045],[1.068,.078],[1.103,.148],[1.11,.236],
      [1.11,2.39],[1.11,2.53],[1.11,2.63],[1.11,2.72],[1.114,2.80],[1.146,2.834]],glassShape);
    const innerWall=profile([[1.096,2.834],[1.076,2.796],[I,2.72],[I,2.56],[I,2.39],
      [I,.216],[I,.175],[I,.154]],glassShape);
    const heel=profile([[0,sole],[.88,sole],[.967,.037],[1.002,.045]],glassShape);
    const insideFloor=profile([[I,.154],[.983,F],[.887,F],[0,F]],glassShape);
    const lip=profile(Array.from({length:15},(_,j)=>{
      const a=TAU*j/14;return [1.126+.053*Math.cos(a),2.84+.045*Math.sin(a)];
    }),glassShape);
    // Analytic soft-box reflections: the highlights move with the camera,
    // not as a front decal. Direct-to-canvas shader colours are in sRGB.
    const vertexShader=[
      'varying vec3 nEye; varying vec3 point; varying vec2 st;',
      'void main(){ nEye=normalMatrix*normal; point=position; st=uv;',
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'
    ].join('\n');
    function optical(mode,side){
      return own(new T.ShaderMaterial({
        vertexShader,transparent:true,depthWrite:false,side,
        defines:{KIND:mode,BACK_PASS:side===T.BackSide?1:0},
        fragmentShader:[
          'varying vec3 nEye; varying vec3 point; varying vec2 st;',
          'float band(float x,float mid,float w){return 1.-smoothstep(w*.46,w,abs(x-mid));}',
          'void main(){',
          ' vec3 n=normalize(nEye); float a=abs(n.z); float edge=pow(1.-a,2.35);',
          ' float u=n.x; float h=point.y;',
          ' float light=band(u,-.63,.069)+.68*band(u,-.52,.014)+.63*band(u,.86,.034)+.19*band(u,.42,.23);',
          ' float strip=band(u,.70,.053)+.56*band(u,-.87,.037);',
          ' vec3 pale=vec3(.95,.99,1.); vec3 dark=vec3(.115,.345,.422); vec3 c; float k;',
          ' #if KIND==0',
          '   float ends=1.-smoothstep(.07,.30,min(h,2.91-h));',
          '   float shine=light*(.82-.16*sin(h*2.3))*smoothstep(.11,.23,h);',
          '   c=mix(vec3(.63,.82,.88),dark,clamp(2.45*edge+.56*strip+.51*ends,0.,1.));',
          '   c=mix(c,pale,min(1.,shine*1.64));',
          '   k=.057+.89*edge+.16*ends+.17*strip+.6*shine;',
          '   if(BACK_PASS==1||!gl_FrontFacing){k=.045+.45*edge+.07*ends+.14*strip+.17*shine;}',
          ' #elif KIND==1',
          '   float spec=band(n.y,.66,.35)+.76*band(n.x,-.53,.27)+.46*band(n.y,-.54,.17);',
          '   c=mix(vec3(.22,.43,.50),pale,clamp(.25*a+spec-.48*edge,0.,1.));',
          '   k=.55+.38*edge+.19*spec;',
          ' #elif KIND==2',
          '   float rr=length(point.xz)/1.065; float rim=smoothstep(.87,1.,rr);',
          '   float arc=band(rr,.967,.014)+.36*band(rr,.84,.018)*smoothstep(.1,.90,-point.x);',
          '   float window=band(point.x+.25*point.z,-.32,.24)+.4*band(point.x+.25*point.z,-.006,.018);',
          '   c=mix(vec3(.72,.90,.943),vec3(.21,.6,.705),.27+.21*point.z+.53*rim);',
          '   c=mix(c,pale,clamp(arc+.38*window+.24*band(rr,.987,.012),0.,1.));',
          '   k=.59+.35*rim+.14*window;',
          ' #elif KIND==4',
          '   float rr=length(point.xz)/1.08;',
          '   float edgeRing=smoothstep(.79,1.01,rr);',
          '   float bevel=band(rr,.88,.013)+.50*band(rr,.95,.012);',
          '   c=mix(vec3(.83,.955,.981),vec3(.25,.54,.63),.19+.62*edgeRing);',
          '   c=mix(c,pale,clamp(.56*bevel+.10*light,0.,1.));',
          '   k=.105+.38*edgeRing+.23*bevel+.09*edge;',
          ' #elif KIND==5',
          '   float rr=length(point.xz)/1.065; float rim=smoothstep(.80,1.,rr);',
          '   c=mix(vec3(.68,.886,.934),vec3(.20,.53,.61),.18+.50*rim);',
          '   k=.24+.26*rim+.10*edge;',
          ' #else',
          '   float top=band(st.y,1.,.031),bottom=band(st.y,0.,.118);',
          '   c=mix(vec3(.81,.945,.978),vec3(.153,.547,.675),.48-.41*st.y+.39*edge+.21*strip);',
          '   c=mix(c,dark,.29*bottom+.63*top);c=mix(c,pale,clamp(.36*light+.34*band(st.y,.954,.013),0.,1.));',
          '   k=.37+.26*edge+.16*top+.17*bottom+.14*light;',
          '   if(BACK_PASS==1||!gl_FrontFacing)k=.25+.31*edge+.28*top;',
          ' #endif',
          ' gl_FragColor=vec4(c,clamp(k,0.,1.)); }'
        ].join('\n')
      }));
    }
    const wallBack=optical(0,T.BackSide),wallFront=optical(0,T.FrontSide),rim=optical(1,T.FrontSide),
      glassBaseBack=optical(4,T.BackSide),glassBaseFront=optical(4,T.FrontSide),
      waterBack=optical(3,T.BackSide),waterFront=optical(3,T.FrontSide),meniscus=optical(2,T.DoubleSide),
      waterBottom=optical(5,T.FrontSide);
    const printMap=paint(384,768,(c,w,h)=>{
      for(let i=0;i<15;i++){
        const y=66+44*i,len=i%3===0?110:57;
        c.fillStyle='#e9ffff';c.fillRect(119-len,y+3,len,9);c.fillStyle='#3d7484';c.fillRect(119-len,y,len,6);
      }
      c.strokeStyle='#5b8d98';c.lineWidth=4;c.beginPath();c.moveTo(139,51);c.lineTo(139,701);c.stroke();
    });
    const print=flat('#ffffff',{map:printMap,transparent:true,depthWrite:false});
    const scaleStrip=own(new T.CylinderGeometry(1.114,1.114,2.26,40,1,true,.57,1.0));
    const tagGeometry=own(new T.CylinderGeometry(1.117,1.117,.546,36,1,true,-.641,.64));
    function badge(text,bg){
      return flat('#fff',{map:paint(256,195,(c,w,h)=>{
        c.fillStyle=bg;c.fillRect(0,0,w,h);
        label(c,text,128,105,156,'#ffffff',235);
      }),side:T.FrontSide});
    }
    const tagA=badge('A','#19796c'),tagB=badge('B','#a55a23');
    const layer=(g,geo,mat,order)=>{const o=mesh(g,geo,mat);o.renderOrder=order;return o;};

    // Hydrostatic surface in the tilted cup's local coordinates. While
    // pouring, solve for the tilt that brings the liquid just to the spout.
    // Slice a cylinder by y=h+x*slope so the surface remains level in world
    // space. The partial circular segment shrinks smoothly all the way to 0.
    const level=m=>clamp(m/200,0,1)*2.41;
    const maxHeight=H-F;
    function tiltFor(depth){
      if(depth<.00001)return half-.001;
      let lo=0,hi=half-.0001;
      for(let k=0;k<16;k++){
        const a=(lo+hi)/2,m=Math.tan(a);let sum=0;
        for(let i=0;i<64;i++){
          const x=I*Math.cos(PI*(i+.5)/64);
          sum+=clamp(maxHeight-(I-x)*m,0,maxHeight)*(1-x*x/(I*I))/32;
        }
        if(sum>depth)lo=a;else hi=a;
      }
      return (lo+hi)/2;
    }
    function stripGeometry(n,top,down=false){
      const geom=own(new T.BufferGeometry()),idx=[];
      for(const attr of ['position','normal','uv']){
        const size=attr==='uv'?2:3;
        geom.setAttribute(attr,new T.BufferAttribute(new Float32Array((n+1)*size*2),size).setUsage(T.DynamicDrawUsage));
      }
      for(let j=0;j<n;j++){
        const k=j*2;
        if(top&&!down)idx.push(k,k+2,k+1,k+2,k+3,k+1);
        else idx.push(k,k+1,k+2,k+1,k+3,k+2);
      }
      geom.setIndex(idx);geom.boundingSphere=new T.Sphere(new T.Vector3(0,H/2,0),2);return geom;
    }
    function fluid(g,name){
      const obj=group(g,'liquid-'+name),side=stripGeometry(128,false),surface=stripGeometry(64,true),
        underside=stripGeometry(64,true,true);
      layer(obj,side,waterBack,2).name='salt-liquid-rear-wall';
      layer(obj,surface,meniscus,4).name='salt-liquid-surface';
      layer(obj,underside,waterBottom,5).name='salt-liquid-underside';
      layer(obj,side,waterFront,7).name='salt-liquid-front-wall';
      let prevD=-1,prevA=-1;
      return function update(mass,angle){
        const depth=level(mass);obj.visible=mass>0;
        obj.userData.depth=g.userData.depth=depth;g.userData.mass=mass;
        if(!mass||(depth===prevD&&angle===prevA))return;
        prevD=depth;prevA=angle;
        const slope=Math.tan(angle);
        let offset=depth,loX=-I;
        if(slope>1e-7&&depth<I*slope){
          let low=-I*slope,high=I*slope;
          for(let k=0;k<18;k++){
            const guess=(low+high)/2;
            let sum=0;
            for(let j=0;j<64;j++){
              const x=I*Math.cos(PI*(j+.5)/64);
              sum+=Math.max(0,guess+slope*x)*(1-x*x/(I*I))/32;
            }
            if(sum>depth)high=guess;else low=guess;
          }
          offset=(low+high)/2;loX=clamp(-offset/slope,-I,I);
        }
        offset=Math.min(offset,maxHeight-slope*I);
        const arc=Math.acos(clamp(loX/I,-1,1));
        const sideAtt=side.attributes,topAtt=surface.attributes,baseAtt=underside.attributes;
        for(let j=0;j<=128;j++){
          const t=(j/64-1)*arc,x=I*Math.cos(t),z=I*Math.sin(t);
          const y=F+Math.max(0,offset+slope*x);
          for(let f=0;f<=1;f++){
            const k=j*2+f;
            sideAtt.position.setXYZ(k,x,f?y:F,z); sideAtt.normal.setXYZ(k,x/I,0,z/I);sideAtt.uv.setXY(k,j/128,f);
          }
          if(j<=64){
            const n=Math.sin(angle),v=Math.cos(angle);
            for(let f=0;f<=1;f++){
              const k=j*2+f;
              topAtt.position.setXYZ(k,x,y,f?z:-z);
              topAtt.normal.setXYZ(k,-n,v,0);topAtt.uv.setXY(k,j/64,f);
              baseAtt.position.setXYZ(k,x,F,f?z:-z);
              baseAtt.normal.setXYZ(k,0,-1,0);baseAtt.uv.setXY(k,j/64,f);
            }
          }
        }
        for(const a of [sideAtt,topAtt,baseAtt])for(const field in a)a[field].needsUpdate=true;
      };
    }
    function beaker(name,tag,scale=1){
      const g=group(scene,'beaker-'+name);
      g.scale.setScalar(scale);
      for(const [geo,label,isBase] of [
        [outerWall,'outer-wall',false],[innerWall,'inner-wall',false],
        [heel,'base-exterior',true],[insideFloor,'base-interior',true]
      ]){
        layer(g,geo,isBase?glassBaseBack:wallBack,1).name='salt-glass-'+label+'-far';
        layer(g,geo,isBase?glassBaseFront:wallFront,8).name='salt-glass-'+label;
      }
      layer(g,lip,rim,9).name='salt-glass-rolled-rim';
      layer(g,scaleStrip,print,10).position.y=1.395;
      if(tag){
        mesh(g,tagGeometry,tag,0,2.095,0).name='salt-beaker-id-front';
        const back=mesh(g,tagGeometry,tag,0,2.095,0);
        back.name='salt-beaker-id-back';back.rotation.y=PI;
      }
      const update=fluid(g,name);
      function set(x,y,z,amount,angle=0,yaw=0){
        g.visible=true;g.position.set(x,y,z);
        g.rotation.set(0,yaw,-angle,'YXZ');update(amount,angle);
      }
      function hide(){g.visible=false;update(0,0);}
      return {g,set,hide,scale};
    }
    // The supply is a physical open pitcher. Its narrow mouth and receiving
    // water use their real world positions; no backup emitter inside the cup.
    const supplyFlight=.184,supplyLast=.721,supplyVolume=PI*I*I*2.41/200;
    function supplyAllocation(amount,p){
      // Prime a small illustrative stream, deliver through the connected
      // path, then let its detached tail hit the actual receiving surface.
      const prime=Math.min(.54,amount*.24),sent=prime*ease(p,0,supplyFlight),
        through=(amount-prime)*ease(p,supplyFlight,supplyLast),
        landed=prime*ease(p,supplyLast,supplyLast+supplyFlight);
      return {source:amount-sent-through,received:through+landed,inFlight:sent-landed};
    }
    function supplyHead(amount,p){
      const mass=supplyAllocation(amount,p).source;
      return Math.min(.023,.12*Math.sqrt(supplyVolume*mass))*ease(p,0,.053);
    }
    function supplyPitcher(){
      const depth=1.95,th=.044,steps=40,g=group(scene,'beaker-water'),walls=[],indices=[];
      const rows=Array.from({length:steps+1},(_,j)=>{
        const x=depth*(j/steps)**2, z=mix(.18,1.26,ease(x,.06,.86));
        return {x,z,y:-2.70*x/(1+.42*x),r:.115+.085*ease(x,.05,1.1)};
      });
      function rimSection(row){
        const {x,z,y,r}=row;
        return [[-x,r,-z-th],[-x,r,-z],[-x,y,-z],[-x,y,z],
          [-x,r,z],[-x,r,z+th],[-x,y-th,z+th],[-x,y-th,-z-th]];
      }
      rows.forEach((row,i)=>{
        walls.push(...rimSection(row).flat());
        if(i)for(let j=0;j<8;j++){
          const a=(i-1)*8+j,b=(i-1)*8+(j+1)%8,c=i*8+j,d=i*8+(j+1)%8;
          indices.push(a,b,c,b,d,c);
        }
      });
      for(const end of [0,steps]){
        const cap=rimSection(rows[end]).map(p=>new T.Vector2(p[2],p[1]));
        const triangles=T.ShapeUtils.triangulateShape(cap,[]);
        for(const tri of triangles)indices.push(...(end?tri.slice().reverse():tri).map(j=>8*end+j));
      }
      const shell=own(new T.BufferGeometry());
      shell.setAttribute('position',new T.Float32BufferAttribute(walls,3));shell.setIndex(indices);shell.computeVertexNormals();
      const glassPane=(col,opacity,side)=>phong(col,'#e0f1e9',71,{transparent:true,depthWrite:false,opacity,side,forceSinglePass:true});
      const fore=glassPane('#afd7da',.30,T.FrontSide),aft=glassPane('#b6e2dc',.20,T.BackSide);
      layer(g,shell,aft,1).name='supply-shell-far';
      layer(g,shell,fore,8).name='supply-shell';
      const rear=rows.at(-1),backHeight=rear.r-rear.y;
      const back=box(g,-depth-th*.48,(rear.r+rear.y)*.5,0,th,backHeight+th*.028,(rear.z+th*.60)*2,
        glassPane('#b0d9dc',.34,T.DoubleSide),0);
      back.name='supply-sealed-rear';back.renderOrder=8;
      const hp=new T.CatmullRomCurve3([
        [-depth-.020,.142,0],[-depth-.164,.14,0],[-depth-.248,-.04,0],[-depth-.252,-.36,0],
        [-depth-.144,-.51,0],[-depth-.020,-.48,0]
      ].map(p=>new T.Vector3(...p)));
      mesh(g,own(new T.TubeGeometry(hp,28,.043,9,false)),glassPane('#9bd1d5',.54,T.DoubleSide)).name='supply-rear-grip';
      const liquid=group(g,'liquid-water'),n=steps+2,
        surface=stripGeometry(n,true),bottom=stripGeometry(n,true,true),end0=stripGeometry(1,false),end1=stripGeometry(1,false),
        wallL=stripGeometry(n,false),wallR=stripGeometry(n,false),whole=[surface,bottom,wallL,wallR,end0,end1];
      const clearPaint=(colour,opacity)=>glassPane(colour,opacity,T.DoubleSide);
      const sideInk=clearPaint('#8bbbd0',.31),waterInk=clearPaint('#91cbe0',.58),baseInk=clearPaint('#9ac8d6',.25);
      // The bounded top is a true world-horizontal surface on the same fill
      // solved from the inside cross sections, not a separately painted cue.
      waterInk.defines={KIND:2};
      layer(liquid,wallL,sideInk,2).name='supply-liquid-left';
      layer(liquid,wallR,sideInk,3).name='supply-liquid-right';
      layer(liquid,surface,waterInk,4).name='salt-liquid-surface';
      layer(liquid,bottom,baseInk,5).name='salt-liquid-underside';
      layer(liquid,end0,sideInk,3).name='supply-liquid-mouth-section';
      layer(liquid,end1,sideInk,3).name='supply-liquid-tail-section';

      function volume(height,tan,out){
        let total=0;
        const rowAt=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y,b.y,t)});
        for(let i=0;i<steps;i++){
          const a=rows[i],b=rows[i+1],ha=height-a.x*tan-a.y,hb=height-b.x*tan-b.y;
          if(ha<=0&&hb<=0)continue;
          const crossing=ha*hb<0?ha/(ha-hb):null;
          const start=ha<0?crossing:0,end=hb<0?crossing:1;
          const f=t=>2*mix(a.z,b.z,t)*Math.max(0,mix(ha,hb,t));
          total+=(end-start)*(b.x-a.x)*(f(start)+4*f((start+end)*.5)+f(end))/6;
          if(out){
            if(!out.length)out.push(rowAt(a,b,start));
            out.push(rowAt(a,b,end));
          }
        }
        return total;
      }
      function tilt(mass,head){
        let l=0,r=5;
        for(let i=0;i<25;i++){
          const a=(l+r)*.5;
          if(volume(head,a)>mass*supplyVolume)l=a;else r=a;
        }
        return Math.atan((l+r)*.5);
      }
      let oldMass=-1,oldAngle=-1,oldHead=0;
      function putWater(mass,angle){
        liquid.visible=mass>1e-10;
        if(!liquid.visible){
          liquid.userData={volume:0,head:0};
          return 0;
        }
        if(oldMass===mass&&oldAngle===angle)return oldHead;
        const q=Math.tan(angle);
        let lo=-4.8,hi=.104;
        for(let i=0;i<30;i++){
          const guess=(lo+hi)*.5;
          if(volume(guess,q)<mass*supplyVolume)lo=guess;else hi=guess;
        }
        const water=(lo+hi)*.5,wet=[],actual=volume(water,q,wet);
        for(let i=0;i<=n;i++){
          const p=wet[Math.min(i,wet.length-1)], y=water-p.x*q;
          for(const [geo,C,D] of [[surface,[y,-p.z],[y,p.z]],[bottom,[p.y,-p.z],[p.y,p.z]],
              [wallL,[p.y,-p.z],[y,-p.z]],[wallR,[p.y,p.z],[y,p.z]]]){
            const a=geo.attributes.position;
            a.setXYZ(i*2,-p.x,C[0],C[1]);a.setXYZ(i*2+1,-p.x,D[0],D[1]);a.needsUpdate=true;
          }
        }
        for(const [geo,row] of [[end0,wet[0]],[end1,wet.at(-1)]]){
          const a=geo.attributes.position,y=water-row.x*q;
          a.setXYZ(0,-row.x,row.y,-row.z);a.setXYZ(1,-row.x,y,-row.z);
          a.setXYZ(2,-row.x,row.y,row.z);a.setXYZ(3,-row.x,y,row.z);a.needsUpdate=true;
        }
        for(const geo of whole)geo.computeVertexNormals();
        liquid.userData={volume:actual,head:water,mass,wetStart:wet[0].x,wetEnd:wet.at(-1).x};
        oldMass=mass;oldAngle=angle;oldHead=water;
        return water;
      }
      function putAt(t,p,amount){
        const mass=supplyAllocation(amount,p).source,want=supplyHead(amount,p);
        const approach=ease(t,0,.233),retreat=ease(t,.802,1);
        g.visible=amount>0&&t>0&&t<1;
        const angle=p>0?(mass>1e-10?tilt(mass,want):Math.atan(2.70)):
          tilt(amount,0)-.012*(1-approach);
        g.position.set(L+.37+.07*(1-approach)+.14*retreat,4.575+.105*(1-approach)+.12*retreat,Z);
        g.rotation.set(0,PI,-angle,'YXZ');
        const head=putWater(mass,angle),worldHead=Math.max(0,head*Math.cos(angle));
        g.userData={mass,role:'supply',mouthWidth:.36,head,angle,worldHead,calibration:supplyVolume};
        // Exit through the real open section between the two glass cheeks.
        const localMid=.56*Math.max(0,head),rise=[-Math.sin(angle),Math.cos(angle)];
        return {from:[g.position.x+rise[0]*localMid,g.position.y+rise[1]*localMid,g.position.z],rise};
      }
      return {g,putAt,hide(){g.visible=false;g.userData.mass=0;liquid.visible=false;}};
    }
    const stock=beaker('stock'),a=beaker('a',tagA),b=beaker('b',tagB),sample=beaker('sample',null,sampleScale),jug=supplyPitcher();
    const boat=group(scene,'porcelain-boat');
    const boatShape=(r,y,c,s)=>[r*(1.177*c+.245*Math.pow(Math.max(c,0),9)),y+.072*r*Math.pow(c,4),.825*r*s];
    mesh(boat,profile([[.005,dishSole],[.53,dishSole],[.62,.045],[.68,.086],[.94,.342],[1,.461],[1,.49]],boatShape),glaze);
    mesh(boat,profile([[1,.49],[.992,.515],[.957,.528],[.928,.511],[.845,.364],[.643,.164],[.552,.129],[.01,.129]],boatShape),ceramic);
    mesh(boat,profile([[.983,.447],[1.002,.475],[1.002,.494]],boatShape),metal('#ddb069',.24));
    const salt=group(boat,'dry-salt',0,.129,0);
    // The mound rests on the existing inner shelf, not across the curved
    // porcelain wall. Retain the authored crest and all separate grains.
    const minRise=1.07;
    let peak=0;
    const granular=phong('#f9fbff','#d8f6ff',68);
    mesh(salt,profile([[.52,0],[.69,.146],[.486,.32],[.24,.485],[.07,.527],[.01,.529]],(r,y,c,s)=>{
      const p=boatShape(r,y,c,s);if(y===0)p[1]/=minRise;return p;
    }),granular);
    const grains=own(new T.InstancedMesh(cube,granular,628));
    salt.add(grains);let seed=0xbedd;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const grain=new T.Object3D(),tint=new T.Color();
    for(let i=0;i<grains.count;i++){
      const radius=Math.sqrt(rnd()),az=rnd()*TAU,k=.035+.057*rnd();
      // Keep cube sizes, angular pattern and summit; fold just the low
      // exterior shoulders in, then enclose every rotated cube corner.
      const reach=radius*(1-.105*ease(radius,.75,1));
      grain.position.set(reach*.814*Math.cos(az),.54*(1-radius**1.7)+rnd()*.085,reach*.563*Math.sin(az));
      grain.rotation.set(rnd()*3,rnd()*3,rnd()*3);grain.scale.set(k,k*(.75+.34*rnd()),k);
      grain.updateMatrix();
      const e=grain.matrix.elements,halfY=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))/2,
        rho=1.001*(Math.hypot(e[12]/1.177,e[14]/.825)+.9*k/.825),
        floor=.072*rho+Math.max(0,.39*(rho-.53),rho-.59);
      e[13]=Math.max(e[13],halfY+floor/minRise);
      peak=Math.max(peak,e[13]+halfY);
      grains.setMatrixAt(i,grain.matrix);
      grains.setColorAt(i,tint.setHSL(.55,.32,.792+rnd()*.207));
    }
    const stir=group(scene,'glass-stirrer');
    const rodMat=metal('#addce4',.5);
    disk(stir,0,1.723,0,rodR,3.446,rodMat);
    const cap=own(new T.SphereGeometry(.06,18,14));
    mesh(stir,cap,rodMat);mesh(stir,cap,rodMat,0,3.446,0);
    disk(stir,0,3.31,0,.064,.105,teal);disk(stir,0,3.21,0,.061,.033,white);
    // Seat the existing flat steel handle on the actual tray deck, not
    // in midair. Move the spoon inward from the raised left lip before
    // lowering so its rounded bowl and the nearby rod rack stay separate.
    const handleY=.004,handleH=.063;
    const spoon=group(tray,'sample-spatula',-.359,trayDeckY+trayDeckH*.5+handleH*.5-handleY,1.273);
    spoon.rotation.y=-.09;
    box(spoon,.389,handleY,0,1.134,handleH,.117,steel,.03);
    box(spoon,.544,.029,0,.7,.056,.146,teal,.027);
    const spoonBowl=mesh(spoon,profile([[.02,.002],[.61,.025],[1,.099],[.98,.122],[.5,.061],[.003,.036]],
      (r,y,x,z)=>[.346*r*x,y,.19*r*z],48),chrome,-.095,0,0);
    spoonBowl.rotation.z=.085;
    // The guided standalone stage couples wetting to its own visible grain stream.
    // Shared hall/free-stage contracts keep their original delivery model.
    const fx=root.SaltEffects?.create(T,{coupledSalt:!host});
    if(fx)scene.add(fx.object);

    // Pivots are at the actual pouring lips. When the source is being lifted
    // the corresponding scale is blanked, never pretending to weigh in midair.
    function positionSource(cup,srcX,srcY,srcZ,amt,yaw,t,target,small=false){
      const s=cup.scale,h=small?level(amt/(s*s*s)):level(amt);
      const tilt=tiltFor(h),angle=t*tilt;
      const dx=1.346*Math.cos(angle)+H*Math.sin(angle);
      const dy=H*Math.cos(angle)-1.346*Math.sin(angle);
      const x=mix(srcX,target[0]-s*dx*Math.cos(yaw),t);
      const y=mix(srcY,target[1]-s*dy,t)+Math.sin(PI*t)*(small ? .1 : .72);
      const z=mix(srcZ,target[2],t);
      cup.set(x,y,z,small?amt/(s*s*s):amt,angle,yaw);
      cup.g.userData.mass=amt;
      return [x+s*dx*Math.cos(yaw),y+s*dy,z];
    }
    // The lifted stock glass can graze A while the stock is shallow or
    // full. Get a compact XY silhouette from the actual glass (no decals).
    // The split rotates only in this plane and the tiny sin(PI) residue is
    // much smaller than the clear gap. Any separating axis in XY separates
    // the entire pair of 3D vessels, not just their centerlines.
    const splitHull=(()=>{
      const points=[];
      for(const geo of [outerWall,innerWall,heel,insideFloor,lip]){
        const a=geo.getAttribute('position');
        for(let i=0;i<a.count;i++)points.push([a.getX(i),a.getY(i)]);
      }
      points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      const curve=list=>{
        const out=[];
        for(const c of list){
          while(out.length>1){
            const [a,b]=out.slice(-2);
            if((b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]))break;
            out.pop();
          }
          out.push(c);
        }
        return out.slice(0,-1);
      };
      return [...curve(points),...curve(points.reverse())];
    })();
    const splitAxes=Array.from({length:19},(_,i)=>[Math.cos(i*PI/36),Math.sin(i*PI/36)]);
    function clearSplitStock(cup,receiver){
      const g=cup.g,r=receiver.g;
      g.updateMatrix();
      const m=g.matrix.elements,lift=.76,gap=.057;
      let correction=Infinity;
      for(const [x,y] of splitAxes){
        let low=Infinity,high=-Infinity;
        for(const [u,v] of splitHull){
          low=Math.min(low,x*(m[0]*u+m[4]*v+g.position.x)+y*(m[1]*u+m[5]*v+g.position.y));
          high=Math.max(high,x*(u+r.position.x)+y*(v+r.position.y));
        }
        correction=Math.min(correction,(high+gap-low)/(x+lift*y));
      }
      if(correction<=0)return null;
      // Move the whole source and its original lip together. Only the split
      // path uses this clearance; discharge, solver and receiver stay put.
      const dy=correction*lift;
      g.position.x+=correction;g.position.y+=dy;
      return [correction,dy];
    }
    // The catch is now a true half-capacity beaker. Give B's original
    // lifted route the SAME real glass XY hull test as the stock route,
    // moving it slightly left/up only if its current pose would graze
    // the catch. An actual separating projection proves no shell crossing.
    const catchAxes=Array.from({length:36},(_,i)=>[Math.cos(i*PI/36),Math.sin(i*PI/36)]);
    function clearDiscardCatch(cup,receiver){
      const g=cup.g,r=receiver.g;g.updateMatrix();
      const m=g.matrix.elements,margin=.057,rise=.85;
      let correction=Infinity;
      for(const [x,y] of catchAxes){
        let low=Infinity,high=-Infinity,a=Infinity,b=-Infinity;
        for(const [u,v] of splitHull){
          const q=x*(m[0]*u+m[4]*v+g.position.x)+y*(m[1]*u+m[5]*v+g.position.y),z=x*(u*receiver.scale+r.position.x)+y*(v*receiver.scale+r.position.y);
          low=Math.min(low,q);high=Math.max(high,q);a=Math.min(a,z);b=Math.max(b,z);
        }
        if(a-high>=margin||low-b>=margin)return 0;
        const step=-x+rise*y;
        if(step<-.0000001)correction=Math.min(correction,(high+margin-a)/(-step));
        if(step>.0000001)correction=Math.min(correction,(b+margin-low)/step);
      }
      const dy=correction*rise;
      g.position.x-=correction;g.position.y+=dy;
      return dy;
    }
    function fall(kind,progress,from,target,r,amount,departure){
      const {g,scale}=target,depth=g.userData.depth*scale;
      const to=[g.position.x,g.position.y+F*scale+depth,g.position.z];
      fx?.update({kind,progress,from,to,radius:r,depth,amount,departure});
    }
    // Only B's discard outlet is corrected here. Its original lifting pose
    // remains unchanged. Seat the free jet at the low tangent of the existing
    // rolled glass spout, not at the old pivot inside the glass. This vessel
    // pours along +X (yaw zero); the shallow departure sheet expands downstream.
    const discardLip=lip.getAttribute('position'),discardMeridians=112;
    function discardFlow(source,progress,receiver,radius,amount){
      const sin=Math.sin(-source.g.rotation.z),cos=Math.cos(-source.g.rotation.z);
      let x=0,y=Infinity;
      for(let i=0;i<discardLip.count;i+=discardMeridians){
        const lx=discardLip.getX(i),ly=discardLip.getY(i),floor=ly*cos-lx*sin;
        if(floor<y){y=floor;x=lx*cos+ly*sin;}
      }
      const pos=source.g.position,s=source.scale,{g,scale}=receiver;
      const from=[pos.x+s*x,pos.y+s*(y-.00004),pos.z];
      const depth=g.userData.depth*scale,to=[g.position.x,g.position.y+F*scale+depth,g.position.z];
      fx?.update({kind:'decant',progress,from,to,radius,depth,amount,rolled:{yaw:0}});
    }
    const aquaText='#8df5dd',honey='#ffc886',blueText='#a8deff';
    function arrange(o){
      const e=o.effect,kind=e?.kind,t=clamp(finite(e?.progress));
      const split=kind==='split',water=kind==='water',decant=kind==='decant',mixing=kind==='mix';
      const before=e?.before||o,after=e?.after||o;
      const pair=split||o.phase==='compare';
      const saltG=clamp(finite(o.draft?.salt,10),0,20),waterG=clamp(finite(o.draft?.water,90),0,180);
      const last=mass(before.stock,mass(o.stock,saltG+waterG));
      const lift=ease(t,0,.233)*(1-ease(t,.8,1));
      let splitClearance=null,discardClearance=0;
      const p=mixing?clamp((t-.235)/.416):clamp((t-.233)/.567),flow=ease(p,.09,.925);
      const added=water?Math.max(0,mass(after.a)-mass(before.a)):0,
        waterAllocation=water?supplyAllocation(added,p):null;
      scene.userData.transitWaterG=waterAllocation?.inFlight??0;
      const travelling=!host&&mixing?fx?.saltTransfer?.(p,saltG):null;
      if(!host)scene.userData.transitSaltG=travelling?.air??0;
      stir.rotation.set(half,0,0);stir.position.set(S+rodX,rodY,-1.723);
      boat.visible=!pair;boat.position.set(L,dishHome,Z);boat.rotation.z=0;
      const dry=travelling?.dry??((o.phase==='weigh'||o.phase==='mixing')?saltG*(1-(mixing?flow:0)):0);
      salt.visible=dry>0;
      const f=Math.cbrt(dry/20),slide=mixing?(1-f)*lift*.49:0,seat=.129+.062*slide;
      // As the heap shrinks it still travels to the same lip; maintain the
      // dry crest while preventing the shrinking shoulder entering the wall.
      salt.position.set(slide,seat,0);
      salt.scale.set(f,Math.max(minRise*f,1.28*f-(seat-.119)/peak),f);
      if(!water)jug.hide();
      if(!pair){
        a.hide();b.hide();sample.hide();
        const weigh=o.phase==='weigh',amount=mixing?waterG+(travelling?.wet??saltG*flow):weigh?waterG:last;
        stock.set(R,D,Z,amount);
        left('NaCl',mixing&&saltG>0&&t>0&&t<.94?null:dry,weigh&&o.weighItem!=='water',aquaText);
        // A proposed dose is still on the dry pan until transfer starts.
        // Only a committed mixture gets the “salt solution” display label.
        const contents=weigh||saltG===0||(mixing&&p===0)?'H₂O':mixing?'混合中':'盐水';
        right(contents,mixing?null:amount,weigh&&o.weighItem==='water',blueText);
        if(mixing){
          if(saltG>0){
            const up=ease(t,0,.23)*(1-ease(t,.65,.94)),k=ease(t,.175,.26)*(1-ease(t,.667,.803));
            const angle=k*(.765+.59*flow);
            const mx=1.416*Math.cos(angle)+.582*Math.sin(angle),my=.582*Math.cos(angle)-1.416*Math.sin(angle);
            const x=mix(L,R-.45-mx,ease(t,.08,.228)*(1-ease(t,.666,.846)));
            const y=mix(dishHome,4.14-my,up)+.55*Math.sin(up*PI);
            boat.position.set(x,y,Z);boat.rotation.z=-angle;
            fall(kind,p,[x+mx,y+my,Z],stock,.89,saltG);
          }else fx?.update(null);
          const sw=ease(t,.423,.604)*(1-ease(t,.777,.94)),rot=(t-.46)*TAU*4.88;
          // Lift vertically clear of the rolled rim before translating back
          // to the cradle. Rotate about the middle, then lower the free tip.
          const reach=ease(sw,.32,.62),pitch=half*(1-ease(sw,.16,.86))+sw*Math.sin(rot)*.054;
          const xx=mix(S+rodX,R+.354*Math.cos(rot),reach);
          const zz=mix(0,Z+.354*Math.sin(rot),reach)-1.723*Math.sin(pitch)*(1-ease(sw,.59,.82));
          // The rounded tip has radius .060. Let it dip into a thin layer
          // while clearing the glass, keeping the original pose at normal fills.
          const tipY=D+F+.060+Math.min(.052,level(amount)*.45);
          stir.position.set(xx,mix(rodY,tipY,sw)+3.44*Math.sin(sw*PI),zz);
          stir.rotation.set(pitch,0,-sw*.103);
        }else fx?.update(null);
      }else{
        const initA=split?0:mass(before.a),initB=split?last:mass(before.b);
        const finalA=mass(after.a,initA),finalB=mass(after.b,initB);
        const am=water?initA+waterAllocation.received:mix(initA,finalA,flow),
          bm=mix(initB,finalB,flow);
        const removed=Math.max(0,mass(o.discarded,last*.5-(split?last/2:initB)));
        const received=split?0:removed+(decant?Math.max(0,initB-bm):0);
        sample.set(S-.106,sampleY,-.57,received/(sampleScale**3));
        sample.g.userData.mass=received;sample.g.userData.role='discarded';
        a.set(L,D,Z,am);
        left('A',split||water?null:am,water||!kind,aquaText);
        right('B',split||decant?null:bm,decant||!kind,honey);
        if(split){
          b.hide();
          const from=positionSource(stock,R,D,Z,bm,PI,lift,[L+.499,4.03,Z]);
          splitClearance=clearSplitStock(stock,a);
          fall(kind,p,from,a,.90,finalA,splitClearance);
        }else{
          stock.hide();
          if(decant){
            positionSource(b,R,D,Z,bm,0,lift,[S-.37,catchPourY,-.57]);
            discardClearance=clearDiscardCatch(b,sample);
            discardFlow(b,p,sample,.532,initB-finalB);
          }else{
            b.set(R,D,Z,bm);
            if(water){
              const {from,rise}=jug.putAt(t,p,added),depth=a.g.userData.depth;
              fx?.update({kind,progress:p,from,to:[L,D+F+depth,Z],radius:.90,depth,amount:added,
                slot:{rise,headAt:flight=>supplyHead(added,p-supplyFlight*flight)}});
            }else fx?.update(null);
          }
        }
      }
      // Ease the camera wider *before* a tool enters and settle only when it
      // clears the beakers. An envelope avoids per-frame bounds jitter as the
      // source tips. Idle framing and teacher-selected zoom are untouched.
      if(mixing)return 3.83*ease(t,0,.245)*(1-ease(t,.881,1));
      if(water)return 2.72*ease(t,0,.139)*(1-ease(t,.863,1));
      return lift*(split?2.98:decant?2.50:0)+(splitClearance?.[1]??0)+discardClearance;
    }
    let w=1,h=1,dpr=0,disposed=false;
    function frame(rig,mode,extra){
      const side=mode==='side',top=mode==='overhead'||mode==='top';
      const azimuth=side||top?0:finite(rig?.azimuth,346),elevation=top?90:side?10:finite(rig?.elevation,28);
      const zoom=side||top?1:clamp(finite(rig?.zoom,1),.72,3.2);
      const target=[0,1.36+extra*.42,0],pose=orbit.pose({azimuth,elevation},target,26);
      cam.position.set(...pose.position);cam.up.set(...pose.up);
      cam.lookAt(...target);cam.updateMatrixWorld(true);
      // The solid worktable and pans still occlude correctly. Only the
      // decal that represents a floor reflection is inappropriate underneath.
      benchShadow.visible=orbit.angles({azimuth,elevation}).elevation>=0;
      const e=cam.matrixWorldInverse.elements,ratio=w/h;
      let x=0,y=0;
      function bounds(x0,x1,y0,y1,z0,z1){
        for(const a of [x0,x1])for(const b of [y0,y1])for(const c of [z0,z1]){
          x=Math.max(x,Math.abs(e[0]*a+e[4]*b+e[8]*c+e[12]));
          y=Math.max(y,Math.abs(e[1]*a+e[5]*b+e[9]*c+e[13]));
        }
      }
      bounds(benchX-width/2,benchX+width/2,-.28,.33,-length/2,length/2);
      bounds(-4.38,2.41,.16,1.35,-1.94,1.86);
      bounds(-4.02,2.22,.71,3.61+extra,Z-1.11,Z+1.11);
      bounds(S-1.20,S+1.20,.17,sampleY+sampleScale*2.90,-1.53,1.18);
      if(jug.g.visible){
        const b0=new T.Box3().setFromObject(jug.g);
        bounds(b0.min.x,b0.max.x,b0.min.y,b0.max.y,b0.min.z,b0.max.z);
      }
      const span=Math.max((x+.23)/ratio,y+.19)/zoom;
      cam.top=span;cam.bottom=-span;cam.right=span*ratio;cam.left=-cam.right;
      cam.updateProjectionMatrix();
    }
    const display=host?null:root.ChemistryPresentation.create(renderer,canvas);
    let ionView=null;
    function render(options={}){
      if(disposed)return;
      if(host)return false;
      const o=options||{};
      const cw=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const ch=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(cw>1080?1.5:2,root.devicePixelRatio||1);
      if(w!==cw||h!==ch||dpr!==pr||canvas.width!==Math.floor(cw*pr)||canvas.height!==Math.floor(ch*pr)){
        w=cw;h=ch;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      if(o.samples&&root.SaltSamples&&!o.effect){
        ionView??=root.SaltSamples.create(T);
        return ionView.render(display,o.samples,o.camera,w,h,pr);
      }
      frame(o.camera,o.view,arrange(o));
      return display.submit(scene,cam,w,h,pr);
    }
    // Geometry-only update. The host must supply its own validated SaltCore
    // lesson values, frame clock, input/record ownership and actual render receipt.
    let hallInitialized=false;
    const sameNumber=(a,b)=>a===b||Number.isFinite(a)&&Number.isFinite(b)&&
      Math.abs(a-b)<=8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
    function sameQuantity(a,b){
      return a==null||b==null?a==null&&b==null:
        ['salt','water','mass','fraction'].every(k=>sameNumber(a[k],b[k]));
    }
    function validHall(o){
      const C=root.SaltCore;
      if(!C?.limits||!C?.measure||!C?.prepare||!C?.split||!C?.addWater||!C?.decant||!o||o.samples||
        !o.draft||!C.measure(o.draft.salt,o.draft.water)||
        o.draft.salt>C.limits.saltMax||o.draft.water>C.limits.waterMax)return false;
      const stock=C.prepare(o.draft.salt,o.draft.water),pair=stock&&C.split(stock);
      const sameState=(a,b)=>!!a&&!!b&&['stock','a','b'].every(k=>sameQuantity(a[k],b[k]));
      const noStock=s=>!!s&&s.stock==null&&s.a==null&&s.b==null;
      const prepared=s=>!!stock&&!!s&&sameQuantity(stock,s.stock)&&s.a==null&&s.b==null;
      function compare(s){
        if(!pair||!s?.a||!s.b||!sameQuantity(s.stock,stock)||s.a.mass>180)return false;
        const add=s.a.water-pair.a.water,drop=pair.b.mass-s.b.mass;
        // Validate B with the original Core itself. Recomputing B in a single
        // withdrawal from the initial cup can reject real repeated quarter-gram
        // withdrawals due solely to rounding. The original capacity permits
        // at most 400 such withdrawals; retain a relative, machine-scale bound,
        // never a classroom-display tolerance. Each new transition is exact below.
        const currentB=C.decant(s.b,0),initialFraction=pair.b.fraction,
          drift=512*Number.EPSILON*Math.max(Math.abs(initialFraction),Math.abs(s.b.fraction??0));
        return add>=0&&drop>=0&&s.b.salt<=pair.b.salt&&s.b.water<=pair.b.water&&
          sameQuantity(s.a,C.addWater(pair.a,add))&&sameQuantity(s.b,currentB)&&
          (s.b.mass===0||Math.abs(s.b.fraction-initialFraction)<=drift);
      }
      if(o.discarded!=null){
        if(!stock||!o.b||!sameQuantity(o.discarded,C.measure(
          Math.max(0,stock.salt*.5-o.b.salt),Math.max(0,stock.water*.5-o.b.water))))return false;
      }
      const e=o.effect;
      if(!e)return o.phase==='weigh'?noStock(o):o.phase==='prepared'?prepared(o):o.phase==='compare'&&compare(o);
      if(!Number.isFinite(e.progress)||e.progress<0||e.progress>1||!sameState(o,e.before))return false;
      if(e.kind==='mix')return o.phase==='mixing'&&noStock(e.before)&&prepared(e.after);
      if(e.kind==='split')return o.phase==='prepared'&&prepared(e.before)&&compare(e.after)&&
        sameQuantity(e.after.a,pair.a)&&sameQuantity(e.after.b,pair.b);
      if(o.phase!=='compare'||!compare(e.before)||!compare(e.after))return false;
      if(e.kind==='water'){
        const amount=e.after.a.water-e.before.a.water;
        return amount>0&&sameQuantity(e.after.b,e.before.b)&&
          sameQuantity(e.after.a,C.addWater(e.before.a,amount));
      }
      if(e.kind==='decant'){
        const amount=e.before.b.mass-e.after.b.mass;
        return amount>0&&sameQuantity(e.after.a,e.before.a)&&
          sameQuantity(e.after.b,C.decant(e.before.b,amount));
      }
      return false;
    }
    function updateHall(o){
      if(!host||disposed||scene.parent!==host.parent||!validHall(o))return false;
      try{arrange(o);}catch(_){return false;}
      if(!hallInitialized){hallInitialized=true;scene.visible=true;}
      return true;
    }
    function destroy(){
      if(disposed)return;disposed=true;
      display?.destroy();ionView?.dispose();fx?.dispose();resources.forEach(a=>a.dispose());resources.clear();
      if(host)scene.removeFromParent();
      scene.clear();renderer?.dispose();
      if(canvas?.style)canvas.style.background=oldBG;
    }
    if(host){
      scene.name='Original guided salt solution apparatus in shared scene';
      scene.visible=false; // never present an uninitialized apparatus in the shared renderer
      host.parent.add(scene);
      return Object.freeze({root:scene,update:updateHall,destroy});
    }
    return Object.freeze({render,destroy});
  }
  return Object.freeze({create,buildInHall});
});
