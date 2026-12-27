/* K12 blood-path model, not a real anatomical measurement or heartbeat simulator.
 * Geometry uses conceptual teaching proportions; route/direction comes from CirculationCore. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CirculationStage=api;
})(globalThis,function(root){
  'use strict';
  /* inline paired-lung geometry (no global) */
  const CirculationLungs=(()=>{
  'use strict';
  const TAU=2*Math.PI;
  const SECTIONS=48, RINGS=48, BASE_RINGS=6;
  const OPACITY=.46, ORDER=0;
  const specs=Object.freeze({
    right:Object.freeze({name:'right',sign:-1,center:Object.freeze([-1.66,1.01,-.41]),
      floor:-.88,tip:.85,width:1,depth:1.01}),
    left:Object.freeze({name:'left',sign:1,center:Object.freeze([1.66,1.01,-.41]),
      floor:-.93,tip:.99,width:.86,depth:.96})
  });
  // t, chestward radius, mediastinal radius, anterior depth, posterior depth, lateral drift.
  // Broad diaphragmatic edge and tapered upper third (not an ellipsoid rotated upright).
  const stations=[
    [0,    .455,.323,.221,.251,.022],
    [.07,  .515,.339,.252,.285,.006],
    [.20,  .567,.349,.274,.333,.002],
    [.37,  .554,.350,.275,.343,.008],
    [.54,  .478,.317,.248,.317,.022],
    [.70,  .361,.262,.198,.261,.046],
    [.84,  .228,.177,.143,.184,.070],
    [.94,  .119,.096,.088,.109,.087],
    [.985, .048,.043,.039,.046,.100],
    [1,    0,0,0,0,.105]
  ];
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const gaussian=(x,mid,w)=>Math.exp(-(((x-mid)/w)**2));
  const wrapped=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI;
  const smooth=(v,a,b)=>{const q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q);};
  // Each column asks for several radii at the same height. The station
  // tangents are immutable; find the segment and evaluate its basis once.
  const splines=stations.slice(0,-1).map((left,i)=>{
    const right=stations[i+1],h=right[0]-left[0],m0=[],m1=[];
    const slope=(a,b,k)=>(b[k]-a[k])/(b[0]-a[0]),middle=(x,y)=>x*y>0?2*x*y/(x+y):0;
    for(let k=1;k<=5;k++){
      const d=slope(left,right,k);m0[k]=i?middle(slope(stations[i-1],left,k),d):d;
      m1[k]=i+2<stations.length?middle(d,slope(right,stations[i+2],k)):d;
    }
    return {left,right,h,m0,m1};
  });
  function profile(t){
    if(t>=1)return stations[stations.length-1].slice(1);
    let i=0;while(i<splines.length-1&&splines[i].right[0]<=t)i++;
    const {left,right,h,m0,m1}=splines[i],u=clamp((t-left[0])/h,0,1),s=u*u,f=s*u,
      aa=2*f-3*s+1,bb=(f-2*s+u)*h,cc=-2*f+3*s,dd=(f-s)*h,out=new Array(5);
    for(let k=1;k<=5;k++)out[k-1]=aa*left[k]+bb*m0[k]+cc*right[k]+dd*m1[k];
    return out;
  }
  function fissure(side,t,a,direction){
    if(direction)return Math.max(direction.obCover*gaussian(t,direction.ob,.012),direction.hCover*gaussian(t,direction.hz,.010));
    const theta=wrapped(a);
    // Teaching grooves only: the oblique groove descends anteriorly. The right
    // horizontal groove joins it laterally, creating three, not four, territories.
    const cover=smooth(theta,-1.58,-1.38)*(1-smooth(theta,1.64,1.91));
    const oblique=cover*gaussian(t,.51-.25*Math.sin(theta),.012);
    const horizontal=side==='right' ? smooth(theta,-.017,.005)*(1-smooth(theta,1.59,1.91))
      * gaussian(t,.51+.008*Math.sin(theta),.010):0;
    return Math.max(oblique,horizontal);
  }
  function form(side,t,a,shapeFlags={},cached,direction){
    const s=specs[side];
    if(!s||!Number.isFinite(t)||!Number.isFinite(a)||t<0||t>1)return null;
    const [outer,inner,front,back,drift]=cached||profile(t), c=direction?direction.c:Math.cos(a),d=direction?direction.d:Math.sin(a),theta=direction?direction.theta:wrapped(a);
    // Broad convex rib side; restrained flattened inward wall and posterior depth.
    const lateral=(c<0?-inner:outer)*(direction?direction.power:Math.pow(Math.abs(c),c<0?.60:1.06));
    const sagittal=(d<0?back:front)*d*(c<0?.92:1);
    // The left notch is anterior-medial below the middle of the upper lobe.
    // The quieter bidirectional hilar depression does not invent bronchial ports.
    const notch=side==='left'&&shapeFlags.cardiac!==false?
      gaussian(t,.37,.115)*(direction?direction.notch:gaussian(theta,2.24,.47)):0;
    const hilar=shapeFlags.hilum===false?0:gaussian(t,.53,.133)*(direction?direction.hilum:gaussian(theta,-2.92,.32));
    const crease=shapeFlags.fissures===false?0:fissure(side,t,a,direction);
    const u=drift+s.width*(lateral*(1-.024*crease)+.208*notch+.104*hilar);
    const z=s.depth*sagittal*(1-.025*crease)-.065*notch+.055*hilar-.018*(1-t);
    // Rounded rim and identifiable lower diaphragm, not a second spherical tip.
    const floor=s.floor+.028*d+.021*c;
    const y=floor+(s.tip-floor)*t;
    return {local:[s.sign*u,y,z], notch,hilar,crease};
  }
  function surface(side,t,a,flags){return form(side,t,a,flags)?.local??null;}
  function footprint(side,a,rho,edge){
    if(!specs[side]||!Number.isFinite(a)||!Number.isFinite(rho)||rho<0||rho>1)return null;
    const ring=edge||surface(side,0,a), center=[specs[side].sign*.055,specs[side].floor+.178,-.035];
    return [center[0]+(ring[0]-center[0])*rho,
      ring[1]*rho+center[1]*(1-rho)+.085*rho*(1-rho),
      center[2]+(ring[2]-center[2])*rho];
  }
  function surfaceGeometry(T,side){
    if(!specs[side]||!T?.BufferGeometry||!T?.Color||!T?.Float32BufferAttribute)return null;
    const p=[],c=[],tri=[],baseEdge=[];
    const skin=new T.Color(0xd19583),shadow=new T.Color(0x9c6c5e);
    const shade=new T.Color();
    const vertex=(v,t,amt=0)=>{
      const index=p.length/3;p.push(v[0],v[1],v[2]);
      shade.copy(skin).lerp(shadow,clamp(.12-.10*t+amt*.46,0,.65));
      c.push(shade.r,shade.g,shade.b);
      return index;
    };
    const ring=(j,i)=>j*SECTIONS+(i+SECTIONS)%SECTIONS;
    // Place real surface rows on the authored lung grooves. A uniform 1/48
    // row spacing was wider than either groove; neighboring stripes sampled
    // unrelated heights and ironed out the oblique fissure. Retain the same
    // topology/triangle budget, closed apex and base, and basal/apical rows.
    const columns=Array.from({length:SECTIONS},(_,i)=>{
      const nominal=i*TAU/SECTIONS,
        // The horizontal fissure splits from the oblique near angle zero.
        // Spend existing columns around that fork, not extra triangles on the
        // far surface. The map is monotone and rejoins the original rear arc.
        angle=side==='right'&&nominal<Math.PI?
          nominal-.80*nominal*Math.exp(-2*nominal)*(1-nominal/Math.PI)**2*(1-smooth(nominal,1.91,2.20)):nominal,
        theta=wrapped(angle), sin=Math.sin(theta),
        // The original posterior hilum and its seam are unrelated to lobe
        // separation. Use the exact original stations behind the crackless
        // part of the organ; blend only in the outer margins of the grooves.
        adapt=smooth(theta,-1.85,-1.58)*(1-smooth(theta,1.91,2.50)),
        ob=.51-.25*sin, rawHorizontal=.51+.008*sin,
        // At their lateral junction both original grooves coincide. A narrow
        // positive span keeps all surfaces watertight without an extra lobe;
        // away from the visible horizontal branch it is only a sampling guide.
        span=Math.max(.0045,rawHorizontal-ob,Math.min(.055,.775-ob)*smooth(-theta,.015,.4)),
        h=ob+span, near=Math.min(.011,span*.21),far=Math.min(.030,span*.36);
      const knots=side==='left'
        ? [[8,8/48],[21,ob-.032],[22,ob-.012],[23,ob],[24,ob+.012],[25,ob+.032],[40,40/48]]
        : [[8,8/48],[19,ob-.032],[20,ob-.012],[21,ob],[22,ob+near],[23,ob+far],
          [29,h-far],[30,h-near],[31,h],[32,h+.010],[33,h+.030],[40,40/48]];
      const t=new Float64Array(RINGS);for(let j=0;j<RINGS;j++)t[j]=j/RINGS;
      for(let k=1;adapt>0&&k<knots.length;k++){
        const [j0,x]=knots[k-1],[j1,y]=knots[k];
        for(let j=j0;j<=j1;j++){
          const value=x+(y-x)*(j-j0)/(j1-j0);
          t[j]=adapt===1?value:j/RINGS+(value-j/RINGS)*adapt;
        }
      }
      const c=Math.cos(angle),d=Math.sin(angle);
      return {angle,t,direction:{c,d,theta,power:Math.pow(Math.abs(c),c<0?.60:1.06),
        ob,hz:rawHorizontal,obCover:smooth(theta,-1.58,-1.38)*(1-smooth(theta,1.64,1.91)),
        hCover:side==='right'?smooth(theta,-.017,.005)*(1-smooth(theta,1.59,1.91)):0,
        notch:gaussian(theta,2.24,.47),hilum:gaussian(theta,-2.92,.32)}};
    });
    const profiles=new Map();
    for(let j=0;j<RINGS;j++)for(let i=0;i<SECTIONS;i++){
      const {angle,t:ts,direction}=columns[i],t=ts[j];
      let f=profiles.get(t);if(!f){f=profile(t);profiles.set(t,f);}
      const v=form(side,t,angle,{},f,direction);if(j===0)baseEdge[i]=v.local;
      vertex(v.local,t,Math.max(v.crease,v.hilar*.30));
    }
    const apex=vertex(surface(side,1,0),1);
    for(let j=0;j<RINGS-1;j++)for(let i=0;i<SECTIONS;i++){
      const a=ring(j,i),b=ring(j,i+1),c=ring(j+1,i),d=ring(j+1,i+1);
      tri.push(a,b,c,b,d,c);
    }
    for(let i=0;i<SECTIONS;i++)tri.push(ring(RINGS-1,i),ring(RINGS-1,i+1),apex);
    let prev=Array.from({length:SECTIONS},(_,i)=>ring(0,i));
    for(let j=1;j<BASE_RINGS;j++){
      const rho=1-j/BASE_RINGS;
      const fresh=Array.from({length:SECTIONS},(_,i)=>vertex(footprint(side,i*TAU/SECTIONS,rho,baseEdge[i]),0,.15));
      for(let i=0;i<SECTIONS;i++){
        const k=(i+1)%SECTIONS;
        tri.push(prev[i],fresh[i],prev[k],prev[k],fresh[i],fresh[k]);
      }
      prev=fresh;
    }
    const center=vertex(footprint(side,0,0,baseEdge[0]),0,.23);
    for(let i=0;i<SECTIONS;i++)tri.push(prev[i],center,prev[(i+1)%SECTIONS]);
    let volume=0;
    for(let i=0;i<tri.length;i+=3){
      const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2];
      volume+=p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]);
    }
    if(volume<0)for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setIndex(tri);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    g.userData={anatomicalSide:side,visualOnly:true,apex,baseCenter:center,
      fissures:side==='right'?['oblique','horizontal']:['oblique'],stationCount:RINGS};
    return g;
  }
  function mount(T,group,{mesh,keep}={}){
    if(!group?.add||!T?.MeshStandardMaterial)return null;
    const own=typeof keep==='function'?keep:q=>q;
    const add=typeof mesh==='function'?mesh:(name,geometry,material,parent)=>{
      const part=new T.Mesh(geometry,material);part.name=name;parent.add(part);return part;
    };
    const shared=own(new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,transparent:true,opacity:OPACITY,
      roughness:.75,metalness:0,depthWrite:false,side:T.FrontSide}));
    return ['right','left'].map(side=>{
      const g=own(surfaceGeometry(T,side)), o=add('lung-'+side,g,shared,group);
      o.position.fromArray(specs[side].center);
      o.renderOrder=ORDER;
      o.castShadow=false;o.receiveShadow=false;
      o.userData={coreId:'lungCapillaries',anatomicalSide:side,scale:'illustrative',
        visualization:'pulmonary-context-no-flow-reconstruction',isOpticalContext:true};
      return o;
    });
  }
  return Object.freeze({mount,surfaceGeometry,surface,footprint,specs,visual:Object.freeze({opacity:OPACITY,renderOrder:ORDER,depthWrite:false})});
  })();

  const DEG=Math.PI/180, CUT=.045, AORTIC='leftVentricle:aorta';
  // Separate cuts of exactly the same teaching solid. The original flat valve
  // cut exposes the annulus and leaves; the slightly oblique four-chamber cut
  // separates the four chamber openings without removing the septum or closing
  // a lumen artificially. This is not a diagnostic or specimen plane.
  const VALVE_CUT=Object.freeze({z:CUT,x:0,y:0}),
    FOUR_CUT=Object.freeze({z:.06,x:-.10,y:.10});
  const cutAt=(p,x,y)=>p.z+p.x*x+p.y*y;
  const cutNormal=(T,p)=>p===VALVE_CUT?[0,0,1]:new T.Vector3(-p.x,-p.y,1).normalize().toArray();
  const axes={front:[0,0],side:[90,0],rear:[180,0],top:[0,90],bottom:[0,-90]};
  // +X is the patient's anatomical left, +Y superior, +Z anterior.
  const ANCHORS=Object.freeze({
    venaCavae:[-1.24,1.43,.025],rightAtrium:[-.88,.53,-.045],rightVentricle:[-.57,-.46,-.025],
    pulmonaryArteries:[-.23,1.38,.43],lungCapillaries:[-2.11,1.15,-.245],pulmonaryVeins:[-.89,1.315,-.66],
    leftAtrium:[.81,.59,-.185],leftVentricle:[.65,-.48,-.065],aorta:[.48,1.72,-.395],bodyCapillaries:[2.14,-.89,-.135]
  });
  const CAVITIES={
    rightAtrium:[[-.862,.538,.083],[.372,.301,.302]],
    rightVentricle:[[-.56,-.408,.166],[.482,.335,.306]],
    leftAtrium:[[.783,.587,-.148],[.334,.269,.243]],
    leftVentricle:[[.620,-.538,-.037],[.340,.644,.327]]
  };
  // One tapered asymmetric myocardial envelope. x is the patient's left;
  // y is superior. At lower levels the only tip migrates toward their
  // left, while the broadly fitted base stays centered. Units are schematic.
  // Each row is [y, x center, z center, lateral half width, depth half width].
  const HULL=Object.freeze([
    [-1.50,.55,.007,.019,.022],[-1.43,.55,.008,.149,.128],
    [-1.31,.50,.014,.315,.235],[-1.15,.42,.024,.515,.338],
    [-.96,.31,.039,.755,.432],[-.76,.21,.055,.958,.527],
    [-.54,.125,.050,1.123,.609],[-.31,.066,.035,1.235,.641],
    [-.06,.003,.018,1.305,.638],[.21,-.044,.002,1.352,.638],
    [.47,-.061,-.009,1.361,.627],[.68,-.079,-.025,1.322,.566],
    [.84,-.087,-.043,1.190,.459],[.96,-.079,-.059,.997,.327],
    [1.04,-.052,-.065,.674,.220],[1.10,-.026,-.060,.281,.115],
    [1.132,-.010,-.060,.034,.026]
  ]);
  const hullMin=HULL[0][0],hullMax=HULL.at(-1)[0];
  const HULL_V=HULL.map((r,i)=>{
    const a=HULL[i-1],b=HULL[i+1];
    return [1,2,3,4].map(k=>{
      if(!a)return (b[k]-r[k])/(b[0]-r[0]);
      if(!b)return (r[k]-a[k])/(r[0]-a[0]);
      const t=r[0]-a[0],u=b[0]-r[0],left=(r[k]-a[k])/t,right=(b[k]-r[k])/u;
      if(left*right<=0)return 0;
      const l=2*u+t,p=u+2*t;return (l+p)/(l/left+p/right);
    });
  });
  function hullRow(y) {
    let a=0,b=HULL.length-1;
    if(y<=hullMin)return HULL[0].slice(1);
    if(y>=hullMax)return HULL[b].slice(1);
    while(b-a>1){const i=(b+a)>>1;if(HULL[i][0]<=y)a=i;else b=i;}
    const A=HULL[a],B=HULL[b],h=B[0]-A[0],t=(y-A[0])/h,t2=t*t,t3=t*t2;
    const s0=2*t3-3*t2+1,s1=t3-2*t2+t,s2=-2*t3+3*t2,s3=t3-t2;
    return HULL_V[a].map((m,i)=>s0*A[i+1]+s1*h*m+s2*B[i+1]+s3*h*HULL_V[b][i]);
  }
  function hull(x,y,z,row=hullRow(y)) {
    const [cx,cz,rx,rz]=row,side=x<cx?.061*Math.exp(-((y+.49)**2)/.39)+.044*Math.exp(-((y+.65)**2)/.032):0,
      width=rx*(1+side),u=(x-cx)/width,right=Math.max(0,Math.min(1,-u));
    const forward=z>=cz;
    // A broad anterior right-ventricular face and subtle anterior groove,
    // without attaching isolated exterior spheres to any individual chamber.
    const groove=forward?.038*Math.exp(-((u-.205)**2)/.034-((y+.43)**2)/.54):0;
    const depth=rz*(forward?1+.125*right-groove:1-.020*right+.055*Math.exp(-((y+.75)**2)/.32)+.057*Math.exp(-((y-.62)**2)/.06)),v=(z-cz)/depth;
    return Math.max(hullMin-y,y-hullMax,(Math.hypot(u,v)-1)*Math.min(width,depth));
  }
  // Anatomical schematic paths, not data. All endpoints must match the canonical
  // directed Core edge; the 3D drawing may not add a directed connection.
  const WAY=Object.freeze({
    'venaCavae:rightAtrium':[[-1.26,1.125,.025],[-1.09,.81,-.023]],
    'rightAtrium:rightVentricle':[[-.906,.22,-.033],[-.69,-.12,-.04]],
    'rightVentricle:pulmonaryArteries':[[-.45,-.12,.05],[-.39,.35,.084],[-.25,.84,.33],[-.21,1.08,.42]],
    'pulmonaryArteries:lungCapillaries':[[-.67,1.52,.435],[-1.29,1.56,.193],[-1.70,1.36,-.12]],
    'lungCapillaries:pulmonaryVeins':[[-2.17,1.16,-.49],[-1.78,1.22,-.72],[-1.28,1.30,-.71]],
    'pulmonaryVeins:leftAtrium':[[-.47,1.235,-.73],[.155,1.14,-.65],[.697,1.03,-.45],[.85,.83,-.265]],
    'leftAtrium:leftVentricle':[[.78,.28,-.16],[.70,-.115,-.10]],
    'leftVentricle:aorta':[[.46,-.16,-.062],[.306,.21,-.185],[.332,.74,-.313],[.389,1.21,-.43]],
    'aorta:bodyCapillaries':[[.74,1.79,-.52],[1.35,1.36,-.64],[1.71,.66,-.59],[1.83,-.12,-.44],[2.047,-.68,-.25]],
    'bodyCapillaries:venaCavae':[[1.83,-1.34,-.24],[.81,-1.69,-.50],[-.45,-1.70,-.62],[-1.57,-1.22,-.55],[-1.70,-.155,-.35],[-1.59,.72,-.41],[-1.38,1.34,-.37],[-1.211,1.653,-.047]]
  });
  // The main example follows one superior return. The distinct inferior
  // inlet is passive anatomy: it enters the posterior/inferior right atrium
  // and never inserts another waypoint or another blood tracer.
  const INFERIOR_INLET=Object.freeze([
    [-.945,.484,-.075],[-1.075,.374,-.197],[-1.21,.215,-.33],
    [-1.365,.02,-.44],[-1.43,-.204,-.486],[-1.45,-.44,-.502]
  ]);
  // Follow the proximal *curved* teaching centerline as it connects to the
  // atrial cavity. The previous straight cut admitted the center ray but
  // left myocardium inside the visible pulmonary-vein sleeve.
  const PULMONARY_LUMEN=Object.freeze([
    ANCHORS.leftAtrium,[.83276,.68359,-.21165],[.85224,.77719,-.24038],
    [.84973,.83124,-.26572],[.83463,.87909,-.29845],[.80820,.92793,-.34094],
    [.77892,.96486,-.37802]
  ]);
  // The inner end of the upper vena-cava sleeve follows this short section
  // of the existing curved right-atrial route. A bore stopping below that
  // seat leaves part of the visible inlet filled with actual heart muscle.
  const SUPERIOR_SEAT=[
    [-1.102968,.83,-.020456],[-1.146086,.895,-.010106],[-1.187502,.96,.001694]
  ];
  const CHANNELS=[
    ...INFERIOR_INLET.slice(1).map((b,i)=>[INFERIOR_INLET[i],b,.135]),
    ...PULMONARY_LUMEN.slice(1).map((b,i)=>[PULMONARY_LUMEN[i],b,.105]),
    [ANCHORS.rightAtrium,[-.90,.24,.005],.133],[[-.90,.24,.005],[-.65,-.13,-.018],.145],[[-.65,-.13,-.018],ANCHORS.rightVentricle,.126],
    // Local tricuspid seat, along the existing valve axis at 47% of the
    // right AV route (centre ± .022). The offset bore buried a whole leaf.
    [[-.82391,.07019,-.03585],[-.79702,.03539,-.03716],.145],
    [ANCHORS.leftAtrium,[.78,.28,-.137],.143],[[.78,.28,-.137],[.70,-.106,-.101],.157],[[.70,-.106,-.101],ANCHORS.leftVentricle,.132],
    [ANCHORS.rightVentricle,[-.427,-.035,.031],.115],[[-.427,-.035,.031],[-.337,.433,.12],.118],[[-.337,.433,.12],[-.247,.892,.334],.128],
    // Seat the three pulmonary leaflets on the existing right-ventricular
    // outflow at t=.38. The straight bore buried the posterior leaflet.
    [[-.40659,.24214,.06473],[-.40266,.27368,.06847],.14],
    [ANCHORS.leftVentricle,[.456,-.176,-.082],.104],[[.456,-.176,-.082],[.314,.245,-.19],.113],[[.314,.245,-.19],[.34,.77,-.32],.116],[[.34,.77,-.32],[.368,.991,-.390],.108],
    [ANCHORS.rightAtrium,[-1.10,.85,.025],.112]
  ];
  const LAB={rightAtrium:'右心房',leftAtrium:'左心房',rightVentricle:'右心室',leftVentricle:'左心室',
    lungCapillaries:'肺部交换',bodyCapillaries:'全身组织',venaCavae:'腔静脉',pulmonaryArteries:'肺动脉',
    pulmonaryVeins:'肺静脉',aorta:'主动脉'};
  const LOW=0x2d7287,HIGH=0xaa5140, rLow=0x75a9b7,rHigh=0xc68168;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),finite=(x,u)=>Number.isFinite(x)?x:u;
  const TS=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
  // This table reproduces the original tetra ordering and shared-edge arithmetic.
  const CELL_CASES=Array.from({length:256},(_,mask)=>{
    const list=[];
    if(mask===0||mask===255)return list;
    for(const tet of TS){
      const i=[],o=[];for(const id of tet)((mask>>id)&1?i:o).push(id);
      if(!i.length||!o.length)continue;
      if(i.length===1)list.push([i[0],o[0],i[0],o[1],i[0],o[2]]);
      else if(o.length===1)list.push([i[0],o[0],i[1],o[0],i[2],o[0]]);
      else{const [a,b]=i,[c,d]=o;list.push([a,c,a,d,b,c,b,d]);}
    }
    return list;
  });
  function ell(x,y,z,e) {
    const p=e[0],r=e[1], a=(x-p[0])/r[0],b=(y-p[1])/r[1],c=(z-p[2])/r[2];
    const k0=Math.sqrt(a*a+b*b+c*c),u=a/r[0],v=b/r[1],w=c/r[2],k1=Math.sqrt(u*u+v*v+w*w);
    return k1>1e-9?k0*(k0-1)/k1:-Math.min(...r);
  }
  function capsule(x,y,z,a,b,r) {
    const u=x-a[0],v=y-a[1],w=z-a[2], i=b[0]-a[0],j=b[1]-a[1],k=b[2]-a[2];
    const h=clamp((u*i+v*j+w*k)/(i*i+j*j+k*k),0,1);
    const a0=u-h*i,b0=v-h*j,c0=w-h*k;return Math.sqrt(a0*a0+b0*b0+c0*c0)-r;
  }
  function smin(a,b,k) {const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
  const al=Object.values(CAVITIES);
  function field(x,y,z,section,row) {
    const outer=hull(x,y,z,row);let inner=99;
    for(const c of al)inner=Math.min(inner,ell(x,y,z,c));
    for(const [a,b,r] of CHANNELS)inner=smin(inner,capsule(x,y,z,a,b,r),.045);
    return [outer,-inner,section?z-CUT:-100];
  }
  function annotationRoom({x,y,z}) {
    const [outer,lumen]=field(x,y,z,false);
    return Math.max(outer,lumen)-.018; // leave space for tissue tessellation
  }
  function dominant(p){return p[2]>=p[0]&&p[2]>=p[1]?2:p[1]>=p[0]?1:0;}
  // Focused virtual section: an axial opening in the otherwise identical
  // myocardium; the bounded cut starts beyond the original annulus.
  function rootWindow(T,valve){
    const origin=valve.position.toArray(), a=new T.Vector3(0,0,1).applyQuaternion(valve.quaternion).toArray();
    return (x,y,z,skin)=>{
      const X=x-origin[0],Y=y-origin[1],Z=z-origin[2],u=X*a[0]+Y*a[1]+Z*a[2];
      const r=Math.sqrt(Math.max(0,X*X+Y*Y+Z*Z-u*u));
      const seat=Math.max(Math.abs(u+.015)-.041,r-.145);
      const open=Math.max(.021-u,u-.86,r-(.152+.019*clamp((u-.021)/.27,0,1)));
      const room=ell(x,y,z,CAVITIES.leftAtrium);
      const cut=Math.max(smin(seat,open,.016),.073-room);
      if(cut>.087)return skin;
      // An actual rounded intersection with the original exterior. The
      // easing reduces only real tissue inside the geometric bevel, never
      // glazes it, and never eats the protected left atrial web.
      const round=.046*T.MathUtils.smoothstep(room,.073,.115),
        d=-cut,h=round>1e-12?Math.max(round-Math.abs(skin-d),0)/round:0;
      return Math.max(skin,d)+round*h*h*.25;
    };
  }
  function seatSuperiorLumen(x,y,z,lumen) {
    // Join the real upper sleeve to the atrium without widening its decorative
    // tracing allowance. That separate conservative cue budget must still
    // respect the named vessel wall; it is not a rendered tissue surface.
    // A distance union, not blended overlaps, retains the sleeve shoulder.
    if(x<-.97&&y>.702&&y<1.086&&Math.abs(z)<.141)
      for(let i=1;i<SUPERIOR_SEAT.length;i++)
        lumen=Math.max(lumen,-capsule(x,y,z,SUPERIOR_SEAT[i-1],SUPERIOR_SEAT[i],.107));
    return lumen;
  }
  function tissue(T,window=null) {
    // One solid: smoothed outer union minus physical cavities and real conduits.
    // Evaluate one grid for both half-space variants; do not redraw on camera/edit.
    const dims=[51,57,36], lo=[-1.65,-1.56,-.8],hi=[1.56,1.188,.827];
    const [nx,ny,nz]=dims,sy=nx,sz=nx*ny,count=nx*ny*nz, xyz=[];
    const bulk=new Float32Array(count), skin=new Float32Array(count), cavity=new Float32Array(count);
    const tb=(i,j,k)=>i+sy*j+sz*k;
    const d=hi.map((v,i)=>(v-lo[i])/(dims[i]-1)),profile=Array.from({length:ny},(_,j)=>hullRow(lo[1]+j*d[1]));
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const p=[lo[0]+i*d[0],lo[1]+j*d[1],lo[2]+k*d[2]], id=tb(i,j,k);
      xyz[id]=p;const g=field(p[0],p[1],p[2],false,profile[j]);skin[id]=window?window(...p,g[0]):g[0];
      cavity[id]=seatSuperiorLumen(...p,g[1]);bulk[id]=Math.max(skin[id],cavity[id]);
    }
    const derivative=[skin,cavity].map(arr=>{
      const N=new Float32Array(count*3), div=d.map(a=>.5/a);
      for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
        const id=tb(i,j,k),p=id*3;
        N[p]=(arr[id+1]-arr[id-1])*div[0];N[p+1]=(arr[id+sy]-arr[id-sy])*div[1];N[p+2]=(arr[id+sz]-arr[id-sz])*div[2];
      }
      return N;
    });
    function make(section,onlyCrossing=false,plane=VALVE_CUT) {
      const zAt=plane===VALVE_CUT?()=>CUT:(x,y)=>cutAt(plane,x,y),
        planeNormal=cutNormal(T,plane),maxCut=Math.max(...[lo[0],hi[0]].flatMap(x=>[lo[1],hi[1]].map(y=>zAt(x,y))));
      const sample=section?bulk.map((x,i)=>Math.max(x,xyz[i][2]-zAt(xyz[i][0],xyz[i][1]))):bulk;
      const P=[[],[],[]],N=[[],[],[]],C=[[],[],[]],I=[[],[],[]], base=[new T.Color(0xd49a89),new T.Color(0xb67c72),new T.Color(0xefbfa9)];
      const edges=new Map(), mix=(x,y,t)=>x+(y-x)*t;
      function cut(i,j) {
        const key=Math.min(i,j)*count+Math.max(i,j);if(edges.has(key))return edges.get(key);
        const a=xyz[i],b=xyz[j], t=sample[i]/(sample[i]-sample[j]);
        const p=[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
        const labels=[mix(skin[i],skin[j],t),mix(cavity[i],cavity[j],t),section?p[2]-zAt(p[0],p[1]):-100];
        const normals=derivative.map(data=>{
          const a=i*3,b=j*3, x=mix(data[a],data[b],t),y=mix(data[a+1],data[b+1],t),z=mix(data[a+2],data[b+2],t);
          const d=Math.sqrt(x*x+y*y+z*z)||1;return [x/d,y/d,z/d];
        });
        normals.push(planeNormal);const s=sample[i]<=0?1:-1,outward=b.map((v,j)=>(v-a[j])*s);
        const out={p,labels,normals,outward,indices:[-1,-1,-1]};edges.set(key,out);return out;
      }
      function tri(a,b,c) {
        const l=a.labels,m=b.labels,n=c.labels,k=dominant([l[0]+m[0]+n[0],l[1]+m[1]+n[1],l[2]+m[2]+n[2]]);
        const ax=a.p,bx=b.p,cx=c.p, uu=bx[0]-ax[0],uv=bx[1]-ax[1],uw=bx[2]-ax[2], vu=cx[0]-ax[0],vv=cx[1]-ax[1],vw=cx[2]-ax[2];
        // At an implicit interface classify face winding by the actual
        // inside-to-outside tetrahedron edge. Smoothed shading normals can
        // cross a material crease and are not a geometric orientation test.
        const px=uv*vw-uw*vv,py=uw*vu-uu*vw,pz=uu*vv-uv*vu,r=a.outward;
        if(px*px+py*py+pz*pz<1e-17)return;
        if(px*r[0]+py*r[1]+pz*r[2]<0)[b,c]=[c,b];
        const color=base[k];
        for(const n of [a,b,c]){
          if(n.indices[k]===-1){
            n.indices[k]=P[k].length/3;
            const p=n.p;P[k].push(p[0],p[1],p[2]);N[k].push(...n.normals[k]);
            const factor=clamp(.97+.069*p[1]-.014*p[0],.83,1.11);
            C[k].push(color.r*factor,color.g*factor,color.b*factor);
          }
          I[k].push(n.indices[k]);
        }
      }
      // The section intersects a subset of the same authored exterior grid.
      // Cells strictly beyond the plane never contribute to triangle clipping.
      const top=onlyCrossing?Math.min(nz-1,Math.floor((maxCut-lo[2])/d[2])+1):nz-1;
      for(let k=0;k<top;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
        const ci=tb(i,j,k),i1=ci+1,i2=i1+sy,i3=ci+sy,
          i4=ci+sz,i5=i1+sz,i6=i2+sz,i7=i3+sz;
        const mask=(sample[ci]<=0)|(sample[i1]<=0)<<1|(sample[i2]<=0)<<2|(sample[i3]<=0)<<3|
          (sample[i4]<=0)<<4|(sample[i5]<=0)<<5|(sample[i6]<=0)<<6|(sample[i7]<=0)<<7;
        const active=CELL_CASES[mask];if(!active.length)continue;
        const cube=[ci,i1,i2,i3,i4,i5,i6,i7];
        for(const a of active){
          const ac=cut(cube[a[0]],cube[a[1]]),ad=cut(cube[a[2]],cube[a[3]]),bc=cut(cube[a[4]],cube[a[5]]);
          if(a.length===6){tri(ac,ad,bc);continue;}
          const bd=cut(cube[a[6]],cube[a[7]]);tri(ac,ad,bd);tri(ac,bd,bc);
        }
      }
      return P.map((v,i)=>{
        if(!v.length)return null;
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(v,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(N[i],3));
        g.setAttribute('color',new T.Float32BufferAttribute(C[i],3));g.setIndex(I[i]);g.computeBoundingSphere();return g;
      });
    }
    // Four-chamber cut only. The max of two implicitly defined surfaces
    // is not linear through a cell. Blending their already-combined values
    // removes slivers at a thin wall where the dominant surface changes.
    // Recover the two affine fields in each original tetrahedron, intersect
    // the actual half-spaces there, and then cut that real boundary.
    function preciseClosed(plane,full=false) {
      const vertex=[[],[]],normal=[[],[]],color=[[],[]],indices=[[],[]],
        fields=[skin,cavity],edges=[new Map(),new Map()],joins=[new Map(),new Map()],
        first=new T.Color(0xd49a89),last=new T.Color(0xb67c72),
        palette=[first,last];
      const maxCut=Math.max(...[lo[0],hi[0]].flatMap(x=>[lo[1],hi[1]].map(y=>cutAt(plane,x,y))));
      function makePoint(k,ids,weights,outward,other){
        const p=[0,0,0],n=[0,0,0],N=derivative[k];
        for(let a=0;a<ids.length;a++){
          const i=ids[a],w=weights[a],v=xyz[i];
          for(let j=0;j<3;j++){p[j]+=w*v[j];n[j]+=w*N[i*3+j];}
        }
        const length=Math.hypot(...n)||1;
        return {ids,p,n:n.map(x=>x/length),other,outward,index:-1};
      }
      function edge(k,from,to){
        const cache=edges[k],i=Math.min(from,to),j=Math.max(from,to),key=i*count+j;
        if(cache.has(key))return cache.get(key);
        const g=fields[k],h=fields[1-k],t=g[i]/(g[i]-g[j]),a=xyz[i],b=xyz[j],sign=g[i]<=0?1:-1,
          o=makePoint(k,[i,j],[1-t,t],b.map((x,c)=>(x-a[c])*sign),h[i]*(1-t)+h[j]*t);
        cache.set(key,o);return o;
      }
      function join(k,a,b){
        const ids=[...new Set([...a.ids,...b.ids])].sort((i,j)=>i-j);
        const key=ids.join('/'),cache=joins[k];
        if(cache.has(key))return cache.get(key);
        const F=fields[k],H=fields[1-k];
        const [i,j,l]=ids;
        const f1=F[j]-F[i],f2=F[l]-F[i],g1=H[j]-H[i],g2=H[l]-H[i],det=f1*g2-f2*g1;
        let o;
        if(ids.length===3&&Math.abs(det)>1e-15){
          const u=(-F[i]*g2+H[i]*f2)/det,v=(F[i]*g1-H[i]*f1)/det;
          o=makePoint(k,ids,[1-u-v,u,v],a.outward,0);
        }else{
          const t=a.other/(a.other-b.other),blend=(v,u)=>v.map((x,i)=>x+(u[i]-x)*t);
          const n=blend(a.n,b.n),length=Math.hypot(...n)||1;
          o={ids,p:blend(a.p,b.p),n:n.map(x=>x/length),other:0,outward:a.outward,index:-1};
        }
        cache.set(key,o);return o;
      }
      function add(k,v){
        if(v.index>=0)return v.index;
        v.index=vertex[k].length/3;vertex[k].push(...v.p);normal[k].push(...v.n);
        const c=palette[k],f=clamp(.97+.069*v.p[1]-.014*v.p[0],.83,1.11);
        color[k].push(c.r*f,c.g*f,c.b*f);return v.index;
      }
      function patch(k,tet){
        const i=[],o=[],d=fields[k],h=fields[1-k];
        let keep=false;
        for(const j of tet){(d[j]<=0?i:o).push(j);if(h[j]<=0)keep=true;}
        if(!keep||!i.length||!o.length)return;
        const loop=i.length===1?o.map(j=>edge(k,i[0],j)):
          o.length===1?i.map(j=>edge(k,j,o[0])):
            [edge(k,i[0],o[0]),edge(k,i[0],o[1]),edge(k,i[1],o[1]),edge(k,i[1],o[0])];
        const out=[],outward=loop[0].outward;
        for(let j=0;j<loop.length;j++){
          const a=loop[(j+loop.length-1)%loop.length],b=loop[j];
          if((a.other<=0)!==(b.other<=0))out.push(join(k,a,b));
          if(b.other<=0)out.push(b);
        }
        if(out.length<3)return;
        const a=out[0],p=a.p;
        for(let j=1;j+1<out.length;j++){
          const b=out[j],c=out[j+1],
            [U,V,W]=b.p.map((x,i)=>x-p[i]),[X,Y,Z]=c.p.map((x,i)=>x-p[i]),
            dx=V*Z-W*Y,dy=W*X-U*Z,dz=U*Y-V*X;
          if(dx*dx+dy*dy+dz*dz<1e-19)continue;
          if(dx*outward[0]+dy*outward[1]+dz*outward[2]<0)indices[k].push(add(k,a),add(k,c),add(k,b));
          else indices[k].push(add(k,a),add(k,b),add(k,c));
        }
      }
      const top=full?nz-1:Math.min(nz-1,Math.floor((maxCut-lo[2])/d[2])+1);
      for(let k=0;k<top;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
        const ci=tb(i,j,k),i1=ci+1,i2=i1+sy,i3=ci+sy,
          i4=ci+sz,i5=i1+sz,i6=i2+sz,i7=i3+sz,cube=[ci,i1,i2,i3,i4,i5,i6,i7];
        const isContoured=fields.map(F=>cube.some(i=>F[i]<=0)&&cube.some(i=>F[i]>0));
        if(!isContoured[0]&&!isContoured[1])continue;
        for(const tet of TS){
          const t=tet.map(i=>cube[i]);
          if(isContoured[0])patch(0,t);
          if(isContoured[1])patch(1,t);
        }
      }
      return vertex.map((v,i)=>{
        if(!v.length)return null;
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(v,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(normal[i],3));
        g.setAttribute('color',new T.Float32BufferAttribute(color[i],3));g.setIndex(indices[i]);g.computeBoundingSphere();return g;
      });
    }
    make.preciseClosed=preciseClosed;
    return make;
  }
  function sectionFromClosed(T,closed,sectionPlane=VALVE_CUT) {
    // Clip the already-authored smooth closed shell, not a coincident grid
    // slab. All crossing edges are welded onto the same plane vertices before
    // triangulating the visible cut material, including actual lumen holes.
    const plane=new Map(), adjacency=new Map(), flat=sectionPlane===VALVE_CUT,
      planeNormal=cutNormal(T,sectionPlane),zAt=(x,y)=>cutAt(sectionPlane,x,y),
      distance=(p,i)=>p.getZ(i)-zAt(p.getX(i),p.getY(i));
    const capKey=p=>Math.round(p[0]*1e7)+','+Math.round(p[1]*1e7);
    const graphPoint=(x,y)=>{
      const key=capKey([x,y]);
      if(!plane.has(key)){
        const u=Math.fround(x),v=Math.fround(y);plane.set(key,{key,p:[u,v,flat?CUT:Math.fround(zAt(u,v))]});
      }
      return plane.get(key);
    };
    const connect=(a,b)=>{
      if(a===b)return;
      if(!adjacency.has(a))adjacency.set(a,new Set());
      if(!adjacency.has(b))adjacency.set(b,new Set());
      adjacency.get(a).add(b);adjacency.get(b).add(a);
    };
    const geometry=(P,N,C,I)=>{
      if(!I.length)return null;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(P,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
      g.setAttribute('color',new T.Float32BufferAttribute(C,3));
      g.setIndex(I);g.computeBoundingSphere();return g;
    };
    const result=closed.slice(0,2).map(g=>{
      if(!g)return null;
      const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,idx=g.index;
      const P=[],N=[],C=[],I=[],source=new Int32Array(p.count).fill(-1),cached=new Map();
      const original=i=>{
        if(source[i]>=0)return source[i];
        const z=P.length/3;P.push(p.getX(i),p.getY(i),p.getZ(i));
        N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c.getX(i),c.getY(i),c.getZ(i));
        source[i]=z;return z;
      };
      const addCut=(a,b)=>{
        const i=Math.min(a,b),j=Math.max(a,b),edge=i*p.count+j;
        if(cached.has(edge))return cached.get(edge);
        const aDepth=flat?p.getZ(i):distance(p,i),bDepth=flat?p.getZ(j):distance(p,j),
          t=flat?(CUT-aDepth)/(bDepth-aDepth):aDepth/(aDepth-bDepth),m=(a,b)=>a+(b-a)*t;
        const s=graphPoint(m(p.getX(i),p.getX(j)),m(p.getY(i),p.getY(j)));
        const x=m(n.getX(i),n.getX(j)),y=m(n.getY(i),n.getY(j)),z=m(n.getZ(i),n.getZ(j)),d=Math.hypot(x,y,z)||1;
        const v={index:P.length/3,key:s.key};cached.set(edge,v);
        P.push(...s.p);N.push(x/d,y/d,z/d);C.push(m(c.getX(i),c.getX(j)),m(c.getY(i),c.getY(j)),m(c.getZ(i),c.getZ(j)));
        return v;
      };
      for(let t=0;t<idx.count;t+=3){
        const ids=[idx.getX(t),idx.getX(t+1),idx.getX(t+2)],side=ids.map(i=>flat?p.getZ(i)<CUT:distance(p,i)<0);
        const sum=Number(side[0])+Number(side[1])+Number(side[2]);
        if(sum===0)continue;
        if(sum===3){I.push(...ids.map(original));continue;}
        const polygon=[],split=[];
        for(let k=0;k<3;k++){
          const prev=(k+2)%3,i=ids[prev],j=ids[k];
          if(side[prev]!==side[k]){const v=addCut(i,j);polygon.push(v.index);split.push(v.key);}
          if(side[k])polygon.push(original(j));
        }
        if(split.length===2)connect(split[0],split[1]);
        for(let j=1;j+1<polygon.length;j++)I.push(polygon[0],polygon[j],polygon[j+1]);
      }
      return geometry(P,N,C,I);
    });
    const area=loop=>loop.reduce((sum,p,i)=>{
      const q=loop[(i+1)%loop.length];return sum+p[0]*q[1]-p[1]*q[0];
    },0)*.5;
    const contains=(loop,p)=>{
      let inside=false;
      for(let i=0,j=loop.length-1;i<loop.length;j=i++){
        const a=loop[i],b=loop[j];
        if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
      }
      return inside;
    };
    const loops=[],seen=new Set();
    if(!adjacency.size||Array.from(adjacency.values()).some(x=>x.size!==2)){
      result.forEach(g=>g?.dispose());return null;
    }
    for(const key of adjacency.keys()){
      if(seen.has(key))continue;
      const loop=[];let p=key,before=null;
      while(!seen.has(p)){
        seen.add(p);loop.push(plane.get(p).p);
        const next=Array.from(adjacency.get(p)).find(k=>k!==before);
        before=p;p=next;
      }
      if(p!==key||loop.length<3){result.forEach(g=>g?.dispose());return null;}
      const a=Math.abs(area(loop));if(a>1e-11)loops.push({loop,area:a,parent:-1,depth:0});
    }
    if(!loops.length){result.forEach(g=>g?.dispose());return null;}
    loops.sort((a,b)=>b.area-a.area);
    for(let k=1;k<loops.length;k++){
      const node=loops[k];
      for(let j=k-1;j>=0;j--)if(contains(loops[j].loop,node.loop[0])){
        node.parent=j;node.depth=loops[j].depth+1;break;
      }
    }
    const P=[],N=[],C=[],I=[],color=new T.Color(0xefbfa9);
    loops.forEach((l,i)=>{
      if(l.depth%2)return;
      const holes=loops.filter(m=>m.parent===i&&m.depth%2).map(m=>m.loop),verts=[...l.loop,...holes.flat()];
      const map=ring=>ring.map(p=>new T.Vector2(p[0],p[1]));
      const triangles=T.ShapeUtils.triangulateShape(map(l.loop),holes.map(map)),offset=P.length/3;
      for(const p of verts){
        P.push(...p);N.push(...planeNormal);
        const f=clamp(.97+.069*p[1]-.014*p[0],.83,1.11);C.push(color.r*f,color.g*f,color.b*f);
      }
      for(let [a,b,c] of triangles){
        const A=verts[a],B=verts[b],D=verts[c];
        const cross=(B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0]);
        if(cross===0)continue;
        if(cross<0)[b,c]=[c,b];
        I.push(a+offset,b+offset,c+offset);
      }
    });
    const cap=geometry(P,N,C,I);
    if(!cap){result.forEach(g=>g?.dispose());return null;}
    cap.userData.sectionMethod='closed-surface-intersection';
    if(!flat)cap.userData.cut=sectionPlane;
    cap.userData.contours=loops.length;cap.userData.holes=loops.filter(l=>l.depth%2).length;
    return [...result,cap];
  }
  function create(canvas, opts={}) {
    const T=opts.Three||root.THREE,O=opts.Orbit||root.BuoyancyOrbit, C=opts.Core||root.CirculationCore;
    if(!canvas||!T||!O?.pose||!C?.route||!C?.edges)return null;
    if(C.route.some(id=>!ANCHORS[id])||C.edges.some(e=>!WAY[e.id]))return null;
    let renderer;try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,stencil:true,powerPreference:'high-performance'});}catch(_){return null;}
    const hasCavalMask=renderer.getContext?.()?.getContextAttributes?.()?.stencil===true;
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf3f8f0,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const oldBg=canvas.style?.background;if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 40%,#fffdf3 5%,#f5f6eb 52%,#e6eee7 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.015,100);
    return assemble(T,O,C,{scene,cam,renderer,canvas,oldBg,hasCavalMask,standalone:true});
  }
  // The hall owns the world, camera, lighting and the only renderer.
  // This is the same teaching specimen, with no independent surface receipt.
  // The current hall renderer has no stencil buffer; use the original
  // no-stencil route variant and never claim equivalent occluded dashes.
  function buildInHall(T,parent,{Core:C=root.CirculationCore,Orbit:O=root.BuoyancyOrbit}={}){
    if(!T?.Group||!parent?.isObject3D||!O?.pose||!C?.route||!C?.edges||
       C.route.some(id=>!ANCHORS[id])||C.edges.some(e=>!WAY[e.id]))return null;
    const scene=new T.Group();scene.name='circulation-mounted-apparatus';
    // Do not expose the unprepared group of all possible routes to the hall.
    scene.visible=false;parent.add(scene);
    try{
      return assemble(T,O,C,{scene,cam:null,renderer:null,canvas:null,oldBg:null,hasCavalMask:false,standalone:false});
    }catch(error){scene.removeFromParent();throw error;}
  }
  function assemble(T,O,C,{scene,cam,renderer,canvas,oldBg,hasCavalMask,standalone}){
    const owned=new Set(),keep=o=>(owned.add(o),o);
    const S=(color,options={})=>keep(new T.MeshStandardMaterial({color,roughness:.48,metalness:0,...options}));
    const B=(color,options={})=>keep(new T.MeshBasicMaterial({color,...options}));
    const mesh=(n,g,m,parent=scene)=>{
      const o=new T.Mesh(g,m);o.name=n;parent.add(o);return o;};
    const grp=(n,parent=scene)=>{const g=new T.Group();g.name=n;parent.add(g);return g;};
    const V=a=>new T.Vector3(...a), Y=new T.Vector3(0,1,0);
    if(standalone){
      scene.add(new T.HemisphereLight(0xf7fbf5,0x8eaa9f,.96));
      for(const [color,w,x,y,z] of [[0xffefdc,2.10,-7,13,10],[0xe3f6ff,1.04,9,6,-11],[0xfff5ed,.56,8,-5,6]]){
        const light=new T.DirectionalLight(color,w);light.position.set(x,y,z);scene.add(light);
      }
    }
    const model=grp('circulation-teaching-model'), hart=grp('integral-myocardium',model), nodes=grp('core-node-anchors',model);
    const course=grp('ordered-circulation-edges',model), roots=grp('anatomic-vessel-roots',model),
      lung=grp('paired-lung-context',model), body=grp('abstract-tissue-bed',model);
    const lowerCavaSection=grp('inferior-caval-context',model);
    lowerCavaSection.userData={from:'lower-body',to:'rightAtrium',role:'context-not-a-tracked-edge',anatomicalSide:'right'};
    const symbols=grp('visible-anatomy-annotations',scene), valves=grp('optional-one-way-valves',model), markerGroup=grp('single-tracked-blood-element',model);
    // A closer true heart wall clears the passive-vessel bit on depth pass.
    const cavalDepth=ref=>({stencilWrite:false,stencilRef:ref,stencilWriteMask:1,stencilZPass:T.ReplaceStencilOp}),
      maskCavalEdge=id=>id==='venaCavae:rightAtrium'||id==='rightAtrium:rightVentricle';
    const cavalContextMaterials=[];let fourCavaSeat=null;
    const mats=[S(0xffffff,{vertexColors:true,...cavalDepth(0)}),S(0xffffff,{vertexColors:true,roughness:.67,...cavalDepth(0)}),
      S(0xffffff,{vertexColors:true,roughness:.78,...cavalDepth(0)})];
    const shells={};let buildTissue=null,chamberBounds=null,windowWitness=null;
    function ensureShell(k) {
      if(shells[k])return shells[k];
      if(k!=='aortic-window')buildTissue ||= tissue(T);
      const rig=grp('heart-'+k,hart);shells[k]=rig;
      const focused=k==='aortic-window',isCut=k!=='exterior'&&!focused, plane=k==='chambers'?FOUR_CUT:VALVE_CUT;
      let raw=focused?tissue(T,rootWindow(T,valveObjects.aortic)).preciseClosed(plane,true):
          k==='chambers'?buildTissue.preciseClosed(plane):buildTissue(false,isCut,plane),
        cut=isCut?sectionFromClosed(T,raw,plane):null;
      const precise=k==='chambers'&&!!cut;
      if(k==='chambers'&&!cut){
        raw.forEach(g=>g?.dispose());raw=buildTissue(false,true,plane);
        cut=sectionFromClosed(T,raw,plane);
      }
      if(isCut)raw.forEach(g=>g?.dispose());
      const geometry=isCut?(cut||buildTissue(true,false,plane)):raw;
      rig.userData.sectionMethod=focused?'rounded-local-axial-cut':cut?'closed-surface-intersection':isCut?(k==='section'?'original-section-fallback':'section-fallback'):'closed';
      if(k==='chambers'){
        rig.userData.view='four-chamber-teaching-section';
        rig.userData.shellMethod=precise?'independent-affine-halfspaces':'legacy-fallback';
      }
      geometry.forEach((g,i)=>{
        if(!g)return;keep(g);const m=mesh(['myocardium-outer-surface','lumen-interior-wall','real-section-tissue'][i],g,mats[i],rig);
        m.userData={structure:'myocardium',part:i,physical:true};
        if(standalone&&k==='section')m.onAfterRender=(display,world,eye,geo,material)=>{
          const f=windowWitness,count=geo?.index?.count??geo?.attributes?.position?.count;
          if(!f||f.painted||display!==renderer||world!==scene||eye!==cam||f.subject!==model.userData||geo!==m.geometry||material!==m.material||
             !m.visible||!rig.visible||material?.visible===false||material?.colorWrite===false||!(material?.opacity>0)||
             !(count>0)||geo.drawRange.start!==0||geo.drawRange.count<count)return;
          const gl=display.getContext?.(),mask=gl?.getParameter?.(gl.COLOR_WRITEMASK);
          if(display.getRenderTarget?.()!=null||display.getScissorTest?.()===true||mask&&(!mask[0]||!mask[1]||!mask[2]||!mask[3]))return;
          f.painted=true;
        };
        if(k==='section'||focused)valveIndex(g); // Prepare once while building this exact shell, not on the teacher's first tap.
      });
      if(shells.section&&shells.exterior)buildTissue=null;
      return rig;
    }
    const markerBall=keep(new T.SphereGeometry(.034,21,14)), capSphere=keep(new T.SphereGeometry(1,30,21));
    const arrowRadius=.047,arrowHeight=.132,arrowLead=.119;
    const arrowGeo=keep(new T.ConeGeometry(arrowRadius,arrowHeight,13)), anatomyArrow=keep(new T.ConeGeometry(.034,.097,11));
    const CAVA_RETURN='bodyCapillaries:venaCavae',CAVA_ENTRY='venaCavae:rightAtrium';
    // Its path and timing are unchanged. A thin, closely sampled mesh lets
    // the same cone follow the tighter curve without painting empty space.
    const curvedCue=keep(new T.ConeGeometry(arrowRadius,arrowHeight,13,12)),
      curvedCueStart=curvedCue.attributes.position.array.slice(),
      pulmonaryBendCue=keep(curvedCue.clone()),systemicEntryCue=keep(arrowGeo.clone());
    const highlightLow=S(LOW,{roughness:.41}), highlightHigh=S(HIGH,{roughness:.41});
    const ghostLow=B(0x4d7884),ghostHigh=B(0x945349);
    const hiddenLow=B(0x154b61,{transparent:true,opacity:.72,depthFunc:T.GreaterDepth,depthWrite:false,toneMapped:false}),
      hiddenHigh=B(0x812529,{transparent:true,opacity:.72,depthFunc:T.GreaterDepth,depthWrite:false,toneMapped:false});
    // Do not paint either adjacent traced route over the separate passive inferior return.
    const cavalHidden=keep(hiddenLow.clone());
    Object.assign(cavalHidden,{stencilWrite:true,stencilWriteMask:0,stencilRef:1,stencilFuncMask:1,stencilFunc:T.NotEqualStencilFunc});
    const pulmonaryDashEdges=new Set(['pulmonaryArteries:lungCapillaries',
      'lungCapillaries:pulmonaryVeins','pulmonaryVeins:leftAtrium']);
    const PULMONARY_WALL_BIT=2;
    const lungHidden=[hiddenLow,hiddenHigh].map(m=>Object.assign(keep(m.clone()),{
      stencilWrite:true,stencilWriteMask:0,stencilRef:PULMONARY_WALL_BIT,
      stencilFuncMask:PULMONARY_WALL_BIT,stencilFunc:T.EqualStencilFunc
    }));
    const hintCylinder=keep(new T.CylinderGeometry(.013,.013,1,8,1,false));
    const traces={};
    const markers=Object.fromEntries(C.nodes.map(d=>{
      const a=grp('node:'+d.id,nodes);a.position.fromArray(ANCHORS[d.id]);
      a.userData={id:d.id,label:d.label,type:d.type,side:d.side,oxygen:d.oxygen};return [d.id,a];
    }));
    CirculationLungs.mount(T,lung,{mesh,keep});
    const cluster=grp('representative-body-tissue',body);let bodyPoints=null;
    // Keep the solid tissue sample and its support next to, not inside,
    // the schematic capillary. Cant the intact bed outward so its entire
    // cutaway clears the arterial/venous bend from front, back and below.
    cluster.position.fromArray(ANCHORS.bodyCapillaries).add(V([.16,0,0]));
    cluster.rotation.y=-70*DEG;
    const bedMat=[S(0xc2ac73),S(0xd9c789),S(0xaf9972)], bedFrame=S(0xe1d6aa,{metalness:.07,roughness:.58});
    const plate=mesh('body-capillary-bed-brace',keep(new T.CylinderGeometry(.406,.422,.066,34)),bedFrame,cluster);
    plate.rotation.x=Math.PI/2;plate.position.z=-.16;
    for(let i=0;i<9;i++){
      const a=i*2.39996323, radius=.084+.233*Math.sqrt(i/8), item=mesh('body-tissue-cell',capSphere,bedMat[i%3],cluster);
      item.position.set(Math.cos(a)*radius,Math.sin(a)*radius,-.078+(i%3)*.013);
      item.scale.set(.090,.072,.075);item.rotation.z=a;
    }
    const ringGeo=keep(new T.TorusGeometry(.145,.017,9,30));
    function tricuspidSeat(pose){
      // This sector of the open teaching frame meets a wider part of the
      // authored lumen. Extend the wall-facing shoulder, not the leaflet
      // hinges or the central opening. Do not replace the removed heart wall.
      const widthAt=[[12,0],[24,.014],[36,.026],[48,.035],[60,.045],[72,0]],g=ringGeo.clone(),
        p=g.attributes.position,radial=new T.Vector3(),angles=[],
        axisZ=new T.Vector3(0,0,1).applyQuaternion(pose.quaternion).z;
      for(let i=0;i<p.count;i++){
        const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)],
          a=(Math.atan2(y,x)/DEG+360)%360,r=Math.hypot(x,y);
        angles.push(a);
        if(a<=12||a>=72||r<=.145)continue;
        const j=widthAt.findIndex(s=>s[0]>=a),
          [a0,w0]=widthAt[j-1],[a1,w1]=widthAt[j],t=(a-a0)/(a1-a0),
          w=(w0+(w1-w0)*t)*clamp((r-.145)/.010,0,1);
        radial.set(x/r,y/r,0).applyQuaternion(pose.quaternion);
        // The teaching section must not grow material out past its existing
        // anterior plane, even where the full model would still have a wall.
        const z0=pose.position.z+z*axisZ+r*radial.z;
        const dr=radial.z>0?Math.min(w,Math.max(0,(CUT-.0008-z0)/radial.z)):w;
        p.setXYZ(i,x*(1+dr/r),y*(1+dr/r),z);
      }
      g.computeVertexNormals();
      const n=g.attributes.normal,original=ringGeo.attributes.normal;
      for(let i=0;i<n.count;i++)if(angles[i]<=12||angles[i]>=72)n.setXYZ(i,original.getX(i),original.getY(i),original.getZ(i));
      return keep(g);
    }
    function mitralSeat(pose){
      // Seat only the wall-facing shelf of the existing left AV annulus.
      // The retained cut, clear bore, both hinges and the teaching path stay put.
      const profile=[[12,0],[24,.007],[36,.012],[48,.015],[60,.017],[72,.018],
        [84,.020],[96,.020],[108,.021],[120,.027],[132,.029],[144,.018],[156,.013],[168,.007],[180,0]];
      const g=ringGeo.clone(),p=g.attributes.position,radial=new T.Vector3(),angles=[];
      const axisZ=new T.Vector3(0,0,1).applyQuaternion(pose.quaternion).z;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,y),a=(Math.atan2(y,x)/DEG+360)%360;
        angles.push(a);
        if(a<=12||a>=180||r<=.145)continue;
        const j=profile.findIndex(v=>v[0]>=a),[a0,w0]=profile[j-1],[a1,w1]=profile[j];
        const w=(w0+(w1-w0)*(a-a0)/(a1-a0))*clamp((r-.145)/.010,0,1);
        radial.set(x/r,y/r,0).applyQuaternion(pose.quaternion);
        const originalZ=pose.position.z+z*axisZ+r*radial.z;
        // The shoulder must actually meet retained tissue, not span the open cut.
        const d=radial.z>0?Math.min(w,Math.max(0,(CUT-.0008-originalZ)/radial.z)):w;
        if(d>0&&originalZ+d*radial.z<=CUT-.0008+1e-10)p.setXYZ(i,x*(1+d/r),y*(1+d/r),z);
      }
      g.computeVertexNormals();
      const n=g.attributes.normal,old=ringGeo.attributes.normal;
      for(let i=0;i<n.count;i++)if(angles[i]<=12||angles[i]>=180)n.setXYZ(i,old.getX(i),old.getY(i),old.getZ(i));
      return keep(g);
    }
    const leafGeo=keep(new T.SphereGeometry(1,18,12)), valveFrame=S(0xb1936b,{metalness:.03,roughness:.54}),
      valveLeaf=S(0xeedac2,{roughness:.72,side:T.DoubleSide});
    const valveObjects={};
    const at=(o,path,t)=>{const pos=path.getPointAt(t),dir=path.getTangentAt(t);o.position.copy(pos);o.quaternion.setFromUnitVectors(Y,dir);return dir;};
    function vesselMaterial(el){
      const color=el==='lower'?rLow:rHigh;
      return [S(color,{side:T.BackSide,transparent:true,opacity:.40,depthWrite:false}),S(color,{side:T.FrontSide,transparent:true,opacity:.35,depthWrite:false})];
    }
    const glassLow=vesselMaterial('lower'),glassHigh=vesselMaterial('higher');
    const glassLowSolid=S(rLow,{roughness:.39}),glassHighSolid=S(rHigh,{roughness:.39});
    // Preserve every Core edge/endpoint. At named external joins, rotate
    // both true tube rims onto one ring and gently blend neighboring sections.
    // A red/blue exchange point likewise joins, without implying a real bore.
    const templates=Object.fromEntries(C.edges.map(e=>[e.id,{path:new T.CatmullRomCurve3(
      [ANCHORS[e.from],...WAY[e.id],ANCHORS[e.to]].map(V),false,'centripetal'),
      radius:e.from==='aorta'||e.to==='aorta'?.080:e.from==='pulmonaryArteries'?.071:.059}]));
    // Only short, hollow proximal anatomy. The canonical traced cavae edge
    // represents the upper approach; the distinct passive inferior branch
    // opens into the same chamber through its own right-atrial window.
    const inferiorPath=new T.CatmullRomCurve3(INFERIOR_INLET.map(V),false,'centripetal');
    // Do not render a connector unless it crosses the heart envelope once
    // and is patent through its own muscle-side window.
    let aorticMouth,windowVessel;
    function nearHeartRoots(){
      // TubeGeometry duplicates the first angular column for UV continuity.
      // After reshaping a vessel and recalculating native normals, those
      // coincident vertices see different triangles and form a hard lit seam.
      // Unite only their actual adjacent face-area weights, retaining every
      // other native normal, vertex, index and UV coordinate.
      function smoothTubeSeam(g,steps,sides){
        const p=g.attributes.position,n=g.attributes.normal,idx=g.index,stride=sides+1,
          sum=Array.from({length:steps+1},()=>new T.Vector3()),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),face=new T.Vector3();
        for(let i=0;i<idx.count;i+=3){
          const ai=idx.getX(i),bi=idx.getX(i+1),ci=idx.getX(i+2);
          const ends=[ai,bi,ci].filter(i=>i%stride===0||i%stride===sides);
          if(!ends.length)continue;
          a.fromBufferAttribute(p,ai);b.fromBufferAttribute(p,bi);c.fromBufferAttribute(p,ci);
          face.copy(b).sub(a).cross(c.sub(a));
          for(const j of ends)sum[Math.floor(j/stride)].add(face);
        }
        for(let i=0;i<=steps;i++){
          const v=sum[i].normalize(),a=i*stride,b=a+sides;
          if(v.lengthSq()===0)continue;
          n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
        }
        n.needsUpdate=true;
      }
      const wall=S(0xbd8170,{roughness:.61}), inner=S(0x924d44,{roughness:.69,side:T.BackSide}),
        lip=S(0xb87261,{roughness:.66,side:T.DoubleSide});
      const lowerWall=S(0x82a8b4,{roughness:.49,...cavalDepth(1)}),lowerInner=S(0x507888,{roughness:.57,side:T.BackSide,...cavalDepth(1)}),
        lowerLip=S(0x668f9d,{roughness:.55,side:T.DoubleSide,...cavalDepth(1)});
      cavalContextMaterials.push(lowerWall,lowerInner,lowerLip);
      const spec=[
        ['venaCavae:rightAtrium','venaCavae','rightAtrium',-1,.122,.083],
        [null,'inferiorVenaCava','rightAtrium',1,.126,.094],
        ['rightVentricle:pulmonaryArteries','pulmonaryArteries','rightVentricle',1,.144,.103],
        ['pulmonaryVeins:leftAtrium','pulmonaryVeins','leftAtrium',-1,.115,.078],
        ['leftVentricle:aorta','aorta','leftVentricle',1,.151,.108],
      ];
      const audit=[];
      for(const [edgeId,vesselId,chamber,dir,atRim,endRadius] of spec){
        const path=edgeId===null?inferiorPath:templates[edgeId].path,length=path.getLength(), point=s=>path.getPointAt(dir>0?s:1-s);
        const samples=Array.from({length:181},(_,i)=>{
          const s=i/180,p=point(s);return {s,f:field(p.x,p.y,p.z,false)};
        });
        const crossings=samples.slice(1).flatMap((b,i)=>{
          const a=samples[i];return (a.f[0]<0)===(b.f[0]<0)?[]:[{a,b}];
        });
        const good=crossings.length===1&&crossings[0].a.f[0]<0;
        if(!good){audit.push({vesselId,why:'outer crossing is not uniquely connected'});continue;}
        let {a:{s:low},b:{s:high}}=crossings[0];
        for(let i=0;i<21;i++){
          const mid=(low+high)/2,p=point(mid);
          if(field(p.x,p.y,p.z,false)[0]<0)low=mid;else high=mid;
        }
        const boundary=(low+high)/2, from=Math.max(0,boundary-.078/length), to=Math.min(1,boundary+.32/length);
        const continuity=Array.from({length:24},(_,i)=>{
          const p=point(from+(boundary-from)*i/23);return field(p.x,p.y,p.z,false)[1];
        });
        if(Math.min(...continuity)<=.012||to-boundary<.12/length){audit.push({vesselId,why:'lumen clearance not proven'});continue;}
        const curve=new T.Curve();curve.getPoint=(u,target=new T.Vector3())=>target.copy(point(from+(to-from)*clamp(u,0,1)));
        const steps=29,sides=20, frames=curve.computeFrenetFrames(steps,false);
        const profile=(i,wallOffset)=>{
          const u=i/steps,w=clamp((u-.16)/.84,0,1), H=w*w*(3-2*w);
          return atRim+(endRadius-atRim)*H-wallOffset;
        };
        function tube(offset){
          const g=new T.TubeGeometry(curve,steps,1,sides,false),p=g.attributes.position;
          for(let i=0;i<=steps;i++){
            const c=curve.getPointAt(i/steps),n=frames.normals[i],b=frames.binormals[i],r=profile(i,offset);
            for(let j=0;j<=sides;j++){
              const k=i*(sides+1)+j,u=j*2*Math.PI/sides,x=-r*Math.cos(u),y=r*Math.sin(u);
              p.setXYZ(k,c.x+n.x*x+b.x*y,c.y+n.y*x+b.y*y,c.z+n.z*x+b.z*y);
            }
          }
          g.computeVertexNormals();smoothTubeSeam(g,steps,sides);g.computeBoundingSphere();return keep(g);
        }
        const g=grp('root:'+vesselId,roots), outer=tube(0), liner=tube(.024);
        const inlet=vesselId==='venaCavae'?'superior':vesselId==='inferiorVenaCava'?'inferior':null;
        g.userData={vesselId,chamber,edgeId,inlet,parentCrossingCount:1,centerClearance:Math.min(...continuity),
          approachDirection:inlet?'toward-heart':null};
        const outerWall=mesh('near-vessel-outer-wall',outer,wall,g),innerWall=mesh('near-vessel-inner-wall',liner,inner,g);
        const cap=new T.BufferGeometry(), coords=[], ix=[], top=steps*(sides+1);
        for(let j=0;j<=sides;j++)for(const shape of [outer,liner]){
          const p=shape.attributes.position;coords.push(p.getX(top+j),p.getY(top+j),p.getZ(top+j));
        }
        for(let j=0;j<sides;j++)ix.push(j*2,j*2+2,j*2+1,j*2+1,j*2+2,j*2+3);
        cap.setAttribute('position',new T.Float32BufferAttribute(coords,3));cap.setIndex(ix);cap.computeVertexNormals();
        const edgeRim=mesh('open-vessel-rim',keep(cap),lip,g);
        // Roots stay in four-chamber view only if every vertex is on the retained side of
        // the same plane. A root cut off by the slice is omitted, not shown floating.
        g.userData.fourChamberRetained=[outer,liner,cap].every(geom=>{
          const p=geom.attributes.position;
          for(let i=0;i<p.count;i++)if(p.getZ(i)>cutAt(FOUR_CUT,p.getX(i),p.getY(i))+1e-6)return false;
          return true;
        });
        if(edgeId===AORTIC){
          aorticMouth={vertices:Array.from({length:coords.length/3},(_,i)=>V(coords.slice(i*3,i*3+3))),
            outward:curve.getTangentAt(1),outerWall,innerWall,edgeRim,steps,sides};
        }
        if(inlet==='inferior'){
          // The old sleeve lies just inside the atrial opening with a small
          // annular clearance. In this opened observation that joint is
          // exposed. Fit a short true outer shoulder to the near-side wall
          // without using the cut face/marker as contact. The bore, proximal
          // centerline, and full silhouette outside the atrium stay unchanged.
          if(g.userData.fourChamberRetained){
            const seated=outer.clone(),pos=seated.attributes.position;
            for(let i=0;i<8;i++){
              const u=i/7,extra=.032*(1-u*u*(3-2*u)),c=curve.getPointAt(i/steps);
              for(let j=0;j<=sides;j++){
                const idx=i*(sides+1)+j,v=new T.Vector3().fromBufferAttribute(pos,idx),
                  dir=v.clone().sub(c).normalize(),q=v.clone().addScaledVector(dir,extra);
                const inSeat=p=>hull(p.x,p.y,p.z)<-.006&&p.z<cutAt(FOUR_CUT,p.x,p.y)-.006;
                // End the tapered shoulder before either surface, rather than
                // creating a hard edge where an entire radial sample is lost.
                if(!inSeat(q)){
                  if(!inSeat(v))continue;
                  let lo=0,hi=extra;
                  for(let n=0;n<7;n++){
                    const mid=(lo+hi)*.5;
                    if(inSeat(q.copy(v).addScaledVector(dir,mid)))lo=mid;else hi=mid;
                  }
                  q.copy(v).addScaledVector(dir,lo);
                }
                pos.setXYZ(idx,q.x,q.y,q.z);
              }
            }
            seated.computeVertexNormals();smoothTubeSeam(seated,steps,sides);seated.computeBoundingSphere();
            fourCavaSeat={outerWall,standard:outer,seated:keep(seated)};
          }
          lowerCavaSection.userData.aperture=point(boundary).toArray();
          mesh('near-vessel-outer-wall',outer,lowerWall,lowerCavaSection);
          mesh('near-vessel-inner-wall',liner,lowerInner,lowerCavaSection);
          mesh('open-vessel-rim',cap,lowerLip,lowerCavaSection);
        }
        audit.push({vesselId,chamber,inlet,boundary,clearance:g.userData.centerClearance,visible:true});
      }
      roots.userData={audit,source:'four canonical proximal tubes and a separate passive inferior inlet'};
    }
    nearHeartRoots();
    const joins=new Map();
    const quat=(n,b,d)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(n,b,d));
    for(const id of ['venaCavae','pulmonaryArteries','lungCapillaries','pulmonaryVeins','aorta','bodyCapillaries']){
      const entering=C.edges.find(e=>e.to===id),leaving=C.edges.find(e=>e.from===id);
      if(!entering||!leaving||entering.circuit==='heart'||leaving.circuit==='heart')continue;
      const p=templates[entering.id],q=templates[leaving.id],inward=p.path.getTangentAt(1),outward=q.path.getTangentAt(0);
      const d=inward.clone().add(outward);
      if(d.lengthSq()<1e-10)d.copy(outward);
      d.normalize();
      const guide=Math.abs(d.y)<.8?Y:new T.Vector3(1,0,0),n=d.clone().cross(guide).normalize(),b=d.clone().cross(n);
      const exchange=C.nodes.find(v=>v.id===id)?.type==='capillaries';
      const radius=exchange ? .67*Math.min(p.radius,q.radius) : Math.max(p.radius,q.radius);
      joins.set(id,{center:V(ANCHORS[id]),radius,rotation:quat(n,b,d),forward:d});
    }
    function joinedVessel(e,path,r){
      const tightReturn=e.id===CAVA_RETURN,head=44,base=52,fine=3;
      // Keep every original upstream station before the tight superior
      // bend, then add two intermediate surface rings per original span.
      const sections=tightReturn?head+(base-head)*fine:base,sides=13,
        atArc=row=>!tightReturn?row/base:row<=head?row/base:(head+(row-head)/fine)/base;
      const sampled=tightReturn?new T.Curve():path;
      if(tightReturn){
        sampled.getPointAt=(u,out)=>path.getPointAt(atArc(u*sections),out);
        sampled.getTangentAt=(u,out)=>path.getTangentAt(atArc(u*sections),out);
      }
      const g=new T.TubeGeometry(sampled,sections,r,sides,false);
      const p=g.attributes.position,n=g.attributes.normal,turn=new T.Quaternion(),offset=new T.Vector3();
      if(tightReturn){
        // The already refined superior turn still folds across itself.
        // Rotate only its local aperture frames toward an arc-symmetric
        // chord. Preserve each centre, radius, angular phase and the
        // original welded end rings (seated below without modification).
        const apex=atArc(63),length=path.getLength(),half=r*.85/length,reach=r*2.6;
        for(let row=1;row<sections;row++){
          const u=atArc(row),d=Math.abs(u-apex)*length;
          if(d>=reach)continue;
          const nominal=g.tangents[row],centre=path.getPointAt(u),
            chord=path.getPointAt(clamp(u+half,0,1)).sub(path.getPointAt(clamp(u-half,0,1))).normalize(),
            weight=1-T.MathUtils.smoothstep(d,r*.8,reach);
          if(chord.dot(nominal)<=0||weight<=0)continue;
          const tangent=nominal.clone().lerp(chord,weight).normalize();
          turn.setFromUnitVectors(nominal,tangent);
          for(let j=0;j<=sides;j++){
            const i=row*(sides+1)+j;
            offset.fromBufferAttribute(p,i).sub(centre).applyQuaternion(turn).add(centre);
            p.setXYZ(i,offset.x,offset.y,offset.z);
            offset.fromBufferAttribute(n,i).applyQuaternion(turn).normalize();
            n.setXYZ(i,offset.x,offset.y,offset.z);
          }
        }
      }
      for(const [id,end] of [[e.from,false],[e.to,true]]){
        const weld=joins.get(id);if(!weld)continue;
        const rows=Math.max(3,Math.min(9,Math.ceil(.24*sections/path.getLength())));
        for(let j=0;j<rows;j++){
          const row=end?sections-j:j,u=j/rows,k=u*u*(3-2*u), c=j===0?weld.center:path.getPointAt(atArc(row));
          const nominal=quat(g.normals[row],g.binormals[row],g.tangents[row]);
          turn.copy(weld.rotation).slerp(nominal,k);
          const rr=weld.radius+(r-weld.radius)*k;
          for(let i=0;i<=sides;i++){
            const th=i/sides*2*Math.PI;offset.set(-Math.cos(th),Math.sin(th),0).applyQuaternion(turn);
            const index=row*(sides+1)+i;
            n.setXYZ(index,offset.x,offset.y,offset.z);
            p.setXYZ(index,c.x+offset.x*rr,c.y+offset.y*rr,c.z+offset.z*rr);
          }
        }
      }
      if(tightReturn){
        // The welded capillary rim fixes its own angular phase. Pair nearby
        // spokes at this first joint instead of twisting opposite vertices
        // together and pinching the actual lumen around the tracked sample.
        // This changes connectivity only; every station, radius and rim
        // vertex in both adjoining vessels stays in its original position.
        const localRows=Math.max(3,Math.min(9,Math.ceil(.24*sections/path.getLength()))),
          stride=sides+1,idx=g.index,na=new T.Vector3(),nb=new T.Vector3();
        for(let row=0;row<localRows;row++){
          let shift=0,best=-Infinity;
          for(let trial=0;trial<sides;trial++){
            let score=0;
            for(let k=0;k<sides;k++){
              na.fromBufferAttribute(n,row*stride+k);
              nb.fromBufferAttribute(n,(row+1)*stride+(k+trial)%sides);
              score+=na.dot(nb);
            }
            if(score>best){best=score;shift=trial;}
          }
          if(!shift)continue;
          for(let k=0;k<sides;k++){
            const a=row*stride+k,d=a+1,b=(row+1)*stride+(k+shift)%sides,c=b+1,j=(row*sides+k)*6;
            idx.setX(j,a);idx.setX(j+1,b);idx.setX(j+2,d);
            idx.setX(j+3,b);idx.setX(j+4,c);idx.setX(j+5,d);
          }
        }
      }
      g.computeBoundingSphere();return g;
    }
    for(const e of C.edges){
      const g=grp('edge:'+e.id,course), {path,radius:r}=templates[e.id], isLow=e.oxygen==='lower';
      const tubeMats=isLow?glassLow:glassHigh, solid=isLow?glassLowSolid:glassHighSolid;
      // From chambers to their own outflow, within heart this is a conceptual
      // centerline; no fake plumbing between a chamber and its valve.
      const anatomy=[];
      if(e.circuit!=='heart'){
        const geo=keep(joinedVessel(e,path,r)), bg=mesh('vessel-far-wall',geo,tubeMats[0],g), fg=mesh('vessel-near-wall',geo,tubeMats[1],g);
        bg.renderOrder=1;fg.renderOrder=3;anatomy.push(bg,fg);
      }
      const axis=mesh('tracked-path-spine',keep(new T.TubeGeometry(path,45,.020,8,false)),isLow?highlightLow:highlightHigh,g);
      axis.visible=false;axis.renderOrder=2;
      // The animated marker already carries the one active arrow. A small
      // static cue remains for the active edge when the marker is at its start.
      const hint=mesh('forward-anatomy-arrowhead',anatomyArrow,isLow?ghostLow:ghostHigh,g);
      at(hint,path,.60);
      const occult=grp('occluded-path-dashes',g);
      // Visible only at depth behind the heart surface. This reveals the
      // already-solved trajectory, not an extra duct through the muscle.
      // The gap survives zoom and changes of front/back or wall thickness.
      const nDash=Math.max(7,Math.min(44,Math.ceil(path.getLength()/.089)));
      for(let i=0;i<nDash;i++){
        const a=path.getPointAt((i+.16)/nDash), b=path.getPointAt((i+.74)/nDash);
        const direction=b.clone().sub(a),len=direction.length();if(len<.001)continue;
        const mat=pulmonaryDashEdges.has(e.id)?lungHidden[isLow?0:1]:
          isLow?(maskCavalEdge(e.id)?cavalHidden:hiddenLow):hiddenHigh;
        const dash=mesh('only-when-occluded',hintCylinder,mat,occult);
        dash.position.copy(a).add(b).multiplyScalar(.5);dash.scale.y=len;
        dash.quaternion.setFromUnitVectors(Y,direction.normalize());dash.renderOrder=5;
      }
      g.userData={edgeId:e.id,from:e.from,to:e.to,oxygen:e.oxygen,pointCount:path.points.length,
        oneWay:e.oneWay,points:path.points.map(v=>v.toArray()),circuit:e.circuit};
      // Reserve the fixed sweep of the sample/outline and its forward cone,
      // not the transient marker position. The latter would make labels jump
      // every frame. A small arclength pad bridges the sampled positions.
      const guardSteps=64, gap=path.getLength()/guardSteps+.006;
      const labelGuard=path.getSpacedPoints(guardSteps).flatMap((at,i)=>{
        const tangent=path.getTangentAt(i/guardSteps), tip=at.clone().addScaledVector(tangent,arrowLead+arrowHeight*.5),
          rear=at.clone().addScaledVector(tangent,arrowLead-arrowHeight*.5);
        return [{at,r:.110+gap},{at:rear,r:arrowRadius+gap},{at:rear.clone().lerp(tip,.5),r:arrowRadius+gap},{at:tip,r:arrowRadius*.5+gap}];
      });
      traces[e.id]={g,path,labelGuard,anatomy,axis,hint,occult,solid,r,edge:e};
      if(e.valve){
        const valve=grp('valve:'+e.valve,valves);
        const t=e.circuit==='heart'?.47:.38,p=path.getPointAt(t),d=path.getTangentAt(t);
        valve.position.copy(p);valve.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d);
        const annulus=e.valve==='tricuspid'?tricuspidSeat(valve):e.valve==='mitral'?mitralSeat(valve):ringGeo;
        mesh('conceptual-valve-ring',annulus,valveFrame,valve);
        const leaves=e.valve==='mitral'?2:3;
        for(let j=0;j<leaves;j++){
          const th=j/leaves*Math.PI*2,leaf=mesh('conceptual-leaflet',leafGeo,valveLeaf,valve);
          // This is an open teaching valve, not a heartbeat phase. Seat
          // each leaf near its rim so the tracer does not pass through tissue.
          leaf.position.set(Math.cos(th)*.135,Math.sin(th)*.135,.015);leaf.scale.set(.022,.052,.012);leaf.rotation.z=th;
        }
        valve.userData={id:e.valve,edgeId:e.id,from:e.from,to:e.to,leaflets:leaves,animation:false};valveObjects[e.valve]=valve;
      }
    }
    // Three physical cups share the same fixed annulus and commissures in
    // both positions. No separate anatomical pathway or heartbeat solver.
    let windowCusps=null;
    function mountWindowCusps(){
      if(windowCusps)return windowCusps;
      const root=valveObjects.aortic,n=48,rows=12,R=.145,a=Math.PI/3,lipRows=8,
        natural=[S(0xecc5a9,{roughness:.58,side:T.DoubleSide}),S(0xe7bfa3,{roughness:.60,side:T.DoubleSide}),
          S(0xf1ccb1,{roughness:.58,side:T.DoubleSide})];
      const curve=(f,t,shut)=>{
        const q=Math.abs(f),d=f*a,
          hinge=[R*Math.cos(d),R*Math.sin(d),-.007-.060*(1-q*q)],
          freeR=shut?R*q:.071+(R-.071)*q**2.8,
          // In closure each signed half follows precisely the same seam as
          // its neighboring cup, in opposite traversal order.
          margin=shut?Math.sign(f)*a:d,
          free=[freeR*Math.cos(margin),freeR*Math.sin(margin),-.007+(1-q*q)*(shut?.065:.063)];
        const bow=(1-q*q)*Math.sin(Math.PI*t),
          x=hinge[0]+(free[0]-hinge[0])*t+bow*(shut?.016:.008),
          y=hinge[1]+(free[1]-hinge[1])*t,
          z=hinge[2]+(free[2]-hinge[2])*t-bow*(shut?.060:.035);
        return V([x,y,z]);
      };
      windowCusps=[false,true].map(shut=>{
        const model=grp(shut?'aortic-cusps-closed':'aortic-cusps-open',root);model.visible=false;
        for(let ci=0;ci<3;ci++){
          const angle=ci*2*Math.PI/3,P=[],I=[],S=[],tangents=[],sides=[],rough=[];
          const one=(n+1)*(rows+1);
          const face=(a,b,c,d,rev=false)=>{
            if(rev)I.push(a,c,b,a,d,c);else I.push(a,b,c,a,c,d);
          };
          const turn=v=>v.applyAxisAngle(new T.Vector3(0,0,1),angle);
          for(let j=0;j<=n;j++){
            const f=2*j/n-1,q=Math.abs(f),r=.002+.0042*Math.sqrt(1-q*q);
            for(let k=0;k<=rows;k++){
              const t=k/rows,c=curve(f,t,shut),xt=curve(clamp(f+.002,-1,1),t,shut).sub(curve(clamp(f-.002,-1,1),t,shut)),
                yt=curve(f,Math.min(1,t+.004),shut).sub(curve(f,Math.max(0,t-.004),shut)),
                N=xt.clone().cross(yt).normalize();
              if(N.lengthSq()<1e-10)N.set(0,0,1);
              else if(N.z<0)N.negate();
              if(k===0||shut&&k===rows)N.set(0,0,1); // fixed hinge and exactly coapting sheets
              const D=yt.addScaledVector(xt.normalize(),-yt.dot(xt)).addScaledVector(N,-yt.dot(N)).normalize();
              S.push(c);tangents.push(N);sides.push(D);rough.push(r);
            }
          }
          for(const skin of [1,-1])for(let j=0;j<=n;j++)for(let k=0;k<=rows;k++){
            const t=k/rows,i=j*(rows+1)+k,blend=t*t*t,taper=shut&&k===rows?.42:1;
            const built=rough[i]*(.56+.44*blend)*skin*taper;
            P.push(...turn(S[i].clone().addScaledVector(tangents[i],built)).toArray());
          }
          for(let j=0;j<n;j++)for(let k=0;k<rows;k++){
            const d=j*(rows+1)+k,e=d+rows+1;
            face(d,e,e+1,d+1);face(d+one,e+one,e+1+one,d+1+one,true);
          }
          for(let j=0;j<n;j++){
            const i=j*(rows+1),b=i+rows+1;face(i,b,b+one,i+one);
          }
          for(let k=0;k<rows;k++)for(const col of [0,n]){
            const i=col*(rows+1)+k;face(i,i+1,i+1+one,i+one,col!==n);
          }
          const marginFace=I.length/3;
          let before=Array.from({length:n+1},(_,j)=>j*(rows+1)+rows);
          for(let l=1;l<=lipRows;l++){
            const last=l===lipRows,step=l/lipRows*Math.PI,after=[];
            for(let j=0;j<=n;j++){
              const i=j*(rows+1)+rows;if(last){after.push(i+one);continue;}
              const r=rough[i],p=S[i].clone().addScaledVector(tangents[i],r*Math.cos(step)*(shut?.42:1));
              // In closure both sheets are coincident only at their joined
              // edge; round back into each individual cup, never stack two beads.
              p.addScaledVector(sides[i],r*Math.sin(step)*(shut?0:1));
              after.push(P.length/3);P.push(...turn(p).toArray());
            }
            for(let j=0;j<n;j++)face(before[j],before[j+1],after[j+1],after[j]);
            before=after;
          }
          const geom=new T.BufferGeometry();
          geom.setAttribute('position',new T.Float32BufferAttribute(P,3));geom.setIndex(I);
          geom.computeVertexNormals();geom.computeBoundingSphere();
          const cusp=mesh('observed-aortic-cusp-'+(ci+1),keep(geom),natural[ci],model);
          cusp.userData={cusp:ci+1,geometry:'semilunar-hinge-and-rounded-cup',closed:shut,
            sampleCount:n+1,marginFace,curveSamples:S.filter((_,i)=>i%(rows+1)===rows).map(p=>turn(p.clone()).toArray())};
        }
        return model;
      });
      return windowCusps;
    }
    const token=mesh('tracked-blood-sample',markerBall,highlightLow,markerGroup);
    const arrow=mesh('tracked-direction-head',arrowGeo,highlightLow,markerGroup);
    const outlineRadius=.102,outlineWire=.008;
    const pulseGeo=keep(new T.TorusGeometry(outlineRadius,outlineWire,8,32)),
      pulse=mesh('track-outline',pulseGeo,B(0xf9f0c8,{depthWrite:false,side:T.DoubleSide}),markerGroup);
    for(const n of [token,arrow,pulse])n.renderOrder=2;
    const lab={};for(const id of standalone?C.route:[]){
      if(!root.document?.createElement)continue;
      const c=root.document.createElement('canvas');c.width=260;c.height=86;const ctx=c.getContext?.('2d');if(!ctx)continue;
      ctx.fillStyle='#fffaf0';ctx.strokeStyle='#e3dbc9';ctx.lineWidth=4;ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(8,10,244,64,29);else ctx.rect(8,10,244,64);
      ctx.fill();ctx.stroke();ctx.fillStyle='#4c4437';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='700 42px Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
      ctx.fillText(LAB[id]||id,130,43,210);
      const tex=keep(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;
      const sp=new T.Sprite(keep(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false})));
      sp.name='label:'+id;sp.renderOrder=8;sp.userData={id,annotation:true};symbols.add(sp);lab[id]=sp;
    }
    // One neutral referent for the pulmonary vein card. Never use a flow arrow
    // as an annotation, or draw it without the actual visible venous sleeve.
    const veinLeaderPositions=new T.Float32BufferAttribute(new Float32Array(6),3);
    const veinLeaderGeometry=keep(new T.BufferGeometry().setAttribute('position',veinLeaderPositions));
    const veinLeader=new T.Line(veinLeaderGeometry,keep(new T.LineBasicMaterial({color:0x675a4b,
      transparent:true,opacity:.85,depthTest:false,depthWrite:false,toneMapped:false})));
    veinLeader.name='referent:pulmonaryVeins';veinLeader.renderOrder=7;veinLeader.frustumCulled=false;
    veinLeader.userData={annotation:true,referent:'pulmonaryVeins'};veinLeader.visible=false;symbols.add(veinLeader);
    const veinEdges=new Set(['lungCapillaries:pulmonaryVeins','pulmonaryVeins:leftAtrium']);
    let veinEnvelopes=null;const veinProjectedBuffers=new WeakMap();
    const world=new T.Vector3(),ray=new T.Raycaster(),ndc=new T.Vector2(),tmp=new T.Vector3();
    // These immutable teaching paths, not the moving token, define the crop.
    const aorticRoute=traces[AORTIC]?.path.getSpacedPoints(64),
      aorticExit=traces['aorta:bodyCapillaries']?.path.getSpacedPoints(64),
      ventricle=V(CAVITIES.leftVentricle[0]);
    let w=0,h=0,dpr=0,drawn=false,destroyed=false,labelKey='',presented=null,sharedPrepared=false,sharedMounted=false;
    function rect(){
      const r=canvas.getBoundingClientRect?.();
      const W=typeof canvas.clientWidth==='number'?canvas.clientWidth:finite(r?.width,0),H=typeof canvas.clientHeight==='number'?canvas.clientHeight:finite(r?.height,0);
      return {W,H,l:finite(r?.left,0),t:finite(r?.top,0),cssW:finite(r?.width,W),cssH:finite(r?.height,H)};
    }
    function retirePresentation(){drawn=false;presented=null;return false;}
    function frameSurface(){
      if(destroyed||canvas.hidden||root.document?.hidden||root.document?.visibilityState==='hidden'||renderer.domElement!==canvas)return null;
      try{
        const p=rect(),gl=renderer.getContext?.(),stats=renderer.info?.render;
        const size=[p.W,p.H,p.cssW,p.cssH,canvas.width,canvas.height,gl?.drawingBufferWidth,gl?.drawingBufferHeight];
        if(!gl||gl.isContextLost?.()||p.W<32||p.H<32||!size.every(x=>Number.isFinite(x)&&x>0)||!Number.isSafeInteger(stats?.frame))return null;
        // Match the actual canvas and drawing buffer against the renderer's
        // requested CSS size and pixel ratio (Three r159 floors both axes).
        // A positive frame counter alone does not attest a readable surface.
        const bw=Math.floor(p.W*dpr),bh=Math.floor(p.H*dpr);
        if(gl.canvas!==canvas||canvas.width!==bw||canvas.height!==bh||
           gl.drawingBufferWidth!==bw||gl.drawingBufferHeight!==bh)return null;
        return {gl,size,frame:stats.frame,triangles:stats.triangles};
      }catch(_){return null;}
    }
    const sameSurface=(a,b)=>!!a&&!!b&&a.gl===b.gl&&a.size.every((x,i)=>x===b.size[i]);
    function hasPresented(){
      const q=presented,s=drawn&&frameSurface();
      if(!q||!sameSurface(q.surface,s)||s.frame!==q.surface.frame||!(s.triangles>0)||
         !q.world.equals(cam.matrixWorld)||!q.lens.equals(cam.projectionMatrix)||q.model!==model.userData)return retirePresentation();
      return true;
    }
    function submitFrame(checkWindow=false){
      retirePresentation();
      const before=frameSurface(),subject=model.userData;
      if(!before)return false;
      cam.updateMatrixWorld(true);
      const world=cam.matrixWorld.clone(),lens=cam.projectionMatrix.clone();
      const witness=checkWindow?{subject,painted:false}:null;windowWitness=witness;
      try{renderer.render(scene,cam);}finally{windowWitness=null;}
      const after=frameSurface();
      if(!sameSurface(before,after)||!(after.frame>before.frame&&after.triangles>0)||
         subject!==model.userData||!world.equals(cam.matrixWorld)||!lens.equals(cam.projectionMatrix))return false;
      presented={surface:after,world,lens,model:subject,windowPainted:!!witness?.painted};valvePaintEpoch++;drawn=true;return true;
    }
    function focusRoot(){
      if(windowVessel||!aorticMouth)return windowVessel;
      const {outerWall,innerWall,edgeRim,sides}=aorticMouth,original=[outerWall.geometry,innerWall.geometry,edgeRim.geometry],
        rows=12,stride=sides+1,limit=(rows+1)*stride;
      const truncated=m=>{
        const out=new T.BufferGeometry();
        for(const [key,a] of Object.entries(m.attributes))
          out.setAttribute(key,new T.BufferAttribute(a.array.slice(0,limit*a.itemSize),a.itemSize,a.normalized));
        out.setIndex(new T.BufferAttribute(m.index.array.slice(0,rows*sides*6),1));out.computeBoundingSphere();
        return keep(out);
      };
      const vertices=[],idx=[],rim=new T.BufferGeometry(),center=V([0,0,0]);
      for(let i=0;i<=sides;i++)for(let k=0;k<2;k++){
        const a=original[k].attributes.position,v=new T.Vector3().fromBufferAttribute(a,rows*stride+i);
        vertices.push(...v.toArray());
        if(i<sides)center.addScaledVector(v,.5/sides);
      }
      for(let i=0;i<sides;i++)idx.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
      rim.setAttribute('position',new T.Float32BufferAttribute(vertices,3));rim.setIndex(idx);rim.computeVertexNormals();
      windowVessel={objects:[outerWall,innerWall,edgeRim],original,severed:[truncated(original[0]),truncated(original[1]),keep(rim)],center};
      return windowVessel;
    }
    function aorticView(){
      // Observe through the actual section of the retained proximal sleeve,
      // not through its wall or via a synthetic transparent cut.
      const center=valveObjects.aortic.position,
        mouth=focusRoot()?.center.clone(),
        dir=mouth?mouth.sub(center).normalize():new T.Vector3(0,0,1).applyQuaternion(valveObjects.aortic.quaternion);
      const {x,y,z}=dir;
      return {azimuth:(Math.atan2(x,z)/DEG+360)%360,elevation:Math.asin(y)/DEG};
    }
    function fit(o,q,p,mode) {
      if(mode==='aortic-window'){
        const origin=valveObjects.aortic.position,dir=new T.Vector3(0,0,1).applyQuaternion(valveObjects.aortic.quaternion);
        const theta=o.view==='aortic'?aorticView():o.camera??aorticView();
        const target=origin.clone().addScaledVector(dir,.05);
        const pose=O.pose(theta,target.toArray(),12),ratio=p.W/p.H;
        cam.position.fromArray(pose.position);cam.up.fromArray(pose.up);cam.lookAt(target);
        const half=.356*Math.max(1,1/ratio)/clamp(q.params.zoom,1,1.79);
        cam.left=-half*ratio;cam.right=half*ratio;cam.top=half;cam.bottom=-half;
        cam.updateProjectionMatrix();cam.updateMatrixWorld(true);return;
      }
      const chambers=mode==='chambers',
        s=axes[o.view]??[finite(o.camera?.azimuth,351),finite(o.camera?.elevation,16)],
        target=mode==='exterior'?[.06,-.11,-.14]:[-.05,.035,-.10],
        pose=O.pose({azimuth:s[0],elevation:s[1]},target,20),ratio=p.W/p.H;
      const camTarget=V(target);
      cam.position.fromArray(pose.position);cam.up.fromArray(pose.up);cam.lookAt(camTarget);cam.updateMatrixWorld(true);
      const zoom=clamp(finite(o.camera?.zoom,q.params.zoom),.75,3),u=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),
        v=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
      let hu=0,hv=0;
      // Fit physical apparatus/route, not a shadow plane or unchanging UI.
      // Tightened for the actual organ and proximal roots, not the teaching loop.
      if(chambers&&!chamberBounds){
        chamberBounds=new T.Box3().setFromObject(shells.chambers,true);
        for(const root of roots.children)if(root.visible)chamberBounds.expandByObject(root,true);
      }
      const lo=chambers?chamberBounds.min.toArray():mode==='exterior'?[-1.57,-1.52,-.86]:[-2.34,-1.86,-.98],
        hi=chambers?chamberBounds.max.toArray():mode==='exterior'?[1.47,1.36,.76]:[2.61,2.02,.65];
      for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]]){
        tmp.set(x-target[0],y-target[1],z-target[2]);
        hu=Math.max(hu,Math.abs(tmp.dot(u)));hv=Math.max(hv,Math.abs(tmp.dot(v)));
      }
      let half=Math.max(hv,hu/ratio)*1.12/zoom, shift=0,lateralShift=0,bodyLabelShift='';
      if(!chambers&&zoom>=1.5&&p.H>112&&o.aorticFocus&&aorticMouth&&aorticRoute&&aorticExit){
        const towardViewer=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,2),
          gain=T.MathUtils.smoothstep(towardViewer.z,.04,.42)*
            T.MathUtils.smoothstep(aorticMouth.outward.dot(towardViewer),.018,.43)*T.MathUtils.smoothstep(p.H,112,176);
        if(gain>0){
          const height=x=>tmp.copy(x).sub(camTarget).dot(v);
          const top=mode==='exterior'?Math.min(.08,8/p.H):
            Math.max(.08,(p.W<460?24:33)/p.H), bottom=mode==='exterior'?Math.min(.08,8/p.H):.08;
          let upper=-Infinity,lower=Infinity;
          if(mode==='exterior'){
            for(const x of aorticMouth.vertices)upper=Math.max(upper,height(x));
            lower=height(ventricle)-.085;
          }else{
            for(const x of aorticRoute){
              const y=height(x);upper=Math.max(upper,y+.025);lower=Math.min(lower,y-.035);
            }
            const edge=half*ratio, floor=lower;
            for(const x of aorticExit){
              // Keep outgoing context already in the old horizontal window.
              // Feather past its edge so orbiting never snaps a sample in/out.
              const side=Math.abs(tmp.copy(x).sub(camTarget).dot(u));
              const weight=1-T.MathUtils.smoothstep(side,edge+.035,edge+.15);
              if(weight>0)lower=Math.min(lower,floor+weight*(height(x)-.035-floor));
            }
          }
          const clipped=upper-(1-2*top)*half;
          if(clipped>0){
            const fitted=Math.max(half,(upper-lower)/(2*(1-top-bottom))),
              blend=gain*T.MathUtils.smoothstep(clipped,0,.075*half);
            shift=blend*Math.max(0,upper-(1-2*top)*fitted);
            half+=(fitted-half)*blend;
          }
        }
      }
      // An explicitly chosen systemic return at higher magnification must
      // keep its real tissue bed in view, not magnify an empty heart-centred window.
      // Shift only the orthographic window, keeping the requested scale,
      // original camera direction and as much of the previous route as fits.
      if(mode==='section'&&o.bodyFocus&&q.activeInView&&q.edge.id===CAVA_RETURN&&zoom>=1.5){
        const points=(node,out)=>{
          const pos=node.geometry.attributes.position;node.updateWorldMatrix(true,false);
          for(let i=0;i<pos.count;i++)out.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld));
        };
        if(!bodyPoints){bodyPoints=[];cluster.traverse(n=>{if(n.isMesh)points(n,bodyPoints);});}
        const footprint=vertices=>{
          const b=[Infinity,-Infinity,Infinity,-Infinity];
          for(const point of vertices){tmp.copy(point).sub(camTarget);const x=tmp.dot(u),y=tmp.dot(v);
            b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],y);b[3]=Math.max(b[3],y);}
          return b;
        };
        const tissue=footprint(bodyPoints),xHalf=half*ratio,yHalf=half,limits=[-Infinity,Infinity,-Infinity,Infinity];
        // A paused marker can be far along the same return. Keep every
        // originally on-screen part of the real tracer, including the tip.
        // If both physical footprints cannot fit at this magnification,
        // leave the previous view unchanged rather than lose the trace.
        for(const node of markerGroup.children){
          if(!node.isMesh||!node.visible)continue;
          const vertices=[];points(node,vertices);const [l,r,b,t]=footprint(vertices);
          if(l>xHalf||r<-xHalf||b>yHalf||t<-yHalf)continue;
          limits[0]=Math.max(limits[0],Math.min(r,xHalf)-xHalf);
          limits[1]=Math.min(limits[1],Math.max(l,-xHalf)+xHalf);
          limits[2]=Math.max(limits[2],Math.min(t,yHalf)-yHalf);
          limits[3]=Math.min(limits[3],Math.max(b,-yHalf)+yHalf);
        }
        const fitAxis=(lo,hi,extent,a,b,fill)=>{
          const from=Math.max(a,hi-fill*extent),to=Math.min(b,lo+fill*extent);
          return from<=to?clamp(0,from,to):null;
        };
        for(const fill of [.58,1]){
          const x=fitAxis(tissue[0],tissue[1],xHalf,limits[0],limits[1],fill),
            y=fitAxis(tissue[2],tissue[3],yHalf,limits[2],limits[3],fill);
          if(x!==null&&y!==null){lateralShift=x;shift=y;if(x||y)bodyLabelShift=x+','+y;break;}
        }
      }
      // An explicit, paused departure from the lung must retain the actual
      // tracked blood element at a selected close magnification. Only
      // translate the existing orthographic window, by the smallest amount
      // that fits the original visible pieces; never steer a running trace.
      if(mode==='section'&&o.pulmonaryFocus&&q.activeInView&&q.edge.id==='lungCapillaries:pulmonaryVeins'&&zoom>=1.5){
        const bounds=[Infinity,-Infinity,Infinity,-Infinity];
        markerGroup.traverseVisible(node=>{
          if(!node.isMesh)return;
          const pos=node.geometry.attributes.position;node.updateWorldMatrix(true,false);
          for(let i=0;i<pos.count;i++){
            tmp.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld).sub(camTarget);
            const x=tmp.dot(u),y=tmp.dot(v);
            bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.max(bounds[1],x);
            bounds[2]=Math.min(bounds[2],y);bounds[3]=Math.max(bounds[3],y);
          }
        });
        const fitMarker=(lo,hi,extent)=>{
          if(!Number.isFinite(lo)||!Number.isFinite(hi))return null;
          const overflow=Math.max(0,hi-extent,-extent-lo);
          if(!overflow)return 0;
          // Feather a tiny edge margin only as the actual marker leaves the
          // window. Inside frames stay byte-for-byte as before, including
          // ordinary views and freely turning across the clipping boundary.
          const pad=Math.min(extent*.018,overflow*.2),from=hi-extent+pad,to=lo+extent-pad;
          return from<=to?clamp(0,from,to):null;
        };
        const x=fitMarker(bounds[0],bounds[1],half*ratio),y=fitMarker(bounds[2],bounds[3],half);
        if(x!==null&&y!==null&&(x||y)){
          lateralShift=x;shift=y;bodyLabelShift='lung:'+x+','+y;
        }
      }
      // Explicit paused front/rear close views can lose the entire upper
      // venous or pulmonary tracer. Shift the existing window only when
      // the original sample is wholly above it and all four chamber
      // references can remain in frame at the exact requested scale.
      if(mode==='section'&&o.proximalFocus&&q.activeInView&&zoom>=1.5&&
         (o.view==='front'||o.view==='rear')&&
         ['venaCavae:rightAtrium','pulmonaryArteries:lungCapillaries',
          'pulmonaryVeins:leftAtrium'].includes(q.edge.id)){
        const bounds=[Infinity,-Infinity,Infinity,-Infinity];
        markerGroup.traverseVisible(node=>{
          if(!node.isMesh)return;
          const pos=node.geometry.attributes.position;node.updateWorldMatrix(true,false);
          for(let i=0;i<pos.count;i++){
            tmp.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld).sub(camTarget);
            const x=tmp.dot(u),y=tmp.dot(v);
            bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.max(bounds[1],x);
            bounds[2]=Math.min(bounds[2],y);bounds[3]=Math.max(bounds[3],y);
          }
        });
        const [l,r,b,t]=bounds;
        // Do not change even a partly visible original tracer or move the
        // free camera. Keep every original chamber direction reference.
        if(b>shift+half&&l>=lateralShift-half*ratio&&r<=lateralShift+half*ratio&&
           t-b<2*half){
          const pad=Math.min(half*.018,(b-shift-half)*.2),next=t-half+pad,
            keepsChambers=['rightAtrium','rightVentricle','leftAtrium','leftVentricle'].every(id=>{
              markers[id].getWorldPosition(tmp).sub(camTarget);
              return Math.abs(tmp.dot(u)-lateralShift)<=half*ratio&&Math.abs(tmp.dot(v)-next)<=half*.982;
            });
          if(keepsChambers){shift=next;bodyLabelShift='proximal:'+shift;}
        }
      }
      cam.left=lateralShift-half*ratio;cam.right=lateralShift+half*ratio;cam.top=shift+half;cam.bottom=shift-half;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      return bodyLabelShift;
    }
    function isBlocked(loc,clip,k) {
      ndc.set(clip.x,clip.y);ray.setFromCamera(ndc,cam);
      const end=loc.clone().sub(ray.ray.origin).dot(ray.ray.direction);
      return ray.intersectObjects(shells[k].children,false).some(hit=>hit.distance<end-.028);
    }
    function localVesselCoverage(near,p,A,maxX,maxY,Q){
      // The camera is orthographic. Project each existing near-wall triangle
      // once and index only the pixels near this card. Avoid recasting the
      // complete tube set for each trial position during an orbit.
      const m=new T.Matrix4(),W=p.W*.5,H=p.H*.5,cell=12,buckets=new Map();
      const x0=A.x-maxX,x1=A.x+maxX,y0=A.y-maxY,y1=A.y+maxY;
      const address=(i,j)=>(i+16384)*32768+j+16384,get=(i,j)=>buckets.get(address(i,j));
      for(const o of near){
        const geom=o.geometry,attr=geom.attributes.position,n=attr.count,src=attr.array,ix=geom.index?.array;
        let pts=veinProjectedBuffers.get(geom);
        if(!pts){pts=new Float32Array(n*3);veinProjectedBuffers.set(geom,pts);}
        const code=veinEdges.has(o.parent.userData.edgeId)?1:2,side=o.material.side, a=m.multiplyMatrices(Q,o.matrixWorld).elements;
        for(let i=0;i<src.length;i+=3){
          const x=src[i],y=src[i+1],z=src[i+2];
          pts[i]=(a[0]*x+a[4]*y+a[8]*z+a[12])*W;pts[i+1]=(a[1]*x+a[5]*y+a[9]*z+a[13])*H;
          pts[i+2]=a[2]*x+a[6]*y+a[10]*z+a[14];
        }
        for(let k=0,N=ix?ix.length:n;k<N;k+=3){
          const i=(ix?ix[k]:k)*3,j=(ix?ix[k+1]:k+1)*3,l=(ix?ix[k+2]:k+2)*3;
          const x=pts[i],y=pts[i+1],a=pts[j]-x,b=pts[j+1]-y,c=pts[l]-x,d=pts[l+1]-y,div=a*d-b*c;
          if(Math.abs(div)<1e-7||(side===T.FrontSide&&div<0)||(side===T.BackSide&&div>0))continue;
          const fromX=Math.max(x0,Math.min(x,pts[j],pts[l])),toX=Math.min(x1,Math.max(x,pts[j],pts[l])),
            fromY=Math.max(y0,Math.min(y,pts[j+1],pts[l+1])),toY=Math.min(y1,Math.max(y,pts[j+1],pts[l+1]));
          if(fromX>toX||fromY>toY)continue;
          const tri=[x,y,pts[i+2],a,b,c,d,1/div,pts[j+2]-pts[i+2],pts[l+2]-pts[i+2],code];
          for(let ix=Math.floor(fromX/cell),ex=Math.floor(toX/cell);ix<=ex;ix++)
            for(let iy=Math.floor(fromY/cell),ey=Math.floor(toY/cell);iy<=ey;iy++){
              let bin=get(ix,iy);if(!bin)buckets.set(address(ix,iy),bin=[]);bin.push(tri);
            }
        }
      }
      return (x,y)=>{
        let nearest=1,code=0;
        for(const [sx,sy,sz,a,b,c,d,inv,jz,kz,id] of get(Math.floor(x/cell),Math.floor(y/cell))??[]){
          const xx=x-sx,yy=y-sy,u=(xx*d-yy*c)*inv,v=(a*yy-b*xx)*inv;
          if(u<-.00001||v<-.00001||u+v>1.00001)continue;
          const z=sz+jz*u+kz*v;if(z<nearest&&z>-1){nearest=z;code=id;}
        }
        return code;
      };
    }
    function anchorPulmonaryVein(q,p,sp,h,screenX,screenY){
      if(!sp?.visible)return;
      const at=markers.pulmonaryVeins.getWorldPosition(new T.Vector3());
      const tubes=Object.values(traces).filter(t=>t.g.visible&&t.anatomy.length);
      const near=tubes.map(t=>t.anatomy[1]);
      if(lowerCavaSection.visible)near.push(lowerCavaSection.children[0]);
      // Cache model-space arcs, but work in current screen pixels. Protect
      // both neighboring tubes and the selected tracer's continuous sweep;
      // don't move the label or its referent every time a sample advances.
      veinEnvelopes??=new Map(Object.values(traces).filter(t=>t.anatomy.length).map(t=>{
        const n=Math.max(20,Math.ceil(t.path.getLength()/.055));
        return [t.edge.id,t.path.getSpacedPoints(n)];
      }));
      const Q=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),m=Q.elements,
        W=p.W*.5,H=p.H*.5,px=({x,y,z})=>({x:(m[0]*x+m[4]*y+m[8]*z+m[12])*W,y:(m[1]*x+m[5]*y+m[9]*z+m[13])*H});
      const unit=p.H/h,A=px(at),xHalf=sp.scale.x*unit*.469,yHalf=sp.scale.y*unit*.373;
      const actualSurface=localVesselCoverage(near,p,A,3.5*xHalf,3.8*yHalf,Q);
      if(actualSurface(A.x,A.y)!==1){sp.visible=false;return;}
      const cards=Object.values(lab).filter(o=>o!==sp&&o.visible).map(o=>{
        const z=px(o.position);return {x:z.x,y:z.y,X:o.scale.x*unit*.49,Y:o.scale.y*unit*.44};
      });
      const samples=[];
      for(const t of tubes){
        const active=t.edge.id===q.edge.id,pad=active?Math.max(t.r,.066):t.r,R=(pad+.016)*unit,
          X=3.5*xHalf+R,Y=3.8*yHalf+R,own=veinEdges.has(t.edge.id);
        for(const v of veinEnvelopes.get(t.edge.id)??[]){
          const b=px(v);if(Math.abs(b.x-A.x)<X&&Math.abs(b.y-A.y)<Y)samples.push({...b,R,active,own});
        }
      }
      const reference=px(sp.position), choices=[];
      const pickVessel=(x,y)=>actualSurface(x,y)===2;
      const candidate=[[(reference.x-A.x)/(xHalf*2),(reference.y-A.y)/(yHalf*2)],
        [0,.96],[0,-.96],[0,-1.18],[0,1.18],[0,-1.42],[0,1.42],[0,-1.58],[0,1.58],
        [.13,1.18],[-.13,1.18],[.13,-1.18],[-.13,-1.18],[.13,1.42],[-.13,1.42],[.13,-1.42],[-.13,-1.42],
        [.19,.84],[-.19,.84],[.19,-.84],[-.19,-.84],[.28,.96],[-.28,.96],[.28,-.96],[-.28,-.96],
        [.31,1.28],[-.31,1.28],[.31,-1.28],[-.31,-1.28],
        [.46,.98],[-.46,.98],[.46,-.98],[-.46,-.98]];
      let best;
      for(const [fx,fy] of candidate){
        const ox=fx*xHalf*2,oy=fy*yHalf*2,x=A.x+ox,y=A.y+oy;
        if(Math.abs(x)+xHalf>p.W*.48||Math.abs(y)+yHalf>p.H*.48)continue;
        if(cards.some(c=>Math.abs(c.x-x)<c.X+xHalf+2&&Math.abs(c.y-y)<c.Y+yHalf+2))continue;
        const L=Math.hypot(ox,oy);
        // Start just outside the visible paper, terminate on the exact
        // existing physical anchor. This short neutral line has no arrowhead.
        const r=Math.min(xHalf/Math.abs(ox),yHalf/Math.abs(oy));
        const length=L*(1-r)-1;
        if(length<3||length>23)continue;
        const t=r+1/L,sx=x-ox*t,sy=y-oy*t,dx=sx-A.x,dy=sy-A.y,d2=dx*dx+dy*dy;
        let bad=0,active=0,other=0,own=0;
        for(const b of samples){
          const xx=Math.max(0,Math.abs(x-b.x)-xHalf), yy=Math.max(0,Math.abs(y-b.y)-yHalf);
          if(xx*xx+yy*yy<b.R*b.R){if(b.active)active++;else if(b.own)own++;else other++;}
          if(!b.own){
            const bx=b.x-A.x,by=b.y-A.y,t=Math.max(0,Math.min(1,(bx*dx+by*dy)/d2)), ax=bx-t*dx,ay=by-t*dy,clear=b.R*.78;
            if(ax*ax+ay*ay<clear*clear)bad++;
          }
        }
        const score=other*16+bad*9+own*3+L+.01*Math.hypot(x-reference.x,y-reference.y);
        if(!active)choices.push({x,y,ox,oy,sx,sy,score});
      }
      choices.sort((a,b)=>a.score-b.score);
      // The centerline envelope ranks safe possibilities cheaply. Verify a
      // few contenders against the real projected vessel surfaces as well,
      // including the choice on each side of the vein. This is event-sized,
      // not a playback-time depth scan.
      const shortlisted=[...new Set([...choices.slice(0,3),...choices.filter(t=>t.oy>0).slice(0,3),
          ...choices.filter(t=>t.oy<0).slice(0,3)])];
      for(const t of shortlisted){
        const pool=[[0,0],[-.48,0],[.48,0],[0,.45],[0,-.45],[-.40,.37],[.40,.37],[-.40,-.37],[.40,-.37]];
        const wrong=pool.reduce((n,[x,y])=>n+(pickVessel(t.x+x*xHalf,t.y+y*yHalf)?1:0),0);
        const score=t.score+wrong*125;
        if(!best||score<best.score)best={...t,score};
      }
      // Only the target label can move or disappear. A connected card must
      // have a meaningful endpoint and never mask the original active cue.
      if(!best){sp.visible=false;return;}
      sp.position.copy(at).addScaledVector(screenX,best.ox/unit).addScaledVector(screenY,best.oy/unit);
      const start=at.clone().addScaledVector(screenX,(best.sx-A.x)/unit).addScaledVector(screenY,(best.sy-A.y)/unit);
      veinLeaderPositions.setXYZ(0,start.x,start.y,start.z);veinLeaderPositions.setXYZ(1,at.x,at.y,at.z);
      veinLeaderPositions.needsUpdate=true;veinLeader.visible=true;
    }
    function annotate(q,p,shown,mode,view) {
      for(const sp of Object.values(lab))sp.visible=false;veinLeader.visible=false;if(!shown)return;
      // Two contextual labels, not a wall of name badges. The separate
      // diagram remains the full anatomical route and all labels are there.
      const requested=q.activeInView?[q.current.id,q.next.id].filter(id=>q.visibleNodeIds.includes(id)):[];
      const seen=[], h=cam.top-cam.bottom, w=cam.right-cam.left;
      const labw=(p.W<460?53:72)*w/p.W, labh=labw*.33;
      // Stay visually in the same chamber/vessel column before attempting a
      // lateral placement. Nearby cardiac and vessel structures must not
      // look like the label's new referent when the real path is reserved.
      const guard=traces[q.edge.id].labelGuard;
      const guardedOffsets=[[0,.75],[0,-.75],[0,1.45],[0,-1.45],[0,1.95],[0,-1.95],
        [.66,.75],[-.66,.75],[.66,-.75],[-.66,-.75],
        [.66,1.45],[-.66,1.45],[.66,-1.45],[-.66,-1.45]];
      const offsets=q.edge.id==='rightVentricle:pulmonaryArteries'?guardedOffsets:[...[[0,.75],[1,.75],[-1,.75],[2,.75],[-2,.75]],...guardedOffsets];
      const route=q.activeInView&&guard?guard.map(({at,r})=>
        ({clip:at.clone().project(cam),x:(labw+2*r)/w,y:(labh+2*r)/h})):[];
      const screenX=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),screenY=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
      for(const id of requested){
        const sp=lab[id];if(!sp)continue;
        const at=markers[id].getWorldPosition(new T.Vector3()),clip=at.clone().project(cam);
        if(Math.abs(clip.x)>.87||Math.abs(clip.y)>.85||isBlocked(at,clip,mode))continue;
        let place=null;
        for(const [dx,dy] of offsets){
          const t=at.clone().addScaledVector(screenY,labh*dy).addScaledVector(screenX,dx*labw*.72),c=t.clone().project(cam);
          if(Math.abs(c.x)+labw/w>.975||Math.abs(c.y)+labh/h>.975)continue;
          if(seen.some(z=>Math.abs(z.x-c.x)<labw*1.02*2/w&&Math.abs(z.y-c.y)<labh*1.15*2/h))continue;
          if(route.some(({clip:z,x,y})=>Math.abs(z.x-c.x)<x&&Math.abs(z.y-c.y)<y))continue;
          seen.push(c);place=t;break;
        }
        if(place){sp.position.copy(place);sp.scale.set(labw,labh,1);sp.visible=true;}
      }
      anchorPulmonaryVein(q,p,lab.pulmonaryVeins,h,screenX,screenY);
    }
    let systemicCueWidth=1;
    function routeCue(edge,t,path){
      const systemic=edge===CAVA_RETURN,pulmonary=edge==='lungCapillaries:pulmonaryVeins',
        aortic=edge==='leftVentricle:aorta',outlet=pulmonary||aortic,
        L=systemic||outlet?path.getLength():0,remain=L*(1-t),reach=arrowLead+arrowHeight*.5;
      let strength=systemic?1-T.MathUtils.smoothstep(remain,.24,.65):0;
      if(pulmonary&&remain>reach){
        // At the lung return elbow a straight tangent takes the red arrow
        // outside the actual tube. Only bend it where its tip departs from
        // the authored route by a significant fraction of this tube's radius.
        const tangentTip=path.getPointAt(t).addScaledVector(path.getTangentAt(t),reach),
          error=tangentTip.distanceTo(path.getPointAt(t+reach/L)),r=traces[edge].r;
        strength=T.MathUtils.smoothstep(error,.50*r,r);
      }
      // Both of these actual welded outlets turn before the moving
      // direction cone has finished. Use the old adjacent path instead of
      // extrapolating its straight tangent through the vessel wall. Blend
      // only near the outlet, keeping the sample and the direction cue.
      if(outlet)strength=Math.max(strength,1-T.MathUtils.smoothstep(remain,.24,.36));
      const station=L/52,join=pulmonary?joins.get('lungCapillaries'):null,
        // This symbol enters a narrower, welded exchange collar before the elbow.
        // Fit only its transverse width; neither the sample nor the tube changes.
        width=join?T.MathUtils.lerp(join.radius*.70/arrowRadius,1,T.MathUtils.smoothstep(t*L,station,6*station)):1;
      if(strength<=0&&width>=1){arrow.geometry=arrowGeo;return;}
      const cue=outlet?pulmonaryBendCue:curvedCue;arrow.geometry=cue;
      const next=templates[aortic?'aorta:bodyCapillaries':pulmonary?'pulmonaryVeins:leftAtrium':CAVA_ENTRY].path,nextLen=next.getLength(),p=cue.attributes.position,
        at=s=>s<=L?path.getPointAt(clamp(s/L,0,1)):next.getPointAt(clamp((s-L)/nextLen,0,1)),
        inverse=arrow.quaternion.clone().invert(),original=new T.Vector3(),axial=new T.Vector3(),
        xaxis=new T.Vector3(),zaxis=new T.Vector3(),X=new T.Vector3(1,0,0),rings=new Map(),
        normal=outlet?cue.attributes.normal:null,baseNormal=curvedCue.attributes.normal;
      if(outlet)X.applyQuaternion(arrow.quaternion);
      for(let i=0;i<p.count;i++){
        const lx=curvedCueStart[i*3]*width,ly=curvedCueStart[i*3+1],lz=curvedCueStart[i*3+2]*width;
        let frame=rings.get(ly);
        if(!frame){
          const s=L*t+arrowLead+ly, center=at(s);
          axial.copy(at(s+.009)).sub(at(s-.009)).normalize();
          xaxis.copy(X).addScaledVector(axial,-axial.dot(X)).normalize();
          zaxis.crossVectors(xaxis,axial).normalize();
          // Only the cue's transverse radius is narrowed in an
          // especially tight part of the turn. The physical sleeve, time,
          // longitudinal cue and tracked sample do not change size.
          const before=center.clone().sub(at(s-.028)).normalize(),after=at(s+.028).sub(center).normalize();
          const seat=1-.18*T.MathUtils.smoothstep(1-before.dot(after),.006,.097);
          frame=[center,xaxis.clone().multiplyScalar(seat),zaxis.clone().multiplyScalar(seat)];
          if(outlet)frame.push(axial.clone(),1/(seat*seat));rings.set(ly,frame);
        }
        const [center,x,z]=frame;
        original.copy(center).addScaledVector(x,lx).addScaledVector(z,lz)
          .sub(arrow.position).applyQuaternion(inverse);
        p.setXYZ(i,lx+(original.x-lx)*strength,ly+(original.y-ly)*strength,lz+(original.z-lz)*strength);
        if(normal){
          const nx=baseNormal.getX(i)/width,ny=baseNormal.getY(i),nz=baseNormal.getZ(i)/width;
          original.copy(x).multiplyScalar(nx*frame[4]).addScaledVector(frame[3],ny)
            .addScaledVector(z,nz*frame[4]).applyQuaternion(inverse).normalize();
          original.set(nx+(original.x-nx)*strength,ny+(original.y-ny)*strength,nz+(original.z-nz)*strength).normalize();
          normal.setXYZ(i,original.x,original.y,original.z);
        }
      }
      p.needsUpdate=true;if(normal)normal.needsUpdate=true;cue.computeBoundingSphere();
    }
    // An exposed pipe used to darken its own tracer as if a heart wall
    // were hiding it: the near surface of the solid spine wins the depth
    // test before the thinner dash inside it. In these pulmonary steps,
    // only the nearest depth-writing myocardium may supply the wall bit.
    // Closer opaque anatomy (including the spine and marker) clears it.
    const pulmonaryClear=new Map();
    scene.traverse(object=>{
      if(!object.isMesh)return;
      for(const m of [object.material].flat()){
        if(m.transparent||!m.depthWrite||!m.depthTest||mats.includes(m)||cavalContextMaterials.includes(m))continue;
        pulmonaryClear.set(m,{stencilWrite:m.stencilWrite,stencilRef:m.stencilRef,stencilWriteMask:m.stencilWriteMask,
          stencilFunc:m.stencilFunc,stencilZPass:m.stencilZPass});
      }
    });
    let pulmonaryMaskOn=false;
    function usePulmonaryMask(on){
      if(on===pulmonaryMaskOn)return;
      pulmonaryMaskOn=on;
      for(const [mat,original] of pulmonaryClear)Object.assign(mat,on?{
        stencilWrite:true,stencilRef:0,stencilWriteMask:PULMONARY_WALL_BIT,
        stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
      }:original);
    }
    function applyModel(o,q){
      const window=o.mode==='aortic-window'&&q.activeInView&&q.edge.id===AORTIC&&q.visibleValveIds.includes('aortic');
      const mode=window||o.mode==='exterior'||o.mode==='chambers'?o.mode:'section';
      ensureShell(mode);for(const [id,x] of Object.entries(shells))x.visible=id===mode;
      const teaching=mode==='section';
      // Route, lungs, tissue bed and valve symbols are annotations. An exterior
      // observation may show only the shell and independently verified roots.
      course.visible=teaching;roots.visible=!teaching;
      for(const root of roots.children)root.visible=mode!=='chambers'||root.userData.fourChamberRetained===true;
      if(fourCavaSeat)fourCavaSeat.outerWall.geometry=mode==='chambers'?fourCavaSeat.seated:fourCavaSeat.standard;
      if(window||windowVessel){
        const root=focusRoot();if(root)root.objects.forEach((x,i)=>x.geometry=(window?root.severed:root.original)[i]);
      }
      const vis=new Set(q.visibleNodeIds),edges=new Set(q.visibleEdgeIds),ve=new Set(q.visibleValveIds);
      lowerCavaSection.visible=teaching&&vis.has('venaCavae')&&lowerCavaSection.children.length>0;
      for(const [id,a] of Object.entries(markers)){a.visible=vis.has(id);a.userData.active=q.current.id===id&&q.activeInView;}
      for(const [id,o] of Object.entries(valveObjects))o.visible=(teaching||window&&id==='aortic')&&ve.has(id);
      if(window||windowCusps){
        for(const m of valveObjects.aortic.children)
          if(m.name==='conceptual-leaflet')m.visible=!window;
        const [opened,closed]=mountWindowCusps();
        opened.visible=window&&!o.aorticClosed;closed.visible=window&&o.aorticClosed;
      }
      // All other routes retain ordinary depth behavior, including after leaving this step.
      const cavalActive=hasCavalMask&&teaching&&q.activeInView&&maskCavalEdge(q.edge.id)&&lowerCavaSection.visible;
      const pulmonaryActive=hasCavalMask&&teaching&&q.activeInView&&pulmonaryDashEdges.has(q.edge.id);
      usePulmonaryMask(pulmonaryActive);
      const wallMask=pulmonaryActive?PULMONARY_WALL_BIT:1;
      for(const m of mats){
        m.stencilWrite=cavalActive||pulmonaryActive;m.stencilRef=pulmonaryActive?PULMONARY_WALL_BIT:0;m.stencilWriteMask=wallMask;
      }
      cavalHidden.stencilWrite=cavalActive;
      for(const m of cavalContextMaterials){
        m.stencilWrite=cavalActive||pulmonaryActive;m.stencilRef=pulmonaryActive?0:1;m.stencilWriteMask=wallMask;
      }
      for(const [id,n] of Object.entries(traces)){
        const active=teaching&&q.activeInView&&id===q.edge.id;
        n.g.visible=teaching&&edges.has(id);n.axis.visible=active;n.hint.visible=active;
        // GreaterDepth would draw through unrelated hall furniture without
        // an isolated stencil. Only the independent teaching surface owns
        // that overlay; the mounted real path uses ordinary depth.
        n.occult.visible=standalone&&active&&(hasCavalMask||!pulmonaryDashEdges.has(id)&&(!maskCavalEdge(id)||!lowerCavaSection.visible));
      }
      lung.visible=teaching&&vis.has('lungCapillaries');body.visible=teaching&&vis.has('bodyCapillaries');
      markerGroup.visible=teaching&&q.activeInView;
      symbols.visible=standalone&&teaching;
      if(q.activeInView){
        const t=clamp(finite(o.progress,0),0,1), path=traces[q.edge.id].path, d=at(arrow,path,t);
        token.position.copy(arrow.position);pulse.position.copy(token.position);
        arrow.position.addScaledVector(d,arrowLead);
        pulse.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d);
        // Some routed constrictions are narrower than the decorative outline.
        // Fit it to the tissue without moving or hiding the blood sample.
        const edge=q.edge.id,venaInlet=edge==='venaCavae:rightAtrium';
        if(teaching)routeCue(edge,t,path);else arrow.geometry=arrowGeo;
        token.scale.setScalar(1);
        if(teaching&&edge===CAVA_RETURN){
          const travel=t*path.getLength(),joint=joins.get('bodyCapillaries'),station=path.getLength()/52;
          // Glyph size is schematic. Keep the one marker on its original
          // trajectory. At the exchange collar, fit its transverse width
          // to the welded bore without shortening the direction cue.
          if(travel<station)token.scale.setScalar(.933+.067*T.MathUtils.smoothstep(travel,.32*station,.91*station));
          if(travel<2.1*station){
            const ratio=joint.radius*.56/arrowRadius,
              fill=ratio+(1-ratio)*T.MathUtils.smoothstep(travel,station,2.1*station);
            if(fill!==systemicCueWidth){
              const source=arrowGeo.attributes.position,pos=systemicEntryCue.attributes.position;
              for(let i=0;i<pos.count;i++)pos.setXYZ(i,source.getX(i)*fill,source.getY(i),source.getZ(i)*fill);
              pos.needsUpdate=true;systemicEntryCue.computeVertexNormals();systemicEntryCue.computeBoundingSphere();
              systemicCueWidth=fill;
            }
            arrow.geometry=systemicEntryCue;
          }
        }
        const fitOutline=venaInlet||edge==='rightAtrium:rightVentricle'||
          edge==='rightVentricle:pulmonaryArteries'||edge==='leftVentricle:aorta';
        const scale=fitOutline?clamp(annotationRoom(token.position)/(outlineRadius+outlineWire),0,1):1;
        pulse.scale.setScalar(scale);pulse.visible=scale>=.40;
        // The forward direction cone can reach the inlet before the sample.
        // Fit it at its own position so neither cue draws painted blood in muscle.
        let arrowScale=venaInlet?
          clamp(annotationRoom(arrow.position)/Math.hypot(arrowRadius,arrowHeight*.5),0,1):1;
        const exchange=q.next.type==='capillaries'&&joins.get(q.edge.to);
        if(exchange&&(1-t)*path.getLength()<.25){
          // The colored moving arrow is the current sample's direction cue,
          // unlike the mid-edge anatomy hint. End it on the entering side
          // of the two welded rims, rather than paint the next oxygen state
          // with the old color. Keep the cone's tail and the sample fixed.
          const n=exchange.forward,align=clamp(d.dot(n),-1,1),lead=arrowLead-arrowHeight*.5;
          const reach=Math.max(arrowHeight*align,arrowRadius*Math.sqrt(1-align*align),1e-6);
          const gap=-(n.dot(token.position)-n.dot(exchange.center))-align*lead;
          arrowScale=clamp((gap-.0005)/reach,0,1);
          if(arrowScale<1)arrow.position.copy(token.position).addScaledVector(d,lead+arrowHeight*.5*arrowScale);
        }
        if(edge==='rightVentricle:pulmonaryArteries'&&(1-t)*path.getLength()<.25){
          // The selected pulmonary branch bends immediately after this rim.
          // Keep this step's moving cue on the trunk instead of extrapolating
          // its outgoing tangent into empty space. Its anchor and direction,
          // and the separately drawn direction hint, remain unchanged.
          const outlet=joins.get(q.edge.to);
          if(outlet){
            const n=outlet.forward,align=clamp(d.dot(n),-1,1),half=arrowHeight*.5;
            const reach=Math.max(half*align,-half*align+arrowRadius*Math.sqrt(1-align*align),1e-6);
            const room=-(n.dot(arrow.position)-n.dot(outlet.center))-.0005;
            arrowScale=Math.min(arrowScale,clamp(room/reach,0,1));
          }
        }
        arrow.scale.setScalar(arrowScale);arrow.visible=arrowScale>=.35;
        token.material=arrow.material=q.edge.oxygen==='lower'?highlightLow:highlightHigh;
        markerGroup.userData={edgeId:q.edge.id,from:q.edge.from,to:q.edge.to,oxygen:q.edge.oxygen,t,clock:'teaching-only'};
      }
      model.userData={mode,layer:teaching?'trace':mode==='chambers'?'four-chambers':'anatomy',circuit:q.params.view,step:q.params.step,physicalHeartRate:false,clinicalModel:false};
      return mode;
    }
    function validModel(q){return !destroyed&&q?.ok&&q.visibleEdgeIds&&!!traces[q.edge?.id];}
    // A successful prepare means only that the real model was updated,
    // not that the caller rendered it or that an observation may be recorded.
    function prepare(o={}){
      sharedPrepared=false;
      if(standalone||!validModel(o.solution)||!scene.parent)return false;
      applyModel(o,o.solution);scene.updateWorldMatrix(true,true);sharedPrepared=true;
      if(!sharedMounted){scene.visible=true;sharedMounted=true;}
      return true;
    }
    function render(o={}) {
      retirePresentation();
      const q=o.solution;if(!validModel(q))return false;
      const p=rect();if(p.W<32||p.H<32){drawn=false;return true;}
      const d=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(w!==p.W||h!==p.H||dpr!==d){
        if(renderer.setDrawingBufferSize)renderer.setDrawingBufferSize(p.W,p.H,d);
        else {renderer.setPixelRatio?.(d);renderer.setSize(p.W,p.H,false);}
        w=p.W;h=p.H;dpr=d;
      }
      const mode=applyModel(o,q),teaching=mode==='section';
      const bodyLabelShift=fit(o,q,p,mode);scene.updateMatrixWorld(true);
      const cachedLabels=[mode,o.view,o.showLabels,o.aorticFocus,bodyLabelShift??'',p.W,p.H,o.camera?.azimuth,o.camera?.elevation,o.camera?.zoom,q.params.zoom,q.params.view,q.current.id].join('|');
      if(cachedLabels!==labelKey){annotate(q,p,teaching&&o.showLabels!==false,mode,o.view);labelKey=cachedLabels;}
      scene.updateMatrixWorld(true);
      // A recoverable missed frame does not disable the textual route.
      // It does retire the physical valve image and its pick authority.
      submitFrame(o.checkSampleWindow===true);return true;
    }
    const valveRay=new T.Raycaster(),valvePt=new T.Vector2();

    // The sectioned myocardium has tens of thousands of real triangles.
    // A coarse local index rejects empty boxes only: positive hits still
    // use the original face indices, the material's winding and the finite ray.
    const valveBins=new WeakMap(),valveInv=new T.Matrix4(),valveLocal=new T.Ray(),valveEnd=new T.Vector3(),
      va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),vHit=new T.Vector3();
    function valveIndex(g){
      const pos=g.attributes.position,ind=g.index,arr=pos.array,ix=ind?.array,count=ix?ix.length:pos.count;
      if(pos.isInterleavedBufferAttribute||pos.itemSize!==3||count<4800||g.drawRange.start!==0||g.drawRange.count<count)return null;
      let memo=valveBins.get(g);
      if(!memo||memo.p!==pos||memo.i!==ind||memo.pv!==pos.version||memo.iv!==ind?.version){
        // Marching-tissue triangles are generated in spatial order. Group consecutive
        // original faces: a single pass over numeric positions, no per-face objects.
        const bins=[],stride=192;
        for(let start=0;start<count;start+=stride){
          const end=Math.min(count,start+stride);let lx=Infinity,ly=Infinity,lz=Infinity,hx=-Infinity,hy=-Infinity,hz=-Infinity;
          for(let k=start;k<end;k++){
            const a=(ix?ix[k]:k)*3,x=arr[a],y=arr[a+1],z=arr[a+2];
            if(x<lx)lx=x;if(x>hx)hx=x;if(y<ly)ly=y;if(y>hy)hy=y;if(z<lz)lz=z;if(z>hz)hz=z;
          }
          bins.push({bounds:new T.Box3(new T.Vector3(lx,ly,lz),new T.Vector3(hx,hy,hz)),start,end});
        }
        memo={p:pos,i:ind,pv:pos.version,iv:ind?.version,bins};valveBins.set(g,memo);
      }
      return memo;
    }
    function shellBlocks(o){
      const g=o.geometry,memo=o.parent===shells[model.userData.mode]?valveIndex(g):null;
      if(!memo)return valveRay.intersectObject(o,false).length>0;
      const arr=memo.p.array,ix=memo.i?.array,side=o.material.side;
      valveInv.copy(o.matrixWorld).invert();valveRay.ray.at(valveRay.near,valveLocal.origin).applyMatrix4(valveInv);
      valveRay.ray.at(valveRay.far,valveEnd).applyMatrix4(valveInv);
      valveLocal.direction.subVectors(valveEnd,valveLocal.origin);const reach=valveLocal.direction.lengthSq();valveLocal.direction.normalize();
      for(const b of memo.bins){
        if(!b.bounds.containsPoint(valveLocal.origin)&&(!valveLocal.intersectBox(b.bounds,vHit)||valveLocal.origin.distanceToSquared(vHit)>reach))continue;
        for(let k=b.start;k<b.end;k+=3){
          va.fromArray(arr,(ix?ix[k]:k)*3);vb.fromArray(arr,(ix?ix[k+1]:k+1)*3);vc.fromArray(arr,(ix?ix[k+2]:k+2)*3);
          const hit=side===T.BackSide?valveLocal.intersectTriangle(vc,vb,va,true,vHit):
            valveLocal.intersectTriangle(va,vb,vc,side===T.FrontSide,vHit);
          if(hit&&valveLocal.origin.distanceToSquared(hit)<=reach)return true;
        }
      }
      return false;
    }
    let valvePaintEpoch=0,valveTouch=null;
    // Only real, frontmost valve material may be handled. The section has
    // schematic gates; the aortic window instead exposes three cupped leaflets.
    function valveHit(mode){
      const window=mode==='aortic-window',pieces=window?(windowCusps?.find(g=>g.visible)?.children||[]):
        Object.values(valveObjects).filter(g=>g.visible).flatMap(g=>g.children.filter(o=>o.isMesh&&o.visible));
      if(!pieces.length)return null;
      const gate=valveRay.intersectObjects(pieces,false)[0];if(!gate)return null;
      // Foreground labels are depth-independent and must not act as a shortcut through text.
      if(Object.values(lab).some(s=>s.visible&&valveRay.intersectObject(s,false).length))return null;
      valveRay.far=gate.distance-1e-6;let blocked=false;
      model.traverseVisible(o=>{
        if(blocked||!o.isMesh||o===gate.object)return;
        const m=o.material;
        if(Array.isArray(m)){
          blocked=valveRay.intersectObject(o,false).some(h=>{const a=m[h.face?.materialIndex];return a?.visible&&!a.transparent&&a.depthWrite;});return;
        }
        if(!m?.visible||m.transparent||!m.depthWrite)return;
        if(shellBlocks(o))blocked=true;
      });
      return blocked?null:{id:window?'aortic-cusp':gate.object.parent.userData.id,distance:gate.distance,object:gate.object};
    }
    function pickValve(x,y){
      if(!hasPresented()||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const p=rect(),mode=model.userData.mode,window=mode==='aortic-window';
      if((!window&&mode!=='section')||p.W!==w||p.H!==h||p.W<32||p.H<32||p.cssW<=0||p.cssH<=0||
        x<p.l||y<p.t||x>p.l+p.cssW||y>p.t+p.cssH)return null;
      const key=[valvePaintEpoch,x,y,p.l,p.t,p.cssW,p.cssH].join('|');
      if(valveTouch?.key===key)return valveTouch.id;
      valveRay.setFromCamera(valvePt.set((x-p.l)*2/p.cssW-1,1-(y-p.t)*2/p.cssH),cam);
      valveRay.near=cam.near;valveRay.far=cam.far;
      const id=valveHit(mode)?.id??null;valveTouch={key,id};return id;
    }
    // A geometry-only query from the caller's actual world camera/ray.
    // The hall still must prove its current frame and compare real external
    // obstructions; this function grants no gesture, recording or focus lease.
    function intersectValve(raycaster){
      const mode=model.userData.mode;
      if(standalone||destroyed||!sharedPrepared||!scene.parent||(mode!=='section'&&mode!=='aortic-window')||
         !raycaster?.ray?.origin?.isVector3||!raycaster.ray.direction?.isVector3||
         !Number.isFinite(raycaster.near)||raycaster.near<0||
         !(raycaster.far>raycaster.near)||Math.abs(raycaster.ray.direction.lengthSq()-1)>1e-6||
         !raycaster.ray.origin.toArray().every(Number.isFinite)||!raycaster.ray.direction.toArray().every(Number.isFinite))return null;
      for(let node=scene;node;node=node.parent)if(!node.visible)return null;
      scene.updateWorldMatrix(true,true);
      valveRay.ray.copy(raycaster.ray);valveRay.near=raycaster.near;valveRay.far=raycaster.far;
      valveRay.layers.mask=raycaster.layers?.mask??1;
      return valveHit(mode);
    }
    function project(which,y,z) {
      if(!hasPresented())return null;const p=rect();if(p.W<32||p.H<32)return null;
      if(typeof which==='string'){if(!markers[which])return null;markers[which].getWorldPosition(world);}
      else if(Array.isArray(which))world.fromArray(which);
      else if(which?.isVector3)world.copy(which);else world.set(which,y,z);
      if(!world.toArray().every(Number.isFinite))return null;
      const pt=world.clone().project(cam);
      return {x:p.l+(pt.x+1)*p.cssW/2,y:p.t+(1-pt.y)*p.cssH/2,z:pt.z,visible:pt.toArray().every(v=>Number.isFinite(v)&&Math.abs(v)<=1),world:world.toArray()};
    }
    function trackedSampleOutside(edge){
      // A crop is a camera-space fact, not a heart-wall occlusion. Require
      // the actual current section draw, then conservatively enclose all
      // vertices of the original sample, direction head and outline.
      if(!hasPresented()||!presented.windowPainted||model.userData.layer!=='trace'||
         !markerGroup.visible||markerGroup.userData.edgeId!==edge)return false;
      const bounds=new T.Box3(),v=new T.Vector3();let count=0,valid=true;
      markerGroup.traverseVisible(o=>{
        if(!o.isMesh)return;
        const p=o.geometry?.attributes?.position;
        if(!p?.count||o.material?.visible===false||o.material?.colorWrite===false){valid=false;return;}
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(cam);
          if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||!Number.isFinite(v.z)){valid=false;return;}
          bounds.expandByPoint(v);count++;
        }
      });
      return valid&&count>0&&(bounds.min.x>1||bounds.max.x< -1||bounds.min.y>1||bounds.max.y< -1||bounds.min.z>1||bounds.max.z< -1);
    }
    function destroy(){
      if(destroyed)return;destroyed=true;drawn=false;buildTissue=null;for(const o of owned)o.dispose();owned.clear();
      if(standalone){renderer.dispose();if(canvas.style)canvas.style.background=oldBg||'';}
      else scene.removeFromParent();
    }
    return standalone?Object.freeze({render,project,pickValve,hasPresented,trackedSampleOutside,destroy,aorticView}):
      Object.freeze({root:scene,prepare,intersectValve,dispose:destroy,aorticView,stencil:false});
  }
  return Object.freeze({create,buildInHall,cutPlane:CUT});
});
