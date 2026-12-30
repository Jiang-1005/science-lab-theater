/* Two tared balances and a receiving tray. Only SaltCore's masses enter the
 * readouts. Fixed 180 g synthetic capacity, visual fill is not mL.
 * All pours are evaluations of an absolute progress value; no local clock. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SaltCustomStage = api;
})(globalThis, function (root) {
  'use strict';
  const PI=Math.PI, TAU=2*PI, half=PI/2;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const finite=(n,d=0)=>Number.isFinite(n)?n:d;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=(t,a=0,b=1)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q);};
  const capacity=180;
  function quantity(salt=0,water=0){
    const mass=salt+water;
    return {salt,water,mass,fraction:mass>0?salt/mass:null};
  }
  const clean=Object.freeze(quantity());
  const isCup=k=>k==='a'||k==='b';
  const get=(state,k)=>state?.[k]??clean;
  const portion=(q,p)=>quantity(q.salt*p,q.water*p);
  const between=(a,b,p)=>p<=0?a:p>=1?b:quantity(mix(a.salt,b.salt,p),mix(a.water,b.water,p));
  const L=-2.83,R=.88,Z=-.49, D=.708, S=3.61, F=.155, H=2.81, I=1.065;
  // The same cylindrical section is integrated at each candidate tilt and
  // height. Preserve sampling and accumulation order; reuse its abscissae.
  const sectionX=Array.from({length:64},(_,j)=>I*Math.cos(PI*(j+.5)/64));
  const sectionWeight=sectionX.map(x=>1-x*x/(I*I));
  const sole=.021,panTop=D+sole,wasteScale=.632,supplyScale=.675;
  const wasteHome=[S-.106,.226,-.57],supplyHome=[S-.105,.245,1.032];
  const width=9.81, length=4.47, deckTop=.003,
    stirParkX=width*.5-.145,stirParkY=.36,stirRadius=.059;
  let sharedWaterSweep=null,sharedCupSweep=null;
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}
    catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe6f3f6,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const oldBG=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 42% 30%,#ffffff 0%,#eff8fa 43%,#dcebf2 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,70);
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
      tex.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return tex;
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
    scene.add(new T.HemisphereLight(0xf4faff,0xc4d9e4,1.64));
    place(scene,new T.DirectionalLight(0xfff7eb,1.88),-4,8,5);
    place(scene,new T.DirectionalLight(0xb7e4ff,.91),5,5,-3);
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
    const bench=group(scene,'salt-workbench'),gear=group(bench,'workbench-underside');
    const benchShadow=shadow(bench,.12,-.381,.16,13.85,6.36,.33);
    box(gear,0,-.274,0,width-.49,.061,length-.40,ice,.027);
    for(const x of [-3.7,-1.4,1.4,3.7])box(gear,x,-.306,0,.078,.059,length-.84,slate,.024);
    for(const z of [-1.47,0,1.47])box(gear,0,-.307,z,width-.93,.058,.075,slate,.024);
    for(const x of [-4.37,4.37])for(const z of [-1.70,1.70]){
      disk(gear,x,-.297,z,.22,.16,ink);disk(gear,x,-.378,z,.105,.016,chrome);
    }
    box(bench,0,-.186,0,width-.12,.164,length-.12,slate,.078);
    box(bench,0,-.119,0,width-.05,.07,length-.05,teal,.034);
    box(bench,0,-.062,0,width,.13,length,white,.064);
    // The waste socket occupies the old path along the tray. Rest the
    // original stirrer on two open saddles on the dry outer bench instead.
    // Their feet meet the bench deck and the flat groove meets the shaft's
    // true lower tangent; its rounded ends and wider collar are outboard.
    const support=new T.Shape(),seatY=stirParkY-stirRadius,saddleWidth=.218;
    const sections=[[-.104,deckTop],[.104,deckTop],[.099,.034],[.089,.069],[.086,.354],
      [.082,.370],[.073,.370],[.041,seatY],[-.041,seatY],[-.073,.370],
      [-.082,.370],[-.086,.354],[-.089,.069],[-.099,.034]];
    support.moveTo(...sections[0]);for(const corner of sections.slice(1))support.lineTo(...corner);
    support.closePath();
    const stirSaddle=own(new T.ExtrudeGeometry(support,{depth:saddleWidth,steps:1,bevelEnabled:false}));
    for(const z of [-1.25,1.25])
      mesh(bench,stirSaddle,steel,stirParkX,0,z-saddleWidth*.5).name='stir-rod-parking-saddle';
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
      // The turned metal is a solid load-bearing platen, not a floating texture.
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
        const figure=weight==null?'···':weight>0&&weight<.01?'<0.01':weight.toFixed(Math.abs(weight*10-Math.round(weight*10))>1e-7?2:1);
        const key=[name,figure,on,col].join('/');
        if(previous===key)return;previous=key;
        const c=readout.image.getContext('2d');
        shade(c,768,224,[[0,'#132f3a'],[1,'#0a232e']]);
        c.fillStyle=col;c.fillRect(12,35,9,154);
        // Keep the existing bonded LCD readable in the fixed comparison
        // frame. Recover empty texture margin, not a floating second meter.
        label(c,name,89,116,name.length>2?74:118,col,125);
        c.fillStyle='#335864';c.fillRect(164,31,4,162);
        label(c,figure,672,119,186,on?'#a9ffdf':'#f1fcff',497,'right');
        label(c,'g',720,131,100,'#c1dbe2',78);readout.needsUpdate=true;
        display.userData={name,mass:weight,tared:true};
      };
    }
    const left=balance('left',L),right=balance('right',R);
    const tray=group(bench,'sample-tray',S,0,0);
    shadow(tray,0,.009,0,2.98,5.38,.34);
    box(tray,0,.076,0,2.053,.126,3.96,mist,.06);
    box(tray,0,.144,0,2.024,.109,3.937,ceramic,.054);
    for(const x of [-.952,.952])box(tray,x,.238,0,.115,.168,3.87,white,.055);
    for(const z of [-1.877,1.877])box(tray,0,.238,z,1.92,.168,.127,white,.056);
    function traySeat([x,y,z],scale,radius){
      const top=y+scale*sole,bottom=.1965;
      disk(tray,x-S,(bottom+top)/2,z,radius,top-bottom,ice);
    }
    traySeat(wasteHome,wasteScale,.756);ring(tray,-.106,.223,-.57,.733,.022,steel);
    traySeat(supplyHome,supplyScale,.72);
    shadow(tray,-.086,wasteHome[1]+wasteScale*sole+.001,-.57,1.68,1.69,.34);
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
    const body=profile([[.01,.035],[.88,.035],[1.002,.045],[1.068,.078],[1.103,.148],[1.11,.236],
      [1.11,2.39],[1.11,2.53],[1.11,2.63],[1.11,2.72],[1.114,2.80],[1.146,2.834]],glassShape);
    const lip=profile(Array.from({length:15},(_,j)=>{
      const a=TAU*j/14;return [1.126+.053*Math.cos(a),2.84+.045*Math.sin(a)];
    }),glassShape);
    // The liquid crosses the crest of the actual rolled lip along its
    // pinched centerline, not the nominal radius/height of the cylinder.
    // Use these emitted glass vertices as the same datum in both directions.
    const lipPosition=lip.attributes.position, lipUv=lip.attributes.uv, lipCrest=[];
    for(let i=0;i<lipPosition.count;i++)if(lipUv.getX(i)===0)
      lipCrest.push([lipPosition.getX(i),lipPosition.getY(i)]);
    const axis=(r,y,c,s)=>[r*c,y,r*s];
    // Preserve the rounded exterior heel. The actual inside base of the
    // cylindrical teaching cup must cover the liquid's entire flat footprint.
    // Share F with the fluid and the incoming jet; a separately raised ring
    // let the smallest nonempty film both float at the centre and pierce glass
    // at the edges. Extend the flat face past I to cover both mesh tessellations.
    const foot=profile([[0,sole],[.883,sole],[.992,.033],[1.065,.055],[1.098,.097],[1.09,.145],[1.077,F],[.951,F],[0,F]],axis);
    // Keep body and foot as the original conservative swept-shape envelope
    // for supplySilhouette. The actual lower glass is one closed, seated
    // heel on the external union instead of two nested outer surfaces.
    // The existing wall, floor datum and open rolled lip stay in place.
    const unionY=.12775,unionR=1.092875,
      exteriorRows=[[0,sole],[.883,sole],[.992,.033],[1.065,.055],[1.098,.097],[unionR,unionY],[1.103,.148],
        [1.11,.236],[1.11,2.39],[1.11,2.53],[1.11,2.63],[1.11,2.72],[1.114,2.80],[1.146,2.834]],
      wallStart=6,heelRows=[...exteriorRows.slice(0,wallStart+1),[1.077,F],[.951,F],[0,F]],
      wallRows=exteriorRows.slice(wallStart),
      heelGlass=profile(heelRows,axis),outerGlass=profile(wallRows,glassShape);
    // Smooth the shared exterior heel/side seam using the true same
    // outline. The lower face keeps its original separate gloss recipe.
    const exterior=profile(exteriorRows,glassShape),jointNormal=exterior.attributes.normal,
      heelNormal=heelGlass.attributes.normal,outerNormal=outerGlass.attributes.normal;
    for(let i=0;i<112;i++){
      const j=wallStart*112+i,v=[jointNormal.getX(j),jointNormal.getY(j),jointNormal.getZ(j)];
      heelNormal.setXYZ(j,...v);outerNormal.setXYZ(i,...v);
    }
    exterior.dispose();resources.delete(exterior);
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
        defines:{KIND:mode},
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
          '   if(!gl_FrontFacing){k=.045+.45*edge+.07*ends+.14*strip+.17*shine;}',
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
          // A calibrated liquid/glass boundary, not a second free meniscus.
          // A subdued tint remains visible through the transparent heel.
          '   c=mix(vec3(.76,.91,.939),vec3(.218,.569,.65),.28+.52*edge);',
          '   k=.24+.26*edge;',
          ' #else',
          '   float top=band(st.y,1.,.031),bottom=band(st.y,0.,.118);',
          '   c=mix(vec3(.81,.945,.978),vec3(.153,.547,.675),.48-.41*st.y+.39*edge+.21*strip);',
          '   c=mix(c,dark,.29*bottom+.63*top);c=mix(c,pale,clamp(.36*light+.34*band(st.y,.954,.013),0.,1.));',
          '   k=.37+.26*edge+.16*top+.17*bottom+.14*light;',
          '   if(!gl_FrontFacing)k=.25+.31*edge+.28*top;',
          ' #endif',
          ' gl_FragColor=vec4(c,clamp(k,0.,1.)); }'
        ].join('\n')
      }));
    }
    const wallBack=optical(0,T.BackSide),wallFront=optical(0,T.FrontSide),rim=optical(1,T.FrontSide);
    // The existing physical glass rim carries the selection, no billboard,
    // hidden target or extra mesh changes the shape/quantity of its contents.
    const armedRim=phong('#dc9937','#fff5d4',86,{transparent:true,opacity:.91});
    // The A/B decal uses the same local floor and capacity calibration as
    // their liquid. Cylinder UV v runs upward, canvas rows run downward.
    const level=(m,limit=capacity)=>clamp(m/limit,0,1)*2.41;
    const massRuleSpan=2.82,massRuleCenter=F+level(capacity)/2;
    const ruleRow=(m,h)=>h*(.5-(F+level(m)-massRuleCenter)/massRuleSpan);
    const massRuleMap=paint(384,768,(c,w,h)=>{
      for(let grams=0;grams<=capacity;grams+=30){
        const y=ruleRow(grams,h),major=grams===90||grams===180,len=major?101:62;
        c.fillStyle='#effaff';c.fillRect(108-len,y-5,len+1,10);
        c.fillStyle='#102836';c.fillRect(108-len,y-3,len,6);
        if(major){
          c.fillStyle='#f5fbff';c.fillRect(110,y-52,268,104);
          label(c,grams+' g',244,y,116,'#102836',242);
        }
      }
    });
    const massRuleInk=flat('#ffffff',{map:massRuleMap,transparent:true,depthWrite:false});
    const massRuleArc=1.00,cupRuleStart={a:-1.51,b:-.73};
    const massRuleStrips=Object.fromEntries(['a','b'].map(k=>[k,own(new T.CylinderGeometry(1.114,1.114,massRuleSpan,42,1,true,cupRuleStart[k],massRuleArc))]));
    const tagGeometry=own(new T.CylinderGeometry(1.117,1.117,.546,36,1,true,-.641,.64));
    const weighedCupBadges=Object.fromEntries([['a',-.21],['b',-1.24]].map(([k,start])=>[k,own(new T.CylinderGeometry(1.117,1.117,.43,36,1,true,start,.43))]));
    function badge(text,bg){
      return flat('#fff',{map:paint(256,195,(c,w,h)=>{
        c.fillStyle=bg;c.fillRect(0,0,w,h);
        label(c,text,128,105,156,'#ffffff',235);
      }),side:T.FrontSide});
    }
    const tagA=badge('A','#19796c'),tagB=badge('B','#a55a23'),
      tagWaste=badge('OUT','#475670'),tagWater=badge('H₂O','#286391'),tagStock=badge('MIX','#366374');
    const layer=(g,geo,mat,order)=>{const o=mesh(g,geo,mat);o.renderOrder=order;return o;};

    // Hydrostatic surface in the tilted cup's local coordinates. While
    // pouring, solve for the tilt that brings the liquid just to the spout.
    // Slice a cylinder by y=h+x*slope so the surface remains level in world
    // space. The partial circular segment shrinks smoothly all the way to 0.
    const maxHeight=H-F;
    function tiltFor(depth,head){
      if(head===undefined&&depth<.00001)return half-.001;
      let lo=0,hi=half-.0001;
      for(let k=0;k<16;k++){
        const a=(lo+hi)/2,m=Math.tan(a);let sum=0;
        let base=maxHeight-I*m;
        if(head!==undefined){
          base=-Infinity;
          for(const [x,y] of lipCrest)base=Math.max(base,y-F-x*m);
          base+=head/Math.cos(a);
        }
        for(let i=0;i<64;i++){
          const x=sectionX[i];
          sum+=clamp(head===undefined?maxHeight-(I-x)*m:base+x*m,0,maxHeight)*sectionWeight[i]/32;
        }
        if(sum>depth)lo=a;else hi=a;
      }
      return (lo+hi)/2;
    }
    function stripGeometry(n,top){
      const geom=own(new T.BufferGeometry()),idx=[];
      for(const attr of ['position','normal','uv']){
        const size=attr==='uv'?2:3;
        geom.setAttribute(attr,new T.BufferAttribute(new Float32Array((n+1)*size*2),size).setUsage(T.DynamicDrawUsage));
      }
      for(let j=0;j<n;j++){
        const k=j*2;
        if(top)idx.push(k,k+2,k+1,k+2,k+3,k+1);
        else idx.push(k,k+1,k+2,k+1,k+3,k+2);
      }
      geom.setIndex(idx);geom.boundingSphere=new T.Sphere(new T.Vector3(0,H/2,0),2);return geom;
    }
    // Dissolved salt is colorless: one optical material recipe leaves
    // the virtual mass fraction to the existing, independently revealed data.
    function fluid(g,name,limit){
      const obj=group(g,'liquid-'+name),side=stripGeometry(128,false),surface=stripGeometry(64,true),
        bottom=stripGeometry(64,false);
      const waterBack=optical(3,T.BackSide),waterFront=optical(3,T.FrontSide),
        meniscus=optical(2,T.DoubleSide),contactInk=optical(4,T.FrontSide);
      layer(obj,side,waterBack,2);layer(obj,surface,meniscus,4);layer(obj,side,waterFront,7);
      // The lifted or tilted vessel can be viewed through its glass heel.
      // The exact wet footprint closes at the existing internal floor; it
      // must never look like a detached surface floating above dry glass.
      // Outward/downward only: retain the original top/side appearance.
      const wetFoot=layer(obj,bottom,contactInk,2.75);
      wetFoot.name='liquid-glass-floor-contact-'+name;wetFoot.visible=false;
      let prevD=-1,prevA=-1;
      return function update(q,angle){
        const mass=q.mass,depth=level(mass,limit);obj.visible=mass>0;
        obj.userData={depth,capacity:limit,mass,fraction:q.fraction};
        g.userData={depth,capacity:limit,mass,salt:q.salt,water:q.water,fraction:q.fraction};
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
              sum+=Math.max(0,guess+slope*sectionX[j])*sectionWeight[j]/32;
            }
            if(sum>depth)high=guess;else low=guess;
          }
          offset=(low+high)/2;loX=clamp(-offset/slope,-I,I);
        }
        offset=Math.min(offset,maxHeight-slope*I);
        const arc=Math.acos(clamp(loX/I,-1,1));
        const sideAtt=side.attributes,topAtt=surface.attributes,bottomAtt=bottom.attributes;
        const topNormalX=-Math.sin(angle),topNormalY=Math.cos(angle);
        let resolvedDepth=false;
        for(let j=0;j<=128;j++){
          const t=(j/64-1)*arc,x=I*Math.cos(t),z=I*Math.sin(t);
          const y=F+Math.max(0,offset+slope*x);
          for(let f=0;f<=1;f++){
            const k=j*2+f;
            sideAtt.position.setXYZ(k,x,f?y:F,z); sideAtt.normal.setXYZ(k,x/I,0,z/I);sideAtt.uv.setXY(k,j/128,f);
          }
          if(j<=64){
            for(let f=0;f<=1;f++){
              const k=j*2+f;
              topAtt.position.setXYZ(k,x,y,f?z:-z);
              topAtt.normal.setXYZ(k,topNormalX,topNormalY,0);topAtt.uv.setXY(k,j/64,f);
              bottomAtt.position.setXYZ(k,x,F,f?z:-z);
              bottomAtt.normal.setXYZ(k,0,-1,0);bottomAtt.uv.setXY(k,j/64,f);
              if(Math.fround(y)>Math.fround(F))resolvedDepth=true;
            }
          }
        }
        // A positive model trace shorter than the mesh's own Float32
        // resolution retains its original numerical readout but receives
        // no extra coincident face. Empty/reset/cancel remain parent-gated.
        wetFoot.visible=resolvedDepth;
        for(const a of [sideAtt,topAtt,bottomAtt])for(const field in a)a[field].needsUpdate=true;
      };
    }
    function beaker(name,tag,scale=1,limit=capacity){
      const g=group(scene,'beaker-'+name);
      g.scale.setScalar(scale);
      layer(g,outerGlass,wallBack,1).name='free-glass-exterior-back';
      layer(g,heelGlass,rim,3).name='free-glass-heel';
      layer(g,outerGlass,wallFront,8).name='free-glass-exterior-front';
      const outlet=layer(g,lip,rim,9);
      if(isCup(name))for(const [side,yaw] of [['front',0],['rear',PI]]){
        const rule=layer(g,massRuleStrips[name],massRuleInk,10);
        rule.name='mass-rule-'+name+'-'+side;rule.position.y=massRuleCenter;rule.rotation.y=yaw;
      }
      if(tag)for(const yaw of [0,PI]){
        const decal=mesh(g,weighedCupBadges[name]??tagGeometry,tag,0,isCup(name)?2.045:2.095,0);
        if(isCup(name))decal.name='cup-id-'+name+'-'+(yaw===0?'front':'rear');
        decal.rotation.y=yaw;
      }
      const update=fluid(g,name,limit);
      function set(x,y,z,q=clean,angle=0,yaw=0){
        g.visible=true;g.position.set(x,y,z);
        g.rotation.set(0,yaw,-angle,'YXZ');update(q,angle);
      }
      function hide(){g.visible=false;update(clean,0);}
      return {g,set,hide,scale,limit,mark(on){outlet.material=on?armedRim:rim;}};
    }
    const stock=beaker('stock',tagStock,1.066,200),a=beaker('a',tagA),b=beaker('b',tagB),sample=beaker('sample',tagWaste,wasteScale),jug=beaker('water',tagWater,supplyScale);
    const boat=group(scene,'porcelain-boat');
    const boatShape=(r,y,c,s)=>[r*(1.177*c+.245*Math.pow(Math.max(c,0),9)),y+.072*r*Math.pow(c,4),.825*r*s];
    mesh(boat,profile([[.005,.016],[.53,.016],[.62,.045],[.68,.086],[.94,.342],[1,.461],[1,.49]],boatShape),glaze);
    mesh(boat,profile([[1,.49],[.992,.515],[.957,.528],[.928,.511],[.845,.364],[.643,.164],[.552,.129],[.01,.129]],boatShape),ceramic);
    mesh(boat,profile([[.983,.447],[1.002,.475],[1.002,.494]],boatShape),metal('#ddb069',.24));
    const salt=group(boat,'dry-salt',0,.129,0);
    // The old skirt extended below the rounded porcelain. Seat its toe on
    // the inner shelf (r <= .552), then flare to the old upper mound.
    const minRise=1.07;
    let peak=0;
    const granular=phong('#f9fbff','#d8f6ff',68);
    mesh(salt,profile([[.52,0],[.69,.146],[.486,.32],[.24,.485],[.07,.527],[.01,.529]],(r,y,c,s)=>{
      const p=boatShape(r,y,c,s);if(y===0)p[1]/=minRise;return p;
    }),granular);
    const grains=own(new T.InstancedMesh(cube,granular,628));
    salt.add(grains);let seed=0xbedd;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const grain=new T.Object3D(),grainTint=new T.Color();
    for(let i=0;i<grains.count;i++){
      const radius=Math.sqrt(rnd()),az=rnd()*TAU,k=.035+.057*rnd();
      // Fold only the low outer seeds into the shoulder; keep their angles,
      // cube sizes, original summit and all 628 instances.
      const reach=radius*(1-.105*ease(radius,.75,1));
      grain.position.set(reach*.814*Math.cos(az),.54*(1-radius**1.7)+rnd()*.085,reach*.563*Math.sin(az));
      grain.rotation.set(rnd()*3,rnd()*3,rnd()*3);grain.scale.set(k,k*(.75+.34*rnd()),k);
      grain.updateMatrix();
      const e=grain.matrix.elements,halfY=(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))/2;
      // Conservatively enclose the rotated cube. As the mound shrinks by r
      // it slides <= .35*(1-r^3) towards the spout. The two inner slopes
      // stay below this envelope (.552/.608 breakpoints pulled inward).
      const rho=1.001*(Math.hypot(e[12]/1.177,e[14]/.825)+.9*k/.825);
      const floor=.072*rho+Math.max(0,.39*(rho-.53),rho-.59);
      e[13]=Math.max(e[13],halfY+floor/minRise);
      peak=Math.max(peak,e[13]+halfY);
      grains.setMatrixAt(i,grain.matrix);
      grains.setColorAt(i,grainTint.setHSL(.55,.32,.792+rnd()*.207));
    }
    const stir=group(scene,'glass-stirrer');
    const rodMat=metal('#addce4',.5);
    disk(stir,0,1.723,0,stirRadius,3.446,rodMat);
    const cap=own(new T.SphereGeometry(.06,18,14));
    mesh(stir,cap,rodMat);mesh(stir,cap,rodMat,0,3.446,0);
    // At full immersion the handle leans about Z. Use the actual support
    // point of its faceted end, not the nominal sphere radius. The stock
    // glass and its liquid scale together; the stirring rod does not.
    const stirLean=.089,tipVertices=cap.attributes.position,sinLean=Math.sin(stirLean),cosLean=Math.cos(stirLean);
    let tipReach=0;
    for(let i=0;i<tipVertices.count;i++)
      tipReach=Math.max(tipReach,sinLean*tipVertices.getX(i)-cosLean*tipVertices.getY(i));
    function stirSeat(swirl){
      const nominal=D+F+.16,base=Math.fround(F),top=Math.fround(F+stock.g.userData.depth);
      if(!(top>base))return nominal; // no separate surface in the rendered mesh
      // Only deepen the final downstroke, once the shaft is inside the rim.
      const shallow=stock.g.position.y+stock.scale*mix(base,top,.45)+tipReach;
      return mix(nominal,Math.min(nominal,shallow),ease(swirl,.90,1));
    }
    disk(stir,0,3.31,0,.064,.105,teal);disk(stir,0,3.21,0,.061,.033,white);
    // Park the spatula on the clear strip behind the catch cup. Its flat
    // handle rests on the ceramic deck, not through the supply glass floor.
    const spoon=group(tray,'sample-spatula',-.366,.144+.109/2+.063/2-.004,-1.565);
    box(spoon,.389,.004,0,1.134,.063,.117,steel,.03);
    box(spoon,.544,.029,0,.7,.056,.146,teal,.027);
    const spoonBowl=mesh(spoon,profile([[.02,.002],[.61,.025],[1,.099],[.98,.122],[.5,.061],[.003,.036]],
      (r,y,x,z)=>[.346*r*x,y,.19*r*z],48),chrome,-.095,0,0);
    spoonBowl.rotation.z=.085;
    const fx=root.SaltEffects?.create(T);
    if(fx){
      scene.add(fx.object);
      // Let the existing depth-writing grains draw before the free surface.
      // Its depth test then tints only submerged fragments, even mid-crossing.
      const crystals=fx.object.getObjectByName('salt-crystals');
      if(crystals)crystals.renderOrder=3.5; // after the glass foot (3), before water (4)

    }
    // Mount the cumulative counter on the tray's front lip, clear of the supply vessel.
    const wasteTag=group(tray,'waste-total',-.05,.207,2.12);wasteTag.rotation.x=-1.14;
    box(wasteTag,0,0,0,1.93,.54,.199,ink,.074);
    const wasteMap=paint(512,144);
    plate(wasteTag,0,0,.106,1.78,.428,flat('#fff',{map:wasteMap}),false);
    // The catch vessel is still ordinary, unpierced glass. A docked pickup
    // scavenges through the three open slots above its floor; the line rises
    // inside the mouth, clears the lip, then seats in the disposal dock.
    const intakeX=S+.34,intakeZ=-.89,drainIntake=wasteHome[1]+wasteScale*F;
    const dockX=4.335,dockZ=-.973,dockFloor=.144+.109/2;
    const dock=group(tray,'waste-disposal-dock',dockX-S,dockFloor,dockZ);
    const dockWall=mesh(dock,profile([[0,0],[.116,0],[.142,.026],[.142,.49],[.129,.523],
      [.095,.537],[.071,.537],[.066,.522],[.066,.451],[.057,.421],[0,.421]],axis),slate);
    dockWall.name='waste-disposal-socket';
    ring(dock,0,.506,0,.129,.008,teal);
    ring(dock,0,.533,0,.075,.008,chrome);
    ring(dock,0,.041,0,.137,.009,steel);
    const drainCollar=group(scene,'waste-drain-inlet',intakeX,drainIntake,intakeZ);
    // Sector feet leave real, full-height openings to the floor, including
    // when only a very shallow film remains. No solid disc covers the bore.
    const slotFoot=profile([[.049,0],[.082,0],[.082,.055],[.049,.055],[.049,0]],
      (r,y,c,z)=>[r*c,y,r*z],60);
    const dropFootSeams=[];
    const indices=slotFoot.index.array;
    for(let i=0;i<indices.length;i+=6){
      const j=indices[i]%60;
      if(j%20<12)dropFootSeams.push(...indices.subarray(i,i+6));
    }
    slotFoot.setIndex(dropFootSeams);
    mesh(drainCollar,slotFoot,chrome);
    // Close the metal itself at the sides of each slot (not the open passage).
    const shoulders=own(new T.BufferGeometry()),shoulderVertices=[];
    for(let leg=0;leg<3;leg++)for(const j of [20*leg,20*leg+12]){
      const a=TAU*j/60,c=Math.cos(a),sn=Math.sin(a);
      const p=[.049*c,0,.049*sn],q=[.082*c,0,.082*sn],r=[.049*c,.055,.049*sn],s=[.082*c,.055,.082*sn];
      shoulderVertices.push(...p,...q,...r,...q,...s,...r);
    }
    shoulders.setAttribute('position',new T.Float32BufferAttribute(shoulderVertices,3));shoulders.computeVertexNormals();
    mesh(drainCollar,shoulders,phong('#93aebc','#dfecf0',104,{side:T.DoubleSide}));
    // Preserve the .049 pickup throat below the hose end. The annular
    // shoulder seats the real tube at its unchanged .066 start; a wider
    // upper bore and a small entry bevel clear the .062 outer wall.
    mesh(drainCollar,profile([[.049,.055],[.082,.055],[.087,.069],[.078,.104],
      [.068,.116],[.0645,.116],[.0635,.110],[.0635,.066],[.049,.066],[.049,.055]],axis,60),chrome);
    const stem=drainIntake+.066,outlet=dockFloor+.458;
    const tubeCurve=new T.CatmullRomCurve3([
      [intakeX,stem,intakeZ],[intakeX,drainIntake+.275,intakeZ],[intakeX,1.93,intakeZ],
      [4.025,2.23,-.900],[4.213,2.275,-.944],[4.344,2.156,dockZ],
      [dockX,1.58,dockZ],[dockX,1.02,dockZ],[dockX,outlet,dockZ]
    ].map(p=>new T.Vector3(...p)),false,'centripetal');
    const drainSteps=112,drainSides=20;
    const tubeShell=mesh(scene,new T.TubeGeometry(tubeCurve,drainSteps,.062,drainSides,false),
      phong('#a6c6d2','#d9f6f8',85,{transparent:true,opacity:.49,depthWrite:false}));
    tubeShell.name='waste-drain-tube';tubeShell.renderOrder=7;
    const drainMap=paint(160,20,(c,w,h)=>{
      const a=c.createLinearGradient(0,0,w,0);
      for(const [x,k] of [[0,'#6baab2'],[.17,'#a0d5d8'],[.29,'#c7e9e8'],[.46,'#74aeb4'],[.65,'#95c6ca'],[1,'#6baab2']])a.addColorStop(x,k);
      c.fillStyle=a;c.fillRect(0,0,w,h);
    });
    drainMap.wrapS=T.RepeatWrapping;drainMap.repeat.x=2;
    const drainMaterial=flat('#8ac6d8',{map:drainMap,transparent:true,opacity:0,depthWrite:false});
    const drainFluid=mesh(scene,new T.TubeGeometry(tubeCurve,drainSteps,.036,drainSides,false),drainMaterial);
    drainFluid.name='waste-drain-flow';drainFluid.renderOrder=6;drainFluid.visible=false;
    const pickupFilm=mesh(drainFluid,new T.CylinderGeometry(.036,.036,.066,drainSides,1,true),
      drainMaterial,intakeX,drainIntake+.033,intakeZ);
    pickupFilm.name='waste-drain-pickup-flow';pickupFilm.renderOrder=6;
    function drainEffect(active,progress=0){
      drainFluid.visible=active;
      if(!active)return;
      drainMap.offset.x=-progress*.72;
      drainMaterial.opacity=.91*ease(progress,0,.07)*(1-ease(progress,.93,1));
    }
    let lastWaste=-1;
    function wasteTotal(q){
      if(lastWaste===q.mass)return;lastWaste=q.mass;
      const c=wasteMap.image.getContext('2d');
      shade(c,512,144,[[0,'#173847'],[1,'#102a37']]);
      label(c,'OUT',108,74,80,'#bcd8e8',194);
      const n=q.mass>0&&q.mass<.01?'<0.01':+(q.mass.toPrecision(6));
      label(c,n+' g',487,74,78,'#f5fbfc',278,'right');
      wasteMap.needsUpdate=true;wasteTag.userData={mass:q.mass,cumulative:true};
    }

    const homes={
      a:[L,D,Z],b:[R,D,Z],stock:[R,D,Z],
      waste:wasteHome,supply:supplyHome
    };
    const cups={a,b,stock,waste:sample,supply:jug};
    const aquaText='#8df5dd',honey='#ffc886',blueText='#a8deff';
    const landing=[-.98,.023,1.138];
    function rest(k,q){cups[k].set(...homes[k],q);}
    function parkedStir(){
      stir.position.set(stirParkX,stirParkY,-1.723);stir.rotation.set(half,0,0);
    }
    function parkBoat(){
      boat.position.set(L,D,Z);boat.rotation.set(0,0,0);
    }
    function pickRoute(m){
      if(m.kind==='addWater'){
        const to=isCup(m.to)?m.to:isCup(m.from)?m.from:null;
        return to?{from:'supply',to}:null;
      }
      if(m.kind==='discard')return isCup(m.from)?{from:m.from,to:'waste'}:null;
      if(m.kind==='transfer')return isCup(m.from)&&isCup(m.to)&&m.from!==m.to?{from:m.from,to:m.to}:null;
      return null;
    }
    const snap=(t,a,b)=>ease(t,a,b);
    const departStart=.365,departEnd=.588,arriveStart=.41652,arriveEnd=.63952;
    function transit(t){
      // The seated cup is first lifted vertically; the receiving rim is
      // cleared before it moves laterally. Tilt only over the destination.
      const up=snap(t,.035,.18)*(1-snap(t,.825,.985));
      const reach=snap(t,.18,.29)*(1-snap(t,.718,.825));
      const tilt=snap(t,.28,.359)*(1-snap(t,.675,.728));
      const depart=snap(t,departStart,departEnd),arrive=snap(t,arriveStart,arriveEnd);
      return {t,up,reach,tilt,depart,arrive,jet:clamp((t-departStart)/.28)};
    }
    function transferJet(t,jet){
      // SaltEffects shifts its leading edge at .184 and its trailing edge
      // at .721-.905. Keep the jet rooted until the last departure and
      // its final tip visible until the same model packet reaches the cup.
      if(t<=arriveStart)return jet;
      if(t<=departEnd)return mix(.184,.721,(t-arriveStart)/(departEnd-arriveStart));
      if(t<=arriveEnd)return mix(.721,.905,(t-departEnd)/(arriveEnd-departEnd));
      return clamp(.905+(t-arriveEnd)/.28);
    }
    // Azimuth zero is the pinched pouring lip of the actual shared glass geometry.
    // Keep placement and the flowing jet on this one physical outlet datum.
    const cupLip=new T.Vector3().fromBufferAttribute(lip.attributes.position,0),cupLipWorld=new T.Vector3();
    function liftedCupPose(from,to,phase,angle,returnTo=null){
      const c=cups[from],src=homes[from],dest=homes[to],rs=cups[to].scale;
      const yaw=Math.atan2(src[2]-dest[2],dest[0]-src[0]);
      const cs=Math.cos(yaw),sn=Math.sin(yaw),g=c.scale;
      const dx=(cupLip.x*Math.cos(angle)+cupLip.y*Math.sin(angle))*g;
      const dy=(cupLip.y*Math.cos(angle)-cupLip.x*Math.sin(angle))*g;
      const rim=dest[1]+rs*H;
      // A conservative clearance also accounts for the underside of the
      // tilted cylinder. The liquid surface is horizontal in world space.
      // A low waste receiver must not cause an A→waste path to cross the
      // taller, inactive B vessel on its way across the deck.
      const safePlane=Math.max(rim,D+H+.07);
      const baseY=Math.max(safePlane+.153+g*1.20*Math.sin(angle),rim+.65-dy);
      const inlet=[dest[0]-.22*rs*cs,dest[2]+.22*rs*sn];
      const lodge=returnTo?snap(phase.t,.72,.824):0;
      const destHome=returnTo||src;
      const x=mix(mix(src[0],destHome[0],lodge),inlet[0]-dx*cs,phase.reach);
      const y=mix(mix(src[1],destHome[1],lodge),baseY,phase.up);
      const z=mix(mix(src[2],destHome[2],lodge),inlet[1]+dx*sn,phase.reach);
      return {x,y,z,angle,yaw:yaw*phase.up};
    }
    function liftSource(from,to,q,phase,returnTo=null){
      const c=cups[from];
      // A↔B tilts to the true outlet. Until departure begins (and after
      // it has stopped) the visible meniscus must not clear the glass crest.
      // Only while mass actually leaves is there a shallow head over the lip.
      const transferring=isCup(from)&&isCup(to);
      const head=transferring ? .022*Math.sin(PI*phase.depart) : undefined;
      const angle=phase.tilt===0?0:phase.tilt*tiltFor(level(q.mass,c.limit),head);
      const {x,y,z,yaw}=liftedCupPose(from,to,phase,angle,returnTo);
      c.set(x,y,z,q,angle,yaw);
      c.g.updateMatrixWorld(true);
      return cupLipWorld.copy(cupLip).applyMatrix4(c.g.matrixWorld).toArray();
    }
    // A dedicated front route only for the small clean-water beaker. Putting
    // it beside the recipient before lifting/tilting keeps it out of the
    // intervening A/B cylinder and reduces the required headroom. Other pours
    // retain the existing, stronger overhead-clearance procedure.
    // Convex outline of the actual emitted glass triangles viewed along Z.
    // It bounds every point of each glass triangle, not just its vertices.
    function supplySilhouette(){
      const points=[],seen=new Set(),stack=[],rev=[];
      for(const part of [body,lip,foot]){
        const p=part.attributes.position;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),k=x+':'+y;
          if(!seen.has(k)){points.push([x,y]);seen.add(k);}
        }
      }
      points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      function pass(o,p){
        while(o.length>1&&turn(o[o.length-2],o[o.length-1],p)<=0)o.pop();
        o.push(p);
      }
      for(const p of points)pass(stack,p);
      for(let i=points.length-1;i>=0;i--)pass(rev,points[i]);
      return stack.slice(0,-1).concat(rev.slice(0,-1));
    }
    const supplyShape=supplySilhouette();
    function aboveReceivingGlass(y,z,dest,cs,sn,s){
      // While seated the supply faces straight into -Z. The relevant support
      // plane is just in front of the receiving cup's real rolled rim.
      const front=dest[2]+1.201, halfPlane=(z-front-.081)/s;
      let maxX=-Infinity,lowest=Infinity,prior=supplyShape[supplyShape.length-1];
      let a=prior[0]*cs+prior[1]*sn,b=prior[1]*cs-prior[0]*sn;
      for(const [x,v] of supplyShape){
        const c=x*cs+v*sn,d=v*cs-x*sn;
        maxX=Math.max(c,maxX);
        if(c>=halfPlane)lowest=Math.min(lowest,d);
        if((a<halfPlane)!==(c<halfPlane))
          lowest=Math.min(lowest,b+(d-b)*(halfPlane-a)/(c-a));
        a=c;b=d;
      }
      if(!Number.isFinite(lowest))return y;
      const near=1-snap(z-s*maxX,front,front+.081);
      const bottom=dest[1]+2.884+.034-s*lowest;
      return y+Math.max(0,bottom-y)*near;
    }
    function waterPose(to,remainingMass,phase){
      const t=typeof phase==='number'?clamp(phase):phase.t,c=cups.supply,src=homes.supply,dest=homes[to];
      const tilt=snap(t,.225,.308)*(1-snap(t,.716,.787));
      const angle=tilt===0?0:tilt*tiltFor(level(remainingMass,c.limit));
      const up=snap(t,.035,.142)*(1-snap(t,.862,.985));
      const across=snap(t,.138,.256)*(1-snap(t,.757,.863));
      const clear=snap(t,.255,.320)*(1-snap(t,.722,.788));
      const seat=snap(t,.320,.365)*(1-snap(t,.65,.716));
      const stageX=mix(src[0],dest[0],across),laneZ=mix(src[2],1.91,up);
      const cs=Math.cos(angle),sn=Math.sin(angle);
      const dx=c.scale*(cupLip.x*cs+cupLip.y*sn);
      const dy=c.scale*(cupLip.y*cs-cupLip.x*sn);
      // The frontmost lip arcs toward the recipient during rotation. It
      // cannot do that below the rim: bow the low approach outward just far
      // enough to clear the complete local glass envelope of A and B.
      const reachZ=dest[2]+1.256+c.scale*(1.409*cs+2.904*sn);
      const safeLane=mix(laneZ,Math.max(laneZ,reachZ),up);
      // A real aperture above the near side of the open bowl, inside its rim.
      const lipY=dest[1]+cups[to].scale*H+.255;
      // A nearly full supply needs a shallower tipping angle. Hold its
      // tall body outboard and let its real lip pour just inside the near
      // rim, then return toward the interior as the source tips farther.
      const lipZ=dest[2]+.395+.475*(1-snap(angle,.24,.90));
      // Protect the sloped readout before the beaker tilts, then rise clear of
      // the receiving rim while still on the front lane. Only thereafter close
      // the last short lateral gap to the recipient.
      const baseY=mix(src[1],1.04+c.scale*1.13*sn,up),z=mix(safeLane,lipZ+dx,seat);
      const plannedY=mix(baseY,lipY-dy,clear);
      const y=seat>0?aboveReceivingGlass(plannedY,z,dest,cs,sn,c.scale):plannedY;
      return {x:stageX,y,z,angle,yaw:half*up};
    }
    function approachWater(to,q,phase){
      const c=cups.supply,{x,y,z,angle,yaw}=waterPose(to,q.mass,phase);
      c.set(x,y,z,q,angle,yaw);
      c.g.updateMatrixWorld(true);
      cupLipWorld.copy(cupLip).applyMatrix4(c.g.matrixWorld);
      return cupLipWorld.toArray();
    }
    function stream(kind,p,source,to,q){
      const c=cups[to],g=c.g,scale=c.scale,depth=finite(g.userData.depth);
      const x=g.position.x,y=g.position.y+(F+depth)*scale,z=g.position.z;
      const target=[x,y,z];
      fx?.update({kind,progress:p,from:source,to:target,radius:I*scale*.83,
        depth:depth*scale,amount:q.mass});
    }
    function register(kind,from,to,depart,arrive,moved,extra={}){
      scene.userData={kind,from,to,depart,arrive,flow:portion(moved,Math.max(0,depart-arrive)),...extra};
    }
    function paceBalances(aa,bb,dirty=[]){
      left('A',dirty.includes('a')?null:aa.mass,dirty.includes('a'),aquaText);
      right('B',dirty.includes('b')?null:bb.mass,dirty.includes('b'),honey);
    }
    function settled(state){
      const aa=get(state,'a'),bb=get(state,'b'),discarded=get(state?.ledger,'discarded');
      rest('a',aa);rest('b',bb);rest('waste',clean);rest('supply',clean);
      stock.hide();boat.visible=false;
      paceBalances(aa,bb);wasteTotal(discarded);
      register(null,null,null,0,0,clean,{externalWaste:discarded});fx?.update(null);
    }
    function prepare(m,t){
      const when=t;
      t*=.421/.395;
      const aa=get(m.after,'a'),bb=get(m.after,'b'),all=get(m.after,'stock');
      rest('supply',clean);rest('waste',clean);
      wasteTotal(get(m.before?.ledger,'discarded'));
      b.hide();parkBoat();boat.visible=t<.421;
      const hasSalt=all.salt>0;
      if(t<.421){
        a.hide();
        const released=hasSalt?snap(t,.105,.208):1;
        const arrived=hasSalt?snap(t,.133,.24):1;
        const stockNow=quantity(all.salt*arrived,all.water);
        const dry=all.salt*(1-released);
        rest('stock',stockNow);
        salt.visible=dry>0;
        const r=Math.cbrt(dry/20);
        // Ride the rising shelf towards the lip. Correct the crown back to
        // its original height until only a trace is left.
        const slide=.35*released,seat=.129+.062*slide;
        salt.position.set(slide,seat,0);
        salt.scale.set(r,Math.max(minRise*r,1.15*r-(seat-.119)/peak),r);
        left('NaCl',t<.067?all.salt:null,true,aquaText);
        // The receiving cup is pure water until salt actually arrives.
        right(stockNow.salt>0?'混合中':'H₂O',t<.08?all.water:null,true,blueText);
        if(hasSalt){
          const up=snap(t,.032,.098)*(1-snap(t,.230,.294));
          const reach=snap(t,.071,.119)*(1-snap(t,.205,.255));
          const pivot=snap(t,.096,.126)*.87*(1-snap(t,.205,.252));
          const kx=1.418*Math.cos(pivot)+.575*Math.sin(pivot);
          const ky=.575*Math.cos(pivot)-1.418*Math.sin(pivot);
          boat.position.set(mix(L,R-.38-kx,reach),mix(D,4.51-ky,up)+.67*Math.sin(PI*up),Z);
          boat.rotation.z=-pivot;
          const from=[boat.position.x+kx,boat.position.y+ky,Z];
          stream('mix',clamp((t-.112)/.123),from,'stock',quantity(all.salt,0));
          const swirl=snap(t,.253,.32)*(1-snap(t,.372,.416)),n=t*129;
          const bring=snap(swirl,.24,.61),tilt=half*(1-snap(swirl,.16,.9));
          // Translate only the approach/return. The displacement is exactly zero
          // at full engagement, preserving the original in-glass pose even at float precision.
          const x=mix(S+.759,R+.29*Math.cos(n),bring)+(stirParkX-(S+.759))*(1-bring);
          const z=mix(0,Z+.29*Math.sin(n),bring)-1.723*Math.sin(tilt)*(1-snap(swirl,.62,.85));
          stir.position.set(x,mix(stirParkY,stirSeat(swirl),swirl)+3.70*Math.sin(PI*swirl),z);
          stir.rotation.set(tilt,0,-swirl*stirLean);
        }else fx?.update(null);
        register('prepare','salt','stock',released,arrived,quantity(all.salt,0),{
          dry:quantity(dry,0),externalWaste:clean
        });
        return;
      }
      if(when<.695){
        const p=clamp((when-.395)/.3),phase=transit(p);
        const aaNow=between(clean,aa,phase.arrive),stockNow=between(all,bb,phase.depart);
        rest('a',aaNow);
        if(aa.mass>0){
          const from=liftSource('stock','a',stockNow,phase);
          stream('split',phase.jet,from,'a',aa);
        }else{rest('stock',stockNow);fx?.update(null);}
        paceBalances(aaNow,stockNow,['a','b']);
        if(aa.mass>0)register('prepare','stock','a',phase.depart,phase.arrive,aa,{externalWaste:clean});
        else register('prepare',null,null,0,0,clean,{externalWaste:clean});
        return;
      }
      const p=clamp((when-.695)/.305),phase=transit(p);
      const bbNow=portion(bb,phase.arrive),stockNow=portion(bb,1-phase.depart);
      rest('a',aa);
      if(p>.183)rest('b',bbNow);
      if(bb.mass>0){
        const from=liftSource('stock','b',stockNow,phase,landing);
        stream('split',phase.jet,from,'b',bb);
      }else{
        liftSource('stock','b',clean,{...phase,tilt:0,reach:0},landing);fx?.update(null);
      }
      paceBalances(aa,bbNow,['a','b']);
      if(bb.mass>0)register('prepare','stock','b',phase.depart,phase.arrive,bb,{externalWaste:clean});
      else register('prepare',null,null,0,0,clean,{externalWaste:clean});
    }
    function carry(m,t,route){
      const {from,to}=route,p=transit(t),moving=m.moved;
      const oldWaste=get(m.before?.ledger,'discarded');
      const nowA=between(get(m.before,'a'),get(m.after,'a'),from==='a'?p.depart:to==='a'?p.arrive:0);
      const nowB=between(get(m.before,'b'),get(m.after,'b'),from==='b'?p.depart:to==='b'?p.arrive:0);
      const drain=to==='waste'?snap(t,.69,.96):0;
      const shownWaste=to==='waste'?portion(moving,p.arrive*(1-drain)):clean;
      if(to==='waste'&&drain>0&&drain<1&&p.arrive>0)drainEffect(true,(t-.69)/.27);
      const externalWaste=to==='waste'?quantity(oldWaste.salt+moving.salt*p.arrive*drain,
        oldWaste.water+moving.water*p.arrive*drain):oldWaste;
      if(from!=='a')rest('a',nowA);
      if(from!=='b')rest('b',nowB);
      rest('waste',shownWaste);
      if(from!=='supply')rest('supply',clean);
      stock.hide();boat.visible=false;
      const source=from==='a'?nowA:from==='b'?nowB:portion(moving,1-p.depart);
      const start=from==='supply'?approachWater(to,source,p):liftSource(from,to,source,p);
      // A discarded sample uses the same physical departure and arrival
      // phases. Keep its departing jet on the lip and its last detached
      // packet in view until it reaches the catch cup; drainage is later.
      const jet=m.kind==='transfer'||m.kind==='discard'?transferJet(t,p.jet):p.jet;
      stream(from==='supply'?'water':to==='waste'?'decant':'split',jet,start,to,moving);
      // A tilted, disconnected cup cannot weigh anything. Keep affected
      // readouts undisclosed until the completed snapshot is handed back.
      paceBalances(nowA,nowB,[from,to]);wasteTotal(oldWaste);
      register(m.kind,from,to,p.depart,p.arrive,moving,{externalWaste});
    }
    function arrange(o){
      parkedStir();drainEffect(false);
      const m=o.motion,t=clamp(finite(m?.progress));
      if(!m||!m.after){settled(o.state);return;}
      if(t>=1){settled(m.after);return;}
      if(m.kind==='prepare'){prepare(m,t);return;}
      const route=pickRoute(m);
      if(!route||!m.moved||!(m.moved.mass>0)||!m.before){settled(o.state);return;}
      carry(m,t,route);
    }
    // Freeze the usable observation frame through either clean-water pour.
    // Project the same physical sweep when idle and when pouring; only a user
    // orbit/zoom or a genuine resize can then move the unchanged comparison.
    let waterProjection=null;
    function waterEnvelope(){
      if(sharedWaterSweep)return sharedWaterSweep;
      const scale=cups.supply.scale;
      const local=[];
      // The cylindrical wall is bounded by a slightly circumscribed polygon;
      // the protruding glass lip has its own measured support points.
      const n=14,r=1.196/Math.cos(Math.PI/n);
      for(let i=0;i<n;i++){
        const t=2*Math.PI*i/n;
        for(const y of [0,2.88])local.push(new T.Vector3(Math.cos(t)*r*scale,y*scale,Math.sin(t)*r*scale));
      }
      const lp=lip.attributes.position,outer=new T.Vector3();
      for(let i=0;i<lp.count;i++){
        outer.fromBufferAttribute(lp,i);
        if(outer.x>1.195)local.push(outer.clone().multiplyScalar(scale));
      }
      const unique=[...new Map(local.map(v=>[v.toArray().map(x=>Math.round(x*1350)).join(','),v])).values()];
      const eul=new T.Euler(0,0,0,'YXZ'),quat=new T.Quaternion(),v=new T.Vector3();
      const phases=[...new Set([...Array.from({length:45},(_,i)=>i/44),.142,.256,.308,.320,.365,.588,.65,.716,.757,.787,.825,.862,.985])];
      const low=new T.Vector3(),high=new T.Vector3();
      const tape=new Float32Array(2*phases.length*8*3);
      let nout=0;
      for(const to of ['a','b'])for(const t of phases){
        low.set(Infinity,Infinity,Infinity);high.set(-Infinity,-Infinity,-Infinity);
        for(const amount of [.001,.1,2,6,12,20,45,90,145,180]){
          const phase=transit(t),{x,y,z,angle,yaw}=waterPose(to,amount*(1-phase.depart),phase);
          quat.setFromEuler(eul.set(0,yaw,-angle,'YXZ'));
          for(const v0 of unique){
            v.copy(v0).applyQuaternion(quat);v.set(v.x+x,v.y+y,v.z+z);
            low.min(v);high.max(v);
          }
        }
        for(const x of [low.x,high.x])for(const y of [low.y,high.y])for(const z of [low.z,high.z]){
          tape[nout++]=x;tape[nout++]=y;tape[nout++]=z;
        }
      }
      sharedWaterSweep=tape.subarray(0,nout);
      return sharedWaterSweep;
    }

    // A transfer/discard uses the same authored cup pose for its view bounds.
    // Cover the whole admissible tilt range, independent of the recipe or the
    // current time. The expanded convex envelope keeps under- and rear views
    // usable without changing magnification while the water is in flight.
    function comparisonCupEnvelope(){
      if(sharedCupSweep)return sharedCupSweep;
      const phases=[...new Set([...Array.from({length:97},(_,i)=>i/96),.035,.18,.28,.29,.359,.675,.718,.728,.825,.985])];
      const tape=[];
      for(const [from,to] of [['a','b'],['b','a'],['a','waste'],['b','waste']])for(const t of phases){
        const phase=transit(t),limit=phase.tilt>0?16:0;
        for(let i=0;i<=limit;i++){
          const {x,y,z,angle,yaw}=liftedCupPose(from,to,phase,phase.tilt*half*i/16);
          const sy=Math.sin(yaw),cy=Math.cos(yaw),sa=Math.sin(angle),ca=Math.cos(angle);
          tape.push(x,y,z,cy*ca,-sa,-sy*ca,cy*sa,ca,-sy*sa,sy,0,cy);
        }
      }
      sharedCupSweep=Float32Array.from(tape);
      return sharedCupSweep;
    }
    const lp=lip.attributes.position, lipBounds=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity];
    for(let i=0;i<lp.count;i++){
      const x=lp.getX(i),y=lp.getY(i),z=lp.getZ(i);
      if(x<1.196)continue;
      lipBounds[0]=Math.min(lipBounds[0],x);lipBounds[1]=Math.max(lipBounds[1],x);
      lipBounds[2]=Math.min(lipBounds[2],y);lipBounds[3]=Math.max(lipBounds[3],y);
      lipBounds[4]=Math.min(lipBounds[4],z);lipBounds[5]=Math.max(lipBounds[5],z);
    }
    // Project every reachable pose as an oriented round wall plus the
    // measured outer pouring lip. Do not conflate x/y/z extremes from
    // different tilts before projection; that would shrink the table.
    function projectedCupBounds(u,v,w,shift){
      const tape=comparisonCupEnvelope(),m=(x,lo,hi)=>x*(x<0?hi:lo);
      const pad=.12;
      let min=Infinity,max=-Infinity;
      for(let i=0;i<tape.length;i+=12){
        const a=u*tape[i+3]+v*tape[i+4]+w*tape[i+5],
          b=u*tape[i+6]+v*tape[i+7]+w*tape[i+8],
          c=u*tape[i+9]+v*tape[i+10]+w*tape[i+11],
          at=u*tape[i]+v*tape[i+1]+w*tape[i+2]+shift,
          rim=1.206*Math.hypot(a,c),
          low=m(a,lipBounds[0],lipBounds[1])+m(b,lipBounds[2],lipBounds[3])+m(c,lipBounds[4],lipBounds[5]),
          high=m(a,lipBounds[1],lipBounds[0])+m(b,lipBounds[3],lipBounds[2])+m(c,lipBounds[5],lipBounds[4]);
        min=Math.min(min,at+Math.min(Math.min(0,b*2.884)-rim,low)-pad);
        max=Math.max(max,at+Math.max(Math.max(0,b*2.884)+rim,high)+pad);
      }
      return {min,max};
    }

    let w=1,h=1,dpr=0,disposed=false;
    function frame(rig,mode){
      const side=mode==='side',top=mode==='overhead'||mode==='top';
      const azimuth=top||side?0:finite(rig?.azimuth,346);
      const elevation=top?90:side?0:finite(rig?.elevation,28);
      const zoom=top||side?1:clamp(finite(rig?.zoom,1),.72,3.2);
      const target=[0,1.36,0],pose=orbit.pose({azimuth,elevation},target,26);
      cam.position.set(...pose.position);cam.up.set(...pose.up);
      cam.lookAt(...target);cam.updateMatrixWorld(true);
      benchShadow.visible=orbit.angles({azimuth,elevation}).elevation>=0;
      const e=cam.matrixWorldInverse.elements,ratio=w/h;
      let L=Infinity,R=-Infinity,B=Infinity,Tp=-Infinity;
      const v=new T.Vector3();
      function include(x,y,z){
        const u=e[0]*x+e[4]*y+e[8]*z+e[12],v=e[1]*x+e[5]*y+e[9]*z+e[13];
        L=Math.min(L,u);R=Math.max(R,u);B=Math.min(B,v);Tp=Math.max(Tp,v);
      }
      function bounds(x0,x1,y0,y1,z0,z1){
        for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])include(x,y,z);
      }
      function moving(g,x0,x1,y0,y1,z0,z1){
        if(!g.visible)return;
        g.updateMatrixWorld(true);
        for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
          v.set(x,y,z).applyMatrix4(g.matrixWorld);include(v.x,v.y,v.z);
        }
      }
      bounds(-width/2,width/2,-.39,.66,-length/2,length/2);
      bounds(-4.58,2.70,.14,1.41,-1.95,1.87);
      bounds(2.51,4.67,.15,1.14,-1.92,2.09);
      const stationary=scene.userData.kind!=='prepare';
      if(stationary){
        for(const id of ['a','b','waste']){
          const [x,y,z]=homes[id],scale=cups[id].scale;
          bounds(x-1.19*scale,x+1.39*scale,y,y+2.902*scale,z-1.21*scale,z+1.21*scale);
        }
        if(!waterProjection||waterProjection.azimuth!==azimuth||waterProjection.elevation!==elevation){
          const tape=waterEnvelope();
          for(let i=0;i<tape.length;i+=3)include(tape[i],tape[i+1],tape[i+2]);
          const hor=projectedCupBounds(e[0],e[4],e[8],e[12]),vert=projectedCupBounds(e[1],e[5],e[9],e[13]);
          L=Math.min(L,hor.min);R=Math.max(R,hor.max);B=Math.min(B,vert.min);Tp=Math.max(Tp,vert.max);
          waterProjection={azimuth,elevation,L,R,B,Tp};
        }else{
          L=Math.min(L,waterProjection.L);R=Math.max(R,waterProjection.R);
          B=Math.min(B,waterProjection.B);Tp=Math.max(Tp,waterProjection.Tp);
        }
      }else{
        for(const c of Object.values(cups))moving(c.g,-1.19,1.39,0,2.902,-1.21,1.21);
        moving(boat,-.66,1.425,.015,.846,-.69,.69);
      }
      moving(stir,-.078,.078,0,3.52,-.078,.078);
      const span=Math.max((R-L+.49)/ratio,Tp-B+.43)*.5/zoom;
      const x=(L+R)*.5,y=(B+Tp)*.5;
      cam.top=y+span;cam.bottom=y-span;cam.right=x+span*ratio;cam.left=x-span*ratio;
      cam.updateProjectionMatrix();
    }
    const display=root.ChemistryPresentation.create(renderer,canvas);
    let ionView=null;
    function render(options={}){
      if(disposed)return;
      const o=options||{};
      const cw=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const ch=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(cw>1080?1.5:2,root.devicePixelRatio||1);
      if(w!==cw||h!==ch||dpr!==pr||canvas.width!==Math.floor(cw*pr)||canvas.height!==Math.floor(ch*pr)){
        w=cw;h=ch;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      if(o.samples&&root.SaltSamples&&o.showResults&&!o.motion){
        pickFrame=null;
        ionView??=root.SaltSamples.create(T);
        return ionView.render(display,o.samples,o.camera,w,h,pr);
      }
      arrange(o);
      const armed=o.armedVessel||null,charge=o.armedWater||null;
      if(!o.motion&&armed==='supply'&&charge&&Number.isFinite(charge.mass)&&charge.mass>0&&charge.mass<=capacity)
        rest('supply',charge); // the measured off-scale input, never alter A/B or the cumulative ledger
      frame(o.camera,o.view);
      for(const k of ['a','b','waste','supply'])cups[k].mark(!o.motion&&k===armed);
      pickFrame=null;
      if(!display.submit(scene,cam,w,h,pr))return false;
      if(!o.motion&&o.view==='orbit'&&canvas.clientWidth>0&&canvas.clientHeight>0)pickFrame={rig:o.camera,state:o.state,armed,charge};
      return true;
    }
    // Raycast the visible, presented geometry, not a projected bounding
    // circle: a rear vessel behind a larger cup or the bench is not chosen.
    const ray=new T.Raycaster(),ndc=new T.Vector2(),members=new Map(),objects=[];
    for(const k of ['a','b','waste','supply'])cups[k].g.traverse(o=>{if(o.isMesh)members.set(o,k);});
    // All row-of-gear geometry is fixed in count; visibility/pose is live.
    scene.traverse(o=>{if(o.isMesh&&o.renderOrder!==-5)objects.push(o);});
    let pickFrame=null;
    function visible(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;}
    function vesselAt(x,y,rig,state,armed,charge){
      const r=canvas.getBoundingClientRect?.();
      if(disposed||!pickFrame||!display.current()||pickFrame.rig!==rig||pickFrame.state!==state||pickFrame.armed!==armed||pickFrame.charge!==charge||!r||
         !Number.isFinite(x+y)||!(r.width>0&&r.height>0)||Math.abs(w-canvas.clientWidth)>.51||Math.abs(h-canvas.clientHeight)>.51||
         Math.abs(r.width-w)>.51||Math.abs(r.height-h)>.51)return undefined;
      const sx=(x-r.left)/r.width,sy=(y-r.top)/r.height;
      if(sx<0||sx>1||sy<0||sy>1)return null;
      ndc.set(2*sx-1,1-2*sy);ray.setFromCamera(ndc,cam);
      const hits=ray.intersectObjects(objects.filter(visible),false);
      // The returned leaf is the frontmost visible solid or vessel face.
      // Contact shadows are printed light, not unselectable glass barriers.
      for(const hit of hits){const o=hit.object;
        if(o.material.visible===false||o.material.colorWrite===false||
          (o.material.transparent&&o.material.opacity<.04))continue;
        return members.get(o)||null;
      }
      return null;
    }
    function destroy(){
      if(disposed)return;disposed=true;
      display.destroy();ionView?.dispose();fx?.dispose();resources.forEach(a=>a.dispose());resources.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=oldBG;
    }
    return Object.freeze({render,destroy,waterPose,vesselAt});
  }
  return Object.freeze({create});
});

