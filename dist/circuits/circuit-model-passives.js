/* Real geometry for the virtual DC board. Appearance only; the solver owns all electrical values. */
(function(root, build) {
  'use strict';
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CircuitModelPassives = api;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';
  const HEIGHT = .42;
  const PALETTE = [0x252626, 0x70432d, 0xb83d37, 0xe88c36, 0xf4cb56, 0x4c8a61, 0x4776aa, 0x8269a1, 0x8b9393, 0xf5f5eb];
  const GOLD = 0xbd923f, SILVER = 0xaebbc3;

  // Encode the nominal marking only when all significant digits fit. The
  // drawn tolerance band is not a model tolerance, limit, or solver input.
  function markings(ohms) {
    if (typeof ohms !== 'number' || !Number.isFinite(ohms) || !(ohms > 0)) return [];
    for (const count of [2, 3]) {
      const decade = Math.floor(Math.log10(ohms) + 1e-12);
      const e = decade - count + 1, p = 10 ** e, n = Math.round(ohms / p);
      // The printed significant digits are exact, not a rounded readout.
      // Parse the decimal once; multiplying n by p can add a binary ULP
      // for a valid marking (for example, 123 × 0.1 versus parsed 12.3).
      if (e < -2 || e > 9 || String(n).length !== count || Number(n + 'e' + e) !== ohms) continue;
      const colors = [...String(n)].map(digit => PALETTE[Number(digit)]);
      colors.push(e === -2 ? SILVER : e === -1 ? GOLD : PALETTE[e], count === 2 ? GOLD : PALETTE[1]);
      return colors;
    }
    return [];
  }
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(value, hi));
  const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;

  function create(T, options = {}) {
    if (!T?.Group || !T?.LatheGeometry || !T?.TubeGeometry || !T?.MeshStandardMaterial)
      throw new TypeError('A Three.js namespace with geometry and materials is required.');
    const live = new Map(), materials = new Map();
    let closed = false;
    const roundSegments = clamp(Math.round(finite(options.roundSegments, 36)), 24, 56);

    function instance(name, contacts) {
      if (closed) throw new Error('CircuitModelPassives factory has been disposed.');
      const node = new T.Group();
      node.name = name;
      node.userData.contacts = contacts;
      const owner = {node, geometries: new Set(), materials: new Set()};
      live.set(node, owner);
      return owner;
    }
    function paint(owner, color, roughness, metalness) {
      const display = new T.Color(color), id = [display.getHex(), roughness, metalness].join('|');
      let stored = materials.get(id);
      if (!stored) {
        stored = {id, refs: 0, material: new T.MeshStandardMaterial({color: display, roughness, metalness})};
        materials.set(id, stored);
      }
      if (!owner.materials.has(stored)) {
        owner.materials.add(stored);
        stored.refs++;
      }
      return stored.material;
    }
    function part(owner, name, geo, mat, x=0, y=0, z=0) {
      const o = new T.Mesh(geo, mat);
      o.name = name;
      o.position.set(x, y, z);
      owner.geometries.add(geo);
      owner.node.add(o);
      return o;
    }
    function lathe(profile, segments = roundSegments) {
      return new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), segments);
    }
    function axial(owner, name, lo, hi, radius, mat) {
      const m = part(owner, name, new T.CylinderGeometry(radius, radius, hi-lo, 20), mat, (lo+hi)/2, HEIGHT);
      m.rotation.z = -Math.PI/2;
      return m;
    }
    function knobColor(color, fallback) {
      return typeof color === 'string' || typeof color === 'number' || color?.isColor ? color : fallback;
    }

    function resistor(length, opts = {}) {
      if (typeof length !== 'number' || !Number.isFinite(length) || length <= 0)
        throw new TypeError('Resistor length must be a positive finite number.');
      const half = length/2, owner = instance('circuit-passive-resistor', {
        a: {x: -half, y: HEIGHT, z: 0}, b: {x: half, y: HEIGHT, z: 0}
      });
      const body = Math.min(length*.69, 1.08), r = Math.min(.186, length*.166), w = body/2;
      const colors = markings(opts.ohms);
      const ceramic = paint(owner, opts.selected ? 0xf0d6ad : 0xe1c799, .38, .06);
      const metal = paint(owner, 0xc4ccd0, .28, .60), plating = paint(owner, 0xd3d5c9, .29, .61);
      const sleeve = part(owner, 'circuit-resistor-ceramic', lathe([
        [0,-w],[r*.49,-w],[r*.69,-w*.984],[r*.84,-w*.941],[r*.948,-w*.883],
        [r,-w*.755],[r,w*.755],[r*.948,w*.883],[r*.84,w*.941],[r*.69,w*.984],[r*.49,w],[0,w]
      ]), ceramic, 0, HEIGHT);
      sleeve.rotation.z = -Math.PI/2;
      const pinR = Math.min(.033, r*.238);
      axial(owner,'circuit-resistor-pin-a',-half,-w*.84,pinR,metal);
      axial(owner,'circuit-resistor-pin-b',w*.84,half,pinR,metal);
      axial(owner,'circuit-resistor-ferrule-a',-w*1.066,-w*.96,r*.52,plating);
      axial(owner,'circuit-resistor-ferrule-b',w*.96,w*1.066,r*.52,plating);

      // Open-ended thin enamel shells follow the actual ceramic surface;
      // keeping the tolerance gap wider makes the direction readable.
      const positions = colors.length === 4 ? [-.235,-.090,.053,.275] : [-.28,-.157,-.034,.089,.285];
      const width = body*(colors.length === 5 ? .057 : .072);
      colors.forEach((color, i) => {
        const rr = r*1.015, x = body*positions[i], edge = width*.5;
        const ring = part(owner, 'circuit-resistor-band-'+(i+1),
          lathe([[r,-edge],[rr,-edge*.77],[rr,edge*.77],[r,edge]]),
          paint(owner, color, .36, color === GOLD || color === SILVER ? .27 : .03), x, HEIGHT);
        ring.rotation.z = -Math.PI/2;
      });
      Object.assign(owner.node.userData, {
        kind: 'axial-resistor', length, ohms: Number.isFinite(opts.ohms) ? opts.ohms : null,
        selected: Boolean(opts.selected), bandColors: colors.slice()
      });
      return owner.node;
    }

    function plugGeometry() {
      return lathe([
        [0,-.153],[.043,-.153],[.063,-.132],[.076,-.096],[.0812,-.06],
        [.077,-.021],[.064,.003],[.062,.035],[0,.035]
      ],32);
    }

    function terminal(opts = {}) {
      const point = {x: 0, y: HEIGHT, z: 0};
      const owner = instance('circuit-passive-terminal', {a: point});
      const jacket = paint(owner, knobColor(opts.color, opts.selected ? 0x78bdb4 : 0x59958e), .41, .04);
      const base = paint(owner, 0x536f72, .51, .19);
      const bright = paint(owner, 0xdbbc79, .29, .61), contact = paint(owner, 0xa5814b, .34, .62);
      const black = paint(owner, 0x38322c, .66, .08);
      part(owner,'circuit-terminal-lock-ring',lathe([
        [0,.012],[.192,.012],[.214,.04],[.214,.083],[.189,.103],[0,.103]
      ]),base);
      const collar = part(owner,'circuit-terminal-insulator',lathe([
        [0,.064],[.166,.064],[.196,.09],[.197,.195],[.175,.217],[.172,.299],
        [.153,.323],[.115,.324],[.108,.294],[.108,.105],[0,.105]
      ]),jacket);
      collar.userData.mountPlane = 0;
      // Closed radial section around an open air bore. The gold wall flares
      // at the mouth and the recessed dark floor is below the plug contact.
      part(owner,'circuit-terminal-open-brass-jack',lathe([
        [.11,.227],[.127,.236],[.130,.383],[.158,.387],[.161,.405],[.146,HEIGHT],
        [.096,HEIGHT],[.081,.398],[.081,.265],[.076,.234],[.11,.227]
      ]),bright);
      part(owner,'circuit-terminal-recessed-contact',lathe([
        [0,.226],[.094,.226],[.094,.249],[.073,.267],[0,.267]
      ]),contact);
      part(owner,'circuit-terminal-recess-shadow',new T.CircleGeometry(.057,24),black,0,.268)
        .rotation.x = -Math.PI/2;
      // A shared post has one stem in the original jack. The exposed brass
      // shoulder joins the separate ferrules, with a central clamping screw.
      if (opts.shared) {
        part(owner,'circuit-junction-stem',plugGeometry(),bright,0,HEIGHT);
        part(owner,'circuit-junction-shoulder',lathe([
          [0,.441],[.089,.441],[.109,.450],[.175,.450],[.185,.460],
          [.185,.488],[.177,.495],[0,.495]
        ]),contact);
        part(owner,'circuit-junction-screw',lathe([
          [0,.487],[.059,.487],[.059,.536],[.068,.547],
          [.068,.584],[.055,.600],[0,.600]
        ],24),bright);
      }
      Object.assign(owner.node.userData, {kind:'banana-terminal', insertion:point, boreRadius:.081, recessedContactY:.267});
      return owner.node;
    }

    function lead(a, b, opts = {}) {
      if (![a,b].every(p => p && ['x','y','z'].every(k => Number.isFinite(p[k]))))
        throw new TypeError('Lead contacts must have finite x, y and z coordinates.');
      const A = new T.Vector3(a.x,a.y,a.z), B = new T.Vector3(b.x,b.y,b.z);
      const ends = opts.ends ?? {};
      const joint = (p,d) => d ? p.clone().add(d) : p;
      const start = joint(A,ends.a), finish = joint(B,ends.b);
      const contacts = {a:{x:start.x,y:start.y,z:start.z}, b:{x:finish.x,y:finish.y,z:finish.z}};
      const owner = instance('circuit-passive-lead', contacts);
      owner.node.userData.kind = 'insulated-lead';
      const distance = A.distanceTo(B);
      if (distance < 1e-7) {
        owner.node.userData.degenerate = true;
        return owner.node;
      }
      const delta = B.clone().sub(A), flat = Math.hypot(delta.x,delta.z);
      const normal = flat > 1e-7 ? new T.Vector3(-delta.z/flat,0,delta.x/flat) : new T.Vector3(1,0,0);
      const bending = clamp(finite(opts.bias, flat*.065), -.56, .56) + (flat < 1e-7 ? .15 : 0);
      // An explicitly routed layer raises only the interior. Its sleeves
      // sample this same centerline; endpoints retain the circuit anchors.
      const rise = Math.max(Math.abs(delta.y)*.26+.04,
        clamp(finite(opts.rise, finite(opts.lift, .22+flat*.152)), .09, 1.42));
      // Dense free wiring can have more than five ends at a single post.
      // Limit conductor size to the available pitch including both boots.
      const coreRadius = Math.min(clamp(finite(opts.radius, .046), .021, .068),
        ends.a?.limit ?? Infinity, ends.b?.limit ?? Infinity);
      // Blend back into the planned arch near each jack, with zero change
      // of tangent at both ends. Keep the crossing and arrow spans intact.
      const blend = (u,end) => {
        const s = end?.fan ? clamp((u*Math.max(2,flat/.62)-.8)/1.7,0,1) : Math.min(1, u*Math.max(2, flat/.62));
        return 1-s*s*(3-2*s);
      };
      // Smoothstep avoids a kink as the sheath leaves each vertically seated
      // connector. The explicit endpoint returns avoid tolerance drift.
      class Cable extends T.Curve {
        getPoint(t, out = new T.Vector3()) {
          if (t <= 0) return out.copy(start);
          if (t >= 1) return out.copy(finish);
          const u = t*t*(3-2*t), ease = 16*t*t*(1-t)*(1-t);
          out.copy(A).addScaledVector(delta,u).addScaledVector(normal,bending*ease)
            .setY(A.y+delta.y*u+4*rise*t*(1-t));
          // A cluster of four to six same-side classroom leads keeps its
          // separate molded sleeves before the visual arches converge.
          const fan=(e,q,s)=>{
            const b=blend(q,e);
            if(!e.fan){out.addScaledVector(e,b);return;}
            const f=clamp(s/.065,0,1),gain=1+1.8*f*f*(3-2*f);
            out.x+=e.x*b*gain;out.y+=e.y*b;out.z+=e.z*b*gain;
          };
          if (ends.a) fan(ends.a,u,t);
          if (ends.b) fan(ends.b,1-u,1-t);
          return out;
        }
      }
      const cable = new Cable(), arclength = cable.getLength();
      const color = knobColor(opts.color, 0x437cb0);
      const rubber = paint(owner, color, .49, .06);
      const boot = paint(owner, color, .59, .025);
      const metal = paint(owner, 0xe0c78f,.31,.65);
      const passes = clamp(Math.ceil(24+arclength*8),28,104);
      part(owner,'circuit-lead-insulation',new T.TubeGeometry(cable,passes,coreRadius,14,false),rubber);
      const bootLen = Math.min(.24,arclength*.23);
      function plug(key) {
        if (ends[key]) return false;
        const individual = key === 'a' ? opts.plugAtA : opts.plugAtB;
        return typeof individual === 'boolean' ? individual : opts.plugs === true || opts.plugs?.[key] === true;
      }
      for (const [i,key,point] of [[0,'a',start],[1,'b',finish]]) {
        const u = bootLen/arclength;
        class Boot extends T.Curve {
          getPoint(t,out = new T.Vector3()) {return cable.getPointAt(i ? 1-u*t : u*t,out);}
        }
        part(owner,'circuit-lead-sleeve-'+key,new T.TubeGeometry(new Boot(),8,coreRadius*1.24,13,false),boot);
        if (plug(key)) {
          part(owner,'circuit-lead-plug-'+key,plugGeometry(),metal,point.x,point.y,point.z);
        } else {
          part(owner,'circuit-lead-contact-'+key,new T.SphereGeometry(coreRadius*.93,16,10),metal,point.x,point.y,point.z);
        }
      }
      Object.assign(owner.node.userData, {length:arclength, lift:rise, plugA:plug('a'), plugB:plug('b')});
      return owner.node;
    }

    function dispose(object) {
      if (object !== undefined) {
        const owner = live.get(object);
        if (!owner) return false;
        live.delete(object);
        owner.node.removeFromParent();
        for (const geo of owner.geometries) geo.dispose();
        for (const record of owner.materials) {
          record.refs--;
          if (!record.refs) {
            materials.delete(record.id);
            record.material.dispose();
          }
        }
        owner.geometries.clear();
        owner.materials.clear();
        return true;
      }
      if (closed) return;
      closed = true;
      for (const o of live.keys()) dispose(o);
    }

    return Object.freeze({resistor,terminal,lead,dispose});
  }
  return Object.freeze({create});
});
