/* Short, seekable illustrations. No mass, concentration, flow-rate or dissolution
 * calculation lives here. Positions are in the parent frame, +Y up. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SaltEffects = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const TAU = 2 * Math.PI, SECTIONS = 36, SIDES = 20, MAX_GRAINS = 128;
  const clamp = x => Math.min(1, Math.max(0,x));
  function ease(x) { x = clamp(x); return x*x*(3-2*x); }
  // Keep invalid or unrepresentably large transforms out of Float32 buffers.
  const local = n => Number.isFinite(n) && Math.abs(n) <= 1e9;
  function point(v) { return v && local(v[0]) && local(v[1]) && local(v[2]); }
  function fall(t) { return t*(.28+.72*t); }

  // Three segments per face, with a narrow bevel along each edge. Salt reads as
  // small cubic crystals even at close range, not a halo of round white points.
  function crystal(T) {
    const g = new T.BoxGeometry(1,1,1,3,3,3);
    const p = g.attributes.position, n = g.attributes.normal, m = new T.Vector3();
    const boundary = c => Math.abs(c) > .45 ? Math.sign(c) : 0;
    for (let i=0; i<p.count; ++i) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      m.set(boundary(x),boundary(y),boundary(z)).normalize();
      n.setXYZ(i,m.x,m.y,m.z);
      p.setXYZ(i,.414*Math.sign(x)+.086*m.x,.414*Math.sign(y)+.086*m.y,.414*Math.sign(z)+.086*m.z);
    }
    return g;
  }

  function streamMaterial(T) {
    // Two soft reflection bands follow the cylinder as the camera orbits. A
    // slightly darker edge keeps the clear stream legible over a white bench.
    return new T.ShaderMaterial({
      transparent:true, depthWrite:false, side:T.FrontSide,
      uniforms:{strength:{value:1},flow:{value:0}},
      vertexShader:[
        'varying vec3 vNormalFx, vEyeFx;',
        'varying float phaseFx;',
        'void main(){',
        '  vec4 eye = modelViewMatrix*vec4(position,1.0);',
        '  vNormalFx = normalMatrix*normal;',
        '  phaseFx = position.y*5.8;',
        '  vEyeFx = isOrthographic ? vec3(0.,0.,1.) : -eye.xyz;',
        '  gl_Position = projectionMatrix*eye;',
        '}'
      ].join('\n'),
      fragmentShader:[
        'uniform float strength, flow;',
        'varying vec3 vNormalFx, vEyeFx;',
        'varying float phaseFx;',
        'void main(){',
        '  vec3 n=normalize(vNormalFx);',
        '  float face=clamp(dot(n,normalize(vEyeFx)),0.,1.);',
        '  float edge=1.-smoothstep(.14,.86,face);',
        '  float bend=sin(phaseFx+flow*18.)+.45*sin(phaseFx*1.86+flow*24.);',
        '  float s=dot(n.xy,vec2(.94,.34))+.072*bend;',
        '  float shine=.95*(1.-smoothstep(.018,.18,abs(s+.48)))',
        '             + (.56+.24*bend)*(1.-smoothstep(.0,.15,abs(s-.74)));',
        '  vec3 clear=mix(vec3(.34,.64,.73),vec3(.033,.17,.24),edge);',
        '  clear=mix(clear,vec3(.68,.86,.91),.6*smoothstep(.04,.38,s)*(1.-edge));',
        '  gl_FragColor=vec4(mix(clear,vec3(.96,.99,1.),shine),',
        '                    strength*min(.96,.415+edge*.46+shine*.53));',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')
    });
  }

  function create(T, options={}) {
    const coupledSalt=options.coupledSalt===true;
    const object = new T.Group();
    object.name = 'salt-phase-fx'; object.visible = false;
    function attach(mesh,name,order) {
      mesh.name=name; mesh.renderOrder=order; mesh.visible=false;
      // Procedural meshes move between different cups. Never reuse a stale
      // bounding sphere or let effects steal the teacher's picking ray.
      mesh.frustumCulled=false; mesh.raycast=function () {};
      object.add(mesh); return mesh;
    }
    const shape=new T.BufferGeometry(), count=(SECTIONS+1)*SIDES;
    const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    const nor=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    const indices=[], cs=[], sn=[], widths=new Float64Array(SECTIONS+1);
    for (let j=0; j<SIDES; ++j) {
      cs.push(Math.cos(TAU*j/SIDES)); sn.push(Math.sin(TAU*j/SIDES));
      for (let i=0; i<SECTIONS; ++i) {
        const a=i*SIDES+j, b=i*SIDES+(j+1)%SIDES;
        indices.push(a,b,a+SIDES,b,b+SIDES,a+SIDES);
      }
    }
    shape.setAttribute('position',pos); shape.setAttribute('normal',nor); shape.setIndex(indices);
    const stream=attach(new T.Mesh(shape,streamMaterial(T)),'pour-stream',6);
    const grains=attach(new T.InstancedMesh(crystal(T),new T.MeshPhongMaterial({
      color:0xf8faff, specular:0xffffff, shininess:48, transparent:true, opacity:.97
    }),MAX_GRAINS),'salt-crystals',5);
    grains.instanceMatrix.setUsage(T.DynamicDrawUsage);
    grains.count=0;
    const transform=new T.Object3D();
    // Stable seeds: moving a camera, pausing or seeking cannot respawn grains.
    let seed=1799;
    function random() { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
    const seeds = Array.from({length:MAX_GRAINS},(_,i)=>({
      start: ((i*.61803398875 + .49/MAX_GRAINS)%1)*.61,
      flight:.19+.06*random(), sink:.09+.05*random(), size:.039+.03*random(),
      spread:.18+.82*random(), angle:TAU*random(), turn:3+6*random()
    }));

    // A grain represents a small cohort, not a count of atoms or a dissolution
    // rate. Apportion the teacher's weighed dose by the cohort's relative cube
    // volume. Use the very schedule that draws each falling grain; do not read
    // a previous frame, so seeking, skipped frames and camera turns agree.
    const activeGrains=amount=>Math.round(34+94*Math.sqrt(clamp(amount/12)));
    const weights=[0],firstImpact=[Infinity];
    if(coupledSalt)for (const g of seeds) {
      weights.push(weights[weights.length-1]+g.size**3);
      firstImpact.push(Math.min(firstImpact[firstImpact.length-1],g.start+g.flight));
    }
    function saltTransfer(p,amount) {
      if(!coupledSalt||!Number.isFinite(p)||!Number.isFinite(amount)||amount<0)return null;
      if(!amount||p<=0)return {dry:amount,air:0,wet:0};
      if(p>=1)return {dry:0,air:0,wet:amount};
      const n=activeGrains(amount),total=weights[n];
      let inPan=0,inAir=0,inCup=0;
      for(let i=0;i<n;i++){
        const g=seeds[i],w=weights[i+1]-weights[i];
        if(p<=g.start)inPan+=w;
        else if(p<g.start+g.flight)inAir+=w;
        else inCup+=w; // centre enters the model surface; it need not be dissolved yet
      }
      return {dry:amount*(inPan/total),air:amount*(inAir/total),wet:amount*(inCup/total)};
    }
    // Each ripple is a raised white lip with a shaded inner edge, seen from
    // above or below. No full-screen transparent plane or postprocessing.
    const ring=new T.RingGeometry(.887,1,64,3);
    const colors=[], rp=ring.attributes.position;
    const rim=[0x6995a2,0x99bec5,0xffffff,0xf3ffff].map(x=>new T.Color(x));
    for (let i=0; i<rp.count; ++i) {
      const c=rim[Math.floor(i/65)]; colors.push(c.r,c.g,c.b);
    }
    ring.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    ring.rotateX(-Math.PI*.5);
    const waves=Array.from({length:3},(_,i)=>{
      const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false});
      material.forceSinglePass=true;
      return attach(new T.Mesh(ring,material),'surface-ripple-'+i,5.5+i*.01);
    });

    // Horizontal slices terminate exactly at the liquid surface. Contraction,
    // travelling ridges and a short tail are deliberately qualitative cues.
    function pour(p,a,b,r,amount,slot,rolled,shiftX,shiftY) {
      const head=clamp(p/.184), tail=clamp((p-.721)/.184);
      stream.visible=head-tail>1e-6;
      if (!stream.visible) return;
      const dx=b[0]-a[0], dz=b[2]-a[2], drop=a[1]-b[1];
      const roll=Number.isFinite(rolled?.yaw),axisX=roll?Math.cos(rolled.yaw):0,axisZ=roll?-Math.sin(rolled.yaw):0;
      const width=Math.min(.094,.18*r,.25*drop)*(.48+.52*Math.sqrt(clamp(amount/25)));
      for (let i=0; i<=SECTIONS; ++i) {
        const q=i/SECTIONS, t=tail+q*(head-tail);
        const flare=1+.039*Math.sin(15*t-22*p)+.024*Math.sin(23*t-36*p);
        const tip=head<1 ? ease((head-t)/.045 + ease((head-.94)/.06)) : 1;
        const end=tail>0 ? ease((t-tail)/.047 + 1-ease(tail/.045)) : 1;
        widths[i]=Math.min(slot?2.72*slot.headAt(t):Infinity,width*flare*(.56+.44/(1+3*t))*Math.max(.005,Math.sqrt(tip*end)));
      }
      for (let i=0; i<=SECTIONS; ++i) {
        const t=tail+i*(head-tail)/SECTIONS, size=widths[i];
        const flight=slot?t*(.085+.915*t):fall(t);
        let cx=a[0]+dx*t, cy=a[1]-drop*flight, vx=dx, speed=drop*(.28+1.44*t);
        const cz=a[2]+dz*t;
        if(shiftX||shiftY){
          // Follow the displaced stock rigidly until its existing spout
          // clears. Blend downstream to the unchanged receiving contact.
          const q=clamp((t-.14)/.52), f=1-ease(q), df=-6*q*(1-q)/.52;
          cx+=shiftX*f;cy+=shiftY*f;
          vx+=shiftX*df;speed-=shiftY*df;
        }
        // The first cross-section lies in the actual rotated, shallow slot;
        // re-expand into the vertical free stream only after clearing the lip.
        const free=slot?ease(t/.18):1,thick=slot?Math.min(size,.38*slot.headAt(t)):0;
        // A shallow film crosses the existing rolled spout before the free
        // stream becomes round. Thin along the departure axis, not laterally.
        const mouthTrim=roll?(size-Math.min(size,.025))*(1-ease(t/.25)):0;
        const first=Math.max(0,i-1), last=Math.min(SECTIONS,i+1);
        const taper=(widths[last]-widths[first])*SECTIONS/((last-first)*(head-tail));
        for (let j=0; j<SIDES; ++j) {
          const c=cs[j],s=sn[j], idx=i*SIDES+j;
          const slope=(vx*c+dz*s+taper)/speed, inv=1/Math.sqrt(1+slope*slope);
          if(slot)pos.setXYZ(idx,cx+c*(size*free+thick*(1-free)*slot.rise[0]),
            cy+c*thick*(1-free)*slot.rise[1],cz+s*size);
          else if(roll){
            const withheld=(c*axisX+s*axisZ)*mouthTrim;
            pos.setXYZ(idx,cx+c*size-withheld*axisX,cy,cz+s*size-withheld*axisZ);
          }else pos.setXYZ(idx,cx+c*size,cy,cz+s*size);
          nor.setXYZ(idx,c*inv,slope*inv,s*inv);
        }
      }
      pos.needsUpdate=nor.needsUpdate=true;
      if(slot||roll)shape.computeVertexNormals();
      stream.material.uniforms.flow.value=p;
      stream.material.uniforms.strength.value=ease(p/.052)*ease((.905-p)/.048);
    }

    function scatter(p,a,b,r,d,amount) {
      const total=activeGrains(amount);
      let n=0;
      for (let i=0; i<total; ++i) {
        const g=seeds[i], age=p-g.start;
        if (age<=0 || age>=g.flight+g.sink) continue;
        const flight=clamp(age/g.flight), sub=clamp((age-g.flight)/g.sink);
        const angle=g.angle+sub*.86, spread=g.spread*Math.min(.46,r*.71)*(.08+.32*flight+.60*sub);
        const h=(1-fall(flight))*(a[1]-b[1])-Math.min(.53,.72*d)*sub;
        const size=Math.min(g.size,.17*r,.24*d+Math.max(0,h))*ease(age/.022)*(1-ease(sub));
        if (size<.0001) continue;
        transform.position.set(
          a[0]+(b[0]-a[0])*flight+spread*Math.cos(angle),
          b[1]+h,
          a[2]+(b[2]-a[2])*flight+spread*Math.sin(angle)
        );
        transform.rotation.set(angle+age*g.turn,flight*g.turn,g.angle-age*5);
        transform.scale.setScalar(size); transform.updateMatrix();
        grains.setMatrixAt(n++,transform.matrix);
      }
      grains.count=n; grains.visible=n!==0;
      if (n) grains.instanceMatrix.needsUpdate=true;
    }

    function ripple(p,b,r,d,isSalt,amount) {
      const onset=isSalt ? (coupledSalt?firstImpact[activeGrains(amount)]:.203) : .184, speed=isSalt ? .55 : .485;
      for (let i=0; i<waves.length; ++i) {
        const m=waves[i], age=(p-onset-i*.154)/speed;
        m.visible=d>0 && age>0 && age<1;
        if (!m.visible) continue;
        m.position.set(b[0],b[1]+Math.min(.006,.012*r),b[2]);
        m.scale.setScalar(r*(isSalt ? .67 : .91)*(.12+.88*(1-Math.pow(1-age,1.8))));
        m.material.opacity=(isSalt ? .59 : .82)*ease(age/.09)*Math.pow(1-age,1.14)*ease((1-p)/.085);
      }
    }

    let disposed=false, lastKind=null, lastP=-1, lastR=0, lastD=0, lastAmount=0, lastShiftX=0, lastShiftY=0;
    const lastA=new T.Vector3(), lastB=new T.Vector3();
    function hide() {
      object.visible=false; lastKind=null;
      for (const child of object.children) child.visible=false;
    }
    function update(frame) {
      if (disposed) return;
      if (!frame) return hide();
      const {kind,progress:p,from:a,to:b,radius:r}=frame;
      const d=frame.depth==null ? .23*r : frame.depth;
      const amount=frame.amount==null ? 25 : frame.amount;
      const departure=frame.departure;
      const shift=kind==='split'&&Array.isArray(departure)&&departure.length===2&&departure.every(v=>local(v)&&v>=0)?departure:null;
      const shiftX=shift?.[0]??0,shiftY=shift?.[1]??0;
      if ((kind!=='mix'&&kind!=='water'&&kind!=='split'&&kind!=='decant') ||
          !Number.isFinite(p) || p<=0 || p>=1 || !point(a) || !point(b) ||
          !(a[1]-b[1]>.0001) || !local(r) || r<=0 || !local(d) ||
          d<0 || !Number.isFinite(amount) || amount<=0) return hide();
      if (lastKind===kind && lastP===p && lastR===r && lastD===d && lastAmount===amount && lastShiftX===shiftX && lastShiftY===shiftY &&
          lastA.x===a[0] && lastA.y===a[1] && lastA.z===a[2] &&
          lastB.x===b[0] && lastB.y===b[1] && lastB.z===b[2]) return;
      lastKind=kind; lastP=p; lastR=r; lastD=d; lastAmount=amount;lastShiftX=shiftX;lastShiftY=shiftY;
      lastA.fromArray(a); lastB.fromArray(b);
      const isSalt=kind==='mix';
      stream.visible=grains.visible=false;
      if (isSalt) scatter(p,a,b,r,d,amount);
      else pour(p,a,b,r,amount,frame.slot,frame.rolled,shiftX,shiftY);
      ripple(p,b,r,d,isSalt,amount);
      object.visible=stream.visible || grains.visible || waves.some(w=>w.visible);
    }

    function dispose() {
      if (disposed) return;
      disposed=true; hide(); object.removeFromParent();
      grains.dispose();
      shape.dispose(); ring.dispose(); grains.geometry.dispose();
      for (const mesh of object.children) mesh.material.dispose();
      object.clear();
    }
    return {object, update, dispose, saltTransfer};
  }
  return {create};
});
