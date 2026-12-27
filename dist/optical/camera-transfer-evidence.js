/* Optical evidence for the camera transfer lesson. All measured lengths are cm.
   The only modeled blur is the circle of confusion of a single object point.
   Two boundary rays mark a meridian of the pupil; neither opacity nor color is exposure. */
(function (root, factory) {
  const core=typeof module==='object'&&module.exports?require('./camera-transfer-core.js'):root.CameraTransferCore;
  const api = factory(core?.targetMark);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CameraTransferEvidence = api;
})(typeof globalThis === 'object' ? globalThis : this, function (targetMark) {
  'use strict';
  const LENS = 485, AXIS = 156, SCALE = 10.75, SENSOR_HALF = 3.6, S_MIN = 6, S_MAX = 17, MARK = targetMark?.y??1.26;
  const POW = ['⁰','¹','²','³','⁴','⁵','⁶','⁷','⁸','⁹'];
  const ids = new WeakMap();
  let serial = 0;
  const pos = n => typeof n === 'number' && Number.isFinite(n) && n > 0;
  const fnum = n => Number.isFinite(n);
  const e = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const px = n => +(n.toFixed(6));
  const xAt = n => LENS + n * SCALE;
  const yAt = n => AXIS - n * SCALE;
  const keys = ['u','s','f','a'];

  function ratio(v) {
    // A radius derived from three 60-place factors can exceed 360
    // characters when written as a reduced numerator/denominator.
    if (typeof v !== 'string' || v.length > 400) return null;
    if (/^-?\d+\/\d+$/.test(v)) {
      const [a,b] = v.split('/').map(BigInt);
      return b > 0n ? [a,b] : null;
    }
    if (!/^-?\d+(?:\.\d+)?$/.test(v)) return null;
    const [a,b=''] = v.split('.');
    return [BigInt(a+b),10n ** BigInt(b.length)];
  }
  const exact = (v,n) => ratio(v) ? v : String(n);
  function order(x,y,a,b) {
    const l = ratio(x), r = ratio(y);
    if (!l || !r) return a === b ? 0 : a > b ? 1 : -1;
    const d = l[0]*r[1]-r[0]*l[1];
    return d > 0n ? 1 : d < 0n ? -1 : 0;
  }
  function scientific(x) {
    const [m, p] = x.toExponential(2).split('e');
    return m.replace(/\.?0+$/, '') + ' × 10' + p.replace(/[+-]/g, c => c==='-'?'⁻':'').replace(/[0-9]/g, d => POW[d]);
  }
  function valueText(n, digits=3) {
    const a = Math.abs(n);
    if (n === 0) return '0';
    if (a < .01 || a >= 1e5) return scientific(n);
    return n.toFixed(digits).replace(/\.?0+$/, '');
  }
  const cm = (n,digits=3) => valueText(n,digits) + ' cm';
  // Display the measured radius from the same rational used for the image.
  // The binary approximation of 0.4875 falls just below the half-division.
  function blurReading(q,compact=false) {
    const pair=ratio(q.blurRadiusExact);
    if (!pair || pair[0]<0n) return cm(q.blurRadius);
    const [n,d]=pair;
    if (!n) return '0 cm';
    if (n*100n<d) {
      if (compact && n*1000n<d) return '<0.001 cm';
      if (!compact && q.blurRadius===0) return '很小但非零';
      // At 10–100 µm the panel's 0.1 µm division is the journal's third
      // significant digit. Round the exact ratio once, including ties.
      let scaled=100000n*n, power=3;
      while (scaled<100n*d) { scaled*=10n; power++; }
      const units=(2n*scaled+d)/(2n*d);
      if (compact) return String(units/10n)+'.'+String(units%10n)+' µm';
      const carry=units===1000n;
      const mantissa=carry?'1':String(Number(units)/100);
      const exponent=String(carry?power-1:power).replace(/[0-9]/g, digit=>POW[digit]);
      return mantissa+' × 10⁻'+exponent+' cm';
    }
    const divisions=(2000n*n+d)/(2n*d);
    return String(Number(divisions)/1000)+' cm';
  }
  function trueNonzero(n, exactVal) {
    const q = ratio(exactVal);
    return q ? q[0] !== 0n : n !== 0;
  }

  function model(q) {
    if (!q || q.ok !== true || !keys.every(k => pos(q[k])) ||
        !['real','virtual','parallel'].includes(q.kind) ||
        !fnum(q.blurRadius) || q.blurRadius < 0 ||
        !fnum(q.projectionScale) || q.projectionScale >= 0 ||
        q.s < S_MIN || q.s > S_MAX ||
        (q.kind === 'parallel' ? q.v !== null :
          !fnum(q.v) || (q.kind === 'real' ? q.v <= 0 : q.v >= 0)) ||
        (q.kind === 'real' && !['before','within','beyond'].includes(q.railPosition))) return {ok:false};
    const p = q.paramsExact || {};
    const paramsExact = Object.fromEntries(keys.map(k => [k, exact(p[k],q[k])]));
    const vExact = q.kind === 'parallel' ? null : exact(q.vExact,q.v);
    const blurExact = exact(q.blurRadiusExact,q.blurRadius);
    const exactBlur = trueNonzero(q.blurRadius,blurExact);
    let sense = q.kind === 'real' ? (q.screenSide === 'before' ? 1 : q.screenSide === 'after' ? -1 : q.screenSide === 'on' ? 0 : -order(paramsExact.s,vExact,q.s,q.v)) : 1;
    if (!sense && q.blurRadius !== 0) sense = 1;
    const mark=q.markedPoint, center=mark?.centerY??MARK*q.projectionScale;
    const upper = center + sense*q.blurRadius;
    const lower = center - sense*q.blurRadius;
    const rail = q.kind === 'real' ? q.railPosition : null;
    const compatible = typeof q.exactFocus === 'boolean' ? q.exactFocus : q.kind === 'real' && !exactBlur;
    const state = q.kind !== 'real' ? q.kind : rail === 'before' ? 'track-before' : rail === 'beyond' ? 'track-beyond' : compatible ? 'aligned' : q.focus ? 'near' : 'blur';
    const vText = q.kind !== 'real' ? '' : rail === 'before' && valueText(q.v)==='6' ? '略小于 6 cm' : rail === 'beyond' && valueText(q.v)==='17' ? '略大于 17 cm' : cm(q.v);
    const descriptions = {
      parallel:['出射光平行','没有有限像面'],
      virtual:['虚像 · 感光面接不到','虚像在镜头前 '+(q.kind==='virtual'?cm(-q.v):'')],
      'track-before':['实像 · 太靠近镜头','倒立实像在镜头后 '+vText+'；比感光面最近行程还近'],
      'track-beyond':['实像 · 超出远端','倒立实像在镜头后 '+vText+'；比感光面最远行程还远'],
      aligned:['对准像面','倒立实像在镜头后 '+vText+'；感光面与像面同位'],
      near:['近似对准','倒立实像在镜头后 '+vText+'；刻度上近似对准，几何弥散不一定为零'],
      blur:['尚未对焦','倒立实像在镜头后 '+vText+'；感光面与像面不同位']
    };
    const blurLabel = blurReading(q);
    const clippedPoint = Math.min(upper,lower) < -SENSOR_HALF || Math.max(upper,lower) > SENSOR_HALF;
    return {
      ok:true,u:q.u,s:q.s,f:q.f,a:q.a,v:q.v,kind:q.kind,state,rail,projectionScale:q.projectionScale,
      exact:paramsExact,vExact,blurExact,blurRadius:q.blurRadius,blurLabel,exactBlur,
      badge:descriptions[state][0],theory:descriptions[state][1],frameStatus:q.frame?.status??null,
      diagram:{objectX:xAt(-q.u),sensorX:xAt(q.s),lensX:LENS,pointY:yAt(MARK),
        apertureTop:yAt(q.a),apertureBottom:yAt(-q.a),sensorTop:yAt(SENSOR_HALF),sensorBottom:yAt(-SENSOR_HALF),
        chiefY:yAt(center),upperY:yAt(upper),lowerY:yAt(lower),clippedPoint,mark}
    };
  }

  /** Renderer deliberately uses a fixed sensor span. Crop/2x is a separate view. */
  function projectionKey(q) {
    const m = model(q);
    return m.ok ? [m.exact.u,m.exact.s,m.exact.f,m.exact.a,m.blurExact,m.projectionScale].join('/') : '';
  }

  function caption(q,targetKind='r') {
    const m = model(q);
    if (!m.ok) return '没有可保存的模型读数';
    return '物距 '+cm(m.u)+' · 感光面 '+cm(m.s)+'\n焦距 '+cm(m.f)+' · 入瞳半径 '+cm(m.a)+'\n'+m.badge+
      (m.frameStatus==='clipped'&&(m.state==='aligned'||m.state==='near')?' · 感光面接不全':'')+(targetKind==='arrow'?'\n物标：上箭靶':'');
  }

  // Same x and y cm scales. Keyboard/table alternatives remain in the root controller.
  function diagramMarkup(m,{showRays=false,showTheory=false,prefix='cte-diagram',targetKind='r'}={}) {
    if (!m?.ok || !/^[\w-]+$/.test(prefix)) return '';
    const d=m.diagram, left=xAt(S_MIN), right=xAt(S_MAX);
    let ticks='', labels='';
    for (let t=-36;t<=17;t++) {
      const x=px(xAt(t)), major=t%5===0;
      ticks+='<path d="M'+x+' 263V'+(major?274:269)+'"/>';
      if (major) labels+='<text x="'+x+'" y="294">'+(t<0?'−'+Math.abs(t):t)+'</text>';
    }
    const o=px(d.objectX), s=px(d.sensorX), ot=px(d.pointY), up=px(d.apertureTop), dn=px(d.apertureBottom);
    const p1=px(d.upperY), p2=px(d.lowerY), c=px(d.chiefY), top=px(d.sensorTop), bottom=px(d.sensorBottom);
    const mark=d.mark, meridian=mark?.meridianOnSensor===false?' data-meridian-misses="true" opacity=".70"':'';
    const receivedLabel={outside:'标记点的光没有落到感光面',tangent:'标记点的弥散只触到感光面边缘',
      clipped:'标记点的光只部分落到感光面','edge-touch':'标记点的光落到感光面，恰触边缘',fits:'标记点的光完整落到感光面'};
    let optics='', theory='';
    if (showRays) {
      optics='<g fill="none" clip-path="url(#'+prefix+'-clip)"'+meridian+'><path data-camera-ray="bundle" d="M'+o+' '+ot+'L'+LENS+' '+up+'L'+s+' '+p1+'L'+s+' '+p2+'L'+LENS+' '+dn+'Z" fill="#e78b48" fill-opacity=".22"/>'+
        '<path data-camera-ray="upper" d="M'+o+' '+ot+'L'+LENS+' '+up+'L'+s+' '+p1+'" stroke="#99401a" stroke-width="2" vector-effect="non-scaling-stroke"/>'+
        '<path data-camera-ray="lower" d="M'+o+' '+ot+'L'+LENS+' '+dn+'L'+s+' '+p2+'" stroke="#99401a" stroke-width="2" vector-effect="non-scaling-stroke"/>'+
        '<path data-camera-ray="chief" d="M'+o+' '+ot+'L'+LENS+' '+AXIS+'L'+s+' '+c+'" stroke="#1f637d" stroke-width="1.8" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/></g>'+
        '<circle cx="'+o+'" cy="'+ot+'" r="4.2" fill="#913612" stroke="#fff" stroke-width="1.6"/>';
      const span=mark?.receivedY;
      const y1=span?px(yAt(span[1])):Math.max(top,Math.min(p1,p2)),
        y2=span?px(yAt(span[0])):Math.min(bottom,Math.max(p1,p2));
      if (mark?.status!=='outside'&&y2>=y1) {
        if (mark?.status==='tangent') optics+='<path data-camera-point="tangent" d="M'+(s-3)+' '+y1+'h6" fill="none" stroke="#aa3f1c" stroke-width="1.6" vector-effect="non-scaling-stroke"/>';
        else if (!m.exactBlur) optics+='<circle data-camera-point="focused" cx="'+s+'" cy="'+c+'" r="4.2" fill="#b94120" stroke="#fff" stroke-width="1.6"/>';
        else if (y2>y1&&(mark?.status==='clipped'||y2-y1>=.9)) optics+='<path data-camera-point="spread" d="M'+s+' '+y1+'V'+y2+'" stroke="#aa3f1c" stroke-width="4" stroke-linecap="butt" vector-effect="non-scaling-stroke"/>';
      }
    }
    if (showTheory && m.kind !== 'parallel' && m.v>=-36 && m.v<=19) {
      const v = px(xAt(m.v));
      theory='<path data-camera-image-plane="'+m.kind+'" d="M'+v+' 114V238" stroke="#225b72" stroke-width="2" stroke-dasharray="'+(m.kind==='virtual'?'2 5':'8 4')+'" vector-effect="non-scaling-stroke"/>'+
        '<text x="'+(v>643?v-7:v+7)+'" y="122" text-anchor="'+(v>643?'end':'start')+'" fill="#225b72" font-size="19" font-weight="800" paint-order="stroke" stroke="#f4fafb" stroke-width="4">'+(m.kind==='virtual'?'虚像位置':'理论实像面')+'</text>';
    }
    const footer=showRays?(receivedLabel[mark?.status]??'看标记点在感光面散开多宽'):'移动物标或感光面，观察取景细节';
    const note = m.frameStatus==='clipped' ? (m.state==='aligned'||m.state==='near'?'对准不等于收全：边缘超出感光面':'物标投影范围超出感光面') :
      showRays && !mark && d.clippedPoint ? '此点部分光线超出感光面' : '';
    return '<defs><pattern id="'+prefix+'-grid" patternUnits="userSpaceOnUse" width="25" height="25"><path d="M0 25V0h25" fill="none" stroke="#dce9ea"/></pattern>'+
      '<linearGradient id="'+prefix+'-bg" x2="0" y2="1"><stop stop-color="#fbfdff"/><stop offset="1" stop-color="#edf6f6"/></linearGradient>'+
      '<linearGradient id="'+prefix+'-lens"><stop stop-color="#ddf7f3"/><stop offset=".52" stop-color="#77c5c8"/><stop offset="1" stop-color="#eafbf8"/></linearGradient>'+
      '<clipPath id="'+prefix+'-clip"><rect x="37" y="16" width="676" height="218"/></clipPath></defs>'+
      '<rect width="750" height="365" fill="url(#'+prefix+'-bg)"/><rect width="750" height="365" fill="url(#'+prefix+'-grid)"/>'+
      '<g font-family="system-ui,sans-serif"><text x="35" y="36" fill="#214b58" font-weight="900" font-size="28">正侧读数</text>'+
      '<text x="714" y="36" fill="#214b58" font-weight="700" font-size="25" text-anchor="end">焦距 '+e(cm(m.f))+' · 入瞳半径 '+e(cm(m.a))+'</text>'+
      '<path d="M58 '+AXIS+'H710" stroke="#7b9ca7" stroke-dasharray="5 7" stroke-width="1.4"/>'+
      '<rect x="88" y="244" width="606" height="18" rx="6" fill="#6e9299" stroke="#486d75"/>'+
      '<path d="M'+left+' 232H'+right+'" stroke="#387689" stroke-width="4" stroke-linecap="round" data-camera-travel="sensor"/>'+
      '<path d="M'+left+' 228v8M'+right+' 228v8" stroke="#387689" stroke-width="2"/>'+
      '<g stroke="#40616c" stroke-width="1.4">'+ticks+'</g><g fill="#385662" font-size="22" font-weight="700" text-anchor="middle">'+labels+'</g>'+
      '<text x="714" y="293" fill="#385662" font-size="16" text-anchor="end">cm</text>'+
      '<g data-drag="u" style="cursor:ew-resize"><rect x="'+(o-24)+'" y="75" width="48" height="183" fill="#fff" fill-opacity="0"/>'+
        '<path d="M'+o+' 179v66" stroke="#648b93" stroke-width="5"/><rect x="'+(o-8)+'" y="130" width="16" height="50" rx="3" fill="#e08743" stroke="#8a3e1d" stroke-width="2"/>'+
        '<rect x="'+(o-22)+'" y="242" width="44" height="10" rx="3" fill="#a84d24"/></g>'+
      '<path d="M'+LENS+' 112q22 44 0 88q-22 -44 0 -88z" fill="url(#'+prefix+'-lens)" stroke="#246b77" stroke-width="2"/>'+
      '<path d="M'+LENS+' 202v41" stroke="#327a7f" stroke-width="4"/><rect x="'+(LENS-17)+'" y="242" width="34" height="11" rx="4" fill="#2f7276"/>'+
      '<path data-camera-aperture="gap" data-top="'+up+'" data-bottom="'+dn+'" d="M'+LENS+' 118V'+up+'m0 '+(dn-up)+'V194" fill="none" stroke="#2a5364" stroke-width="4.8" stroke-linecap="butt"/>'+
      '<g data-drag="s" style="cursor:ew-resize"><rect x="'+(s-24)+'" y="75" width="48" height="183" fill="#fff" fill-opacity="0"/>'+
        '<path d="M'+s+' '+bottom+'V244" stroke="#587d88" stroke-width="5"/><rect data-camera-sensor="glass" x="'+(s-3.5)+'" y="'+top+'" width="7" height="'+(bottom-top)+'" rx="2.6" fill="#fff7db" stroke="#2b6772" stroke-width="1.8"/>'+
        '<rect x="'+(s-22)+'" y="241" width="44" height="11" rx="3" fill="#306e7a"/></g>'+optics+theory+
      '<g font-size="28" font-weight="750" fill="#234d5a" text-anchor="middle" paint-order="stroke" stroke="#f5fcfb" stroke-width="4"><text x="'+o+'" y="94">'+(targetKind==='arrow'?'上箭靶':'物标')+'</text><text x="'+LENS+'" y="70">镜头</text><text x="'+s+'" y="94">感光面</text></g>'+
      '<text x="35" y="325" fill="#254d5a" font-size="24" font-weight="650">'+e(footer)+'</text>'+
      (note?'<text x="35" y="351" fill="#345962" font-size="23" font-weight="650">'+e(note)+'</text>':'')+'</g>';
  }

  function renderDiagram(svg,{solution,showRays=false,showTheory=false,targetKind='r'}={}) {
    if (!svg || typeof svg.setAttribute!=='function') return false;
    const m=model(solution);
    if (!m.ok) { svg.innerHTML=''; svg.setAttribute('aria-label','没有可用的模型数据');return false; }
    if (!ids.has(svg)) ids.set(svg,'cte-'+ ++serial);
    svg.setAttribute('viewBox','0 0 750 365');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label','照相机正侧示意。物距 '+cm(m.u)+'，感光面 '+cm(m.s)+'，焦距 '+cm(m.f)+'，入瞳半径 '+cm(m.a)+'。'+
      (showRays?'单点几何弥散半径 '+m.blurLabel+'。'+(m.diagram.mark?.status==='outside'?'标记点的光未落板。':m.diagram.mark?.status==='clipped'?'标记点的光部分落板。':''):'')+(m.frameStatus==='clipped'?'物标投影有边缘超出感光面。':'')+(showTheory?m.theory+'。':'')+(targetKind==='arrow'?'物标：上箭靶。':''));
    svg.innerHTML=diagramMarkup(m,{showRays,showTheory,prefix:ids.get(svg),targetKind});
    return true;
  }

  function sameField(a,b,k) {
    return order(a.exact[k],b.exact[k],a[k],b[k])===0;
  }
  function aperturePair(records,withIdentity=false) {
    if (!Array.isArray(records)) return null;
    const list=records.map((q,index)=>({reading:model(q?.solution??q),index,targetKind:q?.targetKind??'r'})).filter(x=>x.reading.ok&&['r','arrow'].includes(x.targetKind));
    for (let b=list.length-1;b>0;b--) for(let a=b-1;a>=0;a--) {
      const x=list[a].reading, y=list[b].reading;
      if (list[a].targetKind!==list[b].targetKind||!['u','s','f'].every(k=>sameField(x,y,k)) || sameField(x,y,'a')) continue;
      const pupilOrder=order(x.exact.a,y.exact.a,x.a,y.a);
      const [small,large]=pupilOrder<0?[x,y]:[y,x];
      // Input a is the only change. A prior visual crop or camera rotation cannot change v.
      if (small.kind!==large.kind || small.state!==large.state ||
          (small.kind!=='parallel' && order(small.vExact,large.vExact,small.v,large.v)!==0)) continue;
      const blurOrder=order(small.blurExact,large.blurExact,small.blurRadius,large.blurRadius);
      if (blurOrder>0 || (small.exactBlur && large.exactBlur && blurOrder===0)) continue;
      // Retain the exact selected record identities, including duplicates
      // and eviction. An optional receipt leaves the original pair API intact.
      return withIdentity?{small,large,blurOrder,smallIndex:list[pupilOrder<0?a:b].index,
        largeIndex:list[pupilOrder<0?b:a].index}:{small,large,blurOrder};
    }
    return null;
  }

  /** Render only explicit records, never automatically create them. Root owns captures. */
  function render(host,{solution,records,showTheory=false}={}) {
    if (!host) return false;
    const m=model(solution);
    if (!m.ok) { host.innerHTML=''; return false; }
    const pair=aperturePair(records,true);
    const alternate=Array.isArray(records)&&records.some(r=>r?.targetKind==='arrow');
    const helper='<p style="margin:.4em 0;color:#345862">固定'+(alternate?'物标、':'')+'物距、感光面和焦距，只改入瞳。各留一张全幅，比较细条和像面。</p>';
    let panel='';
    if (pair) {
      const {small,large,blurOrder,smallIndex,largeIndex}=pair;
      const cols=(r,mark)=>'<div style="padding:.56em .68em;background:#f4faf9;border:1px solid #c2d9d9;border-radius:.68em"><strong>'+mark+' '+e(cm(r.a))+'</strong><br>'+e(r.blurLabel)+'</div>';
      const blurNote=blurOrder<0?'小入瞳让单点弥散更小。':'此处两张都在理论像面上，单点几何弥散都是零。';
      const rounding=cm(small.a)===cm(large.a)||(blurOrder<0&&small.blurLabel===large.blurLabel)?
        '两组存在细小差异；按面板精度取值后可能显示相同。':'';
      const vNote=!showTheory?'想核对像位，打开「看理论像位」。':small.kind==='parallel'?'两张都没有有限的理论像位。':
        '两张的'+(small.kind==='virtual'?'虚像位置':'实像位置')+'相同，'+small.theory.split('；')[0]+'。';
      panel='<div data-camera-aperture-comparison="true" data-camera-compare-small="'+smallIndex+'" data-camera-compare-large="'+largeIndex+'" style="line-height:1.45"><p style="margin:.45em 0;color:#345862">'+(alternate?'同物标（'+(records[smallIndex]?.targetKind==='arrow'?'上箭靶':'R 字母')+'） · ':'')+'同物距、感光面、焦距 · 上：入瞳半径，下面：弥散半径</p>'+
        '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5em">'+cols(small,'①')+cols(large,'②')+'</div>'+
        '<p style="margin:.6em 0 .28em">'+e(blurNote)+' '+e(rounding)+' '+e(vNote)+'</p></div>';
    }
    const html='<div style="font:inherit;color:#244956"><strong>两张画面对照</strong>'+ (panel||helper) +
      '<p style="margin:.4em 0;color:#345862">只比较几何光线，不是亮度或曝光测量。</p></div>';
    if (host.innerHTML!==html) host.innerHTML=html;
    return true;
  }
  return Object.freeze({model,blurReading,projectionKey,caption,diagramMarkup,renderDiagram,aperturePair,render,geometry:Object.freeze({LENS,AXIS,SCALE,SENSOR_HALF})});
});
