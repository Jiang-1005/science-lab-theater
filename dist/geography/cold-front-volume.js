/* Extruded teaching model, not a weather model. ColdFrontCore supplies the
 * committed schematic coordinates. No wind, cloud, rain or terrain forcing. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ColdFrontVolume = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const frame = Object.freeze({
    xMinKm: 0, xMaxKm: 60, heightMinM: 0, heightMaxM: 2000,
    exaggeration: 10, xMin: -4.8, xMax: 4.8, y0: .18, yTop: 3.38, zMin: -1.64, zMax: 1.64
  });
  const x = km => frame.xMin + .16 * km;
  const y = metres => frame.y0 + .0016 * metres;
  const clamp01 = q => Math.max(0, Math.min(1, q));
  const smooth = q => { const t = clamp01(q); return t * t * (3 - 2 * t); };
  const triIndices = [0, 1, 2, 0, 2, 3];
  const SIDE_QUADS = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4],
    [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];

  // A low, sculpted demonstration base. The transect datum and all air volumes
  // are flat in Y=0.18; the rear relief is wholly outside their −1.64…+1.64 Z.
  // It never changes the parcel rise or the condensation-height calculation.
  function originalTerrainY(s, t) {
    const r = smooth((-t - 1.70) / .88);
    const hill = (cx, w) => Math.exp(-Math.pow((s - cx) / w, 2));
    const shoulders = .13 + .59 * hill(-2.65, 1.26) + .43 * hill(1.55, 1.40) +
      .19 * hill(3.67, .68) - .046 * hill(-.23, .53);
    return frame.y0 + shoulders * r * (.76 + .24 * Math.sin(Math.PI * r * .70));
  }
  function terrainY(s, t) {
    const relief = originalTerrainY(s,t)-frame.y0;
    // Sculpt only the miniature's narrow back landscape, outside the
    // transect. Keep its old outer contour and never raise an obstruction.
    // A few shallow branching valleys break the former constant ridge
    // into natural shoulders. This is scenery, not orographic forcing.
    const d = clamp01((-t - 1.70) / .99), interior = Math.sin(Math.PI * d) ** 2 *
      smooth((5.05 - Math.abs(s)) / .62);
    const gulley = (cx, width, bend) => Math.exp(-Math.pow((s - cx - bend * (d - .5)) / width, 2));
    const incised = .31 * gulley(-2.53, .30, .43) + .21 * gulley(1.46, .32, -.48) +
      .12 * gulley(2.55, .24, .35);
    return frame.y0 + relief * (1 - interior * incised);
  }

  function create(THREE) {
    const { Group, Object3D, Mesh, LineSegments, Vector3, Color, BufferGeometry, Float32BufferAttribute,
      BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, MeshLambertMaterial,
      MeshBasicMaterial, LineBasicMaterial, DoubleSide } = THREE;
    const group = new Group(), volumes = new Group(), solidBase = new Group();
    group.name = 'cold-front-volume';
    group.userData.frame = frame;
    volumes.name = 'cold-front-air-volumes';
    solidBase.name = 'cold-front-diorama';
    group.add(solidBase, volumes);
    volumes.visible = false;
    let disposed = false, current = null, section = 'full';
    const resources = new Set();
    function own(r) { resources.add(r); return r; }
    const position = (g, n) => {
      const a = new Float32BufferAttribute(new Float32Array(n * 3), 3);
      g.setAttribute('position', a); return a;
    };
    function surface(name, geo, mat, parent = volumes) {
      const obj = new Mesh(geo, mat);
      obj.name = name; parent.add(obj); return obj;
    }
    function anchor(name, parent = group) {
      const obj = new Object3D();
      obj.name = name; parent.add(obj); return obj;
    }
    const anchors = {
      frontGround: anchor('front-ground'), frontTop: anchor('front-top'),
      coldAir: anchor('cold-air-anchor'), warmAir: anchor('warm-air-anchor'),
      parcelStart: anchor('warm-parcel-start'), parcelEnd: anchor('warm-parcel-end')
    };

    // One small reusable neutral grain atlas for the actual ground and
    // exposed display cross-section. Seamless, deterministic procedural
    // material, offline and not a geological/weather dataset. World height
    // and all science geometry remain controlled solely by the model.
    function terrainGrain() {
      const W=512,H=256,data=new Uint8Array(W*H*4);
      // Same four deterministic periodic fields and interpolation as the
      // authored texture. Compute shared lattice values and sample axes once,
      // not four hash neighborhoods for each individual texel. The scratch
      // tables are local to construction; only the RGBA atlas survives.
      function periodicField(cols,rows,seed){
        const lattice=new Float64Array(cols*rows);
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
          let n=Math.imul(i+seed,0x45d9f3b)^Math.imul(j+seed,0x9e3779b1);
          n=Math.imul(n^(n>>>15),0x119de1f3);
          lattice[j*cols+i]=((n^(n>>>16))>>>0)/4294967296;
        }
        function axis(size,period,stride){
          const lo=new Uint32Array(size),hi=new Uint32Array(size),f=new Float64Array(size);
          for(let i=0;i<size;i++){
            const a=((i+.5)/size)*period,x=Math.floor(a);
            lo[i]=(x%period)*stride;hi[i]=((x+1)%period)*stride;f[i]=smooth(a-x);
          }
          return {lo,hi,f};
        }
        const X=axis(W,cols,1),Y=axis(H,rows,cols);
        return (i,j)=>{
          const x=X.lo[i],xx=X.hi[i],y=Y.lo[j],yy=Y.hi[j],f=X.f[i],g=Y.f[j],
            l=lattice[y+x],r=lattice[y+xx],m=lattice[yy+x],n=lattice[yy+xx];
          return (l+(r-l)*f)*(1-g)+(m+(n-m)*f)*g;
        };
      }
      const broadAt=periodicField(7,4,71),patchAt=periodicField(23,12,179),
        grainAt=periodicField(108,58,293),fineAt=periodicField(241,119,397);
      for(let j=0;j<H;j++)for(let i=0;i<W;i++){
        const broad=broadAt(i,j),patch=patchAt(i,j),grain=grainAt(i,j),fine=fineAt(i,j),
          mottled=243+16*(broad-.5)+13*(patch-.5)+14*(grain-.5)+6*(fine-.5),
          warm=patch-.5,k=4*(j*W+i);
        data[k]=Math.max(0,Math.min(255,Math.round(mottled+3*warm)));
        data[k+1]=Math.max(0,Math.min(255,Math.round(mottled)));
        data[k+2]=Math.max(0,Math.min(255,Math.round(mottled-4*warm)));
        data[k+3]=255;
      }
      const map=own(new THREE.DataTexture(data,W,H,THREE.RGBAFormat,THREE.UnsignedByteType));
      map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
      map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
      map.generateMipmaps=true;map.needsUpdate=true;return map;
    }
    const strata = own(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, map:terrainGrain() }));
    const tray = own(new MeshLambertMaterial({ color: '#b2a797' }));
    const frontTint = own(new MeshBasicMaterial({
      color: '#377d9d', transparent: true, opacity: .22, depthWrite: false, side: DoubleSide
    }));
    frontTint.forceSinglePass = true;
    const airTint = own(new MeshLambertMaterial({
      vertexColors: true, transparent: true, opacity: .31, depthWrite: false
    }));
    const skipInterface = own(new MeshBasicMaterial({ visible: false }));
    const frontGroundMat = own(new MeshLambertMaterial({ color: '#316f8d', flatShading: true }));
    const arrowMat = own(new MeshLambertMaterial({ color: '#91461f' }));
    const parcelMat = own(new MeshLambertMaterial({ color: '#fdf3d8' }));
    const groundParcelMat = own(new MeshLambertMaterial({ color: '#91461f' }));
    const fineFront = own(new LineBasicMaterial({ color: '#377e99', transparent: true, opacity: .80 }));
    const airOutline = own(new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .56 }));
    const cool = ['#4e95bd', '#b6deee'].map(v => new Color(v));
    const warm = ['#d98d4a', '#fbe3a8'].map(v => new Color(v));
    const pigment = ['#b6c69c', '#719366', '#ccbea6', '#a78e74', '#c5a88a', '#8e7865'].map(v => new Color(v));

    function plainGeo(points, colors, index, uv) {
      const geo = own(new BufferGeometry());
      geo.setAttribute('position', new Float32BufferAttribute(points, 3));
      if (colors) geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
      if (uv) geo.setAttribute('uv', new Float32BufferAttribute(uv,2));
      if (index) geo.setIndex(index);
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      return geo;
    }
    function terrainNoise(a, b, seed) {
      const x = Math.floor(a), z = Math.floor(b), u = smooth(a-x), v = smooth(b-z);
      const at = (i,j) => {
        let n = Math.imul(i+seed,0x45d9f3b) ^ Math.imul(j+seed,0x9e3779b1);
        n=Math.imul(n^(n>>>15),0x119de1f3);
        return ((n^(n>>>16))>>>0)/4294967296;
      };
      const l=at(x,z), r=at(x+1,z), p=at(x,z+1), q=at(x+1,z+1);
      return (l+(r-l)*u)*(1-v)+(p+(q-p)*u)*v;
    }
    function rockTexture(s,t) {
      return .52*terrainNoise(s*.84,t*.91,79)+.31*terrainNoise(s*2.37,t*2.18,173)+
        .17*terrainNoise(s*5.17,t*4.87,293);
    }
    // A closed, machined presentation plinth. Keep the old support plane
    // and exact outer dimensions; the recessed top still contains the
    // entire terrain rectangle. Chamfers are true faces, not dark paint.
    function plinth() {
      const hx=5.09,hz=2.37,hy=.07,bevel=.025;
      const ring=(y,s,corner)=>{
        const a=hx-s,b=hz-s;
        return [[-a+corner,y,-b],[a-corner,y,-b],[a,y,-b+corner],[a,y,b-corner],
          [a-corner,y,b],[-a+corner,y,b],[-a,y,b-corner],[-a,y,-b+corner]];
      };
      const rings=[ring(-hy,bevel,.012),ring(-hy+bevel,0,.024),
        ring(hy-bevel,0,.024),ring(hy,bevel,.012)];
      const points=[];
      const add=(a,b,c)=>points.push(...a,...b,...c);
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<8;i++){
        const k=(i+1)%8,a=rings[j],b=rings[j+1];
        add(a[i],b[i],b[k]);add(a[i],b[k],a[k]);
      }
      for(let i=0;i<8;i++){const k=(i+1)%8;
        add([0,-hy,0],rings[0][i],rings[0][k]);
        add([0,hy,0],rings[3][k],rings[3][i]);
      }
      return plainGeo(points,null,null);
    }
    function land() {
      // Subdivide the earlier *rendered triangles*, not a fresh height
      // field that might be higher between old vertices. Every new rear
      // triangle stays inside one of its old parent triangles; carve only
      // downward from that old piecewise plane. The extra x divisions on
      // the flat portion remain coplanar, with the same shared row edges.
      const oldNX=58, oldNZ=32, x0=-5.05, x1=5.05, z0=-2.69, z1=1.96;
      const oldX=Array.from({length:oldNX+1},(_,i)=>Math.fround(x0+(x1-x0)*i/oldNX));
      const oldZ=Array.from({length:oldNZ+1},(_,j)=>Math.fround(z0+(z1-z0)*j/oldNZ));
      const oldY=Array.from({length:oldNZ+1},(_,j)=>Array.from({length:oldNX+1},(_,i)=>
        Math.fround(originalTerrainY(x0+(x1-x0)*i/oldNX,z0+(z1-z0)*j/oldNZ))));
      const subdiv=(v,test)=>v.flatMap((x,i)=>{
        if(i===v.length-1)return [{v:x,cell:i-1,f:1}];
        if(!test(x))return [{v:x,cell:i,f:0}];
        return [{v:x,cell:i,f:0},{v:Math.fround((x+v[i+1])*.5),cell:i,f:.5}];
      });
      const xs=subdiv(oldX,()=>true), zs=subdiv(oldZ,t=>t<-1.70),NX=xs.length-1,NZ=zs.length-1;
      const points = [], colors = [], index = [], uv=[], at = (i, j) => j * (NX + 1) + i;
      const plane = (i,j)=>{
        const xx=xs[i],zz=zs[j],s=xx.v,t=zz.v,a=oldY[zz.cell][xx.cell],b=oldY[zz.cell][xx.cell+1],
          c=oldY[zz.cell+1][xx.cell],d=oldY[zz.cell+1][xx.cell+1];
        const u=(s-oldX[xx.cell])/(oldX[xx.cell+1]-oldX[xx.cell]),
          v=(t-oldZ[zz.cell])/(oldZ[zz.cell+1]-oldZ[zz.cell]);
        const original=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v),
          datum=Math.fround(frame.y0),cut=Math.max(0,originalTerrainY(s,t)-terrainY(s,t));
        // A submicron numerical margin on the rear subdivided interior
        // (never the exact datum) covers Float32 diagonal rounding.
        const margin=(xx.f===0||xx.f===1)&&(zz.f===0||zz.f===1)?0:5e-7;
        return [s,Math.max(datum,original-cut-margin),t];
      };
      const color = new Color(), scree = new Color('#b5ad94'), dryGrass = new Color('#c6c9a0');
      for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
        const q = plane(i, j), [s,height,t]=q, rise = (height - frame.y0) / .84,
          fleck=rockTexture(s,t), rear=smooth((-t-1.70)/.32),
          sx=(terrainY(s+.018,t)-terrainY(s-.018,t))/.036,
          sz=(terrainY(s,t+.018)-terrainY(s,t-.018))/.036,
          exposed=rear*clamp01((Math.hypot(sx,sz)-.29)*.72+(.50-fleck)*.22)*.31;
        points.push(...q);uv.push((s-x0)/(x1-x0),(t-z0)/(z1-z0));
        color.copy(pigment[0]).lerp(pigment[1], clamp01(.05 + rise * .93))
          .lerp(dryGrass,clamp01((fleck-.43)*.35)).lerp(scree,exposed)
          .multiplyScalar(.92 + .16*fleck);
        colors.push(color.r, color.g, color.b);
        if (i < NX && j < NZ) {
          const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
          index.push(a, c, b, b, c, d);
        }
      }
      surface('terrain-relief', plainGeo(points, colors, index,uv), strata, solidBase);
      const boundary = [];
      for (let i = 0; i < NX; i++) boundary.push(plane(i, 0));
      for (let j = 0; j < NZ; j++) boundary.push(plane(NX, j));
      for (let i = NX; i > 0; i--) boundary.push(plane(i, NZ));
      for (let j = NZ; j > 0; j--) boundary.push(plane(0, j));
      const wall = [], hues = [], wallUV=[],perimeter=2*((x1-x0)+(z1-z0));
      // The miniature's decorative strata are gently irregular continuous
      // bands. Exact terrain top and plinth bottom remain joined; adjacent
      // bands share the identical sampled boundary vertex.
      const strataAt = (q, band) => band===0?q[1]:band===1?-.55:
        q[1] - (q[1] + .55) * band + Math.sin(Math.PI*band)*
          (.037*(terrainNoise(q[0]*1.37,q[2]*1.19,215)-.5)+.019*Math.sin(2.14*q[0]+1.19*q[2]+band*4.1));
      let walk=0;
      for (let i = 0; i < boundary.length; i++) {
        const a = boundary[i], b = boundary[(i + 1) % boundary.length], edge=Math.hypot(a[0]-b[0],a[2]-b[2]);
        const top = [0, .29, .56, .79], bottom = [.29, .56, .79, 1];
        for (let k = 0; k < top.length; k++) {
          for (const [q, at] of [[a, top[k]], [a, bottom[k]], [b, bottom[k]], [a, top[k]], [b, bottom[k]], [b, top[k]]]) {
            const yy=strataAt(q,at);
            wall.push(q[0], yy, q[2]);
            // Three exact periodic repeats close the perimeter seam; map
            // density on the exposed face approximates the ground density.
            wallUV.push((walk+(q===b?edge:0))*3/perimeter,(yy+.55)/(z1-z0));
            color.copy(pigment[2 + k]).multiplyScalar(.93 + .14 * rockTexture(q[0] + k * .63, q[2]+at*.88));
            hues.push(color.r, color.g, color.b);
          }
        }
        walk+=edge;
      }
      surface('terrain-cut-strata', plainGeo(wall, hues,null,wallUV), strata, solidBase);
      const pad = surface('terrain-foot', plinth(), tray, solidBase);
      pad.position.set(0, -.62, -.365);
    }
    land();

    function air(name, theme, joinFace) {
      const geo = own(new BufferGeometry()), pos = position(geo, 36);
      const col = new Float32BufferAttribute(new Float32Array(36 * 3), 3);
      geo.setAttribute('color', col);
      for (let i = 0; i < SIDE_QUADS.length; i++) geo.addGroup(i * 6, 6, i === joinFace ? 1 : 0);
      const mesh = surface(name, geo, [airTint, skipInterface]);
      mesh.renderOrder = 2;
      return { geo, mesh, pos, col, theme };
    }
    const cold = air('cold-air-solid', cool, 3), hot = air('warm-air-solid', warm, 5);

    const interfaceGeometry = own(new BufferGeometry()), interfacePos = position(interfaceGeometry, 6);
    const interfaceMesh = surface('front-inclined-sheet', interfaceGeometry, frontTint);
    // Only entry faces of either convex air mass are visible. For any
    // ray crossing the shared sheet, its visible entry face is nearer.
    // Blend the shared sheet first so the near air correctly tints it.
    // The separate diagram outlines still draw above both masses.
    interfaceMesh.renderOrder = 1;

    const edgeGeo = own(new BufferGeometry()), edgePos = position(edgeGeo, 8);
    const edges = new LineSegments(edgeGeo, fineFront);
    edges.name = 'front-plane-outline'; edges.renderOrder = 4; volumes.add(edges);
    const outlineGeo = own(new BufferGeometry()), outlinePos = position(outlineGeo, 14);
    const outlineCol = new Float32BufferAttribute(new Float32Array(42), 3);
    outlineGeo.setAttribute('color', outlineCol);
    const outline = new LineSegments(outlineGeo, airOutline);
    outline.name = 'air-roof-and-ground-edges'; outline.renderOrder = 3; volumes.add(outline);
    const edgeColors = [cool[0], cool[0], cool[0], warm[0], warm[0], warm[0], warm[0]];
    for (let k = 0; k < 14; k++) {
      const q = edgeColors[Math.floor(k / 2)];
      outlineCol.setXYZ(k, q.r, q.g, q.b);
    }

    const ground = new Group();
    ground.name = 'ground-front-direction'; volumes.add(ground);
    const rib = surface('ground-front-rib', own(new BoxGeometry(.023, .020, 1)), frontGroundMat, ground);
    const teeth = [];
    const tipShape = [
      [-.012, 0, -.121], [.194, 0, 0], [-.012, 0, .121],
      [-.012, .035, -.121], [.194, .035, 0], [-.012, .035, .121]
    ];
    const toothGeo = plainGeo(tipShape.flat(), null, [0,1,2,3,5,4,0,3,4,0,4,1,
      1,4,5,1,5,2,2,5,3,2,3,0]);
    for (let k = 0; k < 5; k++) teeth.push(surface('front-direction-tooth', toothGeo, frontGroundMat, ground));

    const path = new Group(); path.name = 'warm-parcel-path'; volumes.add(path);
    const shaftR = .035, headR = .085, witnessR = .078;
    const rod = surface('warm-lift-shaft', own(new CylinderGeometry(shaftR, shaftR, 1, 12)), arrowMat, path);
    const head = surface('warm-lift-head', own(new ConeGeometry(headR, 1, 16)), arrowMat, path);
    const parcel = surface('warm-parcel-witness', own(new SphereGeometry(witnessR, 20, 12)), parcelMat, path);
    const parcelPos = parcel.geometry.getAttribute('position');
    const originalParcel = parcelPos.array.slice();
    let displayedLift = NaN;
    const up = new Vector3(0, 1, 0), v0 = new Vector3(), v1 = new Vector3(), heading = new Vector3();

    function finishGeo(geo, attr, normals = true) {
      attr.needsUpdate = true;
      if (normals) geo.computeVertexNormals();
      geo.computeBoundingBox(); geo.computeBoundingSphere();
    }
    function setPt(attr, i, pt) { attr.setXYZ(i, pt[0], pt[1], pt[2]); }
    function paintAir(obj, points) {
      const color = new Color(), inside = new Vector3();
      for (const p of points) inside.add(v0.fromArray(p));
      inside.divideScalar(points.length);
      for (const [f, quad] of SIDE_QUADS.entries()) {
        const pts = quad.map(k => points[k]);
        v0.fromArray(pts[1]).sub(v1.fromArray(pts[0]));
        v1.fromArray(pts[2]).sub(heading.fromArray(pts[0]));
        heading.crossVectors(v0, v1);
        v1.copy(inside).sub(v0.fromArray(pts[0]));
        if (heading.dot(v1) > 0) pts.reverse();
        for (let k = 0; k < 6; k++) {
          const pt = pts[triIndices[k]], i = f * 6 + k;
          setPt(obj.pos, i, pt);
          color.copy(obj.theme[0]).lerp(obj.theme[1], clamp01((pt[1] - frame.y0) / (frame.yTop - frame.y0)));
          obj.col.setXYZ(i, color.r, color.g, color.b);
        }
      }
      obj.col.needsUpdate = true;
      finishGeo(obj.geo, obj.pos);
    }
    function paintLine(geo, attr, points) {
      points.forEach((q, i) => setPt(attr, i, q));
      finishGeo(geo, attr, false);
    }
    function paintPath(from, to, H) {
      v0.fromArray(from); v1.fromArray(to); heading.subVectors(v1, v0);
      const length = heading.length();
      const directionVisible = H > 0 && length > 1e-8;
      rod.visible = head.visible = directionVisible;
      parcel.position.copy(v1);
      parcel.material = H === 0 ? groundParcelMat : parcelMat;
      const cap = Math.min(.29, length * .44);
      if (directionVisible) heading.divideScalar(length);
      if (displayedLift !== H) {
        // The cream tracer identifies a mathematical endpoint, not the size
        // of an air mass. A full-size opaque ball swallowed an entire short
        // lift arrow and crossed the blue ground-front tooth. Scale along
        // the actual sloping path, keeping a small transverse footprint so
        // the marker does not disappear at tiny positive displacements.
        // Ordinary lifts and the explicitly stationary ground mark retain
        // their original spheres. The shaft and its terminal tip never move.
        const along = directionVisible ? Math.min(1, .35 * cap / witnessR) : 1;
        const across = directionVisible ? Math.max(.036 / witnessR, along) : 1;
        const lower = frame.y0 - v1.y, upper = frame.yTop - v1.y;
        for (let i = 0; i < parcelPos.count; i++) {
          const px = originalParcel[i*3], py = originalParcel[i*3+1], pz = originalParcel[i*3+2];
          const offset = (along - across) * (px*heading.x + py*heading.y + pz*heading.z);
          const gy = across*py + offset*heading.y;
          parcelPos.setXYZ(i, across*px + offset*heading.x, Math.max(lower, Math.min(upper, gy)), across*pz + offset*heading.z);
        }
        displayedLift = H; finishGeo(parcel.geometry, parcelPos);
      }
      if (!directionVisible) return;
      // At small positive lifts scale the cross-section down rather than
      // representing a 5 cm change with a full-sized arrow.
      const girth = Math.min(1, length * 2.8);
      const riseInset = shaftR * girth * Math.hypot(heading.x, heading.z) / heading.y;
      const shaft = length - cap - riseInset;
      rod.position.copy(v0).addScaledVector(heading, riseInset + shaft / 2);
      rod.scale.set(girth, shaft, girth);
      rod.quaternion.setFromUnitVectors(up, heading);
      head.position.copy(v1).addScaledVector(heading, -cap / 2);
      head.scale.set(girth, cap, girth);
      head.quaternion.copy(rod.quaternion);
    }
    function draw() {
      const { front: F, lift: H } = current;
      const { xMin: l, xMax: r, y0: b, yTop: t, zMin: lo, zMax } = frame;
      const hi = section === 'half' ? 0 : zMax;
      const fx = x(F), ft = x(F - 7.6), f0 = fx + .16 * 1.7, f1 = x(F + 1.7 - 7.6 * H / 2000);
      const z = section === 'half' ? -(headR + .006) : 0;
      const corners = (x0, bx, tx, x1) => [[x0, b, lo], [bx, b, lo], [tx, t, lo], [x1, t, lo],
        [x0, b, hi], [bx, b, hi], [tx, t, hi], [x1, t, hi]];
      paintAir(cold, corners(l, fx, ft, l));
      paintAir(hot, corners(fx, r, r, ft));
      const seam = [[fx, b, lo], [fx, b, hi], [ft, t, hi], [ft, t, lo]];
      paintLine(interfaceGeometry, interfacePos, triIndices.map(i => seam[i]));
      interfaceGeometry.computeVertexNormals();
      paintLine(edgeGeo, edgePos, [seam[0], seam[1], seam[1], seam[2], seam[2], seam[3], seam[3], seam[0]]);
      paintLine(outlineGeo, outlinePos, [
        [l, t, hi], [ft, t, hi], [l, t, lo], [ft, t, lo], [l, t, hi], [l, t, lo],
        [ft, t, hi], [r, t, hi], [ft, t, lo], [r, t, lo], [r, t, hi], [r, t, lo],
        [fx, b, hi], [r, b, hi]
      ]);
      ground.position.set(fx, b + .013, 0);
      rib.position.z = (lo + hi) / 2; rib.scale.z = hi - lo;
      teeth.forEach((mesh, i) => { mesh.position.z = lo + (hi - lo) * (.12 + .19 * i); });
      anchors.frontGround.position.set(fx, b, 0);
      anchors.frontTop.position.set(ft, t, 0);
      const midY = y(640), midF = x(F - 7.6 * .32);
      anchors.coldAir.position.set((l + midF) / 2, midY, (lo + hi) / 2);
      anchors.warmAir.position.set((r + midF) / 2, midY, (lo + hi) / 2);
      const start = [f0, b, z], end = [f1, y(H), z];
      anchors.parcelStart.position.fromArray(start);
      anchors.parcelEnd.position.fromArray(end);
      paintPath(start, end, H);
      volumes.visible = true;
      group.userData.section = section;
      group.userData.frontKm = F;
      group.userData.liftM = H;
    }
    function valid(snapshot) {
      const d = snapshot?.params, v = snapshot?.viewport;
      return snapshot?.ok === true && Number.isFinite(d?.front) && d.front >= 10 && d.front <= 50 &&
        Number.isFinite(d?.lift) && d.lift >= 0 && d.lift <= 2000 && v?.xMinKm === 0 && v.xMaxKm === 60 &&
        v.heightMinM === 0 && v.heightMaxM === 2000;
    }
    const isSection = mode => mode === 'full' || mode === 'half';
    function update(snapshot, opts) {
      if (disposed || !valid(snapshot) || (opts?.section != null && !isSection(opts.section))) return false;
      current = { front: snapshot.params.front, lift: snapshot.params.lift };
      if (opts?.section) section = opts.section;
      draw(); return true;
    }
    function setSection(mode) {
      if (disposed || !isSection(mode)) return false;
      if (mode !== section) { section = mode; if (current) draw(); }
      return true;
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const resource of resources) resource.dispose();
      resources.clear();
      group.clear();
    }
    return { group, update, setSection, dispose };
  }

  return Object.freeze({ create, frame });
});
