/* Ordinary moon phases in a schematic system, not an ephemeris, eclipse
 * simulator, or physically scaled set of bodies. The celestial observer
 * drawing belongs to Core/Evidence, not the orbit camera in this module. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MoonPhaseStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=PI*2,R=10.4,SUN=22.4;
  const RADII=Object.freeze({earth:2.13,moon:1.18,sun:3.28});
  const defaults=Object.freeze({azimuth:28,elevation:39,zoom:1});
  const fin=(x,b)=>Number.isFinite(x)?x:b,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const tag={
    earth:{title:'地球',tone:'#346e79',ice:'#e6f2e9'},
    moon:{title:'月球',tone:'#596d79',ice:'#eff3ea'},
    sun:{title:'太阳',tone:'#9c582b',ice:'#fff0d3'}
  };
  const fixedLighting=Object.freeze([1,0,0]);
  function sunDot(normal,light=fixedLighting){
    if(!Array.isArray(normal)||normal.length!==3)return NaN;
    const r=Math.hypot(...normal),s=Math.hypot(...light);
    return r>0&&s>0?(normal[0]*light[0]+normal[1]*light[1]+normal[2]*light[2])/(r*s):NaN;
  }
  function shadeValue(normal,light){
    const k=sunDot(normal,light);
    return {cosine:k,lit:k>0,direct:Math.max(k,0)};
  }
  // Low-frequency, deterministic albedo. Textures are illustrative, not
  // atlas imagery. They have no illumination, terrain elevation or size data.
  function localNoise(x,y,seed){
    let r=Math.imul(x+seed,0x45d9f3b)^Math.imul(y+seed,0x9e3779b1);
    r=Math.imul(r^(r>>>15),0x119de1f3);r^=r>>>16;return (r>>>0)/4294967296;
  }
  function smoother(v){return v*v*(3-2*v);}
  function noise(u,v,n,m,seed){
    const a=u*n,b=v*m,x=Math.floor(a),y=Math.floor(b),fx=smoother(a-x),fy=smoother(b-y),j=((x%n)+n)%n,k=(j+1)%n,
      p=localNoise(j,y,seed),q=localNoise(k,y,seed),r=localNoise(j,y+1,seed),s=localNoise(k,y+1,seed);
    return (p+(q-p)*fx)*(1-fy)+(r+(s-r)*fx)*fy;
  }
  function texturePaint(c,w,h,kind){
    const im=c.createImageData(w,h),d=im.data,
      lakes=[[.218,.359,.083,.114,.46],[.317,.344,.052,.068,.38],[.475,.513,.129,.143,.39],
        [.569,.392,.071,.095,.32],[.686,.322,.102,.103,.56],[.773,.401,.057,.082,.37],
        [.903,.562,.091,.075,.31],[.392,.689,.059,.061,.28]];
    for(let y=0,i=0;y<h;y++){
      const v=y/(h-1);
      for(let x=0;x<w;x++,i+=4){
        const u=x/w;
        if(kind==='solar'){
          const broad=noise(u,v,10,8,153),small=noise(u+(.025*broad),v,38,15,85),
            grain=noise(u,v,136,85,240),flow=.5+.5*Math.sin((broad*.72+small*.20+grain*.06)*24+v*23);
          d[i]=245+grain*9;d[i+1]=128+64*broad+23*flow+26*grain;d[i+2]=42+42*broad+31*flow+25*grain;
        }else{
          const cloud=noise(u,v,8,5,31)*.52+noise(u,v,19,13,549)*.31+noise(u,v,54,32,99)*.11+noise(u,v,176,89,198)*.06;
          let mare=0;
          for(const [x0,y0,rx,ry,p] of lakes){
            let z=Math.abs(u-x0);z=Math.min(z,1-z)/rx;
            const q=(v-y0)/ry,blob=z*z+q*q;
            if(blob<2.50)mare=Math.max(mare,p*Math.exp(-blob*(1.01+.70*cloud)));
          }
          const s=184+52*(cloud-.5)-143*mare+10*(localNoise(x,y,11)-.5);
          d[i]=s+3;d[i+1]=s+5;d[i+2]=s+7;
        }
        d[i+3]=255;
      }
    }
    c.putImageData(im,0,0);
    if(kind==='solar')return;
    const rnd=(j,m)=>localNoise(j,m,14);
    for(let i=0;i<162;i++){
      const x=rnd(i,71)*w,y=(.055+.884*rnd(i,29))*h,r=.60+rnd(i,57)**5*23;
      for(const x0 of [x-w,x,x+w]){
        if(x0+r<0||x0-r>w)continue;
        const g=c.createRadialGradient(x0-.11*r,y+.10*r,.04*r,x0,y,r);
        g.addColorStop(0,'rgba(65,75,77,.06)');g.addColorStop(.66,'rgba(68,78,81,.15)');
        g.addColorStop(.82,'rgba(71,81,86,.12)');g.addColorStop(.92,'rgba(232,237,232,.26)');g.addColorStop(1,'rgba(222,232,230,0)');
        c.fillStyle=g;c.beginPath();c.ellipse(x0,y,r,r*.89,0,0,TAU);c.fill();
      }
    }
  }
  function earthPaint(c,w,h){
    const ocean=c.createLinearGradient(0,0,0,h);
    ocean.addColorStop(0,'#c4dfd9');ocean.addColorStop(.14,'#498da0');ocean.addColorStop(.50,'#286c84');
    ocean.addColorStop(.82,'#498ca0');ocean.addColorStop(1,'#c6e2d9');c.fillStyle=ocean;c.fillRect(0,0,w,h);
    const lines=[
      [[-168,65],[-146,69],[-130,54],[-122,49],[-120,38],[-106,22],[-92,18],[-86,12],[-82,8],[-79,11],[-89,22],[-93,28],[-81,25],[-76,35],[-69,46],[-61,53],[-59,63],[-74,67],[-85,60],[-103,63],[-118,72],[-131,70],[-146,72]],
      [[-81,7],[-77,1],[-82,-7],[-77,-16],[-73,-21],[-70,-40],[-74,-49],[-66,-55],[-58,-50],[-55,-33],[-45,-24],[-35,-7],[-51,4],[-61,9],[-70,11]],
      [[-60,59],[-52,60],[-41,67],[-31,73],[-24,81],[-42,84],[-57,79],[-67,72]],
      [[-9,38],[-3,46],[7,50],[16,62],[26,70],[53,67],[71,76],[91,73],[116,77],[145,70],[165,65],[179,64],[177,54],[151,53],[140,47],[132,43],[127,34],[121,21],[108,16],[108,8],[100,8],[101,18],[86,23],[76,13],[70,21],[64,24],[58,23],[49,29],[43,36],[36,31],[31,33],[27,40],[18,41],[8,45],[2,37]],
      [[-16,34],[-9,37],[2,36],[13,37],[29,32],[35,25],[39,10],[51,11],[45,-2],[40,-13],[33,-21],[26,-33],[18,-35],[11,-24],[12,-13],[3,0],[-7,2],[-16,11],[-17,21]],
      [[45,-13],[49,-13],[50,-20],[46,-25],[43,-22]],
      [[94,4],[100,7],[106,1],[112,-7],[120,-8],[132,-4],[140,-6],[144,-9],[136,-10],[127,-9],[120,-10],[110,-8],[105,-4],[101,-5]],
      [[112,-23],[114,-15],[125,-13],[135,-12],[142,-15],[150,-22],[153,-29],[148,-36],[140,-38],[130,-31],[119,-35],[115,-28]],
      [[165,-47],[166,-42],[175,-36],[178,-37],[174,-43],[168,-46]],
      [[-178,-76],[-150,-71],[-125,-75],[-90,-72],[-67,-63],[-55,-69],[-18,-76],[11,-70],[49,-68],[78,-65],[107,-67],[143,-68],[179,-70],[179,-90],[-178,-90]]
    ];
    const xy=(x,y)=>[(x+180)/360*w,(90-y)/180*h];
    const life=c.createLinearGradient(0,0,0,h);
    life.addColorStop(0,'#edf2df');life.addColorStop(.26,'#ccdcb0');life.addColorStop(.47,'#8bbb9e');
    life.addColorStop(.565,'#8ebba0');life.addColorStop(.69,'#c2c594');life.addColorStop(.92,'#f0efda');
    for(const coast of lines){
      c.beginPath();c.moveTo(...xy(...coast[0]));for(let i=1;i<coast.length;i++)c.lineTo(...xy(...coast[i]));c.closePath();
      c.strokeStyle='#72c1b5';c.lineWidth=w*.008;c.lineJoin='round';c.stroke();
      c.strokeStyle='#8dbfb4';c.lineWidth=w*.004;c.stroke();c.fillStyle=life;c.fill();
    }
    for(let i=0;i<51;i++){
      const x=w*localNoise(i,1,98),y=h*(.11+.78*localNoise(i,2,98)),span=w*(.015+.10*localNoise(i,3,98));
      c.strokeStyle=i%3===0?'rgba(234,251,239,.20)':'rgba(222,250,239,.12)';c.lineCap='round';c.lineWidth=1+4*localNoise(i,4,98);
      for(const m of [-w,0,w]){
        c.beginPath();c.moveTo(x+m,y);c.bezierCurveTo(x+span*.34+m,y-12,x+span*.64+m,y+4,x+m+span,y-3);
        c.stroke();
      }
    }
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf1f4e9,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const saved=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 58% 36%,#fffaf0 1%,#f1f7ef 58%,#dfeeea 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.036,130),assets=new Set();
    const keep=a=>{assets.add(a);return a;};
    const put=(p,x,a=0,b=0,c=0)=>{p.add(x);x.position.set(a,b,c);return x;};
    const group=(p,n,a=0,b=0,c=0)=>{const x=put(p,new T.Group(),a,b,c);x.name=n;return x;};
    const mesh=(p,j,m,a,b,c)=>put(p,new T.Mesh(j,m),a,b,c);
    function tex(w,h,paint,mapped=false){
      const doc=root.document.createElement('canvas');doc.width=w;doc.height=h;
      paint(doc.getContext('2d'),w,h);
      const m=keep(new T.CanvasTexture(doc));m.colorSpace=T.SRGBColorSpace;
      if(mapped)m.wrapS=T.RepeatWrapping;
      m.generateMipmaps=mapped;m.minFilter=mapped?T.LinearMipmapLinearFilter:T.LinearFilter;
      m.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return m;
    }
    const globeTex=tex(512,256,earthPaint,true),lunarTex=tex(512,256,(c,w,h)=>texturePaint(c,w,h,'lunar'),true),
      hotTex=tex(512,256,(c,w,h)=>texturePaint(c,w,h,'solar'),true);
    const sphere=keep(new T.SphereGeometry(1,80,56));
    const sunVector=new T.Vector3(1,0,0),raysVector=new T.Vector3(-1,0,0);
    const rawMoon=keep(new T.ShaderMaterial({
      uniforms:{sunDirection:{value:sunVector},albedo:{value:lunarTex}},
      vertexShader:`
        varying vec2 moonUV;
        varying vec3 worldSurfaceNormal;
        void main(){
          moonUV=uv;
          worldSurfaceNormal=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        uniform vec3 sunDirection;
        uniform sampler2D albedo;
        varying vec3 worldSurfaceNormal;
        varying vec2 moonUV;
        void main(){
          vec3 n=normalize(worldSurfaceNormal);
          float lambert=max(0.0,dot(n,normalize(sunDirection)));
          float direct=pow(lambert,0.58);
          vec3 al=texture2D(albedo,moonUV).rgb;
          vec3 dim=al*vec3(0.260,0.292,0.324)+vec3(0.014,0.025,0.037);
          vec3 sunlight=al*vec3(0.94,0.90,0.82)*direct;
          gl_FragColor=vec4(dim+sunlight,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    const earthPaintMat=keep(new T.MeshPhongMaterial({map:globeTex,shininess:24,specular:'#547d78'})),
      solarMat=keep(new T.MeshBasicMaterial({map:hotTex,color:'#fff5db',toneMapped:false}));
    const omni=put(scene,new T.DirectionalLight('#fff0cc',1.92),42,0,0);omni.name='parallel-sunlight';
    omni.castShadow=false;scene.add(omni.target);
    scene.add(new T.HemisphereLight('#f3fff5','#c9dfdf',1.30));
    function atmosphere(color,opacity,falloff){
      return keep(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,toneMapped:false,
        uniforms:{shade:{value:new T.Color(color)},opacityAmount:{value:opacity},falloff:{value:falloff}},
        vertexShader:`
        varying vec3 vn;
        void main(){
           vn=normalize(normalMatrix*normal);
           gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
        fragmentShader:`
        varying vec3 vn;
        uniform vec3 shade;
        uniform float opacityAmount;
        uniform float falloff;
        void main(){
          // Orthographic rays share one view direction, +Z toward the camera.
          float limb=pow(clamp(1.0-max(0.0,normalize(vn).z),0.0,1.0),falloff);
          gl_FragColor=vec4(shade,limb*opacityAmount);
          #include <colorspace_fragment>
        }`}));
    }
    const rig=group(scene,'moon-phase-instrument'),solar=group(rig,'sun-body',SUN),
      earth=group(rig,'earth-body'),moon=group(rig,'moon-body'), orbit=group(rig,'orbit-guide'),
      rays=group(rig,'parallel-rays'),badges=group(scene,'celestial-labels');
    function world(p,n,r,m){
      const o=mesh(p,sphere,m);o.name=n;o.scale.setScalar(r);o.castShadow=false;o.receiveShadow=false;return o;
    }
    const moonBody=world(moon,'moon-surface',RADII.moon,rawMoon);
    const earthBody=world(earth,'earth-surface',RADII.earth,earthPaintMat);
    earthBody.rotation.y=-.35; // Art-facing globe, not a time-based spin.
    world(earth,'atmosphere-earth',RADII.earth*1.032,atmosphere('#8bd3d8',.315,2.9)).renderOrder=5;
    world(solar,'sun-surface',RADII.sun,solarMat);
    world(solar,'atmosphere-sun',RADII.sun*1.037,atmosphere('#ffd68a',.455,2.35)).renderOrder=4;
    const shell=keep(new T.MeshBasicMaterial({color:'#719399',transparent:true,opacity:.34,depthWrite:false}));
    const ring=mesh(orbit,keep(new T.TorusGeometry(R,.032,8,144)),shell);
    ring.rotation.x=-HALF;ring.name='orbital-radius-line';
    const markerMat=keep(new T.MeshBasicMaterial({color:'#638d93',transparent:true,opacity:.61,depthWrite:false})),
      pegGeometry=keep(new T.SphereGeometry(.065,14,9));
    for(let i=0;i<16;i++){
      const x=R*Math.cos(i*TAU/16),z=R*Math.sin(i*TAU/16);
      const knot=mesh(orbit,pegGeometry,markerMat,x,0,z);if(i%4===0)knot.scale.setScalar(1.85);
    }
    orbit.userData.radius=R;orbit.userData.worldPlane='XZ';
    const illumination=keep(new T.MeshBasicMaterial({color:'#d8a54f',transparent:true,opacity:.41,depthWrite:false})),
      point=keep(new T.MeshBasicMaterial({color:'#c18c32',transparent:true,opacity:.70,depthWrite:false}));
    const shaft=keep(new T.CylinderGeometry(.044,.044,1,10)),tip=keep(new T.ConeGeometry(.174,.68,15));
    const beamStart=18.95,framingWest=-13.05;
    // Direction symbols only: keep them outside the full lunar sweep.
    // Full length would put visible rays through the bodies, while stopping
    // them on a moving moon/earth would imply an eclipse shadow simulation.
    const guideStop=R+RADII.moon+.38;
    for(let i=0;i<5;i++){
      const z=(i-2)*3.29,g=group(rays,'sun-ray-'+i,0,.042,z);
      const rail=mesh(g,shaft,illumination,(beamStart+guideStop)*.5,0,0);rail.scale.y=beamStart-guideStop;rail.rotation.z=HALF;
      for(const x of [16.87,13.42]){
        const p=mesh(g,tip,point,x,0,0);p.rotation.z=HALF;p.name='ray-arrow-tip';
      }
      g.userData={direction:[-1,0,0],simulation:false};
    }
    const actors={earth,moon,sun:solar},labels={},maps={};
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    for(const id of Object.keys(actors)){
      const palette=tag[id];
      const map=tex(277,109,(c,w,h)=>{
        c.fillStyle=palette.ice;c.fillRect(1,1,w-2,h-2);
        c.strokeStyle=palette.tone;c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
        c.fillStyle=palette.tone;c.beginPath();c.arc(35,53,9,0,TAU);c.fill();
        c.font='700 67px '+font;c.textBaseline='middle';c.textAlign='center';c.fillText(palette.title,w*.56,h*.548,w*.71);
      });
      // Compact layout keeps both characters; remove only dot and padding.
      const compact=(text,w,h)=>tex(w,h,(c,w,h)=>{
        c.fillStyle=palette.ice;c.fillRect(1,1,w-2,h-2);
        c.strokeStyle=palette.tone;c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
        c.fillStyle=palette.tone;c.font='700 64px '+font;c.textBaseline='middle';c.textAlign='center';
        c.fillText(text,w*.5,h*.54,w*.84);
      });
      maps[id]={full:map,compact:compact(palette.title,192,104),
        mini:compact(id==='sun'?'日':palette.title[0],96,96)};
      const node=put(badges,new T.Sprite(keep(new T.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false}))));
      node.name='body-label-'+id;node.renderOrder=110;node.userData={id,title:palette.title};
      labels[id]=node;
    }
    let lastDock=null,width=1,height=1,dpr0=0,dead=false,last=null,lateral=['earth','moon','sun'];
    let freeFrame=null,panX=0,panY=0;
    const target=[5.45,0,0],reframe=new T.Vector3(),labelAt=new T.Vector3(),screen=new T.Vector3();
    function fit(o){
      // The fixed orbital view has no zoom controls. Fit it independently
      // and leave the teacher's free-camera pose intact for the return.
      const overview=o.view==='front'||o.view==='side',
        s=overview?defaults:(o.camera??{}),aspect=width/height,
        yaw=fin(s.azimuth,defaults.azimuth),pitch=fin(s.elevation,defaults.elevation);
      if(overview){
        // The reference view looks directly down onto the entire orbital
        // plane: a side-on view would completely hide a quarter moon.
        cam.position.set(target[0],52,0);cam.up.set(0,0,-1);
      }
      else{
        const p=O.pose({azimuth:yaw,elevation:pitch},target,52);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...target);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,
        bx=R*Math.hypot(m[0],m[8])+RADII.moon+.12,by=R*Math.hypot(m[1],m[9])+RADII.moon+.12,
        sunx=m[0]*SUN,suny=m[1]*SUN,orbitX=Math.max(bx,RADII.earth*1.035),orbitY=Math.max(by,RADII.earth*1.035);
      let L=Math.min(-orbitX,sunx-RADII.sun*1.037)+m[12],H=Math.max(orbitX,sunx+RADII.sun*1.037)+m[12],
        B=Math.min(-orbitY,suny-RADII.sun*1.037)+m[13],U=Math.max(orbitY,suny+RADII.sun*1.037)+m[13];
      // Keep the projection stable across phase changes and guide toggles.
      for(const x of [framingWest-.09,beamStart+.08])for(const y of [-.14,.22])for(const z of [-6.83,6.83]){
        const xx=m[0]*x+m[4]*y+m[8]*z+m[12],yy=m[1]*x+m[5]*y+m[9]*z+m[13];
        L=Math.min(L,xx);H=Math.max(H,xx);B=Math.min(B,yy);U=Math.max(U,yy);
      }
      const labelW=Math.min(width*.237,118),labelH=Math.min(height*.12,labelW*.391),
        top=width<500?14:22,bottom=labelH+23,
        h=Math.max(height*.62,height-top-bottom),w=Math.max(width*.88,width-(width<460?28:58)),
        zoom=clamp(fin(s.zoom,1),.75,2.6),
        required=Math.max((H-L)*height/(2*w),(U-B)*height/(2*h),5.6),
        safe=Math.max((H-L)*height/(2*Math.max(width*.93,width-10)),(U-B)*height/(2*(h+8)),5.3),
        D=s.allowCrop===true?required/zoom:Math.max(safe,required/zoom),
        reserveY=(bottom-top)/height;
      let x=(L+H)*.5,y=(B+U)*.5-(bottom-top)*D/height;
      if(!overview){
        if(s.allowCrop!==true||zoom<=1)panX=panY=0;
        else{
          const prev=freeFrame,anchor=o.zoomAnchor;
          if(prev&&prev.zoom!==zoom&&prev.width===width&&prev.height===height&&prev.yaw===yaw&&prev.pitch===pitch){
            // Orthographic scaling around the same visible ray. The fitted
            // scene center is above the viewport center to reserve the names.
            const ratio=prev.D/D,pointed=Array.isArray(anchor)&&anchor.length===2&&anchor.every(Number.isFinite);
            panX=ratio*panX+(1-ratio)*(pointed?anchor[0]:0);
            panY=ratio*panY+(1-ratio)*(pointed?anchor[1]-reserveY:0);
          }
          const reach=zoom-1;
          panX=clamp(panX,-reach,reach);panY=clamp(panY,-reach*(1-reserveY),reach*(1+reserveY));
          x-=panX*D*aspect;y-=panY*D;
        }
        freeFrame={width,height,yaw,pitch,zoom,D};
      }
      reframe.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);cam.position.add(reframe);
      cam.updateMatrixWorld(true);
      cam.top=D;cam.bottom=-D;cam.left=-D*aspect;cam.right=D*aspect;cam.updateProjectionMatrix();
      const scale=2*D/height,limit=width*.5-labelW*.5-9,space=labelW+7,
        bottomEdge=(D-(B-y))/scale,row=clamp(bottomEdge+labelH*.5+8,height*.55,height-labelH*.5-8);
      const visible=lateral.filter(id=>labels[id].visible).map(id=>{
        const shape=actors[id];screen.copy(shape.position).project(cam);
        return {id,x:screen.x*width*.5,y:(1-screen.y)*height*.5,moved:labels[id].userData.moved,
          r:RADII[id]*(id==='sun'?1.037:id==='earth'?1.032:1)/scale};
      });
      // Much like the object silhouette, caption assignment may change
      // order in a rear view. Hold identity through a genuine near-tie.
      // Three almost-aligned projections may cross the threshold one
      // frame apart. Reverse them together, without flashing the middle
      // name to one side and back as the outer pair changes order.
      const crop=s.allowCrop===true&&zoom>1;
      if(crop&&visible.length===3&&visible[0].x-visible[2].x>6.5&&
        visible[0].x>visible[1].x&&visible[1].x>visible[2].x)visible.reverse();
      for(let k=0;k<visible.length-1;k++)for(let j=0;j<visible.length-1;j++){
        if(visible[j].x>visible[j+1].x+6.5)
          [visible[j],visible[j+1]]=[visible[j+1],visible[j]];
      }
      lateral=visible.map(v=>v.id).concat(lateral.filter(id=>!labels[id].visible));
      const slots=visible.map(n=>clamp(n.x,-limit,limit));
      for(let i=1;i<slots.length;i++)slots[i]=Math.max(slots[i],slots[i-1]+space);
      if(slots.length&&slots.at(-1)>limit){
        slots[slots.length-1]=limit;
        for(let i=slots.length-2;i>=0;i--)slots[i]=Math.min(slots[i],slots[i+1]-space);
      }
      // Keep the default name rail until a zoomed-in sphere reaches it.
      // At a crop, place the same names in nearby clear space, never hide
      // a body or its name. A separate release margin damps tiny pinch jitter.
      const overlaps=(v,i)=>visible.some(b=>Math.hypot(
        Math.max(0,Math.abs(b.x-slots[i])-labelW/2),
        Math.max(0,Math.abs(b.y-row)-labelH/2))<b.r+(v.moved?6:2));
      for(let i=0;i<visible.length;i++)visible[i].moved=crop&&overlaps(visible[i],i);
      const rail=visible.map((v,i)=>({x:slots[i],y:row,w:labelW,h:labelH}));
      const needs=visible.some(b=>b.moved);
      const near=needs&&lastDock&&lastDock.width===width&&lastDock.height===height&&
        visible.length===lastDock.anchors.length&&visible.every((v,i)=>{
          const b=lastDock.anchors[i];
          return b.id===v.id&&b.moved===v.moved&&Math.hypot(b.x-v.x,b.y-v.y,b.r-v.r)<Math.min(width,height)*.12;
        });
      const still=near&&visible.every((v,i)=>{const b=lastDock.anchors[i];return b.x===v.x&&b.y===v.y&&b.r===v.r;});
      function place(compact,mini=24){
        const layouts=[];
        for(let i=0;i<visible.length;i++){
          const v=visible[i],prior=near&&lastDock.layout[i];
          const options=[],sizes=[[labelW,labelH,0],[Math.min(labelW,46),Math.min(labelH,25),1]];
          if(compact)sizes.push([mini,mini,2]);
          for(const [w,h,short] of sizes){
            const l=width/2-w/2-8,top=h/2+8,base=height-top;
            const xs=[slots[i],clamp(v.x,-l,l)];
            if(prior)xs.push(clamp(prior.x,-l,l));
            for(let j=0;j<=36;j++)xs.push(-l+2*l*j/36);
            for(const x of xs){
              const gaps=[];
              for(const body of visible){
                const d=Math.max(0,Math.abs(x-body.x)-w/2),r=body.r+4;
                if(d>=r)continue;
                const span=Math.sqrt(r*r-d*d)+h/2;
                gaps.push([body.y-span,body.y+span]);
              }
              const px=clamp(v.x,-l,l),py=clamp(v.y,top,base);
              const y0=v.moved?clamp((py+.15*row+(prior?2*prior.y:0))/(prior?3.15:1.15),top,base):row;
              let above=y0,below=y0;
              for(let j=0;j<gaps.length;j++)for(const [a,b] of gaps){
                if(above>a&&above<b)above=a;
                if(below>a&&below<b)below=b;
              }
              for(const y of above===below?[above]:[above,below]){
                if(y<top||y>base)continue;
                const shift=(x-slots[i])**2+(y-row)**2,dist=(x-px)**2+(y-py)**2;
                let cost=(v.moved ? .15*shift+dist : shift)+(short>1?width**2*3:short?labelW**2*.29:0);
                if(v.moved){
                  if(v.id==='moon')cost+=2*dist;
                  const edge=Math.hypot(x-v.x,y-v.y)-v.r;
                  for(const b of visible)if(b!==v)cost+=4*Math.max(0,edge+b.r-Math.hypot(x-b.x,y-b.y))**2;
                }
                if(prior)cost+=2*((x-prior.x)**2+(y-prior.y)**2)+(prior.short!==short?labelW**2*.3:0);
                options.push({x,y,w,h,short,cost});
              }
            }
          }
          // A left-to-right minimum-cost chain keeps the anchors ordered
          // and reserves a real gutter between neighboring names.
          const prev=layouts.at(-1);
          if(prev){
            options.sort((a,b)=>(a.x-a.w/2)-(b.x-b.w/2));
            let k=0,best=null;
            for(const p of options){
              while(k<prev.length&&prev[k].x+prev[k].w/2+5<=p.x-p.w/2){
                if(!best||prev[k].cost<best.cost)best=prev[k];
                k++;
              }
              p.back=best;p.cost+=best?best.cost:Infinity;
            }
          }
          const list=options.filter(p=>Number.isFinite(p.cost));
          if(!list.length)return null;
          layouts.push(list.sort((a,b)=>(a.x+a.w/2)-(b.x+b.w/2)));
        }
        const result=[];
        for(let p=layouts.at(-1).reduce((a,b)=>a.cost<b.cost?a:b);p;p=p.back)result.unshift(p);
        return result;
      }
      const chosen=!needs?rail:still?lastDock.layout:place(false)||place(true)||place(true,20)||rail;
      lastDock=needs?{width,height,anchors:visible,layout:chosen}:null;
      visible.forEach(({id,moved},i)=>{
        const n=labels[id],entry=chosen[i];
        n.userData.moved=moved;n.material.map=entry.short>1?maps[id].mini:entry.short?maps[id].compact:maps[id].full;
        labelAt.set(entry.x*scale,D-entry.y*scale,-9).applyMatrix4(cam.matrixWorld);
        n.position.copy(labelAt);n.scale.set(entry.w*scale,entry.h*scale,1);
      });
    }

    // Use the image the teacher has actually seen, not an overdue resize or
    // a restored context which has not drawn the lunar disk yet.
    let presented=null;
    function viewport(){
      const r=canvas.getBoundingClientRect?.();
      return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>1&&r.height>1&&
        canvas.clientWidth>1&&canvas.clientHeight>1&&Math.abs(r.width-width)<1&&Math.abs(r.height-height)<1?r:null;
    }
    const sameBox=(a,b)=>a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
    function capture(q,view,prev,count,gl){
      const r=viewport(),n=renderer.info?.render;
      if(!r||!gl||gl!==renderer.getContext?.()||gl.canvas!==canvas||gl.isContextLost?.()!==false||
        !Number.isFinite(count)||!(n?.frame>count)||!(n.triangles>0))return;
      const s=prev&&prev.view===view&&prev.gl===gl&&sameBox(prev.r,r)&&prev.pose.equals(cam.matrixWorld)&&prev.lens.equals(cam.projectionMatrix)?
        prev:{r,view,gl,pose:cam.matrixWorld.clone(),lens:cam.projectionMatrix.clone(),camera:cam.clone()};
      s.q=q;presented=s;
    }
    function grabMoon(q,x,y){
      const s=presented;if(!s||s.q!==q)return null;
      const pick=new T.Raycaster(),point=new T.Vector3(),map=(x,y)=>{
        const r=viewport();
        if(dead||s!==presented||!sameBox(s.r,r)||s.gl!==renderer.getContext?.()||s.gl.isContextLost?.()!==false||
          !s.pose.equals(cam.matrixWorld)||!s.lens.equals(cam.projectionMatrix)||![x,y].every(Number.isFinite)||
          x<r.left||y<r.top||x>r.left+r.width||y>r.top+r.height)return null;
        pick.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},s.camera);
        const {origin,direction}=pick.ray;
        // Close to an edge-on orbit the inverse projection is not stable.
        // In that view the sky remains an orbit control, never a guessed phase.
        if(Math.abs(direction.y)<.26)return null;
        const t=-origin.y/direction.y;if(!(t>0))return null;
        pick.ray.at(t,point);const radial=Math.hypot(point.x,point.z);
        if(radial<R*.40||radial>R*1.78)return null;
        return Math.atan2(-point.z,point.x)*180/PI;
      };
      const angle=map(x,y);if(angle===null)return null;
      const painted=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;
        return o.material?.visible!==false&&(o.isSprite&&o.material.depthTest===false||o.isMesh&&!o.material.transparent);};
      const hit=pick.intersectObject(scene,true).find(h=>painted(h.object));
      return hit?.object===moonBody?{angle,map}:null;
    }
    function render(o={}){
      const q=o.solution??o.snapshot,g=q?.geometry;
      const prior=presented;presented=null;
      if(dead||q?.ok!==true||g?.earthToMoon?.length!==3||g?.moonToSun?.length!==3)return;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,dpr=Math.min(root.devicePixelRatio||1,w>=860?1.45:1.65);
      if(w!==width||h!==height||dpr!==dpr0){width=w;height=h;dpr0=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
      if(last!==q){
        last=q;moon.position.fromArray(g.earthToMoon).multiplyScalar(R);
        // Ideal synchronous rotation: keep the same physical face toward
        // Earth, retaining the opening 90° albedo alignment (local +Z).
        // The shader still tests world-space normals against parallel Sun.
        moon.rotation.y=Math.atan2(-g.earthToMoon[0],-g.earthToMoon[2]);
        // Sun direction is ideal and parallel, not the vector to the mesh.
        sunVector.fromArray(g.moonToSun).normalize();
        raysVector.fromArray(g.rays??fixedLighting.map(x=>-x)).normalize();
        moonBody.userData={solarDirection:sunVector.toArray(),litSurfaceFraction:.5,observerIndependent:true};
        scene.userData={angle:q.params.angle,angleExact:q.angleExact,terrainIsIllustrative:true,distanceToScale:false,sizeToScale:false,
          ordinaryMoonPhases:true,noOcclusionSimulation:true,rayDirection:raysVector.toArray()};
      }
      earth.visible=labels.earth.visible=o.showEarth!==false;
      orbit.visible=o.showOrbit!==false;rays.visible=o.showRays!==false;
      fit(o);const before=renderer.info?.render?.frame,gl=renderer.getContext?.();renderer.render(scene,cam);capture(q,o.view,prior,before,gl);
    }
    function destroy(){
      if(dead)return;
      dead=true;assets.forEach(a=>a.dispose());assets.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=saved??'';
    }
    return Object.freeze({render,destroy,grabMoon});
  }
  return Object.freeze({create,orbitRadius:R,radii:RADII,defaults,shadeValue});
});
