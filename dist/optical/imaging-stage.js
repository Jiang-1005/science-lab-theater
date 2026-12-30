/* Convex-lens bench. Coordinates, including the exposed projection helpers,
 * are centimetres relative to the optical centre. +X is the direction of light;
 * +Y points up and +Z is right when facing the receiving surface from the lamp. */
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI;
  const screenHalf = 5.5, aperture = 4, floorY = -7.89;
  const virtualGuideLeft = -21.2, virtualGuideTop = 7.25;
  const ink = '#d64b22', colours = ['#eb611e', '#1875c9', '#00876d'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // One profile for the extruded object and the image. The active point (0,1)
  // on the top stroke is exactly the point traced by ImagingCore.
  const letter = [
    [-.405,0],[-.16,0],[-.16,.39],[.25,.39],[.25,.60],
    [-.16,.60],[-.16,.78],[.405,.78],[.405,1],[-.405,1]
  ];

  // A uniformly filled circular pupil projected onto the screen produces a
  // disk of radius a |1 + s/u - s/f| around EACH centre-ray intercept.
  // Convolve that disk with the three disjoint rectangles of the F. Integrating
  // coverage avoids a second, sharply drawn virtual F and avoids a CSS blur
  // tied to display resolution. This models the pattern, not absolute lux.
  function defocus(image, n, q, scratch) {
    const pixels = image.data;
    const span = screenHalf * 2, size = q.h * q.s / q.u;
    const radius = aperture * Math.abs(1 + q.s / q.u - q.s / q.f);
    const r = Math.max(radius, span / n);
    // For a unit disk, the signed integral on [0,x]×[0,y] is xy inside
    // the circle, and two circular segments minus a quadrant outside.
    let slot=0;
    const plane = (edges) => edges.map(edge => {
      const terms = scratch[slot++];
      for (let i = 0; i < n; i++) {
        const x = clamp(((i + .5) / n * span - screenHalf - edge * size) / r, -1, 1);
        terms[2 * i] = x;
        const a = Math.abs(x);
        terms[2 * i + 1] = a===1 ? PI/4 : .5 * (a * Math.sqrt(1 - a * a) + Math.asin(a));
      }
      return terms;
    });
    const [l, m, b, right] = plane([-.405, -.25, .16, .405]);
    const [start, bar0, bar1, tip0, end] = plane([0, .39, .60, .78, 1]);
    function corner(x, y, i, j) {
      const a = x[i], b = y[j];
      return a * a + b * b <= 1 ? a * b : (a * b < 0 ? -1 : 1) * (x[i+1] + y[j+1] - PI/4);
    }
    function rect(x0, x1, y0, y1, i, j) {
      return corner(x0,y0,i,j) - corner(x1,y0,i,j) - corner(x0,y1,i,j) + corner(x1,y1,i,j);
    }
    pixels.fill(0);
    const edge = x => clamp(Math.ceil((x + screenHalf) / span * n - .5), 0, n);
    const first = edge(-.405 * size - r), last = edge(.405 * size + r);
    const firstY = edge(-r), lastY = edge(size + r);
    for (let y = firstY; y < lastY; y++) for (let x = first; x < last; x++) {
      const area = rect(b,right,start,end,2*x,2*y) + rect(m,b,bar0,bar1,2*x,2*y) +
                   rect(l,b,tip0,end,2*x,2*y);
      const p = (y * n + x) * 4;
      pixels[p] = 237; pixels[p+1] = 80; pixels[p+2] = 25;
      pixels[p+3] = Math.round(255 * Math.pow(clamp(area / PI, 0, 1), .62));
    }
  }

  const circleRadius=q=>aperture*Math.abs(1+q.s/q.u-q.s/q.f);
  const smooth=w=>{w=clamp(w,0,1);return w*w*(3-2*w);};

  // Near the model plane the old 256 pixel image is too coarse to
  // represent a pupil footprint of a fraction of a 768 pixel film cell.
  // Integrate each shifted rectangle against the actual film pixel box,
  // using symmetric equal-area samples of the existing circular pupil.
  // A two-dimensional difference array avoids splatting every pupil
  // sample over every pixel; the three disjoint F rectangles remain the
  // same physical silhouette and their finite screen clipping never moves.
  // Only the region that the finite image/PSF can actually reach needs
  // native-width integration or scratch canvases. The full receiving
  // film remains physically the same 11 cm square and never crops a
  // legitimate visible sample other than at its original finite edges.
  function nearRegion(n,q){
    const k=n/(2*screenHalf),size=k*q.h*q.s/q.u,mid=n/2,r=circleRadius(q)*k,
      x=clamp(Math.floor(mid-.405*size-r-2),0,n),x1=clamp(Math.ceil(mid+.405*size+r+2),0,n),
      y=clamp(Math.floor(mid-r-2),0,n),y1=clamp(Math.ceil(mid+size+r+2),0,n);
    return {x,y,w:x1-x,h:y1-y,size,r,midX:mid-x,midY:mid-y};
  }
  function nearFilm(image,region,delta,sharp){
    const pixels=image.data,{w,h,size,r,midX,midY}=region,side=w+1;
    const rects=[[.16,.405,0,1],[-.25,.16,.39,.60],[-.405,.16,.78,1]];
    delta.fill(0,0,side*(h+1));pixels.fill(0);
    function spans(a,b,limit){
      a=clamp(a,0,limit);b=clamp(b,0,limit);if(!(b>a))return [];
      const lo=Math.floor(a),hi=Math.ceil(b)-1;
      if(lo===hi)return [[lo,lo+1,b-a]];
      const out=[],wholeA=Math.ceil(a),wholeB=Math.floor(b);
      if(a>lo)out.push([lo,lo+1,lo+1-a]);
      if(wholeB>wholeA)out.push([wholeA,wholeB,1]);
      if(b>wholeB)out.push([wholeB,wholeB+1,b-wholeB]);
      return out;
    }
    function add(x0,x1,y0,y1,a){
      if(!(a>0))return;
      delta[y0*side+x0]+=a;delta[y0*side+x1]-=a;
      delta[y1*side+x0]-=a;delta[y1*side+x1]+=a;
    }
    const rings=6,azimuths=16,weight=1/(rings*azimuths);
    for(let j=0;j<rings;j++){
      const rho=r*Math.sqrt((j+.5)/rings);
      for(let i=0;i<azimuths;i++){
        const t=TAU*(i+(j%2)*.5)/azimuths,dx=rho*Math.cos(t),dy=rho*Math.sin(t);
        for(const [l,hx,b,e] of rects){
          const xx=spans(midX+l*size+dx,midX+hx*size+dx,w),yy=spans(midY+b*size+dy,midY+e*size+dy,h);
          for(const [x0,x1,a] of xx)for(const [y0,y1,b] of yy)add(x0,x1,y0,y1,a*b*weight);
        }
      }
    }
    // Native antialiasing of a not-quite-zero disk is sampling, not
    // declaring focus or changing the physical blur. The interior ink
    // is the same existing sharp-F colour in the continuous zero limit.
    const rgb=[1,3,5].map(i=>parseInt(ink.slice(i,i+2),16));
    const aa=sharp?1-smooth(r):0,zeroBoxes=rects.map(([l,h,b,e])=>[midX+l*size,midX+h*size,midY+b*size,midY+e*size]),
      overlap=(lo,hi,at)=>Math.max(0,Math.min(hi,at+1)-Math.max(lo,at));
    for(let y=0;y<h;y++){
      let row=0;
      for(let x=0;x<w;x++){
        const p=y*side+x;row+=delta[p];const area=row+(y?delta[p-side]:0);delta[p]=area;
        const i=4*(y*w+x);
        let coverage=area;
        // Match the original sharp-path AA at zero radius. Interior
        // covered/empty cells already agree, so calibrate only edges.
        if(aa>0){
          const a=sharp[i+3];
          if((a>0&&a<255)||(a===255&&area<1-1e-8)||(a===0&&area>1e-10)){
            let zero=0;
            for(const [l,h,b,e] of zeroBoxes)zero+=overlap(l,h,x)*overlap(b,e,y);
            coverage+=aa*(a/255-zero);
          }
        }
        const alpha=Math.round(255*clamp(coverage,0,1));
        if(alpha){pixels[i]=rgb[0];pixels[i+1]=rgb[1];pixels[i+2]=rgb[2];pixels[i+3]=alpha;}
      }
    }
  }

  function surfaces(T, resources, makeCanvas, maxAnisotropy) {
    const keep = o => { resources.add(o); return o; };
    const add = (parent, obj, x=0, y=0, z=0) => {
      parent.add(obj); obj.position.set(x,y,z); return obj;
    };
    const group = (parent, name, x,y,z) => {
      const o = add(parent, new T.Group(), x,y,z); o.name = name; return o;
    };
    function mesh(g, geo, mat, x,y,z, shadow=true) {
      const o = add(g, new T.Mesh(keep(geo),keep(mat)), x,y,z);
      o.castShadow = o.receiveShadow = shadow;
      return o;
    }
    function blank(w,h) {
      const c = makeCanvas();
      c.width=w; c.height=h;
      return c;
    }
    function texture(c) {
      const tex = keep(new T.CanvasTexture(c));
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = Math.min(8, maxAnisotropy || 1);
      return tex;
    }
    const solid = (color, opts={}) => keep(new T.MeshBasicMaterial({color,...opts}));
    function flat(g,w,h,mat,x,y,z,tilt=0) {
      const o=mesh(g,new T.PlaneGeometry(w,h),mat,x,y,z,false);
      o.rotation.x=tilt; return o;
    }

    return {keep,add,group,mesh,blank,texture,solid,flat};
  }

  // Original apparatus in centimetres, independent of a camera or renderer.
  // A host can put this one model under a uniformly scaled, rotated group.
  function buildApparatus(T,parent,{makeCanvas,maxAnisotropy=1}={}) {
    if(!T?.Group||!parent?.add||typeof makeCanvas!=='function')return null;
    const bench = new T.Group(),resources=new Set();
    bench.name='convex-lens-apparatus';
    const {keep,add,group,mesh,blank,texture,solid,flat}=surfaces(T,resources,makeCanvas,maxAnisotropy);
    const enamel = (color, roughness=.34, metalness=.13, opts={}) =>
      keep(new T.MeshStandardMaterial({color,roughness,metalness,...opts}));
    const dark = enamel('#193950',.32,.34), slate = enamel('#31526b',.4,.38);
    const blue = enamel('#1467d2',.23,.28), cyan = enamel('#10a4a5',.28,.26);
    const orange = enamel('#ec6733',.28,.19), gold = enamel('#e3a04e',.25,.59);
    const steel = enamel('#a2bccb',.27,.72), polished = enamel('#dbe8ed',.19,.8);
    const ivory = enamel('#edf2f1',.42,.11), rubber = enamel('#1a2c3c',.73,.04);
    const boxGeo = new T.BoxGeometry(), rodGeo = new T.CylinderGeometry(1,1,1,32);
    const sphereGeo = new T.SphereGeometry(1,24,16);
    const box = (g,w,h,d,m,x=0,y=0,z=0,shadow=true) => {
      const o=mesh(g,boxGeo,m,x,y,z,shadow); o.scale.set(w,h,d);return o;
    };
    function rod(g,r,len,m,x=0,y=0,z=0,axis='y',shadow=true) {
      const o = mesh(g,rodGeo,m,x,y,z,shadow);
      o.scale.set(r,len,r);
      if(axis==='x')o.rotation.z = PI/2;
      if(axis==='z')o.rotation.x = PI/2;
      return o;
    }
    function dot(g,r,m,x=0,y=0,z=0) {
      const o = mesh(g,sphereGeo,m,x,y,z,false);o.scale.setScalar(r);return o;
    }
    function plate(g,w,h,d,r,m,x=0,y=0,z=0,depth=.03) {
      const a=w/2-depth, b=h/2-depth;
      const p = new T.Shape();
      p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r);
      p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b);p.lineTo(-a+r,b);
      p.quadraticCurveTo(-a,b,-a,b-r);p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b);
      const geo = new T.ExtrudeGeometry(p,{depth:d-2*depth,bevelSize:depth,bevelThickness:depth,bevelSegments:3,curveSegments:5});
      geo.translate(0,0,depth-d/2);
      return mesh(g,geo,m,x,y,z);
    }
    function band(g,r,width,m,x=0,y=0,z=0) {
      const cross=12,around=112,geo=new T.TorusGeometry(r,width,cross,around);
      // The ideal visual pupil is already radius 'aperture', the very
      // same polygonized outer glass edge used by the film model. Keep
      // the existing outer ring silhouette, axial profile and fasteners,
      // but do not let its inner decorative lips consume that pupil.
      // Both retaining lands now meet the rim along its existing sides.
      if(r-width<aperture){
        const pos=geo.getAttribute('position'),normal=geo.getAttribute('normal'),
          original=j=>r+width*Math.cos(TAU*j/cross),
          radius=j=>Math.max(aperture,original(j)),
          axial=j=>width*Math.sin(TAU*j/cross);
        for(let j=0;j<=cross;j++){
          const raw=original(j),fit=radius(j),
            changed=fit!==raw,adjacent=radius(j-1)!==original(j-1)||radius(j+1)!==original(j+1);
          if(!changed&&!adjacent)continue;
          // Local profile tangent determines the real normal after the
          // inner rounded lip becomes a flat, seated retention land.
          const dr=radius(j+1)-radius(j-1),dz=axial(j+1)-axial(j-1),len=Math.hypot(dr,dz);
          for(let i=0;i<=around;i++){
            const k=j*(around+1)+i,a=TAU*(i%around)/around,c=Math.cos(a),s=Math.sin(a);
            if(changed)pos.setXYZ(k,fit*c,fit*s,pos.getZ(k));
            normal.setXYZ(k,dz/len*c,dz/len*s,-dr/len);
          }
        }
      }
      const o=mesh(g,geo,m,x,y,z);o.rotation.y=PI/2;return o;
    }
    function line(g,a,b,mat,width,shadow=false) {
      const v=new T.Vector3(...a),w=new T.Vector3(...b),dir=w.clone().sub(v);
      const o=rod(g,width,dir.length(),mat,(v.x+w.x)/2,(v.y+w.y)/2,(v.z+w.z)/2,'y',shadow);
      o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return o;
    }
    const contact=blank(128,128), cc=contact.getContext('2d');
    const fade=cc.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'rgba(23,60,93,.25)');fade.addColorStop(.55,'rgba(45,81,109,.11)');fade.addColorStop(1,'rgba(50,88,110,0)');
    cc.fillStyle=fade;cc.fillRect(0,0,128,128);
    const softShade=solid('#ffffff',{map:texture(contact),transparent:true,depthWrite:false});
    const occlusion=group(bench,'contact');
    flat(occlusion,61,7.5,softShade,2,floorY+.014,0,-PI/2);
    const rail=group(bench,'rail');
    const footWidth=1.69, footBottom=-6.26, wayRadius=.126, indexShoeZ=1.315,indexShoeDepth=.083;
    // Captive riders, a front ruler graduated to 0.1 cm, and two upper ways.
    plate(rail,46.9,1.1,2.36,.14,dark,2,-7.01,0,.065);
    box(rail,46.52,.12,2.48,steel,2,-6.5);
    box(rail,46.52,.095,2.42,slate,2,-7.504);
    const under=group(rail,'rail-underside');
    box(under,46.23,.063,1.94,steel,2,-7.539);
    for(const z of [-.68,.68])box(under,43.96,.082,.12,slate,2,-7.59,z);
    for(const x of [-19.2,-13.6,-5.7,1.8,9.8,17.9,23.05]){
      box(under,.147,.093,1.49,slate,x,-7.577);
      for(const z of [-.83,.83]){
        rod(under,.104,.059,rubber,x,-7.593,z);
        rod(under,.071,.022,polished,x,-7.632,z);
      }
    }
    for(const z of [-.91,.91]){
      rod(rail,wayRadius,46.3,polished,2,footBottom-wayRadius,z,'x').name=z<0?'rail-way-back':'rail-way-front';
      box(rail,46,.088,.22,rubber,2,-6.45,.63*Math.sign(z));
    }
    for(const x of [-20.84,24.84]){
      const sign=Math.sign(x),end=sign<0?-(root.ImagingParameters?.limits.u.max??20):(root.ImagingParameters?.limits.s.max??24);
      // The broad housing clears the coloured index shoes at both ends.
      // A separate central shoulder touches the actual foot at the range
      // limit, without taking away the final valid ruler division.
      plate(rail,1.06,1.08,2.59,.12,slate,x,-7.06,0,.052).name=sign<0?'rail-cap-left':'rail-cap-right';
      box(rail,.18,.355,.72,steel,end+sign*(footWidth/2+.09),-6.3475,0).name=sign<0?'rail-stop-left':'rail-stop-right';
      for (const z of [-1,1]){
        rod(rail,.33,.3,rubber,x,-7.74,.84*z);
        rod(rail,.15,.065,steel,x,-7.04,1.303*z,'z');
        box(rail,.18,.031,.024,dark,x,-7.04,1.339*z);
      }
      flat(occlusion,4.8,5.2,softShade,x,floorY+.018,0,-PI/2);
    }
    function ruler(back) {
      const c=blank(4096,86), ctx=c.getContext('2d');
      ctx.fillStyle='#f6fbfa';ctx.fillRect(0,0,c.width,c.height);
      ctx.textAlign='center';ctx.font='bold 34px sans-serif';
      for(let i=-200;i<=240;i++){
        const p=(back?(-i/10+24.25):(i/10+20.25))*c.width/44.5;
        ctx.fillStyle=i===0?'#d74f23':'#163b52';
        const n=i%10===0?4:2;
        ctx.fillRect(Math.round(p)-n/2,0,n,i%10===0?34:i%5===0?23:12);
        if(i%10===0)ctx.fillText(String(Math.abs(i/10)),p,72);
      }
      const o=flat(rail,44.5,.795,solid('#ffffff',{map:texture(c)}),2,-7,back?-1.182:1.182);
      o.name=back?'bench-ruler-back':'bench-ruler-front';
      if(back)o.rotation.y=PI;
    }
    ruler(false);ruler(true);
    const topStrip=box(rail,44.5,.044,.79,ivory,2,-6.433,0);
    const upper=blank(4096,68), uc=upper.getContext('2d');
    uc.fillStyle='#eff6f9';uc.fillRect(0,0,4096,68);
    uc.font='bold 33px sans-serif';uc.textAlign='center';
    for(let i=-200;i<=240;i++){
      const p=(i/10+20.25)*4096/44.5;
      uc.fillStyle=i===0?'#eb611e':'#40637b';
      uc.fillRect(p,0,i%10===0?4:2,i%10===0?24:i%5===0?13:7);
      if(i%10===0)uc.fillText(String(Math.abs(i/10)),p,59);
    }
    flat(rail,44.5,.76,solid('#ffffff',{map:texture(upper)}),2,topStrip.position.y+.024,0,-PI/2).name='bench-ruler-top';
    // Fold under the fixed F / 2F cheeks (bottom -6.6475 cm) before
    // returning to the ruler at |z|=1.182. Both tips share the rider datum.
    const shoeFace=indexShoeZ+indexShoeDepth/2, bladeZ=indexShoeZ+.048;
    const section=[[shoeFace,-6.227],[1.385,-6.227],[1.385,-6.686],[1.344,-6.727],
      [1.222,-6.727],[1.213,-6.736],[1.196,-6.874],[1.190,-6.874],
      [1.190,-6.736],[1.227,-6.699],[1.328,-6.699],[shoeFace,-6.6705]];
    const blankIndex=new T.Shape(section.map(([z,y])=>new T.Vector2(z-bladeZ,y+6.407)));
    const blade=new T.ExtrudeGeometry(blankIndex,{depth:.176,bevelEnabled:false});
    blade.translate(0,0,-.088);blade.rotateY(-PI/2);
    const edge=blade.attributes.position, enamelColors=[],amber=new T.Color('#ffbb42'),red=new T.Color('#ad3119');
    for(let i=0;i<edge.count;i++){
      const y=edge.getY(i)-6.407;
      if(y< -6.82)edge.setX(i,edge.getX(i)/11);
      (y< -6.73?red:amber).toArray(enamelColors,3*i);
    }
    blade.computeVertexNormals();
    blade.setAttribute('color',new T.Float32BufferAttribute(enamelColors,3));
    const indexEnamel=solid(0xffffff,{vertexColors:true});
    // Two real round ways support and guide each carriage. The original
    // flat foot remains at the same vertical datum; fit a pair of machined
    // open-bottom saddles underneath it rather than a decorative bar through
    // the cylindrical guides. The clearance is model cm, not a manufacturing
    // tolerance or a load/constraint simulation.
    const guideClearance=.012,guideRadius=wayRadius+guideClearance,
      guideHalfWidth=.27,guideLength=1.46,guideBottom=-.011,guideTop=wayRadius+.048;
    function carriageGuideGeometry(){
      const p=new T.Shape(),r=guideRadius,b=guideBottom,t=guideTop,w=guideHalfWidth,corner=.018;
      const rightAngle=Math.asin(b/r),leftAngle=PI-rightAngle,lip=r*Math.cos(rightAngle);
      p.moveTo(-w,b+corner);p.lineTo(-w+corner,b);p.lineTo(-lip,b);
      for(let i=1;i<=32;i++){
        const a=leftAngle+(rightAngle-leftAngle)*i/32;
        p.lineTo(r*Math.cos(a),r*Math.sin(a));
      }
      p.lineTo(w-corner,b);p.lineTo(w,b+corner);p.lineTo(w,t-corner);
      p.lineTo(w-corner,t);p.lineTo(-w+corner,t);p.lineTo(-w,t-corner);p.closePath();
      const geo=keep(new T.ExtrudeGeometry(p,{depth:guideLength,steps:1,bevelEnabled:false,curveSegments:1}));
      geo.translate(0,0,-guideLength/2);geo.rotateY(PI/2);
      return geo;
    }
    const carriageGuide=carriageGuideGeometry();
    function carriage(name, paint, stop) {
      const g=group(bench,name);
      const foot=plate(g,footWidth,2.68,.34,.18,paint,0,footBottom+.17,0,.045);
      foot.rotation.x=-PI/2;foot.name='bench-carriage-foot';
      for(const side of [-1,1]){
        // The rail centre lies below the original foot. The upper land
        // seats inside its existing underside; the lower edge clears the
        // adjacent rubber strip and both open guide channels stay free.
        const shoe=mesh(g,carriageGuide,slate,0,footBottom-wayRadius,side*.91);
        shoe.name=side<0?'carriage-guide-shoe-back':'carriage-guide-shoe-front';
        shoe.userData={wayRadius,radialClearanceCm:guideClearance,openBottomGuide:true};
      }
      // Inside height is .17−2×.03=.11 cm: a radius above .055
      // folds both side curves over each other, making an invalid solid.
      plate(g,1.43,.17,2.56,.05,dark,0,-5.885,0,.03).name='bench-carriage-saddle';
      for(const sign of [-1,1]){
        const z=indexShoeZ*sign;
        box(g,.94,.22,indexShoeDepth,paint,0,-6.346,z).name=sign<0?'carriage-index-shoe-back':'carriage-index-shoe-front';
        const index=mesh(g,blade,indexEnamel,0,-6.407,bladeZ*sign,false);
        index.name=sign<0?'carriage-index-back':'carriage-index-front';
        if(sign<0)index.rotation.y=PI;
      }
      rod(g,.52,.15,dark,0,-5.736,0);
      rod(g,.43,.11,paint,0,-5.607,0);
      if(stop>-5.5){
        rod(g,.18,stop+5.56,polished,0,(stop-5.56)/2,0);
        rod(g,.292,.68,steel,0,-5.288,0);
        rod(g,.298,.075,dark,0,-4.987,0);
        rod(g,.099,.48,polished,0,-5.29,.35,'z');
        rod(g,.195,.225,dark,0,-5.29,.62,'z');
        rod(g,.117,.023,gold,0,-5.29,.743,'z');
      }
      flat(g,5.2,6.2,softShade,0,floorY+.023,0,-PI/2);
      return g;
    }

    // Seat the existing silver core within the dark object-box socket.
    // The higher former tip rose through the socket and in front of the
    // white optical object panel. Keep the same lower shaft and datum.
    const lamp=carriage('object',orange,-.36);
    rod(lamp,.30,.29,dark,0,-.47);
    const fixture=group(lamp,'light-box');fixture.rotation.y=-PI/2;
    const sourceOutline=plate(fixture,1,1,.31,.097,orange,0,0,.163,.034);
    const faceDepth=.34,faceCenter=.163,lenswardLetterZ=-.0195;
    const sourceFace=plate(fixture,1,1,faceDepth,.095,ivory,0,0,faceCenter,.021);
    const profile=new T.Shape();
    letter.forEach(([z,y],i)=> i ? profile.lineTo(z,y) : profile.moveTo(z,y));
    profile.closePath();
    // The lens-facing stroke is a thin relief seated against the front
    // panel. A full-depth extrusion reappeared as a second F on the rear.
    const reliefDepth=faceCenter-faceDepth*.5-lenswardLetterZ;
    const cutout = new T.ExtrudeGeometry(profile,{depth:reliefDepth,bevelEnabled:false});
    cutout.translate(0,0,lenswardLetterZ);
    const symbol=mesh(fixture,cutout,solid(ink),0,0,0);symbol.name='object-letter';
    const origin=dot(fixture,.088,solid('#fff5c1'),0,0,0);origin.name='sampled-object-tip';
    const plug=box(fixture,.51,.22,.26,slate,0,-.32,.154);
    // A mechanically attached object-height reference. The scale zero is
    // the optical axis, not the bottom of the orange housing. Both faces
    // expose the same divisions; the moving collar's datum is the F tip.
    // All new hardware is beside the box and clear of the principal beam.
    const heightScale=group(lamp,'object-height-gauge',.22,0,1.96);
    const slider=group(heightScale,'object-height-slider');
    const bracket=rod(lamp,.109,2.04,steel,0,-.548,1.02,'z');bracket.name='height-gauge-support';
    rod(lamp,.109,.43,steel,.103,-.548,1.96,'x').name='height-gauge-return-brace';
    box(heightScale,.66,.17,.35,slate,0,-.548,0).name='height-gauge-base';
    box(heightScale,.66,3.84,.145,ivory,0,1.42,0).name='height-rule-stock';
    const marks=blank(190,936),mc=marks.getContext('2d');
    mc.fillStyle='#f4f7ef';mc.fillRect(0,0,190,936);
    const yTick=y=>(3.34-y)/3.84*936;
    mc.font='bold 52px sans-serif';mc.textAlign='center';mc.textBaseline='middle';
    for(let i=0;i<=12;i++){
      const y=yTick(i*.25),major=i%4===0;
      mc.fillStyle=major?'#0c4051':'#698d95';mc.fillRect(0,y-1.5,major?61:31,3);
      if(major)mc.fillText(String(i/4),113,y);
    }
    mc.font='bold 38px sans-serif';mc.fillText('cm',119,yTick(-.32));
    const mk=solid('#ffffff',{map:texture(marks)});
    // Keep the digits at the side away from the travel cylinder. The
    // matching back print is reversed so its tick edge is next to the rod.
    const frontRule=flat(heightScale,.60,3.84,mk,0,1.42,.074);frontRule.name='height-scale-front';
    const back=blank(190,936),bc=back.getContext('2d');
    bc.fillStyle='#f4f7ef';bc.fillRect(0,0,190,936);bc.font='bold 52px sans-serif';bc.textAlign='center';bc.textBaseline='middle';
    for(let i=0;i<=12;i++){
      const y=yTick(i*.25),major=i%4===0;bc.fillStyle=major?'#0c4051':'#698d95';bc.fillRect(190-(major?61:31),y-1.5,major?61:31,3);
      if(major)bc.fillText(String(i/4),77,y);
    }
    bc.font='bold 38px sans-serif';bc.fillText('cm',71,yTick(-.32));
    const backRule=flat(heightScale,.60,3.84,solid('#fff',{map:texture(back)}),0,1.42,-.074);backRule.rotation.y=PI;backRule.name='height-scale-back';
    rod(heightScale,.074,3.76,polished,-.57,1.42,0).name='height-carrier-rail';
    for(const y of [-.46,3.30]){
      box(heightScale,.39,.11,.24,slate,-.43,y,0).name='height-rail-end-seat';
    }
    for(const [n,y] of [['min',.515],['max',3.235]])
      rod(heightScale,.16,.10,dark,-.57,y,0).name='height-travel-stop-'+n;
    // Hollow bushing on an actual uninterrupted vertical rod. The dark
    // bore leaves a 0.003 clearance; it is not a cylinder pushed into solid metal.
    const collarProfile=[ [.077,-.185],[.18,-.185],[.207,-.15],[.207,.15],[.18,.185],[.077,.185],[.077,-.185] ];
    const slidingCollar=mesh(slider,new T.LatheGeometry(collarProfile.map(p=>new T.Vector2(...p)),48),orange,-.57,0,0);
    slidingCollar.name='height-grip-collar';
    for(const sign of [-1,1]){
      const stub=box(slider,.40,.072,.14,gold,-.426,0,.157*sign);stub.name='height-grip-row';
      const k=box(slider,.18,.26,.24,dark,-.68,0,.22*sign);k.name='height-grip-paddle';
      // End tab remains to the left/right of the engraved digits.
      const tip=box(slider,.065,.041,.047,gold,-.23,0,.102*sign);tip.name='height-index-mark';
    }
    function sizeLamp(h){
      slider.position.y=h;
      const w=Math.max(1,.81*h+.68);
      sourceOutline.scale.set(w+.17,h+.79,1);
      sourceFace.scale.set(w,h+.62,1);
      sourceFace.position.y=sourceOutline.position.y=.5*h;
      symbol.scale.set(h,h,1);origin.position.y=h;symbol.userData.height=h;
      plug.position.y=-.405;
    }

    const lens=carriage('lens',cyan,-4.28);
    // The shell is a closed solid of revolution, not a transparent plane.
    // The central plane remains x=0 for the ideal thin-lens construction.
    const referenceF=6;
    // A qualitative family of equal-aperture lenses: keep the original
    // 6 cm profile and the 0.24 cm edge seated in the same retaining ring.
    // This is not a glass/material prescription or a thick-lens ray trace.
    function glassGeometry(f) {
      const shell=[],bulge=.74*(referenceF/f);
      const sag=r=>.12+bulge*(1-(r/aperture)**2);
      for(let i=0;i<=40;i++){const r=aperture*i/40;shell.push(new T.Vector2(r,-sag(r)));}
      for(let i=40;i>=0;i--){const r=aperture*i/40;shell.push(new T.Vector2(r,sag(r)));}
      return new T.LatheGeometry(shell,112);
    }
    let shapeF=referenceF;
    const glass=keep(new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.FrontSide,
      vertexShader:
        'varying vec3 n; varying vec3 p;\n'+
        'void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 n; varying vec3 p;\n'+
        // A clear dielectric appearance only: edge reflection and shallow
        // softbox glints reveal the existing solid lens, not the ray solver.
        'void main(){vec3 v=normalize(n);float ndv=clamp(abs(v.z),0.,1.);'+
        'float fresnel=.04+.96*pow(1.-ndv,5.);'+
        'float rim=smoothstep(3.52,4.,length(p.xz));'+
        'float stripe=1.-smoothstep(.025,.15,abs(dot(v.xy,vec2(.90,.4))+.65));'+
        'float glint=pow(clamp(dot(v,normalize(vec3(-.66,.4,.56))),0.,1.),78.);'+
        'vec3 c=mix(vec3(.73,.87,.90),vec3(.30,.58,.62),clamp(.49*fresnel+.46*rim,0.,1.));'+
        'float shine=clamp(stripe*.38+glint*.64,0.,1.);'+
        'gl_FragColor=vec4(mix(c,vec3(.97,1.,1.),shine),min(.68,.105+.30*fresnel+.18*rim+.18*shine));\n'+
        '#include <colorspace_fragment>\n}'
    }));
    const optic=mesh(lens,glassGeometry(shapeF),glass,0,0,0,false);
    optic.rotation.z=PI/2;optic.renderOrder=2;optic.name='clear-optic';
    band(lens,4.205,.234,dark);
    for (const side of [-1,1]) {
      band(lens,4.025,.058,polished,side*.145);
      band(lens,4.18,.035,cyan,side*.239);
      band(lens,4.36,.027,steel,side*.161);
      for (const a of [PI/4,PI*3/4,PI*5/4,PI*7/4])
        rod(lens,.067,.055,gold,.213*side,4.265*Math.cos(a),4.265*Math.sin(a),'x');
    }
    rod(lens,.38,.31,dark,0,-4.44,0);rod(lens,.345,.105,cyan,0,-4.636,0);
    rod(lens,.259,.12,steel,0,4.405,0);
    rod(lens,.193,.24,dark,0,4.57,0);
    rod(lens,.146,.033,gold,0,4.703,0);

    const screen=carriage('screen',blue,-5.6);
    const holder=group(screen,'ground-glass-screen');holder.rotation.y=-PI/2;
    // z in this local frame is -X: the two braces and hinge are *behind*
    // the receiving face, not between the lamp and the projected image.
    plate(holder,11.5,11.5,.27,.34,dark,0,0,-.172,.058);
    plate(holder,11.34,11.34,.103,.26,blue,0,0,-.057,.022);
    plate(holder,11.095,11.095,.086,.14,ivory,0,0,-.045,.02);
    for(const side of [-1,1]){
      line(holder,[0,-5.23,-.43],[side*4.85,.75,-.43],steel,.117,true);
      // Preserve the rear cap at z=-.473. Extend the bearing alone
      // into the real backing (rear face -.307) so the brace carries it.
      rod(holder,.227,.168,dark,side*4.85,.75,-.389,'z').name='screen-rear-brace-bearing';
      rod(holder,.11,.075,polished,side*4.85,.75,-.51,'z');
      for(const y of [-5.43,5.43])
        rod(holder,.083,.061,steel,side*5.39,y,-.32,'z');
    }
    plate(holder,.43,8.82,.156,.125,slate,0,-.92,-.391);
    plate(holder,1.15,.55,.32,.09,blue,0,-5.39,-.44);
    rod(holder,.182,.105,polished,0,-5.38,-.617,'z');
    const face=blank(768,768), ft=texture(face), fg=face.getContext('2d');
    const film=flat(holder,11,11,solid('#ffffff',{map:ft}),0,0,0);
    film.name='receiving-surface';
    // The opaque screen carrier can intercept a low beam even when its
    // intersection with the ideal screen plane would fall outside the film.
    // Exclude the contact-shadow plane: it is lighting, not solid apparatus.
    const screenSolids=[];
    screen.traverse(obj=>{
      if(obj.isMesh&&(obj===film||obj.geometry.type!=='PlaneGeometry'))screenSolids.push(obj);
    });
    const blockRay=new T.Raycaster(),beamStart=new T.Vector3(),beamDirection=new T.Vector3(),
      beamEnd=new T.Vector3(),localContact=new T.Vector3(),benchInverse=new T.Matrix4(),faceInBench=new T.Matrix4();
    const buf=blank(256,256), bg=buf.getContext('2d');
    const blurred=bg.createImageData(256,256);
    const pupilIntegrals=Array.from({length:9},()=>new Float64Array(2*buf.width));
    let lastBlur='',lastNear='',near=null,nearContext=null,nearPixels=null,nearDelta=null,nearBox=null,mix=null,mixContext=null,sharp=null,sharpContext=null;
    function traceF(ctx,n,height){
      const k=n/(2*screenHalf);
      ctx.save();ctx.translate(n/2,n/2);ctx.scale(k*height,-k*height);
      ctx.fillStyle=ink;ctx.beginPath();letter.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fill();ctx.restore();
    }
    function screenPattern(q,evidence,guides,exact,cropped) {
      film.userData={width:2*screenHalf,height:2*screenHalf,focused:evidence&&exact,
        focusedImageHeight:evidence&&exact?q.height:null,cropped:evidence&&exact&&cropped};
      const n=face.width, k=n/(2*screenHalf);
      fg.setTransform(1,0,0,1,0,0);
      const veil=fg.createLinearGradient(0,0,n,n);
      veil.addColorStop(0,'#ffffff');veil.addColorStop(1,'#e5eff6');
      fg.fillStyle=veil;fg.fillRect(0,0,n,n);
      fg.save();fg.translate(n/2,n/2);fg.scale(k,-k);
      for(let i=-5;i<=5;i++){
        fg.fillStyle='#99afc1';
        for(const side of [-1,1]) {
          fg.fillRect(side*5.32-.075,i-.013,.15,.026);
          fg.fillRect(i-.013,side*5.32-.075,.026,.15);
        }
      }
      if(guides && evidence) {
        fg.lineWidth=.018;fg.strokeStyle='#9db9cb';fg.setLineDash([.083,.1]);
        fg.beginPath();fg.moveTo(-5.39,0);fg.lineTo(5.39,0);
        fg.moveTo(0,-5.39);fg.lineTo(0,5.39);fg.stroke();
        fg.setLineDash([]);
      }
      fg.restore();
      if (evidence && exact) {
        // No clamp on image size or scale. The finite 11×11 cm canvas is
        // the solid receiving surface; oversized optical images are clipped.
        traceF(fg,n,q.height);
      } else if (evidence) {
        const pattern=[q.u,q.s,q.h,q.f].join(':'),radius=circleRadius(q),step=2*screenHalf/buf.width;
        // The geometric state remains non-exact. A footprint below one
        // hundred-millionth of a native pixel cannot alter the film raster;
        // only its actual chief-ray projection is rasterized in that limit.
        if(radius*k<1e-8)traceF(fg,n,-q.h*q.s/q.u);
        else{
          const blend=smooth((radius-step)/step);
          if(blend<1){
            if(pattern!==lastNear){
              nearBox=nearRegion(n,q);
              const {x,y,w,h}=nearBox,cap=(w+1)*(h+1);
              if(!near||near.width!==w||near.height!==h){
                if(!near)near=blank(w,h);else{near.width=w;near.height=h;}
                nearContext=near.getContext('2d');nearPixels=nearContext.createImageData(w,h);
              }
              if(!nearDelta||nearDelta.length<cap)nearDelta=new Float64Array(cap);
              let reference=null;
              if(radius*k<1){
                if(!sharp||sharp.width!==w||sharp.height!==h){
                  if(!sharp)sharp=blank(w,h);else{sharp.width=w;sharp.height=h;}
                  sharpContext=sharp.getContext('2d');
                }
                sharpContext.clearRect(0,0,w,h);sharpContext.save();sharpContext.translate(-x,-y);
                traceF(sharpContext,n,-q.h*q.s/q.u);sharpContext.restore();
                reference=sharpContext.getImageData(0,0,w,h).data;
              }
              nearFilm(nearPixels,nearBox,nearDelta,reference);nearContext.putImageData(nearPixels,0,0);lastNear=pattern;
            }
          }
          if(blend>0&&pattern!==lastBlur){
            defocus(blurred,buf.width,q,pupilIntegrals);bg.putImageData(blurred,0,0);lastBlur=pattern;
          }
          if(blend<=0)fg.drawImage(near,nearBox.x,nearBox.y);
          else if(blend>=1)fg.drawImage(buf,0,0,n,n);
          else{
            // Blend premultiplied filtered ink, not two translucent layers
            // on top of the receiver. Preserve the old ordinary-width
            // rendering outside the narrow resampling transition.
            // Include more than one legacy texel of padding so the
            // scaled 256px sample's interpolation tail is not clipped.
            const x=Math.max(0,nearBox.x-4),y=Math.max(0,nearBox.y-4),
              w=Math.min(n,nearBox.x+nearBox.w+4)-x,h=Math.min(n,nearBox.y+nearBox.h+4)-y;
            if(!mix||mix.width!==w||mix.height!==h){
              if(!mix)mix=blank(w,h);else{mix.width=w;mix.height=h;}
              mixContext=mix.getContext('2d');
            }
            mixContext.clearRect(0,0,w,h);mixContext.globalAlpha=1-blend;mixContext.globalCompositeOperation='source-over';
            mixContext.drawImage(near,nearBox.x-x,nearBox.y-y);mixContext.globalAlpha=blend;mixContext.globalCompositeOperation='lighter';
            mixContext.drawImage(buf,-x,-y,n,n);mixContext.globalAlpha=1;mixContext.globalCompositeOperation='source-over';
            fg.drawImage(mix,x,y);
          }
        }
      }
      ft.needsUpdate=true;
    }

    const rays=group(bench,'rays'), guidesLayer=group(rays,'construction');
    const guideInk = solid('#567592');
    // Finite cylinders have physical thickness at every camera angle. Rays
    // terminate at the face (or miss it); no transparent overlays through metal.
    const up = new T.Vector3(0,1,0), direction=new T.Vector3();
    const rayStock=rodGeo.attributes.position, terminalIdx=[];
    for(let i=0;i<rayStock.count;i++)if(rayStock.getY(i)>.25)terminalIdx.push(i);
    const faceNormal=new T.Vector3(),contactMatrix=new T.Matrix3(),localNormal=new T.Vector3(),
      inverseOrientation=new T.Quaternion();
    // First contact describes the ideal centre ray. Constrain the finite
    // presentation tube as well: its slanted terminal disk must stay on
    // the incoming side of the actual film or the struck metal face.
    function maskTerminal(mesh, normal) {
      const positions=mesh.geometry.attributes.position;
      if(normal)localNormal.copy(normal).applyQuaternion(inverseOrientation.copy(mesh.quaternion).invert());
      const nx=normal?localNormal.x*mesh.scale.x:0,ny=normal?localNormal.y*mesh.scale.y:0,
        nz=normal?localNormal.z*mesh.scale.z:0,radial=nx*nx+nz*nz;
      for(const i of terminalIdx){
        let x=rayStock.getX(i),y=rayStock.getY(i),z=rayStock.getZ(i);
        const slip=normal ? .001-nx*x-nz*z : 0;
        if(slip>0){
          const back=ny < -1e-10?Math.max(-.48,slip/ny):0;
          y+=back;
          const rest=slip-back*ny;
          if(rest>1e-10&&radial>1e-15){x+=rest*nx/radial;z+=rest*nz/radial;}
        }
        positions.setXYZ(i,x,y,z);
      }
      positions.needsUpdate=true;
      mesh.geometry.computeBoundingSphere();
      if(mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    }
    function span(o,[ax,ay],[bx,by]) {
      const d=Math.hypot(bx-ax,by-ay);
      o.visible=d>1e-6;
      if(!o.visible)return;
      o.scale.y=d;o.position.set((ax+bx)*.5,(ay+by)*.5,0);
      o.quaternion.setFromUnitVectors(up,direction.set((bx-ax)/d,(by-ay)/d,0));
    }
    function auxiliary(mat){
      const geometry=keep(new T.BufferGeometry());
      geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
      geometry.setAttribute('lineDistance',new T.BufferAttribute(new Float32Array(2),1));
      const l=add(guidesLayer,new T.Line(geometry,mat));
      l.name='guide-'+guidesLayer.children.length;
      l.frustumCulled=false;
      return function(a,b) {
        l.visible=!!a&&!!b;if(!l.visible)return;
        const p=geometry.attributes.position;
        p.setXYZ(0,a[0],a[1],0);p.setXYZ(1,b[0],b[1],0);p.needsUpdate=true;
        const d=geometry.attributes.lineDistance;
        d.setX(1,Math.hypot(b[0]-a[0],b[1]-a[1]));d.needsUpdate=true;
      };
    }
    const dash=color=>keep(new T.LineDashedMaterial({color,dashSize:.27,gapSize:.17,transparent:true,opacity:.9}));
    const axis=auxiliary(dash('#62829c'));
    const badgeY=-6.437,badgeH=.421,badgeBreak=-.026,badgeOuter=1.297,
      badgeInner=indexShoeZ-indexShoeDepth/2-.005,badgeDepth=.05,printHalfH=.196;
    const badgeSkin=new T.BufferGeometry(),badgePos=[],badgeUV=[],badgeFaces=[];
    for(const [lo,hi,z] of [[-printHalfH,badgeBreak,0],[badgeBreak,printHalfH,badgeInner-badgeOuter]]){
      const j=badgePos.length/3;
      badgePos.push(-.4805,lo,z,.4805,lo,z,-.4805,hi,z,.4805,hi,z);
      const ul=(lo+printHalfH)/(2*printHalfH),uh=(hi+printHalfH)/(2*printHalfH);
      badgeUV.push(0,ul,1,ul,0,uh,1,uh);badgeFaces.push(j,j+1,j+2,j+2,j+1,j+3);
    }
    badgeSkin.setAttribute('position',new T.Float32BufferAttribute(badgePos,3));
    badgeSkin.setAttribute('uv',new T.Float32BufferAttribute(badgeUV,2));badgeSkin.setIndex(badgeFaces);
    const foci=[-2,-1,1,2].map(i=>{
      const o=dot(guidesLayer,Math.abs(i)===1?.115:.087,guideInk);
      o.name='focus-'+i;
      const mark=group(guidesLayer,'rail-focus-'+i), tint=Math.abs(i)===1?0x167f75:0x294f71;
      // The positive rail carries the image-side F′ / 2F′. Keep its single
      // prime outside the 0.94 cm sliding shoe when either carriage sits on
      // the mark. The backing, the lower lip and the two prints widen together;
      // keep the characters' physical size by increasing the texture width.
      // The end of each cheek is lettered beside the sliding index shoe.
      // The anchor and transverse rail fiducial stay exactly at x = i*f.
      const tagWidth=i>0?308:144,badgeScale=tagWidth/144;
      // Add the reading wing to the existing physical index shoulder. Keep
      // its outer cheek and local x=0 datum when the moving guide is hidden.
      const offset=i>0?-.72+.4805*(tagWidth-256)/144:0;
      const printSkin=offset?badgeSkin.clone().translate(offset/badgeScale,0,0):badgeSkin;
      const tag=blank(tagWidth,81),c=tag.getContext('2d');
      c.fillStyle=Math.abs(i)===1?'#187c72':'#325474';c.fillRect(0,0,tagWidth,81);
      c.fillStyle='#f4fcff';c.font='bold 63px Arial,sans-serif';c.textBaseline='middle';
      c.textAlign=i>0?'right':'center';c.fillText(Math.abs(i)===1?'F':'2F',i>0?110:71,43,127);
      if(i>0){
        // An engraved prime, rather than a font fallback apostrophe.
        c.beginPath();c.moveTo(135,12);c.lineTo(150,12);
        c.lineTo(134,37);c.lineTo(119,37);c.closePath();c.fill();
        // Follow the fine index line, not the displaced letter, to read the
        // distance: the engraved tip meets i*f on either physical cheek.
        const index=tagWidth*.5-offset*144/.961;
        c.strokeStyle='#9fdacf';c.lineWidth=2.3;c.beginPath();
        c.moveTo(151,59);c.lineTo(index,59);c.lineTo(index,71);c.stroke();
        c.fillStyle='#9fdacf';c.beginPath();c.moveTo(index-5,68);
        c.lineTo(index+5,68);c.lineTo(index,79);c.closePath();c.fill();
      }
      const badge=solid('#fff',{map:texture(tag)});
      const trim=solid(tint);
      const lineH=.016,topSeat=topStrip.position.y+topStrip.scale.y/2;
      box(mark,.074,lineH,.86,trim,0,topSeat+lineH/2-.001,0,false);
      if(i<0){
        // Keep the object-side letter centred at its original datum, but
        // mount the same-size enamel tag on the lower rail cheek. The plate
        // overlaps the fixed lower metal support, clears the numbered side
        // ruler above and the desk below, and is outside the moving shoe.
        const lowerY=-7.64;
        for(const side of [-1,1]){
          box(mark,1.02,badgeH,.1,trim,0,lowerY,side*1.22,false).name='object-focal-lower-cheek';
          const print=flat(mark,.961,2*printHalfH,badge,0,lowerY,side*1.271);
          print.name='object-focal-lower-engraving';
          if(side<0)print.rotation.y=PI;
        }
        return {i,o,mark};
      }
      for(const side of [-1,1]){
        // Seat the upper badge behind the shoe's entire stroke. Below the
        // shoe keep the original visible lip and its legible lower face.
        box(mark,1.02*badgeScale,badgeH,badgeDepth,trim,side*offset,badgeY,side*(badgeInner-.002-badgeDepth/2),false);
        const ledgeH=badgeH/2+badgeBreak;
        box(mark,1.02*badgeScale,ledgeH,.077,trim,side*offset,badgeY-badgeH/2+ledgeH/2,side*1.255,false);
        const strip=mesh(mark,printSkin,badge,0,badgeY,side*badgeOuter,false);
        strip.scale.x=badgeScale;
        if(side<0)strip.rotation.y=PI;
      }
      return {i,o,mark};
    });
    const paths=colours.map((c,i)=>{
      const mat=solid(c), incoming=rod(rays,.048,1,mat,0,0,0,'y',false);
      const outgoing=rod(rays,.048,1,mat,0,0,0,'y',false);
      incoming.name='incoming-'+i;outgoing.name='outgoing-'+i;
      outgoing.geometry=keep(rodGeo.clone());
      outgoing.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
      const hit=dot(guidesLayer,.105,mat), reverse=auxiliary(dash(c));
      hit.name='screen-hit-'+i;
      hit.geometry=keep(sphereGeo.clone());
      hit.geometry.boundingSphere=new T.Sphere(new T.Vector3(),1);
      hit.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
      const kink=dot(guidesLayer,.097,mat);
      return {incoming,outgoing,hit,reverse,kink};
    });
    function placeFocalMarks(f){
      foci.forEach(({i,o,mark})=>{
        o.position.x=mark.position.x=f*i;
        o.visible=mark.visible=o.position.x>=-20&&o.position.x<=24;
        o.userData={multiple:i,position:o.position.x};
      });
    }
    function light(q,evidence,guides){
      rays.visible=origin.visible=evidence;
      guidesLayer.visible=evidence&&guides;
      if(!evidence)return;
      axis([-Math.max(2*q.f,q.u),0],[Math.max(2*q.f,q.s),0]);
      // Numeric rays are in model cm; Three casts against world matrices.
      // The contact point and normal must return to the apparatus frame
      // before the same finite receiver rules and terminal mask are applied.
      bench.updateWorldMatrix(true,true);
      benchInverse.copy(bench.matrixWorld).invert();
      paths.forEach(({incoming,outgoing,hit,kink,reverse},i)=>{
        const ray=q.rays[i];incoming.visible=outgoing.visible=hit.visible=kink.visible=!!ray;
        if(!ray){reverse(null,null);return;}
        const [a,b]=ray.outgoing;
        span(incoming,...ray.incoming);
        const slope=(b[1]-a[1])/(b[0]-a[0]);
        // Follow Core's direction to the first actual surface, or at most
        // the existing finite teaching envelope. A clamp hit is not a film spot.
        const end=Math.min(b[0],slope<0 ? a[0]+(-6.26-a[1])/slope : b[0]);
        const ey=a[1]+(end-a[0])*slope;
        const localLength=Math.hypot(end-a[0],ey-a[1]);
        if(localLength<1e-8){outgoing.visible=hit.visible=false;return;}
        beamStart.set(a[0],a[1],0).applyMatrix4(bench.matrixWorld);
        beamEnd.set(end,ey,0).applyMatrix4(bench.matrixWorld);
        beamDirection.subVectors(beamEnd,beamStart);
        const length=beamDirection.length(),scale=length/localLength;
        blockRay.set(beamStart,beamDirection.normalize());
        blockRay.near=1e-6*scale;blockRay.far=length+1e-7*scale;
        const stop=blockRay.intersectObjects(screenSolids,false)[0];
        if(stop)localContact.copy(stop.point).applyMatrix4(benchInverse);
        const filmY=a[1]+(q.s-a[0])*slope, half=film.geometry.parameters.height*.5;
        // A triangle edge may be rejected by a roundoff in its barycentric
        // test. The actual film includes its boundary. Only resolve that
        // measure-zero case and never override an earlier solid obstruction.
        const onFilmEdge=q.s<=end+1e-10&&Math.abs(Math.abs(filmY)-half)<=1e-12&&
          (!stop||localContact.x>q.s+1e-10);
        const point=onFilmEdge?[q.s,Math.sign(filmY)*half]:stop?[localContact.x,localContact.y]:[end,ey];
        span(outgoing,a,point);
        if(onFilmEdge)faceNormal.set(-1,0,0);
        else if(stop?.face){
          faceInBench.multiplyMatrices(benchInverse,stop.object.matrixWorld);
          faceNormal.copy(stop.face.normal).applyNormalMatrix(contactMatrix.getNormalMatrix(faceInBench));
          if(faceNormal.x*(end-a[0])+faceNormal.y*(ey-a[1])>0)faceNormal.negate();
        }
        maskTerminal(outgoing,onFilmEdge||stop?.face?faceNormal:null);
        hit.visible=onFilmEdge||stop?.object===film;
        if(hit.visible){
          hit.position.set(point[0]-.03,point[1],0);
          // A valid ray at the finite edge remains a hit, but its finite
          // presentation mark must not light up the neighboring metal trim.
          const stock=sphereGeo.attributes.position,vertices=hit.geometry.attributes.position;
          const lo=(-half-point[1])/hit.scale.y,hi=(half-point[1])/hit.scale.y;
          for(let j=0;j<stock.count;j++)vertices.setY(j,clamp(stock.getY(j),lo,hi));
          vertices.needsUpdate=true;
        }
        kink.position.set(a[0],a[1],0);
        if(ray.virtual){
          const [p,t]=ray.virtual;
          // These are construction guides, not light on the receiving plate.
          // Clip to the finite bench view, not its screen height or the 2F
          // mark: a genuine, unobstructed intersection can lie beyond both.
          const tx=Math.max(t[0],virtualGuideLeft),fraction=(tx-p[0])/(t[0]-p[0]);
          const extent=t[1]>virtualGuideTop?Math.min(fraction,(virtualGuideTop-p[1])/(t[1]-p[1])):fraction;
          reverse(p,[p[0]+extent*(t[0]-p[0]),p[1]+extent*(t[1]-p[1])]);
        }else reverse(null,null);
      });
    }
    // Grabbable parts are *physical* meshes in the rendered scene. Silhouette
    // rectangles would reach through the track, the fixed lens or its rim.
    // The solid F/2F rail plaques can conceal a carriage, but can't
    // themselves own a grab. Light, focus dots and shadows remain excluded.
    const solids=[],owner=new Map();
    for(const body of [lamp,screen,lens,rail,...foci.map(({mark})=>mark)])body.traverse(m=>{
      if(m.isMesh&&m.material!==softShade&&m!==origin){
        solids.push(m);owner.set(m,body);
      }
    });
    let last='',lastBody='',disposed=false;
    function pick(raycaster){
      if(disposed||!lastBody||typeof raycaster?.intersectObjects!=='function')return null;
      bench.updateWorldMatrix(true,true);
      const hit=raycaster.intersectObjects(solids,false).find(({object})=>{
        // Raycaster does not respect inherited visibility. Hidden guides
        // must not leave an invisible obstruction at the same coordinates.
        for(let p=object;p;p=p.parent)if(!p.visible)return false;
        return true;
      }),body=owner.get(hit?.object);
      if(body!==lamp&&body!==screen)return null;
      if(body===lamp&&hit.object.parent===heightScale)return null;
      const heightGrip=body===lamp&&hit.object.parent===slider;
      return {part:heightGrip?'height':body===lamp?'object':'screen',distance:hit.distance,point:hit.point.clone(),
        localPoint:bench.worldToLocal(hit.point.clone()),object:hit.object};
    }
    function update({solution,screen:reading,evidence=false,guides=false}={}){
      if(disposed)return null;
      const q=solution?.solution||solution;
      if(!q||![q.f,q.u,q.s,q.h].every(Number.isFinite)||!Array.isArray(q.rays))throw new TypeError('Expected a finite ImagingCore snapshot');
      const screenReading=reading||solution?.screen;
      // A half-division ruler tolerance is not a sharp projection. Read the
      // Core-derived distinction; the epsilon only supports legacy raw snapshots.
      const exact=q.kind==='real'&&Number.isFinite(q.height)&&
        (typeof screenReading?.exactPlane==='boolean' ? screenReading.exactPlane
          : Number.isFinite(q.v)&&Math.abs(q.s-q.v)<=1e-10);
      const cropped=exact&&(screenReading?.frame?.cropped??(Math.abs(q.height)>screenHalf+1e-9));
      const body=[q.u,q.s,q.h].join(':'),key=evidence ? [body,q.f,guides,exact,cropped].join(':') : 'off';
      const bodyChanged=lastBody!==body;
      if(bodyChanged){
        lastBody=body;lamp.position.x=-q.u;screen.position.x=q.s;sizeLamp(q.h);
      }
      if(last!==key){
        screenPattern(q,evidence,guides,exact,cropped);light(q,evidence,guides);last=key;
      }
      if(lens.userData.focalLength!==q.f){
        // Only swap glass when the teacher changes the selected lens. Keep
        // the mesh, material and picking ownership across camera-only redraws.
        const nextShapeF=clamp(q.f,4,8); // range of the actual interchangeable set
        if(shapeF!==nextShapeF){
          const previous=optic.geometry;
          optic.geometry=keep(glassGeometry(nextShapeF));shapeF=nextShapeF;
          resources.delete(previous);previous.dispose();
        }
        lens.userData.focalLength=q.f;
        placeFocalMarks(q.f);
      }
      return {solution:q,bodyChanged};
    }
    function dispose(){
      if(disposed)return;
      disposed=true;bench.removeFromParent();
      resources.forEach(o=>o.dispose());resources.clear();bench.clear();
    }
    const parts=Object.freeze({rail,lamp,lens,screen,rays,film,contact:occlusion,foci:Object.freeze(foci)});
    parent.add(bench);
    return Object.freeze({root:bench,parts,update,pick,dispose});
  }

  function create(canvas) {
    const T = root.THREE, orbit = root.BuoyancyOrbit;
    if(!canvas||!T||!orbit||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}
    catch(_){return null;}
    const oldBG=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 46% 35%,#fff 0%,#eef6fa 54%,#dceaf2 100%)';
    renderer.setClearColor(0xeff8fb, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const scene = new T.Scene();
    const eye = new T.OrthographicCamera(-1,1,1,-1,.1,210);
    const resources=new Set(),makeCanvas=()=>root.document.createElement('canvas');
    const maxAnisotropy=renderer.capabilities?.getMaxAnisotropy?.()||1;
    const {add,blank,texture,solid,flat}=surfaces(T,resources,makeCanvas,maxAnisotropy);
    // Softboxes reflected in the milled aluminium and enamel. No remote
    // textures or per-frame cube camera; the light rig remains fixed.
    const env = blank(512,256), ec = env.getContext('2d');
    const grad = ec.createLinearGradient(0,0,0,256);
    [[0,'#d9f2ff'],[.31,'#b6cfdb'],[.50,'#677e94'],[.54,'#405a70'],[1,'#a1b4c1']]
      .forEach(([p,c])=>grad.addColorStop(p,c));
    ec.fillStyle=grad;ec.fillRect(0,0,512,256);
    for(const [x,y,w,h] of [[17,18,89,64],[160,65,131,12],[375,14,44,117],[454,99,50,6]]){
      ec.fillStyle='#ffffff';ec.fillRect(x,y,w,h);
    }
    scene.environment=texture(env);scene.environment.mapping=T.EquirectangularReflectionMapping;
    scene.add(new T.HemisphereLight(0xf3fcff,0xb6ccdb,1.4));
    const key=add(scene,new T.DirectionalLight(0xfff5df,2.1),-18,38,22);
    key.castShadow=true;key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-31,right:31,top:25,bottom:-25,near:.5,far:98});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias=-.0002;key.shadow.normalBias=.027;
    add(scene,new T.DirectionalLight(0xcdefff,1.1),19,12,-27);
    const deskMap=blank(256,256), dc=deskMap.getContext('2d');
    dc.fillStyle='#eaf3f7';dc.fillRect(0,0,256,256);
    dc.fillStyle='#d2e5eb';dc.fillRect(0,0,2,256);dc.fillRect(0,0,256,2);
    dc.fillStyle='#adcdd8';dc.fillRect(0,0,6,6);dc.fillRect(250,250,6,6);
    const deskTex=texture(deskMap);
    deskTex.wrapS=deskTex.wrapT=T.RepeatWrapping;deskTex.repeat.set(36,36);
    const desk=flat(scene,180,180,solid('#ffffff',{map:deskTex}),0,floorY,0,-PI/2);
    desk.name='worktop';
    const shadow=flat(scene,180,180,new T.ShadowMaterial({color:0x285573,opacity:.15}),0,floorY+.008,0,-PI/2);
    shadow.receiveShadow=true;
    const apparatus=buildApparatus(T,scene,{makeCanvas,maxAnisotropy});
    const {screen,film,lens,rays,contact:occlusion,foci}=apparatus.parts;
    const heightGauge=apparatus.parts.lamp.getObjectByName('object-height-gauge'),
      heightFaces=['height-scale-front','height-scale-back'].map(name=>heightGauge.getObjectByName(name)),
      heightInks=new Map(heightFaces.map(face=>[face,face.material.map]));
    // A detachable, graduated millimetre rule on the actual receiving
    // frame. It has no access to the optical solution or projected height.
    // A lazy standalone observer accessory; native hall geometry is untouched.
    const ruleParts=[];let rule=null;
    function layRule(x){
      if(!rule){
        const parent=film.parent;rule=new T.Group();parent.add(rule);rule.name='sliding ground-glass measurement rule';
        const blockGeo=new T.BoxGeometry(),frost=solid('#c8ecde',{transparent:true,opacity:.26,depthWrite:false}),
          brass=solid('#b89458'),steel=solid('#456368');
        function block(name,dim,center,mat){const p=new T.Mesh(blockGeo,mat);p.name=name;p.scale.set(...dim);p.position.set(...center);rule.add(p);ruleParts.push(p);return p;}
        resources.add(blockGeo);
        // Across both faces of the existing 11.5 cm frame, not a suspended
        // overlay. The measuring edge is x=0; the ink sits against the film.
        block('clear hanging rule',[.46,11.25,.026],[.23,.110,.017],frost);
        block('rule clip top saddle',[.50,.052,.385],[.23,5.775,-.1365],brass);
        block('rule clip rear jaw',[.50,.29,.036],[.23,5.626,-.3245],steel);
        block('rule clip front jaw',[.50,.25,.044],[.23,5.645,.036],brass);
        // A slightly compressed non-slip liner seats on the actual blue
        // frame; the front jaw otherwise bridges a 0.0195 cm air gap.
        block('rule clip front liner',[.418,.142,.022],[.23,5.596,.004],steel);
        const marks=[],ix=[];
        for(let mm=-55;mm<=55;mm++){
          const j=marks.length/3,y=mm/10,maj=mm%10===0,half=mm%5===0,
            width=maj?.188:half?.127:.078,thick=maj?.0075:half?.0055:.004;
          for(const point of [[0,y-thick,.031],[width,y-thick,.031],[width,y+thick,.031],[0,y+thick,.031]])marks.push(...point);
          ix.push(j,j+1,j+2,j,j+2,j+3);
        }
        const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(marks,3));geom.setIndex(ix);
        resources.add(geom);const etched=new T.Mesh(geom,solid('#264e50',{side:T.DoubleSide}));etched.name='111 real millimetre rule divisions';rule.add(etched);
        const c=blank(144,3072),ctx=c.getContext('2d'),H=11.2;
        ctx.clearRect(0,0,c.width,c.height);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 80px sans-serif';
        for(let mm=-50;mm<=50;mm+=10){
          ctx.fillStyle=mm===0?'#973127':'#244b50';
          const text=mm===0?'0':(mm<0?'−':'+')+Math.abs(mm);
          ctx.fillText(text,c.width*.5,(.5-mm/10/H)*c.height,c.width*.98);
        }
        ctx.font='bold 40px sans-serif';ctx.fillStyle='#335754';
        ctx.fillText('mm',c.width*.51,(.5-.32/H)*c.height,c.width*.82);
        const num=flat(rule,.253,H,solid('#ffffff',{map:texture(c),transparent:true,depthWrite:false}),.325,0,.032);num.name='printed signed millimetres';
      }
      rule.position.x=clamp(Number.isFinite(x)?x:.33,-5.44,4.98);rule.visible=true;
    }
    const emitterSample=apparatus.root.getObjectByName('sampled-object-tip');
    let viewer=null,apertureStop=null,activeCamera=eye,lastObserver=false;
    let width=1,height=1,ratio=0,disposed=false,submitted=null,heightDraw=null,heightPermit=null;
    const heightOverlay=new Map();
    function restoreHeightOverlay(){
      for(const [part,visible] of heightOverlay)part.visible=visible;
      heightOverlay.clear();
    }
    function clearHeightOverlay(){
      // The physical focal rail plaques are also descendants of "rays".
      // Keep those solids, the guide lines and all instrument surfaces.
      // Only the explanatory incident/outgoing shaft meshes leave a
      // dedicated ruler read, just as other observation modes separate
      // their teaching ink from the actual measurement instrument.
      for(const part of rays.children)if(part.isMesh&&/^(?:incoming|outgoing)-[0-2]$/.test(part.name)){
        heightOverlay.set(part,part.visible);part.visible=false;
      }
    }
    const v3=new T.Vector3();
    function project(x,y=0,z=0) {
      v3.set(x,y,z).project(activeCamera);
      return [(v3.x+1)*width*.5,(1-v3.y)*height*.5];
    }
    function railAt(px,py,y=0,z=0){
      const p=project(0,y,z),t=project(1,y,z);
      const dx=t[0]-p[0],dy=t[1]-p[1],d=dx*dx+dy*dy;
      return d<1e-8?null:((px-p[0])*dx+(py-p[1])*dy)/d;
    }
    const picker=new T.Raycaster();
    function pickRail(clientX,clientY){
      if(disposed||lastObserver||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const box=canvas.getBoundingClientRect();
      if(!(box.width>0&&box.height>0))return null;
      const x=(clientX-box.left)/box.width,y=(clientY-box.top)/box.height;
      if(x<0||x>1||y<0||y>1)return null;
      // Orthographic projection: every point on a rigid carriage follows
      // this same screen vector. Use CSS (not drawing-buffer) pixels, even
      // in a scaled iframe. An end-on view cannot resolve motion on the rail.
      picker.setFromCamera({x:2*x-1,y:1-2*y},eye);
      const hit=apparatus.pick(picker);
      if(!hit)return null;
      const p=project(0),q=hit.part==='height'?project(0,1):project(1);
      const dx=(q[0]-p[0])*box.width/width,dy=(q[1]-p[1])*box.height/height;
      const d=dx*dx+dy*dy;
      return d<4?null:{part:hit.part,x:dx/d,y:dy/d};
    }
    function hitFilm(clientX,clientY){
      const rect=canvas.getBoundingClientRect();
      if(disposed||lastObserver||!(rect.width>0&&rect.height>0)||!Number.isFinite(clientX)||!Number.isFinite(clientY))return false;
      const x=(clientX-rect.left)/rect.width,y=(clientY-rect.top)/rect.height;
      if(x<0||x>1||y<0||y>1)return false;
      picker.setFromCamera({x:2*x-1,y:1-2*y},eye);
      return apparatus.pick(picker)?.object===film;
    }
    function pickFilmRule(clientX,clientY){
      const r=canvas.getBoundingClientRect();
      if(disposed||!rule?.visible||lastObserver||!(r.width>0&&r.height>0)||![clientX,clientY].every(Number.isFinite))return null;
      const x=(clientX-r.left)/r.width,y=(clientY-r.top)/r.height;if(x<0||x>1||y<0||y>1)return null;
      picker.setFromCamera({x:2*x-1,y:1-2*y},eye);
      const grip=picker.intersectObjects(ruleParts,false)[0];
      if(!grip)return null;
      // The rear jaw is behind the receiving glass and the surrounding
      // frame. In this close front view it must not steal a pan through
      // either solid surface. The clear ruler remains a valid grip when
      // its own physical surface is actually in front of the apparatus.
      const stock=apparatus.pick(picker);
      return !stock||grip.distance<stock.distance?(eye.right-eye.left)/r.width:null;
    }
    // Only the actual originally printed, visible ruler may start the
    // projection-only close view; first-solid occlusion is not bypassed.
    const heightFields=['visible','colorWrite','opacity','side','transparent','depthTest','depthWrite'];
    function heightFaceState(face){
      const g=face.geometry,m=face.material;
      return {g,m,map:m.map,mapVersion:m.map?.version,world:face.matrixWorld.clone(),layers:face.layers.mask,
        position:g.attributes.position?.version,index:g.index?.version,size:g.index?.count??g.attributes.position?.count??0,
        start:g.drawRange.start,count:g.drawRange.count,fields:heightFields.map(k=>m[k])};
    }
    function sameHeightFace(s,face){
      const g=face.geometry,m=face.material;
      return !!(s&&s.g===g&&s.m===m&&s.map===m.map&&m.map===heightInks.get(face)&&s.mapVersion===m.map.version&&
        s.world.equals(face.matrixWorld)&&s.layers===face.layers.mask&&s.position===g.attributes.position?.version&&
        s.index===g.index?.version&&s.size===(g.index?.count??g.attributes.position?.count??0)&&
        s.start===g.drawRange.start&&s.count===g.drawRange.count&&heightFields.every((k,i)=>Object.is(s.fields[i],m[k])));
    }
    const heightEye=()=>({world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone(),layers:eye.layers.mask});
    const sameHeightEye=s=>s.world.equals(eye.matrixWorld)&&s.projection.equals(eye.projectionMatrix)&&s.layers===eye.layers.mask;
    const heightBox=()=>{
      const r=canvas.getBoundingClientRect();
      return r&&[r.left,r.top,r.width,r.height,canvas.clientWidth,canvas.clientHeight].every(Number.isFinite)&&
        r.width>30&&r.height>30?{left:r.left,top:r.top,width:r.width,height:r.height,w:canvas.clientWidth,h:canvas.clientHeight}:null;
    };
    const sameHeightSize=(a,b)=>a&&b&&a.width===b.width&&a.height===b.height&&a.w===b.w&&a.h===b.h;
    const heightMain=()=>!renderer.getRenderTarget?.()&&!renderer.getScissorTest?.();
    function renderHeightGauge(){
      scene.updateMatrixWorld(true);eye.updateMatrixWorld(true);
      const f={camera:heightEye(),faces:new Map(heightFaces.map(face=>[face,heightFaceState(face)])),drawn:new Map()};
      const before=scene.onBeforeRender,after=scene.onAfterRender,previous=new Map();
      let open=false,done=false,invalid=false;
      scene.onBeforeRender=function(owner,s,c,target){
        before?.apply(this,arguments);
        if(open||done||owner!==renderer||s!==scene||c!==eye||target!==null||!heightMain()||!sameHeightEye(f.camera))invalid=true;
        open=true;
      };
      scene.onAfterRender=function(owner,s,c){
        done=open&&!invalid&&owner===renderer&&s===scene&&c===eye&&heightMain()&&sameHeightEye(f.camera);open=false;
        after?.apply(this,arguments);
      };
      for(const face of heightFaces){
        const prior=face.onAfterRender;previous.set(face,prior);
        face.onAfterRender=function(owner,s,c,g,m,group){
          prior?.apply(this,arguments);
          const state=f.faces.get(face);
          if(this!==face||!open||invalid||owner!==renderer||s!==scene||c!==eye||!heightMain()||
             !sameHeightEye(f.camera)||!sameHeightFace(state,face)||g!==state.g||m!==state.m||group!==null||
             !m.visible||!m.colorWrite||!(m.opacity>0)||g.drawRange.start!==0||!(g.drawRange.count>=state.size)||
             !Number.isInteger(state.size)||state.size<3)return;
          f.drawn.set(face,state.size);
        };
      }
      try{renderer.render(scene,eye);}finally{
        scene.onBeforeRender=before;scene.onAfterRender=after;
        for(const [face,fn] of previous)face.onAfterRender=fn;
      }
      return done&&!invalid&&sameHeightEye(f.camera)?f:null;
    }
    function gaugeBounds(){
      heightGauge.updateWorldMatrix(true,true);
      const box=new T.Box3().setFromObject(heightGauge,true),b={left:Infinity,right:-Infinity,bottom:Infinity,top:-Infinity};
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
        const p=v3.set(x,y,z).applyMatrix4(eye.matrixWorldInverse);
        b.left=Math.min(b.left,p.x);b.right=Math.max(b.right,p.x);b.bottom=Math.min(b.bottom,p.y);b.top=Math.max(b.top,p.y);
      }
      return b;
    }
    function gaugeFit(b,r){
      const ax=1-2*Math.min(12,r.width/8)/r.width,ay=1-2*Math.min(12,r.height/8)/r.height;
      return {ax,ay,half:Math.max((b.right-b.left)/(2*(width/height)*ax),(b.top-b.bottom)/(2*ay))};
    }
    const heightPicker=new T.Raycaster();
    function heightGaugeFocusAt(q,clientX,clientY){
      const f=heightDraw,r=heightBox(),gl=renderer.getContext?.();
      if(!f||f.q!==q||!hasPresented()||f.submitted!==submitted||f.gl!==gl||f.dpr!==(root.devicePixelRatio||1)||
         !sameHeightSize(f.box,r)||!sameHeightEye(f.draw.camera)||activeCamera!==eye||lastObserver||
         canvas.hidden||canvas.ownerDocument?.hidden||!heightMain()||![clientX,clientY].every(Number.isFinite))return null;
      const x=(clientX-r.left)/r.width,y=(clientY-r.top)/r.height;
      if(x<0||x>1||y<0||y>1)return null;
      heightPicker.setFromCamera({x:2*x-1,y:1-2*y},eye);heightPicker.near=eye.near;heightPicker.far=eye.far;
      const solids=[];scene.traverseVisible(o=>{const m=o.material;if(o.isMesh&&m&&!Array.isArray(m)&&
        !m.transparent&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false)solids.push(o);});
      const hit=heightPicker.intersectObjects(solids,false)[0],face=hit?.object;
      const count=f.draw.drawn.get(face),i=hit?.faceIndex;
      if(!count||!sameHeightFace(f.draw.faces.get(face),face)||!Number.isInteger(i)||i<0||i*3+3>count)return null;
      // An edge-on plate or a nearly top/bottom view cannot manufacture
      // readable marks by enlargement; retain the ordinary orbit instead.
      const dir=eye.getWorldDirection(new T.Vector3()),normal=new T.Vector3(0,0,1).transformDirection(face.matrixWorld);
      if(dir.dot(normal)>=-.35||Math.abs(dir.y)>.82)return null;
      const startScale=(eye.top-eye.bottom)/r.height,fit=gaugeFit(gaugeBounds(),r),
        minScale=Math.max(.012,2*fit.half/r.height);
      if(!(startScale>minScale*1.04))return null;
      const focus={point:heightGauge.worldToLocal(hit.point.clone()).toArray(),startScale,minScale,scale:startScale,anchorX:2*x-1,anchorY:1-2*y};
      // The controller copies the focus settings while retaining this exact
      // native contact point. Only that physical reading intent may clear
      // teaching overlays. No new pickup region or reading authority.
      heightPermit={point:focus.point,coordinates:focus.point.slice(),startScale,minScale,anchorX:focus.anchorX,anchorY:focus.anchorY,
        gl,dpr:f.dpr,box:r,orientation:eye.quaternion.clone()};
      return focus;
    }
    function heightReading(camera,view,inspection,observer,gl){
      const p=heightPermit,f=camera?.heightFocus,r=heightBox();
      const owns=!!(p&&f&&f.point===p.point&&Array.isArray(f.point)&&f.point.length===3&&
        f.point.every((x,i)=>x===p.coordinates[i])&&f.startScale===p.startScale&&f.minScale===p.minScale&&
        f.anchorX===p.anchorX&&f.anchorY===p.anchorY&&Number.isFinite(f.scale)&&f.scale>=p.minScale&&f.scale<p.startScale&&
        gl===p.gl&&p.dpr===(root.devicePixelRatio||1)&&sameHeightSize(r,p.box)&&r.left===p.box.left&&r.top===p.box.top&&
        !canvas.hidden&&!canvas.ownerDocument?.hidden&&!root.document.hidden);
      if(!owns||view!=='orbit'){heightPermit=null;return false;}
      // A temporary screen/eye inspection already has its own optical
      // display contract. The controller can return to the same ruler.
      if(inspection||observer)return false;
      if(Math.abs(eye.quaternion.dot(p.orientation))<1-1e-10){heightPermit=null;return false;}
      return true;
    }
    // An optical surface inspection, not a second drawing or a refocus.
    // Set the eye between glass and screen, looking into the actual receiving
    // face from the lamp side. These dimensions are real bench centimetres.
    function readFilm(q,reading){
      const aspect=width/height, span=clamp(reading.span,.75,12.20);
      const h=span/Math.min(1,aspect),w=h*aspect,
        maxZ=Math.max(0,screenHalf-w/2),maxY=Math.max(0,screenHalf-h/2),
        z=clamp(reading.z,-maxZ,maxZ),y=clamp(reading.y,-maxY,maxY);
      eye.position.set(q.s-.60,y,z);eye.up.set(0,1,0);eye.lookAt(q.s,y,z);
      eye.left=-w/2;eye.right=w/2;eye.top=h/2;eye.bottom=-h/2;
      eye.updateMatrixWorld(true);eye.updateProjectionMatrix();
      desk.visible=shadow.visible=occlusion.visible=true;
      const perPx=h/height, cm=[.05,.1,.2,.5,1,2,5].find(a=>a/perPx>=27)??5;
      return {z,y,perPx,barMm:cm*10,barPx:cm/perPx};
    }
    // Fit the occupied part of the bench, not all ~47 cm of unused ruler.
    // Take extrema on individual bodies so a diagonal view stays generous.
    // The Home adjustment stays attached to the view once the teacher takes
    // over. Toggling a guide or moving a carriage must not recenter it.
    let guideFrame={x:0,y:0,scale:1};
    function frame(q,rig,view,evidence,guides,fitFirst,fitVirtualHome){
      const top=view==='top',side=view==='side';
      const azimuth=top||side?0:rig?.azimuth??326,elevation=top?90:side?0:rig?.elevation??24;
      const shot=orbit.pose({azimuth,elevation},[0,0,0],77);
      eye.position.set(...shot.position);eye.up.set(...shot.up);
      eye.lookAt(0,0,0);eye.updateMatrixWorld(true);
      desk.visible=shadow.visible=occlusion.visible=eye.position.y>=0;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      function include(x,y,z){
        v3.set(x,y,z).applyMatrix4(eye.matrixWorldInverse);
        x0=Math.min(x0,v3.x);x1=Math.max(x1,v3.x);
        y0=Math.min(y0,v3.y);y1=Math.max(y1,v3.y);
      }
      function bounds(a,b,lo,hi,r){
        for(const x of [a,b])for(const y of [lo,hi])for(const z of [-r,r])include(x,y,z);
      }
      // The fixed top teaching view is the rail's whole working plan, not
      // the currently occupied interval. Both end stops stay reachable in
      // one on-screen carriage drag and the calibration remains fixed as
      // either carriage moves. Free 3D still fits the occupied apparatus.
      bounds(top?-21.41:-q.u-2,top?25.41:q.s+1.6,floorY,-5.63,1.45);
      bounds(-q.u-.4,-q.u,-.48,q.h+.49,.405*q.h+.49);
      for(const x of [-q.u-.59,-q.u+.56])for(const y of [-.66,3.38])for(const z of [1.77,2.31])include(x,y,z);
      bounds(q.s,q.s+.6,-5.78,5.78,5.78);
      for(let i=0;i<28;i++)include(0,4.71*Math.cos(i*TAU/28),4.52*Math.sin(i*TAU/28));
      // Only visible finite construction landmarks influence the camera.
      // A mathematical focus beyond the rail cannot blow the picture out.
      const holdGuideBounds=view==='orbit'&&!fitVirtualHome&&
        (guideFrame.x!==0||guideFrame.y!==0||guideFrame.scale!==1);
      if((evidence&&guides)||holdGuideBounds){
        for(const {o,mark} of foci)if(o.visible){
          include(o.position.x,0,0);
          bounds(mark.position.x-.53,mark.position.x+.53,-6.68,-6.21,1.32);
        }
      }
      if(eye.position.y<0){
        // By the exact bottom the complete fixed runner can be examined;
        // interpolate the endpoints instead of snapping on passing vertical.
        const lookingUp=clamp((-eye.position.y/77-.92)/.08,0,1);
        bounds((-q.u-2)*(1-lookingUp)-21.41*lookingUp,(q.s+1.6)*(1-lookingUp)+25.41*lookingUp,
          floorY,-6.31,1.42);
      }
      const aspect=width/height;
      let mx=(x0+x1)/2,my=(y0+y1)/2;
      let zoom=top||side?1:clamp(Number(rig?.zoom)||1,.72,3.2);
      let home=Math.max((x1-x0+1.95)/(2*aspect),(y1-y0+2.41)/2);
      if(view==='orbit'){
        if(fitVirtualHome){
          guideFrame={x:0,y:0,scale:1};
          // Include only an intersection actually drawn by both dashed
          // guides. An off-bench or clipped extension is not an image point.
          if(evidence&&guides&&q.kind==='virtual'&&q.v>=virtualGuideLeft&&q.height<=virtualGuideTop&&
            q.rays.filter(r=>r.virtual?.[1][0]===q.v&&r.virtual[1][1]===q.height).length>=2){
            v3.set(q.v,q.height,0).applyMatrix4(eye.matrixWorldInverse);
            const {x,y}=v3;
            const px=1-2*Math.min(8,width/8)/width,py=1-2*Math.min(8,height/8)/height;
            if(Math.abs(x-mx)>home*aspect*px||Math.abs(y-my)>home*py){
              const left=Math.min(x0,x),right=Math.max(x1,x),bottom=Math.min(y0,y),top=Math.max(y1,y);
              const fit=Math.max(home,(right-left)/(2*px*aspect),(top-bottom)/(2*py));
              guideFrame={
                x:(clamp(mx,right-fit*aspect*px,left+fit*aspect*px)-mx)/(home*aspect),
                y:(clamp(my,top-fit*py,bottom+fit*py)-my)/home,
                scale:fit/home
              };
            }
          }
        }
        mx+=guideFrame.x*home*aspect;my+=guideFrame.y*home;home*=guideFrame.scale;
      }
      // Only the first discrete enlargement protects a cropped, face-on 2F
      // print. Never chase an edge-on tag or alter the actual occluders.
      if(fitFirst&&view==='orbit'&&evidence&&guides&&Math.abs(eye.position.z)>.35*eye.position.length()){
        let printFit=Infinity,cropped=false;
        for(const {i,mark} of foci){
          if(Math.abs(i)!==2||!mark.visible)continue;
          const face=mark.children.find(m=>m.material?.map&&m.position.z*eye.position.z>0);
          if(!face)continue;
          face.updateWorldMatrix(true,false);
          const pos=face.geometry.attributes.position;
          for(let k=0;k<pos.count;k++){
            v3.fromBufferAttribute(pos,k).applyMatrix4(face.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
            const hx=Math.abs(v3.x-mx)/aspect,hy=Math.abs(v3.y-my);
            if(Math.max(hx,hy)*zoom>home)cropped=true;
            if(hx)printFit=Math.min(printFit,home*(1-2/width)/hx);
            if(hy)printFit=Math.min(printFit,home*(1-2/height)/hy);
          }
        }
        if(cropped){
          const rigFit=2*home*Math.min(aspect*(1-2/width)/(x1-x0),(1-2/height)/(y1-y0));
          const fit=Math.min(rigFit,printFit);
          if(fit>1)zoom=Math.min(fit,zoom);
        }
      }
      const far=root.ImagingParameters?.limits.s;
      // At the rail stop a first magnification may remove the entire
      // working receiver even though both 2F guides are on screen (or off).
      if(fitFirst&&view==='orbit'&&evidence&&q.s>=(far?.max??24)-(far?.step??.1)){
        let fit=Infinity;
        const padX=1-6/width,padY=1-6/height;
        for(const surface of [film,screen.getObjectByName('carriage-index-front'),screen.getObjectByName('carriage-index-back')]){
          surface.updateWorldMatrix(true,false);
          const points=surface.geometry.attributes.position;
          for(let k=0;k<points.count;k++){
            v3.fromBufferAttribute(points,k).applyMatrix4(surface.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
            const x=Math.abs(v3.x-mx)/aspect,y=Math.abs(v3.y-my);
            if(x>0)fit=Math.min(fit,home*padX/x);
            if(y>0)fit=Math.min(fit,home*padY/y);
          }
        }
        // If even Home cannot supply the margin, do not zoom out or pan.
        if(fit>1)zoom=Math.min(zoom,fit);
      }
      let half=home/zoom;
      const focus=view==='orbit'?rig?.heightFocus:null,r=focus?heightBox():null;
      if(focus&&r&&Array.isArray(focus.point)&&focus.point.length===3&&focus.point.every(Number.isFinite)&&
          Number.isFinite(focus.scale)&&focus.startScale>focus.minScale&&focus.minScale>0){
        const box=gaugeBounds(),fit=gaugeFit(box,r);
        half=Math.max(focus.scale*r.height/2,fit.half);
        const remaining=clamp(Math.log(focus.scale/focus.minScale)/Math.log(focus.startScale/focus.minScale),0,1),
          p=heightGauge.localToWorld(v3.fromArray(focus.point)).applyMatrix4(eye.matrixWorldInverse);
        mx=(p.x-focus.anchorX*half*aspect)*remaining+(box.left+box.right)/2*(1-remaining);
        my=(p.y-focus.anchorY*half)*remaining+(box.bottom+box.top)/2*(1-remaining);
        // Keep the complete original scale/slider in view as the physical
        // contact approaches centre, including when the rail is at either stop.
        mx=clamp(mx,box.right-half*aspect*fit.ax,box.left+half*aspect*fit.ax);
        my=clamp(my,box.top-half*fit.ay,box.bottom+half*fit.ay);
      }
      eye.left=mx-half*aspect;eye.right=mx+half*aspect;
      eye.top=my+half;eye.bottom=my-half;eye.updateProjectionMatrix();
      if(fitFirst)return zoom;
    }
    // Dedicated observer, not a virtual letter pasted onto the screen. Let d
    // be the physical eye distance and p a transverse point in the thin lens.
    // A reverse ray reaches object-side depth u at p*(1+u/d-u/f). Its entire
    // object-side line therefore comes from the conjugate eye g=d/(1-d/f).
    // Render the actual specimen/stage from that ray family; the matching
    // naked-eye cone has g=d. Both views subtend *the same* angles at the
    // physical eye. d<f in every supported setup, including a 2 cm screen.
    function observeThrough(q,bare){
      if(!viewer){
        viewer=new T.PerspectiveCamera();viewer.name='imaging-virtual-observer';
        // A field stop for this comparison, not a claim that the actual
        // 8 cm retaining ring has shrunk: use its central Ø6 cm in both modes.
        const irisGeo=new T.RingGeometry(3,120,144);
        const irisInk=new T.MeshBasicMaterial({color:0x263947,side:T.DoubleSide,toneMapped:false});
        resources.add(irisGeo);resources.add(irisInk);
        apertureStop=new T.Mesh(irisGeo,irisInk);apertureStop.name='imaging-observer-field-stop';
        apertureStop.rotation.y=Math.PI/2;scene.add(apertureStop);
      }
      const d=Math.min(3.5,q.s-.4),g=bare?d:d/(1-d/q.f),aspect=width/height;
      const h=Math.max(.60,.43/aspect),w=h*aspect,y=.31;
      // Place the near plane 0.04 cm ahead of the principal plane. The
      // conjugate eye can be behind the receiver, but the *physical* eye is
      // always in front of it. Never let that receiver occlude virtual rays.
      const n=g-.04,far=g+160,scale=n*d/g;
      viewer.position.set(g,0,0);viewer.up.set(0,1,0);viewer.lookAt(0,0,0);
      viewer.near=n;viewer.far=far;viewer.updateMatrixWorld(true);
      viewer.projectionMatrix.makePerspective(-w*scale,w*scale,(y+h)*scale,(y-h)*scale,n,far);
      viewer.projectionMatrixInverse.copy(viewer.projectionMatrix).invert();
      lens.visible=false;rays.visible=false;emitterSample.visible=false;apertureStop.visible=true;
      desk.visible=shadow.visible=occlusion.visible=true;activeCamera=viewer;
    }
    const defaultCamera=Object.freeze({azimuth:326,elevation:24,zoom:1});
    // A render() call can return without a submitted frame while the WebGL
    // context is lost, even though the surface still has its CSS dimensions.
    // Keep the original apparatus/film, but give its controller a receipt
    // only after the actual renderer's current context and frame advanced.
    const buffer=gl=>[gl?.drawingBufferWidth,gl?.drawingBufferHeight];
    const contextLive=gl=>(!renderer.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&!gl?.isContextLost?.();
    const contextReady=gl=>contextLive(gl)&&buffer(gl).every(v=>v===undefined||Number.isFinite(v)&&v>1);
    function hasPresented(){
      const gl=renderer.getContext?.();
      if(!submitted||disposed||gl!==submitted.gl||!contextReady(gl)||
        buffer(gl).some((n,i)=>n!==submitted.buffer[i])||
        Number.isFinite(submitted.frame)&&renderer.info?.render?.frame!==submitted.frame){
        submitted=null;return false;
      }
      return true;
    }
    function submit(camera,gl,q=null){
      if(!contextReady(gl)||renderer.getContext?.()!==gl)return false;
      const before=renderer.info?.render?.frame,priorBox=q?heightBox():null,priorBuffer=buffer(gl),dpr=root.devicePixelRatio||1;
      const draw=q?renderHeightGauge():(renderer.render(scene,camera),null);
      const after=renderer.info?.render?.frame;
      if(renderer.getContext?.()!==gl||!contextReady(gl)||
        Number.isFinite(before)&&(!Number.isFinite(after)||after<=before))return false;
      submitted={gl,frame:after,buffer:buffer(gl)};
      const box=q?heightBox():null;
      if(draw&&Number.isFinite(before)&&Number.isFinite(after)&&after>before&&sameHeightSize(priorBox,box)&&
          priorBox.left===box.left&&priorBox.top===box.top&&dpr===(root.devicePixelRatio||1)&&
          priorBuffer.every((v,i)=>Number.isFinite(v)&&v===submitted.buffer[i]))
        heightDraw={q,gl,dpr,box,draw,submitted};
      return true;
    }
    function render({camera=defaultCamera,view='orbit',state,solution,screen:reading,evidence=false,guides=false,holdFrame=false,fitFirst=false,fitVirtualHome=false,inspection=null,observer=null}={}){
      submitted=null;heightDraw=null;
      if(disposed)return;
      restoreHeightOverlay();
      const gl=renderer.getContext?.();
      if(!contextLive(gl)){heightPermit=null;return;}
      const q=solution?.solution||solution||root.ImagingCore?.solve(state);
      if(!q||![q.f,q.u,q.s,q.h].every(Number.isFinite)||!Array.isArray(q.rays))throw new TypeError('Expected a finite ImagingCore snapshot');
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>1400?1.5:2,root.devicePixelRatio||1);
      const resized=width!==w||height!==h||ratio!==pr;
      if(resized){
        width=w;height=h;ratio=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      if(!contextReady(gl)){ratio=0;heightPermit=null;return;}
      if(inspection?.rule&&evidence)layRule(inspection.ruleAt);else if(rule)rule.visible=false;
      activeCamera=eye;
      if(lastObserver){lens.visible=true;emitterSample.visible=!!evidence;apertureStop.visible=false;}
      const wasObserver=lastObserver;lastObserver=false;
      const updated=apparatus.update({solution:q,screen:reading||solution?.screen,evidence,guides});
      if(updated.bodyChanged||wasObserver!==!!observer)renderer.shadowMap.needsUpdate=true;
      if(observer&&q.kind==='virtual'&&evidence){
        heightReading(camera,view,inspection,observer,gl);
        observeThrough(q,!!observer.bare);lastObserver=true;
        if(!submit(activeCamera,gl))heightPermit=null;
        return;
      }
      // Do not zoom or re-centre under a moving hand. Refit when it lets go.
      // Coloured teaching rays are not opaque objects in front of the film.
      // Leave physical apparatus and its original, cropped irradiance untouched.
      apparatus.parts.rays.visible=!!evidence&&!inspection;
      const fitted=inspection?readFilm(q,inspection):
        (!holdFrame||resized)?frame(q,camera,view,evidence,guides,fitFirst,fitVirtualHome):undefined;
      // A rear-side ray is a teaching construction, not an opaque
      // obstruction to the actual height ruler in its dedicated reading
      // view. The untouched apparatus and the solved optics still own the
      // same positions and measurements. Restore the ordinary rays on exit.
      if(heightReading(camera,view,inspection,observer,gl))clearHeightOverlay();
      if(!submit(eye,gl,view==='orbit'&&!inspection?q:null)){
        heightPermit=null;restoreHeightOverlay();return;
      }
      return fitted;
    }
    function destroy(){
      if(disposed)return;
      disposed=true;
      restoreHeightOverlay();heightPermit=null;
      apparatus.dispose();
      resources.forEach(o=>o.dispose());resources.clear();
      key.shadow.dispose?.();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=oldBG;
    }
    return Object.freeze({render,destroy,project,railAt,pickRail,hitFilm,pickFilmRule,hasPresented,heightGaugeFocusAt});
  }
  const api=Object.freeze({create,buildApparatus});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ImagingStage=api;
})(globalThis);
