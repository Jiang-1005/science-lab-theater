/* Input and evidence contract for the ideal thin-lens bench.
 * ImagingCore remains the only source of v, sign, magnification and rays.
 * The finite receiving surface is physical, unlike the current view/zoom.
 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) {
    let local;
    try { local = require('./imaging-core.js'); }
    catch (e) {
      // Staging can load the authoritative UMD core first without copying it.
      if (e.code !== 'MODULE_NOT_FOUND' || !e.message.includes("Cannot find module './imaging-core.js'")) throw e;
    }
    module.exports = factory(() => local || root.ImagingCore);
  } else if (typeof define === 'function' && define.amd) {
    define(['./imaging-core'], core => factory(() => core));
  } else {
    root.ImagingParameters = factory(() => root.ImagingCore);
  }
})(typeof globalThis === 'object' ? globalThis : this, function parametersFactory(getCore) {
  'use strict';
  const defaults = Object.freeze({f:6,u:12,s:9,h:2.25});
  const spec = (label,min,max,step,digits) => Object.freeze({label,min,max,step,digits});
  const limits = Object.freeze({
    f:spec('焦距',4,8,.1,1), u:spec('物距',3,20,.1,1), s:spec('光屏位置',2,24,.1,1),
    h:spec('物高',.75,3,.25,2)
  });
  const profile = Object.freeze([
    [-.405,0],[-.16,0],[-.16,.39],[.25,.39],[.25,.60],
    [-.16,.60],[-.16,.78],[.405,.78],[.405,1],[-.405,1]
  ].map(Object.freeze));
  const apparatus = Object.freeze({
    aperture:4, screenHalf:5.5, screenRim:.25, benchLevel:-6.26,
    focusTolerance:getCore()?.focusTolerance ?? .05, profile
  });
  const horizontalExtent = Math.max(...profile.map(([x]) => Math.abs(x)));
  const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  const controls = Object.keys(limits);
  const notIndependent = ['n','refractiveIndex','R1','R2','wavelength'];
  const freeze = Object.freeze;
  const fail = (code,message,field) => freeze({ok:false,code,message,...(field ? {field} : {})});

  function validate(raw) {
    if (raw == null || typeof raw !== 'object' || Array.isArray(raw))
      return fail('invalid-params','请填写焦距、物距、光屏位置和物高。');
    const unsupported = notIndependent.find(k => own(raw,k));
    if (unsupported)
      return fail('unsupported-optics','当前只调理想焦距；折射率、曲率或波长不能作为独立参数。',unsupported);
    const p = {};
    for (const field of controls) {
      const { label,min,max } = limits[field];
      const x = own(raw,field) ? raw[field] : undefined;
      const value = typeof x === 'string' && decimal.test(x.trim()) ? Number(x) : x;
      if (!Number.isFinite(value))
        return fail('invalid-number',label+'须填写有效数值（cm）。',field);
      if (value < min || value > max)
        return fail('outside-control',label+'的可调范围是 '+min+'–'+max+' cm。',field);
      // A slider's step is a UI affordance, not an optical quantizer.
      p[field] = value;
    }
    return freeze({ok:true,params:freeze(p)});
  }

  function frameFor(height) {
    if (!Number.isFinite(height)) return null;
    const radius = horizontalExtent * Math.abs(height);
    const bounds = freeze({left:radius ? -radius : 0,right:radius,bottom:Math.min(0,height),top:Math.max(0,height)});
    const edge = apparatus.screenHalf, eps = 32 * Number.EPSILON * edge;
    const visible = freeze({left:Math.max(-edge,bounds.left), right:Math.min(edge,bounds.right),
      bottom:Math.max(-edge,bounds.bottom), top:Math.min(edge,bounds.top)});
    const sides = freeze({
      left:bounds.left < -edge-eps, right:bounds.right > edge+eps,
      bottom:bounds.bottom < -edge-eps, top:bounds.top > edge+eps
    });
    return freeze({bounds,visible,sides,cropped:Object.values(sides).some(Boolean)});
  }

  // This allowance only drops numerical noise at the actual model plane.
  // It is not the half-division ruler tolerance, and it is not depth of field.
  function planeAtScreen(q) {
    if (q?.kind !== 'real' || q.reach !== 'on-stage' || !Number.isFinite(q.v) || !Number.isFinite(q.s)) return false;
    return Math.abs(q.s - q.v) <= 8 * Number.EPSILON * Math.max(1, Math.abs(q.s), Math.abs(q.v));
  }

  function screenSamples(q) {
    const half = apparatus.screenHalf, far = half + apparatus.screenRim;
    const eps = 32 * Number.EPSILON * far;
    return freeze(q.rays.map(r => {
      const [a,b] = r.outgoing, t = (q.s - a[0]) / (b[0] - a[0]);
      const y = a[1] + (b[1] - a[1]) * t, insideRay = t >= 0 && t <= 1;
      const location = !insideRay || Math.abs(y) > far + eps ? 'miss' :
        Math.abs(y) <= half + eps ? 'surface' : 'rim';
      return freeze({id:r.id,y:y === 0 ? 0 : y,location});
    }));
  }

  function solve(raw) {
    const validated = validate(raw);
    if (!validated.ok) return validated;
    const core = getCore(), p = validated.params;
    if (typeof core?.solve !== 'function')
      return fail('missing-imaging-core','薄透镜模型未加载，无法测量。');
    const q = core.solve(p);
    // Do not let the older engine's defensive clamp masquerade as accepted input.
    if (!q || controls.some(k => q[k] !== p[k]))
      return fail('core-mismatch','参数范围与薄透镜模型不一致，无法测量。');
    const canAlign = q.kind === 'real' && q.reach === 'on-stage';
    const frame = canAlign ? frameFor(q.height) : null;
    // ImagingCore's on-stage classification admits floating-point roundoff at a
    // rail end. Only the button's target is snapped to the physical end; q.v stays raw.
    const alignPosition = canAlign ? Math.min(limits.s.max, Math.max(limits.s.min,q.v)) : null;
    const exactPlane = planeAtScreen(q);
    const offsetCm = q.kind === 'real' ? q.s - q.v : null;
    const placement = offsetCm === null ? 'none' : exactPlane ? 'at' : offsetCm < 0 ? 'before' : 'after';
    const status = q.kind === 'parallel' ? 'no-finite-image' : q.kind === 'virtual' ? 'virtual-unprojectable' :
      !canAlign ? 'real-outside-rail' : exactPlane ? (frame?.cropped ? 'focused-cropped' : 'focused-whole') :
      q.focus ? 'near-image-plane' : 'out-of-focus';
    // frame is the ideal geometric image at v, not a predicted blur outline at s.
    // samples are the two actual ray intersections at the chosen finite board.
    const samples = screenSamples(q);
    const screen = freeze({status,canAlign,alignPosition,frame,exactPlane,placement,offsetCm,samples});
    const foci = freeze([
      {id:'left-2f',position:-2*q.f,label:'2F'}, {id:'left-f',position:-q.f,label:'F'},
      {id:'right-f',position:q.f,label:'F′'}, {id:'right-2f',position:2*q.f,label:'2F′'}
    ].map(freeze));
    return freeze({ok:true,params:p,solution:q,screen,foci});
  }

  return freeze({defaults,limits,apparatus,validate,frameFor,planeAtScreen,solve});
});
