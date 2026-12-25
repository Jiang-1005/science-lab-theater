/* Read the DoubleSlitCore profile and observations, never generate a second optical model. */
(function(root,make){
  'use strict';
  function getCore(){
    if(root.DoubleSlitCore)return root.DoubleSlitCore;
    if(typeof module==='object'&&module.exports){
      for(const fn of ['./double-slit-core.js']){
        try{return require(fn);}catch(err){if(err.code!=='MODULE_NOT_FOUND')throw err;}
      }
    }
    return null;
  }
  const api=make(getCore);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DoubleSlitEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(getCore){
  'use strict';
  const W=360,H=227,X=24,DX=312,Y=47,SCREEN_H=84,MIN=-15,MAX=15;
  const WATERMARK='#213d47',TRACK='#506970',NATIVE={'450':'#b5dff6','532':'#ccefb9','600':'#ffe6ab','650':'#fbd1b8'};
  const ESC=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const inRange=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
  const px=x=>X+DX*(x-MIN)/(MAX-MIN);
  const textMm=x=>(Object.is(x,-0)||x===0?'0':String(Number(x.toFixed(2))).replace('-','−'))+' mm';
  const exactRe=/^\d{1,16}(?:[./]\d{1,16})?$/;
  const own=Object.hasOwn, ids=new WeakMap(),prev=new WeakMap(),simplified=new WeakMap();
  let serial=0;
  const states=new Set(['ok','no-fringes','off-peak','same-peak','wrong-intervals','invalid-order','crossed','coincident','overlap','reversed']);
  function recordOf(q){return q?.record?(q.ok===true&&q.eligible!==false?q.record:null):q;}
  const one=n=>Number(n.toFixed(1)), three=n=>Number(n.toFixed(3)), coord=n=>Number(n.toFixed(5));
  function cycle(q){
    const points=q.profile;
    if(simplified.has(points))return simplified.get(points);
    // The Core says the model has no diffraction envelope and supplies its spacing.
    // A single repeated native paint cycle is smaller than laying 601 screen stops
    // into the DOM. Every sample, including the zero-centered one, is looked up
    // from the genuine solved Core, not independently assigned a cosine.
    const d=q.spacingMm,core=getCore();
    if(!inRange(d,.6,5)||typeof core?.intensityAt!=='function')return null;
    const stops=[];
    for(let i=0;i<=64;i++){
      const x=(i/64-.5)*d,n=core.intensityAt(q,x);
      if(!inRange(n,0,1))return null;
      stops.push({x,offset:i/64,opacity:three(n)});
    }
    const result={stops,center:px(0),period:DX*d/(MAX-MIN)};
    simplified.set(points,result);
    return result;
  }
  function read(q,visual){
    const p=q?.params,m=q?.measurement;
    if(q?.ok!==true||!p||!m||!own(NATIVE,p.wavelengthNm)||!Number.isFinite(p.screenDistanceM)||!Number.isFinite(p.slitGapMm)
      ||!Number.isInteger(p.intervals)||!inRange(p.intervals,1,12)||!inRange(p.leftMm,MIN,MAX)||!inRange(p.rightMm,MIN,MAX)
      ||!states.has(m.reason)||typeof m.reliable!=='boolean'||m.reliable!==(m.reason==='ok'))return null;
    if(!m.left||!m.right||m.left.xMm!==p.leftMm||m.right.xMm!==p.rightMm
      ||typeof m.left.onPeak!=='boolean'||typeof m.right.onPeak!=='boolean')return null;
    const blocked=q.filter?.percent===0;
    if(blocked!==(m.reason==='no-fringes')||(blocked&&
      (q.spacingMm!==null||q.peaks?.length!==0||m.estimateNm!==null||m.left.onPeak||m.right.onPeak)))return null;
    const together=m.left.onPeak&&m.right.onPeak;
    if(together&&(!Number.isInteger(m.actualIntervals)||m.actualIntervals<0||m.actualPeakCount!==m.actualIntervals+1))return null;
    if(m.reliable&&(!together||m.actualIntervals!==p.intervals||!Number.isFinite(m.separationMm)
      ||m.separationMm<=0||!Number.isFinite(m.estimateNm)||m.estimateNm<=0
      ||typeof m.estimateNmExact!=='string'||!exactRe.test(m.estimateNmExact)))return null;
    const separation=Number.isFinite(m.separationMm)&&m.separationMm>0?m.separationMm:null;
    const nm=m.reliable?one(m.estimateNm):null;
    const exactNm=m.reliable?m.estimateNmExact:null;
    const approx=m.reliable&&m.estimateNm!==nm;
    const out={
      wavelength:p.wavelengthNm,screenDistance:p.screenDistanceM,slitGap:p.slitGapMm,filterPercent:q.filter?.percent??100,blocked,
      left:p.leftMm,right:p.rightMm,reason:m.reason,reliable:m.reliable,
      leftPeak:m.left.onPeak,rightPeak:m.right.onPeak,
      separation,inputIntervals:p.intervals,actualIntervals:together?m.actualIntervals:null,actualPeakCount:together?m.actualPeakCount:null,
      readout:nm===null?null:{nm,exactNm,approx}
    };
    if(visual){
      if(!Array.isArray(q.profile)||q.profile.length!==601||q.profile.some((v,i)=>
        !v||!inRange(v.intensity,0,1)||!inRange(v.xMm,MIN,MAX)||Math.abs(v.xMm-(MIN+i*.05))>1e-8)
        ||q.profile[0].xMm!==MIN||q.profile[600].xMm!==MAX)return null;
      const single=blocked&&q.model?.intensity==='single-slit-fraunhofer'&&q.diffraction?.normalization==='single-slit-peak';
      if(blocked&&!single&&q.profile.some(v=>v.intensity!==.25))return null;
      const paint=single?{single:true,stops:q.profile.filter((_,i)=>i%2===0)
        .map(v=>({offset:(v.xMm-MIN)/(MAX-MIN),opacity:three(v.intensity)}))}:
        blocked?{uniform:q.profile[0].intensity,stops:[]}:cycle(q);
      if(!paint)return null;
      Object.assign(out,paint,{tint:NATIVE[p.wavelengthNm]});
      out.key=[p.wavelengthNm,p.screenDistanceM,p.slitGapMm,q.filter?.percent??100,q.diffraction?.widthMm??0,p.leftMm,p.rightMm,m.reason].join('|');
    }
    return out;
  }
  function model(args={}){
    const current=read(args?.solution,true);
    if(!current)return {ok:false};
    const history=Array.isArray(args.records)?args.records.map(v=>read(recordOf(v),false)).filter(x=>x?.reliable):[];
    return {ok:true,...current,records:history,showResult:args?.showResult!==false};
  }
  function grad(id,c1,c2){return '<linearGradient id="'+id+'" x2="0%" y2="100%"><stop stop-color="'+c1+'"/><stop offset="1" stop-color="'+c2+'"/></linearGradient>';}
  function screw(x,y){
    return '<g transform="translate('+x+' '+y+')"><circle r="3.5" fill="#c6d5d7" stroke="#5c797d" stroke-width=".75"/><path d="M-1.8 1.2l3.6-2.4" stroke="#637c81" stroke-width=".9"/></g>';
  }
  function cursor(mark,x){
    const a=mark==='a',Xx=three(px(x));
    // Stubs at both ends leave the central stripe band readable, including when A/B nearly coincide.
    const path=a?'M0 29V69':'M0 113V141m0 26v11';
    return '<g data-double-slit-cursor="'+mark+'" data-mm="'+x+'" transform="translate('+Xx+' 0)">'
      +'<path d="'+path+'" fill="none" stroke="#0d282e" stroke-width="3.7"'+(a?'':' stroke-dasharray="4 3"')+'/>'
      +'<path data-double-slit-cursor-line="'+mark+'" d="'+path+'" fill="none" stroke="#fffefa" stroke-width="1.9"'+(a?'':' stroke-dasharray="4 3"')+'/>'
      +(a?'<circle cy="29" r="8" fill="#fdfefa" stroke="#264850" stroke-width="1.5"/><text y="32.7" text-anchor="middle" font-size="10.8" font-weight="800">A</text>':
      '<path d="M0 169l9 9-9 9-9-9z" fill="#fffef8" stroke="#264850" stroke-width="1.5"/><text y="181.6" text-anchor="middle" font-size="10.8" font-weight="800">B</text>')
      +'</g>';
  }
  const label=m=>'模型屏上的相对亮度。屏面刻度从负15到正15毫米，零在正中。A实线 '+textMm(m.left)
    +'，B虚线 '+textMm(m.right)+(m.single?'。仅余一缝，显示相对这条缝中央峰值的衍射亮度；不能用双缝法估读波长。':m.blocked?'。挡住一缝，无双缝条纹；不能估读波长。':'。用两支游标对准两道亮纹。')
    +'亮度画面颜色仅作示意。';
  function diagram(m,p='slit-proof'){
    if(!m?.ok||!/^[-\w]+$/.test(p))return '';
    const envelope=m.single?'<linearGradient id="'+p+'-single" gradientUnits="userSpaceOnUse" x1="'+X
      +'" x2="'+(X+DX)+'" y1="0" y2="0" color-interpolation="sRGB">'
      +m.stops.map(s=>'<stop offset="'+coord(s.offset)+'" stop-opacity="'+s.opacity+'" stop-color="'+m.tint+'"/>').join('')+'</linearGradient>':'';
    const fringe=m.blocked?'':'<linearGradient id="'+p+'-stripe" gradientUnits="userSpaceOnUse" spreadMethod="repeat" x1="'+coord(m.center-m.period/2)
      +'" x2="'+coord(m.center+m.period/2)+'" y1="0" y2="0" color-interpolation="sRGB">'
      +m.stops.map(s=>'<stop offset="'+coord(s.offset)+'" stop-opacity="'+s.opacity+'" stop-color="'+m.tint+'"/>').join('')+'</linearGradient>';
    const ticks=Array.from({length:31},(_,i)=>{
      const k=i-15,x=three(px(k)),major=k%5===0,center=k===0;
      return '<path d="M'+x+' 140v'+(center?13:major?10:5)+'" stroke-width="'+(center?2:major?1.25:.75)+'"'+
        (major?' data-mm="'+k+'"':'')+'/>';
    }).join('');
    const labels=[-15,-10,-5,0,5,10,15].map(k=>'<text data-double-slit-scale="'+k+'" x="'+three(px(k))+'" y="164" text-anchor="middle" font-size="12.6" font-weight="'+(k===0?'800':'680')+'">'+
      (k<0?'−'+Math.abs(k):k>0?'+'+k:'0')+'</text>').join('');
    return '<title>'+ESC(label(m))+'</title><defs>'
      +grad(p+'-bg','#fbfffc','#edf5f2')+grad(p+'-alloy','#ecf4f3','#a7bcbc')
      +grad(p+'-mount','#b4cac7','#729395')+grad(p+'-shroud','#729095','#445f67')+fringe+envelope+'</defs>'
      +'<rect width="360" height="227" rx="13" fill="url(#'+p+'-bg)"/>'
      +'<g font-family="Noto Sans CJK SC, system-ui, sans-serif" style="font-variant-numeric:tabular-nums" fill="'+WATERMARK+'">'
      +'<path d="M44 184h272l22 10H22Z" fill="#d1e1dc" stroke="#9db7b3"/><path d="M22 194h316v8H22Z" fill="url(#'+p+'-mount)"/>'
      +'<path d="M54 167h18v25H54zm234 0h18v25h-18z" fill="url(#'+p+'-shroud)" stroke="#51707a"/>'
      +'<path d="M17 42L28 34h298l15 8v107l-9 7H27l-10-8z" fill="url(#'+p+'-shroud)" stroke="#536f76" stroke-width="1.5"/>'
      +'<rect x="16" y="39" width="328" height="101" rx="6" fill="url(#'+p+'-alloy)" stroke="#618084" stroke-width="1.25"/>'
      +'<path d="M20 43h319" stroke="#fffefa" stroke-width="1.1"/>'
      +'<rect x="22" y="45" width="316" height="88" rx="1.8" fill="#1b3238" stroke="#49666f" stroke-width="1.1"/>'
      +'<rect x="'+X+'" y="'+Y+'" width="'+DX+'" height="'+SCREEN_H+'" fill="#0d1519" data-double-slit-screen-base="true"/>'
      +'<rect data-double-slit-screen="intensity" x="'+X+'" y="'+Y+'" width="'+DX+'" height="'+SCREEN_H+'" '+
       (m.single?'data-single-slit-diffraction="true" fill="url(#'+p+'-single)"':m.blocked?'data-single-slit-blocked="true" fill="'+m.tint+'" opacity="'+m.uniform+'"':'fill="url(#'+p+'-stripe)"')+'/>'
      +'<path d="M24 47h312m-312 84h312" stroke="#a6bfc1" stroke-width=".75" opacity=".66"/>'
      +'<rect x="18" y="136" width="324" height="32" rx="3" fill="#f7faf5" stroke="#80999c" stroke-width="1.15"/>'
      +'<path d="M24 140h312" stroke="'+TRACK+'" stroke-width="1"/>'
      +'<g data-double-slit-ruler="mm" fill="none" stroke="#38565c">'+ticks+'</g>'
      +screw(21,43)+screw(339,43)+screw(21,134)+screw(339,134)
      +cursor('a',m.left)+cursor('b',m.right)+labels
      +'<text x="26" y="218" font-size="13.5" font-weight="720" data-double-slit-position="a">A '+ESC(textMm(m.left))+'</text>'
      +'<text x="180" y="218" text-anchor="middle" font-size="12.3" font-weight="620">屏面毫米尺</text>'
      +'<text x="334" y="218" text-anchor="end" font-size="13.5" font-weight="720" data-double-slit-position="b">B '+ESC(textMm(m.right))+'</text></g>';
  }
  function set(e,a){for(const k of Object.keys(a))e.setAttribute(k,a[k]);}
  function renderDiagram(svg,args={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const m=model({solution:args?.solution}),key=m.ok?m.key+':'+m.stops.map(t=>t.opacity).join(','):'invalid';
    if(!ids.has(svg))ids.set(svg,'double-slit-e-'+ ++serial);
    if(prev.get(svg)===key)return m.ok;
    prev.set(svg,key);
    set(svg,{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':m.ok?label(m):'暂不能读取当前模型屏面。','data-double-slit-diagram':m.ok?'ready':'invalid'});
    svg.innerHTML=m.ok?diagram(m,ids.get(svg)):'<title>暂无当前模型读数</title><rect width="360" height="227" rx="14" fill="#eff7f1"/><text x="180" y="117" text-anchor="middle" font-size="18" fill="#284750">暂无当前模型读数</text>';
    return m.ok;
  }
  function nmText(m){return (m.readout.approx?'约 ':'')+m.readout.nm+' nm';}
  function judgment(m){
    if(!m.showResult)return '<p data-double-slit-current="pending">先用卡标圈出两道亮纹，再核对。</p>';
    const fact=m.actualPeakCount===null?'':'两端都计，共 '+m.actualPeakCount+' 道亮纹，<strong>'+m.actualIntervals+' 个间隔</strong>。';
    const where=m.leftPeak?'B':m.rightPeak?'A':'A、B';
    let s;
    switch(m.reason){
      case 'no-fringes':
        s=m.single?'这是单缝衍射，不可用双缝条纹间距估读波长。':'挡住一缝，模型不再有双缝条纹，不能估读波长。';break;
      case 'ok':
        s='<strong>模型测得 '+ESC(nmText(m))+'</strong>。标距 '+ESC(textMm(m.separation))+'。'+fact;break;
      case 'off-peak':
        s=where+' 未对准亮纹。本次不作为波长记录。';break;
      case 'same-peak':
        s='A、B 落在同一道亮纹，没有可测的间隔。';break;
      case 'wrong-intervals':
        s=fact+'你填了 '+m.inputIntervals+' 个间隔，本次不作为波长记录。';break;
      default:s='A 标须在 B 标左边。本次无可用标距。';
    }
    return '<p data-double-slit-current="'+m.reason+'">'+s+'</p>';
  }
  function logs(m){
    if(!m.records.length)return '<p data-double-slit-empty="true">还没有合格手记。</p>';
    return '<table style="width:100%;table-layout:fixed;text-align:left;font-variant-numeric:tabular-nums"><caption style="text-align:left">已存 '+m.records.length+' 次有效模型测量</caption>'
      +'<thead><tr><th scope="col" style="width:36%">设定</th><th scope="col" style="width:37%">标距／间隔数</th><th scope="col" style="width:27%">测得波长</th></tr></thead><tbody>'
      +m.records.map((q,i)=>'<tr data-double-slit-record="'+(i+1)+'"><th scope="row">L '+ESC(q.screenDistance)+' m<br>d '+ESC(q.slitGap)+' mm<br><small>光源 '+q.wavelength+' nm'+(q.filterPercent<100?' · 减光 '+q.filterPercent+'%':'')+'</small></th>'
        +'<td>'+ESC(textMm(q.separation))+'／'+q.actualIntervals+'<br><small>A '+ESC(textMm(q.left))+'<br>B '+ESC(textMm(q.right))+'</small></td>'
        +'<td data-double-slit-record-exact="'+ESC(q.readout.exactNm)+'">'+ESC(nmText(q))+'</td></tr>').join('')+'</tbody></table>';
  }
  function render(host,args={}){
    if(!host||typeof host.setAttribute!=='function')return false;
    const m=model(args);
    set(host,{'data-double-slit-evidence':m.ok?m.showResult?m.reason:'awaiting':'invalid'});
    host.innerHTML=m.ok?judgment(m)+logs(m):'<p>暂不能读取当前模型。</p>';
    return m.ok;
  }
  return Object.freeze({model,diagram,renderDiagram,render});
});
