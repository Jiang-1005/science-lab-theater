/* 洋葱鳞片叶内表皮 · 透射光染色示意
 * 尺度只用于保持视野和移台关系；细胞和细胞核的形状、色泽不是显微照片或测量数据。
 * 视场取自同一张标本，非每换一次物镜重新生成一幅画。这里不画叶绿体。 */
(function attach(root, factory) {
  const common=typeof module==='object'&&module.exports;
  const api=factory(common?require('./microscope-core.js'):root?.MicroscopeCore);
  if (common) module.exports = api;
  if (typeof define === 'function' && define.amd) define([], () => api);
  if (root) root.MicroscopeSlide = api;
})(typeof globalThis === 'object' ? globalThis : this, function microscopeSlide(Core) {
  'use strict';

  const cache = new WeakMap(), mount=Core.mount, clearDensity=.012;
  const halfX=mount.widthScene/(2*mount.scenePerUm),halfY=mount.depthScene/(2*mount.scenePerUm);
  const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const smooth = t => t * t * (3 - 2 * t);
  const num = (v, fallback) => Number.isFinite(v) ? v : fallback;

  // A coordinate hash, not a frame RNG: reversing a drag restores the same tissue.
  function noise(a, b) {
    let n = Math.imul(a, 0x1f123bb5) ^ Math.imul(b, 0x5f356495);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Neighbors share longitudinal seams. Each file has its own staggered cross-walls.
  function prepareColumns(span) {
    const width = 108, count = Math.ceil(span / width) + 3;
    const files = [];
    for (let i = -count; i <= count; i++) {
      const left = i * width + 26 * noise(i, 313);
      const right = (i + 1) * width + 26 * noise(i + 1, 313);
      const length = 278 + 80 * noise(i, 173);
      const phase = i ? noise(i, 39) * length : 102;
      const n = Math.ceil(span / length) + 3;
      const cells = [];
      for (let j = -n; j <= n; j++) {
        const bottom = j * length + 93 * noise(i + 37, j + 11);
        const top = (j + 1) * length + 93 * noise(i + 37, j + 12);
        const rand = tag => noise(Math.imul(i, 991) + tag, j - 255);
        const onLeft = rand(47) < .51;
        const edge = .19 + rand(21) * .19;
        const rx = 9.2 + 3.6 * rand(20), ry = rx * (1.03 + .34 * rand(31));
        cells.push({ bottom, top,
          nx: left + (right - left) * (onLeft ? edge : 1 - edge),
          ny: bottom + (top - bottom) * (.18 + .64 * rand(13)),
          rx, ry, tilt: rand(48) * .69 - .34, color: .025 + .12 * rand(42),
          stain: .47 + .23 * rand(153), bevel: 3 + rand(104) * 6,
          fleck: -.24 + .49 * rand(32), high: .33 * rand(21) - .18
        });
      }
      files.push({left, right, length, phase, n, cells});
    }
    return {files, width, count};
  }

  function buffers(d) {
    return {d, base: new Float32Array(d*d), work: new Float32Array(d*d),
      temp: new Float32Array(d*d), markers: [], data: new Uint8ClampedArray(d*d*4)};
  }

  function field(b, fov, fx, fy, held) {
    if (b.fov === fov && b.fx === fx && b.fy === fy && b.held === held) return;
    b.fov = fov; b.fx = fx; b.fy = fy; b.held = held; b.blur = null;
    const d = b.d, pitch = fov / d, r = d / 2;
    const span = Math.abs(fx) + Math.abs(fy) + fov + 150;
    if (!b.sample || b.span < span) {
      b.span = span + 320;
      b.sample = prepareColumns(b.span);
    }
    const { files, width, count } = b.sample;
    const wall = Math.hypot(.96, pitch * .56), softness = Math.hypot(1.6, pitch * .54);
    const edgeGain = .44 + .56 / Math.hypot(1, pitch * .25);
    const detail = 1 / (1 + .23 * pitch), resolved = smooth(clamp((3 - pitch)/2));
    let bestN = Infinity, bestW = Infinity, bestHeld = Infinity, nucleus, border, retained;
    for (let py = 0, k = 0; py < d; py++) {
      // World upper right is imaged lower left. Sample at the center of each pixel.
      const v = py + .5 - r, y = fy + v * pitch;
      for (let px = 0; px < d; px++, k++) {
        const u = px + .5 - r, x = fx - u * pitch;
        const edge=Math.min(halfX-Math.abs(x),halfY-Math.abs(y));
        if(edge<=0){b.base[k]=clearDensity;continue;}
        // Smooth, near-rigid deformation of the whole sheet, not independent noisy polygons.
        const s = .95106*x + .30902*y, t = -.30902*x + .95106*y;
        const a = 61 + s + 14*Math.sin(.0042*t + .0038*s) + 5*Math.sin(.014*t - .006*s)
          + 1.16*Math.sin(.031*t + .022*s);
        const z = t + 25*Math.sin(.0041*s + .0023*t) + 5*Math.sin(.014*s - .0077*t)
          + 1.5*Math.sin(.05*s + .023*t);
        let fi = count + Math.floor(a / width);
        if (a < files[fi].left) fi--;
        const file = files[fi], h = z + file.phase;
        let ci = file.n + Math.floor(h / file.length);
        if (h < file.cells[ci].bottom) ci--;
        const c = file.cells[ci];
        const du = Math.min(a - file.left, file.right - a);
        const dv = Math.min(h - c.bottom, c.top - h);
        const bevel = c.bevel;
        const dist = du < bevel && dv < bevel
          ? Math.max(0, bevel - Math.hypot(bevel - du, bevel - dv)) : Math.min(du,dv);
        const grain = noise(Math.floor(x * .83), Math.floor(y * .83)) - .5;
        // Stain near the wall, a thin refractive rim and a softly lit, clear interior.
        const rim = dist / 12;
        const line = (dist - .87) / wall;
        const glint = (dist - 3.3) / softness;
        let density = c.color + .105 / (1 + rim*rim) +
          edgeGain * (.55 / (1 + line*line) - .15 / (1 + glint*glint)) +
          detail * grain * (.048 + .095 / (1 + rim*rim));
        if (resolved > 0) {
          // The finest stain mottling and paired edges disappear below resolution.
          const mottling = Math.sin(.069*x + .114*y + 1.4*Math.sin(.13*y-.069*x));
          const seam = dist / .45;
          density += resolved * ((.012 + .035 / (1 + rim*rim))*mottling
            + .032*grain - .138 / (1 + seam*seam));
        }
        if (edge>mount.edgeUm&&Math.abs(dist-.87)<.45) {
          const rank = (u - .12*d)**2 + (v - .055*d)**2;
          if (rank < bestW) {
            bestW = rank; border = {kind:'wall', x:px + .5, y:py + .5};
          }
        }
        const dy = (h - c.ny) / c.ry;
        if (dy > -2.5 && dy < 2.5) {
          const dx = (a - c.nx) / c.rx + dy*c.tilt;
          const nd = dx*dx + dy*dy;
          if (nd < 5) {
            const fall = 1 / (.22 + 1.75*pitch / c.rx);
            const mottled = resolved > 0 ? resolved*Math.sin(.48*x + .79*y + Math.sin(.55*x-.144*y)) : 0;
            const mask = smooth(clamp(.5 + (1 - nd + .073*dx*dy*dy + .03*grain + .059*mottled)*fall));
            const dot = (dx - c.fleck)**2 + (dy - c.high)**2;
            density += .08 / (1 + 3*nd) + mask * (c.stain + .08*nd +
              detail * (grain*.23 + mottled*.072 + .23 / (1 + dot*24)));
            if (edge>mount.edgeUm&&mask > .23 && nd < .01 + (pitch/c.rx)**2) {
              const rank = (u + .055*d)**2 + (v + .065*d)**2 + (d*d*.01)*nd;
              if (rank < bestN && u*u + v*v < d*d*.16 && v < d*.28) {
                bestN = rank; nucleus = {kind:'nucleus', x:px + .5, y:py + .5,
                  file:fi-count, row:ci-file.n};
              }
              // A signed file/row identifies the same actual generated cell
              // independent of viewport scale and field cache expansion.
              if(held&&fi-count===held.file&&ci-file.n===held.row&&nd<bestHeld&&u*u+v*v<d*d*.16){
                bestHeld=nd;retained={kind:'nucleus',x:px+.5,y:py+.5};
              }
            }
          }
        }
        b.base[k] = clearDensity+(clamp(density)-clearDensity)*smooth(clamp(edge/mount.edgeUm));
      }
    }
    b.markers = [nucleus, border].filter(Boolean);b.retained=retained;
  }

  // A fractional box blur, transposed on write. Three xy pairs equal the requested
  // variance σ². Filtering the field before masking prevents a false black halo.
  function box(src, dst, d, radius, extra) {
    const norm = 1 / (2*radius + 1 + 2*extra);
    for (let y = 0; y < d; y++) {
      const row = y*d, end = row + d - 1;
      let sum = src[row]*(radius + 1);
      for (let i = 1; i <= radius; i++) sum += src[row+i];
      for (let i = row, j = y; i <= end; i++, j += d) {
        const left = src[Math.max(row, i-radius-1)], right = src[Math.min(end, i+radius+1)];
        dst[j] = (sum + extra*(left + right))*norm;
        sum += right - src[Math.max(row, i-radius)];
      }
    }
  }

  function render(b, q, held) {
    const d = b.d, blur = Math.min(.12, Math.max(0, num(q.blurRatio, 0)));
    const light = clamp(num(q.light, 75) / 100);
    const fov = Math.min(9000, Math.max(1, num(q.fovUm, 4500)));
    const center = a => Math.min(10000, Math.max(-10000, num(a,0)));
    field(b, fov, center(q.fieldX), center(q.fieldY), held);
    const sigma = blur*d;
    if (sigma > .045 && b.blur !== blur) {
      const s2 = sigma*sigma;
      const r = Math.floor((Math.sqrt(1 + 4*s2) - 1)/2);
      const extra = (2*r+1)*(s2 - r*(r+1)) / (6*(r+1)**2 - 2*s2);
      for (let pass = 0; pass < 3; pass++) {
        box(pass ? b.work : b.base, b.temp, d, r, extra);
        box(b.temp, b.work, d, r, extra);
      }
      b.blur = blur;
    }
    const density = sigma > .045 ? b.work : b.base;
    const gain = Math.pow(light / .75, .53);
    for (let y = 0, i = 0; y < d; y++) {
      const ny = (2*y+1)/d - 1;
      for (let x = 0; x < d; x++, i++) {
        const nx = (2*x+1)/d - 1, rho = nx*nx + ny*ny;
        const p = i*4;
        if (rho >= 1) {
          b.data[p] = b.data[p+1] = b.data[p+2] = b.data[p+3] = 0;
          continue;
        }
        const vignette = 1 - .083*rho - .05*rho*rho - .60*smooth(clamp((rho-.925)/.075));
        const a = density[i], g = gain * vignette;
        b.data[p] = (260 - 191*a)*g;
        b.data[p+1] = (245 - 213*a)*g;
        b.data[p+2] = (232 - 103*a - 24*a*a)*g;
        b.data[p+3] = Math.min(255, (1-rho)*d*64);
      }
    }
    const visible = light >= .15 && blur <= .00151 && q.sharp !== false;
    return {width:d, height:d, data:b.data, markers: visible ? b.markers : [], readable:visible&&light<.94, retained:visible ? b.retained : null};
  }

  function raster(d, solution) {
    if (!Number.isInteger(d) || d <= 0 || d > 4096) throw new RangeError('Invalid ocular diameter');
    return render(buffers(d), solution || {});
  }

  function annotate(ctx, d, markers) {
    ctx.font = '600 ' + Math.round(d*.043) + 'px "Noto Sans SC", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineCap = 'round';
    for (const item of markers) {
      const isN = item.kind === 'nucleus';
      // A nucleus candidate must lie inside radius .40 of the field centre.
      // The fixed top capsule ends by y=.0835, outside that pick region, and
      // still fits inside the circular pupil. It never jumps during a pan.
      const x = d*.5, y = d*(isN ? .047 : .953);
      const text = isN ? '细胞核' : '细胞壁', color = isN ? '#582657' : '#145560';
      const dx=x-item.x, dy=y-item.y, gap=Math.min(.026*d,Math.hypot(dx,dy));
      const len=Math.hypot(dx,dy)||1;
      ctx.beginPath();
      // The other leader must not paint over the centre of a marked sample.
      const ux=-dx/len,uy=-dy/len, end=Math.max(0,len-gap);
      const other=markers.find(m=>m!==item), r=d*.026;
      const proj=other?(other.x-x)*ux+(other.y-y)*uy:0;
      const cross=other?Math.abs((other.x-x)*uy-(other.y-y)*ux):Infinity;
      const chord=cross<r?Math.sqrt(r*r-cross*cross):0;
      const lo=Math.max(0,Math.min(end,proj-chord)), hi=Math.max(lo,Math.min(end,proj+chord));
      function segment(a,b){
        if(b<=a)return;
        ctx.moveTo(x+a*ux,y+a*uy); ctx.lineTo(x+b*ux,y+b*uy);
      }
      if(chord&&hi>lo){segment(0,lo);segment(hi,end);}else segment(0,end);
      ctx.strokeStyle = '#ffffffdc'; ctx.lineWidth = d*.013; ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = d*.005; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x-d*.066,y); ctx.lineTo(x+d*.066,y);
      ctx.lineWidth = d*.073; ctx.strokeStyle = color; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillText(text,x,y+d*.002);
    }
    // Leave original stain/raster visible inside both targeting rings.
    for (const item of markers) {
      ctx.beginPath(); ctx.arc(item.x,item.y,d*.018,0,2*Math.PI);
      ctx.strokeStyle='#ffffffdc'; ctx.lineWidth=d*.008; ctx.stroke();
      ctx.strokeStyle=item.kind==='nucleus'?'#582657':'#145560';
      ctx.lineWidth=d*.004; ctx.stroke();
    }
  }

  function draw(canvas, solution, options) {
    const ctx = canvas && canvas.getContext('2d');
    if (!ctx) return false;
    const d = Math.min(canvas.width,canvas.height);
    if (!d || d > 4096) return false;
    let b = cache.get(canvas);
    if (!b || b.d !== d) {
      b = buffers(d);
      b.image = ctx.createImageData(d,d); b.data = b.image.data;
      cache.set(canvas,b);
    }
    const enabled=!!options?.labels;
    if(!enabled||b.annotationSession!==options?.session){
      b.annotation=null;b.annotationSession=enabled?options?.session:null;
    }
    const result=render(b,solution||{},enabled?b.annotation?.nucleus:undefined);
    let markers=[];
    if(enabled&&result.readable){
      const fx=b.fx,fy=b.fy,pitch=b.fov/d;
      if(!b.annotation&&result.markers.length){
        const nucleus=result.markers.find(m=>m.kind==='nucleus'),wall=result.markers.find(m=>m.kind==='wall');
        b.annotation={
          nucleus:nucleus?{file:nucleus.file,row:nucleus.row,
            x:fx-(nucleus.x-d/2)*pitch,y:fy+(nucleus.y-d/2)*pitch}:null,
          wall:wall?{x:fx-(wall.x-d/2)*pitch,y:fy+(wall.y-d/2)*pitch}:null
        };
        markers=result.markers;
      }else if(b.annotation){
        // An enabled session can start with just one visible structure.
        // Acquire only a kind that has never had an anchor. A previously
        // identified nucleus or wall remains that same specimen point
        // even while it is out of view or the image is not readable.
        const nucleus=b.annotation.nucleus;
        if(!nucleus){
          const first=result.markers.find(m=>m.kind==='nucleus');
          if(first){
            b.annotation.nucleus={file:first.file,row:first.row,
              x:fx-(first.x-d/2)*pitch,y:fy+(first.y-d/2)*pitch};
            markers.push(first);
          }
        }else if(result.retained){
          const x=(fx-nucleus.x)/pitch,y=(nucleus.y-fy)/pitch;
          if(x*x+y*y<d*d*.16)markers.push({kind:'nucleus',x:d/2+x,y:d/2+y});
        }
        const wall=b.annotation.wall;
        if(!wall){
          const first=result.markers.find(m=>m.kind==='wall');
          if(first){
            b.annotation.wall={x:fx-(first.x-d/2)*pitch,y:fy+(first.y-d/2)*pitch};
            markers.push(first);
          }
        }else{
          const x=(fx-wall.x)/pitch,y=(wall.y-fy)/pitch;
          if(x*x+y*y<d*d*.16)markers.push({kind:'wall',x:d/2+x,y:d/2+y});
        }
      }
    }
    const x = Math.floor((canvas.width-d)/2), y = Math.floor((canvas.height-d)/2);
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    if (canvas.width !== canvas.height) ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.putImageData(b.image,x,y);
    if(typeof options?.present==='function'){
      const radius=d*.024;
      const shown=options.present(markers.map(({kind,x,y})=>({kind,x:x/d,y:y/d})),radius/d);
      ctx.translate(x,y);
      for(const m of markers){
        if(!shown.includes(m.kind))continue;
        ctx.beginPath();
        if(m.kind==='nucleus')ctx.arc(m.x,m.y,radius,0,2*Math.PI);
        else{
          ctx.moveTo(m.x,m.y-radius);ctx.lineTo(m.x+radius,m.y);
          ctx.lineTo(m.x,m.y+radius);ctx.lineTo(m.x-radius,m.y);ctx.closePath();
        }
        ctx.strokeStyle='#fff';ctx.lineWidth=d*.013;ctx.stroke();
        ctx.strokeStyle=m.kind==='nucleus'?'#582657':'#145560';ctx.lineWidth=d*.006;ctx.stroke();
      }
    }else if (markers.length) {
      ctx.translate(x,y); annotate(ctx,d,markers);
    }
    ctx.restore();
    return true;
  }

  return Object.freeze({draw, raster});
});
