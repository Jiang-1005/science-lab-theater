/* 光学教学投影。厘米，物标中心对准光轴；从镜头侧看，右为 +x，上为 +y。
 * R、定位圆点和分辨率条共用一种几何描述。先把物标投到无限平面上，用
 * 圆形光孔产生的弥散圆卷积，最后才由感光面裁切。颜色只为观察，不模拟曝光。 */
(function attach(root, factory) {
  const core=typeof module==='object'&&module.exports?require('./camera-transfer-core.js'):root.CameraTransferCore;
  const api = factory(core?.targetMark);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CameraProjection = api;
})(typeof globalThis === 'object' ? globalThis : this, function (spec) {
  'use strict';
  const targetSpan = 3.4, screenSpan = 7.2, MARK=spec??{y:1.26,z:1.30,radius:.15};
  const target = { projectionScale: 1, blurRadius: 0 }, targets=Object.freeze(['r','arrow']);
  function targetCheck(kind){if(!targets.includes(kind))throw new RangeError('Unknown object card');return kind;}
  const clamp = x => Math.min(1, Math.max(0, x));
  const buffers = new WeakMap();

  // Horizontal cuts through the physical target, with disjoint ink intervals.
  // No installed fonts, screen resolution or camera pose alter the object.
  function strokes(y, line) {
    if (y < -1.47 || y > 1.47) return;
    const bow = y - .55;
    if (y < -.37) {
      const kick = (-y - .37) * .58;
      line(-1.02, -.46);
      line(kick - .235, kick + .395);
    } else {
      const rim = .07 + Math.sqrt(Math.max(0, .92 * .92 - bow * bow));
      if (Math.abs(bow) < .39) {
        line(-1.02, -.46);
        line(.025 + Math.sqrt(.39 * .39 - bow * bow), rim);
      } else {
        line(-1.02, Math.max(rim, .395 + (-y - .37) * .58));
      }
    }
    if (Math.abs(y - MARK.y) < MARK.radius) {
      const r = Math.sqrt(MARK.radius * MARK.radius - (y - MARK.y) ** 2);
      line(MARK.z - r, MARK.z + r);
    }
    if (Math.abs(y + .65) < .043 || Math.abs(y + .88) < .055 || Math.abs(y + 1.14) < .069)
      line(-1.51, -1.17);
  }
  // The places where the target's horizontal ink intervals can appear,
  // disappear or switch shape. Split coverage integration at these exact
  // boundaries so a subpixel zoom cannot flip a whole sampling row.
  const targetBands=[-1.47,-1.209,-1.071,-.935,-.825,-.693,-.607,-.37,.16,.94,1.11,1.41,1.47];
  // An interchangeable up-arrow card: the same physical square and marked
  // point. Its foot has a right-facing flag. Retain the fine test bars so
  // the two objects can distinguish both axes and the same blur lesson.
  function arrowStrokes(y,line){
    if(y>=-1.45&&y<.31)line(-.44,y>=-1.19&&y<-.93?.67:.10);
    else if(y>=.31&&y<1.45){
      const t=(y-.31)/1.14;line(-1.12+.95*t,.78-.95*t);
    }
    if(Math.abs(y-MARK.y)<MARK.radius){
      const r=Math.sqrt(MARK.radius*MARK.radius-(y-MARK.y)**2);line(MARK.z-r,MARK.z+r);
    }
    if(Math.abs(y+.65)<.043||Math.abs(y+.88)<.055||Math.abs(y+1.14)<.069)line(-1.51,-1.17);
  }
  const arrowBands=[-1.45,-1.209,-1.19,-1.071,-.935,-.93,-.825,-.693,-.607,.31,1.11,1.41,1.45];

  // Each horizontal pupil chord [-h,h] convolved with an ink strip [l,r]
  // gives a trapezoid. Store four changes of slope, then integrate twice per
  // output row. Subpixel ramp starts are interpolated instead of snapped.
  function ramp(delta, start, sign, n) {
    const a = start - .5;
    if (a >= n - 1) return;
    if (a < 0) {
      delta[0] -= a * sign;
      delta[1] += (1 + a) * sign;
    } else {
      const j = Math.floor(a), t = a - j;
      delta[j + 1] += (1 - t) * sign;
      delta[j + 2] += t * sign;
    }
  }
  function strip(line, l, r, h, n, weight=1) {
    ramp(line, l - h, weight, n);
    ramp(line, l + h, -weight, n);
    ramp(line, r - h, -weight, n);
    ramp(line, r + h, weight, n);
  }

  function scratch(n) {
    return {
      side: n, ink: new Float32Array(n * n), card: new Float32Array(n * n),
      inkRow: new Float64Array(n + 2), cardRow: new Float64Array(n + 2)
    };
  }
  function expose(q, span, out, kind='r') {
    targetCheck(kind);
    const { side: n, ink, card } = out;
    const signed = q.projectionScale * n / span, mid = n / 2;
    const half = Math.abs(signed) * targetSpan / 2;
    const b = q.blurRadius * n / span;
    if (!Number.isFinite(signed) || signed === 0 || !Number.isFinite(b) || b < 0)
      throw new RangeError('Invalid sensor projection');
    ink.fill(0); card.fill(0);
    // The sensor samples a square pixel at zero blur. At measurable blur
    // retain the existing circular variance approximation (pixel variance
    // 1/12 and disk variance b²/4 per axis). Below one pixel bridge them
    // smoothly; a round-off-sized pupil disk must not change the shape of
    // the pixel filter abruptly. This is sampling, not a focus criterion.
    const t=clamp(b/.9), disk=t*t*(3-2*t);
    if(disk<1)accumulate(out,signed,half,.5,true,1-disk,kind);
    if(disk>0)accumulate(out,signed,half,Math.hypot(b,Math.sqrt(1/3)),false,disk,kind);
    return out;
  }

  function accumulate(out,signed,half,rho,square,weight,kind) {
    const { side:n,ink,card,inkRow,cardRow }=out, mid=n/2;
    const steps = square ? 8 : Math.max(12, Math.min(320, Math.ceil(2.6 * rho)));
    const area=square?1:Math.PI*rho*rho, step=2*rho/steps, r2=rho*rho;
    const primitive=y=>square?y*.5:.5*(y*Math.sqrt(Math.max(0,r2-y*y))+r2*Math.asin(Math.max(-1,Math.min(1,y/rho))));
    const fixed=Array.from({length:steps+1},(_,j)=>{const y=-rho+step*j;return [y,primitive(y)];});
    const bands=targetBands.map(y=>y*signed).sort((a,b)=>a-b),
      arrowCuts=kind==='arrow'?arrowBands.map(y=>y*signed).sort((a,b)=>a-b):null;
    let h,w;
    const line = (a, z) => {
      const x = mid + a * signed, end = mid + z * signed;
      strip(inkRow, Math.min(x, end), Math.max(x, end), h, n,w);
    };
    const first = Math.max(0, Math.floor(mid - half - rho));
    const last = Math.min(n, Math.ceil(mid + half + rho));
    for (let row = first; row < last; row++) {
      inkRow.fill(0); cardRow.fill(0);
      const base=mid-row-.5, low=Math.max(-rho,-half-base), high=Math.min(rho,half-base);
      if(low>=high)continue;
      let j=Math.max(1,Math.floor((low+rho)/step)+1),k=0,ka=0;
      while(j<fixed.length&&fixed[j][0]<=low)j++;
      while(k<bands.length&&bands[k]-base<=low)k++;
      let lo=low,from=primitive(lo);
      const end=primitive(high);
      while(lo<high){
        const grid=fixed[j]?.[0]??Infinity, band=k<bands.length?bands[k]-base:Infinity;
        const hi=Math.min(grid,band,high);
        const to=hi===high?end:hi===grid?fixed[j][1]:primitive(hi);
        if(grid===hi)j++;
        if(band===hi)k++;
        w=hi-lo;
        if(w>=1e-10){
          // Mean half-chord preserves the analytic footprint area inside
          // each slice; midpoint is used only for the smooth target contour.
          h=(to-from)/w;
          strip(cardRow,mid-half,mid+half,h,n,w);
          if(!arrowCuts)strokes((base+(lo+hi)*.5)/signed,line);
          else {
            // Card silhouette is independent of the printed art. Keep the
            // original integration partition for its background; split
            // only the alternate ink inside each of those true slices.
            let a=lo,p=from;
            while(ka<arrowCuts.length&&arrowCuts[ka]-base<=a)ka++;
            while(a<hi){
              const cut=ka<arrowCuts.length?arrowCuts[ka]-base:Infinity,
                z=Math.min(hi,cut),t=z===hi?to:primitive(z);
              w=z-a;
              if(w>=1e-10){h=(t-p)/w;arrowStrokes((base+(a+z)*.5)/signed,line);}
              if(z===cut)ka++;
              a=z;p=t;
            }
          }
        }
        lo=hi;from=to;
      }
      let di = 0, dc = 0, ii = 0, cc = 0;
      // The full left tail matters even for small central crops.
      for (let x = 0; x < last; x++) {
        const k = row * n + x;
        ii += (di += inkRow[x]); cc += (dc += cardRow[x]);
        ink[k] = Math.min(1,ink[k]+weight*clamp(ii/area));
        card[k] = Math.min(1,card[k]+weight*clamp(cc/area));
      }
    }
  }

  function coverage(q, n = 320, span = screenSpan, kind='r') {
    if (!Number.isInteger(n) || n < 2 || n > 2048 || !(span > 0))
      throw new RangeError('Invalid sensor size');
    const { ink, card } = expose(q, span, scratch(n),kind);
    return { ink, card, side: n, span };
  }

  // Neutral, matte ground glass with a restrained edge falloff. All test
  // features, including the small dot and bars, go through the same pupil.
  function render(canvas, q, span, isTarget, kind) {
    const n = canvas.width || 320;
    if (canvas.width !== n) canvas.width = n;
    if (canvas.height !== n) canvas.height = n;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    let out = buffers.get(canvas);
    if (!out || out.side !== n) {
      out = scratch(n);
      out.image = ctx.createImageData(n, n);
      buffers.set(canvas, out);
    }
    const { ink, card, image } = expose(q, span, out,kind);
    const pixels = image.data;
    for (let j = 0, k = 0; j < n; j++) {
      const y = (j + .5 - n/2) / n;
      for (let i = 0; i < n; i++, k++) {
        const x = (i + .5 - n/2) / n;
        const edge = isTarget ? 0 : 58 * (x*x + y*y);
        const p = k * 4, a = card[k], t = ink[k];
        pixels[p]   = 224 - edge + (31 + edge) * a - 27 * t;
        pixels[p+1] = 240 - edge + (11 + edge) * a - 158 * t;
        pixels[p+2] = 243 - edge + (-5 + edge) * a - 221 * t;
        pixels[p+3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    canvas.cameraTargetKind=kind;
    return canvas;
  }

  function draw(canvas, solution, options = {}) {
    const span = Number(options.span);
    return render(canvas, solution, Number.isFinite(span) && span > 0 ? Math.min(screenSpan, span) : screenSpan, false, targetCheck(options.targetKind??'r'));
  }
  function drawTarget(canvas,kind='r') { return render(canvas, target, targetSpan, true,targetCheck(kind)); }
  return Object.freeze({ draw, drawTarget, coverage, targetSpan, screenSpan, targets });
});
