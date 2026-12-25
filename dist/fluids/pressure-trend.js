/* Plot the theoretical hydrostatic relation and only the two actual model taps.
 * No fictitious measurement series; rendering does not control the host fold. */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.PressureTrend = factory();
})(typeof globalThis === 'object' ? globalThis : this, function trendFactory() {
  'use strict';
  const freeze = Object.freeze, rangePa = 3000;
  const point = (depth, pressure) => freeze({depth, pressure});
  const noModel = reason => freeze({ok:false,reason});
  const bounded = (x,a,b) => Number.isFinite(x) && x >= a && x <= b;
  const close = (a,b) => Math.abs(a-b) <= 24 * Number.EPSILON * Math.max(Math.abs(a),Math.abs(b));
  const roles = freeze([
    freeze({key:'a',label:'A',shape:'circle',ink:'#904a0a',fill:'#fff1de'}),
    freeze({key:'b',label:'B',shape:'diamond',ink:'#125a80',fill:'#e5f3fb'})
  ]);

  function depthTicks(depth) {
    const step = depth <= 4 ? 1 : depth <= 7 ? 2 : depth <= 10 ? 2.5 : depth <= 14 ? 3 : 4;
    const ticks = [0];
    for(let x=step; x < depth; x+=step) ticks.push(x);
    if (depth-ticks.at(-1)<step*.56 && ticks.length>1) ticks.pop();
    ticks.push(depth);
    return freeze(ticks);
  }

  function model(result) {
    if (result?.ok !== true) return noModel('no-result');
    const p = result.params;
    if (!p || !bounded(p.rho,600,1500) || !bounded(p.g,1,15) || !bounded(p.level,3,18))
      return noModel('invalid-domain');
    const {slopePaPerCm,floorPa:theoreticalMaxPa,floorRange,axisMaxPa:pressureMax}=result.theory??{};
    const depthMax=p.level,cutAtCap=floorRange==='above';
    const validBand=cutAtCap?theoreticalMaxPa>=rangePa&&pressureMax>rangePa&&pressureMax-theoreticalMaxPa<=1000:
      pressureMax===rangePa&&(floorRange==='at'?theoreticalMaxPa===rangePa:
        floorRange==='below'&&theoreticalMaxPa<=rangePa);
    if(!Number.isFinite(slopePaPerCm)||!close(slopePaPerCm,p.rho*p.g/100)||
      !Number.isInteger(pressureMax)||pressureMax%1000!==0||!bounded(theoreticalMaxPa,0,pressureMax)||
      !close(theoreticalMaxPa,slopePaPerCm*depthMax)||!validBand)return noModel('invalid-theory');
    const thresholdDepthCm = rangePa/slopePaPerCm;
    const end = point(depthMax,theoreticalMaxPa), cut = cutAtCap ? point(Math.min(depthMax,thresholdDepthCm),rangePa) : end;
    const markers = {};
    for (const role of roles) {
      const s=result.probes?.[role.key];
      if (!s || !bounded(s.height,.5,17.5) || s.height!==p[role.key+'Height']) return noModel('invalid-probe');
      const {status,depth,physicalPa,readingPa}=s;
      if (status==='dry' && s.height>=depthMax && depth===null && physicalPa===null && readingPa===null) {
        markers[role.key]=freeze({...role,status,point:null,readingPa:null});
        continue;
      }
      if (!bounded(depth,0,depthMax) || !bounded(physicalPa,0,pressureMax) ||
          !close(s.height+depth,depthMax) || !close(slopePaPerCm*depth,physicalPa) ||
          (status==='surface' ? depth!==0 || physicalPa!==0 || readingPa!==0
            : status==='reading' ? depth<=0 || physicalPa<=0 || physicalPa>rangePa || readingPa!==physicalPa
            : status==='overrange' ? depth<=0 || physicalPa<rangePa || readingPa!==null
            : true)) return noModel('invalid-probe');
      markers[role.key]=freeze({...role,status,point:point(depth,physicalPa),readingPa,
        rangeRelation:result.precision?.rangeRelation?.[role.key]??null});
    }
    return freeze({ok:true,kind:'theory',slopePaPerCm,rangePa,
      domain:freeze({depthMax,pressureMax}),theoreticalMaxPa,thresholdDepthCm,
      segments:freeze({within:freeze([point(0,0),cut]),overrange:freeze(cutAtCap?[cut,end]:[])}),
      markers:freeze(markers),
      ticks:freeze({depth:depthTicks(depthMax),
        pressure:freeze(Array.from({length:pressureMax/1000+1},(_,i)=>i*1000))})});
  }

  const box=freeze({w:350,h:252,x0:52,x1:329,y0:165,y1:37});
  const compact = (n,digits) => Number(n.toFixed(digits)).toString();
  // Same 0.1 Pa display as the bench LCD; graph geometry retains full precision.
  const readingTenth=n=>Math.round(n*10+1e-10)/10;
  const svgText = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const cm = n => n>0&&n<.01?'不足 0.01 cm':compact(n,2)+' cm';
  const pa = n => n>0&&n<.1?'不足 0.1 Pa':readingTenth(n)+' Pa';
  const shownReading = m => (m.rangeRelation==='below'||m.readingPa<rangePa)&&
    readingTenth(m.readingPa)===rangePa?'＜3000 Pa':pa(m.readingPa);
  const helpful = m => m.status==='dry'?'取压点高于液面，无读数':
    m.status==='surface'?'恰在液面，表压 0 Pa':
    m.status==='overrange'?cm(m.point.depth)+(readingTenth(m.point.pressure)<=rangePa ?
      '；超过 3000 Pa，无读数' : '；超程，理论 '+pa(m.point.pressure)):
    cm(m.point.depth)+'；读数 '+shownReading(m);
  function shape(m,x,y,keyed) {
    const attrs = (keyed ? ' data-probe="'+m.key+'" data-shape="'+m.shape+'" data-status="'+m.status+
      '" data-depth="'+m.point.depth+'" data-physical-pa="'+m.point.pressure+'"' : '')+
      ' fill="'+(keyed&&m.status==='overrange'?'#fffaf0':m.fill)+'" stroke="'+m.ink+'" stroke-width="2"';
    const r = keyed ? (m.key==='a'?7:4.6) : 4.5;
    if (m.shape==='circle') return '<circle'+attrs+' cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
    return '<path'+attrs+' d="M'+x+' '+(y-r)+'l'+r+' '+r+'l-'+r+' '+r+'l-'+r+' -'+r+'z"/>';
  }

  function render(svg, input) {
    if (!svg || typeof svg.setAttribute!=='function') return;
    const q = model(input?.result), {w,h,x0,x1,y0,y1}=box;
    const unavailable='静水表压理论曲线：暂时没有可用的模型数据。';
    svg.setAttribute('role','img'); svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.setAttribute('data-trend',q.ok?'theory':'unavailable');
    if (!q.ok) {
      svg.setAttribute('aria-label',unavailable);
      svg.innerHTML='<title>'+unavailable+'</title><text x="18" y="38" font-size="14" fill="#42545b">'+unavailable+'</text>';
      return q;
    }
    const lbl='理论曲线，不是实测数据。横轴液下深度（cm），纵轴表压（Pa）。每加深 1 cm，理论表压增加 '+pa(q.slopePaPerCm)+
      '。仪表上限 3000 Pa；超过量程只有模型预测。点形：A 是橙色圆，B 是蓝色菱形。'+
      'A：'+helpful(q.markers.a)+'。B：'+helpful(q.markers.b)+'。';
    svg.setAttribute('aria-label',lbl);
    const px = depth => x0+depth/q.domain.depthMax*(x1-x0);
    const py = pressure => y0-pressure/q.domain.pressureMax*(y0-y1);
    const capY=py(rangePa), P=v=>compact(v,4), pos=p=>P(px(p.depth))+' '+P(py(p.pressure));
    const layers=['<title>'+svgText(lbl)+'</title>','<g font-family="system-ui, Microsoft YaHei, PingFang SC, sans-serif" '+
      'style="font-variant-numeric:tabular-nums"><rect x="1" y="1" width="348" height="250" rx="14" fill="#fcfefc" stroke="#d9e5df"/>'+
      '<text x="15" y="22" fill="#154641" font-size="15" font-weight="700">理论曲线 · p = ρgh</text>'+
      '<text x="'+x1+'" y="22" text-anchor="end" fill="#6e4b33" font-size="12">量程 3000 Pa</text>'];
    if (q.segments.overrange.length) layers.push('<rect data-range-band="overrange" x="'+x0+'" y="'+y1+'" width="'+
      (x1-x0)+'" height="'+P(capY-y1)+'" fill="#fff2e1"/>');
    layers.push('<g data-layer="grid" font-size="12" fill="#40585e">');
    for (const tick of q.ticks.pressure) {
      const y=P(py(tick));
      layers.push('<path d="M'+x0+' '+y+'H'+x1+'" stroke="#dae5e4"/>');
      layers.push('<text x="'+(x0-7)+'" y="'+P(Number(y)+4)+'" text-anchor="end">'+tick+'</text>');
    }
    for (const tick of q.ticks.depth) {
      const x=P(px(tick));
      layers.push('<path d="M'+x+' '+y0+'v5" stroke="#657b7e"/>');
      layers.push('<text x="'+x+'" y="'+(y0+19)+'" text-anchor="middle">'+compact(tick,2)+'</text>');
    }
    layers.push('</g><path data-layer="axes" d="M'+x0+' '+y1+'V'+y0+'H'+x1+'" fill="none" stroke="#587475" stroke-width="1.3"/>');
    layers.push('<path data-layer="range-limit" d="M'+x0+' '+P(capY)+'H'+x1+'" fill="none" stroke="#ad7343" stroke-dasharray="3 3"/>');
    layers.push('<path data-curve="theory" d="M'+pos(q.segments.within[0])+'L'+pos(q.segments.within[1])+
      '" fill="none" stroke="#227971" stroke-width="2.7" stroke-linecap="round"/>');
    if (q.segments.overrange.length)
      layers.push('<path data-curve="theory-overrange" d="M'+pos(q.segments.overrange[0])+'L'+pos(q.segments.overrange[1])+
        '" fill="none" stroke="#a65a20" stroke-width="2.7" stroke-dasharray="5 4"/>');
    const a=q.markers.a,b=q.markers.b;
    // A's larger ring is painted first, so B's smaller diamond remains visible
    // inside it on exact ties without changing the point coordinates.
    for (const m of [a,b]) if (m.point) layers.push(shape(m,Number(P(px(m.point.depth))),Number(P(py(m.point.pressure))),true));
    layers.push('<text x="14" y="106" transform="rotate(-90 14 106)" text-anchor="middle" fill="#40585e" '+
      'font-size="12">表压（Pa）</text><text x="190.5" y="202" text-anchor="middle" fill="#40585e" '+
      'font-size="12">液下深度（cm，代入公式换成 m）</text>');
    for (const [i,m] of [a,b].entries()) {
      const y=218+17*i;
      layers.push(shape(m,20,y-4,false)+'<text data-probe-label="'+m.key+'" x="33" y="'+y+'" fill="'+m.ink+
        '" font-size="12.5" font-weight="600">'+m.label+'：'+svgText(helpful(m))+'</text>');
    }
    svg.innerHTML=layers.join('')+'</g>';
    return q;
  }

  return freeze({model,render});
});
