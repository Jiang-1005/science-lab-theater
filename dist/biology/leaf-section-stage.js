/* A finite, virtual cross-section of one stylised terrestrial dicot leaf.
 * World X is blade length, Z is Core's cross-blade coordinate and Y is
 * anatomical top. Only the local section enlarges thickness. This is not a micrograph,
 * species identification, a transpiration measurement, or a paper-slicing guide. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LeafSectionStage = api;
})(globalThis, function (root) {
  'use strict';

  const WIDTH = 4.75, LENGTH = 8.28, YS = 2.04, LOCAL_LENGTH = 4.28;
  const WHOLE_STEPS=53, RIM_DZ=2*WIDTH/WHOLE_STEPS, RIM_SLOPE=RIM_DZ/halfLength(WIDTH-RIM_DZ), GUARD_REACH=.512;
  const PI = Math.PI, TAU = 2 * PI;
  // Paired stations of the actual longitudinal mesh: center, near both
  // cut ends and progressively in between. Never point through hidden tissue.
  const VESSEL_STEPS=43,VESSEL_SIDES=20, vesselChecks=[21,1,3,10,17,14].flatMap(i=>{
    const x=LOCAL_LENGTH*(1-2*i/VESSEL_STEPS);
    return [-x,x];
  });
  // Mesh vertices are Float32 across |z| <= 4.75, where one step can be 2^-21.
  // Keep four such steps for a drawable slit and its direction cue. Smaller
  // exact openings still contribute to the Core's relative model, not to a
  // visual arrow through geometry which has rounded back into a solid.
  const MIN_RENDERED_OPENING=2**-19,VAPOR_CUE_OUTSET=.31;
  const defaults = Object.freeze({azimuth: 348, elevation: 21, zoom: 1});
  const finite = (n, d) => Number.isFinite(n) ? n : d;
  const cap = (n, a, b) => Math.max(a, Math.min(b, n));
  const range = (a,b,n) => Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  const fuzz = (i,j=5) => {
    const m = Math.imul(i+51,0x45d9f3b) ^ Math.imul(j+19,0x7f4a7c15);
    return ((m ^ (m >>> 17)) >>> 0)/4294967295;
  };
  const layerColors = {
    'cuticle': '#add66d', 'upper-epidermis': '#bbce79', 'palisade': '#5a963a',
    'spongy': '#8ab55b', 'lower-epidermis': '#b0cd95', 'lower-cuticle': '#b6d5a0',
    'air-spaces': '#678979', 'stoma': '#25806b', 'guard-cells': '#25806b',
    'midrib': '#8b8f53', 'xylem': '#397d91', 'phloem': '#b7764d'
  };
  function halfLength(z,max=LENGTH) {
    const v = Math.max(0, 1 - (Math.abs(z)/WIDTH)**1.25);
    return Math.min(max, LENGTH*Math.sqrt(v));
  }
  // A leaf blade needs a different thickness scale from a teaching section.
  // Away from the midrib, aim for ~0.7% of blade length (order of magnitude
  // from Table 1, doi:10.1111/pce.12466). Pore symbols remain enlarged.
  const BLADE_SCALE=1/32, WINDOW_LIFT=.016;
  function heightAt(x,z,yn,whole=false) {
    const u = x/LENGTH, v = z/WIDTH,
      rim=cap((1-u*u-Math.abs(v)**1.25)*6.2,0,1),
      taper=(1-.24*v*v-.39*Math.abs(u)**2.57+.11*Math.exp(-v*v*52))*(.24+.76*Math.sqrt(rim)),
      camber = .165*Math.sin(u*PI)-.275*v*v+.055*Math.sin(2.15*x+.40*z)*v*v;
    if(!whole)return camber + yn*YS*taper;
    // Only thin the tissue around its curved centre. The petiole continues
    // into a raised midrib, narrowing towards the distal tip.
    const rib=.092*(1-u)*Math.exp(-((z/.36)**2));
    return camber-.24*v*v+.12*Math.max(0,u)**3 + yn*(YS*taper*BLADE_SCALE+rib);
  }
  function create(canvas) {
    // render chooses the active model before building either cached body.
    // Skin, pores, window, directions, projected anchors and fit share it.
    const height=(x,z,yn)=>heightAt(x,z,yn,mode==='whole');
    const guardOffset=d=>mode==='whole'?d*.18:d;
    const T = root.THREE, O = root.BuoyancyOrbit;
    if (!T || !O || !canvas || !root.document?.createElement) return null;
    let renderer;
    try { renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'}); }
    catch (_) { return null; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.setClearColor(0xf0f6ec,0);
    if (renderer.shadowMap) renderer.shadowMap.enabled=false;
    const oldBG = canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 32%,#fffdf1 0%,#eff6ea 61%,#dae9de 100%)';

    const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.05,160);
    const resources = new Set(), staticGeo = t => { resources.add(t); return t; };
    const p = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
    const add = (g,o,x=0,y=0,z=0) => { g.add(o); o.position.set(x,y,z); return o; };
    const group = (g,n) => {const o=add(g,new T.Group());o.name=n;return o;};
    const mesh = (g,n,geo,mat,x=0,y=0,z=0) => {const o=add(g,new T.Mesh(geo,mat),x,y,z);o.name=n;return o;};
    const flat=(color,more={})=>staticGeo(new T.MeshBasicMaterial({color,...more}));
    const matte=(color,more={})=>staticGeo(new T.MeshPhongMaterial({
      color,side:T.DoubleSide,shininess:25,specular:'#6c8d66',...more
    }));
    const lineMat=(color,more={})=>staticGeo(new T.LineBasicMaterial({color,...more}));
    function addLight(obj,xyz) { if(xyz)obj.position.set(...xyz);scene.add(obj); }
    addLight(new T.HemisphereLight(0xf9fff1,0xa8bd9d,1.75));
    addLight(new T.DirectionalLight(0xfff4d7,1.40),[-6,10,9]);
    addLight(new T.DirectionalLight(0xedfbff,.73),[4,5,-8]);
    addLight(new T.DirectionalLight(0xdff4e1,.48),[5,-8,5]);

    const blade=group(scene,'leaf-section-model'), whole=group(blade,'whole-blade-model'), sample=group(blade,'cut-sample-model'),
      windowMark=group(whole,'cut-window'), models={whole,sample}, physical=group(whole,'whole-body'),
      cut=group(sample,'sample-body'), vapors=group(scene,'leaf-vapor-cues'), hud=group(scene,'leaf-selection-hud');
    // Geometry ownership is per wet/dry/display batch, not per animation frame.
    const pools={whole:new Set(),sample:new Set(),window:new Set()};
    const unit=staticGeo(new T.SphereGeometry(1,14,9).rotateZ(.079).rotateX(.061));
    const torus=staticGeo(new T.TorusGeometry(.065,.010,6,21).rotateX(PI*.5));
    const head=staticGeo(new T.ConeGeometry(.055,.14,12));
    const rod=staticGeo(new T.CylinderGeometry(.014,.014,1,8));
    function epidermalPrint(lower) {
      const board=root.document.createElement('canvas');board.width=512;board.height=128;
      const c=board.getContext('2d'),w=board.width,h=board.height;
      c.fillStyle=lower?'#eef2dc':'#f2f3dd';c.fillRect(0,0,w,h);
      for(let i=-1;i<=8;i++){
        const x=i*w/8+.2*Math.sin(i*7), r=w/8;
        c.save();c.scale(1,h/98);
        c.beginPath();
        c.moveTo(x+r*.06,14);
        c.bezierCurveTo(x+r*.18,2,x+r*.66,3+(i%2)*8,x+r*.91,17);
        c.bezierCurveTo(x+r,31,x+r*1.00,57,x+r*.95,72);
        c.bezierCurveTo(x+r*.83,98,x+r*.23,98,x+r*.05,80);
        c.bezierCurveTo(x-6,67,x-6,34,x+r*.06,14);
        c.closePath();
        c.fillStyle=i%3===0?'#d7e7aa':i%2?'#edf1c7':'#e1ebba';c.fill();
        c.strokeStyle=lower?'#8ba583':'#a1ad71';c.lineWidth=3.4;c.stroke();
        c.fillStyle='rgba(255,255,246,.65)';c.fillRect(x+r*.28,18,r*.40,3);c.restore();
      }
      const t=staticGeo(new T.CanvasTexture(board));t.colorSpace=T.SRGBColorSpace;
      t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;return t;
    }
    const petiole=matte('#789b54'), vMain=matte('#b3ca80',{shininess:37}),
      vSide=matte('#9dbb70'), vFine=matte('#94b575'),
      vUnder=matte('#759960'), leafEdge=matte('#81a359',{vertexColors:true}), upperM=matte('#649842',{shininess:26,specular:'#354b27',vertexColors:true}),
      lowerM=matte('#92b67c',{shininess:24,specular:'#415635',vertexColors:true}),
      upperCut=matte('#bce280',{shininess:75,specular:'#b5d795',vertexColors:true}),
      upperEpi=matte('#bdcf78',{vertexColors:true}),
      lowerEpi=matte('#aec88b',{vertexColors:true}),
      upperEpiFace=matte('#c4d68b',{vertexColors:true,map:epidermalPrint(false)}),
      lowerEpiFace=matte('#bed5a5',{vertexColors:true,map:epidermalPrint(true)}),
      lowerCut=matte('#c5deb2',{shininess:61,vertexColors:true}),
      pCell=matte('#fffdf1'), sCell=matte('#fffdf0'), palisadeSectionMat=matte('#fffef3',{vertexColors:true}),
      palisadeGrainMat=matte('#fffef3',{vertexColors:true,shininess:22}),
      guardMat=matte('#2f997b',{shininess:42,specular:'#78bb98'}),
      guardAccent=matte('#7cc99b',{shininess:36}), 
      ribBackground=matte('#a5ba75',{vertexColors:true}),
      ribEnvelope=matte('#b5c999',{vertexColors:true,transparent:true,opacity:.19,depthWrite:false}),
      vessel={xylem:matte('#75aeb7',{vertexColors:true,transparent:true,opacity:.46,depthWrite:false}),phloem:matte('#dc9d72',{vertexColors:true,transparent:true,opacity:.46,depthWrite:false})},
      vesselDark={xylem:matte('#548a96'),phloem:matte('#b77258')},
      vesselLight={xylem:matte('#9cc6c1'),phloem:matte('#deaa76')},
      leafMark=matte('#e4ad51',{depthWrite:false,transparent:true,opacity:.93}),
      leafMarkArea=flat('#f4c96d',{transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide}),
      outTip=flat('#367d85'), outBody=flat('#68a4a2',{transparent:true,opacity:.80,depthWrite:false}),
      airMark=lineMat('#5b8b70',{transparent:true,depthWrite:false,opacity:.43}),
      selectionLine=lineMat('#416749',{transparent:true,depthTest:false,opacity:.59,depthWrite:false});
    const lowerLocator=staticGeo(leafMark.clone());lowerLocator.side=T.FrontSide;
    function clear(id,g) {
      g.traverse(n=>{if(n.isInstancedMesh)n.dispose();});
      g.clear();for(const a of pools[id])a.dispose();pools[id].clear();
    }
    function geom(id,pos,colors,uv) {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      if(pos.length){g.computeVertexNormals();g.computeBoundingSphere();}
      pools[id].add(g);
      return g;
    }

    function surfaceRows(z0,z1,count,holes,joins=[]) {
      const rows=range(z0,z1,count).concat(joins);
      for(const h of holes){
        const delta=h.halfGap;
        if(delta<MIN_RENDERED_OPENING||h.z+delta<z0||h.z-delta>z1)continue;
        for(let i=0;i<=14;i++)rows.push(cap(h.z+delta*Math.cos(PI*i/14),z0,z1));
      }
      return rows.sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>1e-10);
    }

    // Fit the complete transformed ellipsoid, not just its center, under the
    // curved skin of the model. All cells stay inside their own tissue band
    // even where the lamina narrows or thins dramatically next to the margin.
    function fitInTissue(row,lo,hi,maxX) {
      const [x,y,z,rx,ry,rz,ax,ay,tilt]=row,c=Math.cos(tilt),s=Math.sin(tilt);
      const dx=Math.hypot(rx*c,ry*s),dy=Math.hypot(rx*s,ry*c);
      if(Math.abs(x)+dx>halfLength(Math.abs(z)+rz,maxX)-.013)return null;
      let bottom=-Infinity,top=Infinity;
      for(const zz of range(z-rz,z+rz,4))for(const xx of range(x-dx,x+dx,4)){
        bottom=Math.max(bottom,height(xx,zz,lo));
        top=Math.min(top,height(xx,zz,hi));
      }
      const padding=.018*(mode==='whole'?BLADE_SCALE:1),room=(top-bottom)/2-padding;
      if(room<=.003)return null;
      const scale=Math.min(1,room/dy);
      if(scale<.36)return null;
      row[1]=cap(y,bottom+padding+dy*scale,top-padding-dy*scale);
      row[3]*=scale;row[4]*=scale;
      return row;
    }

    // A vascular cut keeps the complete leaf's fixed conduits. When its
    // plane crosses a tube, the cut cortex must have a real open notch
    // matching the actual outer tube, not a new little circular hole.
    const crossesPort=(v,z)=>z>v.z-v.r+1e-9&&z<v.z+v.r-1e-9;
    function vesselCutProfile(v,z){
      const paths=[];
      for(let j=0;j<VESSEL_SIDES;j++){
        const P=(x,k)=>{const a=vesselPoint(x,v,k,v.r).map(Math.fround);
          if(Math.abs(a[2]-z)<1e-8)a[2]=z;return a;},
          a=P(-LOCAL_LENGTH,j)[2],b=P(-LOCAL_LENGTH,j+1)[2];
        if(!(z>Math.min(a,b)&&z<=Math.max(a,b))||a===b)continue;
        const f=(z-a)/(b-a),at=(u,w)=>[u[0]+(w[0]-u[0])*f,u[1]+(w[1]-u[1])*f,z],line=[];
        for(let i=0;i<VESSEL_STEPS;i++){
          const x=-LOCAL_LENGTH+2*LOCAL_LENGTH*i/VESSEL_STEPS,
            next=-LOCAL_LENGTH+2*LOCAL_LENGTH*(i+1)/VESSEL_STEPS;
          const A=P(x,j),B=P(next,j),C=P(next,j+1),D=P(x,j+1);
          // The actual outer quad uses diagonal B-D, not an analytic
          // circular/longitudinal approximation.
          if(i===0)line.push(at(A,D));line.push(at(B,D),at(B,C));
        }
        paths.push(line);
      }
      paths.sort((a,b)=>a[0][1]-b[0][1]);
      if(paths.length!==2)throw Error('unresolved vascular slice');
      return {low:paths[0],high:paths[1]};
    }
    function cutHeight(line,x){
      for(let i=1;i<line.length;i++)if(line[i][0]>=x){
        const a=line[i-1],b=line[i],t=b[0]===a[0]?0:cap((x-a[0])/(b[0]-a[0]),0,1);
        return a[1]+(b[1]-a[1])*t;
      }
      return line[line.length-1][1];
    }
    function portNotch(poly,z){
      for(let i=0;i<poly.length;i++){
        const j=(i+1)%poly.length;
        if(poly[i][2]!==z||poly[j][2]!==z||Math.abs(poly[i][1]-poly[j][1])<1e-10)continue;
        const arc=[];for(let k=j;;k=(k+1)%poly.length){arc.push(poly[k]);if(k===i)break;}
        if(arc.some(v=>v[2]!==z))return arc;
      }
      throw Error('unresolved vascular end notch');
    }
    // Every interval of every row is separated at a real elliptical opening.
    // Top, bottom and the pore side walls are three-dimensional welded-by-
    // coordinate strips: nothing is hidden by a paint stroke or a screen mask.
    function makePlate(id,g,name,z0,z1,maxX,lo,hi,holes,material,skin='',capMaterial=null,capShared={},sharedRows=null,endPorts=[]) {
      if(!(z1-z0>1e-9))return null;
      const pos=[],expectedNormals=[],colors=[],uv=capMaterial?[]:null;
      const field = (x,z,y,lid) => {
        const n = .975 + .023*Math.sin(x*3.5+z*1.58) + .018*Math.sin(8.74*x - 10.1*z);
        if(skin==='whole')return n*(.87+.14*Math.cos(z/WIDTH*1.28))*(.84+.16*Math.abs(y))*(lid?1:.88);
        if(skin==='paper')return n*(.93+.09*Math.cos(x*18.4+.42*z));
        return n*(lid?1.04:.94);
      };
      // Each vertex is emitted in several triangles. The same analytic
      // normal was recomputed for every emission; compute it once here.
      function qv(x,z,y,lid=1,normal=0) {
        const c=field(x,z,y,lid), v=[x,height(x,z,y)+(id==='window'?WINDOW_LIFT:0),z,c,c*.999,c*(skin==='whole'?.949:1),y,0,0,0];
        if(normal){
          const h=.0012, dx=(height(x+h,z,y)-height(x-h,z,y))/(2*h),
            dz=(height(x,z+h,y)-height(x,z-h,y))/(2*h), n=normal/Math.hypot(dx,1,dz);
          v[7]=-dx*n;v[8]=n;v[9]=-dz*n;
        }
        return v;
      }
      function tri(a,b,c) {for(const k of [a,b,c]){
        pos.push(k[0],k[1],k[2]);colors.push(k[3],k[4],k[5]);
        if(uv)uv.push((k[0]+maxX)/4.2,(k[6]-lo)/Math.max(.001,hi-lo));
        expectedNormals.push(k[7],k[8],k[9]);
      }}
      function quad(a,b,c,d) {tri(a,b,d);tri(b,c,d);}
      const rows=sharedRows||surfaceRows(z0,z1,Math.max(7,Math.ceil((z1-z0)*11)),holes);
      // Match the exposed surface-layer cut faces to the real first and
      // last skin strips, including separate runs at each open stoma.
      // Independent resampling leaves a visible sliver of tissue or air.
      const topCutEdges=id==='sample'&&(name==='sample-cuticle'||name==='sample-upper-epidermis'||name==='sample-lower-epidermis'||name==='sample-lower-cuticle')?[[],[]]:null;
      function edge(z,h,sign) {
        return h.x+sign*h.long*Math.sqrt(Math.max(0,1-((z-h.z)/h.halfGap)**2));
      }
      function limits(z,s) {
        let out=[];
        const reach=halfLength(z,maxX);
        out.push(-reach);
        for(const a of s) if(a.halfGap>=MIN_RENDERED_OPENING)out.push(cap(edge(z,a,-1),-reach,reach),cap(edge(z,a,+1),-reach,reach));
        out.push(reach);
        return out;
      }
      function slab(zA,zB) {
        const mid=(zA+zB)*.5, h=holes.filter(h=>h.halfGap>=MIN_RENDERED_OPENING&&Math.abs(mid-h.z)<h.halfGap).sort((a,b)=>a.x-b.x),
          A=limits(zA,h),B=limits(zB,h);
        for(let k=0;k<A.length;k+=2){
          const n=Math.max(1,Math.ceil(Math.max(A[k+1]-A[k],B[k+1]-B[k])/.36)),a=range(A[k],A[k+1],n),b=range(B[k],B[k+1],n);
          if(topCutEdges){
            if(zA===rows[0])topCutEdges[0].push(a);
            if(zB===rows[rows.length-1])topCutEdges[1].push(b);
          }
          // Reuse adjacent quads' identical edge vertices only within this
          // strip. Do not share across changed cuts, openings or tissue.
          let aTop,bTop,aBottom,bBottom;
          if(!capShared.upper){aTop=qv(a[0],zA,hi,1,1);bTop=qv(b[0],zB,hi,1,1);}
          if(!capShared.lower){aBottom=qv(a[0],zA,lo,1,-1);bBottom=qv(b[0],zB,lo,1,-1);}
          for(let j=0;j<n;j++){
            if(!capShared.upper){
              const aNext=qv(a[j+1],zA,hi,1,1),bNext=qv(b[j+1],zB,hi,1,1);
              quad(aTop,bTop,bNext,aNext);aTop=aNext;bTop=bNext;
            }
            if(!capShared.lower){
              const aNext=qv(a[j+1],zA,lo,1,-1),bNext=qv(b[j+1],zB,lo,1,-1);
              // Reverse winding without changing the shared diagonal, so
              // the curved skin/cortex interface is the exact same surface.
              if(id==='sample'&&sharedRows)quad(aBottom,aNext,bNext,bBottom);
              else quad(aNext,bNext,bBottom,aBottom);
              aBottom=aNext;bBottom=bNext;
            }
          }
          for(const j of [k,k+1]){
            if(endPorts.length&&(j===0||j===A.length-1))continue;
            quad(qv(A[j],zA,lo,0),qv(B[j],zB,lo,0),qv(B[j],zB,hi,0),qv(A[j],zA,hi,0));
          }
        }
      }
      for(let i=0;i<rows.length-1;i++)if(rows[i+1]-rows[i]>1e-10)slab(rows[i],rows[i+1]);
      // This exposed tissue cut surrounds the mounted conduits. Do not
      // carry a flat tissue membrane across their open physical lumens.
      if(endPorts.length)for(const side of [-1,1]){
        const x=side*maxX,
          bottom=rows.map(z=>qv(x,z,lo,0)),top=[...rows].reverse().map(z=>qv(x,z,hi,0)),
          apertures=[],near=[],far=[];
        for(const v of endPorts){
          const partLow=crossesPort(v,z0),partHigh=crossesPort(v,z1),
            convert=([_,y,z])=>{const vtx=qv(x,z,v.y,0);vtx[1]=y;return vtx;},
            poly=vesselPortSlice(x,v);
          if(partLow&&partHigh)throw Error('vascular window narrower than one vessel');
          if(partLow||partHigh){
            const z=partLow?z0:z1;
            for(const v of poly)if(Math.abs(v[2]-z)<1e-8)v[2]=z;
            const arc=portNotch(zClip(poly,z,partLow?1:-1),z).map(convert),
              asc=arc[0][1]<arc[arc.length-1][1];
            if(asc===partLow)arc.reverse();
            (partLow?near:far).push(arc);
          }else apertures.push(poly.map(convert));
        }
        far.sort((a,b)=>a[0][1]-b[0][1]);near.sort((a,b)=>b[0][1]-a[0][1]);
        const rim=bottom.concat(...far,top,...near),
          yz=a=>a.map(v=>new T.Vector2(v[2],v[1])),
          faces=T.ShapeUtils.triangulateShape(yz(rim),apertures.map(yz)),
          vertices=rim.concat(...apertures);
        for(const face of faces){
          const [a,b,c]=face.map(i=>vertices[i]),
            f=Math.fround,outward=(f(b[1])-f(a[1]))*(f(c[2])-f(a[2]))-(f(b[2])-f(a[2]))*(f(c[1])-f(a[1]));
          if(side*outward>0)tri(a,b,c);else if(outward)tri(a,c,b);
        }
      }
      const hullVertices=pos.length/3;
      for(const [end,z] of (topCutEdges?[rows[0],rows[rows.length-1]]:[z0,z1]).entries()){
        // Preserve the original vessel, whole and locator meshes. The
        // sample surface plates use the adjacent skin's exact edge runs;
        // don't bridge a genuine opening with a second grid.
        const crossed=endPorts.filter(v=>crossesPort(v,z)).map(v=>vesselCutProfile(v,z));
        if(crossed.length){
          const L=halfLength(z,maxX),xs=[...range(-L,L,Math.max(1,Math.ceil(2*L/.30)))];
          for(const {low,high} of crossed)for(const [x] of low.concat(high))if(x>-L&&x<L)xs.push(x);
          xs.sort((a,b)=>a-b);
          const unique=xs.filter((x,i)=>!i||x-xs[i-1]>1e-8);
          crossed.sort((a,b)=>cutHeight(a.low,0)-cutHeight(b.low,0));
          const sections=unique.map(x=>{
            const edges=[qv(x,z,lo,0)];
            for(const {low,high} of crossed){
              for(const curve of [low,high]){const v=qv(x,z,lo,0);v[1]=cutHeight(curve,x);edges.push(v);}
            }
            edges.push(qv(x,z,hi,0));return edges;
          });
          for(let i=1;i<sections.length;i++){
            const A=sections[i-1],B=sections[i];
            for(let j=0;j<A.length;j+=2){
              if(end===0)quad(A[j],A[j+1],B[j+1],B[j]);
              else quad(A[j],B[j],B[j+1],A[j+1]);
            }
          }
          continue;
        }
        let strips=topCutEdges?.[end];
        if(!strips){
          const endpoints=limits(z,holes.filter(h=>Math.abs(z-h.z)<h.halfGap));
          strips=[];
          for(let k=0;k<endpoints.length;k+=2)
            strips.push(range(endpoints[k],endpoints[k+1],Math.max(1,Math.ceil((endpoints[k+1]-endpoints[k])/.30))));
        }
        for(const a of strips){
          if(topCutEdges&&a[a.length-1]===a[0])continue;
          for(let j=0;j<a.length-1;j++)quad(qv(a[j],z,lo,0),qv(a[j+1],z,lo,0),qv(a[j+1],z,hi,0),qv(a[j],z,hi,0));
        }
      }
      const geometry=geom(id,pos,colors,uv);
      const normals=geometry.getAttribute('normal');
      if(normals)for(let i=0;i<normals.count;i++){
        const n=i*3;
        if(expectedNormals[n+1]!==0)normals.setXYZ(i,expectedNormals[n],expectedNormals[n+1],expectedNormals[n+2]);
      }
      if(capMaterial){geometry.addGroup(0,hullVertices,0);geometry.addGroup(hullVertices,pos.length/3-hullVertices,1);}
      const node=mesh(g,name,geometry,capMaterial?[material,capMaterial]:material);
      node.userData={zMin:z0,zMax:z1,anatomicalMin:lo,anatomicalMax:hi,
        apertures:holes.filter(h=>h.halfGap>=MIN_RENDERED_OPENING).map(h=>h.id),physicalThickness:true};
      return node;
    }
    function curve(id,g,name,points,radius,material,res=28) {
      const path=new T.CatmullRomCurve3(points);
      const shape=new T.TubeGeometry(path,res,radius,7,false);
      pools[id].add(shape);return mesh(g,name,shape,material);
    }
    function line(id,g,name,points,style) {
      const geo=new T.BufferGeometry().setFromPoints(points);pools[id].add(geo);
      const o=add(g,new T.Line(geo,style));o.name=name;return o;
    }
    function ellipses(parent,name,rows,material,sharedGeo=unit) {
      const o=new T.InstancedMesh(sharedGeo,material,rows.length);
      const tr=new T.Object3D(),c=new T.Color();
      for(let i=0;i<rows.length;i++){
        const a=rows[i];
        tr.position.set(a[0],a[1],a[2]);tr.scale.set(a[3],a[4],a[5]);
        tr.rotation.set(a[6]||0,a[7]||0,a[8]||0);
        tr.updateMatrix();o.setMatrixAt(i,tr.matrix);
        if(a[9])o.setColorAt(i,c.set(a[9]));
      }
      o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;
      o.computeBoundingBox();o.computeBoundingSphere();
      o.name=name;parent.add(o);return o;
    }
    function pores(collection,gap,guardWidth) {
      return collection.map(({x:m,id},j)=>{
        const i=Number(id.slice(1))||j+1,z=m*WIDTH,
          x=([-1.32,.55,-1.53,1.36,-1.41,.64,-.51,1.21][i-1]||0),
          halfGap=gap * WIDTH *.5, y=height(x,z,-1);
        return {id,x,z,y,halfGap,guardWidth,long:.424,declared:m};
      });
    }
    function zClip(poly,bound,side) {
      const out=[];
      for(let i=0;i<poly.length;i++){
        const v=poly[i],w=poly[(i+1)%poly.length],a=side*(v[2]-bound),b=side*(w[2]-bound);
        if(a>=0)out.push(v);
        if((a<0&&b>0)||(a>0&&b<0)){
          const f=(bound-v[2])/(w[2]-v[2]);out.push([v[0]+f*(w[0]-v[0]),v[1]+f*(w[1]-v[1]),bound]);
        }
      }
      return out;
    }
    function sealGuardCut(points, edges, sign) {
      if(edges.size<3)return;
      const exits=new Map(), pending=new Set(edges.values());
      const add=(a,key,e)=>{if(!exits.has(key))exits.set(key,[]);exits.get(key).push([a,e]);};
      for(const e of pending){add(e.b,e.a.key,e);add(e.a,e.b.key,e);}
      while(pending.size){
        const first=pending.values().next().value,start=first.a.key,ring=[first.a];
        pending.delete(first);
        let v=first.b;
        while(v.key!==start){
          ring.push(v);const next=exits.get(v.key)?.find(([,e])=>pending.has(e));
          if(!next)break;
          pending.delete(next[1]);v=next[0];
        }
        if(v.key!==start||ring.length<3)continue;
        const contour=ring.map(v=>new T.Vector2(v.x,v.y));
        for(let [i,j,k] of T.ShapeUtils.triangulateShape(contour,[])){
          const a=ring[i],b=ring[j],c=ring[k],area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
          if(Math.abs(area)<1e-12)continue;
          if(area*sign<0)[j,k]=[k,j];
          for(const v of [ring[i],ring[j],ring[k]])points.push(v.x,v.y,v.z);
        }
      }
    }
    function guardSpan(h,side){
      // Fit the full ellipse against a conservative chord of the lamina
      // rim, not just its center. Only narrow its outer wall; the inner
      // edge stays on the aperture and both cut / whole use the same span.
      const room=WIDTH-side*h.z-Math.abs(h.x)*RIM_SLOPE-.012,
        radial=Math.sqrt(Math.max(0,room*room-(GUARD_REACH*RIM_SLOPE)**2));
      return Math.min(h.guardWidth,Math.max(0,radial-h.halfGap));
    }
    function guards(id,parent,h,z0,z1) {
      const g=group(parent,id+'-stoma-'+h.id);
      g.userData={stoma:h.id,center:[h.x,h.y,h.z],openingWorld:2*h.halfGap,side:'lower',normalizedPosition:h.declared,
        visibleOpening:h.section?.openingClip??null};
      const steps=26,ring=12;
      for(const s of [-1,1]){
        const points=[],smooth=[],cuts=id==='sample'?[new Map(),new Map()]:null;
        const width=guardSpan(h,s);
        function vx(i,j){
          const u=(-Math.cos(PI*i/steps)), f=Math.sqrt(Math.max(0,1-u*u)),a=TAU*j/ring,
            x=h.x+u*GUARD_REACH, minz=h.halfGap*Math.sqrt(Math.max(0,1-(u*GUARD_REACH/h.long)**2)),
            // The inward vertex must meet the actual aperture, including the closed seam.
            tr=width*f, z=h.z+s*(minz+tr*.5*(1+Math.cos(a))),
            y=height(x,z,-1)-guardOffset(.070)+guardOffset((.147*f)*Math.sin(a));
          return [x,y,z];
        }
        // Keep the existing faceted solid and knife intersections. Average
        // only the continuous authored guard surface, before the knife cut,
        // so moving the knife cannot change the shading of retained tissue.
        // Its flat cap remains a separate face with its original hard normal.
        const skinNormals=new Map(),key=v=>v.map(Math.fround).join('|'),
          A=p(),B=p(),C=p(),U=p(),V=p(),normal=p(),bary=p(),at=p();
        const lanes=Array.from({length:steps+1},(_,i)=>Array.from({length:ring+1},(_,j)=>vx(i,j)));
        function faceNormal(a,b,c){
          A.fromArray(a);B.fromArray(b);C.fromArray(c);
          U.subVectors(B,A);V.subVectors(C,A);return normal.crossVectors(U,V);
        }
        function skinFace(a,b,c){
          const n=faceNormal(a,b,c);
          if(n.lengthSq()<1e-24)return;
          for(const v of [a,b,c]){
            const id=key(v);let sum=skinNormals.get(id);
            if(!sum){sum=p();skinNormals.set(id,sum);}
            sum.add(n);
          }
        }
        for(let i=0;i<steps;i++)for(let j=0;j<ring;j++){
          skinFace(lanes[i][j],lanes[i][j+1],lanes[i+1][j]);
          skinFace(lanes[i+1][j],lanes[i][j+1],lanes[i+1][j+1]);
        }
        for(const n of skinNormals.values())n.normalize();
        function triangle(a,b,c) {
          let v=zClip([a,b,c],z0,1);if(v.length<3)return;
          v=zClip(v,z1,-1);if(v.length<3)return;
          if(cuts)for(let i=0;i<v.length;i++){
            const u=v[i],w=v[(i+1)%v.length],end=u[2]===z0?0:u[2]===z1?1:-1;
            if(end<0||u[2]!==w[2])continue;
            const point=v=>{const x=Math.fround(v[0]),y=Math.fround(v[1]);return{x,y,z:v[2],key:x+'|'+y};};
            const a=point(u),b=point(w);if(a.key===b.key)continue;
            const k=a.key<b.key?a.key+';'+b.key:b.key+';'+a.key,edges=cuts[end];
            if(edges.has(k))edges.delete(k);else edges.set(k,{a,b});
          }
          const na=skinNormals.get(key(a)),nb=skinNormals.get(key(b)),nc=skinNormals.get(key(c));
          A.fromArray(a);B.fromArray(b);C.fromArray(c);
          for(let i=1;i<v.length-1;i++)for(const pt of [v[0],v[i],v[i+1]]){
            points.push(...pt);
            let n=pt===a?na:pt===b?nb:pt===c?nc:null;
            if(!n&&na&&nb&&nc&&T.Triangle.getBarycoord(at.fromArray(pt),A,B,C,bary)){
              n=normal.copy(na).multiplyScalar(bary.x).addScaledVector(nb,bary.y).addScaledVector(nc,bary.z).normalize();
            }
            if(width>1e-7&&n&&n.lengthSq()>.5)smooth.push(n.x,n.y,n.z);
            else smooth.push(0,0,0);
          }
        }
        for(let i=0;i<steps;i++)for(let j=0;j<ring;j++){
          triangle(lanes[i][j],lanes[i][j+1],lanes[i+1][j]);triangle(lanes[i+1][j],lanes[i][j+1],lanes[i+1][j+1]);
        }
        // Close only this guard cell's cut boundary. Never bridge the central
        // aperture between the separate physical lips.
        if(cuts){sealGuardCut(points,cuts[0],-1);sealGuardCut(points,cuts[1],1);}
        if(points.length){
          const geometry=geom(id,points),N=geometry.attributes.normal;
          for(let i=0;i<smooth.length;i+=3)if(smooth[i]||smooth[i+1]||smooth[i+2])
            N.setXYZ(i/3,smooth[i],smooth[i+1],smooth[i+2]);
          const q=mesh(g,'guard-cell-'+h.id+'-'+(s<0?'inner':'outer'),geometry,guardMat);
          q.userData={side:s,stoma:h.id,realInnerEdge:h.z+s*h.halfGap};
        }
        // Trace the exposed guard surface itself. A constant offset floats
        // above the tapered ends; clipping must never bend it across air.
        let ridge=[],part=0;
        const finish=()=>{
          if(ridge.length>=3)curve(id,g,'guard-wall-'+h.id+'-'+s+(part++?'-end':''),ridge,Math.min(.018,width*.25),guardAccent,ridge.length-1);
          ridge=[];
        };
        for(let i=6;i<=steps-6;i++){
          const v=vx(i,10);
          if(v[2]>z0+.021&&v[2]<z1-.021)ridge.push(p(...v));
          else finish();
        }
        finish();
      }
      return g;
    }
    function stomaCopies(parent,id,data,z0,z1) {
      const g=group(parent,id+'-stomata');
      for(const h of data)guards(id,g,h,z0,z1);
      g.userData={stomata:data.map(p=>p.id),actualOpenings:true};
      return g;
    }

    function joinWholeMargin(g,rows) {
      const pos=[],color=[];
      const v=(sign,z,y,c)=>([sign*halfLength(z),height(sign*halfLength(z),z,y),z,c]);
      function tri(a,b,c) {for(const v of [a,b,c]){pos.push(...v.slice(0,3));color.push(v[3],v[3],v[3]);}}
      // Side walls only, not a solid middle plate that would occlude an open
      // underside pore. Meet the top and lower epidermis on the same rows.
      for(const side of [-1,1])for(let i=0;i<rows.length-1;i++) {
        const a=rows[i],b=rows[i+1];
        const edge=[[-.73,.83],[-.28,.87],[.3,.94],[.88,.95]];
        for(let j=0;j<edge.length-1;j++){
          const [lo,l]=edge[j],[hi,h]=edge[j+1],
            A=v(side,a,lo,l),B=v(side,b,lo,l),C=v(side,b,hi,h),D=v(side,a,hi,h);
          if(side===1){tri(A,D,B);tri(B,D,C);}else{tri(A,B,D);tri(B,C,D);}
        }
      }
      const o=mesh(g,'whole-connected-lamina-margin',geom('whole',pos,color),leafEdge);
      o.userData={joins:'upper-and-lower-epidermis',anatomicalMin:-.73,anatomicalMax:.88};
    }

    function buildPetiole() {
      const path=new T.CatmullRomCurve3([p(-8.99,-.56,-.04),p(-8.58,-.28,-.03),p(-8.15,-.10,0),p(-7.61,-.04,0)]);
      const spans=25,spokes=16,section=spokes+1,g=new T.TubeGeometry(path,spans,.158,spokes,false);
      const {position,normal,uv}=g.attributes,xyz=Array.from(position.array),norm=Array.from(normal.array),
        tex=Array.from(uv.array),idx=Array.from(g.index.array),a=p(),b=p();
      // TubeGeometry omits both end faces. Close the cut stalk and tuck
      // its far face inside the same blade; the field is not an open pipe.
      for(const end of [0,1]){
        const ring=end*spans*section,base=xyz.length/3,center=path.getPointAt(end),
          facing=path.getTangentAt(end).multiplyScalar(end?1:-1),direction=facing.toArray();
        const sameWinding=a.fromBufferAttribute(position,ring).sub(center)
          .cross(b.fromBufferAttribute(position,ring+1).sub(center)).dot(facing)>0;
        for(let i=0;i<spokes;i++){
          const j=ring+i;xyz.push(position.getX(j),position.getY(j),position.getZ(j));
          norm.push(...direction);tex.push(end,i/spokes);
        }
        const hub=xyz.length/3;xyz.push(...center.toArray());norm.push(...direction);tex.push(end,.5);
        for(let i=0;i<spokes;i++){
          const j=base+i,k=base+(i+1)%spokes;
          if(sameWinding)idx.push(hub,j,k);else idx.push(hub,k,j);
        }
      }
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(idx);
      pools.whole.add(g);return mesh(physical,'whole-petiole',g,petiole);
    }

    function buildWhole(q,hData) {
      clear('whole',physical);
      // Near either tip the lower skin bends markedly through a single
      // coarse row. Seat the guard cells on that surface, not in mid-air.
      const ends=[-1,1].flatMap(side=>range(1,7,6).map(i=>side*(WIDTH-RIM_DZ*i/8)));
      const rows=surfaceRows(-WIDTH,WIDTH,WHOLE_STEPS,hData,ends);
      const upperSkin=makePlate('whole',physical,'whole-adaxial-surface',-WIDTH,WIDTH,LENGTH,.88,1,[],upperM,'whole',null,{},rows);
      makePlate('whole',physical,'whole-ventral-epidermis',-WIDTH,WIDTH,LENGTH,-.94,-.73,hData,lowerM,'whole',null,{lower:true},rows);
      makePlate('whole',physical,'whole-ventral-cuticle',-WIDTH,WIDTH,LENGTH,-1,-.94,hData,lowerM,'whole',null,{},rows);
      joinWholeMargin(physical,rows);
      // The actual body has a porous mesophyll above the small pore field;
      // a separate solid decorative floor would conceal real underside paths.
      const petals=[];
      for (let j=0;j<15;j++)for(let i=0;i<26;i++){
        const z=(j-7)*.63,x=(i-12.5)*.63;
        if(Math.abs(x)>halfLength(z)-.33)continue;
        if(hData.some(h=>Math.abs(h.z-z)<.34&&Math.abs(h.x-x)<.63))continue;
        const y=height(x,z,(fuzz(i,j)-.5)*.28);
        const row=fitInTissue([x,y,z,.40,(.70+.13*fuzz(i+j))*BLADE_SCALE,.40,0,0,0,0x80a956],-.73,.88,LENGTH);
        if(row)petals.push(row);
      }
      ellipses(physical,'whole-mesophyll-inside',petals,pCell);
      stomaCopies(physical,'whole',hData,-WIDTH,WIDTH);
      // Follow the rendered triangles, not an independently sampled analytic
      // skin: the steep blade tips can otherwise leave whole vein tubes in air.
      const skinCells=new Map(),grid=.40,upperPos=upperSkin.geometry.attributes.position,upperNormal=upperSkin.geometry.attributes.normal;
      const cellKey=(x,z)=>x+'|'+z;
      for(let k=0;k<upperPos.count;k+=3){
        if(upperNormal.getY(k)<=0||upperNormal.getY(k+1)<=0||upperNormal.getY(k+2)<=0)continue;
        const tri=[0,1,2].map(j=>p().fromBufferAttribute(upperPos,k+j)),[a,b,c]=tri,
          ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z,det=ux*vz-uz*vx;
        if(Math.abs(det)<1e-12)continue;
        for(let i=Math.floor(Math.min(a.x,b.x,c.x)/grid);i<=Math.floor(Math.max(a.x,b.x,c.x)/grid);i++)
          for(let j=Math.floor(Math.min(a.z,b.z,c.z)/grid);j<=Math.floor(Math.max(a.z,b.z,c.z)/grid);j++){
            const key=cellKey(i,j),list=skinCells.get(key)||[];
            if(!skinCells.has(key))skinCells.set(key,list);
            list.push({a,b,c,ux,uz,vx,vz,det});
          }
      }
      function upperAt(x,z){
        for(const {a,b,c,ux,uz,vx,vz,det} of skinCells.get(cellKey(Math.floor(x/grid),Math.floor(z/grid)))||[]){
          const u=((x-a.x)*vz-(z-a.z)*vx)/det,v=(ux*(z-a.z)-uz*(x-a.x))/det;
          if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)return a.y+(b.y-a.y)*u+(c.y-a.y)*v;
        }
        return null;
      }
      function seatUpperVein(node){
        const shape=node.geometry,V=shape.attributes.position,ring=shape.parameters.radialSegments+1,ys=[];
        for(let k=0;k<V.count;k+=ring){
          let cx=0,cy=0,cz=0,min=Infinity,max=-Infinity;
          for(let j=0;j<ring-1;j++){const i=k+j,y=V.getY(i);
            cx+=V.getX(i);cy+=y;cz+=V.getZ(i);min=Math.min(min,y);max=Math.max(max,y);}
          cx/=ring-1;cy/=ring-1;cz/=ring-1;
          const relief=cap(cy-height(cx,cz,1),-.35*(max-cy),.35*(cy-min));
          for(let j=0;j<ring;j++){
            const i=k+j,skinY=upperAt(V.getX(i),V.getZ(i));
            if(skinY===null)return node;
            ys.push(skinY+V.getY(i)-cy+relief);
          }
        }
        for(let i=0;i<V.count;i++)V.setY(i,ys[i]);
        V.needsUpdate=true;shape.computeVertexNormals();
        const N=shape.attributes.normal,normal=p(),other=p();
        for(let k=0;k<N.count;k+=ring){
          normal.fromBufferAttribute(N,k).add(other.fromBufferAttribute(N,k+ring-1)).normalize();
          N.setXYZ(k,normal.x,normal.y,normal.z);N.setXYZ(k+ring-1,normal.x,normal.y,normal.z);
        }
        N.needsUpdate=true;shape.computeBoundingBox();shape.computeBoundingSphere();
        return node;
      }
      function vein(lo,hi,zAt,y,r,m,name,res) {
        const points=range(lo,hi,res||25).map(x=>{
          const z=zAt(x);
          return p(x,height(x,z,y),z);
        });
        const node=curve('whole',physical,name,points,r,m,y>0?(res||25)*4:(res||25));
        return y>0?seatUpperVein(node):node;
      }
      vein(-7.87,8.17,()=>0,1.012,.056,vMain,'whole-main-vein',36);
      vein(-7.90,7.91,()=>0,-1.010,.063,vUnder,'whole-lower-vein',35);
      for (const sign of [-1,1])for (let i=0;i<7;i++){
        const x0=-6.85+i*1.76,
          x1=Math.min(7.90,x0+1.43+.19*i),
          s=sign*(WIDTH*Math.pow(Math.max(0,1-(x1/LENGTH)**2),.8))*.958;
        const motherZ=x=>s*((x-x0)/(x1-x0))**.72;
        vein(x0,x1,motherZ,1.013,.040-i*.0025,vSide,'whole-secondary-vein-'+sign+'-'+i,18);
        if(i>0&&i<6){
          // Join the actual curved mother vein, not a shared transverse
          // fraction. Bury the open first ring in it and keep the same tip.
          const start=x0+.82,end=x1+.31,rootZ=motherZ(start),tipZ=s*.92;
          const points=range(start,end,13).map(x=>{
            const z=rootZ+(tipZ-rootZ)*((x-start)/(end-start));
            const y=1.009+.004*(1-T.MathUtils.smoothstep(x,start,start+.18));
            return p(x,height(x,z,y),z);
          });
          seatUpperVein(curve('whole',physical,'whole-tertiary-vein-'+sign+'-'+i,points,.020,vFine,52));
        }
      }
      buildPetiole();
    }

    function buildWindow(z0,z1) {
      clear('window',windowMark);
      windowMark.userData={min:z0,max:z1,sameCoordinatesAsSample:true};
      const o=makePlate('window',windowMark,'sample-window-locator',z0,z1,LOCAL_LENGTH,1.025,1.027,[],leafMarkArea);
      if(o)o.renderOrder=3;
      const outline=(name,z)=>{
        let extent=halfLength(z,LOCAL_LENGTH);
        if(extent<1e-8)extent=.085;
        const pts=range(-extent,extent,25).map(x=>p(x,height(x,z,1.034)+WINDOW_LIFT+.003,z));
        const m=curve('window',windowMark,name,pts,.035,leafMark,30);m.renderOrder=4;
      };
      outline('cut-window-far-plane',z0);outline('cut-window-near-plane',z1);
      // The same cut location is readable from the abaxial side, without
      // putting a painted band over pores. Retain only peripheral end marks
      // of the two original planes, clipped to the actual lower skin faces.
      const skin=physical.getObjectByName('whole-ventral-cuticle'),
        stomata=physical.getObjectByName('whole-stomata');
      if(skin&&stomata){
        const marks=[], P=skin.geometry.attributes.position,
          centers=stomata.children.map(g=>g.userData.center).filter(Boolean);
        for(const [name,z] of [['far',z0],['near',z1]])for(const side of [-1,1]){
          const outer=halfLength(z,LOCAL_LENGTH)-.09,
            guard=Math.max(.64,...centers.filter(c=>Math.abs(c[2]-z)<.52)
              .map(c=>side*c[0]+GUARD_REACH+.18)),
            inner=Math.max(outer>=2.65?2.36:0,outer-1.45,guard);
          if(outer-inner>.12)marks.push({name,side,z,x0:Math.min(side*inner,side*outer),
            x1:Math.max(side*inner,side*outer),vertices:[]});
        }
        const clipX=(poly,x,side)=>poly.flatMap((a,i)=>{
          const b=poly[(i+1)%poly.length],u=side*(a[0]-x),v=side*(b[0]-x),
            out=u>=0?[a]:[];
          if((u<0&&v>0)||(u>0&&v<0)){
            const t=(x-a[0])/(b[0]-a[0]);out.push([x,a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]);
          }
          return out;
        });
        for(let i=0;i<P.count;i+=3){
          const a=[P.getX(i),P.getY(i),P.getZ(i)],b=[P.getX(i+1),P.getY(i+1),P.getZ(i+1)],
            c=[P.getX(i+2),P.getY(i+2),P.getZ(i+2)];
          if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>=-1e-11)continue;
          const lx=Math.min(a[0],b[0],c[0]),hx=Math.max(a[0],b[0],c[0]),
            lz=Math.min(a[2],b[2],c[2]),hz=Math.max(a[2],b[2],c[2]);
          for(const m of marks){
            if(hx<m.x0||lx>m.x1||hz<m.z-.045||lz>m.z+.045)continue;
            const part=clipX(clipX(zClip(zClip([a,b,c],m.z-.045,1),m.z+.045,-1),m.x0,1),m.x1,-1);
            for(let j=1;j+1<part.length;j++){
              const [u,v,w]=[part[0],part[j],part[j+1]];
              if((v[2]-u[2])*(w[0]-u[0])-(v[0]-u[0])*(w[2]-u[2])>=-1e-12)continue;
              for(const p of [u,v,w])m.vertices.push(p[0],p[1]-.008,p[2]);
            }
          }
        }
        for(const m of marks)if(m.vertices.length){
          const o=mesh(windowMark,'cut-window-lower-'+m.name+'-'+m.side,geom('window',m.vertices),lowerLocator);
          o.renderOrder=-1; // retain the semitransparent vapor cues in front
          o.userData={sectionBoundary:m.z,side:'lower',locatorOnly:true};
        }
      }
    }

    // Separate independent spongy cells without treating a cell's own lobe
    // as another cell. These are illustrative shapes, not measured anatomy.
    // A simple enclosing-ellipsoid test certifies whole meshes, including
    // their corners. Try local seating before changing any cell's size.
    function seatSpongy(units,holes){
      const settled=[],margin=.009;
      const envelope=row=>{
        const [x,y,z,rx,ry,rz,,,tilt]=row,c=Math.cos(tilt),s=Math.sin(tilt),
          A=(rx*c)**2+(ry*s)**2,B=(rx*s)**2+(ry*c)**2,H=(rx*rx-ry*ry)*s*c;
        return {x,y,z,A,B,H,C:rz*rz,ex:Math.sqrt(A),ey:Math.sqrt(B),ez:rz};
      };
      const separated=(a,b)=>{
        const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
        if(Math.abs(x)>a.ex+b.ex+margin||Math.abs(y)>a.ey+b.ey+margin||Math.abs(z)>a.ez+b.ez+margin)return true;
        const along=(u,v,w)=>{
          const L=Math.hypot(u,v,w);
          if(!L)return false;
          const width=e=>Math.sqrt(e.A*u*u+2*e.H*u*v+e.B*v*v+e.C*w*w);
          return Math.abs(x*u+y*v+z*w)>width(a)+width(b)+margin*L;
        };
        const A=a.A+b.A,B=a.B+b.B,H=a.H+b.H,det=A*B-H*H,
          u=(B*x-H*y)/det,v=(A*y-H*x)/det,w=z/(a.C+b.C);
        return along(x,y,z)||along(u,v,w);
      };
      const fit=(part,unit,k,dx,dz)=>{
        const [X,Y,Z]=unit.rows[0],p=part.slice();
        p[0]=X+dx+(p[0]-X)*k;p[1]=Y+(p[1]-Y)*k;p[2]=Z+dz+(p[2]-Z)*k;
        p[3]*=k;p[4]*=k;p[5]*=k;
        return p;
      };
      const offsets=(x,z)=>x.flatMap(a=>z.map(b=>[a,b])).sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
      const shifts=offsets([0,-.12,.12,-.24,.24,-.35,.35,-.46,.46],[0,-.07,.07,-.13,.13,-.21,.21]),
        reserves=offsets([0,-.12,.12,-.24,.24,-.35,.35,-.46,.46,-.58,.58,-.72,.72,-.86,.86],
          [0,-.07,.07,-.13,.13,-.21,.21,-.27,.27,-.34,.34]).filter(([x,z])=>Math.abs(x)>.46||Math.abs(z)>.21),
        edgeSeats=offsets([0,-.18,.18,-.36,.36,-.54,.54,-.72,.72,-.90,.90,-1.08,1.08,-1.26,1.26,-1.44,1.44,-1.62,1.62],
          [0,-.055,.055,-.11,.11,-.165,.165,-.22,.22,-.275,.275,-.33,.33,-.385,.385]);
      for(const unit of units){
        const {rows,z0,z1,lower}=unit,base=rows[0];
        const ok=shapes=>shapes.every(a=>settled.every(b=>separated(a,b)));
        if(ok(rows.map(envelope))){
          settled.push(...rows.map(envelope));continue;
        }
        let next=null;
        const nearTip=Math.max(Math.abs(z0),Math.abs(z1))>WIDTH-.13,normalSizes=[1,.94,.87,.80,.74,.68],
          tiers=nearTip?normalSizes.flatMap(k=>[shifts,reserves,edgeSeats].map(zone=>[zone,k])).concat([[edgeSeats,.63],[edgeSeats,.58]]):
            [shifts,reserves,edgeSeats].flatMap(zone=>normalSizes.map(k=>[zone,k]));
        // At the thinning tip, look farther along the same tissue before
        // asking a crowded group to shrink; ordinary sections use the wider
        // search only after local seating fails. Never cross a cut or vein.
        trySeat:
        for(const [zone,scale] of tiers)for(const [dx,dz] of zone){
          if(lower&&holes.some(h=>Math.abs(h.x-base[0]-dx)<.46&&Math.abs(h.z-base[2]-dz)<.315))continue;
          const pieces=rows.map(p=>fit(p,unit,scale,dx,dz)),boxes=pieces.map(envelope);
          let lo=-Infinity,hi=Infinity;
          for(const v of boxes){
            if(v.z-v.ez<z0+.001||v.z+v.ez>z1-.001||
                Math.abs(v.x)+v.ex>halfLength(Math.abs(v.z)+v.ez,LOCAL_LENGTH)-.013){hi=-Infinity;break;}
            for(const z of range(v.z-v.ez,v.z+v.ez,4))for(const x of range(v.x-v.ex,v.x+v.ex,4)){
              lo=Math.max(lo,height(x,z,-.73)+.018-(v.y-v.ey));
              hi=Math.min(hi,height(x,z,.02)-.018-(v.y+v.ey));
            }
            if(hi<lo)break;
          }
          if(hi<lo)continue;
          for(const want of zone===shifts?[0,.08,-.08,.17,-.17]:[0,.08,-.08,.17,-.17,.23,-.23]){
            const up=cap(want,lo,hi);
            if(Math.abs(up)>(zone===shifts?.18:.24)||!ok(boxes.map(v=>({...v,y:v.y+up}))))continue;
            next=pieces;for(const p of next)p[1]+=up;
            break trySeat;
          }
        }
        // Preserve an original form if its tiny strip cannot seat the entire
        // irregular cell; never remove a lobe just to make packing succeed.
        if(next)unit.rows=next;
        settled.push(...unit.rows.map(envelope));
      }
      return units.flatMap(unit=>unit.rows);
    }

    function cellBodies(q,hData) {
      const out={p:[],s:[],section:[]},spongy=[];
      const pColors=[0x6eaa46,0x6fa753,0x86b747,0x72a744,0x7bb346,0x609a45],
        sColors=[0x9cc273,0x90b768,0x85b66c,0xaac580,0x97c07a,0x84b376];
      const {geometry:G}=q;
      for(const strip of G.bladeIntervals){
        const z0=strip.min*WIDTH,z1=strip.max*WIDTH,span=z1-z0;
        if(span<.028)continue;
        const n=Math.max(1,Math.round(span/.44)),step=span/n;
        for(let j=0;j<n;j++){
          const z=z0+(j+.5)*step;
          for (let i=-9;i<=9;i++){
            const x0=i*.53,shift=(fuzz(i+110,j)-.5)*.16,zP=z+(fuzz(i+29,j)-.5)*step*.22,
              x=x0+shift,
              xHi=halfLength(zP,LOCAL_LENGTH);
            if(Math.abs(x)>.999*xHi-.21)continue;
            const y=height(x,zP,.345),top=height(x,zP,.672),bottom=height(x,zP,.02),
              hz=Math.max(.001,Math.min(step*.448,.225,zP-z0-.003,z1-zP-.003)),
              hw=.222+(fuzz(i+100,j+42)-.5)*.039,
              d=Math.max(.05,(top-bottom)*.482);
            const cell=fitInTissue([x,y,zP,hw,d,hz,0,0,(fuzz(i+73,j+1)-.5)*.13,pColors[(i+12+j)%pColors.length]],.02,.67,LOCAL_LENGTH);
            if(!cell)continue;
            // At actual sample planes the nearest column is represented as
            // a cut solid. No cut is fabricated at the vein interface.
            const low=j===0 && Math.abs(z0-G.window.min*WIDTH)<1e-8 && z0>-WIDTH+.02;
            const high=j===n-1 && Math.abs(z1-G.window.max*WIDTH)<1e-8 && z1<WIDTH-.02;
            const side=low?-1:high?1:0;
            const bound=side<0?z0:z1;
            const cutCell=side&&span>.46&&fitInTissue(
              [x,cell[1],bound-side*hz*.20,cell[3],cell[4],hz,0,0,cell[8],cell[9]],.02,.67,LOCAL_LENGTH);
            if(cutCell)out.section.push({cell:cutCell,bound,side});
            else out.p.push(cell);

          }
        }
        const nu=Math.max(1,Math.round(span/.63)),rowD=span/nu;
        for(let j=0;j<nu;j++)for(let k=0;k<3;k++)for(let i=-8;i<=8;i++){
          const xc=(i+(k%2)*.54)*.62,
            x=xc+(fuzz(i+17,k+30+j*5)-.5)*.18,
            z=z0+(j+.5)*rowD+(fuzz(i+24,k+j*5)-.5)*rowD*.22,
            marge=halfLength(z,LOCAL_LENGTH)-.45;
          if(Math.abs(x)>marge||fuzz(i+144,k+12+j*3)<.22)continue;
          if(hData.some(p=>k>=1&&Math.abs(p.x-x)<.46&&Math.abs(p.z-z)<.315))continue;
          const yVal=-.13-k*.208+(fuzz(i+109,k+39+j)-.5)*.125,
            y=height(x,z,yVal),rot=(fuzz(i+12,k+87+j)-.5)*1.24,w=.29+fuzz(i+3,k+21)*.138,
            zz=Math.max(.003,Math.min(rowD*.40,.25,z-z0-.002,z1-z-.002)),hh=.138+fuzz(i+61,k+14)*.09;
          const cell=fitInTissue([x,y,z,w,hh,zz,0,0,rot,sColors[(i+k+j+12)%sColors.length]],-.73,.02,LOCAL_LENGTH);
          if(!cell)continue;
          const parts=[cell];
          if(fuzz(i+89,k+21+j*6)>.27){
            const offshoot=fitInTissue([x+.07,cell[1]-.113,z,cell[3]*.64,cell[4]*.83,zz*.81,0,0,rot-.48,
              sColors[(i+k+j+15)%sColors.length]],-.73,.02,LOCAL_LENGTH);
            if(offshoot)parts.push(offshoot);
          }
          spongy.push({rows:parts,z0,z1,lower:k>=1});
        }
      }
      out.s=seatSpongy(spongy,hData);
      return out;
    }
    // The analytic sphere contour, pale cut face, and two chromatic
    // ellipsoids all share the native section plane. The face is genuinely
    // tessellated with holes matching the organelle caps exactly; no pair
    // of coincident faces, flag-dependent material, or camera masking.
    function cutPalisade(parent,rows) {
      if(!rows.length)return;
      const body=[],color=[],grains=[],grainColor=[],n=32,latitudes=5,tones=new Map(),bounds=[],spans=[],vertex=p();
      function paint(p,co,tri,tint){
        if(!tones.has(tint))tones.set(tint,new T.Color(tint));
        const c=tones.get(tint);for(const v of tri){p.push(...v);co.push(c.r,c.g,c.b);}
      }
      for(const {cell,bound,side} of rows){
        const fromBody=body.length,fromGrains=grains.length;
        const [x,y,z,rx,ry,rz,,,a,tint]=cell,c=Math.cos(a),s=Math.sin(a);
        const world=(u,v,h)=>[x+rx*c*u-ry*s*v,y+rx*s*u+ry*c*v,h];
        const ring=(u,v,hr,vr,plane,k=1)=>Array.from({length:n},(_,i)=>{
          const t=i*2*PI/n;return world(u+hr*k*Math.cos(t),v+vr*k*Math.sin(t),plane);
        });
        const capR=Math.sqrt(1-((bound-z)/rz)**2);
        const shell=ring(0,0,1,1,bound,capR);
        const shellPart=(pos,co,edge,make,centerZ,depth,tint)=>{
          const point=make(centerZ-side*depth,0)[0];
          let last=edge;
          for(let j=1;j<latitudes;j++){
            const k=j/latitudes,h=-Math.sin(k*PI/2),rad=Math.sqrt(1-h*h);
            const next=make(centerZ+side*depth*h,rad);
            for(let i=0;i<n;i++){
              const q=(i+1)%n;
              const t=[[last[i],next[i],next[q]],[last[i],next[q],last[q]]];
              for(const u of t)paint(pos,co,side<0?u.reverse():u,tint);
            }
            last=next;
          }
          for(let i=0;i<n;i++){
            const tri=[last[i],point,last[(i+1)%n]];
            paint(pos,co,side<0?tri.reverse():tri,tint);
          }
        };
        // Start the inner hull at exactly the clipped circle, then smoothly
        // interpolate its latitude along the complete preserved solid.
        const latitude=Math.asin((bound-z)*side/rz);
        shellPart(body,color,shell,(unused,k)=>{
          if(k===0)return ring(0,0,1,1,z-side*rz,0);
          const j=Math.acos(k), angle=latitude-(latitude+PI/2)*j/(PI/2);
          return ring(0,0,1,1,z+side*rz*Math.sin(angle),Math.cos(angle));
        },bound,rz,tint);
        const holes=[];
        const specs=[[-.18,-.46,.26,.135,0x376d39],[.19,.42,.27,.136,0x4c8035]];
        for(const [u,v,hr,vr,tone] of specs){
          const p0=ring(u,v,hr,vr,bound);holes.push(p0);
          shellPart(grains,grainColor,p0,(h,k)=>ring(u,v,hr,vr,h,k),bound,rz*.34,tone);
          for(let i=0;i<n;i++){
            const tri=[world(u,v,bound),p0[i],p0[(i+1)%n]];
            paint(grains,grainColor,side<0?tri.reverse():tri,tone);
          }
        }
        const xy=p=>new T.Vector2(p[0],p[1]);
        const all=[...shell,...holes.flat()];
        const triangles=T.ShapeUtils.triangulateShape(shell.map(xy),holes.map(q=>q.map(xy)));
        for(const face of triangles){
          const tri=face.map(i=>all[i]);
          paint(body,color,side<0?tri.reverse():tri,0xebefd0);
        }
        // A cheap reject for rays between these real disconnected cells.
        // Keep the exact visible body and pigment vertices, enlarged only
        // enough to include their later Float32 conversion.
        const box=new T.Box3();
        for(let i=fromBody;i<body.length;i+=3)box.expandByPoint(vertex.fromArray(body,i));
        for(let i=fromGrains;i<grains.length;i+=3)box.expandByPoint(vertex.fromArray(grains,i));
        if(!box.isEmpty()){
          bounds.push(box.expandByScalar(2e-5));
          spans.push({box,solid:[fromBody/3,(body.length-fromBody)/3],grain:[fromGrains/3,(grains.length-fromGrains)/3]});
        }
      }
      parent.userData.cutCellBounds=bounds;
      parent.userData.cutCellSpans=spans;
      mesh(parent,'palisade-section-solids',geom('sample',body,color),palisadeSectionMat);
      mesh(parent,'palisade-section-grains',geom('sample',grains,grainColor),palisadeGrainMat);
    }
    function locateAirSpace(G,cells,face=1){
      const want=cap((G.window.min+G.window.max)*.5*WIDTH+face*.38,G.window.min*WIDTH,G.window.max*WIDTH);
      const strips=G.bladeIntervals.map(({min,max})=>[min*WIDTH,max*WIDTH]);
      const toStrip=([a,b])=>Math.abs(want-cap(want,a,b));
      const bodies=cells.map(([x,y,z,rx,ry,rz,,,angle])=>({x,y,z,rx,ry,rz,
        c:Math.cos(angle),s:Math.sin(angle),r:Math.min(rx,ry,rz)}));
      let best=null;
      for(const [lo,hi] of strips.sort((a,b)=>toStrip(a)-toStrip(b))){
        const inset=Math.min(.078,(hi-lo)*.2);
        for(const z of [cap(want,lo+inset,hi-inset), ...[.50,.27,.73,.16,.84].map(t=>lo+(hi-lo)*t)]){
          for(const x of [.43,.67,.19,.91,-.05,1.17,-.33,1.43,-.57,1.74,-.88]){
            if(Math.abs(x)+.08>=halfLength(z,LOCAL_LENGTH))continue;
            for(const band of [-.44,-.52,-.35,-.59,-.28]){
              const y=height(x,z,band);
              let clearance=Math.min(z-lo,hi-z,halfLength(z,LOCAL_LENGTH)-Math.abs(x),.08);
              for(const b of bodies){
                const dx=x-b.x,dy=y-b.y,dz=z-b.z;
                // The rendered cell is a rotated, scaled unit-sphere mesh.
                // Its enclosing ellipsoid gives a conservative distance to
                // the actual surface, even for the faceted mesh's corner.
                const radius=Math.hypot((b.c*dx+b.s*dy)/b.rx,(b.c*dy-b.s*dx)/b.ry,dz/b.rz);
                clearance=Math.min(clearance,(radius-1)*b.r);
                if(clearance<=0)break;
              }
              if(clearance>=.067)return {xyz:p(x,y,z),clearance};
              if(clearance>1e-5&&(!best||clearance>best.clearance))best={xyz:p(x,y,z),clearance};
            }
          }
        }
      }
      if(best||!strips.length)return best;
      // The mesophyll ellipsoids are inset from each true cut by at least
      // .002. In an exceptionally narrow blade strip, mark that tiny void
      // with the leader alone rather than placing an oversized pin in tissue.
      const [a,b]=strips.reduce((widest,s)=>s[1]-s[0]>widest[1]-widest[0]?s:widest),z=a+Math.min(.001,(b-a)*.25);
      return {xyz:p(0,height(0,z,-.44),z),clearance:0};
    }
    function vesselPoint(x,v,j,r){
      const t=TAU*j/VESSEL_SIDES,z=v.z+Math.sin(t)*r;
      return [x,height(cap(x,-LOCAL_LENGTH,LOCAL_LENGTH),z,v.y)+r*Math.cos(t),z];
    }
    function vesselPortSlice(x,v){
      const ends=[-LOCAL_LENGTH,LOCAL_LENGTH],step=(ends[1]-ends[0])/VESSEL_STEPS,
        i=cap(Math.floor((x-ends[0])/step),0,VESSEL_STEPS-1),
        start=ends[0]+i*(ends[1]-ends[0])/VESSEL_STEPS,
        end=ends[0]+(i+1)*(ends[1]-ends[0])/VESSEL_STEPS,
        u=x===ends[0]?0:x===ends[1]?1:cap((x-start)/(end-start),0,1),outline=[];
      const at=(a,b)=>[x,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
      for(let j=0;j<VESSEL_SIDES;j++){
        const a=vesselPoint(start,v,j,v.r),b=vesselPoint(end,v,j,v.r);
        outline.push(at(a,b));
        // The near coloured band's face is inside the first/last real
        // segment. Include the diagonal intersection of that same quad.
        if(u>0&&u<1)outline.push(at(vesselPoint(start,v,j+1,v.r),b));
      }
      return outline;
    }
    // Clip the actual closed, hollow canonical tube triangles, carrying
    // their smooth original normals. The newly exposed planes close only
    // the retained wall loops, never the longitudinal lumen.
    function clipVesselTube(source,z0,z1,v){
      const position=source.attributes.position,normals=source.attributes.normal,
        points=[],smooth=[],cuts=[new Map(),new Map()],groups=[];
      const A=p(),B=p(),C=p(),bary=p(),at=p(),normal=p();
      for(const group of source.groups){
        const start=points.length/3;
        for(let i=group.start;i<group.start+group.count;i+=3){
          const vs=[],ns=[];
          for(let j=0;j<3;j++){
            const a=p().fromBufferAttribute(position,i+j).toArray();
            if(crossesPort(v,z0)&&Math.abs(a[2]-z0)<1e-8)a[2]=z0;
            if(crossesPort(v,z1)&&Math.abs(a[2]-z1)<1e-8)a[2]=z1;
            vs.push(a);ns.push(p().fromBufferAttribute(normals,i+j));
          }
          let poly=zClip(vs,z0,1);if(poly.length<3)continue;
          poly=zClip(poly,z1,-1);if(poly.length<3)continue;
          for(let j=0;j<poly.length;j++){
            const a=poly[j],b=poly[(j+1)%poly.length],end=a[2]===z0&&crossesPort(v,z0)?0:a[2]===z1&&crossesPort(v,z1)?1:-1;
            if(end<0||a[2]!==b[2])continue;
            const vertex=q=>{const x=Math.fround(q[0]),y=Math.fround(q[1]);return{x,y,z:q[2],key:x+'|'+y};};
            const U=vertex(a),V=vertex(b);if(U.key===V.key)continue;
            const k=U.key<V.key?U.key+';'+V.key:V.key+';'+U.key;
            if(cuts[end].has(k))cuts[end].delete(k);else cuts[end].set(k,{a:U,b:V});
          }
          A.fromArray(vs[0]);B.fromArray(vs[1]);C.fromArray(vs[2]);
          for(let j=1;j<poly.length-1;j++)for(const point of [poly[0],poly[j],poly[j+1]]){
            points.push(...point);
            if(T.Triangle.getBarycoord(at.fromArray(point),A,B,C,bary))normal.copy(ns[0]).multiplyScalar(bary.x).addScaledVector(ns[1],bary.y).addScaledVector(ns[2],bary.z).normalize();
            else normal.set(0,0,0);
            smooth.push(...normal.toArray());
          }
        }
        groups.push({start,count:points.length/3-start,materialIndex:group.materialIndex});
      }
      sealGuardCut(points,cuts[0],-1);sealGuardCut(points,cuts[1],1);
      const out=geom('sample',points),n=out.attributes.normal;
      for(let i=0;i<smooth.length;i+=3)if(smooth[i]||smooth[i+1]||smooth[i+2])n.setXYZ(i/3,smooth[i],smooth[i+1],smooth[i+2]);
      groups[groups.length-1].count=points.length/3-groups[groups.length-1].start;
      for(const g of groups)out.addGroup(g.start,g.count,g.materialIndex);
      n.needsUpdate=true;return out;
    }
    function addVascular(q,g,skinRows) {
      const rootV=group(g,'sample-midrib');
      const d=q.geometry.midrib;
      rootV.visible=d.visible;
      rootV.userData={visible:d.visible,visibility:d.visibility,coreWidth:d.width};
      if(!d.visible)return;
      const z0=d.clip.min*WIDTH,z1=d.clip.max*WIDTH;
      const upper=q.geometry.layers.find(layer=>layer.id==='upper-epidermis'),
        lower=q.geometry.layers.find(layer=>layer.id==='lower-epidermis'),
        // Match the real skin triangles along both cortex contacts, not
        // just their analytic heights at independently sampled points.
        rows=[z0,...skinRows.filter(z=>z>z0+1e-10&&z<z1-1e-10),z1],
        roles=['xylem','phloem'],
        vessels=Object.fromEntries(roles.map(id=>{
          const o=d[id];
          if(!o.visible)return [id,{ports:[]}];
          const low=o.clip.min*WIDTH,high=o.clip.max*WIDTH,
            half=q.constants[id==='xylem'?'xylemHalfWidth':'phloemHalfWidth']*WIDTH,
            span=2*half,across=Math.max(1,Math.min(3,Math.floor(span/.18)));
          // Determine the canonical conduits from the complete tissue,
          // then intersect that fixed anatomy with the actual cut window.
          const ports=Array.from({length:across},(_,i)=>({
            ordinal:i,z:-half+(i+.5)*span/across,y:o.y,r:Math.min(.126,span*.36/across)
          })).filter(v=>v.z+v.r>low+1e-9&&v.z-v.r<high-1e-9);
          return [id,{low,high,ports}];
        }));
      // The cut cortex has a pale chamber around both bundles. Perimeter
      // support stays opaque; the histology around the conduits is lightly
      // translucent so the blue upper/ochre lower paths are not painted over.
      makePlate('sample',rootV,'midrib-cortical-crown',z0,z1,LOCAL_LENGTH,.43,upper.yMin,[],ribBackground,'',null,{},rows);
      makePlate('sample',rootV,'midrib-cortical-base',z0,z1,LOCAL_LENGTH,lower.yMax,-.43,[],ribBackground,'',null,{},rows);
      makePlate('sample',rootV,'midrib-cortical-tissue',z0,z1,LOCAL_LENGTH,-.43,.43,[],ribEnvelope,'',null,{},rows,
        roles.flatMap(id=>vessels[id].ports));
      // Four longitudinal conductive elements per branch where its actual
      // cut window intersects the bundle, not transplanted decorative pipes.
      for(const k of roles){
        const o=d[k],pV=group(rootV,'sample-'+k);
        pV.visible=o.visible;
        pV.userData={visible:o.visible,normalizedY:o.y,width:o.width};
        if(!o.visible)continue;
        const {low:zA,high:zB,ports}=vessels[k],a=k==='xylem'?.11:.10;
        makePlate('sample',pV,k+'-tissue-band',zA,zB,LOCAL_LENGTH-.022,o.y-a,o.y+a,[],vessel[k],'',null,{},null,ports);
        for(const [j,v] of ports.entries()){
          const {z,r}=v,inside=r*(k==='xylem'?.60:.47),ends=[-LOCAL_LENGTH,LOCAL_LENGTH],vertices=[],wallSlots=[],
            ringVertices=(VESSEL_STEPS+1)*VESSEL_SIDES;
          const P=(x,j,r)=>vesselPoint(x,v,j,r),
            slot=(i,j,inner=false)=>(inner?ringVertices:0)+i*VESSEL_SIDES+j%VESSEL_SIDES;
          function Q(a,b,c,d,flip=false,keys=null){
            // Reverse a triangle in place, never change its vertices or face index.
            if(flip){vertices.push(...a,...d,...b,...b,...d,...c);
              if(keys)wallSlots.push(keys[0],keys[3],keys[1],keys[1],keys[3],keys[2]);}
            else {vertices.push(...a,...b,...d,...b,...c,...d);
              if(keys)wallSlots.push(keys[0],keys[1],keys[3],keys[1],keys[2],keys[3]);}
          }
          for(let i=0;i<VESSEL_STEPS;i++){
            const dx=ends[1]-ends[0];
            const xA=ends[0]+i*dx/VESSEL_STEPS,xB=ends[0]+(i+1)*dx/VESSEL_STEPS;
            for(let l=0;l<VESSEL_SIDES;l++){
              // The outer wall faces the cortex; the inner wall faces the lumen.
              Q(P(xA,l,r),P(xB,l,r),P(xB,l+1,r),P(xA,l+1,r),true,
                [slot(i,l),slot(i+1,l),slot(i+1,l+1),slot(i,l+1)]);
              Q(P(xA,l+1,inside),P(xB,l+1,inside),P(xB,l,inside),P(xA,l,inside),true,
                [slot(i,l+1,true),slot(i+1,l+1,true),slot(i+1,l,true),slot(i,l,true)]);
            }
          }
          const lengths=vertices.length/3;
          for(const end of ends)for(let l=0;l<VESSEL_SIDES;l++){
            const a=P(end,l,r),b=P(end,l+1,r),d=P(end,l,inside);
            Q(a,b,P(end,l+1,inside),d,end===ends[0]);
            // Stay inside the actual outer annulus triangle (a,b,d). The
            // bundle midpoint is either a lumen or a gap between two tubes.
            if(j===Math.floor(ports.length/2)&&l===(k==='xylem'?0:VESSEL_SIDES/2)){
              pV.userData[end===ends[0]?'frontLip':'rearLip']=a.map((v,i)=>(v+b[i]+2*d[i])*.25);
              pV.userData.diameter=r*2;
            }
          }
          // Probe the same centerlines as the physical mesh. A hidden point
          // alone does not mean the other side of this bundle is obscured.
          (pV.userData.axes??=[]).push(z);
          let tube=geom('sample',vertices);
          // Average the actual oriented side triangles at each original ring
          // vertex. Inner/outer slots are separate, including the periodic
          // seam. End annuli retain their hard planar section normals.
          const position=tube.attributes.position,normal=tube.attributes.normal,
            sums=new Float64Array(ringVertices*6),a0=p(),b0=p(),d0=p();
          for(let i=0;i<lengths;i+=3){
            a0.fromBufferAttribute(position,i);
            const face=b0.fromBufferAttribute(position,i+1).sub(a0).cross(d0.fromBufferAttribute(position,i+2).sub(a0));
            for(let j=0;j<3;j++){
              const n=wallSlots[i+j]*3;sums[n]+=face.x;sums[n+1]+=face.y;sums[n+2]+=face.z;
            }
          }
          for(let i=0;i<sums.length;i+=3){
            const length=Math.hypot(sums[i],sums[i+1],sums[i+2]);
            if(length>0){sums[i]/=length;sums[i+1]/=length;sums[i+2]/=length;}
          }
          for(let i=0;i<lengths;i++){
            const n=wallSlots[i]*3;
            if(sums[n]||sums[n+1]||sums[n+2])normal.setXYZ(i,sums[n],sums[n+1],sums[n+2]);
          }
          normal.needsUpdate=true;
          tube.addGroup(0,lengths,0);tube.addGroup(lengths,vertices.length/3-lengths,1);
          const partial=crossesPort(v,zA)||crossesPort(v,zB);
          if(partial){
            const original=tube;tube=clipVesselTube(original,zA,zB,v);
            pools.sample.delete(original);original.dispose();
            // A clipped vessel may have its true axis outside the window.
            // Probe its retained wall, without publishing a new fake axis.
            if(!pV.userData.probeZ)pV.userData.probeZ=pV.userData.axes.slice(0,-1);
            pV.userData.probeZ.push((Math.max(z-r,zA)+Math.min(z+r,zB))*.5);
            if(j===Math.floor(ports.length/2)){
              const P=tube.attributes.position,group=tube.groups[1];
              for(const end of ends){
                let best=0,lip=null;
                for(let i=group.start;i<group.start+group.count;i+=3){
                  if([0,1,2].some(j=>P.getX(i+j)!==Math.fround(end)))continue;
                  const a=p().fromBufferAttribute(P,i),b=p().fromBufferAttribute(P,i+1),c=p().fromBufferAttribute(P,i+2),
                    area=b.clone().sub(a).cross(c.clone().sub(a)).lengthSq();
                  if(area>best){best=area;lip=a.add(b).add(c).multiplyScalar(1/3).toArray();}
                }
                if(lip)pV.userData[end===ends[0]?'frontLip':'rearLip']=lip;
                else delete pV.userData[end===ends[0]?'frontLip':'rearLip'];
              }
            }
          }else if(pV.userData.probeZ)pV.userData.probeZ.push(z);
          const node=mesh(pV,k+'-longitudinal-vessel-'+v.ordinal,tube,[vesselDark[k],vesselLight[k]]);
          node.userData={lumenUnfilled:true,innerRadius:inside,outerRadius:r,anatomicalY:o.y};
        }
      }
    }
    function buildSample(q,hData,z0,z1) {
      clear('sample',cut);
      cut.userData={section:q.params.section,min:z0,max:z1,trueBox:true};
      const layers=q.geometry.layers,openings=hData.filter(p=>p.section.openingClip);
      const clip=q.geometry.midrib.clip,steps=Math.max(7,Math.ceil((z1-z0)*11)),
        ribLo=clip?.min*WIDTH,ribHi=clip?.max*WIDTH,
        // Reuse the existing skin resolution. Only introduce the actual
        // two cuts where cortex begins/ends, not a second grid for a sliver.
        lowerRows=clip?surfaceRows(z0,z1,steps,openings,[ribLo,ribHi]):null,
        upperRows=clip?surfaceRows(z0,z1,steps,[],
          lowerRows.filter(z=>z>=ribLo&&z<=ribHi)):null;
      for(const layer of layers){
        const id=layer.id;
        if(id==='cuticle'||id==='upper-epidermis'||id==='lower-epidermis'||id==='lower-cuticle'){
          const top=id==='cuticle'||id==='upper-epidermis',
            mat=id==='cuticle'?upperCut:id==='upper-epidermis'?upperEpi:id==='lower-epidermis'?lowerEpi:lowerCut;
          const capMat=id==='upper-epidermis'?upperEpiFace:id==='lower-epidermis'?lowerEpiFace:null;
          makePlate('sample',cut,'sample-'+id,z0,z1,LOCAL_LENGTH,layer.yMin,layer.yMax,top?[]:openings,mat,'paper',capMat,
            id==='cuticle'?{lower:true}:id==='lower-cuticle'?{upper:true}:{},top?upperRows:lowerRows);
        }
      }
      const b=cellBodies(q,hData), pal=group(cut,'sample-palisade'),sp=group(cut,'sample-spongy'),
        gaps=group(cut,'sample-air-spaces');
      ellipses(pal,'palisade-column-cells',b.p,pCell);
      cutPalisade(pal,b.section);
      ellipses(sp,'spongy-separated-cells',b.s,sCell);
      airSpace=locateAirSpace(q.geometry,b.s);
      airSpaceFront=locateAirSpace(q.geometry,b.s,-1);
      // Air is left as actual unfilled space. This only records what to
      // highlight; there is no fluid-coloured volume occupying the gaps.
      gaps.userData={unfilled:true,liquid:false,model:true};
      if(hData.some(p=>p.section.centerInside||p.section.openingClip)) {
        const g=group(cut,'sample-substomatal-chamber-marks');
        for(const a of hData.filter(p=>p.section.centerInside||p.section.openingClip)){
          const z=a.outletZ??a.z;
          const span=range(0,PI,18).map(t=>p(a.x+.344*Math.cos(t),height(a.x,z,-.73)+.30*Math.sin(t),cap(z+.015,z0,z1)));
          const o=line('sample',g,'substomatal-air-outline-'+a.id,span,airMark);
          o.userData={outlineOnly:true,stoma:a.id};
        }
      }
      stomaCopies(cut,'sample',hData,z0,z1);
      addVascular(q,cut,lowerRows);
    }

    const plumeNodes=Array.from({length:8},(_,i)=>{
      const o=group(vapors,'vapor-cue-'+(i+1)), shaft=mesh(o,'outward-direction-line',rod,outBody,0,-.35,0),
        arrow=mesh(o,'outward-direction-tip',head,outTip,0,-.66,0);
      shaft.scale.y=.46;arrow.rotation.x=PI;
      const marks=Array.from({length:2},(_,j)=>mesh(o,'hollow-vapor-indicator-'+j,torus,outBody));
      return {o,marks,shaft,arrow};
    });
    function vaporCue(data,q,enabled,elapsed) {
      const visible=enabled&&q.flux.positive&&(mode==='whole'||q.flux.visibleAtWindow)&&data.length>0;
      vapors.userData={relativeValue:q.flux.value,relativeExact:q.flux.exact,outward:visible,requested:enabled,
        symbolOnly:true,notVisibleSteam:true,drawCountIndependentOfRelativeValue:true};
      vapors.visible=visible;
      for(let i=0;i<plumeNodes.length;i++){
        const obj=plumeNodes[i],a=data[i];
        obj.o.visible=visible&&!!a;
        if(!obj.o.visible)continue;
        const z=a.outletZ??a.z,y=height(a.x,z,-1),start=y-VAPOR_CUE_OUTSET;
        obj.o.position.set(a.x,start,z);obj.o.userData={source:a.id,poreCenter:[a.x,y,z],sourceCenter:[a.x,a.y,a.z],
           direction:[0,-1,0],startOutsideLowerSurface:true,relativeExact:q.flux.exact};
        for(let j=0;j<obj.marks.length;j++){
          const f=((Math.max(0,elapsed)/1450+j*.5+i*.139)%1);
          obj.marks[j].position.set(0,-.15-f*.72,0);
          obj.marks[j].scale.setScalar(.88+.31*f);
        }
      }
    }

    // Draw a constant CSS-pixel keyline along the projected leader. The last
    // few pixels taper to a hairline so a small lumen stays open. WebGL's
    // platform-dependent lineWidth cannot supply that profile.
    const ink=staticGeo(new T.BufferGeometry()),edge=new T.Color('#fffce6'),stroke=new T.Color('#193f37');
    const inkPos=new T.Float32BufferAttribute(new Float32Array(3*4*2*3),3),rgb=[],indices=[];
    for(let strip=0;strip<3;strip++){
      const tint=strip===1?stroke:edge;
      for(let k=0;k<4;k++)for(let side=0;side<2;side++){
        rgb.push(tint.r,tint.g,tint.b);
        if(k&&side===0){
          const i=strip*8+2*k;
          indices.push(i-2,i-1,i,i,i-1,i+1);
        }
      }
    }
    ink.setAttribute('position',inkPos);ink.setAttribute('color',new T.Float32BufferAttribute(rgb,3));ink.setIndex(indices);
    const pointer=mesh(hud,'leaf-selection-pointer',ink,flat('#ffffff',{vertexColors:true,side:T.DoubleSide,
      transparent:true,depthTest:false,depthWrite:false,forceSinglePass:true,toneMapped:false}));
    pointer.renderOrder=101;pointer.frustumCulled=false;
    function pointTo(screen,tipX,tipY,unitSize,vessel){
      const dx=tipX-screen.x,dy=tipY-screen.y,len=Math.hypot(dx,dy),span=len/unitSize;
      pointer.visible=span>10;
      if(!pointer.visible)return;
      const ux=dx/len,uy=dy/len,start=vessel?5:2,head=Math.min(12,span*.65),p0=p();
      // Three adjoining ribbons in the camera plane, an ivory edge on
      // either side of the ink. Only the existing line touches the target.
      const stations=[[start,.30,0],[head,3.7,1.15],[head,1.16,1.05],[span,1.16,1.05]];
      let i=0;
      for(let strip=0;strip<3;strip++)for(const [along,half,trim] of stations){
        const offsets=[-half-trim,-half,half,half+trim];
        for(const side of [strip,strip+1]){
          const cross=offsets[side];
          p0.set(screen.x+(ux*along-uy*cross)*unitSize,screen.y+(uy*along+ux*cross)*unitSize,-6)
            .applyMatrix4(camera.matrixWorld);
          inkPos.setXYZ(i++,p0.x,p0.y,p0.z);
        }
      }
      inkPos.needsUpdate=true;
    }

    const labelCan=root.document.createElement('canvas');
    labelCan.width=420;labelCan.height=102;
    const labelTex=staticGeo(new T.CanvasTexture(labelCan));
    labelTex.colorSpace=T.SRGBColorSpace;labelTex.minFilter=T.LinearFilter;labelTex.generateMipmaps=false;
    const mark=add(hud,new T.Sprite(staticGeo(new T.SpriteMaterial({map:labelTex,depthTest:false,depthWrite:false,transparent:true}))));
    mark.name='leaf-selected-structure-label';mark.renderOrder=110;
    const badgePeg=mesh(hud,'selected-anchor-diamond',unit,flat('#ba8844'));
    const leaderGeo=staticGeo(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,0],3)));
    const leader=add(hud,new T.Line(leaderGeo,selectionLine));leader.name='leaf-selected-structure-lead';leader.frustumCulled=false;
    badgePeg.scale.setScalar(.055);leader.renderOrder=100;hud.visible=false;
    let labelKey='',current=null,mode='sample',currentView='orbit',drawn=false,dead=false,oldWhole='',oldSample='',
      oldWindow='',w=1,h=1,lastDPR=0,lastFrame='',anchors={},airSpace=null,airSpaceFront=null,airSpaceNow=null;
    const scratch=p(),normal=p(),aTmp=p(),bTmp=p();
    const shellSides={'sample-cuticle':'upper','sample-upper-epidermis':'upper',
      'sample-lower-cuticle':'lower','sample-lower-epidermis':'lower'};
    const tagSides={cuticle:'upper','upper-epidermis':'upper','lower-cuticle':'lower',
      'lower-epidermis':'lower',stoma:'lower','guard-cells':'lower'};
    const sight=new T.Raycaster(),sightUV=new T.Vector2(),sightPoint=p();
    function aimVessel(id,target){
      const bundle=cut.getObjectByName('sample-'+id),rim=bundle.userData;
      const dx=camera.getWorldDirection(normal).x;
      // On an oblique cut use the near opening, not a projected point on
      // the far side of a cell. A subpixel edge is not a readable opening.
      if(rim.frontLip&&(currentView==='front'||Math.abs(dx)*rim.diameter*h/(camera.top-camera.bottom)>=.5)){
        target.fromArray(dx>=0?rim.frontLip:rim.rearLip);
        return true;
      }
      // At a grazing angle only show the line if the actual bundle can
      // be seen. Opaque skin or mesophyll in front is not the selected tube.
      const skin=[],body=[];
      cut.traverseVisible(n=>{
        if(n.isMesh&&(Array.isArray(n.material)||!n.material.transparent)){
          n.updateWorldMatrix(true,false);
          (Object.hasOwn(shellSides,n.name)?skin:body).push(n);
        }
      });
      const reaches=()=>{
        const at=sightPoint.copy(target).project(camera);
        sight.setFromCamera(sightUV.set(at.x,at.y),camera);
        sight.far=sightPoint.copy(target).sub(sight.ray.origin).dot(sight.ray.direction);
        if(skin.some(n=>sight.intersectObject(n,false).length))return false;
        const first=sight.intersectObjects(body,false)[0];
        if(first?.object.parent===bundle){target.copy(first.point);return true;}
        return !first&&!rim.axes;
      };
      if(!rim.axes)return reaches();
      const original=target.clone(),side=dx<0?-1:1;
      for(const z of rim.probeZ??rim.axes){
        target.set(original.x,height(original.x,z,rim.normalizedY),z);
        if(reaches())return true;
      }
      for(const x of vesselChecks){
        const xx=x*side;
        for(const z of rim.probeZ??rim.axes){
          target.set(xx,height(xx,z,rim.normalizedY),z);
          if(reaches())return true;
        }
      }
      target.copy(original);
      return false;
    }
    function aimMidrib(q,target){
      const rim=q.geometry.midrib.clip, rib=cut.getObjectByName('sample-midrib');
      if(!rim||!rib?.visible)return false;
      const cortex=rib.children.filter(n=>n.visible&&n.isMesh&&n.name.startsWith('midrib-cortical-')),
        opaque=m=>m?.visible&&!m.transparent&&m.depthWrite,skin=[],tissue=[];
      if(!cortex.length)return false;
      cut.updateWorldMatrix(true,true);
      cut.traverseVisible(n=>{
        if(!n.isMesh||cortex.includes(n)||![n.material].flat().some(opaque))return;
        (Object.hasOwn(shellSides,n.name)?skin:tissue).push(n);
      });
      const blocks=hit=>opaque(Array.isArray(hit.object.material)?
        hit.object.material[hit.face.materialIndex]:hit.object.material);
      const reaches=point=>{
        const ndc=sightPoint.copy(point).project(camera);
        if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)return false;
        sight.setFromCamera(sightUV.set(ndc.x,ndc.y),camera);
        sight.far=sightPoint.copy(point).sub(sight.ray.origin).dot(sight.ray.direction)+.018;
        const hit=sight.intersectObjects(cortex,false)[0];
        if(!hit)return false;
        sight.far=hit.distance-.002;
        if(skin.some(n=>sight.intersectObject(n,false).some(blocks))||
           sight.intersectObjects(tissue,false).some(blocks))return false;
        target.copy(hit.point);
        return true;
      };
      const z=(rim.min+rim.max)*WIDTH*.5, aim=camera.getWorldDirection(normal),
        end=(aim.x<0?1:-1)*LOCAL_LENGTH*.981, upper=aim.y<0?.54:-.54;
      // Try the original local region, then the real near cut and its two
      // cortex bands. A foreground blade cell is not part of the midrib.
      if(reaches(target))return true;
      for(const x of [end,end*.6,-end*.6])for(const y of [upper,-upper,0])
        if(reaches(aTmp.set(x,height(x,z,y),z)))return true;
      return false;
    }
    function interiorAnchorOccluded(selectedGroup){
      // An interior anchor needs a clear view through skin and other tissue.
      // A selected mesophyll layer's own cells are not a foreign obstruction.
      const opaque=m=>m?.visible&&!m.transparent&&m.depthWrite,
        blocks=hit=>{
          const m=hit.object.material;
          return opaque(Array.isArray(m)?m[hit.face.materialIndex]:m);
        };
      // At either pole the real skin normally settles the answer without an
      // intersection scan of the many instanced cells inside the section.
      for(const g of cut.children){
        if(!g.visible||!Object.hasOwn(shellSides,g.name))continue;
        g.updateWorldMatrix(true,false);
        if(sight.intersectObject(g,false).some(blocks))return true;
      }
      const tissue=[];
      for(const g of cut.children){
        if(!g.visible||g.name===selectedGroup||!['sample-palisade','sample-spongy','sample-stomata','sample-midrib'].includes(g.name))continue;
        g.traverseVisible(o=>{
          if(!o.isMesh||![o.material].flat().some(opaque))return;
          o.updateWorldMatrix(true,false);tissue.push(o);
        });
      }
      return sight.intersectObjects(tissue,false).some(blocks);
    }
    function targetHiddenByTissue(id,target){
      const side=tagSides[id],pocket=id==='air-spaces',mesophyll=id==='palisade'||id==='spongy';
      if(!side&&!pocket&&!mesophyll)return false;
      const plane=sightPoint.copy(target).project(camera);
      sight.setFromCamera(sightUV.set(plane.x,plane.y),camera);
      sight.far=sightPoint.copy(target).sub(sight.ray.origin).dot(sight.ray.direction)-.025;
      if(pocket||mesophyll)return interiorAnchorOccluded(mesophyll?'sample-'+id:undefined);
      const skin=cut.children.filter(n=>n.visible&&Object.hasOwn(shellSides,n.name));
      skin.forEach(n=>n.updateWorldMatrix(true,false));
      const first=sight.intersectObjects(skin,false)[0];
      if(first&&shellSides[first.object.name]!==side)return true;
      // A sightline from the other side can pass through a true pore or the
      // peel's edge yet still meet an actual interior cell before the anchor.
      if((side==='upper'?sight.ray.direction.y:-sight.ray.direction.y)<=.04)return false;
      if(first)sight.far=Math.min(sight.far,first.distance-.025);
      const body=[];
      for(const g of cut.children){
        if(g.name!=='sample-spongy'&&g.name!=='sample-palisade'&&
           !(side==='upper'&&g.name==='sample-stomata'))continue;
        g.traverseVisible(n=>{
          if(n.name==='spongy-separated-cells'||n.name==='palisade-column-cells'||
             n.name==='palisade-section-solids'||n.name==='palisade-section-grains'||n.name.startsWith('guard-cell-')){
            n.updateWorldMatrix(true,false);body.push(n);
          }
        });
      }
      return sight.intersectObjects(body,false).length>0;
    }
    // Cache only real, static geometric bounds, never a sight or badge
    // decision. Each new section owns new meshes; a changed instance or
    // world transform invalidates its bound before the next live aim.
    const localWalls=new WeakMap(),worldWalls=new WeakMap(),wallInstance=new T.Mesh(unit,[]),
      wallMatrix=new T.Matrix4(),wallAt=p(),wallHits=[],
      earlyWall=m=>m?.visible&&!m.transparent&&m.depthWrite,
      wallOpaque=m=>earlyWall(m)&&m.colorWrite&&m.opacity>0,
      innerWalls=new Set(['sample-palisade','sample-spongy','sample-stomata','sample-midrib']);
    function wallRecord(node){
      const geo=node.geometry,position=geo.getAttribute('position'),version=node.instanceMatrix?.version;
      let local=localWalls.get(geo);
      if(local?.position!==position||local.version!==position.version){
        local={position,version:position.version,box:new T.Box3().setFromBufferAttribute(position)};localWalls.set(geo,local);
      }
      const old=worldWalls.get(node);
      if(old?.local===local&&old.version===version&&old.count===node.count&&old.world.equals(node.matrixWorld))return old;
      const world=node.matrixWorld.clone(),box=b=>local.box.clone().applyMatrix4(b).expandByScalar(2e-6),
        span=node.name==='palisade-section-solids'?'solid':node.name==='palisade-section-grains'?'grain':null,
        record={node,geo,world,version,count:node.count,local,instances:node.isInstancedMesh?[]:null,bounds:null,parts:null};
      if(record.instances){
        for(let i=0;i<node.count;i++){
          node.getMatrixAt(i,wallMatrix);
          const matrix=new T.Matrix4().multiplyMatrices(world,wallMatrix);
          record.instances.push({matrix,bounds:box(matrix)});
        }
      }else{
        record.bounds=box(world);
        if(span&&node.parent.userData.cutCellSpans){
          // A private ray-only geometry view shares the exact original
          // vertices. Only the intersected cell ranges reach Three; the
          // drawn mesh and its own draw range are not touched.
          const proxy=new T.BufferGeometry();proxy.attributes=geo.attributes;proxy.boundingBox=local.box;
          record.proxy=proxy;
          record.parts=node.parent.userData.cutCellSpans.filter(part=>part[span][1]).map(part=>({
            range:part[span],bounds:part.box.clone().applyMatrix4(world)
          }));
        }
      }
      worldWalls.set(node,record);return record;
    }
    function wallBoxWithin(box){
      const at=sight.ray.intersectBox(box,wallAt);
      return at&&(at.distanceToSquared(sight.ray.origin)<=sight.far*sight.far+1e-7||box.containsPoint(sight.ray.origin));
    }
    function rayWall(records,any,opaque=wallOpaque){
      let best=null;
      const testMesh=o=>{
        wallHits.length=0;o.raycast(sight,wallHits);
        const mat=o.material;
        for(const hit of wallHits){
          if(!opaque(Array.isArray(mat)?mat[hit.face.materialIndex]:mat))continue;
          if(!best||hit.distance<best.distance)best=hit;
          if(any)return true;
        }
        return false;
      };
      for(const {node,geo,instances,bounds,parts,proxy,world} of records){
        if(!node.layers.test(sight.layers))continue;
        if(instances){
          wallInstance.geometry=geo;wallInstance.material=node.material;
          for(const g of instances){
            if(!wallBoxWithin(g.bounds))continue;
            wallInstance.matrixWorld.copy(g.matrix);
            if(testMesh(wallInstance))return best;
          }
        }else if(wallBoxWithin(bounds)){
          if(parts){
            wallInstance.geometry=proxy;wallInstance.material=node.material;wallInstance.matrixWorld.copy(world);
            for(const part of parts)if(wallBoxWithin(part.bounds)){
              proxy.setDrawRange(...part.range);
              if(testMesh(wallInstance))return best;
            }
          }else if(testMesh(node))return best;
        }
      }
      return best;
    }
    const wallOffsets=[2,4,7,10].flatMap(r=>Array.from({length:8},(_,i)=>{
      const t=i*PI/4;return [Math.cos(t)*r,Math.sin(t)*r];
    }));
    function aimMesophyll(id,target) {
      const group=cut.getObjectByName('sample-'+id);
      if(!group?.visible)return false;
      const own=[],foreign=[],near=[];
      cut.updateWorldMatrix(true,true);
      for(const g of cut.children)g.traverseVisible(o=>{
        if(!o.isMesh)return;
        const mat=Array.isArray(o.material)?o.material:[o.material],
          visible=mat.some(wallOpaque),
          ahead=g!==group&&(innerWalls.has(g.name)||(o===g&&Object.hasOwn(shellSides,o.name)))&&mat.some(earlyWall);
        if(!visible&&!ahead)return;
        const row=wallRecord(o);
        if(visible)(g===group?own:foreign).push(row);
        if(ahead)near.push(row);
      });
      // Preserve the earlier physical occlusion rule before trying a
      // nearby face, including below the leaf. Bound it with the same
      // current geometry but keep its original material/depth threshold.
      const ndc=sightPoint.copy(target).project(camera),x=ndc.x,y=ndc.y;
      sight.setFromCamera(sightUV.set(x,y),camera);
      sight.far=sightPoint.copy(target).sub(sight.ray.origin).dot(sight.ray.direction)-.025;
      if(rayWall(near,true,earlyWall))return false;
      const cellBounds=id==='palisade'&&own.every(({node:n})=>!n.isInstancedMesh||n.count===0)&&
        group.userData.cutCellBounds?.map(b=>b.clone().applyMatrix4(group.matrixWorld));
      const wall=(dx,dy)=>{
        const u=x+2*dx/w,v=y+2*dy/h;
        if(Math.abs(u)>1||Math.abs(v)>1)return null;
        sight.setFromCamera(sightUV.set(u,v),camera);sight.far=camera.far;
        if(cellBounds?.length&&!cellBounds.some(b=>sight.ray.intersectsBox(b)))return null;
        const hit=rayWall(own,false);
        if(!hit)return null;
        sight.far=hit.distance-2e-6;
        return rayWall(foreign,true)?null:hit.point;
      };
      // The nominal layer midpoint may be empty and its projected pin may
      // sit on another tissue behind it. Preserve an already-correct view;
      // otherwise find an actual unobstructed face in the same local patch.
      if(wall(0,0))return true;
      const px=cap(h/325,.85,2.3);
      const spot=(dx,dy)=>{
        const point=wall(dx,dy);
        if(!point||!(wall(dx+.65,dy)||wall(dx-.65,dy)||wall(dx,dy+.65)||wall(dx,dy-.65)))return false;
        target.copy(point);return true;
      };
      for(const [x,y] of wallOffsets)if(spot(x*px,y*px))return true;
      if(id==='spongy'){
        // The leaf's narrow edge can leave only a few separated cells.
        // Use the nearest real instance centers as candidates instead of
        // calling that material hidden because its midpoint is air.
        const candidates=[];
        for(const {instances} of own)if(instances)for(const {matrix} of instances){
          aTmp.setFromMatrixPosition(matrix).project(camera);
          const dx=(aTmp.x-x)*w*.5,dy=(aTmp.y-y)*h*.5,d=Math.hypot(dx,dy);
          if(d>26*px)continue;
          let at=candidates.length;
          while(at&&candidates[at-1].d>d)at--;
          if(at<8){candidates.splice(at,0,{dx,dy,d});if(candidates.length>8)candidates.pop();}
        }
        for(const c of candidates)if(spot(c.dx,c.dy))return true;
      }
      return false;
    }
    // A side-of-leaf tag is not a visibility certificate. The same-side
    // cuticle, a foreground blade cell or rib can hide the actual target.
    // Keep existing correct anchors and the conservative occlusion rule;
    // for a wrong skin pointer seek only a nearby, genuinely exposed face.
    function surfaceTagHidden(id,target){
      const skin=id!=='stoma'&&id!=='guard-cells',
        group=cut.getObjectByName(skin?'sample-'+id:'sample-stomata');
      if(!group)return true;
      const ndc=sightPoint.copy(target).project(camera),x=ndc.x,y=ndc.y;
      if(Math.abs(x)>1||Math.abs(y)>1)return false;
      const own=[],foreign=[];
      cut.updateWorldMatrix(true,true);
      for(const g of cut.children)g.traverseVisible(o=>{
        if(o.isMesh&&[o.material].flat().some(wallOpaque))
          (g===group?own:foreign).push(wallRecord(o));
      });
      sight.setFromCamera(sightUV.set(x,y),camera);
      sight.far=sightPoint.copy(target).sub(sight.ray.origin).dot(sight.ray.direction)-.001;
      const obstacle=rayWall(foreign,false);
      if(!obstacle)return false;
      sight.far=obstacle.distance+2e-6;
      if(rayWall(own,true))return false;
      // The pore and the retained guard lip have their own physical anchor
      // and pin-size rules. Do not redirect them to a different opening.
      if(!skin)return true;
      const wall=(dx,dy)=>{
        const u=x+2*dx/w,v=y+2*dy/h;
        if(Math.abs(u)>1||Math.abs(v)>1)return null;
        sight.setFromCamera(sightUV.set(u,v),camera);sight.far=camera.far;
        const hit=rayWall(own,false);
        if(!hit)return null;
        sight.far=hit.distance-2e-6;
        return rayWall(foreign,true)?null:hit.point;
      };
      const px=cap(h/325,.85,2.3);
      for(const [dx,dy] of wallOffsets){
        const u=dx*px,v=dy*px,point=wall(u,v);
        if(point&&(wall(u+.65,v)||wall(u-.65,v)||wall(u,v+.65)||wall(u,v-.65))){
          target.copy(point);return false;
        }
      }
      return true;
    }
    // A very thin clipped guard lip may not have a drawable Float32
    // cross-section. Cache its real surface witness for this mesh, not for
    // a particular camera: free orbit must not redo the ray.
    const clippedGuardAims=new WeakMap();
    let guardPinNow=.055;
    function clippedGuardAim(guard,side,lo,hi,nominal) {
      const lip=cut.getObjectByName('guard-cell-'+guard.id+'-'+(side<0?'inner':'outer'));
      if(!lip||hi-lo<MIN_RENDERED_OPENING)return null;
      if(clippedGuardAims.has(lip))return clippedGuardAims.get(lip);
      lip.updateWorldMatrix(true,false);
      const geometry=lip.geometry;if(!geometry.boundingBox)geometry.computeBoundingBox();
      const width=Math.min(hi-lo,geometry.boundingBox.max.z-geometry.boundingBox.min.z);
      let aim=null;
      if(width>=MIN_RENDERED_OPENING){
        const ray=new T.Raycaster(),e=Math.min(1e-7,width*.125);
        for(const [dx,dz] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
          const x=nominal.x+dx*e,z=nominal.z+dz*e;
          ray.set(p(x,nominal.y-2,z),p(0,1,0));
          const hits=ray.intersectObject(lip,false),low=hits[0]?.point.y,high=hits[hits.length-1]?.point.y;
          if(!(high-low>=MIN_RENDERED_OPENING))continue;
          const target=nominal.y>=low&&nominal.y<=high?nominal:p(x,(low+high)*.5,z);
          aim={target,pin:Math.min(.055,width*.30,(high-low)*.30)};
          break;
        }
      }
      clippedGuardAims.set(lip,aim);return aim;
    }
    function locateAnchors(q,holes,mode,view) {
      guardPinNow=.055;
      const G=q.geometry,z=(G.window.min+G.window.max)*.5*WIDTH,
        layers=Object.fromEntries(G.layers.map(l=>[l.id,l])),
        front=G.window.max*WIDTH,x=-.36;
      const sampleZ=Math.min(front,z+.38);
      const out=Object.fromEntries(Object.values(layers).map(l=>[l.id,
        p(x,height(x,sampleZ,(l.yMin+l.yMax)*.5),sampleZ)]));
      airSpaceNow=mode==='sample'&&view==='front'&&!G.midrib.visible?airSpaceFront:airSpace;
      if(mode==='sample'&&airSpaceNow)out['air-spaces']=airSpaceNow.xyz;
      const hole=holes.find(p=>p.section.centerInside)||holes.find(p=>p.section.openingClip),
        guard=holes.find(p=>p.section.centerInside&&p.section.guardClips.length)||holes.find(p=>p.section.guardClips.length);
      if(hole) {
        const z=hole.outletZ??hole.z;
        out.stoma=p(hole.x,height(hole.x,z,-1)-guardOffset(.1),z);
      }
      if(guard){
        const lips=guard.section.guardClips;
        const {clip,side}=lips.reduce((a,b)=>a.clip.max-a.clip.min>=b.clip.max-b.clip.min?a:b);
        // The pointer follows the retained lip, not the old full-width envelope.
        const end=guard.z+side*(guard.halfGap+guardSpan(guard,side)),
          lo=side<0?Math.max(clip.min*WIDTH,end):clip.min*WIDTH,
          hi=side>0?Math.min(clip.max*WIDTH,end):clip.max*WIDTH,z=(lo+hi)*.5;
        const nominal=p(guard.x,height(guard.x,z,-1)-guardOffset(.14),z);
        if(mode==='sample'&&!guard.section.centerInside){
          const aim=clippedGuardAim(guard,side,lo,hi,nominal);
          if(aim){out['guard-cells']=aim.target;guardPinNow=aim.pin;}
          else guardPinNow=0;
        }else out['guard-cells']=nominal;
      }
      const capX = mode==='sample'&&view==='front'&&G.midrib.visible?-LOCAL_LENGTH:.31;
      if(G.midrib.visible)out.midrib=p(capX,height(capX,0,0),(G.midrib.clip.max+G.midrib.clip.min)*.5*WIDTH);
      for(const k of ['xylem','phloem'])if(G.midrib[k].visible){
        const t=G.midrib[k],cz=(t.clip.max+t.clip.min)*.5*WIDTH;
        const lip=mode==='sample'&&view==='front'&&cut.getObjectByName('sample-'+k)?.userData.frontLip;
        out[k]=lip?p(...lip):p(capX,height(capX,cz,t.y),cz);
      }
      if(mode==='sample'){
        // Both lower tissues have the same through-pore. Use the same
        // inter-pore column for their distinct depths, not the old generic
        // point that can move from cuticle into air as the stoma opens.
        const skinX=.035, skinZ=Math.min(sampleZ,z+(front-z)*.76);
        for(const id of ['lower-epidermis','lower-cuticle']){
          const l=layers[id];
          out[id]=p(skinX,height(skinX,skinZ,(l.yMin+l.yMax)*.5),skinZ);
        }
      }
      out.window=p(0,height(0,z,1.02)+(mode==='whole'?WINDOW_LIFT:0),z);
      return out;
    }
    function drawBadge(text,id) {
      if(labelKey===id+'|'+text)return;
      labelKey=id+'|'+text;
      const c=labelCan.getContext('2d'), W=labelCan.width,H=labelCan.height;
      c.clearRect(0,0,W,H);
      c.beginPath();c.ellipse(W*.5,H*.5,W*.5-4,H*.5-4,0,0,TAU);
      c.fillStyle='#fffdf2';c.fill();c.strokeStyle='#b2c5a3';c.lineWidth=5;c.stroke();
      c.fillStyle=layerColors[id]||'#668554';
      c.beginPath();c.arc(44,H*.5,13,0,TAU);c.fill();
      c.font='bold 58px Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillStyle='#345e48';
      c.fillText(text,W*.545,H*.47,W*.78);
      labelTex.needsUpdate=true;
    }
    // A direct selection belongs to this cut, camera and physical triangle.
    // A changed view goes back to the ordinary visibility search.
    const contacts=new WeakMap();
    let pickNumber=0,contact=null,framedForLabel=false;
    function pickTissue(clientX,clientY){
      if(!hasPresented()||mode!=='sample'||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const r=committedFrame.surface,u=(clientX-r.left)/r.width,v=(clientY-r.top)/r.height;
      if(u<0||u>1||v<0||v>1)return null;
      const {eye,drawn}=committedFrame.model;
      sight.setFromCamera(sightUV.set(2*u-1,1-2*v),eye);sight.far=eye.far;
      if(hud.visible&&mark.visible&&sight.intersectObject(mark,false).length)return null;
      const faces=[];
      cut.traverseVisible(n=>{
        if(drawn.has(n))faces.push(n);
      });
      // Clear cortex reveals the vascular bands. A solid face in front of
      // either band still wins. Empty stoma and air space have no proxy.
      const hit=sight.intersectObjects(faces,false).find(h=>{
        const materials=h.object.material,m=Array.isArray(materials)?materials[h.face?.materialIndex]:materials;
        if(!m?.visible||!m.colorWrite||!(m.opacity>0)||h.object.name==='midrib-cortical-tissue')return false;
        const groups=drawn.get(h.object);
        if(!Array.isArray(materials))return groups?.has(null)===true;
        // Only a face in one of the material groups which actually wrote
        // visible colour participates in the committed cut's picking.
        const i=3*h.faceIndex;
        return !!groups&&Number.isInteger(i)&&[...groups].some(g=>g&&g.materialIndex===h.face?.materialIndex&&i>=g.start&&i+2<g.start+g.count);
      });
      if(!hit)return null;
      for(let node=hit.object;node&&node!==cut;node=node.parent){
        const id=node.name==='sample-stomata'?'guard-cells':node.name.slice(7);
        if(node.name.startsWith('sample-')&&Object.hasOwn(layerColors,id)&&anchors[id]){
          const ticket=Object.freeze({id,number:++pickNumber});
          contacts.set(ticket,{ticket,point:hit.point.clone(),cut:oldSample,view:currentView,
            framedForLabel,direction:camera.getWorldDirection(p())});
          return ticket;
        }
      }
      return null;
    }
    function followHUD(q,enabled,usable) {
      const sel=q.highlight, target=anchors[sel?.id];
      hud.visible=enabled&&mode==='sample'&&sel?.selected===true&&sel.visible===true&&!!target;
      if(!hud.visible)return;
      // A true internal anchor can project onto the opposite visible tissue.
      // Keep the selected name, but do not draw an x-ray pointer onto it.
      const vessel=sel.id==='xylem'||sel.id==='phloem';
      const mesophyll=sel.id==='palisade'||sel.id==='spongy';
      const direct=contact&&contact.direction.dot(camera.getWorldDirection(normal))>1-1e-12;
      if(direct)target.copy(contact.point);
      const occluded=direct?false:vessel?!aimVessel(sel.id,target):sel.id==='midrib'?!aimMidrib(q,target):
        mesophyll?!aimMesophyll(sel.id,target):targetHiddenByTissue(sel.id,target)||
          (Object.hasOwn(tagSides,sel.id)&&surfaceTagHidden(sel.id,target));
      drawBadge(sel.label+(occluded?'（遮挡）':''),sel.id);
      const screen=scratch.copy(target).applyMatrix4(camera.matrixWorldInverse),
        unitSize=(camera.top-camera.bottom)/h,
        labelW=Math.min(w*.29,140),labelH=labelW*102/420,
        left=camera.left+(labelW*.5+11)*unitSize,right=camera.right-(labelW*.5+11)*unitSize,
        placement=screen.y>(usable.bottom+usable.top)*.50?1:-1,
        low=camera.bottom+(labelH*.55+10)*unitSize,high=camera.top-(labelH*.55+10)*unitSize;
      let x=cap(screen.x+(screen.x<0?-1:1)*.45,left,right),
        y=placement>0?Math.min(high,usable.top+(labelH*.65+9)*unitSize)
          :Math.max(low,usable.bottom-(labelH*.65+9)*unitSize);
      // Zoom is intentionally allowed to crop. Do not repay that freedom
      // with an opaque plaque over the newly enlarged teaching specimen.
      // Reserve the full plaque where real specimen bounds leave a gutter;
      // otherwise the existing DOM name and a short physical leader remain.
      let compact=false;
      if(usable.cropped){
        const hx=labelW*.5*unitSize,hy=labelH*.5*unitSize,gap=3*unitSize;
        const free=([u,v])=>u+hx+gap<=usable.left||u-hx-gap>=usable.right||
          v+hy+gap<=usable.bottom||v-hy-gap>=usable.top||
          ((v+hy+gap<=usable.bladeBottom||v-hy-gap>=usable.bladeTop)&&
            usable.cueSpans.every(([a,b])=>u+hx+gap<=a||u-hx-gap>=b));
        const positions=[[x,y],[x,high],[x,low],[left,y],[right,y],[left,high],
          [right,high],[left,low],[right,low]];
        const place=positions.find(free);
        if(place)[x,y]=place;else compact=true;
      }
      mark.visible=!compact;
      const lab=aTmp.set(x,y,-6).applyMatrix4(camera.matrixWorld);
      mark.position.copy(lab);mark.scale.set(labelW*unitSize,labelH*unitSize,1);
      const c=leaderGeo.getAttribute('position');
      const dx=screen.x-x,dy=screen.y-y,
        border=usable.cropped&&!compact?Math.hypot(dx/(labelW*.5*unitSize),dy/(labelH*.5*unitSize)):0,
        fullX=border>1?x+dx/border:x,fullY=border>1?y+dy/border:y-placement*labelH*.50*unitSize,
        tipX=compact?cap(screen.x+(screen.x<0?1:-1)*12*unitSize,camera.left+3*unitSize,camera.right-3*unitSize):fullX,
        tipY=compact?cap(screen.y+(screen.y<0?1:-1)*12*unitSize,camera.bottom+3*unitSize,camera.top-3*unitSize):fullY;
      const lineEnd=bTmp.set(tipX,tipY,-6).applyMatrix4(camera.matrixWorld);
      c.setXYZ(0,target.x,target.y,target.z);c.setXYZ(1,lineEnd.x,lineEnd.y,lineEnd.z);c.needsUpdate=true;
      leader.visible=!occluded;
      badgePeg.position.copy(target);
      // The usual solid marker can obscure an entire narrow vessel. Leave
      // the end face open, with just the leader ending on the wall.
      const pin=sel.id==='air-spaces'?Math.min(.055,airSpaceNow.clearance*.82):
        sel.id==='midrib'?Math.min(.055,q.geometry.midrib.width*WIDTH*.30):sel.id==='guard-cells'?guardPinNow:.055;
      const hasPin=!occluded&&!vessel&&pin>=.009;
      // The final actual anchor may be cropped by the teacher's own zoom.
      // Retain a pin touching the visible edge: a sphere in this orthographic
      // view has a conservative projected radius at most its world scale.
      const outsideDistance=Math.hypot(Math.max(camera.left-screen.x,0,screen.x-camera.right),
        Math.max(camera.bottom-screen.y,0,screen.y-camera.top));
      const outsideFrame=!occluded&&outsideDistance>(hasPin?pin:0)+1e-7;
      if(outsideFrame){leader.visible=false;mark.visible=false;}
      if(leader.visible)pointTo(screen,tipX,tipY,unitSize,vessel);else pointer.visible=false;
      badgePeg.visible=hasPin&&!outsideFrame;badgePeg.scale.setScalar(pin);
      hud.userData={selected:sel.id,point:target.toArray(),notASeparateStructure:true,occluded,outsideFrame};
    }

    function fit(view,o,z0,z1,notes,directionCues) {
      currentView=view;
      const wholeView=mode==='whole', tendonFace=view==='front'&&!wholeView&&current.geometry.midrib.visible,
        target=[wholeView?-.25:0,.02,wholeView?0:(z0+z1)*.5],
        initial=wholeView?{azimuth:343,elevation:44,zoom:1}:defaults,
        // Whole/leaf-lamina front examines the wide surface cut. A vascular
        // specimen's end-on inspection looks along the true longitudinal
        // tubes (negative X), rather than through intact foreground leaf.
        use=view==='front'?{azimuth:tendonFace?270:wholeView?0:180,elevation:0}:view==='top'?{azimuth:0,elevation:90}:{...initial,...o};
      const eye=O.pose(use,target,49);
      camera.position.fromArray(eye.position);camera.up.fromArray(eye.up);camera.lookAt(...target);camera.updateMatrixWorld(true);
      const v=camera.matrixWorldInverse.elements,right=p(v[0],v[4],v[8]),up=p(v[1],v[5],v[9]);
      const maxX=wholeView?LENGTH:LOCAL_LENGTH,zA=wholeView?-WIDTH:z0,zB=wholeView?WIDTH:z1;
      // Bounds cover the curved slices, not an oversized empty leaf box.
      let left=Infinity,high=-Infinity,low=Infinity,r=-Infinity;
      function assess(x,y,z){
        const s=scratch.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
        left=Math.min(left,s.x); r=Math.max(r,s.x); high=Math.max(high,s.y); low=Math.min(low,s.y);
      }
      const rails=range(zA,zB,wholeView?56:23);
      for(const z of rails){
        const L=halfLength(z,maxX),samples=range(-L,L,wholeView?28:14);
        for(const x of samples)for(const y of [-1.055,1.08])assess(x,height(x,z,y),z);
      }
      left-=.065;r+=.065;high+=.065;low-=.065;
      if(wholeView){assess(-9.16,-.74,-.04);assess(-8.84,-.45,.04);}
      // Keep the same framing when only air humidity or the optional
      // direction hints change. The actual window and drawable openings
      // still determine this envelope; a hidden cue is never rendered.
      // The narrow vapor cues leave usable space beside them. Reserve their
      // complete projected motion, including the rings, even during a pause.
      const bladeBottom=low,bladeTop=high,cueSpans=[];
      for(const a of directionCues){
        const z=a.outletZ??a.z,y=height(a.x,z,-1)-VAPOR_CUE_OUTSET;
        assess(a.x,y-1,z);
        const end=scratch.x,start=scratch.set(a.x,y,z).applyMatrix4(camera.matrixWorldInverse).x;
        cueSpans.push([Math.min(start,end)-.10,Math.max(start,end)+.10]);
      }
      // Keep the scale of the frame that was tapped, even on first selection.
      // If that frame had no reserved margin, place the badge in a free gutter.
      const has=notes&&current.highlight.selected&&current.highlight.visible&&mode==='sample'&&
          (!contact||contact.framedForLabel),
        aspect=w/h, roomX=Math.max(w*.87,w-(w<520?29:68)),roomY=Math.max(h*.69,h-(has?111:61)),
        z=cap(finite(o?.zoom,1),.75,2.70), primary=Math.max((r-left)*h/(2*roomX),(high-low)*h/(2*roomY),wholeView?2.35:1.62),
        safe=Math.max((r-left)*h/(2*Math.max(w*.96,w-9)),(high-low)*h/(2*Math.max(h*.89,h-25))),
        F=o?.allowCrop===true?primary/z:Math.max(safe,primary/z),
        midX=(r+left)*.50,midY=(high+low)*.50;
      camera.position.addScaledVector(right,midX).addScaledVector(up,midY);
      camera.updateMatrixWorld(true);
      camera.top=F;camera.bottom=-F;camera.left=-F*aspect;camera.right=F*aspect;
      camera.updateProjectionMatrix();
      framedForLabel=has;
      followHUD(current,notes,{top:high-midY,bottom:low-midY,left:left-midX,right:r-midX,
        bladeBottom:bladeBottom-midY,bladeTop:bladeTop-midY,cueSpans:cueSpans.map(([a,b])=>[a-midX,b-midX]),
        cropped:o?.allowCrop===true&&z>1||!!contact&&!has});
    }

    // A frame number belongs to the renderer, not to any particular camera.
    // Check the actual Three traversal and retain only the meshes it drew.
    let pendingDraw=null;
    const sameCamera=f=>camera.matrixWorld.equals(f.eye.matrixWorld)&&
      camera.matrixWorldInverse.equals(f.eye.matrixWorldInverse)&&camera.layers.mask===f.eye.layers.mask&&
      camera.projectionMatrix.equals(f.eye.projectionMatrix)&&
      camera.projectionMatrixInverse.equals(f.eye.projectionMatrixInverse);
    // Object identity alone does not seal a draw: the original object can
    // temporarily submit a different triangle range or write no surface colour.
    const materialFields=Object.freeze(['visible','colorWrite','opacity','transparent','side','depthTest',
      'depthWrite','depthFunc','alphaTest','alphaHash','alphaToCoverage','stencilWrite','polygonOffset',
      'polygonOffsetFactor','polygonOffsetUnits']);
    function materialSnapshot(m){return {m,fields:materialFields.map(k=>m?.[k])};}
    function sameMaterial(saved,m,verified){
      if(!saved||saved.m!==m)return false;
      // Within one synchronous model walk, shared material identity needs
      // the live fields read only once. Each mesh's frozen snapshot must
      // still match. Actual draw callbacks never use this local cache.
      const prior=verified?.get(m);
      if(prior){
        for(let i=0;i<materialFields.length;i++)if(!Object.is(saved.fields[i],prior.fields[i]))return false;
      }else{
        for(let i=0;i<materialFields.length;i++)if(!Object.is(saved.fields[i],m?.[materialFields[i]]))return false;
        verified?.set(m,saved);
      }
      return true;
    }
    function sameAppearance(m,n,verified){
      const g=n.geometry,range=g.drawRange,groups=g.groups,mat=n.material;
      if(m.start!==range.start||m.countDraw!==range.count||m.groups.length!==groups.length)return false;
      for(let i=0;i<groups.length;i++){
        const a=m.groups[i],b=groups[i];
        if(a.group!==b||a.start!==b.start||a.count!==b.count||a.materialIndex!==b.materialIndex)return false;
      }
      if(Array.isArray(mat)){
        return mat.length===m.materials.length&&mat.every((part,i)=>sameMaterial(m.materials[i],part,verified));
      }
      return m.materials.length===1&&sameMaterial(m.materials[0],mat,verified);
    }
    function samePart(m,n,verified){
      return m&&m.geometry===n.geometry&&m.material===n.material&&m.world.equals(n.matrixWorld)&&
        m.count===n.count&&m.instances===n.instanceMatrix?.version&&
        m.position===n.geometry.attributes.position?.version&&m.index===n.geometry.index?.version&&sameAppearance(m,n,verified);
    }
    function sameModel(f){
      if(!sameCamera(f))return false;
      let count=0,ok=true;
      const verified=new Map();
      scene.traverseVisible(n=>{
        if(!n.isMesh||!camera.layers.test(n.layers)||n.material.visible===false)return;
        count++;if(!samePart(f.parts.get(n),n,verified))ok=false;
      });
      return ok&&count===f.parts.size;
    }
    function notePart(owner,s,c,geometry,material,group){
      const f=pendingDraw;if(!f)return;
      const m=f.parts.get(this),isMulti=Array.isArray(this.material),
        expected=isMulti?m?.groups.find(q=>q.group===group):null,
        selected=isMulti?m?.materials[expected?.materialIndex]:m?.materials[0];
      if(!f.open||owner!==renderer||s!==scene||c!==camera||!sameCamera(f)||
         !samePart(m,this)||geometry!==m.geometry||
         (isMulti?!expected:group!==null)||!sameMaterial(selected,material)){f.invalid=true;return;}
      if(!material.visible||!material.colorWrite||!(material.opacity>0))return;
      let drawn=f.drawn.get(this);
      if(!drawn){drawn=new Set();f.drawn.set(this,drawn);}
      drawn.add(isMulti?group:null);
    }
    scene.onBeforeRender=(owner,s,c,target)=>{
      const f=pendingDraw;if(!f)return;
      if(f.open||f.done||owner!==renderer||s!==scene||c!==camera||target!==null||!sameModel(f))f.invalid=true;
      f.open=true;
    };
    scene.onAfterRender=(owner,s,c)=>{
      const f=pendingDraw;if(!f)return;
      f.done=f.open&&owner===renderer&&s===scene&&c===camera&&sameModel(f);
      f.open=false;
    };
    function hasBody(f){
      const body=mode==='sample'?cut:physical;
      for(const mesh of f.drawn.keys())for(let n=mesh;n;n=n.parent)if(n===body)return true;
      return false;
    }
    function drawModel(){
      scene.updateMatrixWorld(true);
      const f={eye:camera.clone(),parts:new Map(),drawn:new Map()};
      scene.traverseVisible(n=>{
        if(!n.isMesh||!camera.layers.test(n.layers)||n.material.visible===false)return;
        const geo=n.geometry,mat=n.material;
        f.parts.set(n,{geometry:geo,material:mat,world:n.matrixWorld.clone(),count:n.count,
          instances:n.instanceMatrix?.version,position:geo.attributes.position?.version,index:geo.index?.version,
          start:geo.drawRange.start,countDraw:geo.drawRange.count,groups:geo.groups.map(g=>({
            group:g,start:g.start,count:g.count,materialIndex:g.materialIndex})),
          materials:(Array.isArray(mat)?mat:[mat]).map(materialSnapshot)});
        n.onAfterRender=notePart;
      });
      pendingDraw=f;
      try{renderer.render(scene,camera);}finally{pendingDraw=null;}
      return f.done&&!f.invalid&&sameModel(f)&&hasBody(f)?f:null;
    }

    let committedFrame=null;
    const readSurface=()=>{
      const r=canvas.getBoundingClientRect?.(),width=r?r.width:canvas.clientWidth,height=r?r.height:canvas.clientHeight;
      return Number.isFinite(width)&&Number.isFinite(height)&&width>1&&height>1?
        {width,height,left:r?.left??0,top:r?.top??0,dpr:root.devicePixelRatio||1}:null;
    };
    const sameSurface=(a,b)=>a&&b&&a.width===b.width&&a.height===b.height&&a.left===b.left&&a.top===b.top&&a.dpr===b.dpr;
    const readBuffer=()=>{
      const gl=renderer.getContext?.();
      if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
        renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()!==false)return null;
      const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
      const requestedWidth=Math.floor(w*lastDPR),requestedHeight=Math.floor(h*lastDPR);
      return Number.isSafeInteger(width)&&Number.isSafeInteger(height)&&width>1&&height>1&&
        width===requestedWidth&&height===requestedHeight&&canvas.width===width&&canvas.height===height?
        {gl,width,height}:null;
    };
    const sameBuffer=(a,b)=>a&&b&&a.gl===b.gl&&a.width===b.width&&a.height===b.height;
    const nonemptyFrame=()=>{
      const triangles=renderer.info?.render?.triangles;
      return Number.isSafeInteger(triangles)&&triangles>0;
    };
    function hasPresented(){
      if(!drawn||dead||!committedFrame||!sameSurface(committedFrame.surface,readSurface())||
        !sameBuffer(committedFrame.buffer,readBuffer())||!nonemptyFrame()||
        renderer.info?.render?.frame!==committedFrame.id||!sameModel(committedFrame.model)){drawn=false;return false;}
      return true;
    }
    function render(o={}) {
      const q=o.solution;
      drawn=false;committedFrame=null;
      if(dead||q?.ok!==true||!q.geometry?.stomata||!q.highlight||!q.flux)return false;
      const surface=readSurface(),gl=renderer.getContext?.();
      if(gl?.isContextLost?.()===true)return false;
      if(!surface)return undefined;
      const W=Math.round(canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1),
        H=Math.round(canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1),
        dpr=Math.min(root.devicePixelRatio||1,W>800?1.45:1.65);
      if(w!==W||h!==H||dpr!==lastDPR){
        w=W;h=H;lastDPR=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
      }
      const buffer=readBuffer();
      if(!buffer||buffer.gl!==gl||!sameSurface(surface,readSurface()))return undefined;
      current=q;mode=o.sectionMode==='whole'?'whole':'sample';
      const G=q.geometry, part=G.window, z0=part.min*WIDTH,z1=part.max*WIDTH,
        structuralKey=G.stomata.gapExact,windowKey=part.minExact+'|'+part.maxExact,
        sampleKey=windowKey+'|'+structuralKey;
      const hWhole=pores(G.stomata.all,G.stomata.gap,q.constants.guardWidth*WIDTH),
        poreMap=Object.fromEntries(hWhole.map(a=>[a.id,a]));
      const hSample=G.stomata.sections.map(section=>{
        const p=poreMap[section.id],clip=section.openingClip,
          outletZ=clip?(clip.min+clip.max)*.5*WIDTH:null;
        return {...p,section,outletZ};
      });
      // Construct the displayed viewpoint on demand. Switching humidity,
      // label or angle never rebuilds an instrument body or an aperture.
      if(mode==='whole'&&oldWhole!==structuralKey){buildWhole(q,hWhole);oldWhole=structuralKey;oldWindow='';}
      if(mode==='whole'&&oldWindow!==windowKey){buildWindow(z0,z1);oldWindow=windowKey;}
      if(mode==='sample'&&oldSample!==sampleKey){buildSample(q,hSample,z0,z1);oldSample=sampleKey;}
      models.whole.visible=mode==='whole';models.sample.visible=mode==='sample';
      whole.userData={view:mode,clipPlaneMin:z0,clipPlaneMax:z1,oneLeaf:true};
      sample.userData={view:mode,xMin:-LOCAL_LENGTH,xMax:LOCAL_LENGTH,clipPlaneMin:z0,clipPlaneMax:z1,
        transverseIsZ:true,notPhysicalScale:true,fullThicknessShown:true};
      const v=o.view==='front'||o.view==='top'?o.view:'orbit';
      const cues=mode==='whole'?hWhole.filter(a=>a.halfGap>=MIN_RENDERED_OPENING&&['s2','s4','s6','s8'].includes(a.id))
        :hSample.filter(a=>a.halfGap>=MIN_RENDERED_OPENING&&a.outletZ!==null&&
          (a.section.openingClip.max-a.section.openingClip.min)*WIDTH>MIN_RENDERED_OPENING);
      vaporCue(cues,q,o.showVapor!==false,finite(o.elapsedMs,0));
      const c=o.camera||{},labels=o.showLabels!==false,
        picked=contacts.get(o.tissueHit),
        hit=picked&&picked.ticket.id===q.highlight.id&&picked.cut===sampleKey&&
          picked.view===v&&mode==='sample'?picked:null,
        frame=[w,h,mode,v,sampleKey,q.highlight.id,labels,c.azimuth,c.elevation,c.zoom,c.allowCrop,hit?.ticket.number].join('|');
      contact=hit;
      if(frame!==lastFrame){
        anchors=locateAnchors(q,hSample,mode,v);
        for(const a of (mode==='whole'?hWhole:hSample))anchors[a.id]=p(a.x,a.y,a.z);
        fit(v,c,z0,z1,labels,cues);lastFrame=frame;
      }
      // Reveal the abaxial locator only while looking from below. Fade
      // through the horizon instead of changing the teacher's camera.
      const locatorGain=mode==='whole'?T.MathUtils.smoothstep(-camera.matrixWorld.elements[9],.03,.23):0;
      lowerLocator.opacity=.93*locatorGain;
      for(const m of windowMark.children)if(m.userData.locatorOnly)m.visible=locatorGain>0;
      // The whole-leaf direction symbol is not a measurement. At small
      // projected scales only, bring its translucent shaft above a CSS
      // pixel; leave the cone, source, endpoint and animated rings alone.
      const shaftPixels=.028*h/(camera.top-camera.bottom),
        shaftScale=mode==='whole'?cap(1.20/shaftPixels,1,2.5):1;
      for(const {shaft} of plumeNodes)shaft.scale.set(shaftScale,.46,shaftScale);
      const prior=renderer.info?.render?.frame;
      if(!Number.isSafeInteger(prior)||prior<0||prior===Number.MAX_SAFE_INTEGER||
        !sameBuffer(buffer,readBuffer())||!sameSurface(surface,readSurface()))return undefined;
      const model=drawModel();
      const next=renderer.info?.render?.frame;
      if(gl?.isContextLost?.()===true)return false;
      if(!model||!Number.isSafeInteger(next)||next!==prior+1||!sameBuffer(buffer,readBuffer())||
        !sameSurface(surface,readSurface())||!nonemptyFrame())return undefined;
      committedFrame={surface,buffer,id:next,model};drawn=true;
      return true;
    }
    function project(id) {
      if(!hasPresented()||!anchors[id])return null;
      const ndc=normal.copy(anchors[id]).project(camera),rect=canvas.getBoundingClientRect?.()||{left:0,top:0,width:w,height:h};
      return{ x:rect.left+(ndc.x+1)*rect.width*.50,y:rect.top+(1-ndc.y)*rect.height*.50,
        ndcx:ndc.x,ndcy:ndc.y,visible:Math.abs(ndc.x)<=1&&Math.abs(ndc.y)<=1,view:currentView,sectionMode:mode,
        world:anchors[id].toArray() };
    }
    function destroy() {
      if(dead)return;dead=true;
      scene.traverse(n=>{if(n.isInstancedMesh)n.dispose();});
      Object.values(pools).forEach(s=>s.forEach(a=>a.dispose()));
      resources.forEach(a=>a.dispose());scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=oldBG??'';
    }
    const selectionOccluded=(q,viewMode)=>hasPresented()&&current===q&&mode===viewMode&&hud.visible&&hud.userData.occluded===true;
    const selectionOutsideFrame=(q,viewMode)=>hasPresented()&&current===q&&mode===viewMode&&
      hud.visible&&hud.userData.outsideFrame===true;
    // A core opening is not necessarily resolvable in the actual Three mesh.
    // Report the last submitted scene only if all inputs relevant to its cue
    // still agree. null is distinct from a submitted scene without a cue.
    const directionCueDrawn=(q,viewMode,requested)=>{
      if(!hasPresented()||current!==q||mode!==viewMode||vapors.userData.requested!==requested)return null;
      if(!vapors.visible)return false;
      // The model can submit successfully without the optional glyph. Only
      // describe an arrow when its own original shaft and tip both completed
      // the current same-model traversal. Rings alone are not a direction.
      // An unproven cue is not a scientifically tiny or closed pore.
      const f=committedFrame.model,complete=mesh=>{
        const part=f.parts.get(mesh),g=mesh.geometry,n=g.index?.count??g.attributes.position?.count??0;
        return n>=3&&part?.start===0&&part.countDraw>=n&&f.drawn.get(mesh)?.has(null)===true;
      };
      return plumeNodes.some(({o,shaft,arrow})=>o.visible&&complete(shaft)&&complete(arrow))?true:null;
    };
    const selectionUnresolved=(q,viewMode)=>hasPresented()&&current===q&&mode===viewMode&&mode==='sample'&&
      q.highlight.id==='guard-cells'&&q.highlight.visible&&!anchors['guard-cells'];
    return Object.freeze({render,project,pickTissue,selectionOccluded,selectionOutsideFrame,selectionUnresolved,directionCueDrawn,hasPresented,destroy});
  }
  return Object.freeze({create,defaults,widthScale:WIDTH,bladeHalfLength:LENGTH,localHalfLength:LOCAL_LENGTH,heightAt});
});
