/* 测力计正面读数。刻度与指针共用同一坐标，不用估读值放针。
 * 数值反馈可选；绘图不决定调零、能否记录、载物过载或误差校正。 */
(function attach(root, make) {
  const diagram = make(root);
  if (typeof module === 'object' && module.exports) module.exports = diagram;
  if (typeof define === 'function' && define.amd) define([], () => diagram);
  if (root) root.ForceMeterEvidence = diagram;
})(typeof globalThis === 'object' ? globalThis : this, function make(root) {
  'use strict';
  // Fixed across all loads, including a valid hook beyond the last printed
  // tick. An exterior draw rod must not be compressed into the scale tube.
  const W = 310, diagramTop = -30, H = 752;
  function mechanism(){
    const stage=root.ForceMeterStage||(typeof module==='object'&&module.exports&&typeof require==='function'
      ?require('./force-meter-stage.js'):null);
    return stage?.frontMechanism??null;
  }
  const viewBox = [0,diagramTop,W,H].join(' ');
  // A second framing of the same original gauge, including both ends of
  // the printed scale, division badge and every permitted out-of-scale needle.
  const scaleBox = '0 40 310 304';
  const zero = 103, full = 278;
  const gauge = {
    two:{max:2, division:.1, steps:20, sweep:5, suffix:'2'},
    five:{max:5, division:.2, steps:25, sweep:5, suffix:'5'}
  };
  const statusText = {
    overload:'超过量程，不可读数',
    offscale:'指针越出刻度，不可读数',
    uncalibrated:'未调零，先空载对准零线',
    ready:'沿指针水平对照刻度',
    empty:'空载，指针应对准零线'
  };
  const color = {ink:'#193f48',slate:'#526f76',steel:'#355d69',minor:'#537882',zero:'#086459',
    needle:'#a23a16',warn:'#873b21',focus:'#145a62',paper:'#f8fdfd'};
  const independentIds = new WeakMap();
  const calibration = new WeakMap();
  let serial = 0;
  const fmt = n => Number(n.toFixed(6));
  const near = (a,b) => Math.abs(a-b) <= 1e-8;
  const yAt = (n, limit) => fmt(zero + (full-zero) * n / limit);
  const minorHalf = (value, division) =>
    near(2 * value / division, 2 * Math.floor(value / division) + 1);
  const N = value => String(fmt(value));

  function failure(svg) {
    calibration.delete(svg);
    svg.setAttribute('role','img');
    svg.setAttribute('viewBox',viewBox);
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.setAttribute('data-meter-state','invalid');
    svg.setAttribute('data-meter-max','');
    svg.setAttribute('data-division','');
    svg.setAttribute('aria-label','测力计图暂不可用');
    svg.innerHTML = '<text x="155" y="185" text-anchor="middle" fill="' + color.ink +
      '" font-size="18" font-family="system-ui,sans-serif">测力计图暂不可用</text>';
  }

  // Continuous signed movement in small printed divisions. Retaining the
  // original pointer offset and reducing to a detent is the controller's job.
  function zeroDelta(svg, fromY, toY) {
    const step = calibration.get(svg);
    if (!step || !Number.isFinite(fromY) || !Number.isFinite(toY)) return null;
    const rect=svg.getBoundingClientRect?.();
    if (!rect) return null;
    const scale=Math.min(rect.width/W,rect.height/H);
    if (!Number.isFinite(scale) || scale <= 0) return null;
    return (toY-fromY)/(scale*step);
  }

  function nonVisualCue(q) {
    if (q.overload) return '所选挂件因超量程未挂上，没有有效读数。';
    if (q.offScale) return '红三角在'+(q.needle<0?'零线上方':'末刻线下方')+'，没有有效读数。';
    const n = q.needle/q.division, i = Math.floor(n), j = i+1;
    if (near(n,0)) return '红三角与零线重合。';
    if (near(n,Math.round(n))) return '红三角对准零线下数第 '+Math.round(n)+' 条小刻线。';
    const span = i === 0 ? '零线与第 1 条小刻线' : '零线下数第 '+i+' 条与第 '+j+' 条小刻线';
    const nearer = Math.round(n);
    return '红三角在'+span+(near(n,i+.5)?'正中。':'之间，偏向'+(nearer===0?'零线':'第 '+nearer+' 条小刻线')+'。');
  }

  function render(svg, q, options) {
    if (!svg || typeof svg.setAttribute !== 'function') return;
    const range = q && typeof q.meter === 'string' && Object.hasOwn(gauge,q.meter) && gauge[q.meter];
    const ok = range && q.max === range.max && q.division === range.division &&
      q.readStep === .1 && typeof q.mode === 'string' && Object.hasOwn(statusText,q.mode) && typeof q.loaded === 'boolean' &&
      typeof q.overload === 'boolean' && typeof q.offScale === 'boolean' &&
      q.attached === (q.loaded && !q.overload) && q.calibrated === (q.zeroOffset === 0) &&
      q.recordable === (q.mode === 'ready') &&
      Number.isFinite(q.force) && q.force >= 0 && q.force <= 100 && q.loaded === (q.force > 0) &&
      Number.isFinite(q.trim) && q.trim >= -4*range.division && q.trim <= 2*range.division &&
      Number.isFinite(q.zeroOffset) && near(q.zeroOffset,2*range.division+q.trim) &&
      q.overload === (q.force > q.max) &&
      (q.overload
        ? q.needle === null && q.estimate === null && q.mode === 'overload' && !q.recordable
        : Number.isFinite(q.needle) && near(q.needle,q.force+q.zeroOffset) &&
          q.offScale === (q.needle < 0 || q.needle > q.max) &&
          (q.offScale
            ? q.estimate === null && q.mode === 'offscale' && !q.recordable
            : Number.isFinite(q.estimate) && q.estimate >= 0 && q.estimate <= q.max &&
              Math.abs(q.estimate-q.needle) <= q.readStep*.5 + 1e-8 &&
              near(q.estimate/q.readStep,Math.round(q.estimate/q.readStep)) &&
              q.mode === (!q.calibrated ? 'uncalibrated' : q.attached ? 'ready' : 'empty')));
    // A corrupted snapshot must not leave a previous needle or calibrator
    // live. A genuine out-of-scale needle is supported near the two rail ends.
    if (!ok || (!q.overload && (yAt(q.needle,q.max)<58 || yAt(q.needle,q.max)>323))) {
      failure(svg);
      return;
    }
    let id = independentIds.get(svg);
    if (!id) independentIds.set(svg, id='force-evidence-'+(++serial)+'-');
    const close = options?.scaleClose === true;
    const canAdjust = !close && !q.loaded && options?.interactiveZero === true;
    if (canAdjust) calibration.set(svg,(full-zero)*q.division/q.max);
    else calibration.delete(svg);
    const note = q.overload || q.offScale || !q.calibrated;
    const reveal = options?.showReading === true && q.recordable && !note;
    let reading = null;
    if (reveal) {
      const interval=q.needle/q.division, value=q.estimate.toFixed(1);
      if (near(interval,Math.round(interval))) reading={key:'指针对齐刻线',value:'读作 '+value+' N'};
      else if (minorHalf(q.needle,q.division)) {
        const low=Math.floor(interval)*q.division;
        reading={key:'在 '+low.toFixed(1)+'–'+(low+q.division).toFixed(1)+' N 正中',value:'半格估读 '+value+' N'};
      } else reading={key:'按 0.1 N 估读',value:'约 '+value+' N'};
    }
    const status = statusText[q.mode];
    const cue = q.attached ? '挂物时不能调零。' : '';
    const label = '测力计正面。量程 0 到 ' + range.suffix + ' 牛，每小格 ' + N(range.division) +
      ' 牛。' + status + '。' + cue + nonVisualCue(q) +
      (reading ? reading.key+'，'+reading.value+'。' : '');
    const attrs = {
      viewBox:close?scaleBox:viewBox, preserveAspectRatio:'xMidYMid meet', role:'img',
      'aria-label':label, 'data-meter-state':q.mode, 'data-meter-max':q.max, 'data-division':q.division,
      'data-zero-y':zero, 'data-full-y':full
    };
    for (const [key,value] of Object.entries(attrs)) svg.setAttribute(key,String(value));
    const out = [];
    const add = s => out.push(s);
    const gradient = (reference, y, stops) => {
      add('<linearGradient id="' + id + reference + '" x2="' + (y ? '0%' : '100%') + '" y2="' + (y ? '100%' : '0%') + '">');
      for (const [offset,stop,opacity] of stops) add('<stop offset="'+offset+'" stop-color="'+stop+
        '"'+(opacity === undefined ? '' : ' stop-opacity="'+opacity+'"')+'/>');
      add('</linearGradient>');
    };
    const paint = ref => 'url(#' + id + ref + ')';
    const rect = (x, y, w, h, r, fill, extra='') =>
      add('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" '+extra+'/>');
    const line = (x, y, xx, yy, stroke, weight=1, extra='') =>
      add('<line x1="'+x+'" y1="'+y+'" x2="'+xx+'" y2="'+yy+'" stroke="'+stroke+'" stroke-width="'+weight+'" '+extra+'/>');
    const dot = (x,y,r,fill,extra='') =>
      add('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" '+extra+'/>');
    const text = (x,y,s,size=14,weight=650,fill=color.ink,extra='') =>
      add('<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" '+extra+'>'+s+'</text>');

    add('<title>'+label+'</title><defs>');
    gradient('acrylic',false,[[0,'#88c3d1'],[.15,'#e7faff'],[.31,'#f8ffff'],[.72,'#e4f3f8'],[1,'#76b8cc']]);
    gradient('plate',false,[[0,'#e1edf1'],[.18,'#f8fdfd'],[.82,'#fbffff'],[1,'#e9f3f5']]);
    gradient('cap',true,[[0,'#daf1f2'],[.40,'#b2d9dc'],[.52,'#d9eff0'],[1,'#7eafb5']]);
    gradient('knob',true,[[0,'#45928d'],[.46,'#267d77'],[1,'#135b59']]);
    gradient('rod',false,[[0,'#337081'],[.34,'#e1f5f9'],[.53,'#f3fcfc'],[1,'#478090']]);
    gradient('wash',true,[[0,'#f3fafa'],[.81,'#e5f3f5'],[1,'#eff7f8']]);
    gradient('mass',true,[[0,'#e5edee'],[.16,'#ecf8f7'],[.40,'#b4cbd0'],[1,'#64838d']]);
    add('<filter id="'+id+'footblur" x="-.2" y="-.6" width="1.4" height="2.2"><feGaussianBlur stdDeviation="4"/></filter>');
    add('</defs><g aria-hidden="true" pointer-events="none" stroke-linecap="round" stroke-linejoin="round" ' +
      'font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums;user-select:none">');
    rect(0,diagramTop,W,H,15,paint('wash'));
    add('<ellipse cx="152" cy="670" rx="91" ry="5" fill="#327083" opacity=".12" filter="'+paint('footblur')+'"/>');

    // Outer barrel cap (fixed), focusable controls are rendered separately
    // by the host; SVG only adds the compatible optional pointer hit target.
    dot(115,-18,7,'none','stroke="#668d97" stroke-width="3.5"');
    dot(114,-19,7,'none','stroke="#ebfcff" stroke-width="1.4"');
    line(115,-11,115,-1,'#486d78',3.2);
    rect(61,-1,174,18,7,paint('cap'),'stroke="#76adb4" stroke-width="1.4"');
    rect(59,16,176,319,12,paint('acrylic'),'stroke="#76aaba" stroke-width="1.4"');
    rect(63,21,167,309,9,'none','stroke="#faffff" stroke-width="2.2"');
    rect(69,24,89,301,7,'#f3fbfc','opacity=".70"');
    rect(153,60,74,265,6,paint('plate'),'stroke="#a1c3cd" stroke-width="1.2"');
    line(70,35,70,316,'#fbffff',2.1);
    line(151,35,151,314,'#4b7e8e',1.4,'stroke-opacity=".40"');
    rect(60,326,174,10,5,paint('cap'),'stroke="#76adb4" stroke-width="1.2"');
    line(67,334,225,334,'#608e98',.9);
    // Current range and pitch alone do not reveal the pointer reading.
    text(165,81,'0–'+range.suffix+' N',16.5,750);
    line(231,162,251,162,color.steel,1.15);
    rect(247,145,55,50,7,'#f9fdfd','stroke="#bfd7dc"');
    text(274.5,164,'每小格',12.4,660,color.steel,'text-anchor="middle"');
    text(274.5,183,N(q.division)+' N',15.4,750,color.ink,'text-anchor="middle"');
    line(172,zero,172,full,'#6a8994',1.2);
    for (let i=0;i<=range.steps;i++) {
      const value = i/ range.steps * q.max, Y=yAt(value,q.max), major = i%range.sweep===0;
      const short = i === 0 || i === range.steps ? 21 : (major ? 16 : 7.6);
      const mark = i===0 ? color.zero : major ? color.ink : color.minor;
      line(172,Y,172+short,Y,mark,major ? 2 : 1.1,'data-tick="'+N(value)+'" data-major="'+major+'"');
      if (major) text(199,Y+5.4,N(value),16.5,700,mark,'data-tick-label="'+N(value)+'"');
    }
    // Mechanical zero reference independent of whether the current pointer
    // happens to be at zero. Dashed reference + numeric tick work in grayscale.
    line(75,zero,171,zero,color.zero,1.45,'stroke-dasharray="3 4" data-zero-line="true"');
    text(56,100,'零线',12.5,720,color.zero,'text-anchor="end"');

    const pointerY = q.overload ? null : yAt(q.needle,q.max);
    function coils(start,end) {
      let d='M115 '+start;
      const pitch=(end-start)/8;
      for (let i=0;i<8;i++) {
        d += 'c-18 '+fmt(pitch*.20)+' -18 '+fmt(pitch*.28)+' 0 '+fmt(pitch*.5) +
          'c18 '+fmt(pitch*.16)+' 18 '+fmt(pitch*.31)+' 0 '+fmt(pitch*.5);
      }
      return d;
    }
    if (pointerY !== null) {
      // Zeroing translates both spring seats along the open upper sleeve.
      // Load stretches the spring; a zero-only adjustment does not.
      const springStart=fmt(55+(full-zero)*q.trim/q.max),springEnd=pointerY-10;
      line(115,16,115,springStart,'#547c87',3.8);
      const d=coils(springStart,springEnd);
      add('<path data-spring-coil="true" d="'+d+'" stroke="#547e8e" stroke-width="3.4" fill="none"/>');
      add('<path d="'+d+'" transform="translate(-.55 -.5)" stroke="#ecfcff" stroke-width="1.1" fill="none"/>');
      const rig=mechanism();
      // If the 3D script itself is missing, still show the correct fixed
      // shaft extension and an exterior schematic hook. Normal 2D fallback
      // has the same authored geometry available even without WebGL.
      const scale=(full-zero)/(rig?.stroke??11.6),hookY=pointerY+(rig?.rodDrop??18.6)*scale;
      const x=v=>fmt(115+v*scale),y=v=>fmt(hookY-v*scale),unit=v=>fmt(v*scale);
      // An objectBoundingBox gradient applied to a zero-width SVG line
      // can vanish. The long real connector must visibly reach its hook.
      line(115,springEnd,115,y(1.512),'#547c87',4.45,'data-fm-draw-rod="true"');
      line(114.2,springEnd,114.2,y(1.512),'#d4eef1',1.15);
      add('<g data-fm-hook-y="'+fmt(hookY)+'">');
      if(rig){
        const body=(p,fill,stroke,round=2,drop=0)=>rect(x(-p.r),y(p.y+p.h/2-drop),unit(2*p.r),unit(p.h),round,fill,'stroke="'+stroke+'"');
        if(q.attached){
          const drop=rig.loadSeatDrop??0, eye=rig.eye, bottom=Math.min(...rig.weightParts.map(p=>p.y-p.h/2)),
            top=eye.y+eye.r+eye.t;
          // Full physical body retains its fixed size. The near-front
          // projection of the perpendicular eye is seen edge-on.
          add('<g data-fm-body-top="'+y(top-drop)+'" data-fm-body-bottom="'+y(bottom-drop)+'">');
          line(115,y(eye.y+eye.r-drop),115,y(eye.y-eye.r-drop),'#607f8c',unit(eye.t*2));
          body(rig.joint,paint('rod'),'#496c79',.75,drop);
          for(let k=0;k<rig.weightParts.length;k++)body(rig.weightParts[k],paint(k===0?'mass':'cap'),'#5a7c86',k===0?3:1,drop);
          add('</g>');
        }
        const path=rig.hookPath.map(([u,v],i)=>(i?'L':'M')+x(u)+' '+y(v)).join(' ');
        add('<path d="'+path+'" stroke="#547d89" stroke-width="'+unit(rig.hookRadius*2)+'" fill="none"/>');
        body(rig.hookSocket,paint('rod'),'#527885',1);
      }else{
        add('<path d="M115 '+y(1.54)+'L'+x(-.43)+' '+y(.18)+'Q'+x(-.40)+' '+y(-.55)+' '+x(.38)+' '+y(-.24)+'L'+x(.40)+' '+y(.38)+'" stroke="#547d89" stroke-width="4.3" fill="none"/>');
        if(q.attached){const drop=.348807;line(115,hookY,115,y(-.67-drop),'#4c6f76',2.5);rect(92,y(-.76-drop),46,unit(2.33),3,paint('mass'),'stroke="#5a7c86"');}
      }
      add('</g>');
      add('<g data-pointer="true" data-y="'+pointerY+'">');
      rect(104,pointerY-4.1,22,8.2,2.5,'#d96925','stroke="'+color.needle+'"');
      add('<path d="M123 '+fmt(pointerY-3)+'H158l14 3-14 3h-35Z" fill="'+color.needle+'"/>');
      line(125,pointerY-1.4,154,pointerY-1.4,'#ffe3b5',1.05);
      add('</g>');
    } else {
      // Explicitly no trustworthy pointer under a physically excessive load.
      // A stop or saturated needle at max would look like a valid measurement.
      line(115,18,115,121,'#9bb5bd',2,'stroke-dasharray="5 6"');
      rect(77,130,74,38,6,'#fff2e9','stroke="#d8ad95"');
      text(114,154,'拒测',15,750,color.warn,'text-anchor="middle"');
    }
    rect(100,-6,30,22,5,paint('knob'),'stroke="#1d635f" stroke-width="1.15"');
    for(const x of [106,111,119,124]) line(x,-1,x,11,'#c1efea',1.3,'stroke-opacity=".72"');
    line(97,7,62,7,color.focus,1.15);
    text(56,11,'调零',12.5,720,color.focus,'text-anchor="end"');

    const statusFill = note ? color.warn : color.focus;
    if (reading) {
      rect(8,685,294,30,8,'#e8f8f5','stroke="#a9d3cc"');
      text(155,704,reading.key+' · '+reading.value,14.5,710,color.focus,'text-anchor="middle" data-result="true"');
    } else {
      text(155,703,status,16.5,650,statusFill,'text-anchor="middle" data-meter-note="true"');
    }
    add('</g>');
    if (canAdjust) {
      rect(78,-29,74,74,8,'none',
        'data-zero="trim" pointer-events="all" cursor="ns-resize"');
    }
    svg.innerHTML = out.join('');
  }
  return Object.freeze({render,zeroDelta});
});
