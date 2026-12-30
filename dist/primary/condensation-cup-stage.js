/* A sealed cold-cup comparison; only the external, state-gated water caps differ. */
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make(root);
  else root.CondensationCupStage=make(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT=Object.freeze({yaw:0,pitch:12}),TAU=Math.PI*2,D2R=Math.PI/180,ARCS=96;
  const LIQUID_Y=1.37,STEP=.57,DRAG=5;
  const meterY=.86,padFace=1.073,screenZ=padFace+.0924;
  const wrap=n=>((n%360)+360)%360, phase=n=>wrap(n+180)-180;
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  // Radial section of a watertight glass solid: true exterior, bottom, wall, and inner floor.
  const EXTERIOR=[[.00,.000],[.82,.000],[.986,.022],[1.055,.072],[1.076,.15],[1.033,.25],[1.038,.55],
    [1.069,1.37],[1.099,2.16],[1.137,2.88],[1.142,3.00],[1.131,3.07],[1.095,3.10]];
  // A shared section removes the air gap between the glass and the
  // stationary liquid, without moving either cup's teaching waterline.
  const WETTED=[[.964,LIQUID_Y],[.931,.55],[.921,.30],[.892,.237],[.829,.219],[.00,.219]];
  const SHELL=EXTERIOR.concat([[1.053,3.10],[1.033,3.07],[1.029,3.00],[1.032,2.87],[.995,2.16]],WETTED);
  // Wet wall and floor only: the separate, authored meniscus closes
  // this rim. A second coplanar cap blends the same water surface twice.
  const LIQUID=WETTED.slice().reverse();
  const DROPS=[
    [.025,1.78,.085,.133,.052],[.24,2.45,.122,.149,.067],[.62,2.13,.088,.103,.050],
    [1.05,2.68,.070,.102,.048],[1.23,1.88,.111,.146,.068],[1.57,2.43,.112,.151,.099],
    [1.94,2.00,.111,.127,.067],[2.21,2.72,.093,.105,.049],[2.61,2.28,.121,.170,.070],
    [2.98,1.80,.072,.091,.045],[3.22,2.56,.095,.125,.057],[3.54,2.08,.102,.150,.064],
    [3.94,2.42,.100,.115,.055],[4.24,1.79,.094,.133,.057],[4.71,2.63,.108,.151,.096],
    [4.86,2.06,.129,.136,.071],[5.14,2.55,.068,.098,.047],[5.37,1.85,.084,.127,.054],
    [5.66,2.24,.143,.188,.083],[6.02,2.67,.077,.103,.054]
  ];
  function lineRadius(section,y){
    for(let i=1;i<section.length;i++){
      const [a,lo]=section[i-1],[b,hi]=section[i];
      if(hi>lo&&y>=lo&&y<=hi)return a+(b-a)*(y-lo)/(hi-lo);
    }
    return 0;
  }
  function outerAt(y,theta=0){
    const one=TAU/ARCS,period=((theta%one)+one)%one;
    // Intersect the exact polygon side, not an ideal round silhouette floating above the mesh.
    return lineRadius(EXTERIOR,y)*Math.cos(one*.5)/Math.cos(period-one*.5);
  }
  // The authored assembly is independent of any renderer, scene, camera or
  // input owner. The host supplies the real parent and optional Canvas factory
  // for the original physical A/B plates. All meshes remain in model space.
  function assemble(T,{parent,document:doc=root.document,sectionSeat=false,pairSections=false}={}){
    if(!T?.Group||!parent?.add)return null;
    const owned=new Set(),objects={};
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const G=(parent,name,x=0,y=0,z=0)=>{const p=new T.Group();p.name=name;p.position.set(x,y,z);parent.add(p);return p;};
    function mesh(parent,name,g,m,x=0,y=0,z=0){const p=new T.Mesh(g,m);p.name=name;p.position.set(x,y,z);parent.add(p);owned.add(g);return p;}
    function material(color,p={}){
      const m=new T.MeshStandardMaterial({color,roughness:.44,metalness:.03,...p});owned.add(m);return m;
    }
    function flat(color,p={}){
      const m=new T.MeshBasicMaterial({color,...p});owned.add(m);return m;
    }
    function lathe(a){return new T.LatheGeometry(a.map(([r,y])=>new T.Vector2(r,y)),ARCS);}
    function cylinder(parent,n,r0,r1,height,m,y){return mesh(parent,n,new T.CylinderGeometry(r0,r1,height,64),m,0,y,0);}
    function torus(parent,n,r,t,m,y){
      const o=mesh(parent,n,new T.TorusGeometry(r,t,12,96),m,0,y,0);o.rotation.x=Math.PI*.5;return o;
    }
    // Specular softbox-style strips plus dielectric grazing contrast, not an opaque "glass" decal.
    const opticsVertex=[
      'varying vec3 vN;', 'varying vec2 vPatch;',
      'void main() {',
      '  vN = normalMatrix * normal;',
      '  vPatch = uv;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n');
    const opticsFragment=[
      'varying vec3 vN;', 'varying vec2 vPatch;', 'uniform float bead;',
      'void main() {',
      '  vec3 n = normalize(vN);',
      '  float face = abs(n.z);',
      '  float angle = atan(n.x, max(.001,abs(n.z)));',
      '  float sx=(angle + .46)/.16, sy=(angle - .70)/.074;',
      '  float left = exp(-sx*sx) * (1.0-smoothstep(.23,.95,abs(n.y)));',
      '  float right = exp(-sy*sy) * (1.0-smoothstep(.05,.60,abs(n.y)));',
      '  float fresnel = pow(1.0 - face, 2.3);',
      '  float low = max(0.0, -n.y), high = max(0.0, n.y);',
      '  vec3 clear = vec3(.66,.87,.85), edge = vec3(.11,.30,.33);',
      '  vec3 c = mix(clear,edge,.65*fresnel + .10*low);',
      '  float gloss = clamp(left*.75+right*.40+high*.32,0.0,.84);',
      '  c = mix(c,vec3(.98,1.0,.96),gloss);',
      '  float a = .042 + .49*fresnel + .18*gloss;',
      '  if (bead>.5) {',
      '    float contact = smoothstep(.67,.97,vPatch.x);',
      '    float lower = 1.0-smoothstep(-.53,.66,vPatch.y);',
      '    float shade = clamp(contact*(.68+.28*lower) + fresnel*.14,0.0,1.0);',
      '    float glint = clamp((left + right*.5 + max(0.0,n.y)*.7)*(1.0-contact*.36),0.0,.90);',
      '    c = mix(vec3(.46,.67,.65),vec3(.98,1.0,.963),glint);',
      '    c = mix(c,vec3(.078,.187,.162),shade);',
      '    a = .34 + shade*.55 + glint*.27;',
      '  }',
      '  gl_FragColor = vec4(c,min(a,.96));',
      '  #include <colorspace_fragment>',
      '}'
    ].join('\n');
    function optical(bead){
      const m=new T.ShaderMaterial({vertexShader:opticsVertex,fragmentShader:opticsFragment,
        uniforms:{bead:{value:bead?1:0}},side:bead?T.FrontSide:T.DoubleSide,
        depthWrite:false,transparent:true,toneMapped:false});
      owned.add(m);return m;
    }
    const glassM=optical(false),dropletM=optical(true);
    const glassEdge=material(0x81aeb1,{roughness:.19,metalness:.08,transparent:true,opacity:.60,depthWrite:false}),
      polish=material(0xf4fff6,{roughness:.17,transparent:true,opacity:.72,depthWrite:false}),
      bodyLid=material(0xd9e7de,{roughness:.47,metalness:.19}),
      lidEdge=material(0x698b84,{roughness:.38,metalness:.13}),
      sealMat=material(0x476968,{roughness:.62,metalness:.01}),
      capTop=material(0xf0f3df,{roughness:.41,metalness:.12}),
      liquidM=material(0xd4a562,{roughness:.53,metalness:.0,transparent:true,opacity:.79,depthWrite:true,side:T.FrontSide,
        // The interface is now genuinely shared. Offset depth, not the mesh.
        polygonOffset:true,polygonOffsetFactor:.5,polygonOffsetUnits:2}),
      surfaceM=material(0xe7b86d,{roughness:.26,metalness:.03,transparent:true,opacity:.88,depthWrite:false}),
      liquidEdge=material(0xb38a55,{roughness:.44,transparent:true,opacity:.71,depthWrite:false}),
      clay=material(0xd0d7bb,{roughness:.63,metalness:.03}),
      endgrain=material(0xaeb79b,{roughness:.63,metalness:.02}),
      labelBack=material(0xc2d3ca,{roughness:.53,metalness:.16});
    const glassG=lathe(SHELL),liquidG=lathe(LIQUID);
    const model=G(parent,'condensation-cup-model');
    const dropGeometries=[];
    function plaqueTexture(label){
      const c=doc?.createElement?.('canvas');
      if(!c)return null;
      c.width=c.height=128;
      const g=c.getContext?.('2d');if(!g)return null;
      g.clearRect(0,0,128,128);
      g.fillStyle='#edf6e8';g.beginPath();g.arc(64,64,60,0,TAU);g.fill();
      g.strokeStyle='#5a7c75';g.lineWidth=4;g.stroke();
      // Use a standard Canvas weight so the entire physical A/B glyph
      // stays inside its round plate even without variable-font parsing.
      g.font='700 82px "Noto Sans CJK SC",system-ui,sans-serif';g.fillStyle='#2b5051';g.textAlign='center';g.textBaseline='middle';
      g.fillText(label,64,64,96);
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;owned.add(t);
      return flat(0xffffff,{map:t,transparent:true,toneMapped:false,depthWrite:true});
    }
    function dropGeometry(a){
      const [theta0,y0,w,h,bulge]=a,P=[],UV=[],Ix=[],radial=32,rings=7;
      for(let j=0;j<=rings;j++)for(let k=0;k<radial;k++){
        const t=j/rings,a=k*TAU/radial,
          yy=y0+h*t*Math.sin(a)*(1+.13*Math.sin(a)),
          tang=w*t*Math.cos(a)*(1-.22*Math.sin(a)), rr=lineRadius(EXTERIOR,yy),
          ang=theta0+tang/rr;
        const outward=.0002+bulge*Math.pow(Math.max(0,1-t*t),.68);
        const r=outerAt(yy,ang)+outward;
        P.push(r*Math.sin(ang),yy,r*Math.cos(ang));
        UV.push(t,t*Math.sin(a));
        if(j<rings){
          const m=j*radial+k,n=j*radial+(k+1)%radial;
          // The first ring shares one actual apex. A duplicated apex
          // creates a different averaged normal on every sector and a
          // false spoke-shaped glint on an otherwise smooth water cap.
          if(j===0)Ix.push(0,m+radial,n+radial);
          else Ix.push(m,m+radial,n,n,m+radial,n+radial);
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.setIndex(Ix);
      g.computeVertexNormals();
      // Retain the original sampled coordinate layout for geometry
      // diagnostics, while all rendered apex faces reference vertex 0.
      // Keep the unreferenced coincident attributes consistent as well.
      const normals=g.attributes.normal;
      for(let k=1;k<radial;k++)normals.setXYZ(k,normals.getX(0),normals.getY(0),normals.getZ(0));
      g.computeBoundingSphere();
      return g;
    }
    function makeDrop(parent,suffix,i,a){
      const g=dropGeometries[i]||(dropGeometries[i]=dropGeometry(a));
      const o=mesh(parent,'condensation-cup-drop-'+suffix+'-'+String(i+1),g,dropletM);
      o.renderOrder=4;o.userData.wallDrop=true;
      return o;
    }
    // A contact readout of the prescribed *outer wall* temperature; no
    // simulated thermal lag, droplet count, humidity sensor or prediction.
    const housing=material(0x55716a,{roughness:.51,metalness:.14}),
      thermalPad=material(0x94938a,{roughness:.46,metalness:.34,flatShading:true}),
      lcdGlass=material(0xc5d2b5,{roughness:.65,metalness:.025}),
      lcdInk=flat(0xffffff,{vertexColors:true,toneMapped:false});
    function rounded(w,h,r){
      const x=w/2,y=h/2,s=new T.Shape();s.moveTo(-x+r,-y);s.lineTo(x-r,-y);
      s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);
      s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);
      s.quadraticCurveTo(-x,-y,-x+r,-y);return s;
    }
    function meterPad(){
      // The back follows the actual 96-sided outer glass, not its ideal
      // cylinder. The flat front seats the instrument without piercing it.
      const p=[],i=[],N=8;
      for(let j=0;j<=N;j++)for(const y of [meterY-.145,meterY+.145]){
        const a=(j-N/2)*TAU/ARCS,r=outerAt(y,a),x=r*Math.sin(a);
        p.push(x,y,r*Math.cos(a),x,y,padFace);
      }
      const quad=(a,b,c,d)=>i.push(a,b,c,a,c,d);
      for(let j=0;j<N;j++){
        const a=j*4,b=a+4;
        quad(a,a+2,b+2,b);quad(a+1,b+1,b+3,a+3);
        quad(a,b,b+1,a+1);quad(a+2,a+3,b+3,b+2);
      }
      quad(0,1,3,2);quad(N*4,N*4+2,N*4+3,N*4+1);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setIndex(i);g.computeVertexNormals();return g;
    }
    const padG=meterPad(), housingG=new T.ExtrudeGeometry(rounded(.988,.431,.061),
      {depth:.068,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:5}),
      lcdG=new T.ShapeGeometry(rounded(.882,.320,.023),5);
    const DIGITS=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
    function wallMeter(cup,k){
      const tag='condensation-cup-wall-',m=G(cup,tag+'meter-'+k),p=[],colors=[],ix=[],parts=[];
      mesh(m,tag+'contact-'+k,padG,thermalPad);
      mesh(m,tag+'housing-'+k,housingG,housing,0,meterY,padFace+.012);
      mesh(m,tag+'screen-'+k,lcdG,lcdGlass,0,meterY,screenZ);
      function face(points){
        const n=p.length/3;
        for(const [x,y]of points){p.push(x,y,0);colors.push(0,0,0);}
        let signed=0;for(let a=0;a<points.length;a++){const b=(a+1)%points.length;signed+=points[a][0]*points[b][1]-points[b][0]*points[a][1];}
        for(let a=1;a<points.length-1;a++)if(signed>0)ix.push(n,n+a,n+a+1);else ix.push(n,n+a+1,n+a);
        return [n,points.length];
      }
      function stroke(x,y,X,Y,t){
        const dx=X-x,dy=Y-y,L=Math.hypot(dx,dy),a=dx/L,b=dy/L,tx=-b*t,ty=a*t;
        return face([[x,y],[x+a*t+tx,y+b*t+ty],[X-a*t+tx,Y-b*t+ty],[X,Y],
          [X-a*t-tx,Y-b*t-ty],[x+a*t-tx,y+b*t-ty]]);
      }
      for(const x of [-.308,-.117,.103]){
        const h=.118,w=.065,t=.011;
        parts.push([stroke(x-w+.006,h,x+w-.006,h,t),stroke(x+w,h-.006,x+w,.006,t),
          stroke(x+w,-.006,x+w,-h+.006,t),stroke(x+w-.006,-h,x-w+.006,-h,t),
          stroke(x-w,-h+.006,x-w,-.006,t),stroke(x-w,.006,x-w,h-.006,t),
          stroke(x-w+.006,0,x+w-.006,0,t)]);
      }
      const fixed=[];fixed.push(face([[-.012,-.124],[.011,-.124],[.011,-.100],[-.012,-.100]]));
      // Actual degree ring and C, at the face with the digits (not a HUD).
      for(let i=0;i<12;i++){
        const a=i*TAU/12,b=(i+1)*TAU/12,x=.255,y=.081;
        fixed.push(face([[x+.024*Math.cos(a),y+.024*Math.sin(a)],[x+.024*Math.cos(b),y+.024*Math.sin(b)],
          [x+.011*Math.cos(b),y+.011*Math.sin(b)],[x+.011*Math.cos(a),y+.011*Math.sin(a)]]));
      }
      // Continuous printed C rather than a fourth seven-segment digit.
      for(let i=0;i<22;i++){
        const a=(42+276*i/22)*D2R,b=(42+276*(i+1)/22)*D2R,x=.338,y=-.008;
        fixed.push(face([[x+.056*Math.cos(a),y+.082*Math.sin(a)],[x+.056*Math.cos(b),y+.082*Math.sin(b)],
          [x+.037*Math.cos(b),y+.062*Math.sin(b)],[x+.037*Math.cos(a),y+.062*Math.sin(a)]]));
      }
      const g=new T.BufferGeometry(),ink=new T.Color(0x23352d),inactive=new T.Color(0xb8c7a9);
      g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      const col=new T.Float32BufferAttribute(colors,3);col.setUsage(T.DynamicDrawUsage);g.setAttribute('color',col);
      const color=([first,n],c)=>{for(let a=first;a<first+n;a++)col.setXYZ(a,c.r,c.g,c.b);};
      for(const t of fixed)color(t,ink);
      const display=mesh(m,tag+'display-'+k,g,lcdInk,0,meterY,screenZ+.001);
      // The controller may set a true dew-point value between two slider ticks.
      // Preserve the original 0.1-degree digits, and mark their rounding on the LCD itself.
      const waves=[-.020,.020].map(y=>{
        const xs=[-.435,-.429,-.423,-.418,-.412,-.406,-.400,-.395,-.389],ys=[-.005,.003,.009,.006,0,-.007,-.009,-.005,.004],shape=new T.Shape();
        xs.forEach((x,i)=>i===0?shape.moveTo(x,y+ys[i]+.0055):shape.lineTo(x,y+ys[i]+.0055));
        for(let i=xs.length-1;i>=0;i--)shape.lineTo(xs[i],y+ys[i]-.0055);
        shape.closePath();return shape;
      });
      const approx=mesh(m,tag+'approx-'+k,new T.ShapeGeometry(waves),flat(0x23352d,{toneMapped:false}),0,meterY,screenZ+.001);
      m.traverse(o=>{if(o.isMesh)o.userData.wallMeter=true;});
      let shown;const write=n=>{
        const tenth=Number.isFinite(n)?Math.round(n*10):-1;
        approx.visible=tenth>=0&&Math.abs(n-tenth/10)>1e-9;
        if(tenth===shown)return;shown=tenth;
        const bits=tenth<0?[0,0,0]:[tenth>=100?DIGITS[Math.floor(tenth/100)]:0,DIGITS[Math.floor(tenth/10)%10],DIGITS[tenth%10]];
        for(let i=0;i<3;i++)for(let j=0;j<7;j++)color(parts[i][j],bits[i]&(1<<j)?ink:inactive);
        display.geometry.attributes.color.needsUpdate=true;
      };write(null);return write;
    }
    function makeCup(id,x){
      const k=id.toLowerCase(),cup=G(model,'condensation-cup-'+k,x);
      const seat=mesh(cup,'condensation-cup-open-seat-'+k,lathe([[1.19,-.165],[1.28,-.15],[1.297,-.105],[1.275,-.021],
        [1.225,.028],[1.080,.034],[.982,.022],[.886,-.041],[.893,-.121],[.919,-.165],[1.19,-.165]]),clay);
      torus(cup,'condensation-cup-seat-edge-'+k,1.263,.018,endgrain,-.079);
      const body=mesh(cup,'condensation-cup-glass-'+k,glassG,glassM);body.renderOrder=2;
      const bath=mesh(cup,'condensation-cup-liquid-'+k,liquidG,liquidM);bath.renderOrder=1;
      const [waterR]=WETTED[0];
      const topG=new T.CircleGeometry(waterR,ARCS),top=mesh(cup,'condensation-cup-meniscus-'+k,topG,surfaceM,0,LIQUID_Y);
      top.rotation.x=-Math.PI*.5;top.renderOrder=1;
      // Keep the decorative highlight just inside the inner glass face.
      const edge=torus(cup,'condensation-cup-meniscus-rim-'+k,waterR-.0112,.011,liquidEdge,LIQUID_Y);edge.renderOrder=1;
      const foot=torus(cup,'condensation-cup-glass-foot-'+k,1.045,.016,glassEdge,.089);
      foot.renderOrder=3;
      const collar=torus(cup,'condensation-cup-neck-edge-'+k,1.139,.024,polish,2.952);
      collar.renderOrder=3;
      const closure=G(cup,'condensation-cup-lid-'+k);
      // The dark continuous gasket is physically between glass neck and threaded cap.
      mesh(closure,'condensation-cup-gasket-'+k,lathe([[1.039,3.094],[1.109,3.094],[1.112,3.106],
        [1.110,3.125],[1.038,3.125],[1.037,3.107],[1.039,3.094]]),sealMat);
      const cap=mesh(closure,'condensation-cup-lid-shell-'+k,lathe([[1.154,2.999],[1.16,2.999],[1.196,3.021],[1.209,3.055],
        [1.209,3.184],[1.164,3.234],[1.114,3.251],[.965,3.257],[0,3.257],[0,3.119],
        [1.143,3.119],[1.157,3.108],[1.159,3.028],[1.154,3.005],[1.154,2.999]]),bodyLid);
      const ledge=torus(closure,'condensation-cup-lid-edge-'+k,1.194,.023,lidEdge,3.086);
      cylinder(closure,'condensation-cup-lid-top-'+k,.971,.992,.035,capTop,3.255);
      const ribs=new T.CylinderGeometry(.018,.018,.105,7),band=new T.InstancedMesh(ribs,lidEdge,56),tmp=new T.Matrix4();
      band.name='condensation-cup-grip-flutes-'+k;
      for(let i=0;i<56;i++){const a=i*TAU/56;band.setMatrixAt(i,tmp.makeTranslation(1.204*Math.sin(a),3.124,1.204*Math.cos(a)));}
      closure.add(band);owned.add(ribs);band.computeBoundingSphere();
      const texture=plaqueTexture(id),lens=new T.CircleGeometry(.208,48);
      // Printed letters are small physical labels; duplicated around the collar only to remain legible while orbiting.
      for(let i=0;i<4;i++){
        const a=i*TAU/4;
        const hinge=G(cup,'condensation-cup-badge-seat-'+k+'-'+i,1.194*Math.sin(a),.162,1.194*Math.cos(a));hinge.rotation.y=a;
        const carrier=mesh(hinge,'condensation-cup-badge-base-'+k+'-'+i,new T.BoxGeometry(.48,.46,.069),labelBack,0,0,.121);
        if(texture)mesh(hinge,'condensation-cup-badge-'+k+'-'+i,lens,texture,0,0,.158);

      }
      if(texture){
        const ink=mesh(closure,'condensation-cup-badge-top-'+k,new T.CircleGeometry(.258,64),texture,0,3.277);
        ink.rotation.x=-Math.PI/2;
      }
      const setMeter=wallMeter(cup,k);
      const drops=G(cup,'condensation-cup-droplets-'+k);
      for(let i=0;i<DROPS.length;i++)makeDrop(drops,k,i,DROPS[i]);
      drops.visible=false;
      const optics=[];
      // Give every authored mesh its vessel identity, including the protruding
      // caps. No invisible proxies inflated beyond the real geometry.
      cup.traverse(o=>{if(o.isMesh){
        o.userData.cupId=id;
        if(o.material.transparent)optics.push({object:o,layer:o.renderOrder});
      }});
      return {cup,drops,optics,setMeter};
    }
    // The original fixed cut and original fixture assets have identities
    // independent of a later observed frame. Do not bless a visible subset
    // or a same-sized substitute merely because the renderer submitted it.
    const authoredFields=['visible','colorWrite','opacity','transparent','side','depthTest','depthWrite','forceSinglePass','wireframe','map','alphaTest'];
    function capturePairTree(node){
      const result=[];
      node.traverse(o=>{
        const g=o.isMesh?o.geometry:null,m=o.isMesh?o.material:null;
        result.push({o,parent:o.parent,visible:o.visible,pos:o.position.clone(),rot:o.quaternion.clone(),scale:o.scale.clone(),
          g,m,index:g?.index,idxArray:g?.index?.array,idxVersion:g?.index?.version,
          attrs:g?Object.entries(g.attributes).map(([k,a])=>[k,a,a.array,a.version]):[],
          start:g?.drawRange.start,count:g?.drawRange.count,
          groups:g?.groups.map(a=>[a,a.start,a.count,a.materialIndex])??[],
          fields:m?authoredFields.map(k=>m[k]):[],color:m?.color?.getHex(),mapVersion:m?.map?.version,
          vertexShader:m?.vertexShader,fragmentShader:m?.fragmentShader,bead:m?.uniforms?.bead?.value});
      });
      return result;
    }
    function samePairTree(tree,visibility=new Map()){
      return !!tree&&tree.every(a=>{
        const {o,g,m}=a;
        if(o.parent!==a.parent||o.visible!==(visibility.has(o)?visibility.get(o):a.visible)||
          !o.position.equals(a.pos)||!o.quaternion.equals(a.rot)||!o.scale.equals(a.scale))return false;
        if(!g)return true;
        return o.geometry===g&&o.material===m&&g.index===a.index&&g.index?.array===a.idxArray&&g.index?.version===a.idxVersion&&
          g.drawRange.start===a.start&&g.drawRange.count===a.count&&
          Object.keys(g.attributes).length===a.attrs.length&&a.attrs.every(([k,v,arr,ver])=>g.attributes[k]===v&&v.array===arr&&v.version===ver)&&
          g.groups.length===a.groups.length&&a.groups.every(([v,start,count,id],i)=>g.groups[i]===v&&v.start===start&&v.count===count&&v.materialIndex===id)&&
          authoredFields.every((k,i)=>Object.is(m[k],a.fields[i]))&&m.color?.getHex()===a.color&&m.map?.version===a.mapVersion&&
          m.vertexShader===a.vertexShader&&m.fragmentShader===a.fragmentShader&&m.uniforms?.bead?.value===a.bead;
      });
    }
    objects.A=makeCup('A',-1.62);objects.B=makeCup('B',1.62);
    const originalPairFixtures={};
    if(pairSections)for(const id of ['A','B']){
      const cup=objects[id].cup,k=id.toLowerCase(),names=['open-seat-'+k,'seat-edge-'+k,'badge-top-'+k,
        ...[0,1,2,3].map(i=>'badge-seat-'+k+'-'+i)];
      const nodes=names.map(n=>cup.getObjectByName('condensation-cup-'+n));
      originalPairFixtures[id]=nodes.every(Boolean)?nodes.flatMap(capturePairTree):null;
    }
    // A virtual diametral cut, not an opened vessel. Its z=0 plane is two
    // of the real 96-sector meridians. The retained frontiers use half of
    // the *same* glass, liquid, seal, cap and drop triangles, in cup space.
    const sections={},sectionGeom=new Map();
    function buildSection(id){
      if(sections[id])return sections[id];
      const k=id.toLowerCase(),cup=objects[id].cup,part=G(model,'condensation-cup-section-'+k,cup.position.x);
      part.visible=false;
      const partMesh=(parent,name,g,m,order=0)=>{
        const n=mesh(parent,'condensation-cup-section-'+name+'-'+k,g,m);n.userData.cupId=id;n.userData.sectionPart=true;
        n.renderOrder=order;return n;
      };
      function cached(n,create){
        if(!sectionGeom.has(n)){
          const g=create();sectionGeom.set(n,g);if(g)owned.add(g);
        }return sectionGeom.get(n);
      }
      const sc=sections.materials||(sections.materials={
        glass:material(0x9bccc3,{roughness:.49,metalness:.08}),liquid:material(0xe5af63,{roughness:.47}),
        seal:material(0x45605b,{roughness:.64}),lid:material(0xe2eae0,{roughness:.59}),
        bead:material(0x68b6b7,{roughness:.21,metalness:.04}),cap:material(0xf2f0d9,{roughness:.56})
      });
      function faces(profile){
        const xyz=[];for(const sign of [-1,1]){
          const q=[];for(const [r,y] of profile){
            const b=new T.Vector2(sign*r,y);if(!q.length||b.distanceToSquared(q[q.length-1])>1e-15)q.push(b);}
          if(q[0].distanceToSquared(q[q.length-1])<1e-15)q.pop();
          for(let [a,b,c] of T.ShapeUtils.triangulateShape(q,[])){
            const s=q[a],t=q[b],u=q[c];if((t.x-s.x)*(u.y-s.y)-(t.y-s.y)*(u.x-s.x)<0)[b,c]=[c,b];
            for(const j of [a,b,c])xyz.push(q[j].x,q[j].y,0);
          }
        }
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeVertexNormals();return g;
      }
      function round(name,skinProfile,fillProfile,original,cutMat,order=0,segments=ARCS){
        const surf=cached(name+'-skin',()=>new T.LatheGeometry(skinProfile.map(t=>new T.Vector2(...t)),segments/2,Math.PI/2,Math.PI));
        partMesh(part,name+'-skin',surf,original,order);partMesh(part,name+'-cut',cached(name+'-cut',()=>faces(fillProfile)),cutMat);
      }
      const source=n=>cup.getObjectByName('condensation-cup-'+n+'-'+k);
      // In the physical hall retain the same half ceramic cradle. Its
      // lower annulus remains on the real table; the independent cut stays unchanged.
      if(sectionSeat){
        const seat=source('open-seat'),profile=seat.geometry.parameters.points.map(p=>[p.x,p.y]);
        round('support-seat',profile,profile,seat.material,seat.material);
        for(const role of ['skin','cut']){
          const support=part.getObjectByName('condensation-cup-section-support-seat-'+role+'-'+k);
          delete support.userData.cupId;delete support.userData.sectionPart;
          support.userData.sectionSupport=true;
        }
      }
      round('glass',SHELL,SHELL,glassM,sc.glass,2);
      round('liquid',LIQUID,[...LIQUID,[0,LIQUID_Y]],liquidM,sc.liquid,1);
      // Original top is an open circular sheet at a fixed level. Seal only
      // that *real* water surface; the air above it remains empty space.
      const top=partMesh(part,'meniscus',cached('top',()=>new T.CircleGeometry(WETTED[0][0],ARCS/2,0,Math.PI)),surfaceM,1);
      top.rotation.x=-Math.PI/2;top.position.y=LIQUID_Y;
      for(const [n,m] of [['gasket',sc.seal],['lid-shell',sc.lid]]){
        const o=source(n),profile=o.geometry.parameters.points.map(p=>[p.x,p.y]);round(n,profile,profile,o.material,m);
      }
      const topSource=source('lid-top'),cp=topSource.geometry.parameters,topY=topSource.position.y,
        topProfile=[[0,topY-cp.height/2],[cp.radiusBottom,topY-cp.height/2],[cp.radiusTop,topY+cp.height/2],[0,topY+cp.height/2]];
      round('cap',topProfile,topProfile,topSource.material,sc.cap,0,cp.radialSegments);
      const beads=G(part,'condensation-cup-section-beads-'+k);
      // The two cut bead surfaces have exactly the intersections of the
      // authored bumpy water caps with z=0. Their back edge meets the same
      // exact faceted outside contour, not the inner wall or a floating icon.
      function slicedDrop(i){
        const original=dropGeometries[i],p=original.attributes.position,n=original.attributes.normal,t=original.attributes.uv;
        if(!original.boundingBox)original.computeBoundingBox();
        if(original.boundingBox.min.z>=0)return {skin:null,face:null};
        if(original.boundingBox.max.z<=0)return {skin:original,face:null};
        const vertices=Array.from({length:p.count},(_,j)=>({p:V().fromBufferAttribute(p,j),n:V().fromBufferAttribute(n,j),t:new T.Vector2().fromBufferAttribute(t,j)})),
          idx=original.index.array,pos=[],norm=[],uv=[],rim=[],surface=[],fd=[];
        function split(a,b){const f=a.p.z/(a.p.z-b.p.z),v={p:a.p.clone().lerp(b.p,f),n:a.n.clone().lerp(b.n,f).normalize(),t:a.t.clone().lerp(b.t,f)};v.p.z=0;return v;}
        function push(a,b,c){for(const j of [a,b,c]){pos.push(j.p.x,j.p.y,j.p.z);norm.push(j.n.x,j.n.y,j.n.z);uv.push(j.t.x,j.t.y);}}
        for(let j=0;j<idx.length;j+=3){
          const tri=[vertices[idx[j]],vertices[idx[j+1]],vertices[idx[j+2]]];let prev=tri[2],keep=[];
          for(const cur of tri){
            if((prev.p.z<0)!==(cur.p.z<0)){const v=split(prev,cur);keep.push(v);rim.push(v.p);}
            if(cur.p.z<=0)keep.push(cur);prev=cur;
          }
          for(let a=1;a+1<keep.length;a++)push(keep[0],keep[a],keep[a+1]);
        }
        const skin=new T.BufferGeometry();skin.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        skin.setAttribute('normal',new T.Float32BufferAttribute(norm,3));skin.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        rim.sort((a,b)=>a.y-b.y);for(const pt of rim)if(!surface.length||pt.distanceToSquared(surface[surface.length-1])>1e-14)surface.push(pt);
        const sign=Math.sign(surface[Math.floor(surface.length/2)].x),a=sign>0?Math.PI/2:Math.PI*1.5;
        for(let j=1;j<surface.length;j++){
          const b=surface[j-1],d=surface[j],wr=y=>V(sign*outerAt(y,a),y,0),u=wr(b.y),v=wr(d.y);
          function tri(x,y,z){if((y.x-x.x)*(z.y-x.y)-(y.y-x.y)*(z.x-x.x)<0)[y,z]=[z,y];for(const h of [x,y,z])fd.push(h.x,h.y,0);}
          tri(b,d,v);tri(b,v,u);
        }
        const face=new T.BufferGeometry();face.setAttribute('position',new T.Float32BufferAttribute(fd,3));face.computeVertexNormals();
        return {skin,face};
      }
      for(let i=0;i<dropGeometries.length;i++){
        const tag='water-'+i;if(!sectionGeom.has(tag+'-skin')){
          const pair=slicedDrop(i);for(const name of ['skin','face']){const g=pair[name];sectionGeom.set(tag+'-'+name,g);if(g)owned.add(g);}}
        const skin=sectionGeom.get(tag+'-skin'),face=sectionGeom.get(tag+'-face');
        if(skin)partMesh(beads,tag+'-skin',skin,dropletM,4).userData.wallDrop=true;
        if(face)partMesh(beads,tag+'-face',face,sc.bead).userData.wallDrop=true;
      }
      const optics=[];if(pairSections)part.traverse(o=>{if(o.isMesh&&o.material.transparent)optics.push({object:o,layer:o.renderOrder});});
      return sections[id]={part,beads,optics,fixture:null,source:pairSections?capturePairTree(part):null,fixtureSource:null};
    }

    const authoredLayers=Object.values(objects).flatMap(({optics})=>optics.map(o=>o.layer));
    const layerSpan=Math.max(...authoredLayers)-Math.min(...authoredLayers)+1;
    // Small side links suggest one shared stand, but the bottom remains open under each real glass foot.
    const bridges=[];
    for(const s of [-1,1]){
      const link=mesh(model,'condensation-cup-shared-link-'+s,new T.BoxGeometry(.91,.10,.09),endgrain,0,-.105,s*.34);
      link.rotation.y=s*.07;bridges.push(link);
    }
    let retired=false,frontCup=null,pairView=false,pairLayerSpan=1,expectedDrops={A:false,B:false};
    const pairBridgeSource=pairSections?bridges.flatMap(capturePairTree):null;
    const hits=[],visibleMeshes=[];
    const validId=id=>id==='A'||id==='B';
    function applySolution(q,{revealed=true,onVisibilityChange}={}){
      if(retired)return false;
      for(const id of ['A','B']){
        const row=Array.isArray(q?.cups)?q.cups.find(x=>x?.id===id):null;
        objects[id].setMeter(row?.wallC);
        const show=revealed!==false&&row?.state==='droplets';
        if(pairSections)expectedDrops[id]=show;
        if(objects[id].drops.visible!==show)onVisibilityChange?.();
        objects[id].drops.visible=show;if(sections[id])sections[id].beads.visible=show;
      }
      return true;
    }
    // This is camera direction in the original model coordinates. The
    // shared host may transform its actual world direction into this datum.
    function orderForView(direction){
      if(retired||!Number.isFinite(direction?.x))return false;
      const near=direction.x>0?'B':'A';
      if(near!==frontCup){
        frontCup=near;
        for(const id of ['A','B'])for(const {object,layer} of objects[id].optics)
          object.renderOrder=layer+(id===near?layerSpan:0);
      }
      // The half shells also share the original far-to-near optical
      // layering, but only when the two actual cut specimens are visible.
      if(pairView)for(const id of ['A','B'])if(sections[id])
        for(const {object,layer} of sections[id].optics)object.renderOrder=layer+(pairView&&id===near?pairLayerSpan:0);
      return true;
    }
    function prepareSection(id){
      if(retired||!validId(id))return null;
      const piece=buildSection(id);piece.beads.visible=objects[id].drops.visible;
      return piece;
    }
    function pairFixture(id){
      const sec=sections[id];if(sec.fixture)return sec.fixture;
      if(!samePairTree(originalPairFixtures[id]))return null;
      const k=id.toLowerCase(),cup=objects[id].cup,fixture=G(sec.part,'condensation-cup-section-pair-fixture-'+k),
        authored=new Map(objects[id].optics.map(({object,layer})=>[object,layer]));
      // The real original ceramic support and its existing four physical
      // A/B identifiers stay seated at their exact authored positions.
      // They are not a new anatomical layer or evidence of condensation.
      const clonePart=source=>{
        if(!source)return null;
        const p=source.clone(true),originals=[],duplicates=[];
        source.traverse(o=>originals.push(o));p.traverse(o=>duplicates.push(o));
        for(let i=0;i<duplicates.length;i++){
          const o=duplicates[i],layer=authored.get(originals[i]);
          if(layer!==undefined)o.renderOrder=layer;
          o.name='condensation-cup-section-pair-'+o.name.replace(/^condensation-cup-/,'');
        }
        fixture.add(p);return p;
      };
      const clone=n=>clonePart(cup.getObjectByName('condensation-cup-'+n+'-'+k));
      const seat=clone('open-seat'),edge=clone('seat-edge');let marks=0;
      for(let i=0;i<4;i++){
        const original=cup.getObjectByName('condensation-cup-badge-seat-'+k+'-'+i);
        if(original?.getObjectByName('condensation-cup-badge-'+k+'-'+i)){
          marks++;clonePart(original);
        }
      }
      // Reuse the very same cap ink on the retained half of the real lid.
      // The complete original circular ink remains inside z<=0 here.
      const top=clone('badge-top');if(top)top.position.z=-.32;
      if(!seat||!edge||!top||marks!==4){fixture.removeFromParent();return null;}
      fixture.traverse(o=>{if(o.isMesh&&o.material.transparent)sec.optics.push({object:o,layer:o.renderOrder});});
      fixture.visible=false;sec.fixture=fixture;sec.fixtureSource=capturePairTree(fixture);return fixture;
    }
    function setSelection(inspected=null,sectionId=null){
      const pair=sectionId==='both';
      if(retired||inspected!==null&&!validId(inspected)||
        (pair?(!pairSections||inspected!==null):sectionId!==null&&(!validId(sectionId)||sectionId!==inspected)))return false;
      if(pair){for(const id of ['A','B'])if(!prepareSection(id)||!pairFixture(id))return false;}
      else if(sectionId&&!prepareSection(sectionId))return false;
      pairView=pair;
      if(pair){
        const layers=['A','B'].flatMap(k=>sections[k].optics.map(o=>o.layer));
        pairLayerSpan=Math.max(...layers)-Math.min(...layers)+1;
      }
      for(const k of ['A','B']){
        objects[k].cup.visible=!sectionId&&(!inspected||inspected===k);
        if(sections[k]){
          sections[k].part.visible=pair||k===sectionId;
          if(sections[k].fixture)sections[k].fixture.visible=pair;
          for(const {object,layer} of sections[k].optics)object.renderOrder=layer+(pair&&k===frontCup?pairLayerSpan:0);
        }
      }
      for(const link of bridges)link.visible=!inspected;
      return true;
    }
    function pairExpected(){
      if(!pairSections||!pairView||!samePairTree(pairBridgeSource))return null;
      const expected=new Set(pairBridgeSource.filter(a=>a.g).map(a=>a.o));
      for(const id of ['A','B']){
        const sec=sections[id],drop=expectedDrops[id];
        if(!sec||objects[id].cup.visible||objects[id].drops.visible!==drop||
          !samePairTree(sec.source,new Map([[sec.part,true],[sec.beads,drop]]))||
          !samePairTree(sec.fixtureSource,new Map([[sec.fixture,true]])))return null;
        for(const a of [...sec.source,...sec.fixtureSource])if(a.g){
          if(a.o.userData.wallDrop&&!drop)continue;
          expected.add(a.o);
        }
      }
      return expected;
    }
    // Internal apparatus evidence only. The host still owns actual surface
    // presentation, physical room occlusion and gesture authorization.
    function pickSurface(ray){
      if(retired||!ray?.ray)return null;
      for(let p=model;p;p=p.parent)if(!p.visible)return null;
      visibleMeshes.length=hits.length=0;
      model.traverseVisible(o=>{if(o.isMesh&&o.material.visible)visibleMeshes.push(o);});
      ray.intersectObjects(visibleMeshes,false,hits);
      let front=null;
      for(const h of hits){
        const o=h.object;
        if(o.userData.wallDrop)return h;
        if(!front)front=h;
        if(!o.material.transparent||o.material.depthWrite)break;
      }
      return front?.object.userData.cupId?front:null;
    }
    function dispose(detach=true){if(retired)return;retired=true;if(detach)model.removeFromParent();for(const o of owned)o.dispose?.();}
    const api=Object.freeze({root:model,applySolution,orderForView,prepareSection,setSelection,pickSurface,...(pairSections?{pairExpected}:{}),
      cupRoot:id=>validId(id)?objects[id].cup:null,sectionRoot:id=>validId(id)?sections[id]?.part??null:null,dispose:()=>dispose(true)});
    return {api,objects,dispose};
  }
  function buildApparatus(T,options={}){return assemble(T,options)?.api??null;}
  function create(canvas,options={}){
    const T=options.THREE||root.THREE;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'default'});}
    catch(e){options.onError?.(e);return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
    const scene=new T.Scene();scene.name='condensation-cup-scene';scene.background=new T.Color(0xf6faf0);
    const camera=new T.OrthographicCamera(-3,3,3,-3,.05,90);camera.name='condensation-cup-camera';
    const setup=renderer.shadowMap;if(setup)setup.enabled=false;
    scene.add(new T.HemisphereLight(0xfff9e6,0xabc4ce,2.00));
    for(const [color,power,x,y,z] of [[0xffedcf,2.34,-5,7,6],[0xcdf1ff,1.53,5,5,-4],[0xfffbdf,.53,-2,-4,4]]){
      const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
    }
    const doc=options.document||canvas.ownerDocument||root.document;
    const assembly=assemble(T,{parent:scene,document:doc,pairSections:true});
    const {api:apparatus,objects}=assembly;
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    let sectionClose=false,sectionSide=1,preSection=null,sectionFocus=null,sectionPose=null;
    const target=V(0,1.545,0), corners=[];
    for(const x of [-2.99,2.99])for(const y of [-.215,3.33])for(const z of [-1.352,1.352])corners.push(V(x,y,z).sub(target));
    const ray=new T.Raycaster(),ndc=new T.Vector2(), macroTarget=V();
    let inspected=null,sectionId=null, meterView=false, overviewPose=null, focusY=2.21, focusPoint=null, presented=false,presentation=null;
    const windowView=doc?.defaultView||root;
    const cancelPointers=()=>retire();
    const whenHidden=()=>{if(doc?.hidden)retire();};
    doc?.addEventListener?.('visibilitychange',whenHidden);
    windowView?.addEventListener?.('blur',cancelPointers);
    let current=FRONT,session=null,dpr=0,W=0,H=0,suspended=false,dead=false;
    const handlers=new Map();
    const priorTouch=canvas.style?.touchAction;
    if(canvas.style)canvas.style.touchAction='none';
    function view(yaw,pitch){current={yaw:wrap(yaw),pitch:phase(pitch)};}
    // Loss can already be observable to WebGL before its queued DOM
    // notification. Let the controller retain this exact specimen view.
    function hasLostContext(){
      if(suspended)return true;
      try{return renderer.getContext?.()?.isContextLost?.()===true;}catch(_){return false;}
    }
    // An advanced renderer frame counter alone is not a visible cup. Bind
    // interaction to this exact default, non-scissored canvas submission.
    function surface(){
      const gl=renderer.getContext?.(),rect=canvas.getBoundingClientRect(),
        sw=Math.floor(W*dpr),sh=Math.floor(H*dpr);
      if(dead||suspended||canvas.hidden||renderer.domElement!==canvas||!gl||gl.canvas!==canvas||
         gl.isContextLost?.()!==false||renderer.getRenderTarget?.()!==null||
         renderer.getScissorTest?.()!==false||sw<3||sh<3||canvas.width!==sw||canvas.height!==sh||
         gl.drawingBufferWidth!==sw||gl.drawingBufferHeight!==sh||rect.width!==W||rect.height!==H||
         ![rect.left,rect.top,rect.width,rect.height].every(Number.isFinite))return null;
      return {gl,sw,sh};
    }
    const sameSurface=(a,b)=>!!(a&&b&&a.gl===b.gl&&a.sw===b.sw&&a.sh===b.sh);
    const hasTriangles=()=>Number.isFinite(renderer.info?.render?.triangles)&&renderer.info.render.triangles>0;
    function invalidFrame(transient,notify=true){
      presented=false;presentation=null;W=H=0;retire();
      if(notify&&!dead)options.onFrameInvalid?.(transient);
      return transient?null:false;
    }
    // Only the explicitly requested two-cut view has this additional
    // presentation witness. It never changes the ordinary single view.
    const pairGL=(()=>{try{return renderer.getContext?.();}catch(_){return null;}})(),
      pairNative=new Map(['drawElements','drawArrays'].map(k=>[k,pairGL?.[k]])),
      pairMaterial=['visible','colorWrite','opacity','transparent','forceSinglePass','wireframe','depthTest','depthWrite','map','alphaTest','polygonOffset'];
    function pairAvailable(){try{return !!pairGL&&renderer.getContext?.()===pairGL&&typeof renderer.renderBufferDirect==='function'&&
      [...pairNative.entries()].every(([k,v])=>typeof v==='function'&&pairGL[k]===v);}catch(_){return false;}}
    function pairBorrow(owner,key,make,expected){
      const old=owner?.[key],d=owner&&Object.getOwnPropertyDescriptor(owner,key);
      if(typeof old!=='function'||expected!==undefined&&old!==expected)return null;
      const token={active:true},fn=make(old,token);
      try{Object.defineProperty(owner,key,d&&Object.hasOwn(d,'value')?{...d,value:fn}:{value:fn,writable:true,configurable:true,enumerable:!!d?.enumerable});}
      catch(_){return null;}
      if(owner[key]!==fn)return null;
      token.restore=()=>{token.active=false;if(owner[key]!==fn)return false;
        try{if(d)Object.defineProperty(owner,key,d);else if(!Reflect.deleteProperty(owner,key))return false;return owner[key]===old;}catch(_){return false;}};
      return token;
    }
    function pairSnapshot(){
      const parts=new Map();let good=true;
      const expected=apparatus.pairExpected?.(),gl=renderer.getContext?.();
      if(!expected||!pairAvailable()||gl!==pairGL||!apparatus.sectionRoot('A')?.visible||!apparatus.sectionRoot('B')?.visible)return null;
      apparatus.root.updateMatrixWorld(true);
      apparatus.root.traverseVisible(o=>{
        if(!o.isMesh||!camera.layers.test(o.layers))return;
        if(!expected.has(o)){good=false;return;}
        const g=o.geometry,m=o.material,n=g?.index?.count??g?.attributes.position?.count;
        if(!g||!m||Array.isArray(m)||!m.visible||!m.colorWrite||m.wireframe||o.isInstancedMesh||
          !Number.isSafeInteger(n)||n<3||n%3||g.drawRange.start!==0||g.drawRange.count<n){good=false;return;}
        const side=m.side,sides=m.transparent&&side===T.DoubleSide&&!m.forceSinglePass?[T.BackSide,T.FrontSide]:[side];
        parts.set(o,{o,g,m,n,side,sides,done:0,parent:o.parent,world:o.matrixWorld.clone(),order:o.renderOrder,
          attrs:Object.entries(g.attributes).map(([k,v])=>[k,v,v.array,v.version]),index:g.index,indexArray:g.index?.array,indexVersion:g.index?.version,
          start:g.drawRange.start,count:g.drawRange.count,groups:g.groups.map(x=>[x,x.start,x.count,x.materialIndex]),
          values:pairMaterial.map(k=>m[k]),mapVersion:m.map?.version,color:m.color?.getHex()});
      });
      return good&&parts.size===expected.size?{parts,world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone()}:null;
    }
    function samePairPart(a,o,m,side=a?.side){
      if(!a||o!==a.o||o.parent!==a.parent||o.geometry!==a.g||o.material!==m||m!==a.m||
        !a.world.equals(o.matrixWorld)||o.renderOrder!==a.order||m.side!==side||m.map?.version!==a.mapVersion||m.color?.getHex()!==a.color)return false;
      const g=a.g;
      return pairMaterial.every((k,i)=>Object.is(m[k],a.values[i]))&&g.index===a.index&&g.index?.array===a.indexArray&&g.index?.version===a.indexVersion&&
        g.drawRange.start===a.start&&g.drawRange.count===a.count&&
        Object.keys(g.attributes).length===a.attrs.length&&a.attrs.every(([k,v,arr,ver])=>g.attributes[k]===v&&v.array===arr&&v.version===ver)&&
        g.groups.length===a.groups.length&&a.groups.every(([v,start,count,id],i)=>g.groups[i]===v&&v.start===start&&v.count===count&&v.materialIndex===id);
    }
    function samePair(f){
      if(!f||!f.world.equals(camera.matrixWorld)||!f.lens.equals(camera.projectionMatrix))return false;
      apparatus.root.updateMatrixWorld(true);let n=0,valid=true;
      apparatus.root.traverseVisible(o=>{if(o.isMesh&&camera.layers.test(o.layers)){n++;if(!samePairPart(f.parts.get(o),o,o.material))valid=false;}});
      return valid&&n===f.parts.size;
    }
    function drawPair(f,draw){
      if(!f){draw();return false;}
      const gl=pairGL,guards=[];let active=null,good=true;
      const borrow=(owner,key,make,expected)=>{
        const t=pairBorrow(owner,key,make,expected);if(t)guards.push(t);else good=false;
      };
      try{
        for(const k of ['drawElements','drawArrays'])borrow(gl,k,(old,t)=>function(...args){
          if(!t.active||!active)return old.apply(this,args);
          const s=active,{a,side}=s;s.calls++;let ok=false;
          try{
            const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),
              type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[a.g.index?.array?.BYTES_PER_ELEMENT];
            ok=this===gl&&args[0]===gl.TRIANGLES&&
              (a.g.index?k==='drawElements'&&args.length===4&&args[1]===a.n&&args[2]===type&&args[3]===0:
                k==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===a.n)&&samePairPart(a,a.o,a.m,side)&&
              renderer.getRenderTarget?.()===null&&gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.isContextLost()===false&&
              !gl.isEnabled(gl.SCISSOR_TEST)&&gl.isEnabled(gl.DEPTH_TEST)===a.m.depthTest&&gl.getParameter(gl.DEPTH_WRITEMASK)===a.m.depthWrite&&
              mask?.length===4&&Array.from(mask).every(v=>v===true)&&
              vp?.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===canvas.width&&vp[3]===canvas.height;
          }catch(_){}
          const out=old.apply(this,args);if(ok)s.done++;return out;
        },pairNative.get(k));
        borrow(renderer,'renderBufferDirect',(old,t)=>function(c,s,g,m,o,group){
          const out=()=>old.apply(this,arguments);if(!t.active||!good)return out();
          const a=f.parts.get(o),side=a?.sides[a.done];
          if(this!==renderer||c!==camera||s!==scene||!a||side===undefined||group!=null||g!==a.g||m!==a.m||!samePairPart(a,o,m,side)){good=false;return out();}
          const previous=active,q={a,side,calls:0,done:0};active=q;
          try{const value=out();if(q.calls===1&&q.done===1&&samePairPart(a,o,m,side))a.done++;else good=false;return value;}
          finally{active=previous;}
        });
        draw();
      }finally{for(const t of guards.reverse())if(!t.restore())good=false;}
      return good&&samePair(f)&&[...f.parts.values()].every(a=>a.done===a.sides.length);
    }
    function hasPresented(){
      if(!presented||dead||hasLostContext()||!sameSurface(presentation?.surface,surface())||
         presentation.serial!==renderer.info?.render?.frame||!hasTriangles()||sectionId==='both'&&!samePair(presentation.pair)){
        invalidFrame(!hasLostContext(),false);return false;
      }
      return true;
    }
    function paint(){
      if(dead)return false;
      if(hasLostContext())return invalidFrame(false);
      presented=false;presentation=null;
      const box=canvas.getBoundingClientRect();
      if(box.width<3||box.height<3)return invalidFrame(true);
      const requested=Math.min(1.55,Math.max(1,Number.isFinite(root.devicePixelRatio)?root.devicePixelRatio:1));
      if(box.width!==W||box.height!==H||dpr!==requested){
        if(W&&H&&(W!==box.width||H!==box.height))retire();
        W=box.width;H=box.height;dpr=requested;renderer.setPixelRatio?.(dpr);renderer.setSize(W,H,false);
      }
      if(hasLostContext())return invalidFrame(false);
      const before=surface(),frame=renderer.info?.render?.frame;
      if(!before||!Number.isSafeInteger(frame))return invalidFrame(true);
      const p=current.pitch*D2R,y=current.yaw*D2R,cy=Math.cos(y),sy=Math.sin(y),
        cp=Math.cos(p),sp=Math.sin(p);
      const direction=V(sy*cp,sp,cy*cp), up=V(-sy*sp,cp,-cy*sp),right=V().crossVectors(up,direction);
      // Preserve the authored optical layers within each cup, but composite
      // the farther vessel before its neighbor. Its beads cannot appear in
      // front of the nearer dry glass simply because beads use a higher layer.
      apparatus.orderForView(direction);
      // A direct observation magnifies the actual visible point under the ray,
      // in the original world and sight direction (including caps and feet).
      const singleSection=sectionId&&sectionId!=='both';
      const pivot=singleSection?(sectionClose&&sectionFocus?sectionFocus:macroTarget.set(objects[sectionId].cup.position.x+(sectionClose?sectionSide*1.02:0),sectionClose?1.98:1.61,0)):
        inspected?(focusPoint||macroTarget.set(objects[inspected].cup.position.x,focusY,0)):target;
      camera.position.copy(pivot).addScaledVector(direction,16);camera.up.copy(up);camera.lookAt(pivot);
      let x=0,h=0;for(const c of corners){x=Math.max(x,Math.abs(c.dot(right)));h=Math.max(h,Math.abs(c.dot(up)));}
      const aspect=W/H,half=singleSection?(sectionClose?Math.max(.91,.86/aspect):Math.max(Math.hypot(up.x,up.z)*1.28+Math.abs(up.y)*1.67,(Math.hypot(right.x,right.z)*1.28+Math.abs(right.y)*1.67)/aspect)+.11):inspected?Math.max(.64,.90/aspect):Math.max(h+.13,(x+.115)/aspect)*1.026;
      camera.left=-half*aspect;camera.right=-camera.left;camera.bottom=-half;camera.top=half;
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
      const pair=sectionId==='both'?pairSnapshot():null;
      const pairOK=sectionId==='both'?drawPair(pair,()=>renderer.render(scene,camera)):(renderer.render(scene,camera),true);
      if(hasLostContext())return invalidFrame(false);
      if(!pairOK)return invalidFrame(true);
      const after=surface(),serial=renderer.info?.render?.frame;
      if(!sameSurface(before,after)||serial!==frame+1||!hasTriangles())return invalidFrame(true);
      presentation={surface:after,serial,pair};presented=true;return true;
    }
    let lastReveal;
    function update(q,{revealed=true}={}){
      if(revealed!==lastReveal)retire();lastReveal=revealed;
      apparatus.applySolution(q,{revealed,onVisibilityChange:retire});
      return paint();
    }
    function orbit(dx,dy){
      if(!Number.isFinite(dx)||!Number.isFinite(dy)||dead)return false;
      view(current.yaw+dx,current.pitch+dy);return paint();
    }
    // External view commands own the new pose, not a still-held old tap.
    function rotate(dx,dy){retire();return orbit(dx,dy);}
    function reset(){retire();current=FRONT;return paint();}
    function preset(n){
      if(n==='front')return reset();
      if(n!=='top'&&n!=='bottom')return false;
      retire();view(0,n==='top'?90:-90);
      return paint();
    }
    function visibleSelection(){apparatus.setSelection(inspected,sectionId);}
    function inspectSection(id,carryClose=false){
      if(dead||suspended||doc?.hidden||!hasPresented()||(id!=='A'&&id!=='B'&&id!=='both'))return false;
      const pair=id==='both';if(pair&&sectionId==='both')return true;
      if(pair){if(!pairAvailable()||!apparatus.setSelection(null,'both'))return false;}
      else if(!apparatus.prepareSection(id))return false;
      retire();if(!sectionId)preSection={inspected,meterView,focusY,focusPoint,current:{...current},overviewPose};
      if(!inspected)overviewPose={...current};
      // A flat A/B comparison returns to the same actual close observation.
      // Both sections have identical registered geometry; translate only
      // the selected physical focus by the other cup's centre offset.
      const keepClose=!pair&&sectionId!=='both'&&carryClose===true&&!!sectionId&&sectionClose;
      if(keepClose&&sectionFocus)
        sectionFocus=sectionFocus.clone().add(V(objects[id].cup.position.x-objects[sectionId].cup.position.x,0,0));
      sectionId=id;inspected=pair?null:id;meterView=false;
      if(!keepClose){sectionSide=1;sectionClose=false;sectionFocus=sectionPose=null;view(0,5);}
      visibleSelection();return paint();
    }
    function leaveSection(){
      if(!sectionId||dead||suspended||doc?.hidden||!hasPresented())return false;
      retire();const prior=preSection;sectionId=preSection=null;sectionClose=false;sectionFocus=sectionPose=null;
      ({inspected,meterView,focusY,focusPoint,current,overviewPose}=prior);visibleSelection();return paint();
    }
    function sizeSection(close,world){
      if(!sectionId||sectionId==='both'||dead||suspended||doc?.hidden||!hasPresented())return false;
      retire();
      if(close){
        if(!sectionClose)sectionPose={...current};
        const x=world?world.x-objects[sectionId].cup.position.x:sectionSide;
        sectionSide=x<0?-1:1;
        sectionFocus=world&&[world.x,world.y,world.z].every(Number.isFinite)?V(world.x,world.y,world.z):null;
        if(!sectionFocus)view(0,5);
      }else{
        if(sectionClose&&sectionPose)current=sectionPose;
        sectionFocus=sectionPose=null;
      }
      sectionClose=!!close;return paint();
    }
    function inspect(id,hit,toMeter=false){
      if(dead||suspended||doc?.hidden||!hasPresented()||(id!==null&&id!=='A'&&id!=='B'))return false;
      const wasPair=sectionId==='both';
      retire();sectionId=preSection=null;sectionClose=false;sectionFocus=sectionPose=null;
      if(id===null){
        if(!inspected&&!wasPair)return true;
        current=wasPair?(overviewPose||FRONT):overviewPose;overviewPose=null;inspected=null;meterView=false;focusPoint=null;
      }else{
        if(!inspected&&!wasPair)overviewPose={...current};
        inspected=id;focusY=2.21;focusPoint=null;
        meterView=toMeter||Boolean(hit?.object?.userData?.wallMeter&&hit.object.userData.cupId===id);
        // Preserve the point AND original sight direction for a direct tap.
        // Explicit instrument selection keeps its readable front-on pose.
        if(hit?.object?.userData?.cupId===id&&hit.point&&
            [hit.point.x,hit.point.y,hit.point.z].every(Number.isFinite)){
          focusPoint=V(hit.point.x,hit.point.y,hit.point.z);
        }else if(meterView){
          view(0,8);focusY=meterY-screenZ*Math.tan(8*D2R);
        }
      }
      visibleSelection();return paint();
    }
    function surfaceHit(x,y){
      if(dead||suspended||doc?.hidden||!hasPresented()||!W||!H)return null;
      const b=canvas.getBoundingClientRect();
      if(![x,y].every(Number.isFinite)||x<b.left||x>b.left+b.width||y<b.top||y>b.top+b.height||W!==b.width||H!==b.height)return null;
      ray.setFromCamera(ndc.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height),camera);
      // A bead drawn through a nearer clear, dry glass wall must still select
      // the wet cup. An opaque cap, support, or depth-writing liquid in front
      // blocks that claim. Filtering ancestors excludes the hidden answer
      // geometry (Three Raycaster itself does not filter Object3D.visible).
      return apparatus.pickSurface(ray);
    }
    function pick(x,y){return surfaceHit(x,y)?.object.userData.cupId||null;}
    function listen(k,f){handlers.set(k,f);canvas.addEventListener?.(k,f);}
    function release(id){
      if(canvas.hasPointerCapture?.(id)){
        try{canvas.releasePointerCapture?.(id);}catch{}
      }
    }
    function retire(){
      const held=session;session=null;
      if(held)release(held.id);
      return held;
    }
    function inputRect(){
      if(dead||suspended||doc?.hidden||!hasPresented())return null;
      const b=canvas.getBoundingClientRect();
      if(![b.left,b.top,b.width,b.height].every(Number.isFinite)||b.width<3||b.height<3||b.width!==W||b.height!==H)return null;
      return [b.left,b.top,b.width,b.height];
    }
    function owns(held){
      const b=inputRect();return !!b&&b.every((v,i)=>Math.abs(v-held.box[i])<.25)&&
        (!held.captured||canvas.hasPointerCapture?.(held.id));
    }
    // A physical cup or section is selected only by the same primary
    // contact that began the gesture. A merged packet can revoke that
    // authority even when its terminal coordinates look like a short tap.
    function contactSample(held,e,terminal=false){
      return !!e&&Number.isFinite(held.id)&&e.pointerId===held.id&&
        ['mouse','pen','touch'].includes(held.type)&&e.pointerType===held.type&&e.isPrimary===true&&
        [e.clientX,e.clientY,e.timeStamp].every(Number.isFinite)&&e.timeStamp>=held.stamp&&
        !e.ctrlKey&&!e.altKey&&!e.metaKey&&
        (terminal?e.button===0&&e.buttons===0:e.buttons===1&&[0,-1].includes(e.button));
    }
    function contactPacket(held,e,terminal=false){
      if(!contactSample(held,e,terminal))return null;
      try{
        const path=e.getCoalescedEvents?.()??[];
        if(!Array.isArray(path))return null;
        let prior=held.stamp;
        for(const p of path){
          const ending=terminal&&p?.button===0&&p.buttons===0&&p.timeStamp===e.timeStamp&&
            p.clientX===e.clientX&&p.clientY===e.clientY;
          if(!contactSample(held,p,ending)||p.timeStamp<prior||p.timeStamp>e.timeStamp)return null;
          prior=p.timeStamp;
        }
        return path;
      }catch(_){return null;}
    }
    function sample(held,e,path){
      // Retain the original endpoint-based orbit. A merged contact may have
      // visited a distant point and returned; that is not a short tap.
      if(!held.dragged&&!held.tapRevoked&&
        path.some(p=>Math.hypot(p.clientX-held.x,p.clientY-held.y)>=DRAG))held.tapRevoked=true;
      held.stamp=e.timeStamp;
      if(!held.dragged&&Math.hypot(e.clientX-held.x,e.clientY-held.y)<DRAG)return;
      const dx=e.clientX-held.lastX,dy=e.clientY-held.lastY;
      held.dragged=true;held.lastX=e.clientX;held.lastY=e.clientY;
      if(dx||dy)orbit(dx*STEP,dy*STEP);
      e.preventDefault?.();
    }
    function finish(e,cancel=false){
      if(!session||session.id!==e.pointerId)return;
      const valid=owns(session),held=retire();
      if(cancel||!valid)return;
      const packet=contactPacket(held,e,true);if(packet===null)return;
      // A fast last segment can arrive only on the legitimate pointerup.
      sample(held,e,packet);
      if(held.dragged||held.tapRevoked)return;
      const hit=surfaceHit(e.clientX,e.clientY);if(hit){
        if(sectionId==='both')inspectSection(hit.object.userData.cupId,false);
        else if(sectionId)sizeSection(!sectionClose,hit.point);
        else options.onPick?.(hit.object.userData.cupId,hit);
      }
    }
    listen('pointerdown',e=>{
      // A second contact retires the old one-finger operation. The
      // remaining finger must begin a new gesture; never turn it into a pick.
      if(session&&e.pointerId!==session.id){retire();return;}
      // A tablet barrel/eraser or mouse chord does not own a cup tap.
      if(dead||suspended||doc?.hidden||!presented||session||e.button!==0)return;
      const owner={id:e.pointerId,type:e.pointerType,stamp:e.timeStamp};
      if(contactPacket(owner,e)===null)return;
      const box=inputRect();if(!box)return;
      session={...owner,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,dragged:false,tapRevoked:false,box,captured:false};
      try{canvas.setPointerCapture?.(e.pointerId);session.captured=!!canvas.hasPointerCapture?.(e.pointerId);}catch{}
    });
    listen('pointermove',e=>{if(session?.id===e.pointerId){
      const packet=owns(session)?contactPacket(session,e):null;
      if(packet===null)retire();else sample(session,e,packet);
    }});
    listen('pointerup',e=>finish(e));listen('pointercancel',e=>finish(e,true));
    listen('lostpointercapture',e=>finish(e,true));
    listen('webglcontextlost',e=>{e.preventDefault?.();suspended=true;presented=false;retire();});
    listen('webglcontextrestored',()=>{suspended=false;W=H=0;paint();});
    function dispose(){
      if(dead)return;dead=true;
      retire();
      doc?.removeEventListener?.('visibilitychange',whenHidden);windowView?.removeEventListener?.('blur',cancelPointers);
      for(const [k,f] of handlers)canvas.removeEventListener?.(k,f);handlers.clear();
      if(canvas.style)canvas.style.touchAction=priorTouch??'';
      assembly.dispose(false);renderer.dispose?.();
    }
    paint();
    return Object.freeze({update,hasLostContext,hasPresented,getView:()=>({...current}),getInspected:()=>inspected,isMeterView:()=>meterView,getSection:()=>sectionId,isSectionClose:()=>sectionClose,inspectSection,leaveSection,sizeSection,inspect,cancelGesture:cancelPointers,rotate,reset,preset,resize:paint,dispose,pick});
  }
  return Object.freeze({create,buildApparatus,FRONT,LIQUID_Y,outerAt});
});
