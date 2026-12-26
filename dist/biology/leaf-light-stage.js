/* A virtual light-condition comparison. Geometry displays the mask; only the Core declares an observation. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.LeafLightStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT_VIEW=Object.freeze({yaw:-.26,pitch:.72,zoom:1});
  const SCALE=5, LEAF_Z=2.58,MASK_GAP=.041,MASK_THICK=.082;
  const BADGE_RADIUS=.38676,BADGE_POST_RADIUS=.049,BADGE_CLEAR=.009;
  const DYE_RADIUS=.675,DYE_SEARCH=DYE_RADIUS*1.045,DYE_STANDOFF=.0008,DYE_MARGIN=.0005,DYE_SIDES=32;
  const RINGS=76, ROWS=34, font='ui-sans-serif,system-ui,"Noto Sans SC","Microsoft YaHei",sans-serif';
  const bound=(v,a,b)=>Math.min(b,Math.max(a,v));
  const fin=(v,a)=>Number.isFinite(v)?v:a;
  const phase=(v)=>((v+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  const lerp=(a,b,t)=>a+(b-a)*t;
  function shape(x){
    const t=bound((x+1)*.5,0,1),s=Math.sin(Math.PI*t);
    const width=Math.max(.00002,.462*Math.pow(Math.max(0,s),.82)*(1.067-.176*t));
    return {t,width,axis:.027*s-.020*Math.sin(Math.PI*2*t)};
  }
  function anatomy(x,u){
    const p=shape(x);
    return p.axis+p.width*u*(u>=0?1.012:.977);
  }
  function blade(x,y){
    const p=shape(x), u=bound((y-p.axis)/p.width,-1.070,1.070);
    const fold=Math.pow(Math.abs(u),1.55)*(.344*Math.sin(Math.PI*p.t)+.010);
    const motion=.087*Math.sin(Math.PI*2.7*p.t)*u+.036*Math.cos(Math.PI*13*p.t+u*1.7)*u*u;
    const mid=1.343+.155*Math.sin(Math.PI*p.t)-.057*Math.cos(Math.PI*1.75*p.t);
    // The two margins meet at the apex: the across-blade relief cannot
    // survive as a vertical fin when the horizontal width tends to zero.
    const tip=bound((1-p.t)*24,0,1);
    return tip===1?mid-fold+motion:mid+(motion-fold)*tip*tip*(3-2*tip);
  }
  const thickness=(x,y)=>{
    const p=shape(x),u=bound(Math.abs((y-p.axis)/p.width),0,1);
    return .024+.055*(1-u*u)*Math.sin(Math.PI*p.t);
  };
  function coord(x,y,height){return [x*SCALE,height,y*-SCALE];}
  const grid=[],gridIndex=new WeakMap(),gridLength=(RINGS+1)*(ROWS+1);
  for(let i=0;i<=RINGS;i++){
    const row=[],x=-1+2*i/RINGS;
    for(let j=0;j<=ROWS;j++){
      const point=[x,anatomy(x,-1+2*j/ROWS)];gridIndex.set(point,i*(ROWS+1)+j);row.push(point);
    }
    grid.push(row);
  }
  const outline=grid.map(r=>r[ROWS]).concat(grid.slice().reverse().map(r=>r[0]));
  function cut(poly,nx,ny,k,sign){
    const out=[];
    if(!poly.length)return out;
    let a=poly[poly.length-1],av=(a[0]*nx+a[1]*ny-k)*sign;
    for(const b of poly){
      const bv=(b[0]*nx+b[1]*ny-k)*sign;
      if((av<=1e-12)!==(bv<=1e-12)){
        const t=bound(av/(av-bv),0,1);
        out.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)]);
      }
      if(bv<=1e-12)out.push(b);
      a=b;av=bv;
    }
    return out;
  }
  const clipped=(poly,m)=>cut(cut(poly,m.normal.x,m.normal.y,m.offset+m.halfWidth,1),
    m.normal.x,m.normal.y,m.offset-m.halfWidth,-1);

  // Share the exact existing experiment geometry and materials without a
  // second renderer, local scene lights, background or synthetic contact decal.
  function buildApparatus(T,{parent,document:doc=root.document}={}){
    if(!T?.Group||!parent?.isObject3D)return null;
    const bag=new Set(),boxes=new Map();
    const place=(o,p)=>{if(p)o.position.set(...p);return o;};
    const group=(n,p,v)=>{const o=place(new T.Group(),v);o.name=n;p.add(o);return o;};
    const mat=(c,a={})=>{const m=new T.MeshStandardMaterial({color:c,roughness:.50,metalness:.11,...a});bag.add(m);return m;};
    const mesh=(n,p,g,m,v)=>{const o=place(new T.Mesh(g,m),v);o.name=n;p.add(o);bag.add(g);return o;};
    function rounded(w,h,d,r){
      const k=[w,h,d,r].join('|');if(boxes.has(k))return boxes.get(k);
      const b=Math.min(h*.18,r*.22,d*.22),a=w*.5-b,v=h*.5-b,rr=Math.min(r-b,a*.92,v*.92),s=new T.Shape();
      s.moveTo(-a+rr,-v);s.lineTo(a-rr,-v);s.quadraticCurveTo(a,-v,a,-v+rr);
      s.lineTo(a,v-rr);s.quadraticCurveTo(a,v,a-rr,v);s.lineTo(-a+rr,v);s.quadraticCurveTo(-a,v,-a,v-rr);
      s.lineTo(-a,-v+rr);s.quadraticCurveTo(-a,-v,-a+rr,-v);
      const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:6});
      g.translate(0,0,-(d-2*b)*.5);boxes.set(k,g);return g;
    }
    const box=(n,p,w,h,d,r,m,...v)=>mesh(n,p,rounded(w,h,d,r),m,v);
    const circle=(n,p,r,h,m,v,s=26)=>mesh(n,p,new T.CylinderGeometry(r,r,h,s),m,v);
    const veinSpans=new WeakMap();
    function veinSpan(g){
      const p=g.attributes.position.array,{radialSegments:n,tubularSegments:q}=g.parameters;
      const stride=(n+1)*3,opp=n/2*3;
      let lo=Infinity,hi=-Infinity,ordered=true,last=-Infinity;
      for(let j=0;j<=q;j++){
        const i=j*stride,x=(p[i]+p[i+opp])*.5;
        lo=Math.min(lo,x);hi=Math.max(hi,x);ordered=ordered&&x>=last;last=x;
      }
      return {lo,hi,ordered};
    }
    function pipe(n,p,points,m,r,segments=26){
      const curve=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q))),g=new T.TubeGeometry(curve,segments,r,6,false);
      if(n==='light-lateral-vein'||n==='light-anatomical-midrib'){
        // Secondary veins finish inside the blade as before. The upper and
        // lower main ribs must also taper into the actual tip tissue rather
        // than leave an exposed, hollow terminal tube. Ease only their last
        // eight rings; leave the primary junction, branches and skin intact.
        const primary=n==='light-anatomical-midrib',tail=primary?8:4,
          v=g.attributes.position,a=g.attributes.normal,N=g.parameters.radialSegments,W=N+1,
          centre=new T.Vector3(),opposite=new T.Vector3(),u=new T.Vector3(),along=new T.Vector3(),
          around=new T.Vector3(),oldNormal=new T.Vector3(),under=p.name==='light-veins-under';
        for(let j=segments-tail+1;j<=segments;j++){
          const row=j*W,t=(j-segments+tail)/tail,f=t*t*(3-2*t),radius=1-.83*f;
          centre.fromBufferAttribute(v,row).lerp(opposite.fromBufferAttribute(v,row+N/2),.5);
          const x=centre.x/SCALE,y=-centre.z/SCALE,
            inside=primary?blade(x,y)-thickness(x,y)*.5:
              blade(x,y)-(under?thickness(x,y):0)+(under ? .008 : -.008);
          for(let k=0;k<W;k++){
            u.fromBufferAttribute(v,row+k).sub(centre).multiplyScalar(radius).add(centre);
            v.setXYZ(row+k,u.x,u.y+(inside-centre.y)*f,u.z);
          }
        }
        for(let j=segments-tail+1;j<=segments;j++)for(let k=0;k<W;k++){
          const i=j*W+k,K=k%N;
          along.fromBufferAttribute(v,Math.min(segments,j+1)*W+K).sub(u.fromBufferAttribute(v,(j-1)*W+K));
          around.fromBufferAttribute(v,j*W+(K+1)%N).sub(u.fromBufferAttribute(v,j*W+(K+N-1)%N));
          around.cross(along).normalize();oldNormal.fromBufferAttribute(a,i);
          if(around.dot(oldNormal)<0)around.negate();
          a.setXYZ(i,around.x,around.y,around.z);
        }
      }
      // Store the longitudinal center span while these authored vein rings
      // are already local. No contact surfaces or caches are built here.
      if(n==='light-anatomical-midrib'||n==='light-lateral-vein'||n==='light-tertiary-vein')veinSpans.set(g,veinSpan(g));
      return mesh(n,p,g,m);
    }
    const steel=mat(0xaebcaf,{roughness:.38,metalness:.37}),
      porcelain=mat(0xf5ebd8,{roughness:.45,metalness:.08}),
      brass=mat(0xae8550,{roughness:.35,metalness:.38}),
      olive=mat(0x7b9277,{roughness:.53,metalness:.13}),
      rubber=mat(0x5e7467,{roughness:.7,metalness:.01}),
      topPaint=mat(0xffffff,{vertexColors:true,roughness:.49,metalness:.02}),
      lowerPaint=mat(0xffffff,{vertexColors:true,roughness:.62,metalness:.0}),
      edgePaint=mat(0x659451,{roughness:.54,metalness:.01,side:T.DoubleSide}),
      sideRib=mat(0x9dba72,{roughness:.64,metalness:.0}),
      topRib=mat(0xa9c578,{roughness:.59,metalness:.0}),
      topFine=mat(0xa1bb70,{roughness:.58,metalness:.0}),
      lowerRib=mat(0xb4ca91,{roughness:.64,metalness:.0}),
      darkCloth=mat(0x4d655f,{roughness:.83,metalness:.03,side:T.DoubleSide}),
      markerBase=mat(0xb7a574,{roughness:.55,metalness:.17});
    // Display hue is a qualitative cue. Do not let strong stage lights turn it
    // into a second green; use low-amplitude normal shading in the vertex color.
    const dyeMaterial=new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,toneMapped:false});
    bag.add(dyeMaterial);
    const rig=group('light-leaf-rig',parent), frame=group('light-open-workbench',rig);
    const supportFoot=(name,base,x,z)=>box(name,base,.46,.193,.43,.08,rubber,x,-.026,z);
    for(const z of [-2.27,2.27]){
      box('light-workbench-long-rail',frame,12.26,.254,.27,.11,porcelain,0,.144,z);
      box('light-workbench-inlaid-thin-line',frame,11.88,.045,.034,.017,brass,0,.231,z+(z>0?.136:-.136));
    }
    for(const x of [-5.96,5.96]){
      box('light-workbench-corner-rail',frame,.283,.25,4.60,.115,porcelain,x,.144,0);
      for(const z of [-1.99,1.99]){
        supportFoot('light-workbench-foot',frame,x*.98,z);
        circle('light-workbench-rivet',frame,.062,.022,brass,[x,.274,z],17);
      }
    }
    // Extensible open arms; the middle of the workbench is deliberately not a sheet hiding the underside.
    const holders=group('light-leaf-holder',rig);
    const railsDouble=group('light-wide-base-bridges',rig);
    for(const z of [-4.85,4.85]){
      box('light-wide-perimeter',railsDouble,12.21,.25,.275,.12,porcelain,0,.144,z);
      box('light-wide-oxidized-inlay',railsDouble,11.81,.043,.038,.018,steel,0,.235,z);
    }
    for(const x of [-5.96,5.96]){
      box('light-wide-brace',railsDouble,.271,.248,9.50,.109,porcelain,x,.14,0);
      // The extended rack replaces the narrow frame, including its supports.
      // Use the same sole plane with the pads under the ends of the solid side braces.
      for(const z of [-4.64,4.64])supportFoot('light-wide-foot',railsDouble,x,z);
    }
    railsDouble.visible=false;

    const topGeom=bladeMesh(true),lowGeom=bladeMesh(false),rimGeom=bladeRim();
    function bladeMesh(up){
      const xyz=[],rgb=[],index=[];
      const edge=new T.Color(up?0x4d8045:0x76a16d),mid=new T.Color(up?0x78a750:0x9dbd83);
      const tmp=new T.Color();
      for(let i=0;i<=RINGS;i++)for(let j=0;j<=ROWS;j++){
        const [x,y]=grid[i][j],u=Math.abs(j/ROWS*2-1),t=i/RINGS;
        xyz.push(...coord(x,y,blade(x,y)-(up?0:thickness(x,y))));
        const wave=.048*Math.sin(34*t+11*u)+.021*Math.sin(123*t+33*u)*Math.sin(31*t-46*u);
        const shade=bound(.72-.48*u+.10*Math.sin(Math.PI*t)+wave,.12,.91);
        tmp.copy(edge).lerp(mid,shade).multiplyScalar(1+.052*Math.sin(7*t-2.8*u));rgb.push(tmp.r,tmp.g,tmp.b);
      }
      for(let i=0;i<RINGS;i++)for(let j=0;j<ROWS;j++){
        const a=i*(ROWS+1)+j,b=a+1,c=a+ROWS+1,d=c+1;
        if(up)index.push(a,c,b,b,c,d);else index.push(a,b,c,b,d,c);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(index);g.computeVertexNormals();
      return g;
    }
    function bladeRim(){
      const verts=[];
      // Close both narrow ends along their own skin vertices, not a chord
      // between the two margins. The sleeve keeps its simpler plan outline.
      const border=grid.map(row=>row[ROWS]).concat(grid[RINGS].slice(1,-1).reverse(),
        grid.slice().reverse().map(row=>row[0]),grid[0].slice(1,-1));
      for(let i=0;i<border.length;i++){
        const a=border[i],b=border[(i+1)%border.length];
        const a1=coord(...a,blade(...a)),b1=coord(...b,blade(...b)),
          a2=coord(...a,blade(...a)-thickness(...a)),b2=coord(...b,blade(...b)-thickness(...b));
        verts.push(...a1,...b1,...a2,...b1,...b2,...a2);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
      return g;
    }
    function veins(parent){
      // Thin veins sit partly in the blade; the final open ring sinks wholly
      // inside it. Retain the authored relief along the rest of the veins.
      const fineRise=t=>.0043-.014*t**8;
      const rib=(start,end,n,under,xFormula,yFormula,rise=()=>.012)=>Array.from({length:n},(_,i)=>{
        const u=i/(n-1),t=lerp(start,end,u),x=xFormula(t),y=yFormula(t);
        return coord(x,y,blade(x,y)+(under?-thickness(x,y)-.008:rise(t)));
      });
      for(const under of [false,true]){
        const p=group(under?'light-veins-under':'light-veins-upper',parent);
        pipe('light-anatomical-midrib',p,rib(-.982,.982,56,under,x=>x,x=>shape(x).axis),
          under?lowerRib:topRib,under ? .039 : .027,72);
        for(let i=0;i<9;i++){
          const origin=-.84+i*.179;
          for(const sign of [-1,1]){
            const amount=.189+ .085*Math.sin((i+1)*.31);
            const x=t=>origin+amount*t;
            const y=t=>anatomy(x(t),sign*.94*Math.pow(t,.88));
            pipe('light-lateral-vein',p,rib(0,1,15,under,x,y),under?lowerRib:topFine,under ? .014 : .0155,19);
            if(!under&&i>0&&i<8){
              for(const t0 of [.46,.68]){
                const xx=t=>x(t0)+.135*t,yy=t=>lerp(y(t0),anatomy(xx(t),sign*.96),.71*t);
                pipe('light-tertiary-vein',p,rib(0,1,9,under,xx,yy,fineRise),topFine,.0065,8);
              }
            }
          }
        }
      }
    }
    // Mask and assay faces are generated only by this authored apparatus.
    // A new render is not permission to adopt an externally shortened,
    // transparent or replaced target as the next legitimate sample.
    const geometryProofs=new WeakMap();
    function attributeProof(a){
      return a?{attr:a,array:a.array,values:a.array.slice(),size:a.itemSize,count:a.count,
        normalized:a.normalized,version:a.version}:null;
    }
    function sameAttribute(a,p){
      if(!p)return a==null;
      if(a!==p.attr||a.array!==p.array||a.itemSize!==p.size||a.count!==p.count||
        a.normalized!==p.normalized||a.version!==p.version||a.array.length!==p.values.length)return false;
      for(let i=0;i<p.values.length;i++)if(a.array[i]!==p.values[i])return false;
      return true;
    }
    function sealGeometry(g){
      // These bounds are the native bounds calculated from the actual
      // authored vertices, including a genuinely empty finite sleeve.
      g.computeBoundingBox();g.computeBoundingSphere();
      geometryProofs.set(g,{attributes:Object.entries(g.attributes).map(([k,a])=>[k,attributeProof(a)]),
        index:attributeProof(g.index),start:g.drawRange.start,count:g.drawRange.count,
        sphere:g.boundingSphere?.clone(),box:g.boundingBox?.clone()});
      return g;
    }
    function sameGeometry(g){
      const p=geometryProofs.get(g);
      return !!p&&g.drawRange.start===p.start&&g.drawRange.count===p.count&&
        !g.groups.length&&!Object.keys(g.morphAttributes).length&&
        Object.keys(g.attributes).length===p.attributes.length&&sameAttribute(g.index,p.index)&&
        p.attributes.every(([k,a])=>sameAttribute(g.attributes[k],a))&&
        g.boundingSphere?.equals(p.sphere)===true&&g.boundingBox?.equals(p.box)===true;
    }
    function materialProof(m){
      const keys=[...new Set([...Object.keys(m).filter(k=>k==='map'||k.endsWith('Map')),
        'visible','opacity','transparent','colorWrite','depthWrite','depthTest','alphaTest','alphaHash','alphaToCoverage',
        'blending','premultipliedAlpha','side','wireframe','vertexColors','toneMapped','onBeforeCompile','customProgramCacheKey'])];
      return {material:m,values:keys.map(k=>[k,m[k]]),color:m.color,channels:m.color.toArray()};
    }
    function sameMaterial(m,p){
      return m===p.material&&m.visible===true&&m.opacity===1&&m.transparent===false&&m.colorWrite===true&&
        m.color===p.color&&p.channels.every((v,i)=>m.color.toArray()[i]===v)&&
        p.values.every(([k,v])=>m[k]===v);
    }
    const originalMaskMaterial=materialProof(darkCloth),originalDyeMaterial=materialProof(dyeMaterial);
    const blank=sealGeometry(new T.BufferGeometry());bag.add(blank);
    function petioleJaw(parent,path){
      // A soft collar grips around the real petiole, not through its centre.
      const face=new T.Shape(),bore=new T.Path(),halfWidth=.22,halfHeight=.109,r=.045;
      face.moveTo(-halfWidth+r,-halfHeight);face.lineTo(halfWidth-r,-halfHeight);
      face.quadraticCurveTo(halfWidth,-halfHeight,halfWidth,-halfHeight+r);
      face.lineTo(halfWidth,halfHeight-r);face.quadraticCurveTo(halfWidth,halfHeight,halfWidth-r,halfHeight);
      face.lineTo(-halfWidth+r,halfHeight);face.quadraticCurveTo(-halfWidth,halfHeight,-halfWidth,halfHeight-r);
      face.lineTo(-halfWidth,-halfHeight+r);face.quadraticCurveTo(-halfWidth,-halfHeight,-halfWidth+r,-halfHeight);
      bore.absarc(0,0,.079,0,2*Math.PI,true);face.holes.push(bore);
      const shell=new T.ExtrudeGeometry(face,{depth:.52,bevelEnabled:false,curveSegments:18});
      shell.translate(0,0,-.26);
      const at=.218,jaw=mesh('light-specimen-holder-soft-jaw',parent,shell,olive,path.getPoint(at).toArray());
      jaw.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),path.getTangent(at).normalize());
      // Two small compliant faces meet the stem without an opaque plug.
      for(const side of [-1,1])box('light-specimen-holder-pad',jaw,.022,.029,.073,.009,
        rubber,side*.012,side*.0805,0);
    }
    function joinPetiole(petiole,midrib){
      // Continue the existing open tube's last ring into the actual upper
      // rib. Keep the whole shaft and the clamp geometry unchanged.
      const g=petiole.geometry,from=g.parameters.path.getPointAt(1),
        to=midrib.geometry.parameters.path.getPointAt(.004),
        spokes=g.parameters.radialSegments,step=spokes+1,
        position=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=g.getAttribute('uv'),
        vertices=Array.from(position.array),normals=Array.from(normal.array),map=Array.from(uv.array),indices=Array.from(g.index.array),
        ring=position.count-step,radial=new T.Vector3(),center=new T.Vector3();
      let prev=ring;
      for(const [t,scale] of [[.25,.94],[.63,.56],[1,.21]]){
        center.copy(from).lerp(to,t);
        const start=vertices.length/3;
        for(let j=0;j<=spokes;j++){
          radial.fromBufferAttribute(position,ring+j).sub(from).multiplyScalar(scale).add(center);
          vertices.push(...radial.toArray());
          normals.push(normal.getX(ring+j),normal.getY(ring+j),normal.getZ(ring+j));
          map.push(1,j/spokes);
        }
        for(let j=0;j<spokes;j++)indices.push(prev+j,start+j,prev+j+1,start+j,start+j+1,prev+j+1);
        prev=start;
      }
      // The specimen is clipped at its free end. Close the exposed first
      // ring without changing the shaft, collar, or the rib connection.
      const free=vertices.length/3, cut=g.parameters.path.getPointAt(0),
        outward=g.parameters.path.getTangentAt(0).negate();
      for(let j=0;j<=spokes;j++){
        vertices.push(position.getX(j),position.getY(j),position.getZ(j));
        normals.push(...outward.toArray());map.push(0,j/spokes);
      }
      const hub=vertices.length/3;
      vertices.push(...cut.toArray());normals.push(...outward.toArray());map.push(0,.5);
      const first=radial.fromBufferAttribute(position,0).sub(cut),
        second=new T.Vector3().fromBufferAttribute(position,1).sub(cut),
        outwardRing=first.cross(second).dot(outward)>0;
      for(let j=0;j<spokes;j++){
        if(outwardRing)indices.push(hub,free+j,free+j+1);
        else indices.push(hub,free+j+1,free+j);
      }
      const t=vertices.length/3;
      vertices.push(...to.toArray());normals.push(...to.clone().sub(from).normalize().toArray());map.push(1,.5);
      for(let j=0;j<spokes;j++)indices.push(t,prev+j+1,prev+j);
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(map,2));
      g.setIndex(indices);
    }
    function specimen(name,suffix,stemMaterial){
      const g=group(name,holders);
      mesh('light-leaf-upper'+suffix,g,topGeom,topPaint);
      mesh('light-leaf-lower'+suffix,g,lowGeom,lowerPaint);
      mesh('light-leaf-rim'+suffix,g,rimGeom,edgePaint);
      veins(g);
      const petiole=pipe('light-petiole',g,[[-5.75,1.109,0],[-5.48,1.195,.02],[-5.14,1.282,.018],[-4.93,blade(-.986,0),0]],
        stemMaterial,.069,30);
      joinPetiole(petiole,g.getObjectByName('light-veins-upper').getObjectByName('light-anatomical-midrib'));
      box('light-specimen-holder-shoe',g,.77,.248,1.05,.115,porcelain,-5.60,.36,0);
      box('light-specimen-holder-mast',g,.31,.619,.29,.125,steel,-5.62,.7215,0);
      petioleJaw(g,petiole.geometry.parameters.path);
      const mask=mesh('light-mask-opaque'+suffix,g,blank,darkCloth);
      return {g,mask,petiole};
    }
    const first=specimen('light-specimen-first','',sideRib), second=specimen('light-specimen-second','-second',olive);
    second.g.visible=false;

    // The sleeve is open at the leaf root. Build a clearance envelope from
    // the actual stem mesh, then hold it for the entire grid cell containing
    // the joint: cut triangles in that cell cannot dip into the petiole.
    const neck=first.petiole.geometry.attributes.position;
    let stemEnd=-Infinity,stemLow=Infinity,stemHigh=-Infinity;
    for(let i=0;i<neck.count;i++){
      const x=neck.getX(i);
      stemEnd=Math.max(stemEnd,x);
      if(x>=-SCALE-.12){
        stemLow=Math.min(stemLow,neck.getY(i));stemHigh=Math.max(stemHigh,neck.getY(i));
      }
    }
    const firstClearCell=bound(Math.ceil((stemEnd/SCALE+1)*RINGS/2),0,RINGS-1);
    const fullClear=grid[firstClearCell][0][0],clearEnd=grid[firstClearCell+1][0][0];

    // Panel heights/normals depend on the fixed blade and stem envelope, not
    // on which part of the grid the current mask happens to expose.
    let gridPanels=null,gridPanelsReady=null;
    const negativeZero=Symbol('negative zero'),exactKey=x=>Object.is(x,-0)?negativeZero:x;
    function maskSolid(m){
      if(!gridPanels){gridPanels=new Float64Array(gridLength*16);gridPanelsReady=new Uint8Array(gridLength);}
      const p=[],norm=[],cutPanels=new Map();
      function height(x,y,under,outer){
        const inner=blade(x,y)+(under?-thickness(x,y)-MASK_GAP:MASK_GAP);
        const u=bound((clearEnd-x)/(clearEnd-fullClear),0,1);
        const clear=under?Math.min(inner,stemLow-.009):Math.max(inner,stemHigh+.009);
        return lerp(inner,clear,u*u*(3-2*u))+(outer?(under?-MASK_THICK:MASK_THICK):0);
      }
      function nrm(x,y,under,outer){
        const e=.0009,dir=(under?-1:1)*(outer?1:-1),
          hx=(height(x+e,y,under,outer)-height(x-e,y,under,outer))/(2*e*SCALE),
          hz=-(height(x,y+e,under,outer)-height(x,y-e,under,outer))/(2*e*SCALE),u=Math.hypot(hx,hz,1);
        return [-hx*dir/u,dir/u,-hz*dir/u];
      }
      function add(v,under,outer,n){
        const [x,y]=v;
        if(n){p.push(...coord(x,y,height(x,y,under,outer)));norm.push(...n);return;}
        const i=gridIndex.get(v),face=(under?2:0)+(outer?1:0);
        if(i!==undefined){
          const j=i*16+face*4,flag=1<<face;
          if(!(gridPanelsReady[i]&flag)){
            gridPanels[j]=height(x,y,under,outer);gridPanels.set(nrm(x,y,under,outer),j+1);
            gridPanelsReady[i]|=flag;
          }
          p.push(x*SCALE,gridPanels[j],y*-SCALE);norm.push(gridPanels[j+1],gridPanels[j+2],gridPanels[j+3]);
          return;
        }
        // Clipped vertices are shared only within this rebuild. Keep exact
        // coordinates, including signed zero; never share across mask angles.
        const a=exactKey(x),b=exactKey(y);
        let ys=cutPanels.get(a);if(!ys){ys=new Map();cutPanels.set(a,ys);}
        let faces=ys.get(b);if(!faces){faces=[];ys.set(b,faces);}
        const cached=faces[face]??(faces[face]=[height(x,y,under,outer),...nrm(x,y,under,outer)]);
        p.push(x*SCALE,cached[0],y*-SCALE);norm.push(cached[1],cached[2],cached[3]);
      }
      for(let x=0;x<RINGS;x++)for(let y=0;y<ROWS;y++){
        const a=grid[x][y],b=grid[x][y+1],c=grid[x+1][y],d=grid[x+1][y+1];
        for(const f of [[a,c,b],[b,c,d]]){
          const tri=clipped(f,m);
          for(let i=1;i+1<tri.length;i++)for(const under of [false,true])for(const outer of [true,false]){
            const k=under===outer?i+1:i,j=under===outer?i:i+1;
            add(tri[0],under,outer);add(tri[k],under,outer);add(tri[j],under,outer);
          }
        }
      }
      const edge=clipped(outline,m);
      for(let j=0;j<edge.length;j++){
        const a=edge[j],b=edge[(j+1)%edge.length],step=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.022);
        if(!step)continue;
        const nx=b[1]-a[1],nz=b[0]-a[0],size=Math.hypot(nx,nz),n=[nx/size,0,nz/size];
        for(let i=0;i<step;i++){
          const u=[lerp(a[0],b[0],i/step),lerp(a[1],b[1],i/step)],
            v=[lerp(a[0],b[0],(i+1)/step),lerp(a[1],b[1],(i+1)/step)];
          for(const under of [false,true]){
            const [s,t]=under?[v,u]:[u,v];
            add(s,under,true,n);add(s,under,false,n);add(t,under,true,n);
            add(t,under,true,n);add(s,under,false,n);add(t,under,false,n);
          }
        }
      }
      // Wrap only at actual blade margins, never across the strip's interior edge
      // where a connecting vertical wall would pass through living leaf tissue.
      const strip=v=>v[0]*m.normal.x+v[1]*m.normal.y,join=.042,outerPadding=.016;
      function quad(A,B,C,D,n){p.push(...A,...B,...C,...A,...C,...D);for(let i=0;i<6;i++)norm.push(...n);}
      for(let j=0;j<outline.length;j++){
        const a=outline[j],b=outline[(j+1)%outline.length],av=strip(a),bv=strip(b),dd=bv-av;
        if(Math.min(a[0],b[0])<fullClear)continue;
        const lower=m.offset-m.halfWidth,upper=m.offset+m.halfWidth;
        if(Math.abs(dd)<1e-12&&(av<lower||av>upper))continue;
        const from=Math.abs(dd)<1e-12?0:Math.max(0,Math.min((lower-av)/dd,(upper-av)/dd)),
          to=Math.abs(dd)<1e-12?1:Math.min(1,Math.max((lower-av)/dd,(upper-av)/dd));
        if(to-from<1e-6)continue;
        const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        if(len<1e-9)continue;
        const out=[-dy/len,0,-dx/len],u=[a[0]+from*dx,a[1]+from*dy],v=[a[0]+to*dx,a[1]+to*dy];
        function level(q,under,outside){
          const [x,y]=q,Q=coord(x,y,height(x,y,under,true));
          if(outside){
            // At strip endpoints keep every point within its optical footprint.
            const delta=(out[0]*m.normal.x-out[2]*m.normal.y)*join/SCALE,current=strip(q);
            const f=delta===0?1:bound((delta>0?upper-current:lower-current)/delta,0,1);
            Q[0]+=out[0]*join*f;Q[2]+=out[2]*join*f;
            Q[1]+=(under?1:-1)*outerPadding*f;
          }
          return Q;
        }
        const U=level(u,false,false),V=level(v,false,false),UL=level(u,true,false),VL=level(v,true,false),
          UO=level(u,false,true),VO=level(v,false,true),ULO=level(u,true,true),VLO=level(v,true,true);
        // No vertical fold where both points sit exactly at the light/cover boundary.
        // Otherwise the facade can swing around the actual perimeter.
        if(Math.hypot(UO[0]-U[0],UO[2]-U[2])+Math.hypot(VO[0]-V[0],VO[2]-V[2])<1e-7)continue;
        quad(U,V,VO,UO,[0,1,0]);quad(UO,VO,VLO,ULO,out);quad(ULO,VLO,VL,UL,[0,-1,0]);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));return g;
    }
    let maskGeom=blank,maskKey=null;
    function setMask(m){
      const key=[m.normal.x,m.normal.y,m.offset,m.halfWidth].join('|');
      if(key!==maskKey){
        if(maskGeom!==blank)maskGeom.dispose();
        maskGeom=sealGeometry(maskSolid(m));maskKey=key;
        first.mask.geometry=second.mask.geometry=maskGeom;
      }
      for(const s of [first,second]){
        s.mask.userData.offset=m.offset;s.mask.userData.normal={...m.normal};s.mask.userData.halfWidth=m.halfWidth;
      }
    }

    // Keep the same physical central support seat. A neutral engraved tab is
    // deliberately smaller than the dyed specimen; it cannot read as the assay.
    const rim=rounded(.55,.50,.044,.083).clone().rotateX(-Math.PI/2);
    function marker(id){
      const g=group('light-station-'+id,first.g);g.userData.station=id;
      const upperPlate=group('light-station-upper-plane-'+id,g);upperPlate.matrixAutoUpdate=false;
      mesh('light-station-rim-'+id,upperPlate,rim,markerBase);
      const upPost=circle('light-station-edge-mount-'+id,g,BADGE_POST_RADIUS,1,markerBase,[0,0,0],18);
      const img=doc?.createElement?.('canvas');let tex,ctx;
      if(img){img.width=img.height=192;ctx=img.getContext('2d');
        if(ctx){tex=new T.CanvasTexture(img);tex.colorSpace=T.SRGBColorSpace;bag.add(tex);}}
      if(ctx){
        // Neutral enamel plate occupies the solid bridge, never blocks a
        // sight opening, and does not indicate positive/negative results.
        ctx.fillStyle='#fff5dc';ctx.strokeStyle='#877556';ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(96,96,83,82,0,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle='#263d32';ctx.font='900 154px '+font;ctx.textBaseline='alphabetic';ctx.textAlign='center';
        ctx.fillText(id,96,150);tex.needsUpdate=true;
      }
      const paint=new T.MeshBasicMaterial({color:tex?0xffffff:0xe8e6cb,map:tex||null,toneMapped:false,transparent:!!tex,depthWrite:!tex});
      bag.add(paint);
      const top=mesh('light-marker-ink-'+id,upperPlate,new T.PlaneGeometry(.51,.453),paint,[0,.025,0]);top.rotation.x=-Math.PI/2;
      top.visible=!!tex;
      const back=group('light-station-underside-'+id,g);
      const lowerPlate=group('light-station-lower-plane-'+id,back);lowerPlate.matrixAutoUpdate=false;
      const backRim=mesh('light-station-underside-rim-'+id,lowerPlate,rim,markerBase);backRim.rotation.y=Math.PI;
      const downPost=circle('light-station-underside-edge-mount-'+id,back,BADGE_POST_RADIUS,1,markerBase,[0,0,0],18);
      const underside=mesh('light-marker-underside-ink-'+id,lowerPlate,new T.PlaneGeometry(.51,.453),paint,[0,-.025,0]);underside.rotation.x=Math.PI/2;
      underside.visible=!!tex;
      const dye=group('light-sample-dye-'+id,first.g);
      const faces=[mesh('light-specimen-dye-upper-'+id,dye,blank,dyeMaterial),mesh('light-specimen-dye-lower-'+id,dye,blank,dyeMaterial)];
      dye.visible=false;
      return {g,id,back,upperPlate,lowerPlate,upPost,downPost,dye,faces,authoredFaces:[blank,blank],dyeTriangles:null,dyeKey:null};
    }
    const markers={A:marker('A'),B:marker('B')};
    function clipDye(poly,nx,ny,k){
      const out=[];if(!poly.length)return out;
      const d=p=>p[0]*nx-p[2]*ny-k;
      let a=poly.at(-1),u=d(a);
      for(const b of poly){
        const v=d(b);
        if((u<=0)!==(v<=0)){
          const t=bound(u/(u-v),0,1);out.push(a.map((x,i)=>lerp(x,b[i],t)));
        }
        if(v<=0)out.push(b);
        a=b;u=v;
      }
      return out;
    }
    const dyeNormals=Array.from({length:DYE_SIDES},(_,i)=>{
      const t=(i+.5)*2*Math.PI/DYE_SIDES;
      const rim=DYE_RADIUS*Math.cos(Math.PI/DYE_SIDES)*(.973+.022*Math.cos(3*t+.6)+.014*Math.sin(5*t-.4));
      return [Math.cos(t),Math.sin(t),rim];
    });
    function sampleDyeTriangles({x,y},under){
      const source=under?lowGeom:topGeom,P=source.attributes.position.array,N=source.attributes.normal.array,
        I=source.index.array,x0=x*SCALE,z0=-y*SCALE,out=[];
      for(let i=0;i<I.length;i+=3){
        const a=3*I[i],b=3*I[i+1],c=3*I[i+2];
        if(Math.max(P[a],P[b],P[c])<x0-DYE_SEARCH||Math.min(P[a],P[b],P[c])>x0+DYE_SEARCH||
          Math.max(P[a+2],P[b+2],P[c+2])<z0-DYE_SEARCH||Math.min(P[a+2],P[b+2],P[c+2])>z0+DYE_SEARCH)continue;
        let part=[a,b,c].map(j=>[P[j],P[j+1],P[j+2],N[j],N[j+1],N[j+2]]);
        for(const [nx,ny,edge] of dyeNormals){
          part=clipDye(part,nx,ny,nx*x0-ny*z0+edge);
          if(part.length<3)break;
        }
        if(part.length>2)out.push(part);
      }
      return out;
    }
    const darkDye=new T.Color(0x202946),softDye=new T.Color(0x4b5d81),
      iodine=new T.Color(0x96622b),paleIodine=new T.Color(0xcf963f),dab=new T.Color();
    function dyeGeometry(polys,under,masked,mask,sample,negative){
      const vertices=[],normals=[],colors=[],{x:nx,y:ny}=mask.normal;
      const lower=(mask.offset-mask.halfWidth)*SCALE-DYE_MARGIN,upper=(mask.offset+mask.halfWidth)*SCALE+DYE_MARGIN;
      const put=([x,y,z,u,v,w])=>{
        const l=Math.hypot(u,v,w)||1,near=Math.hypot(x-sample.x*SCALE,z+sample.y*SCALE)/DYE_RADIUS;
        const speck=Math.cos(x*59+z*37)*Math.sin(z*47-x*31);
        dab.copy(negative?iodine:darkDye).lerp(negative?paleIodine:softDye,bound(.08+.43*near**2+.15*speck,0,1))
          .multiplyScalar(bound(.98+.18*(u-w)/l,.77,1.17));
        vertices.push(x,y+(under?-DYE_STANDOFF:DYE_STANDOFF),z);
        normals.push(u/l,v/l,w/l);colors.push(dab.r,dab.g,dab.b);
      };
      for(const poly of polys){
        // This is a readout of the earlier exposure: taking the sleeve off
        // cannot extend a negative stain into the previously lit region.
        const visible=negative?[clipDye(clipDye(poly,-nx,-ny,-lower-2*DYE_MARGIN),nx,ny,upper-2*DYE_MARGIN)]:
          masked?[clipDye(poly,nx,ny,lower),clipDye(poly,-nx,-ny,-upper)]:[poly];
        for(const p of visible){
          for(let i=1;i+1<p.length;i++){put(p[0]);put(p[i]);put(p[i+1]);}
        }
      }
      const mesh=new T.BufferGeometry();
      mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      mesh.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));return mesh;
    }
    function putDye(m,spec,sample,signal,mask,dist,inspection){
      if(m.dye.parent!==spec.g)spec.g.add(m.dye);
      const negative=inspection&&signal==='not-detected';
      m.dye.visible=signal==='detected'||negative;
      if(!m.dye.visible)return;
      const masked=Math.abs(dist)<mask.halfWidth+(DYE_SEARCH+DYE_MARGIN)/SCALE,
        key=negative?'iodine:'+maskKey:(masked?maskKey:'open');
      if(m.dyeKey===key)return;
      m.dyeKey=key;
      if(!m.dyeTriangles)m.dyeTriangles=[false,true].map(under=>sampleDyeTriangles(sample,under));
      for(let i=0;i<2;i++){
        const face=m.faces[i],old=m.authoredFaces[i];if(old!==blank)old.dispose();
        face.geometry=m.authoredFaces[i]=sealGeometry(dyeGeometry(m.dyeTriangles[i],i===1,masked,mask,sample,negative));
      }
    }
    const footRay=new T.Ray(),footHit=new T.Vector3(),fa=new T.Vector3(),fb=new T.Vector3(),fc=new T.Vector3();
    const footProbes=[[0,0],...Array.from({length:12},(_,i)=>{
      const q=i*Math.PI/6;return [Math.cos(q)*BADGE_POST_RADIUS,Math.sin(q)*BADGE_POST_RADIUS];
    })];
    function stationMountFaces(spec,sample){
      const [cx,,cz]=coord(sample.x,sample.y,0);
      const caches=spec.mountFaces||(spec.mountFaces=new Map());
      if(!caches.has(sample.id)){
        // All deck and vein buffers here are authored in specimen coordinates;
        // changing specimens only translates their parent at draw time.
        const reach=Math.max(2*BADGE_POST_RADIUS+BADGE_CLEAR+.006,BADGE_RADIUS+.002),root=spec.g;
        const x0=cx-reach,x1=cx+reach,z0=cz-reach,z1=cz+reach;
        const near=(lx,rx,lz,rz)=>lx<=x1&&rx>=x0&&lz<=z1&&rz>=z0;
        const column=x=>bound(Math.floor((x/SCALE+1)*RINGS/2),0,RINGS-1);
        caches.set(sample.id,[false,true].map(under=>{
          const deck=root.children.find(o=>o.name.startsWith(under?'light-leaf-lower':'light-leaf-upper'));
          const ribs=root.getObjectByName(under?'light-veins-under':'light-veins-upper'),faces=[];
          function gather(m,first,last){
            const g=m.geometry,p=g.attributes.position.array,k=g.index?.array;
            const side=m.material.side,back=side===T.BackSide,cull=side!==T.DoubleSide;
            for(let i=first;i<last;i+=3){
              const ai=(k?k[i]:i)*3,bi=(k?k[i+1]:i+1)*3,ci=(k?k[i+2]:i+2)*3;
              const lx=Math.min(p[ai],p[bi],p[ci]),rx=Math.max(p[ai],p[bi],p[ci]),
                lz=Math.min(p[ai+2],p[bi+2],p[ci+2]),rz=Math.max(p[ai+2],p[bi+2],p[ci+2]);
              if(!near(lx,rx,lz,rz))continue;
              const a=back?ci:ai,c=back?ai:ci;
              // Packed original vertices avoid hundreds of short-lived
              // vector/record allocations when a station is first used.
              faces.push(p[a],p[a+1],p[a+2],p[bi],p[bi+1],p[bi+2],p[c],p[c+1],p[c+2],Number(cull),lx,rx,lz,rz);
            }
          }
          gather(deck,column(x0)*ROWS*6,(column(x1)+1)*ROWS*6);
          for(const rib of ribs.children){
            const g=rib.geometry,p=g.attributes.position.array,{radialSegments:n,tubularSegments:q,radius}=g.parameters||{};
            if(n>0&&n%2===0&&q>0&&Number.isFinite(radius)&&p.length===(q+1)*(n+1)*3&&g.index?.count===q*n*6){
              // The first and opposite original vertices recover each tube
              // ring center. Segment triangles cannot leave the XZ bounds
              // of the two adjacent centers plus the radius of the vein.
              const stride=(n+1)*3,opp=n/2*3,guard=radius+2e-6,span=veinSpans.get(g);
              if(span&&(span.lo-guard>x1||span.hi+guard<x0))continue;
              const ring=(j,k)=>(p[j*stride+k]+p[j*stride+opp+k])*.5;
              function lower(x,strict){
                let lo=0,hi=q+1;
                while(lo<hi){const mid=(lo+hi)>>1,v=ring(mid,0);if(v<x||(strict&&v===x))lo=mid+1;else hi=mid;}
                return lo;
              }
              // Only binary-search veins proved ordered by their real ring
              // centers. A future nonmonotone vein keeps the exact linear scan.
              const start=span?.ordered?Math.max(0,lower(x0-guard,false)-1):0,
                end=span?.ordered?Math.min(q,lower(x1+guard,true)):q;
              let x=ring(start,0),z=ring(start,2);
              for(let j=start;j<end;j++){
                const u=ring(j+1,0),v=ring(j+1,2);
                if(near(Math.min(x,u)-guard,Math.max(x,u)+guard,Math.min(z,v)-guard,Math.max(z,v)+guard))
                  gather(rib,j*n*6,(j+1)*n*6);
                x=u;z=v;
              }
            }else gather(rib,0,g.index?.count||g.attributes.position.count);
          }
          return new Float64Array(faces);
        }));
      }
      return caches.get(sample.id);
    }
    function mountSurface(spec,sample,x,y){
      const [sx,,sz]=coord(x,y,0);
      return stationMountFaces(spec,sample).map((faces,i)=>{
        const dir=i?1:-1;let contact=i?Infinity:-Infinity;
        footRay.direction.set(0,dir,0);
        for(const [dx,dz] of footProbes){
          const px=sx+dx,pz=sz+dz;footRay.origin.set(px,-dir*3,pz);
          for(let j=0;j<faces.length;j+=14){
            if(px<faces[j+10]||px>faces[j+11]||pz<faces[j+12]||pz>faces[j+13])continue;
            fa.set(faces[j],faces[j+1],faces[j+2]);fb.set(faces[j+3],faces[j+4],faces[j+5]);fc.set(faces[j+6],faces[j+7],faces[j+8]);
            if(footRay.intersectTriangle(fa,fb,fc,faces[j+9]!==0,footHit))contact=i?Math.min(contact,footHit.y):Math.max(contact,footHit.y);
          }
        }
        return Number.isFinite(contact)?contact:null;
      });
    }
    rim.computeBoundingBox();
    const plaque=rim.boundingBox,platePaper=new WeakMap();
    function platePlane(sample,under){
      const e=.006,h=(x,y)=>blade(x,y)-(under?thickness(x,y):0),{x,y}=sample;
      return [(h(x+e,y)-h(x-e,y))/(2*e*SCALE),-(h(x,y+e)-h(x,y-e))/(2*e*SCALE)];
    }
    function setPlatePlane(group,x,z){
      group.matrix.set(1,0,0,0,x,1,z,0,0,0,1,0,0,0,0,1);
      group.matrixWorldNeedsUpdate=true;
    }
    function plateHeights(spec,sample,paper,upper,lower){
      const store=paper?(platePaper.get(spec.mask.geometry)??(platePaper.set(spec.mask.geometry,new Map()),platePaper.get(spec.mask.geometry))):
        (spec.plateHeights??(spec.plateHeights=new Map()));
      if(store.has(sample.id))return store.get(sample.id);
      const [x,,z]=coord(sample.x,sample.y,0),x0=x+plaque.min.x,x1=x+plaque.max.x,
        z0=z+plaque.min.z,z1=z+plaque.max.z;
      const axes=[[0,x0,1],[0,x1,-1],[2,z0,1],[2,z1,-1]];
      let lo=Infinity,hi=-Infinity;
      function examine(a,b,c){
        if(Math.max(a[0],b[0],c[0])<x0||Math.min(a[0],b[0],c[0])>x1||
          Math.max(a[2],b[2],c[2])<z0||Math.min(a[2],b[2],c[2])>z1)return;
        let v=[a,b,c];
        // Restrict each real triangle to the conservative rectangular
        // footprint before taking its upper/lower supporting point.
        for(const [axis,edge,sign] of axes){
          if(!v.length)return;
          const out=[];let p=v.at(-1),d=sign*(p[axis]-edge);
          for(const q of v){
            const e=sign*(q[axis]-edge);
            if((d<0)!==(e<0)){
              const k=d/(d-e);
              out.push([lerp(p[0],q[0],k),lerp(p[1],q[1],k),lerp(p[2],q[2],k)]);
            }
            if(e>=0)out.push(q);
            p=q;d=e;
          }
          v=out;
        }
        for(const q of v){
          const dx=q[0]-x,dz=q[2]-z;
          lo=Math.min(lo,q[1]-lower[0]*dx-lower[1]*dz);
          hi=Math.max(hi,q[1]-upper[0]*dx-upper[1]*dz);
        }
      }
      for(const f of stationMountFaces(spec,sample)){
        for(let j=0;j<f.length;j+=14){
          if(f[j+11]<x0||f[j+10]>x1||f[j+13]<z0||f[j+12]>z1)continue;
          examine(f.subarray(j,j+3),f.subarray(j+3,j+6),f.subarray(j+6,j+9));
        }
      }
      if(paper){
        // Both copies use this exact same changing sleeve mesh; all its
        // positions are already local to their own translated specimen.
        const p=spec.mask.geometry.attributes.position?.array;
        if(p)for(let j=0;j<p.length;j+=9){
          if(Math.max(p[j],p[j+3],p[j+6])<x0||Math.min(p[j],p[j+3],p[j+6])>x1||
            Math.max(p[j+2],p[j+5],p[j+8])<z0||Math.min(p[j+2],p[j+5],p[j+8])>z1)continue;
          examine(p.subarray(j,j+3),p.subarray(j+3,j+6),p.subarray(j+6,j+9));
        }
      }
      const result=[lo,hi];store.set(sample.id,result);return result;
    }
    function putMarker(sample,r,different,inspection){
      const m=markers[sample.id],p=different&&sample.id==='B'?second:first;
      if(m.g.parent!==p.g)p.g.add(m.g);
      const n=r.mask,dist=sample.x*n.normal.x+sample.y*n.normal.y-n.offset,
        d=Math.abs(dist),nominal=d<n.halfWidth;
      // Both flat badges have a real footprint. A centre outside the strip
      // can still have half its rim and letter within the opaque paper.
      const radius=(BADGE_RADIUS+BADGE_CLEAR)/SCALE,overlaps=!inspection&&d<n.halfWidth+radius,
        sheet=MASK_GAP+MASK_THICK,raised=overlaps?sheet:0,
        leaf=blade(sample.x,sample.y),under=leaf-thickness(sample.x,sample.y);
      let y=leaf+.092+raised,lowerY=under-.074-raised;
      // These are small diagram tags, not fasteners driven into the leaf.
      // A tag centred on the sleeve has no edge post. Seat it against
      // the true sleeve/leaf envelope even when its rim straddles the edge.
      // The outside tag keeps its existing supported bridge and smooth blend.
      const fit=inspection||(overlaps&&nominal)?1:bound((Math.abs(d-n.halfWidth)-radius)/.041,0,1);
      const upper=fit>0?platePlane(sample,false):[0,0],lower=fit>0?platePlane(sample,true):[0,0],
        blend=fit*fit*(3-2*fit);
      if(fit>0){
        const [lo,hi]=plateHeights(p,sample,!inspection&&nominal,upper,lower),ε=.0015;
        if(Number.isFinite(hi))y+=blend*(hi-plaque.min.y+ε-y);
        if(Number.isFinite(lo))lowerY+=blend*(lo-plaque.max.y-ε-lowerY);
      }
      // Apply only a vertical shear to the two schematic surfaces, so the
      // marked x/z point and the overall stencil footprint never migrate.
      setPlatePlane(m.upperPlate,upper[0]*blend,upper[1]*blend);
      setPlatePlane(m.lowerPlate,lower[0]*blend,lower[1]*blend);
      place(m.g,coord(sample.x,sample.y,y));
      m.back.position.y=lowerY-y;
      // With the sleeve removed, park each real tag beside its own stained
      // tissue, not on it. The sample/record anchor and dye stay exactly put.
      if(inspection&&(sample.signal==='detected'||sample.signal==='not-detected')){
        const dx=sample.id==='A'?-1:1,
          beside={id:sample.id+'-assay-tag',x:sample.x+dx/SCALE,y:sample.y},
          up=platePlane(beside,false),down=platePlane(beside,true),
          [lo,hi]=plateHeights(p,beside,false,up,down);
        if(Number.isFinite(lo)&&Number.isFinite(hi)){
          setPlatePlane(m.upperPlate,up[0],up[1]);
          setPlatePlane(m.lowerPlate,down[0],down[1]);
          m.upperPlate.matrix.setPosition(dx,hi-plaque.min.y+.0015-y,0);
          m.lowerPlate.matrix.setPosition(dx,lo-plaque.max.y-.0015-lowerY,0);
        }
      }
      const hasPost=overlaps&&!nominal;
      m.upPost.visible=m.downPost.visible=hasPost;
      if(hasPost){
        // The badge may overhang the paper but its tiny shaft must not hang
        // in air or punch through the sleeve. Move just the shaft's foot to
        // the bare side and seat it on the actual leaf/rib geometry.
        const shift=Math.sign(dist)*Math.max(0,(BADGE_POST_RADIUS+BADGE_CLEAR)/SCALE-(d-n.halfWidth)),
          dx=shift*n.normal.x,dy=shift*n.normal.y,sx=sample.x+dx,sy=sample.y+dy;
        if(!m.mount||m.mount.p!==p||m.mount.x!==sx||m.mount.y!==sy)
          m.mount={p,x:sx,y:sy,contact:mountSurface(p,sample,sx,sy)};
        const [up,down]=m.mount.contact;
        const seat=(post,contact,edge,host,inset)=>{
          if(contact===null){post.visible=false;return;}
          const a=contact+inset;
          post.position.set(dx*SCALE,(a+edge)*.5-host,-dy*SCALE);
          post.scale.y=Math.max(.002,Math.abs(a-edge));
        };
        seat(m.upPost,up,y-.020,y,-.001);
        seat(m.downPost,down,lowerY+.020,lowerY,.001);
      }
      const signal=r.state.revealed===true?sample.signal:'hidden';
      m.g.userData.x=sample.x;m.g.userData.y=sample.y;m.g.userData.specimenId=sample.specimenId;
      m.g.userData.signal=signal;
      putDye(m,p,sample,signal,n,dist,inspection);
    }

    // The apparatus is renderer-independent. The host supplies a validated
    // Core result and decides whether its own real frame was presented.
    let retired=false,solution=null,inspecting=false;
    function applySolution(result,inspectAssay=false){
      if(retired||!result?.ok||!result.state||!result.mask||!Array.isArray(result.samples)||result.samples.length!==2)return false;
      const different=result.state.mode==='different';
      first.g.position.z=different?-LEAF_Z:0;
      second.g.visible=different;second.g.position.z=LEAF_Z; railsDouble.visible=different;frame.visible=!different;
      first.g.userData.specimenId=different?'leaf-A':'leaf-1';second.g.userData.specimenId='leaf-B';
      const inspection=result.state.revealed&&inspectAssay===true;
      setMask(result.mask);
      // Preserve the original specimen, mask positions and exposure model.
      // In inspection only, the teacher has removed both faces of the sleeve.
      first.mask.visible=second.mask.visible=!inspection;
      for(const s of result.samples) if(Object.hasOwn(markers,s.id))putMarker(s,result,different,inspection);
      solution=result;inspecting=inspection;
      return true;
    }
    function targetIntact(o){
      if(o===first.mask||o===second.mask)
        return o.geometry===maskGeom&&sameGeometry(maskGeom)&&sameMaterial(o.material,originalMaskMaterial);
      for(const m of Object.values(markers)){
        const i=m.faces.indexOf(o);
        if(i>=0)return o.geometry===m.authoredFaces[i]&&sameGeometry(o.geometry)&&sameMaterial(o.material,originalDyeMaterial);
      }
      return true;
    }
    function targetsIntact(){
      if(retired||!solution||!first.g.visible||second.g.visible!==(solution.state.mode==='different'))return false;
      for(const spec of [first,second]){
        if(spec.mask.parent!==spec.g||spec.mask.visible===inspecting||!targetIntact(spec.mask))return false;
      }
      for(const sample of solution.samples){
        const m=markers[sample.id],spec=solution.state.mode==='different'&&sample.id==='B'?second:first,
          intended=solution.state.revealed&&(sample.signal==='detected'||inspecting&&sample.signal==='not-detected');
        if(m.dye.parent!==spec.g||m.g.parent!==spec.g||m.g.userData.specimenId!==sample.specimenId||
          m.g.userData.signal!==sample.signal||m.dye.visible!==intended||
          m.faces.some(o=>o.parent!==m.dye||!o.visible||!targetIntact(o)))return false;
      }
      return true;
    }
    function markerWorld(id){
      if(retired||!solution||!Object.hasOwn(markers,id))return null;
      return markers[id].g.localToWorld(new T.Vector3(0,.025,0));
    }
    // Use a real camera ray in the host world. The top-only gate is relative
    // to this apparatus, not the room axes of a translated/rotated mount.
    // Scene-wide external occlusion and draw authority belong to the host.
    function pickShadeRay(raycaster,{topOnly=false}={}){
      if(retired||!solution||!raycaster?.ray||typeof raycaster.intersectObjects!=='function')return null;
      rig.updateWorldMatrix(true,true);
      if(topOnly){
        const localDirection=raycaster.ray.direction.clone().transformDirection(rig.matrixWorld.clone().invert());
        if(localDirection.y>-.98)return null;
      }
      const meshes=[];
      rig.traverseVisible(o=>{if(o.isMesh)meshes.push(o);});
      const hit=raycaster.intersectObjects(meshes,false)[0],cover=hit?.object;
      return cover&&(cover===first.mask||cover===second.mask)?
        {cover,point:hit.point.clone(),specimenId:cover.parent.userData.specimenId}:null;
    }
    function dispose(){
      if(retired)return;retired=true;solution=null;
      if(maskGeom!==blank)maskGeom.dispose();
      gridPanels=gridPanelsReady=null;
      for(const m of Object.values(markers))for(const g of m.authoredFaces)if(g!==blank)g.dispose();
      for(const asset of bag)asset.dispose?.();bag.clear();boxes.clear();
      rig.removeFromParent();
    }
    return Object.freeze({root:rig,applySolution,markerWorld,pickShadeRay,targetIntact,targetsIntact,dispose,
      get solution(){return solution;},get inspection(){return inspecting;},get disposed(){return retired;}});
  }

  function createLeafStage(canvas,options={}){
    const T=options.THREE||root.THREE;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}catch(e){options.onError?.(e);return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
    const doc=canvas.ownerDocument||root.document;
    const scene=new T.Scene();scene.name='light-leaf-scene';scene.background=new T.Color(0xf5faef);
    const cam=new T.OrthographicCamera(-10,10,7,-7,.1,150);cam.name='light-leaf-view';
    scene.add(new T.HemisphereLight(0xfff9ea,0xe0ead0,1.87));
    for(const [c,q,x,y,z] of [[0xfff3d4,2.56,-5,10,7],[0xe1f8ff,1.22,8,7,-6],[0xdeefd5,.48,-2,-7,4]]){
      const l=new T.DirectionalLight(c,q);l.position.set(x,y,z);scene.add(l);
    }
    const apparatus=buildApparatus(T,{parent:scene,document:doc});
    if(!apparatus){renderer.dispose?.();return null;}
    const shadowAssets=new Set();
    let shadow;
    const bitmap=doc?.createElement?.('canvas');
    if(bitmap){
      bitmap.width=bitmap.height=128;
      const c=bitmap.getContext('2d');
      if(c?.createRadialGradient){
        const gd=c.createRadialGradient(64,64,4,64,64,63);
        gd.addColorStop(0,'rgba(54,78,45,.21)');gd.addColorStop(.68,'rgba(55,72,47,.11)');gd.addColorStop(1,'rgba(55,72,47,0)');
        c.fillStyle=gd;c.fillRect(0,0,128,128);
        const glow=new T.CanvasTexture(bitmap);glow.colorSpace=T.SRGBColorSpace;shadowAssets.add(glow);
        const m=new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,toneMapped:false});shadowAssets.add(m);
        const geometry=new T.PlaneGeometry(13.6,10.5);shadowAssets.add(geometry);
        shadow=new T.Mesh(geometry,m);shadow.name='light-leaf-contact-shadow';shadow.position.set(0,-.134,0);scene.add(shadow);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;
      }
    }
    const corners={same:[],different:[]};
    for(const pose of ['same','different'])for(const x of [-6.2,6.2])for(const y of [-.131,1.93])for(const z of (pose==='same'?[-2.46,2.46]:[-5.03,5.03])){
      corners[pose].push(new T.Vector3(x,y,z));
    }
    const target=new T.Vector3(0,.92,0);
    let sizes=null,dead=false,lost=false,ready=false,presented=null;
    const state={ready:false,contextLost:false,draws:0,mode:'same'};
    function fit(r,obj,different){
      const a=phase(fin(obj.yaw,FRONT_VIEW.yaw)),e=phase(fin(obj.pitch,FRONT_VIEW.pitch)),radial=Math.cos(e);
      const position=new T.Vector3(Math.sin(a)*radial,Math.sin(e),Math.cos(a)*radial);
      cam.position.copy(target).addScaledVector(position,46);
      cam.up.set(-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e));cam.lookAt(target);cam.updateMatrixWorld(true);
      if(shadow){
        shadow.visible=cam.position.y>target.y-.21;shadow.scale.y=different?1:.56;
      }
      let x=0,y=0;
      for(const p of corners[different?'different':'same']){
        const q=p.clone().applyMatrix4(cam.matrixWorldInverse);x=Math.max(x,Math.abs(q.x));y=Math.max(y,Math.abs(q.y));
      }
      const asp=r.width/r.height, zoom=bound(fin(obj.zoom,1),.75,obj.allowCrop===true?1.6:1),
        h=Math.max((x+.35)/asp,y+.28)*1.027/zoom;
      cam.left=-h*asp;cam.right=h*asp;cam.top=h;cam.bottom=-h;cam.updateProjectionMatrix();
      const dpi=bound(fin(root.devicePixelRatio,1),1,1.75);
      if(!sizes||sizes[0]!==r.width||sizes[1]!==r.height||sizes[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(r.width,r.height,false);sizes=[r.width,r.height,dpi];
      }
    }
    const measurable=r=>r.width>=30&&r.height>=30;
    const sameRect=(a,b)=>a&&b&&['left','top','width','height'].every(k=>a[k]===b[k]);
    function surface(){
      const r=canvas.getBoundingClientRect(),gl=renderer.getContext?.();
      if(dead||canvas.hidden||doc?.hidden||!sizes||!r||!measurable(r)||
        !['left','top','width','height'].every(k=>Number.isFinite(r[k]))||
        sizes[0]!==r.width||sizes[1]!==r.height||sizes[2]!==bound(fin(root.devicePixelRatio,1),1,1.75)||
        renderer.domElement!==canvas||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
        renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()!==false)return null;
      const w=Math.floor(r.width*sizes[2]),h=Math.floor(r.height*sizes[2]);
      return gl.drawingBufferWidth===w&&gl.drawingBufferHeight===h&&canvas.width===w&&canvas.height===h?{gl,rect:r}:null;
    }
    function waitForFrame(){ready=false;state.ready=false;presented=null;sizes=null;return null;}
    function hasLostContext(){return lost||renderer.getContext?.()?.isContextLost?.()===true;}
    const inkKey=m=>[m.version,m.visible,m.colorWrite,m.depthWrite,m.depthTest,m.transparent,m.opacity,m.side,
      m.wireframe,m.alphaTest,m.map?.version].join('|');
    const triangles=g=>g.index?.count??g.attributes.position?.count??0;
    function part(o){
      const g=o.geometry,m=o.material,n=triangles(g),range=g.drawRange;
      return {geometry:g,material:m,materialKey:inkKey(m),world:o.matrixWorld.clone(),total:n,start:range.start,count:range.count,
        vertices:g.attributes.position?.version,indices:g.index?.version,colors:g.attributes.color?.version};
    }
    function samePart(p,o){
      const g=o.geometry,m=o.material;
      return p&&g===p.geometry&&m===p.material&&inkKey(m)===p.materialKey&&p.world.equals(o.matrixWorld)&&
        p.total===triangles(g)&&p.start===g.drawRange.start&&p.count===g.drawRange.count&&
        p.vertices===g.attributes.position?.version&&p.indices===g.index?.version&&p.colors===g.attributes.color?.version;
    }
    function sameCamera(f){
      return cam.matrixWorld.equals(f.eye.matrixWorld)&&cam.matrixWorldInverse.equals(f.eye.matrixWorldInverse)&&
        cam.projectionMatrix.equals(f.eye.projectionMatrix)&&cam.layers.mask===f.eye.layers.mask;
    }
    function sameModel(f){
      if(!sameCamera(f)||apparatus.solution!==f.solution||apparatus.inspection!==f.inspection||!apparatus.targetsIntact())return false;
      let n=0,ok=true;
      scene.traverseVisible(o=>{
        if(!o.isMesh||!cam.layers.test(o.layers))return;
        n++;if(!samePart(f.parts.get(o),o))ok=false;
      });
      return ok&&n===f.parts.size;
    }
    function drawModel(frame){
      const direct=renderer.renderBufferDirect;
      if(typeof direct!=='function'||!apparatus.targetsIntact())return null;
      const f={eye:cam.clone(),solution:apparatus.solution,inspection:apparatus.inspection,
        parts:new Map(),required:new Set(),shown:false,open:false,invalid:false},
        frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      scene.traverseVisible(o=>{
        if(!o.isMesh||!cam.layers.test(o.layers))return;
        const p=part(o),m=p.material;
        f.parts.set(o,p);
        // An entirely out-of-leaf shade can legitimately have no geometry.
        // Cropping and front/back occlusion are also ordinary camera states.
        // Only nonempty, in-frame original meshes owe a complete color draw.
        if(p.total===0||o.frustumCulled&&!frustum.intersectsObject(o))return;
        if(!Number.isSafeInteger(p.total)||p.total%3||p.start!==0||p.count<p.total||
          Array.isArray(m)||m.visible!==true||m.colorWrite!==true||!(m.opacity>0)||m.wireframe)f.invalid=true;
        f.required.add(o);
      });
      if(f.invalid)return null;
      const priorBefore=scene.onBeforeRender,priorAfter=scene.onAfterRender;
      scene.onBeforeRender=function(r,s,c,target){
        if(f.open||f.shown||r!==renderer||s!==scene||c!==cam||target!==null||!sameModel(f))f.invalid=true;
        f.open=true;priorBefore?.call(this,r,s,c,target);
      };
      scene.onAfterRender=function(r,s,c,...rest){
        f.shown=f.open&&r===renderer&&s===scene&&c===cam&&sameModel(f);f.open=false;
        priorAfter?.call(this,r,s,c,...rest);
      };
      renderer.renderBufferDirect=function(eye,actual,g,m,o,group){
        const p=f.parts.get(o),before=renderer.info?.render?.triangles;
        // An actual draw of the original whole mask, leaf face or stain is
        // different from a callback, a positive unrelated draw, a partial
        // range, or a depth-only color mask. The pinned scene uses one
        // material and its complete triangle geometry for each mesh.
        const valid=f.open&&this===renderer&&eye===cam&&actual===scene&&p&&sameCamera(f)&&
          renderer.getRenderTarget?.()===null&&g===p.geometry&&m===p.material&&samePart(p,o)&&apparatus.targetIntact(o)&&group===null&&
          (p.total===0||p.start===0&&p.count>=p.total&&m.visible===true&&m.colorWrite===true&&m.opacity>0&&!m.wireframe)&&
          renderer.info?.render?.frame===frame+1&&Number.isSafeInteger(before);
        const value=direct.apply(this,arguments);
        if(!valid||renderer.info?.render?.triangles-before!==p.total/3)f.invalid=true;
        else f.required.delete(o);
        return value;
      };
      try{renderer.render(scene,cam);}finally{
        scene.onBeforeRender=priorBefore;scene.onAfterRender=priorAfter;renderer.renderBufferDirect=direct;
      }
      return f.shown&&!f.invalid&&!f.required.size&&sameModel(f)?f:null;
    }
    function hasPresented(){
      if(!ready||dead||hasLostContext()||!presented){waitForFrame();return false;}
      const now=surface(),p=presented,info=renderer.info?.render;
      scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
      if(!now||now.gl!==p.gl||!sameRect(now.rect,p.rect)||info?.frame!==p.frame||
        !(info.triangles>0)||!sameModel(p.model)){waitForFrame();return false;}
      return true;
    }
    function render(result,camera={}){
      if(dead||hasLostContext()){waitForFrame();return false;}
      ready=false;state.ready=false;presented=null;
      if(!result?.ok||!result.state||!result.mask||!Array.isArray(result.samples)||result.samples.length!==2)return false;
      const r=canvas.getBoundingClientRect();if(!measurable(r))return waitForFrame();
      const different=result.state.mode==='different';
      fit(r,camera,different);
      const before=surface();
      if(!before)return waitForFrame();
      if(!apparatus.applySolution(result,camera.inspectAssay===true))return false;
      scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
      const submitted=renderer.info?.render?.frame;
      if(!Number.isSafeInteger(submitted)||submitted<0||submitted===Number.MAX_SAFE_INTEGER)return waitForFrame();
      const model=drawModel(submitted),after=surface(),info=renderer.info?.render;
      if(hasLostContext()){waitForFrame();return false;}
      if(!model||!after||after.gl!==before.gl||!sameRect(after.rect,before.rect)||
        info?.frame!==submitted+1||!(info.triangles>0))return waitForFrame();
      presented={...after,frame:info.frame,model};
      ready=true;state.contextLost=false;state.ready=true;state.draws++;state.mode=result.state.mode;
      return true;
    }
    function project(id){
      if(!hasPresented())return null;
      const r=canvas.getBoundingClientRect();if(r.width<30||r.height<30)return null;
      const p=apparatus.markerWorld(id);if(!p)return null;
      const point=p.project(cam);
      return{x:r.left+r.width*(1+point.x)*.5,y:r.top+r.height*(1-point.y)*.5,visible:Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<=1};
    }
    const maskRay=new T.Raycaster(),maskUV=new T.Vector2();
    function shadeHit(x,y,topOnly){
      if(!hasPresented())return null;
      const r=canvas.getBoundingClientRect();
      if(!(r.width>=30&&r.height>=30&&sizes&&r.width===sizes[0]&&r.height===sizes[1]&&
        x>=r.left&&y>=r.top&&x<r.left+r.width&&y<r.top+r.height))return null;
      maskRay.setFromCamera(maskUV.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),cam);
      if(topOnly&&maskRay.ray.direction.y>-.98)return null;
      const hit=apparatus.pickShadeRay(maskRay,{topOnly});
      return hit?{cover:hit.cover,r}:null;
    }
    // A tap can lift the exposed paper from any angle, but never through
    // specimen tissue or a stand. Sliding still needs the calibrated top view.
    function pickShade(x,y){return shadeHit(x,y,false)?.cover.parent.userData.specimenId??null;}
    function beginMaskDrag(x,y){
      const hit=shadeHit(x,y,true);if(!hit)return null;
      const {cover,r}=hit,n=cover.userData.normal,k=cover.userData.offset;
      // Constant camera map for this captured movement. Use the scene's
      // sample-space coordinate (model y maps to negative world z).
      const frame=cam.matrixWorld.elements,rx=frame[0]*n.x-frame[2]*n.y,
        ry=frame[4]*n.x-frame[6]*n.y,
        sx=rx*(cam.right-cam.left)/r.width/SCALE,
        sy=-ry*(cam.top-cam.bottom)/r.height/SCALE;
      const move=(clientX,clientY)=>k+(clientX-x)*sx+(clientY-y)*sy;
      move.specimenId=cover.parent.userData.specimenId;return move;
    }
    const onLost=e=>{e.preventDefault?.();waitForFrame();lost=true;state.contextLost=true;};
    const onRestored=()=>{waitForFrame();lost=false;state.contextLost=false;};
    canvas.addEventListener?.('webglcontextlost',onLost);canvas.addEventListener?.('webglcontextrestored',onRestored);
    function dispose(){
      if(dead)return;dead=true;waitForFrame();
      canvas.removeEventListener?.('webglcontextlost',onLost);canvas.removeEventListener?.('webglcontextrestored',onRestored);
      apparatus.dispose();for(const asset of shadowAssets)asset.dispose?.();shadowAssets.clear();renderer.dispose?.();
    }
    return Object.freeze({render,project,beginMaskDrag,pickShade,hasPresented,hasLostContext,dispose,get stageState(){return Object.freeze({...state});}});
  }
  return Object.freeze({createLeafStage,buildApparatus,FRONT_VIEW,SCALE});
});
