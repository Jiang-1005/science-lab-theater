/* An original, buildless science campus. Geometry and pointer targets are local. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SciencePlazaStage=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const TAU=Math.PI*2,H=Math.PI/2,D=Math.PI/180;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const SUBJECTS=[
    ['science','科学','observatory',0x6e925b],['math','数学','forms',0xb58948],
    ['physics','物理','prism',0x39888c],['chemistry','化学','molecule',0xaa7752],
    ['biology','生物','greenhouse',0x4f936a],['geography','地理','terrain',0x5b8f88],
    ['information','信息科技','signal',0x437b9c],['technology','通用技术','maker',0x668a92]
  ];
  const STAGES=[['primary','小学',0x6b9b69],['middle','初中',0x578d92],['high','高中',0xad8154]];
  const cap=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  function descriptor(list,fallback,keys) {
    if(!Array.isArray(list)||!list.length)return fallback.map(x=>[...x]);
    const seen=new Set(),result=[];
    for(const value of list){
      const id=typeof value==='string'?value:cap(value?.id,64);
      if(!id||seen.has(id)||result.length>=fallback.length)continue;
      seen.add(id);
      const old=fallback.find(x=>x[0]===id)||fallback[result.length];
      result.push([id,cap(value?.label,12)||keys?.[id]||old[1],...old.slice(2)]);
    }
    return result.length?result:fallback.map(x=>[...x]);
  }
  function build(T,options={}){
    if(!T?.Scene||!T?.InstancedMesh)throw new Error('Three.js is required for the science plaza.');
    const subjectList=descriptor(options.subjectIds,SUBJECTS,options.labels);
    const stageList=descriptor(options.stageIds,STAGES,options.labels);
    const scene=new T.Scene();scene.name='science-plaza';
    const inventory=new Set(),tiles=new Map(),anchors=new Map(),targets=[];
    const keep=x=>{inventory.add(x);return x;};
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const vectorUp=V(0,1,0),vectorDir=V();
    let uid=0;
    function group(name,p=scene,x=0,y=0,z=0) {
      const g=new T.Group();g.name=name;g.position.set(x,y,z);p.add(g);return g;
    }
    function mat(color,roughness=.66,metalness=0,extra={}){
      return keep(new T.MeshStandardMaterial({color,roughness,metalness,...extra}));
    }
    const kit={
      limestone:mat(0xe8dfc5),sand:mat(0xd5c4a6),grout:mat(0xa6ad94),cream:mat(0xf7f0d9),
      ivory:mat(0xfff6e2),grain:mat(0xb49c6e),ochre:mat(0xbc9260,.64,.1),
      bamboo:mat(0x947651,.62),deepWood:mat(0x695f4d,.71),bronze:mat(0x788879,.49,.28),
      lawn:mat(0xbdcfa5),jade:mat(0x477c67,.67),mint:mat(0x8fb783),olive:mat(0x64865d),
      meadow:mat(0xc6d8a5),water:mat(0x72b9b4,.32,.08),deepWater:mat(0x5b9894,.44,.06),
      glass:mat(0x93cdd0,.34,.04,{transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide}),
      roof:mat(0x739b88),frost:mat(0xabcfc3,.45,.02),ink:mat(0x2e504b,.63),
      moss:mat(0x6e9870),plant:mat(0x608363),flower:mat(0xe9c385)
    };
    const cache=new Map();
    function geom(key,f){if(!cache.has(key))cache.set(key,keep(f()));return cache.get(key);}
    function mesh(p,name,g,m,x=0,y=0,z=0){
      const n=new T.Mesh(g,m);n.name=name;n.position.set(x,y,z);p.add(n);return n;
    }
    function block(p,name,x,y,z,w,h,d,m){
      return mesh(p,name,geom('B/'+[w,h,d],()=>new T.BoxGeometry(w,h,d)),m,x,y,z);
    }
    function cylinder(p,name,x,y,z,r,h,m,segments=28,base=r){
      return mesh(p,name,geom('C/'+[r,h,segments,base],()=>new T.CylinderGeometry(r,base,h,segments)),m,x,y,z);
    }
    function roundedShape(w,d,r){
      const s=new T.Shape(),x=-w*.5,y=-d*.5;r=Math.min(r,w*.49,d*.49);
      s.moveTo(x+r,y);s.lineTo(-x-r,y);s.quadraticCurveTo(-x,y,-x,y+r);
      s.lineTo(-x,-y-r);s.quadraticCurveTo(-x,-y,-x-r,-y);
      s.lineTo(x+r,-y);s.quadraticCurveTo(x,-y,x,-y-r);
      s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);s.closePath();return s;
    }
    function slab(p,name,x,y,z,w,h,d,r,m){
      const g=geom('R/'+[w,h,d,r],()=>new T.ExtrudeGeometry(roundedShape(w,d,r),{
        depth:h,bevelEnabled:false,curveSegments:5
      }));
      const out=mesh(p,name,g,m,x,y,z);out.rotation.x=-H;return out;
    }
    function tube(p,name,a,b,r,m,segments=12){
      const from=V(...a),to=V(...b),diff=vectorDir.subVectors(to,from),l=diff.length();
      const center=from.addScaledVector(diff,.5),out=cylinder(p,name,center.x,center.y,center.z,r,l,m,segments);
      out.quaternion.setFromUnitVectors(vectorUp,diff.normalize());return out;
    }
    function sphere(p,name,x,y,z,r,m,segments=18){
      return mesh(p,name,geom('S/'+[r,segments],()=>new T.SphereGeometry(r,segments,Math.floor(segments*.66))),m,x,y,z);
    }
    function torus(p,name,x,y,z,R,r,m,angle=TAU){
      return mesh(p,name,geom('T/'+[R,r,angle],()=>new T.TorusGeometry(R,r,8,Math.max(18,Math.ceil(44*angle/TAU)),angle)),m,x,y,z);
    }
    function groundRing(p,name,x,y,z,R,r,m,angle=TAU,rotation=0){
      const mark=torus(p,name,x,y,z,R,r,m,angle);mark.rotation.x=-H;mark.rotation.z=rotation;return mark;
    }
    function gRing(p,name,x,y,z,inner,outer,m,angle=TAU,rotation=0){
      const shape=geom('G/'+[inner,outer,angle],()=>new T.RingGeometry(inner,outer,Math.max(20,Math.ceil(52*angle/TAU)),1,0,angle));
      const o=mesh(p,name,shape,m,x,y,z);o.rotation.x=-H;o.rotation.z=rotation;return o;
    }
    function steps(p,name,x,z,w,d,m=kit.limestone){
      slab(p,name+'-bottom',x,.23,z,w,.13,d,.15,m);
      slab(p,name+'-upper',x,.36,z,w-.22,.13,d-.19,.13,kit.cream);
    }
    function swept(p,name,points,width,m){
      const curve=new T.CatmullRomCurve3(points.map(x=>V(...x)));
      const pos=[],ind=[],N=26;
      for(let i=0;i<=N;i++){
        const f=i/N,o=curve.getPoint(f),d=curve.getTangent(f),scale=width*.5;
        for(const side of [-1,1])pos.push(o.x+side*d.z*scale,o.y,o.z-side*d.x*scale);
        if(i<N){const j=i*2;ind.push(j,j+3,j+1,j,j+2,j+3);}
      }
      const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ind);g.computeVertexNormals();
      return mesh(p,name,g,m);
    }
    function roundTextureText(title,color){
      if(!options.document?.createElement)return null;
      const c=options.document.createElement('canvas');c.width=480;c.height=144;
      const ctx=c.getContext?.('2d');if(!ctx)return null;
      ctx.clearRect(0,0,480,144);
      const r=38;ctx.beginPath();ctx.moveTo(84,r*.55);ctx.lineTo(396,r*.55);
      ctx.quadraticCurveTo(435,r*.55,435,52);ctx.lineTo(435,94);
      ctx.quadraticCurveTo(435,122,398,122);ctx.lineTo(84,122);ctx.quadraticCurveTo(45,122,45,94);
      ctx.lineTo(45,52);ctx.quadraticCurveTo(45,r*.55,84,r*.55);ctx.closePath();
      ctx.fillStyle='#fbf7e9';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='rgba(72,104,85,.40)';ctx.stroke();
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(88,72,10,0,TAU);ctx.fill();
      ctx.fillStyle='#294c42';ctx.font=(title.length>4?'700 48px ':'700 56px ')+'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(title,259,73,275);
      const t=keep(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;
      return t;
    }
    function label(p,title,accent,x,y,z,width=2.56){
      if(options.labelsVisible===false)return null;
      const color='#'+accent.toString(16).padStart(6,'0'),tex=roundTextureText(title,color);
      if(!tex)return null;
      const m=keep(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));
      const node=new T.Sprite(m);node.name='nameplate-'+title;node.position.set(x,y,z);
      node.scale.set(width,.3*width,1);node.userData.decorativeLabel=true;
      p.add(node);return node;
    }
    function target(type,id,home,p,hat){
      const x={type,id,node:p,home:V(...home),hat,localRing:null};
      p.userData.plazaTarget={type,id};
      targets.push(x); anchors.set(type+'\0'+id,x);
      return x;
    }
    function halos(t,aR=2.2){
      const material=mat(0xf0ba75,.44,.1,{emissive:0x674119,emissiveIntensity:.12,side:T.DoubleSide});
      const piece=gRing(t.node,'visible-hover-rim',0,.259,0,aR-.026,aR+.025,material);
      piece.visible=false;piece.userData.plazaDecoration=true;t.localRing=piece;
    }
    const base=group('stepped campus island');
    slab(base,'deep foundation',0,-.61,0,34.2,.25,29.6,3.9,kit.grout);
    slab(base,'limestone perimeter',0,-.37,0,33.7,.26,29.2,3.82,kit.sand);
    slab(base,'campus lawn and terrazzo',0,-.10,0,33.1,.17,28.65,3.8,kit.lawn);
    const paving=group('granite central courtyard',base);
    cylinder(paving,'undulating apron',0,.084,0,7.75,.15,kit.limestone,96);
    cylinder(paving,'paver circle',0,.16,0,6.79,.09,kit.cream,96);
    gRing(paving,'limestone ring inlay',0,.207,0,6.40,6.48,kit.grain);
    gRing(paving,'inner lime trim',0,.207,0,5.25,5.30,kit.sand);
    gRing(paving,'radial pale edge',0,.207,0,7.02,7.17,kit.cream);
    const central=group('bronze scientific instrument',base);
    cylinder(central,'reflecting basin foundation',0,.259,0,3.19,.108,kit.sand,68);
    cylinder(central,'garden basin surface',0,.316,0,3.03,.038,kit.water,68);
    gRing(central,'polished edge of reflecting pool',0,.339,0,2.98,3.19,kit.ivory);
    gRing(central,'shallow-water inner edge',0,.341,0,2.25,2.276,kit.frost);
    for(let i=0;i<3;i++)gRing(central,'ripples engraved in water',0,.343,0,1.42+i*.35,1.444+i*.35,kit.frost,TAU*.34,i*1.47);
    cylinder(central,'dry central dais',0,.37,0,1.19,.14,kit.ivory,42);
    cylinder(central,'upper bronze pedestal',0,.53,0,.73,.23,kit.bronze,36,.88);
    cylinder(central,'instrument neck',0,.76,0,.38,.27,kit.ochre,32,.52);
    const orb=group('solar armillary',central,0,2.03,0);
    const outer=torus(orb,'outer meridian ring',0,0,0,1.08,.043,kit.bronze);outer.rotation.z=.39;outer.rotation.y=.43;
    const ecliptic=torus(orb,'inclined ecliptic ring',0,0,0,.96,.041,kit.ochre);ecliptic.rotation.set(1.03,.41,-.62);
    const meridian=torus(orb,'meridian ring',0,0,0,1.06,.034,kit.ochre);meridian.rotation.set(.33,-.95,.41);
    const pole=torus(orb,'polar ring',0,0,0,.62,.028,kit.bronze);pole.rotation.set(.97,.13,.35);
    tube(central,'axis pin',[0,.84,0],[0,2.98,0],.045,kit.bronze,12);
    sphere(orb,'opaque central sphere',0,0,0,.35,kit.jade,26);
    sphere(orb,'counterpoise',.67,.33,-.43,.105,kit.ochre,16);
    const deck=group('swept side gardens',base);
    for(const x of [-12.8,12.8]){
      slab(deck,'garden edge',x,.097,8.8,3.44,.16,6.8,1.17,kit.sand);
      slab(deck,'pinched garden beds',x,.25,8.8,3.2,.045,6.47,1.07,kit.meadow);
      slab(deck,'slender pond perimeter',x,.28,9.2,2.28,.083,4.25,.92,kit.ivory);
      slab(deck,'water at the outer gardens',x,.362,9.2,2.08,.019,4.05,.80,kit.deepWater);
      for(const zz of [8.02,9.34,10.57])block(deck,'small passage plank',x,.388,zz,2.13,.055,.112,kit.bamboo);
    }
    function repeated(p,name,g,m,items){
      const node=new T.InstancedMesh(g,m,items.length),dummy=new T.Object3D();
      for(const [i,item] of items.entries()){
        const [x,y,z,sx=1,sy=1,sz=1,ry=0]=item;
        dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.y=ry;
        dummy.updateMatrix();node.setMatrixAt(i,dummy.matrix);
      }
      node.name=name;p.add(node);node.instanceMatrix.needsUpdate=true;return node;
    }
    const boxUnit=geom('unit cube',()=>new T.BoxGeometry(1,1,1));
    const cylinderUnit=geom('unit cylinder',()=>new T.CylinderGeometry(.5,.5,1,11));
    function pillars(p,ps,matr=kit.cream){return repeated(p,'fluted gallery supports',cylinderUnit,matr,ps);}
    function bays(p,ps,m){return repeated(p,'modular slabs',boxUnit,m,ps);}
    function topLeaf(p,x,y,z,size,shade=kit.jade){
      const o=sphere(p,'glossy leaf',x,y,z,size,shade,11);o.scale.set(.82,.47,1.28);return o;
    }
    const works={
      observatory(p,m){
        cylinder(p,'round observatory drum',0,.90,-.10,1.45,1.41,kit.cream,29);
        cylinder(p,'copper cornice',0,1.67,-.10,1.60,.15,kit.ochre,32);
        const dome=mesh(p,'real observatory dome',geom('obs dome',()=>new T.SphereGeometry(1.58,23,12,0,TAU,0,H)),m,0,1.74,-.10);
        dome.scale.y=.78;
        const arch=torus(p,'open copper meridian on the dome',0,1.74,-.10,1.58,.044,kit.ivory,Math.PI);
        arch.scale.y=.79;
        block(p,'deep glass observatory doorway',0,.85,1.348,.66,1.15,.11,kit.ink);
        block(p,'door jamb',-.37,.86,1.43,.075,1.20,.125,kit.bronze);
        block(p,'door jamb',.37,.86,1.43,.075,1.20,.125,kit.bronze);
        const telescope=group('telescope pointing at the sky',p,-.72,2.45,.18);
        const sight=cylinder(telescope,'tube of the telescope',0,.45,0,.19,1.29,kit.cream,16,.143);
        cylinder(telescope,'brass telescope collar',0,.96,0,.225,.17,kit.ochre,18);
        cylinder(telescope,'blue lens',0,1.065,0,.174,.058,kit.ink,18);
        telescope.rotation.z=-.61;
        const bench=block(p,'small observation table',1.31,.47,1.08,.53,.15,.82,kit.bamboo);bench.rotation.y=.32;
        return 2.96;
      },
      forms(p,m){
        slab(p,'geometric marble court',0,.22,-.02,3.72,.145,2.86,.27,kit.ivory);
        const columns=[];
        for(const xx of [-1.59,1.59])for(const zz of [-1.08,.98])columns.push([xx,1.12,zz,.24,1.48,.24]);
        pillars(p,columns,kit.cream);
        bays(p,[[-1.6,1.92,-.05,.29,.16,2.52],[1.6,1.92,-.05,.29,.16,2.52], [0,1.91,-1.07,3.45,.20,.28]],kit.ochre);
        const x=-1.06;
        for(let i=0;i<4;i++){
          slab(p,'rectangular stair volumes',x+i*.55,.355,.18,.55,.25+i*.20,1.41,.10,i%2?kit.sand:kit.cream);
        }
        const poly=mesh(p,'raised geometric polyhedron',geom('polyhedron',()=>new T.IcosahedronGeometry(.58,0)),m,.72,1.73,-.5);
        poly.rotation.set(.15,.49,.28);
        const cube=block(p,'nested cube',-1.1,1.23,-.63,.50,.50,.50,kit.roof);cube.rotation.set(.19,.6,.14);
        return 2.41;
      },
      prism(p,m){
        slab(p,'optical table terrace',0,.21,0,3.77,.14,2.96,.27,kit.ivory);
        pillars(p,[[-1.6,1.30,-1.12,.22,1.85,.22],[1.6,1.30,-1.12,.22,1.85,.22]],kit.cream);
        const roof=block(p,'sloped laboratory shade',0,2.25,-.79,3.67,.18,1.07,kit.roof);roof.rotation.x=-.12;
        block(p,'rear oak gallery rail',0,1.10,-1.15,3.47,.122,.12,kit.bamboo);
        cylinder(p,'prism bronze pedestal',0,.55,.04,.37,.34,kit.ochre,23,.47);
        const s=new T.Shape();s.moveTo(-.72,-.34);s.lineTo(.72,-.34);s.lineTo(0,.91);s.closePath();
        const g=keep(new T.ExtrudeGeometry(s,{depth:.91,bevelEnabled:true,bevelThickness:.057,bevelSize:.043,bevelSegments:2,steps:1}));
        const prism=mesh(p,'solid optical glass prism',g,m,0,1.13,-.42);prism.rotation.y=.21;
        const glass=kit.glass;
        const pane=mesh(p,'facet of the prism',geom('optics triangle face',()=>new T.ShapeGeometry(s)),glass,0,1.13,.508);pane.rotation.y=.21;
        tube(p,'input ray illustration',[-1.57,.87,.54],[-.47,.99,.26],.034,kit.ochre);
        for(const [i,c] of [kit.flower,kit.mint,kit.frost].entries())
          tube(p,'separated ray illustration',[.36,1.06,.28],[1.65-i*.05,.57+i*.39,.73],.025,c);
        return 2.52;
      },
      molecule(p,m){
        cylinder(p,'ceramic chemical court',0,.30,0,1.75,.17,kit.ivory,40);
        for(let i=0;i<4;i++){
          const x=1.28*Math.cos(TAU*i/4+Math.PI/4),z=1.20*Math.sin(TAU*i/4+Math.PI/4);
          tube(p,'molecular pavilion canopy support',[x,.39,z],[x*.82,2.16,z*.82],.059,kit.bronze);
        }
        groundRing(p,'brass circular canopy rim',0,2.18,0,1.45,.061,kit.ochre);
        const mol=group('three-dimensional molecular sculpture',p,0,1.32,0);
        const points=[[0,.41,0],[-.81,-.06,.28],[.76,.01,.45],[.31,-.32,-.68],[-.15,.92,-.42]];
        for(let i=1;i<points.length;i++)tube(mol,'molecular bond rod',points[0],points[i],.067,kit.ivory);
        points.forEach(([x,y,z],i)=>sphere(mol,'molecular atom',x,y,z,i? .243:.36,[m,kit.mint,kit.ochre,kit.frost,kit.roof][i],17));
        for(const [x,z,s,color] of [[-1.12,.88,.28,kit.frost],[1.12,.83,.24,kit.roof],[.64,1.18,.21,m]]){
          sphere(p,'solid glass flask bulb',x,.59,z,s,color,14).scale.y=.84;
          cylinder(p,'drawn flask neck',x,.80,z,s*.40,.28,kit.cream,13);
          cylinder(p,'flask lip',x,.94,z,s*.55,.063,kit.ochre,13);
        }
        return 2.52;
      },
      greenhouse(p,m){
        slab(p,'greenhouse open floor',0,.20,0,3.79,.15,3.25,.32,kit.cream);
        const half=1.46,base=1.07,run=1.36;
        for(const z of [-1.32,0,1.32]){
          for(const x of [-half,half])tube(p,'greenhouse side frame',[x,.34,z],[x,base,z],.053,kit.bronze);
          const arch=torus(p,'greenhouse curved rib',0,base,z,half,.056,kit.bronze,Math.PI);
          arch.scale.y=.79;
        }
        const glassRoof=mesh(p,'transparent half-cylinder roof',geom('house roof',()=>new T.CylinderGeometry(half,half,run*2,20,1,true,Math.PI/2,Math.PI)),
          kit.glass,0,base,0);
        glassRoof.rotation.set(H,0,0);glassRoof.scale.z=.79;
        // Separate transparent side panels leave a real front doorway.
        for(const x of [-half,half])block(p,'glazed side window',x,.71,0,.016,.69,2.57,kit.glass);
        for(const x of [-.71,.71])slab(p,'soil propagation trough',x,.37,-.20,1.04,.14,1.77,.22,kit.deepWood);
        for(const x of [-.71,.71])for(const z of [-.75,-.11,.54]){
          topLeaf(p,x,.64,z,.26,x<0?m:kit.mint);topLeaf(p,x+.12,.73,z+.07,.22,kit.olive);
        }
        block(p,'front threshold beam',0,.42,1.34,2.96,.095,.105,kit.bamboo);
        return 2.54;
      },
      terrain(p,m){
        slab(p,'raised topographic relief bed',0,.21,0,4.0,.19,3.20,.43,kit.ivory);
        const geomColors=[kit.deepWater,m,kit.roof,kit.meadow,kit.cream];
        for(let i=0;i<5;i++){
          const level=cylinder(p,'asymmetrical witness contour '+i,-.38+i*.072,.46+i*.172,-.02-i*.12,
            1.18-i*.171,.16,geomColors[i],9,1.33-i*.178);
          level.scale.z=.78;level.rotation.y=(i%2)*.16;
        }
        for(let i=0;i<3;i++){
          const level=cylinder(p,'secondary hill contour',.96,.46+i*.132,-.35+i*.06,.63-i*.15,.12,
            [kit.roof,kit.mint,kit.cream][i],8,.74-i*.15);level.scale.z=.69;level.rotation.y=.16;
        }
        swept(p,'visible section of river',[[-1.55,.422,.41],[-.74,.422,.74],[.14,.422,.88],[.92,.422,.71],[1.6,.422,.89]],.228,kit.water);
        tube(p,'vertical field survey pole',[-.08,1.29,-.53],[-.08,2.38,-.53],.037,kit.bronze);
        block(p,'brass survey flag',.07,2.21,-.53,.33,.22,.057,kit.ochre);
        return 2.54;
      },
      signal(p,m){
        slab(p,'signal demonstration platform',0,.22,0,3.94,.13,3.02,.27,kit.ivory);
        const marker=block(p,'electronics back wall',0,1.32,-.8,3.3,1.55,.18,kit.ink);
        const paths=[];
        for(let rr=0;rr<3;rr++)for(let q=0;q<5;q++)paths.push([-1.12+q*.55,.88+rr*.46,-.681,.138,.132,.07]);
        bays(p,paths,kit.frost);
        for(let i=0;i<4;i++)tube(p,'circuit trace',[-.99+i*.54,.96,-.665],[-.61+i*.54,1.61,-.665],.027,i%2?kit.ochre:m,8);
        for(const x of [-1.24,1.24]){
          tube(p,'signal tower stem',[x,.37,.53],[x,1.82,.53],.072,kit.bronze);
          cylinder(p,'signal pedestal',x,.43,.53,.26,.16,m,14);
          sphere(p,'visible ceramic antenna terminal',x,1.91,.53,.095,kit.ochre,12);
        }
        for(const [level,ratio] of [[1.32,.39],[1.62,.68],[1.88,1]]){
          const arc=torus(p,'communications model bronze arc',0,.91,.86,.88*ratio,.033,kit.ochre,Math.PI);
          arc.position.y=level-.80*ratio;
        }
        block(p,'small receiver base',0,.63,.57,1.04,.43,.63,kit.roof);
        return 2.44;
      },
      maker(p,m){
        slab(p,'maker open work deck',0,.20,0,3.94,.15,3.05,.26,kit.ivory);
        bays(p,[[-1.48,1.30,-.76,.19,1.91,.20],[1.48,1.30,-.76,.19,1.91,.20],
          [0,2.31,-.76,3.37,.22,.35],[0,2.42,-.76,3.54,.07,.47]],kit.bamboo);
        const rails=[];
        for(const x of [-1.21,-.58,.06,.70,1.34]){
          rails.push([x,2.52,-.72,.22,.15,1.29]);
        }
        bays(p,rails,kit.roof);
        for(const x of [-1.38,1.38]){
          tube(p,'braced workshop truss',[x,.55,-.76],[x*.54,2.20,-.76],.051,kit.bronze);
        }
        const hub=torus(p,'maker wheel',.69,1.42,-.55,.61,.082,m);
        for(let i=0;i<6;i++){
          const a=TAU*i/6;const end=[.69+.585*Math.cos(a),1.42+.585*Math.sin(a),-.55];
          tube(p,'workshop wheel spoke',[.69,1.42,-.55],end,.037,kit.bronze);
        }
        sphere(p,'workshop wheel hub',.69,1.42,-.55,.135,kit.ochre,12);
        slab(p,'wooden experiment bench',-.64,.76,.52,1.41,.16,.79,.116,kit.bamboo);
        for(const x of [-1.18,-.11])block(p,'workbench leg',x,.54,.55,.13,.40,.44,kit.bronze);
        block(p,'small workshop sample',-.67,1.03,.54,.47,.21,.39,kit.roof);
        return 2.82;
      }
    };
    const spots=[[-10.33,-7.1],[-3.58,-11.08],[3.58,-11.08],[10.33,-7.45],[12,-1.92],[11.88,4.29],[-11.9,4.23],[-12,-1.62]];
    for(const [i,[id,title,model,accent]] of subjectList.entries()){
      const [x,z]=spots[i],p=group('pavilion-'+id,base,x,.08,z);
      const theta=i<4?0:(i<6?-.35:.36);p.rotation.y=theta;
      const a=mat(accent,.57,.04),t=target('subject',id,[x,1.17,z],p,0);
      slab(p,'pavilion-platform-'+id,0,0,0,4.96,.17,4.08,.46,kit.sand);
      slab(p,'resurfaced limestone floor',0,.174,0,4.73,.08,3.86,.39,kit.limestone);
      steps(p,'gallery entry step',0,2.16,2.23,.67,kit.limestone);
      const h=(works[model]||works.forms)(p,a);
      label(p,title,accent,0,h+.26,.20,title.length>3?2.94:2.62);
      halos(t,2.36);
      t.hat=h+.2;
    }
    const eras=group('three grade approach paths',base);
    for(const [i,[id,title,accent]] of stageList.entries()){
      const s=i-1,x=s*4.17,t=group('stage-path-'+id,eras,x,0,10.85);
      const a=mat(accent,.63,.08),lane=mat(new T.Color(accent).lerp(new T.Color(0xe4d9b8),.61),.73,0,{side:T.DoubleSide});
      target('stage',id,[x,.64,11.2],t,1);
      swept(t,'route-to-'+id,[[-s*.82,.218,-6.55],[-s*.40,.216,-5.48],[-s*.10,.217,-3.85],[0,.22,-1.52],[0,.221,.48]],1.12,lane);
      slab(t,'grade landing base',0,.117,1.48,3.10,.11,1.46,.31,kit.sand);
      slab(t,'visible grade landing',0,.231,1.48,2.91,.078,1.31,.27,a);
      slab(t,'light limestone panel',0,.313,1.48,2.53,.026,.96,.21,kit.ivory);
      for(const xx of [-1.24,1.24]){
        cylinder(t,'low court brass bollard',xx,.48,1.81,.086,.30,kit.ochre,12,.105);
        cylinder(t,'bollard stone cuff',xx,.346,1.81,.113,.064,kit.cream,12);
      }
      label(t,title,accent,0,1.03,1.66,2.26);
    }
    const greenery=group('cedar groves and terraced gardens',base);
    const pairs=[[-14.72,-5.2],[-14.75,.97],[-14.48,7.04],[-14.18,12.6],[14.65,-5.1],[14.82,.74],[14.54,7.0],[14.3,12.62],[-6.98,-12.86],[6.93,-12.87],[-.16,-13.13],[-8.16,10.35],[8.18,10.35],[-6.5,13.05],[6.51,13.07]];
    const trunks=[],leavesA=[],leavesB=[],ground=[];
    for(const [i,[x,z]] of pairs.entries()){
      const tall=i%3===0?1.71:(i%3===1?1.29:1.53);
      trunks.push([x,.09+tall*.32,z,.12,tall*.69,.12]);
      leavesA.push([x,.15+tall*.69,z,.63,tall*.71,.62,i*.53]);
      leavesB.push([x+.24,.11+tall*.56,z-.08,.38,tall*.50,.38,i*.33]);
      ground.push([x,.09,z,1.16,.054,.93,i*.53]);
    }
    for(const [x,z] of [[-7.9,-2.45],[7.93,-2.45],[-7.73,3.18],[7.56,3.16],[-4.4,7.25],[4.6,7.19],[-1.97,-7.9],[1.98,-7.89]]){
      ground.push([x,.092,z,1.60,.12,.72,.3]);leavesB.push([x,.40,z,.46,.40,.34,.3]);
    }
    repeated(greenery,'olive trunks on the terraces',cylinderUnit,kit.bamboo,trunks);
    repeated(greenery,'raised beds and trunks seats',cylinderUnit,kit.sand,ground);
    const leafGeometry=geom('tree canopy',()=>new T.IcosahedronGeometry(1,1));
    repeated(greenery,'cedar main foliage',leafGeometry,kit.olive,leavesA);
    repeated(greenery,'sunlit foliage',leafGeometry,kit.mint,leavesB);
    const trim=group('fine inlay near plaza walk',base),chips=[];
    for(let i=0;i<56;i++){const a=TAU*i/56;chips.push([Math.cos(a)*6.94,.216,Math.sin(a)*6.94,.155,.022,.055,-a]);}
    repeated(trim,'repeating stone inlay',boxUnit,kit.ochre,chips);
    const light=new T.HemisphereLight(0xfff8e8,0x8ca79b,2.13);scene.add(light);
    const warm=new T.DirectionalLight(0xffe7c7,2.58);warm.position.set(-13,28,14);scene.add(warm);
    const bounce=new T.DirectionalLight(0xd5f5f1,.78);bounce.position.set(14,15,-14);scene.add(bounce);
    // The stage does not render a background plane; the host can use its own daylight entry.
    scene.updateMatrixWorld(true);
    const solids=[];
    base.traverse(o=>{
      // Decorative glass doesn't mask an easily accessible underlying building.
      if(o.isSprite&&o.userData.decorativeLabel||
        o.isMesh&&!o.userData.plazaDecoration&&(!o.material.transparent||o.material.opacity>=.65))solids.push(o);
    });
    function findOwner(node){for(let n=node;n;n=n.parent){const item=n.userData.plazaTarget;if(item)return anchors.get(item.type+'\0'+item.id)||null;}return null;}
    return {scene,base,targets,anchors,solids,findOwner,
      dispose(){for(const item of inventory)item.dispose?.();inventory.clear();scene.clear();}};
  }
  function noStage(onError,code){
    onError?.(code);
    const wait=()=>false;
    return Object.freeze({available:false,destroy:wait,resize:wait,focus:wait,reset:wait,
      project:()=>[],setActive:wait});
  }
  function create(canvas,options={}){
    const T=options.THREE||globalThis.THREE;
    if(!canvas?.getBoundingClientRect||!T)return noStage(options.onError,'missing-three');
    const win=canvas.ownerDocument?.defaultView||globalThis,doc=canvas.ownerDocument;
    let renderer;
    try{
      renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'default'});
      renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.01;
      renderer.setClearColor(0x000000,0);
    }catch(_){return noStage(options.onError,'webgl-unavailable');}
    let world;
    try{world=build(T,{...options,document:doc});}
    catch(_){renderer.dispose?.();return noStage(options.onError,'model-unavailable');}
    const {scene,base,anchors,targets,solids,findOwner}=world;
    const view=new T.OrthographicCamera(-1,1,1,-1,.06,220);
    const vector=(...v)=>new T.Vector3(...v),up=vector(0,1,0),tmp=vector(),ray=new T.Raycaster(),uv=new T.Vector2();
    const baseBounds=new T.Box3().setFromObject(base),corners=[];
    for(const x of [baseBounds.min.x,baseBounds.max.x])for(const y of [baseBounds.min.y,baseBounds.max.y])for(const z of [baseBounds.min.z,baseBounds.max.z])corners.push(vector(x,y,z));
    const prefers=win.matchMedia?.('(prefers-reduced-motion: reduce)');
    const now=()=>win.performance?.now?.()??Date.now();
    const request=f=>win.requestAnimationFrame?.(f)??globalThis.setTimeout(()=>f(now()),16);
    const cancel=id=>{if(win.cancelAnimationFrame)win.cancelAnimationFrame(id);else globalThis.clearTimeout(id);};
    const oldTouch=canvas.style.touchAction,oldCursor=canvas.style.cursor;
    canvas.style.touchAction=['none','pan-y','pan-x','manipulation'].includes(options.touchAction)?options.touchAction:'none';
    const pose={yaw:-.205,pitch:.68,zoom:1,x:0,z:0};
    let size={w:0,h:0,dpr:0},hasMeasured=false,ready=false,lost=false,alive=true,active=true,frameId=0,move=null,hover=null;
    let action=null,drag=null;
    const inputs=new Map(),events=[];
    const emit=(fn,v)=>typeof fn==='function'&&fn(v);
    function listen(host,n,fn,opts){
      host?.addEventListener?.(n,fn,opts);events.push([host,n,fn,opts]);
    }
    function markHover(next){
      if(hover===next)return;hover=next;
      for(const t of targets)if(t.localRing)t.localRing.visible=t===hover||t===action;
      canvas.style.cursor=next?'pointer':'grab';queue();
    }
    function markAction(next){
      action=next;
      for(const t of targets)if(t.localRing)t.localRing.visible=t===hover||t===action;
    }
    function snapSize(){
      const box=canvas.getBoundingClientRect();
      const w=Math.max(1,box.width),h=Math.max(1,box.height),dpr=Math.min(w<640?1.75:1.6,win.devicePixelRatio||1);
      if(w!==size.w||h!==size.h||dpr!==size.dpr){
        size={w,h,dpr};renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
      }
      return size;
    }
    function homePose(){return {yaw:-.205,pitch:size.w/size.h<.92?.86:.68,zoom:1,x:0,z:0};}
    function orient(){
      const {yaw,pitch,zoom,x,z}=pose,dist=70,rad=dist*Math.cos(pitch),y=dist*Math.sin(pitch);
      // First fit the untouched campus target. Focus then uses the same scale
      // curve and translates it; neither zooming nor panning creates a new map.
      view.position.set(Math.sin(yaw)*rad,1.0+y,Math.cos(yaw)*rad);
      view.up.copy(up);view.lookAt(0,1.0,0);view.updateMatrixWorld(true);
      let maxX=0,maxY=0;
      for(const c of corners){
        tmp.copy(c).applyMatrix4(view.matrixWorldInverse);
        maxX=Math.max(maxX,Math.abs(tmp.x));maxY=Math.max(maxY,Math.abs(tmp.y));
      }
      const aspect=size.w/size.h,half=Math.max((maxX+.38)/aspect,maxY+.44)*1.012/zoom;
      view.left=-half*aspect;view.right=half*aspect;view.top=half;view.bottom=-half;
      view.position.x+=x;view.position.z+=z;view.lookAt(x,1.0,z);view.updateMatrixWorld(true);view.updateProjectionMatrix();
    }
    function queue(){if(alive&&!lost&&active&&!frameId)frameId=request(render);}
    function render(t){
      frameId=0;if(!alive||lost||!active)return;
      snapSize();
      if(!hasMeasured&&!move)Object.assign(pose,homePose());
      hasMeasured=true;
      if(move){
        const p=clamp((t-move.start)/move.duration,0,1),q=1-(1-p)**3;
        for(const k of Object.keys(pose))pose[k]=move.from[k]+(move.to[k]-move.from[k])*q;
        if(p===1)move=null;
      }
      orient();
      try{
        renderer.render(scene,view);
        if(!ready){ready=true;emit(options.onReady,{subjects:targets.filter(t=>t.type==='subject').map(t=>t.id),stages:targets.filter(t=>t.type==='stage').map(t=>t.id)});}
      }catch(_){
        lost=true;resetInput();emit(options.onError,'draw-unavailable');return;
      }
      if(move)queue();
    }
    function resize(){queue();return alive&&!lost;}
    function nearest(x,y){
      if(!alive||lost||!ready)return null;
      const r=canvas.getBoundingClientRect(),i=(x-r.left)/r.width,j=(y-r.top)/r.height;
      if(!r.width||!r.height||i<0||i>1||j<0||j>1)return null;
      uv.set(i*2-1,1-j*2);ray.setFromCamera(uv,view);
      for(const hit of ray.intersectObjects(solids,false)){
        if(hit.object.isSprite){
          const a=hit.uv;
          if(a&&(a.x<.094||a.x>.906||a.y<.152||a.y>.852))continue;
          if(a){
            const x=Math.max(0,Math.abs(a.x-.5)-.352),y=Math.max(0,Math.abs(a.y-.5)-.290);
            if(x*x/.054**2+y*y/.06**2>1)continue;
          }
        }
        return findOwner(hit.object);
      }
      return null;
    }
    function begin(e){
      if(!ready||lost||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||inputs.size>1)return;
      try{canvas.setPointerCapture(e.pointerId);}catch(_){}
      inputs.set(e.pointerId,{x:e.clientX,y:e.clientY});
      move=null;
      if(inputs.size===1){
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,tag:nearest(e.clientX,e.clientY),moved:false};
        canvas.style.cursor='grabbing';
      }else drag=null;
    }
    function movement(e){
      const p=inputs.get(e.pointerId);
      if(!p){if(e.pointerType!=='touch'&&!inputs.size)markHover(nearest(e.clientX,e.clientY));return;}
      const next={x:e.clientX,y:e.clientY};
      if(inputs.size===2){
        const other=[...inputs].find(x=>x[0]!==e.pointerId)?.[1];
        if(other){
          const start=Math.hypot(p.x-other.x,p.y-other.y),end=Math.hypot(next.x-other.x,next.y-other.y);
          if(start>6&&end>6)pose.zoom=clamp(pose.zoom*end/start,.83,3.40);
        }
        inputs.set(e.pointerId,next);drag=null;queue();return;
      }
      if(drag?.id!==e.pointerId)return;
      if(!drag.moved&&Math.hypot(next.x-drag.x,next.y-drag.y)<(e.pointerType==='touch'?8:5))return;
      drag.moved=true;inputs.set(e.pointerId,next);
      pose.yaw-=(next.x-p.x)*.008;
      pose.pitch=clamp(pose.pitch+(next.y-p.y)*.005,.24,1.35);queue();
    }
    function finish(e,allow){
      if(!inputs.has(e.pointerId))return;
      const session=drag;inputs.delete(e.pointerId);drag=null;
      try{if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId);}catch(_){}
      if(!allow||!session||session.id!==e.pointerId||session.moved||
         Math.hypot(e.clientX-session.x,e.clientY-session.y)>=(e.pointerType==='touch'?8:5)){canvas.style.cursor='grab';return;}
      const t=nearest(e.clientX,e.clientY);
      if(t&&t===session.tag){
        markAction(t);markHover(t);
        emit(options.onSelect,{type:t.type,id:t.id});queue();
      }else markHover(t);
      canvas.style.cursor=t?'pointer':'grab';
    }
    function resetInput(){
      const ids=[...inputs.keys()];inputs.clear();drag=null;
      for(const id of ids)try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch(_){}
      markHover(null);
    }
    function travel(to){
      if(!alive||lost)return false;
      if(prefers?.matches)Object.assign(pose,to);
      else move={from:{...pose},to:{...pose,...to},start:now(),duration:390};
      queue();return true;
    }
    function focus(type,id){
      if(type&&typeof type==='object'){id=type.id;type=type.type;}
      const node=anchors.get(type+'\0'+id);
      if(!node)return false;
      markAction(node);
      return travel({x:node.home.x*.64,z:node.home.z*.62,zoom:size.w<550?1.27:1.52});
    }
    function reset(){markAction(null);return travel(homePose());}
    function project(){
      if(!ready||lost)return [];
      orient();
      return targets.map(t=>{
        const p=tmp.copy(t.home);p.y=t.hat||t.home.y;p.project(view);
        return {type:t.type,id:t.id,x:(1+p.x)*size.w/2,y:(1-p.y)*size.h/2,visible:Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1};
      });
    }
    function setActive(on){
      active=!!on;
      if(active)queue();else{if(frameId)cancel(frameId);frameId=0;resetInput();}
      return active;
    }
    listen(canvas,'pointerdown',begin);
    listen(canvas,'pointermove',movement);
    listen(canvas,'pointerup',e=>finish(e,true));
    listen(canvas,'pointercancel',e=>finish(e,false));
    listen(canvas,'lostpointercapture',e=>finish(e,false));
    listen(canvas,'pointerleave',()=>{if(!inputs.size)markHover(null);});
    listen(canvas,'keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||inputs.size||lost)return;
      const n=(e.shiftKey?25:12)*D;
      switch(e.key){
        case 'ArrowLeft':move=null;pose.yaw+=n;break;
        case 'ArrowRight':move=null;pose.yaw-=n;break;
        case 'ArrowUp':move=null;pose.pitch=clamp(pose.pitch+n,.24,1.35);break;
        case 'ArrowDown':move=null;pose.pitch=clamp(pose.pitch-n,.24,1.35);break;
        case '+':case '=':move=null;pose.zoom=clamp(pose.zoom*1.15,.83,3.4);break;
        case '-':move=null;pose.zoom=clamp(pose.zoom/1.15,.83,3.4);break;
        case 'Home':case 'Escape':reset();break;
        default:return;
      }
      e.preventDefault();queue();
    });
    listen(canvas,'wheel',e=>{
      if(doc?.activeElement!==canvas||e.ctrlKey||lost)return;
      e.preventDefault();move=null;pose.zoom=clamp(pose.zoom*Math.exp(-clamp(e.deltaY,-190,190)*.0016),.83,3.4);queue();
    },{passive:false});
    listen(canvas,'webglcontextlost',e=>{
      e.preventDefault();lost=true;ready=false;
      if(frameId)cancel(frameId);frameId=0;resetInput();emit(options.onError,'webgl-lost');
    });
    listen(canvas,'webglcontextrestored',()=>{if(alive&&lost){lost=false;size={w:0,h:0,dpr:0};queue();}});
    listen(win,'blur',resetInput);
    const observer=typeof win.ResizeObserver==='function'?new win.ResizeObserver(resize):null;
    if(observer)observer.observe(canvas);else listen(win,'resize',resize);
    function destroy(){
      if(!alive)return;
      alive=false;resetInput();observer?.disconnect();
      if(frameId)cancel(frameId);
      for(const [host,n,fn,cfg] of events)host?.removeEventListener?.(n,fn,cfg);
      renderer.dispose?.();world.dispose();canvas.style.touchAction=oldTouch;canvas.style.cursor=oldCursor;
    }
    canvas.style.cursor='grab';queue();
    return Object.freeze({get available(){return alive&&!lost;},resize,focus,reset,setActive,project,destroy});
  }
  return Object.freeze({create,build,subjects:Object.freeze(SUBJECTS.map(x=>x[0])),stages:Object.freeze(STAGES.map(x=>x[0]))});
});
