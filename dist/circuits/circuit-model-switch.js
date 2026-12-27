(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CircuitModelSwitch = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Board-native coordinates: +X goes from A to B, +Y is up. The lead seams
  // always meet the wiring plane, including compact placements on the board.
  const LEAD_Y = .42;
  const OPEN_ANGLE = Math.PI / 3;

  function create(THREE, options = {}) {
    const { Group, Object3D, Mesh, BoxGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry,
      Shape, Vector2, MeshStandardMaterial } = THREE;
    const standard = (color, roughness, metalness) =>
      new MeshStandardMaterial({ color, roughness, metalness });

    // The reusable geometries are unit forms; the placed solids carry scale.
    // Use square faces for the electrically important contact planes.
    const box = new BoxGeometry(1, 1, 1);
    const cylinder = new CylinderGeometry(1, 1, 1, 24);
    // A steel spindle passes through separate metal parts rather than three
    // superimposed solid cylinders. Sleeved rings have real flat thrust faces.
    const sleeve = (bore, sides) => new LatheGeometry([
      new Vector2(bore, -.5), new Vector2(1, -.5), new Vector2(1, .5),
      new Vector2(bore, .5), new Vector2(bore, -.5)
    ], sides);
    const spindleRadius = .039;
    const hingeBore = sleeve(spindleRadius / .092, 24);
    const kneeBore = sleeve(.041 / .070, 36);
    const bevel = new ExtrudeGeometry(new Shape()
      .moveTo(-.43, -.43).lineTo(.43, -.43).lineTo(.43, .43)
      .lineTo(-.43, .43).closePath(), {
      depth: .86, bevelEnabled: true, bevelThickness: .07,
      bevelSize: .07, bevelSegments: 3, steps: 1
    });
    bevel.center();
    // One serrated solid per cap, not a draw call for each individual tooth.
    const capOutline = new Shape();
    for (let i = 0; i < 48; i++) {
      const a = i * Math.PI / 24, radius = i % 4 === 0 || i % 4 === 3 ? .89 : .975;
      if (i === 0) capOutline.moveTo(radius, 0);
      else capOutline.lineTo(radius * Math.cos(a), radius * Math.sin(a));
    }
    const knurledCap = new ExtrudeGeometry(capOutline.closePath(), {
      depth: .88, bevelEnabled: true, bevelThickness: .06, bevelSize: .025,
      bevelSegments: 2, steps: 1
    }).center();
    const materials = {
      ceramic: standard('#e8e3d6', .43, .04),
      ceramicEdge: standard('#c6c3b6', .53, .04),
      rubber: standard('#384b50', .78, 0),
      brass: standard('#c99a55', .34, .47),
      copper: standard('#b57144', .44, .39),
      steel: standard('#cbd4d3', .29, .49),
      oxide: standard('#687978', .49, .20),
      grip: standard('#267a70', .46, .02),
      gripLighter: standard('#4c9b8c', .49, .02)
    };
    let disposed = false;

    function mesh(parent, name, geo, material, x, y, z, sx, sy, sz) {
      const obj = new Mesh(geo, materials[material]);
      obj.name = name;
      obj.position.set(x, y, z);
      obj.scale.set(sx, sy, sz);
      if (options?.shadows !== false) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
      parent.add(obj);
      return obj;
    }
    function block(parent, name, material, x, y, z, sx, sy, sz, chamfer = false) {
      return mesh(parent, name, chamfer ? bevel : box, material, x, y, z, sx, sy, sz);
    }
    function round(parent, name, material, x, y, z, r, height, axis = 'y') {
      const obj = mesh(parent, name, cylinder, material, x, y, z, r, height, r);
      if (axis === 'x') obj.rotation.z = -Math.PI / 2;
      if (axis === 'z') obj.rotation.x = Math.PI / 2;
      return obj;
    }
    function point(parent, name, x, y, z) {
      const obj = new Object3D();
      obj.name = name;
      obj.position.set(x, y, z);
      parent.add(obj);
      return obj;
    }

    function switchPart(length, opts = {}) {
      if (disposed) throw new Error('CircuitModelSwitch factory disposed');
      if (!Number.isFinite(length) || length <= 0) throw new RangeError('Switch length must be positive');
      const closed = opts?.closed === true;
      const piece = new Group();
      piece.name = 'knife-switch';
      piece.userData.closed = closed;
      const u = Math.min(1, length / 2.25);
      const hingeX = -.235 * length, jawX = -hingeX;
      const reach = jawX - hingeX, saddleTop = .242 * u;
      const bladeY = LEAD_Y + .213 * u;
      const bladeDepth = .156 * u, bladeHeight = .087 * u;
      const contactY = bladeY - bladeHeight / 2;

      // Open-centred glazed insulating chassis: the low/back view shows the
      // clearance below the blade rather than an opaque plate or decal.
      for (const sign of [-1, 1]) {
        const z = sign * .328 * u;
        block(piece, 'ceramic-side-rail', 'ceramic', 0, .136 * u, z,
          length * .85, .145 * u, .118 * u, true);
        block(piece, 'ceramic-side-plinth', 'ceramicEdge', 0, .053 * u, z,
          length * .849, .054 * u, .113 * u, true);
      }
      for (const side of [-1, 1]) {
        const end = side < 0 ? 'a' : 'b';
        const terminalX = side * .376 * length, endX = side * length / 2;
        const insideX = side < 0 ? hingeX : jawX;
        const baseX = side * .355 * length, saddleBottom = .028 * u;
        block(piece, 'porcelain-saddle-' + end, 'ceramic', baseX, (saddleTop + saddleBottom) / 2, 0,
          length * .166, saddleTop - saddleBottom, .726 * u, true);
        for (const z of [-.244 * u, .244 * u]) {
          round(piece, 'rubber-foot-' + end, 'rubber', baseX, .029 * u, z, .071 * u, .058 * u);
          round(piece, 'mounting-washer-' + end, 'oxide', baseX, saddleTop, z, .053 * u, .018 * u);
          round(piece, 'mounting-pin-' + end, 'steel', baseX, saddleTop + .014 * u, z, .034 * u, .018 * u);
        }
        for (const z of [-.100 * u, .100 * u]) {
          block(piece, 'terminal-bus-' + end, 'copper', (terminalX + insideX) / 2,
            saddleTop + .026 * u, z, Math.abs(insideX - terminalX) + .144 * u,
            .052 * u, .057 * u);
        }
        round(piece, 'terminal-washer-' + end, 'steel', terminalX, saddleTop + .056 * u,
          0, .138 * u, .036 * u);
        const postBottom = saddleTop + .068 * u;
        const postTop = LEAD_Y + .105 * u;
        round(piece, 'binding-post-' + end, 'brass', terminalX, (postBottom + postTop) / 2,
          0, .101 * u, postTop - postBottom);
        mesh(piece, 'terminal-thumb-cap-' + end, knurledCap, 'brass', terminalX, postTop + .017 * u,
          0, .132 * u, .132 * u, .068 * u).rotation.x = Math.PI / 2;
        block(piece, 'terminal-screw-slot-' + end, 'oxide', terminalX, postTop + .051 * u,
          0, .137 * u, .004 * u, .022 * u, true).rotation.y = side * .38;
        // The conductive lug spans precisely from the edge of the board wire to
        // its own post centre. No hidden strap joins the two isolated terminals.
        round(piece, 'terminal-lead-' + end, 'copper', (terminalX + endX) / 2,
          LEAD_Y, 0, .034 * u, Math.abs(terminalX - endX), 'x');
        point(piece, 'terminal-' + end, endX, LEAD_Y, 0);
      }

      // Hinge: bronze cheeks and pinned shaft are separate from the rotating
      // knife. The outer metal paths stop in the corresponding pad/jaw.
      const mountY = saddleTop + .044 * u;
      const postHeight = bladeY - .048 * u - mountY;
      for (const sign of [-1, 1]) {
        const cheekZ = sign * .124 * u;
        block(piece, 'hinge-bronze-cheek', 'brass', hingeX, mountY + postHeight / 2,
          cheekZ, .162 * u, postHeight, .091 * u, true);
        mesh(piece, 'hinge-eye', hingeBore, 'brass', hingeX, bladeY, cheekZ,
          .092 * u, .094 * u, .092 * u).rotation.x = Math.PI / 2;
        round(piece, 'hinge-rivet-cap', 'steel', hingeX, bladeY, sign * .183 * u,
          .050 * u, .027 * u, 'z');
        const jawZ = sign * (bladeDepth / 2 + .048 * u);
        const jawBottom = mountY - .028 * u, jawTop = bladeY - .019 * u;
        block(piece, 'jaw-spring-wall', 'brass', jawX, (jawBottom + jawTop) / 2,
          jawZ, .147 * u, jawTop - jawBottom, .086 * u, true);
        const faceZ = sign * (bladeDepth / 2 + .008 * u);
        block(piece, 'jaw-flat-contact-face', 'brass', jawX, bladeY - .024 * u, faceZ,
          .105 * u, .044 * u, .016 * u);
      }
      // Leave the exact landing point free of marks or phantom air seams:
      // these two solid surfaces touch at the same local (x,y,z) when closed.
      const seatHeight = .064 * u;
      block(piece, 'jaw-seat', 'brass', jawX, contactY - seatHeight / 2, 0,
        .149 * u, seatHeight, .254 * u);
      point(piece, 'switch-jaw-contact', jawX, contactY, 0);
      round(piece, 'hinge-pin', 'steel', hingeX, bladeY, 0, spindleRadius * u, .389 * u, 'z');

      const hinge = new Group();
      hinge.name = 'knife-hinge';
      hinge.position.set(hingeX, bladeY, 0);
      hinge.rotation.z = closed ? 0 : OPEN_ANGLE;
      piece.add(hinge);
      // The running fit clears the spindle. Its sides meet the bronze
      // thrust faces at ±.077u, so the conductive hinge remains seated
      // while the knife turns; the blade itself starts beyond the bore.
      mesh(hinge, 'blade-knee', kneeBore, 'steel', 0, 0, 0,
        .070 * u, .154 * u, .070 * u).rotation.x = Math.PI / 2;
      const bladeStart = .051 * u;
      block(hinge, 'knife-blade', 'steel', (bladeStart + reach) / 2, 0, 0,
        reach - bladeStart, bladeHeight, bladeDepth);
      block(hinge, 'knife-spine', 'steel', reach * .41, bladeHeight * .55, 0,
        reach * .70, .028 * u, bladeDepth * .51, true);
      point(hinge, 'switch-blade-contact', reach, -bladeHeight / 2, 0);
      const gripX = reach * .69;
      block(hinge, 'insulating-grip-collar', 'rubber', gripX, .067 * u, 0,
        .200 * u, .088 * u, .239 * u, true);
      // A broad insulating paddle gives the raised knife a graspable end face.
      // Keep its foot on the original collar and leave the contact tip clear.
      const gripBottom = .0925 * u, gripHeight = .194 * u;
      block(hinge, 'insulating-grip', 'grip', gripX, gripBottom + gripHeight / 2, 0,
        .394 * u, gripHeight, .458 * u, true);
      for (let i = -1; i <= 1; i++) {
        block(hinge, 'grip-ridge', 'gripLighter', gripX + i * .097 * u, gripBottom + gripHeight, 0,
          .045 * u, .026 * u, .338 * u, true);
      }
      // Only these moving surfaces are the teacher's touch target. Keep
      // the hinge pivot, fixed jaws and non-graspable collar observational.
      const actuators = new Set(['knife-blade','knife-spine','insulating-grip','grip-ridge']);
      for (const o of hinge.children) if (actuators.has(o.name)) o.userData.knifeActuator = true;
      return piece;
    }

    // Placed groups only borrow these fixed resources. Their removal or rebuild
    // requires no individual disposal. After clearing the whole board, dispose
    // the factory once instead of disposing the resources through its meshes.
    function dispose() {
      if (disposed) return;
      disposed = true;
      [box, cylinder, bevel, knurledCap, hingeBore, kneeBore, ...Object.values(materials)].forEach(resource => resource.dispose());
    }
    return { switchPart, dispose };
  }

  return { create };
});
