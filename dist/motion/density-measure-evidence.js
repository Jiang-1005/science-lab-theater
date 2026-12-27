/* Recorded evidence for dry mass and virtual displacement; not a real apparatus procedure. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DensityMeasureEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=Object.freeze, own=(o,k)=>!!o&&Object.hasOwn(o,k), MAX_RECORDS=16;
  const G=f({w:366,h:136,l:54,r:342,y1:60,y2:95});
  const NAMES=f({mass:'干样质量',initial:'初水读数',final:'全浸末读'});
  const CODE=f({
    overflow:'这一动作会超出量筒量程，没有产生新读数。先在虚拟设置里换大量程或减少初水。',
    'partial-immersion':'只浸入一部分，差值不是整块体积。这一步不登记为全浸末读。',
    'dry-first':'先登记干样质量，不用水中的秤读数补这一步。',
    'mass-first':'先登记干样质量，再登记初水。',
    'baseline-first':'先登记没有浸入物体时的初水，再做浸没。',
    'weigh-first':'先登记干样质量，再继续。',
    'initial-first':'先登记初水，保持同一量筒和样品。',
    'not-dry':'只有未入水的样品才可登记干样质量。',
    'sample-wet':'不能把浸水时的读数登记为干样质量。',
    'already-weighed':'这一轮已有干样质量记录。',
    'already-recorded-baseline':'这一轮已有未浸样的初水记录。',
    'baseline-not-empty-of-sample':'初水液面不能包含样品排开的体积。',
    'immersion-required':'还没有完全浸没，不能登记全浸末读。',
    'incomplete-measurement':'三份同轮读数还没有登记齐，先完成取证。',
    'invalid-volume-answer':'请填写非负且在量筒范围内的体积数。',
    'final-is-not-displaced':'末读包含原来的水量，不能直接当作样品体积。',
    'incorrect-volume':'再对照同一轮初读与末读，看看水面读数增加了多少。',
    'already-recorded':'这一读数已经登记；要做新的请开启另一轮。',
    'trial-complete':'这一轮已完成，改条件请开启另一轮。'
  });
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=v=>typeof v==='number'&&Number.isFinite(v);
  function rational(raw){
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    const text=String(raw);
    if(text.length>826)return null;
    const frac=/^([+-]?\d{1,410})\/(\d{1,410})$/.exec(text);
    if(frac){const d=BigInt(frac[2]);return d>0n?f({n:BigInt(frac[1]),d,text}):null;}
    const m=/^([+-]?)(?:(\d{1,145})(?:\.(\d{0,145}))?|\.(\d{1,145}))(?:e([+-]?\d{1,3}))?$/i.exec(text);
    if(!m)return null;
    const dec=m[3]??m[4]??'',scale=dec.length-Number(m[5]??0);
    if(Math.abs(scale)>250)return null;
    let n=BigInt((m[2]??'')+dec)*(m[1]==='-'?-1n:1n);
    let d=1n;if(scale>=0)d=10n**BigInt(scale);else n*=10n**BigInt(-scale);
    return f({n,d,text});
  }
  const cmp=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  const ZERO=f({n:0n,d:1n,text:'0'});
  const diff=(a,b)=>f({n:a.n*b.d-b.n*a.d,d:a.d*b.d});
  function estimate(r){
    if(r.n===0n)return 0;
    const left=String(r.n<0n?-r.n:r.n),right=String(r.d),a=left.slice(0,16),b=right.slice(0,16);
    return Number(a)/Number(b)*10**(left.length-a.length-right.length+b.length)*(r.n<0n?-1:1);
  }
  function view(v,source){
    const r=rational(source??v);
    if(!r||!num(v)||r.n<0n||r.n===0n&&v!==0||r.n>0n&&v<=0)return null;
    const x=estimate(r);
    return Math.abs(x-v)<=Math.max(Math.abs(x),Math.abs(v))*3e-12?f({v,exact:r}):null;
  }
  const numericField=(source,id)=>source?.[id]??null;
  const first=(o,keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return null;};
  function recorded(source,trial){
    if(source===null||source===undefined)return null;
    if(typeof source!=='object'||source.trial!==trial)return false;
    return view(source.value,source.exact)||false;
  }
  function inspect(q){
    if(!q||q.ok!==true||!q.params||!q.records||
      !(typeof q.trial==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(q.trial)||Number.isSafeInteger(q.trial)&&q.trial>=0))return null;
    const trial=q.trial,capacity=first(q.params,['capacity','cylinderCapacity','capacityMl']),graduationMl=q.graduationMl;
    if((capacity!==200&&capacity!==250)||!Number.isInteger(graduationMl)||graduationMl<1||capacity%graduationMl!==0)return null;
    if(q.vessel!==undefined&&(q.vessel!=='wide'||capacity!==250))return null;
    const wide=q.vessel==='wide';
    const mark={};
    for(const key of Object.keys(NAMES)){
      const p=recorded(q.records[key],trial);
      if(p===false)return null;mark[key]=p;
    }
    if(mark.initial&&!mark.mass||mark.final&&!mark.initial||mark.mass&&mark.mass.v<=0||
      mark.initial&&(mark.initial.v<=0||mark.initial.v>capacity))return null;
    const liveVolume=view(q.cylinderReading,q.cylinderReadingExact),immersion=view(q.immersion,q.immersionExact);
    const fullNumber=q.immersionUnit==='fraction'?1:100;
    if(!liveVolume||!immersion||immersion.exact.n>BigInt(fullNumber)*immersion.exact.d||liveVolume.exact.n>BigInt(capacity)*liveVolume.exact.d)return null;
    const inWater=immersion.exact.n>0n,full=immersion.exact.n===BigInt(fullNumber)*immersion.exact.d;
    if(!mark.initial&&inWater)return null;
    const shiftRaw=numericField(q,'displacedVolume');
    const derived=mark.initial?diff(liveVolume.exact,mark.initial.exact):null;
    const shift=num(shiftRaw)&&derived&&derived.n>=0n?
      view(shiftRaw,q.displacedVolumeExact??formatFraction(derived)):null;
    if(mark.initial&&(!shift||cmp(shift.exact,derived)!==0))return null;
    if(mark.final&&(!full||cmp(mark.final.exact,liveVolume.exact)!==0||cmp(mark.final.exact,mark.initial.exact)<=0))return null;
    let result=null;
    if(q.measurement!=null){
      if(!mark.final||q.measurement.trial!==trial)return null;
      const m=q.measurement;
      const measuredVol=view(m.volume,m.volumeExact??formatFraction(diff(mark.final.exact,mark.initial.exact)));
      const rho=view(m.density,m.densityExact);
      if(!measuredVol||!rho||measuredVol.exact.n===0n||rho.exact.n===0n||
        cmp(measuredVol.exact,diff(mark.final.exact,mark.initial.exact))!==0||
        rho.exact.n*measuredVol.exact.n*mark.mass.exact.d!==mark.mass.exact.n*rho.exact.d*measuredVol.exact.d||
        !num(m.mass)||!num(m.initial)||!num(m.final)||m.mass!==mark.mass.v||m.initial!==mark.initial.v||m.final!==mark.final.v)return null;
      result=f({volume:measuredVol,density:rho});
    }
    const configKey=['mass','volume','water','capacity'].map(k=>String(q.paramsExact?.[k]??q.params[k]??'')).join('|')+(wide?'|wide':'');
    const records=f(mark);
    const label=q.canWeigh===true?'等待称干样':q.canRecordInitial===true?'等待登记初水':
      result?'本轮三份记录已齐':full?'已全浸，待存末读':'等待同一量筒末读';
    return f({ok:true,trial,capacity,graduationMl,records,liveVolume,immersion,inWater,full,fullNumber,shift,result,configKey,label,...(wide?{vessel:'wide'}:{})});
  }
  function formatFraction(r){return r.n.toString()+'/'+r.d.toString();}
  const journal=new WeakSet();
  function rejection(q,raw){
    if(!raw||raw.ok!==false||typeof raw.code!=='string'||!raw.code||
      (raw.trial!==undefined&&raw.trial!==q.trial)||(raw.state?.trial!==undefined&&raw.state.trial!==q.trial))return null;
    if(!own(CODE,raw.code))return null;
    return f({code:raw.code,message:CODE[raw.code]});
  }
  function paper(q,opts){
    if(opts.showTransfer!==true)return null;
    const p=opts.transferPrediction;
    const known=p==='difference'||p==='final'||p==='partial';
    return f({revealed:opts.transferChecked===true&&known,correct:opts.transferChecked===true&&known?p==='difference':null});
  }
  function model(opts={}){
    if(!opts||typeof opts!=='object')return f({ok:false});
    const q=inspect(opts.solution??opts.result);
    if(!q)return f({ok:false});
    const observations=Array.isArray(opts.records)?opts.records.filter(x=>x&&journal.has(x)).slice(0,MAX_RECORDS):[];
    return f({...q,rejection:rejection(q,opts.rejection??opts.lastRejection),transfer:paper(q,opts),observations:f(observations),
      showResult:opts.showResult!==false,showMethod:opts.showMethod===true});
  }
  // The scale rounds positive ties upward. Use the recorded rational,
  // not Number.toFixed on the nearest binary value, for the ledger too.
  function nearest(r,precision){
    const scale=10n**BigInt(precision);
    return Number((2n*r.n*scale+r.d)/(2n*r.d))/Number(scale);
  }
  const at=(r,unit,precision=3)=>{
    if(!r)return '未记录';
    if(r.v>0&&r.v<10**(-precision))return '＜'+String(10**(-precision))+' '+unit;
    const text=nearest(r.exact,precision);
    const check=rational(text);
    return (cmp(r.exact,check)!==0?'约 ':'')+String(text)+' '+unit;
  };
  // Recorded volumes are virtual model readings, not marks rounded by a physical instrument.
  // Keep common readings directly subtractable; offer a separate exact number for long tails.
  function volumeText(r,unit,capacity){
    if(!r)return {text:'未记录',detail:''};
    const exact=r.exact.text+' '+unit;
    if(/^\d+(?:\.\d{1,6})?$/.test(r.exact.text))return {text:exact,detail:''};
    const nearCapacity=capacity!=null&&nearest(r.exact,3)===capacity&&cmp(r.exact,rational(capacity))<0;
    return {text:nearCapacity?'略低于 '+capacity+' mL':at(r,unit),detail:exact};
  }
  const volumeReading=(value,exact,capacity)=>volumeText(view(value,exact),'mL',capacity);
  const measuredVolumeReading=(value,exact)=>volumeText(view(value,exact),'cm³');
  const massReading=(value,exact)=>at(view(value,exact),'g');
  const densityReading=(value,exact)=>at(view(value,exact),'g/cm³');
  const waterRead=(r,q)=>volumeText(r,'mL',q.capacity).text;
  const exactText=r=>r.detail||r.text;
  const exactWater=(r,q)=>exactText(volumeText(r,'mL',q.capacity));
  const exactVolume=r=>exactText(volumeText(r,'cm³'));
  const axisX=(q,v)=>Number((G.l+(G.r-G.l)*v/q.capacity).toFixed(7));
  const scaleText=q=>q.vessel==='wide'?'250 mL 宽筒 · 体积尺，每小格 '+q.graduationMl+' mL':q.capacity+' mL 量筒，同一刻度 · 每小格 '+q.graduationMl+' mL';
  function current(q){
    if(!q.records.initial||!q.inWater)return null;
    return q.records.final??q.liveVolume;
  }
  const diagramLabel=(q,now=current(q))=>(q.vessel==='wide'?'宽筒毫升尺（非高度图）。初读 ':'同一量筒毫升尺。初读 ')+exactWater(q.records.initial,q)+'；'+(q.records.final?'已登记末读 ':'当前观察 ')+exactWater(now,q);
  function diagram(q,now=current(q)){
    const ticks=Array.from({length:q.capacity/50+1},(_,i)=>i*50).map(v=>{
      const x=axisX(q,v);
      return '<path d="M'+x+' 37V106" stroke="#d6e9eb"/><text x="'+x+'" y="121" text-anchor="middle" font-size="12" fill="#496675">'+v+'</text>';
    }).join('');
    const divisions=Array.from({length:q.capacity/q.graduationMl+1},(_,i)=>{
      const ml=i*q.graduationMl,size=ml%50===0?5:ml%10===0?4:3;
      return '<path data-density-measure-graduation="'+ml+'" d="M'+ml+' '+(G.y1-size)+'v'+(size+2)+' M'+ml+' '+(G.y2-size)+'v'+(size+2)+'"/>';
    }).join('');
    const base=q.records.initial;
    const xLive=now?axisX(q,now.v):G.l;
    return '<svg data-density-measure-scale="true" viewBox="0 0 '+G.w+' '+G.h+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(diagramLabel(q,now))+'">'+
      '<rect x="0" y="0" width="'+G.w+'" height="'+G.h+'" rx="12" fill="#f6fbfb"/><g font-family="system-ui,-apple-system,Microsoft YaHei,sans-serif">'+
      '<text x="12" y="23" font-size="12" fill="#2e5969">'+scaleText(q)+'</text>'+ticks+
      '<text x="16" y="64" font-size="12" fill="#416072">初读</text><text x="16" y="99" font-size="12" fill="#416072">'+(q.records.final?'末读':'观察')+'</text>'+
      '<path d="M'+G.l+' '+G.y1+'H'+G.r+' M'+G.l+' '+G.y2+'H'+G.r+'" stroke="#a3bac4" fill="none"/>'+
      '<g aria-hidden="true" stroke="#789ca9" transform="translate('+G.l+' 0) scale('+((G.r-G.l)/q.capacity)+' 1)">'+divisions+'</g>'+
      (base?'<g data-density-measure-axis-mark="initial" data-value="'+esc(base.exact.text)+'"><path d="M'+axisX(q,base.v)+' 40V'+G.y1+
      '" stroke="#316783" stroke-dasharray="3 2"/><circle cx="'+axisX(q,base.v)+'" cy="'+G.y1+'" r="5" fill="#fff" stroke="#316783" stroke-width="2"/></g>':'')+
      (now?'<g data-density-measure-axis-mark="'+(q.records.final?'final':'live')+'" data-value="'+esc(now.exact.text)+'" transform="translate('+xLive+' 0)">'+
      '<path d="M0 74V'+G.y2+'" stroke="#9b5129" '+(q.records.final?'':'stroke-dasharray="3 2"')+'/>'+
      '<path d="M0 '+(G.y2-6)+'l6 6-6 6-6-6Z" fill="'+(q.records.final?'#9b5129':'#fffdf7')+'" stroke="#9b5129" stroke-width="1.65"/></g>':'')+
      '</g></svg>';
  }
  function liveScale(solution){
    const q=inspect(solution);
    return q?diagram(q,q.records.final??q.liveVolume):'';
  }
  const stageOrder=f(['mass','initial','final']);
  function cards(q){
    return '<ol class="dm-e-steps" aria-label="同一轮的三份正式记录">'+stageOrder.map((id,i)=>{
      const r=q.records[id],display=id==='mass'?{text:at(r,'g'),detail:''}:volumeText(r,'mL',q.capacity);
      return '<li data-density-measure-slot="'+id+'" data-saved="'+!!r+'"><span class="dm-e-stage-n">'+(i+1)+'</span>'+
        '<span class="dm-e-card-name">'+NAMES[id]+'</span><strong'+(r?' data-value="'+esc(r.exact.text)+'"':'')+'>'+esc(display.text)+'</strong>'+
        (display.detail?'<small class="dm-e-note">精确：'+esc(display.detail)+'</small>':'')+'</li>';
    }).join('')+'</ol>';
  }
  function intervalText(q){
    if(!current(q))return '尚未有可比较的入水观察。';
    if(q.records.final)return '正式末读已登记。';
    if(q.full&&!q.showResult)return '全浸的当前液面读数：'+waterRead(q.liveVolume,q)+'。';
    const [live,base,shift]=[q.liveVolume,q.records.initial,q.shift].map(r=>volumeText(r,'mL',q.capacity));
    if([live,base,shift].some(x=>x.detail))return '当前 '+live.text+'；初读 '+base.text+'；排液差 '+shift.text+'。';
    return live.text+' − '+base.text+' = '+shift.text;
  }
  function intervalHint(q){
    if(q.records.final)return q.showResult?'全浸记录与初读来自同一轮。':'先用同一轮的初读和末读计算样品体积。';
    if(!current(q))return '样品入水后才读液面差，不能用末读数直接当体积。';
    return q.full?'已完全浸没，先登记正式末读，再计算体积与密度。':'只得到排液差；这个差值只对应已浸入部分，不是整块体积。';
  }
  function volumeAnswer(q){
    if(!q.result||!q.showResult)return '';
    const v=q.result;
    return '<div class="dm-e-result" data-density-measure-result="true" role="status"><strong>三份记录支持整块样品的结果</strong>'+
      '<p>体积：'+esc(exactWater(q.records.final,q))+' − '+esc(exactWater(q.records.initial,q))+' = <b data-density-volume="'+
      esc(v.volume.exact.text)+'">'+esc(exactVolume(v.volume))+'</b>。</p>'+
      '<p>密度：'+esc(q.records.mass.exact.text+' g')+' ÷ '+esc(exactVolume(v.volume))+' = <b data-density-result="'+
      esc(v.density.exact.text)+'">'+esc(at(v.density,'g/cm³'))+'</b>。</p>'+
      '<p class="dm-e-note">同一轮全浸、未超量程，1 mL 等于 1 cm³。</p></div>';
  }
  const method='<p class="dm-e-note dm-e-method">只在本模型中比较不吸水、不溶、无泡的固体；支架固定，忽略它的排液。'+
    '量筒刻度是体积，不是液面高度。<br><a href="https://openstax.org/books/university-physics-volume-1/pages/14-4-archimedes-principle-and-buoyancy" target="_blank" rel="noopener noreferrer">浸没体积与排开体积</a> · '+
    '<a href="https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html" target="_blank" rel="noopener noreferrer">初中物理实验目录第 12 项（这里只做固体）</a></p>';
  function paperMarkup(q){
    if(!q.transfer?.revealed)return '';
    const p=q.transfer;
    return '<section class="dm-e-transfer" data-density-transfer aria-label="独立纸题反馈"><strong>纸题核对</strong>'+
      '<p data-density-transfer-answer data-correct="'+p.correct+'">'+(p.correct?'方向正确。':'再区分读数和读数的差。')+
       ' 75 − 55 = 20 mL，也就是 20 cm³。换更粗的量筒，同一块全浸排液体积不变，变的是液面上升的高度。</p></section>';
  }
  function recordText(q,allowResult){
    const {mass,initial,final}=q.records;
    const data=[
      mass?'干样 '+mass.exact.text+' g':null,
      initial?'初读 '+exactWater(initial,q):null,
      final?'末读 '+exactWater(final,q):q.inWater?'观察液面 '+exactWater(q.liveVolume,q)+
        (!q.full||allowResult?'，排液差 '+at(q.shift,'mL'):''):null
    ].filter(Boolean).join(' · ');
    return data+(q.result?(allowResult?'；整块 '+exactVolume(q.result.volume)+'、密度 '+at(q.result.density,'g/cm³')+'。':'；三份读数已登记。'):
      q.inWater&&!q.full?'；只记入水一部分，不作整块结果。':q.inWater?'；末读尚未正式登记。':'。');
  }
  function history(q){
    return '<section class="dm-e-history" aria-label="手动取证记录"><strong>我的取证</strong>'+
      (q.observations.length?'<ol>'+q.observations.map((r,i)=>'<li data-density-measure-record="'+(i+1)+'" data-trial="'+r.snap.trial+'"><b>'+
        (r.snap.trial===q.trial?'本轮 · 第':'第')+esc(r.snap.trial)+'轮 · '+r.snap.capacity+(r.snap.vessel==='wide'?' mL 宽筒':' mL 量筒')+'</b><br>'+esc(recordText(r.snap,q.showResult||r.snap.trial!==q.trial))+'</li>').join('')+'</ol>':
        '<p class="dm-e-note">还没有手动记录。</p>')+'</section>';
  }
  const CSS='<style>'+
    '[data-density-measure-evidence]{min-width:0;overflow-wrap:anywhere;color:#224355;line-height:1.44}'+
    '[data-density-measure-evidence] p{margin:.25rem 0}'+
    '[data-density-measure-evidence] .dm-e-title{display:flex;justify-content:space-between;gap:.24rem .63rem;align-items:baseline;flex-wrap:wrap;color:#1d485b}'+
    '[data-density-measure-evidence] .dm-e-title small{font-size:.82rem;color:#3c6170}'+
    '[data-density-measure-evidence] .dm-e-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));list-style:none;margin:.39rem 0;gap:.28rem;padding:0}'+
    '[data-density-measure-evidence] .dm-e-steps li{display:flex;flex-direction:column;gap:.12rem;padding:.34rem .37rem;min-width:0;border:1px solid #d8e7ea;border-radius:8px;background:#f6f9fb}'+
    '[data-density-measure-evidence] .dm-e-steps li[data-saved="true"]{background:#edf8f6;border-color:#b8dcd5}'+
    '[data-density-measure-evidence] .dm-e-stage-n{font-size:.74rem;font-weight:800;color:#266b71}'+
    '[data-density-measure-evidence] .dm-e-card-name{font-size:.77rem;color:#416273}'+
    '[data-density-measure-evidence] .dm-e-steps strong{font-size:1rem;font-variant-numeric:tabular-nums}'+
    '[data-density-measure-evidence] svg{display:block;width:100%;max-width:580px;height:auto}'+
    '[data-density-measure-evidence] .dm-e-note{font-size:.8rem;color:#426371}'+
    '[data-density-measure-evidence] .dm-e-open,[data-density-measure-evidence] .dm-e-result{margin:.42rem 0;padding:.35rem .46rem;background:#f0f8f6;border-left:3px solid #308579;border-radius:6px;font-size:.86rem}'+
    '[data-density-measure-evidence] .dm-e-refused{margin:.42rem 0;padding:.35rem .46rem;background:#fff7e9;border-left:3px solid #9b6428;border-radius:6px;font-size:.85rem;color:#644316}'+
    '[data-density-measure-evidence] .dm-e-result b{font-size:1.03rem;color:#215b59}'+
    '[data-density-measure-evidence] .dm-e-transfer,[data-density-measure-evidence] .dm-e-history{margin-top:.48rem;padding-top:.31rem;border-top:1px solid #d9e9eb;font-size:.82rem}'+
    '[data-density-measure-evidence] .dm-e-history ol{padding-inline-start:1.4rem; margin:.18rem 0}[data-density-measure-evidence] .dm-e-history li{margin:.21rem 0}'+
    '[data-density-measure-evidence] .dm-e-method a{color:#1b667d;text-underline-offset:3px}'+
    '</style>';
  const seen=new WeakMap();
  const structural=q=>[q.trial,q.configKey,q.label,q.records.mass?.exact.text,q.records.initial?.exact.text,q.records.final?.exact.text,
    q.inWater,q.full,q.rejection?.code,q.showMethod,q.showResult,q.transfer?.revealed,q.transfer?.correct,...q.observations.map(x=>x.key)].join('|');
  const setAttr=(e,k,v)=>{if(e.getAttribute(k)!==v)e.setAttribute(k,v);};
  function patchMoment(host,q){
    const m=host.querySelector('[data-density-measure-axis-mark="live"]'),svg=host.querySelector('[data-density-measure-scale]'),
      interval=host.querySelector('[data-density-measure-interval]');
    if(!m||!svg||!interval||!q.inWater||q.records.final)return false;
    setAttr(m,'data-value',q.liveVolume.exact.text);
    setAttr(m,'transform','translate('+axisX(q,q.liveVolume.v)+' 0)');
    setAttr(svg,'aria-label',diagramLabel(q));
    const next=intervalText(q);
    if(interval.textContent!==next)interval.textContent=next;
    return true;
  }
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host))return false;
    const q=model(opts),key=q.ok?structural(q):'invalid',old=seen.get(host);
    if(q.ok&&old?.key===key&&typeof host.querySelector==='function'&&patchMoment(host,q))return true;
    const body=q.ok?'<section data-density-measure-evidence><div class="dm-e-title"><strong>同一轮的读数</strong><small>'+q.label+'</small></div>'+
      cards(q)+diagram(q)+
      '<div class="dm-e-open"><strong>液面体积差</strong><p data-density-measure-interval>'+esc(intervalText(q))+'</p><p class="dm-e-note">'+esc(intervalHint(q))+'</p></div>'+
      (q.rejection?'<p class="dm-e-refused" role="status" data-density-measure-rejection="'+q.rejection.code+'">'+q.rejection.message+'</p>':'')+
      volumeAnswer(q)+paperMarkup(q)+(q.showMethod?method:'')+history(q)+'</section>':
      '<section data-density-measure-evidence data-density-measure-invalid="true"><p>还没有有效的这一轮读数。</p></section>';
    if(old?.body!==body){host.innerHTML=CSS+body;seen.set(host,{key,body});}
    return q.ok;
  }
  function create(){
    const entries=[],keys=new Set();
    function record(solution){
      const snap=inspect(solution);
      if(!snap)return f({ok:false,code:'invalid'});
      if(!snap.records.mass)return f({ok:false,code:'no-observation'});
      const key=[snap.trial,snap.configKey,snap.records.mass?.exact.text,snap.records.initial?.exact.text,
        snap.records.final?.exact.text,snap.immersion.exact.text,snap.inWater?snap.liveVolume.exact.text:''].join('|');
      if(keys.has(key))return f({ok:false,code:'duplicate'});
      if(entries.length>=MAX_RECORDS)return f({ok:false,code:'full'});
      const entry=f({key,snap});entries.push(entry);keys.add(key);journal.add(entry);
      return f({ok:true,record:entry});
    }
    const getRecords=()=>f(entries.slice());
    function clear(){const n=entries.length;entries.length=0;keys.clear();return n;}
    return f({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return f({model,render,liveScale,create,volumeReading,measuredVolumeReading,massReading,densityReading,MAX_RECORDS});
});
