/* Model-only photoelectric evidence. The horizontal sweep is not a real photocurrent measurement. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PhotoelectricEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=Object.freeze,own=(o,k)=>!!o&&Object.hasOwn(o,k),MAX_RECORDS=16;
  const G=f({width:388,height:211,left:44,right:365,top:24,bottom:162,fMin:350,fMax:1100,kMax:3.1});
  const NAMES=f({frequency:'频率',workFunction:'表面逸出功',flux:'光子通量',reverseVoltage:'反向电压'});
  const STATES=f({
    'no-light':'没有照射','below-threshold':'有光，未达到材料阈值','at-threshold':'恰好达到材料阈值',
    'emitted-blocked':'阴极已逸出，未到达阳极',collected:'阴极已逸出，有电子可到达阳极'
  });
  const ZERO=f({n:0n,d:1n,text:'0'});
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=x=>typeof x==='number'&&Number.isFinite(x);
  function readExact(raw){
    if(raw&&typeof raw==='object')raw=raw.exact??raw.value;
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    const text=String(raw);
    if(text.length>1005)return null;
    const fraction=/^([+-]?\d{1,500})\/(\d{1,500})$/.exec(text);
    if(fraction){const d=BigInt(fraction[2]);return d>0n?f({n:BigInt(fraction[1]),d,text}):null;}
    const m=/^([+-]?)(?:(\d{1,180})(?:\.(\d{0,180}))?|\.(\d{1,180}))(?:e([+-]?\d{1,3}))?$/i.exec(text);
    if(!m)return null;
    const fractionText=(m[3]??m[4]??''),scale=fractionText.length-Number(m[5]??0);
    if(Math.abs(scale)>250)return null;
    let n=BigInt((m[2]??'')+fractionText)*(m[1]==='-'?-1n:1n),d=1n;
    if(scale>=0)d=10n**BigInt(scale);else n*=10n**BigInt(-scale);
    return f({n,d,text});
  }
  const compare=(a,b)=>{const x=a.n*b.d-b.n*a.d;return x<0n?-1:x>0n?1:0;};
  const le=(a,t)=>a.n<=BigInt(t)*a.d;
  const ge=(a,t)=>a.n>=BigInt(t)*a.d;
  function approx(r){
    if(r.n===0n)return 0;
    const ns=String(r.n<0n?-r.n:r.n),ds=String(r.d),n=ns.slice(0,16),d=ds.slice(0,16);
    return Number(n)/Number(d)*10**(ns.length-n.length-ds.length+d.length)*(r.n<0n?-1:1);
  }
  function reading(val,source){
    const exact=readExact(source??val),v=num(val)?val:approx(exact??ZERO);
    if(!exact||!num(v)||exact.n===0n&&v!==0||exact.n!==0n&&v===0)return null;
    const r=approx(exact);
    return Math.abs(r-v)<=Math.max(Math.abs(r),Math.abs(v))*3e-12?f({v,exact}):null;
  }
  const shapeRead=x=>x==null?null:reading(typeof x==='object'?x.value:x,typeof x==='object'?x.exact:x);
  const pos=v=>Number(v.toFixed(8));
  const px=v=>pos(G.left+(G.right-G.left)*(v-G.fMin)/(G.fMax-G.fMin));
  const py=v=>pos(G.bottom-(G.bottom-G.top)*v/G.kMax);
  function display(v,precision=3){
    if(v===null)return '—';
    if(v.v>0&&v.v<10**(-precision))return '＜'+String(10**(-precision));
    return String(Number(v.v.toFixed(precision)));
  }
  const label=(read,unit,d)=>read===null?'—':display(read,d)+' '+unit;
  function snapshot(q){
    if(!q||q.ok!==true||!q.params||!own(STATES,q.status))return null;
    const params={};
    for(const k of Object.keys(NAMES)){
      const value=reading(q.params[k],q.paramsExact?.[k]);
      if(!value)return null;
      params[k]=value;
    }
    const {frequency,workFunction,flux,reverseVoltage}=params;
    if(!ge(frequency.exact,350)||!le(frequency.exact,1100)||workFunction.v<1.5||workFunction.v>4.2||
      !ge(flux.exact,0)||!le(flux.exact,100)||!ge(reverseVoltage.exact,0)||!le(reverseVoltage.exact,3))return null;
    const threshold=reading(q.thresholdFrequency,q.thresholdFrequencyExact),photon=reading(q.photonEnergy,q.photonEnergyExact);
    const surplus=reading(q.excess,q.excessExact);
    if(!threshold||!photon||!surplus||!ge(threshold.exact,350)||!le(threshold.exact,1100)||photon.v<=0)return null;
    const relation=compare(frequency.exact,threshold.exact),hasLight=flux.exact.n>0n;
    if(q.hasLight!==hasLight||compare(surplus.exact,ZERO)!==relation)return null;
    const emitted=hasLight&&relation>0, kMax=q.kMax===null?null:reading(q.kMax,q.kMaxExact), Vs=q.stoppingVoltage===null?null:reading(q.stoppingVoltage,q.stoppingVoltageExact);
    const beam=emitted&&compare(reverseVoltage.exact,Vs?.exact??ZERO)<0;
    if(q.emitted!==emitted||q.collected!==beam)return null;
    if(emitted?(!kMax||!Vs||kMax.v<=0||kMax.v>G.kMax||compare(kMax.exact,surplus.exact)!==0||compare(Vs.exact,kMax.exact)!==0):
      (Vs!==null||((hasLight&&relation===0)?(!kMax||kMax.v!==0):kMax!==null)))return null;
    const expected=!hasLight?'no-light':relation<0?'below-threshold':relation===0?'at-threshold':beam?'collected':'emitted-blocked';
    if(expected!==q.status)return null;
    const all=f(params),key=Object.keys(NAMES).map(k=>all[k].exact.text).join('|');
    return f({ok:true,all,key,threshold,photon,surplus,kMax,Vs,hasLight,relation,emitted,collected:beam,status:q.status,
      reverseOrder:Vs?compare(reverseVoltage.exact,Vs.exact):null,stoppingInRange:q.stoppingInRange});
  }
  function readCurve(raw,required){
    if(!raw||raw.ok!==true||raw.theoretical!==true)return null;
    const points=raw.points??raw.line??raw.segment;
    if(!Array.isArray(points)||points.length!==2)return null;
    const one=x=>{
      if(Array.isArray(x))return f({frequency:shapeRead(x[0]),kMax:shapeRead(x[1])});
      return x&&f({frequency:x.frequencyExact!==undefined?reading(x.frequency,x.frequencyExact):shapeRead(x.frequency??x.f??x.x),
        kMax:x.kMaxExact!==undefined?reading(x.kMax,x.kMaxExact):shapeRead(x.kMax??x.kineticEnergy??x.k??x.y)});
    };
    const a=one(points[0]),b=one(points[1]);
    if(!a?.frequency||!b?.frequency||!a.kMax||!b.kMax||
      a.kMax.exact.n!==0n||b.kMax.v<=0||b.kMax.v>G.kMax||!ge(a.frequency.exact,350)||
      !ge(b.frequency.exact,1100)||!le(b.frequency.exact,1100)||compare(a.frequency.exact,b.frequency.exact)>=0)return null;
    if(required&&compare(a.frequency.exact,required.threshold.exact)!==0)return null;
    const phi=shapeRead(raw.workFunction??raw.paramsExact?.workFunction??raw.params?.workFunction);
    if(required&&phi&&compare(phi.exact,required.all.workFunction.exact)!==0)return null;
    return f({a,b,phi:phi??required?.all.workFunction??null});
  }
  const recordPool=new WeakSet();
  function check(q,opts){
    const p=opts.prediction;
    if(opts.checked!==true||p!=='yes'&&p!=='no')return null;
    if(!q.hasLight)return f({kind:'no-light',correct:null,main:'光源关闭：这不能检验低频光调亮以后会怎样。'});
    if(q.relation>=0)return f({kind:'not-below',correct:null,main:q.relation===0?'当前正好在阈值，不是低频反例。先试低于阈值且有光的组合。':
      '当前频率高于阈值，先把频率调到阈值以下并保留照射。'});
    return f({kind:'below',correct:p==='no',main:'这个频率下，每个光子对应的能量低于逸出功。增加到达的光子数量，不等于增加单个光子的能量。'});
  }
  function model(opts={}){
    if(!opts||typeof opts!=='object')return f({ok:false});
    const q=snapshot(opts.solution);
    if(!q)return f({ok:false});
    const records=Array.isArray(opts.records)?opts.records.filter(r=>r&&recordPool.has(r)).slice(0,MAX_RECORDS):[];
    const referenceLine=opts.showTheory===true?readCurve(opts.referenceCurve):null;
    const ref=referenceLine&&compare(referenceLine.a.frequency.exact,q.threshold.exact)!==0?referenceLine:null;
    return f({...q,showTheory:opts.showTheory===true,currentLine:opts.showTheory===true?readCurve(opts.curve??opts.solution.curve,q):null,referenceLine:ref,
      evidence:check(q,opts),records:f(records)});
  }
  function plotted(q){
    const drawn=[],seen=new Set(q.emitted?[q.all.frequency.exact.text+'|'+q.kMax.exact.text]:[]);
    for(const entry of q.records){
      const r=entry.snap;
      if(!r.emitted||compare(r.all.workFunction.exact,q.all.workFunction.exact)!==0)continue;
      const key=r.all.frequency.exact.text+'|'+r.kMax.exact.text;
      if(!seen.has(key)){drawn.push(r);seen.add(key);}
    }
    return drawn.slice(-8);
  }
  function svgLabel(q){
    return '频率与阴极出发时最大动能图，当前设定频率 '+label(q.all.frequency,'THz',3)+'，'+
      (q.emitted?'模型点最大动能 '+label(q.kMax,'eV',3):'现在没有可放在图上的出发点，'+STATES[q.status])+
      (q.currentLine?'，虚线是理论参考，不是实测':'');
  }
  function curveMarkup(curve,kind){
    if(!curve)return '';
    const x=px(curve.a.frequency.v),y=py(curve.a.kMax.v),toX=px(curve.b.frequency.v),toY=py(curve.b.kMax.v),
      color=kind==='current'?'#3c5b90':'#8e4e28';
    return '<g data-photoelectric-theory="'+kind+'" data-frequency-start="'+esc(curve.a.frequency.exact.text)+'" data-frequency-end="1100" data-k-end="'+
      esc(curve.b.kMax.exact.text)+'"><path d="M'+x+' '+y+' L'+toX+' '+toY+'" fill="none" stroke="'+color+'" stroke-width="2.1" stroke-dasharray="'+
      (kind==='current'?'7 4':'2.5 4')+'"/><circle cx="'+x+'" cy="'+y+'" r="3.5" fill="#fffef9" stroke="'+color+
      '" stroke-width="1.65"><title>参考线的理论起点，不是观测点</title></circle></g>';
  }
  function activeMarkup(q){
    const x=px(q.all.frequency.v);
    if(!q.emitted)return '';
    const y=py(q.kMax.v);
    return '<g data-photoelectric-point="current" data-frequency="'+esc(q.all.frequency.exact.text)+'" data-kmax="'+esc(q.kMax.exact.text)+
      '" data-collected="'+q.collected+'"><circle cx="'+x+'" cy="'+y+'" r="6" fill="#fffefb" stroke="#126d72" stroke-width="2.4"/>'+
      '<circle cx="'+x+'" cy="'+y+'" r="2.65" fill="#126d72"/><title>本次阴极出发模型点，'+esc(label(q.kMax,'eV',3))+'</title></g>';
  }
  function chart(q){
    const X=[350,500,650,800,950,1100],Y=[0,.75,1.5,2.25,3],x=px(q.all.frequency.v);
    const ticks=X.map(v=>'<path d="M'+px(v)+' '+G.top+'V'+G.bottom+'" stroke="#e8eeee"/><text text-anchor="middle" x="'+px(v)+
      '" y="181" fill="#4c6371" font-size="12">'+v+'</text>').join('')+
      Y.map(v=>'<path d="M'+G.left+' '+py(v)+'H'+G.right+'" stroke="#dae8eb"/><text x="37" y="'+pos(py(v)+4)+'" font-size="12" text-anchor="end" fill="#4c6371">'+v+'</text>').join('');
    const saved=plotted(q).map(r=>{
      const x0=px(r.all.frequency.v),y=py(r.kMax.v);
      return '<g data-photoelectric-point="record" data-frequency="'+esc(r.all.frequency.exact.text)+'" data-kmax="'+esc(r.kMax.exact.text)+'"><path d="M'+x0+' '+pos(y-4.7)+
        'l4.7 4.7-4.7 4.7-4.7-4.7Z" fill="#fffefa" stroke="#276879" stroke-width="1.6"><title>手动记录，'+esc(label(r.kMax,'eV',3))+'</title></path></g>';
    }).join('');
    return '<svg data-photoelectric-chart="true" viewBox="0 0 '+G.width+' '+G.height+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(svgLabel(q))+'">'+
      '<rect x="0" y="0" width="'+G.width+'" height="'+G.height+'" rx="13" fill="#f8fcfc"/>'+
      '<g font-family="system-ui,-apple-system,Microsoft YaHei,sans-serif">'+ticks+'<text x="13" y="15" font-size="11" fill="#355a6c">Kmax（eV）</text>'+
      '<text x="365" y="198" text-anchor="end" font-size="11" fill="#355a6c">频率（THz）</text>'+
      '<path d="M'+G.left+' '+G.top+'V'+G.bottom+'H'+G.right+'" fill="none" stroke="#91a6b4"/>'+
      curveMarkup(q.currentLine,'current')+curveMarkup(q.referenceLine,'reference')+
      '<g data-photoelectric-frequency-cursor="'+esc(q.all.frequency.exact.text)+'"><path d="M'+x+' 20V166" stroke="#617988" fill="none" stroke-dasharray="2.4 3.2"/>'+
      '<path d="M'+pos(x-3.6)+' 17H'+pos(x+3.6)+'L'+x+' 21.5Z" fill="#617988"/></g>'+saved+activeMarkup(q)+'</g></svg>';
  }

  const css='<style>'+
    '[data-photoelectric-evidence]{min-width:0;overflow-wrap:anywhere;line-height:1.46;color:#243d53}'+
    '[data-photoelectric-evidence] p{margin:.25rem 0}'+
    '[data-photoelectric-evidence] .pe-e-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:.42rem}'+
    '@media(min-width:920px){[data-photoelectric-evidence] .pe-e-layout{grid-template-columns:minmax(0,1.18fr) minmax(0,.82fr)}}'+
    '[data-photoelectric-evidence] .pe-e-graph,[data-photoelectric-evidence] .pe-e-numbers{min-width:0}'+
    '[data-photoelectric-evidence] svg{display:block;width:100%;height:auto}'+
    '[data-photoelectric-evidence] .pe-e-note{font-size:.8rem;color:#456174}'+
    '[data-photoelectric-evidence] .pe-e-key{display:flex;flex-wrap:wrap;gap:.12rem .65rem;font-size:.77rem;color:#3b5b6d;margin:.15rem 0}'+
    '[data-photoelectric-evidence] .pe-e-key span{white-space:normal}'+
    '[data-photoelectric-evidence] .pe-e-head{font-size:.91rem;color:#194b60;font-weight:820;padding:.22rem .38rem;background:#eaf7f7;border:1px solid #d1e8e8;border-radius:7px}'+
    '[data-photoelectric-evidence] dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,7rem),1fr));gap:.3rem;margin:.3rem 0}'+
    '[data-photoelectric-evidence] dl div{min-width:0;padding:.22rem .36rem .29rem;background:#f4f9fb;border:1px solid #dce9ef;border-radius:7px}'+
    '[data-photoelectric-evidence] dt{font-size:.78rem;color:#416075}[data-photoelectric-evidence] dd{margin:0;color:#21465d;font-size:1rem;font-weight:810;font-variant-numeric:tabular-nums}'+
    '[data-photoelectric-evidence] .pe-e-feedback{font-size:.85rem;border-left:3px solid #25837d;border-radius:5px;background:#edf8f3;padding:.38rem .46rem;margin:.43rem 0}'+
    '[data-photoelectric-evidence] .pe-e-history{border-top:1px solid #dce9ec;margin-top:.42rem;padding-top:.32rem;font-size:.82rem}'+
    '[data-photoelectric-evidence] .pe-e-history ol{padding-inline-start:1.45rem;margin:.18rem 0}[data-photoelectric-evidence] .pe-e-history li{padding:.15rem 0}'+
    '[data-photoelectric-evidence] .pe-e-method a{color:#16627c;text-underline-offset:3px}'+
    '</style>';
  const reverseMeaning=q=>{
    if(q.reverseOrder===null)return '';
    const relation=q.reverseOrder===0?'恰等于':q.reverseOrder<0?'小于':'大于';
    const precision=q.reverseOrder!==0&&display(q.Vs,3)===display(q.all.reverseVoltage,3)?
      '（界面显示可能相同，比较按未舍入值）':'';
    return '反向电压大小'+relation+'模型遏止电压'+precision+'。';
  };
  function barrierEnergy(q){
    if(!q.emitted)return '';
    // In eV, the work against a reverse voltage has the same scalar
    // value as its input in V. Subtract the validated, unrounded values.
    const K=q.kMax.exact,U=q.all.reverseVoltage.exact,n=K.n*U.d-U.n*K.d,d=K.d*U.d;
    const kind=n>0n?'remaining':n<0n?'shortfall':'boundary';
    const amount=label({v:approx({n:n<0n?-n:n,d})},'eV',3);
    const message=n>0n?'最大到达动能（模型）：'+amount:
      n<0n?'最高能电子要越过反压还差 '+amount:'能量余量 '+amount+'，不计到达';
    return ' <span data-photoelectric-barrier-energy="'+kind+'">'+esc(message)+'</span>。';
  }
  const kText=q=>q.emitted?label(q.kMax,'eV',3):q.status==='at-threshold'?'阈值为 0，不是出发点':'—';
  const values=q=>'<div class="pe-e-numbers"><div class="pe-e-head" data-photoelectric-status="'+q.status+'">'+STATES[q.status]+'</div>'+
    '<dl><div><dt>阴极出发最大动能</dt><dd data-photoelectric-kmax>'+esc(kText(q))+'</dd></div>'+
    '<div><dt>模型遏止电压大小</dt><dd data-photoelectric-stopping>'+esc(label(q.Vs,'V',3))+'</dd></div>'+
    '<div><dt>当前反向电压大小</dt><dd>'+esc(label(q.all.reverseVoltage,'V',3))+'</dd></div><div><dt>相对光子通量</dt><dd>'+
    esc(display(q.all.flux,3)+'%')+'</dd></div></dl>'+
    (q.reverseOrder!==null?'<p class="pe-e-note" data-photoelectric-reverse-order="'+q.reverseOrder+'">'+reverseMeaning(q)+barrierEnergy(q)+'</p>':'')+
    (q.emitted&&q.kMax.v<.001?'<p class="pe-e-note">这是正动能，只是很小，图上可能贴近零线。</p>':'')+
    (!q.emitted?'<p class="pe-e-note">这个状态没有可放进动能图的出发点。</p>':'')+
    '<p class="pe-e-note">发射与到达分开记，图中没有真实电流读数。</p></div>';
  function historyCompare(old,q){
    if(!old)return '';
    const changed=Object.keys(NAMES).filter(k=>compare(old.all[k].exact,q.all[k].exact)!==0);
    if(changed.length!==1)return changed.length>1?'这次同时改了'+changed.map(k=>NAMES[k]).join('、')+'，不是单变量对照。':'';
    const kind=changed[0];
    if(kind==='flux'){
      if(!old.hasLight||!q.hasLight)return '光源关闭的那次没有可比较的最大动能点。';
      if(old.relation<0&&q.relation<0)return '两次只改通量，频率都未达阈值，两次都没有电子逸出。';
      if(old.emitted&&q.emitted&&compare(old.kMax.exact,q.kMax.exact)===0&&compare(old.Vs.exact,q.Vs.exact)===0)
        return '两次只改通量，阴极最大动能和遏止电压大小都不变。图只比较模型点，不把电子符号折算成电流。';
    }
    if(kind==='reverseVoltage'&&old.emitted&&q.emitted)
      return '只改反向电压，两次阴极都发生逸出。'+(old.collected===q.collected?'这两个设定的阳极到达状态相同。':'这次调节跨过了模型遏止条件，阳极到达状态改变。');
    return '两次只改了'+NAMES[kind]+'。';
  }
  function history(q){
    return '<section class="pe-e-history" aria-label="手动观察记录"><strong>我的取证</strong>'+
      (q.records.length?'<ol>'+q.records.map((r,i)=>{
        const s=r.snap,p=s.all,more=historyCompare(q.records[i-1]?.snap,s);
        const nearStop=s.reverseOrder!==null&&display(s.Vs,3)===display(p.reverseVoltage,3);
        // A rounded input can flip either emission or collection. Keep the
        // four settings re-enterable; only derived readings are rounded.
        const setting=(read,unit)=>read.exact.text+' '+unit;
        const finiteStop=nearStop&&/^\d+(?:\.\d{1,22})?$/.test(s.Vs.exact.text);
        const stop=finiteStop?s.Vs.exact.text+' V':(nearStop?'约 ':'')+label(s.Vs,'V',3);
        const order=s.reverseOrder===0?'恰等于':s.reverseOrder<0?'小于':'大于';
        return '<li data-photoelectric-record="'+(i+1)+'" data-status="'+s.status+'"><b>'+esc(setting(p.frequency,'THz'))+
          ' · '+esc(p.flux.exact.text)+'% 通量</b> · '+STATES[s.status]+
          '<br><span class="pe-e-note">表面逸出功 '+esc(setting(p.workFunction,'eV'))+'；反向电压 '+esc(setting(p.reverseVoltage,'V'))+
          '；最大动能 '+esc(kText(s))+'，遏止电压 '+esc(stop)+'。</span>'+
          (nearStop?'<br><span data-photoelectric-history-reverse-order="'+s.reverseOrder+'">反向电压大小'+order+'模型遏止电压（按未舍入值）。</span>':'')+
          (more?'<br><span data-photoelectric-comparison>'+esc(more)+'</span>':'')+'</li>';
      }).join('')+'</ol>':'<p class="pe-e-note">还没有手动记录。</p>')+'</section>';
  }
  function feedback(q){
    const v=q.evidence;
    if(!v)return '';
    const hasPair=q.records.some(r=>r.snap.hasLight&&r.snap.relation<0&&compare(r.snap.all.flux.exact,q.all.flux.exact)!==0&&
      ['frequency','workFunction','reverseVoltage'].every(key=>compare(r.snap.all[key].exact,q.all[key].exact)===0));
    return '<div class="pe-e-feedback" data-photoelectric-feedback="'+v.kind+'" data-correct="'+(v.correct===null?'not-testable':v.correct)+'" role="status"><strong>'+
      (v.correct===null?'这次还不是该对照条件。':v.correct?'预测与模型证据一致。':'读数和预测不一样。')+'</strong> '+v.main+
      (v.kind==='below'&&!hasPair?' 先记一条低频观察，只改通量再比较。':'')+'</div>';
  }
  function theory(q){
    if(!q.showTheory)return '';
    const near=q.relation!==0&&display(q.threshold,3)===display(q.all.frequency,3)?
      ' 当前频率和阈值显示近同，按未舍入值仍'+(q.relation<0?'低于':'高于')+'阈值。':'';
    return '<p class="pe-e-note pe-e-method">理想参考：若有照射且超过阈值，Kmax = hf − φ。当前材料的阈值频率约 '+esc(label(q.threshold,'THz',3))+
      '。'+near+'参考线不是实际观测，关灯时也可看参考，但没有已观测点。<br>'+
      '<a href="https://openstax.org/books/university-physics-volume-3/pages/6-2-photoelectric-effect" target="_blank" rel="noopener noreferrer">阈值与遏止电压</a> · '+
      '<a href="https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html" target="_blank" rel="noopener noreferrer">高中物理实验目录第 79 项</a></p>';
  }
  const seen=new WeakMap();
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host))return false;
    const q=model(opts);
    const content=q.ok?'<section data-photoelectric-evidence><div class="pe-e-layout"><div class="pe-e-graph">'+chart(q)+
      '<div class="pe-e-key"><span>● 本次阴极模型点</span><span>◇ 已存同材料点</span>'+
      (q.currentLine?'<span>虚线 · 本材理论</span>':'')+(q.referenceLine?(q.referenceLine.phi?'<span data-photoelectric-reference-label="true" style="overflow-wrap:anywhere;min-width:0;max-width:100%">点虚线 · 对照材料理论（φ='+esc(q.referenceLine.phi.exact.text)+' eV）</span>':'<span>点虚线 · 对照材料理论</span>'):'')+'</div></div>'+values(q)+
      '</div>'+feedback(q)+theory(q)+history(q)+'</section>':
      '<section data-photoelectric-evidence data-photoelectric-invalid="true"><p>还没有有效的光电模型读数。</p></section>';
    if(seen.get(host)!==content){host.innerHTML=css+content;seen.set(host,content);}
    return q.ok;
  }
  function create(){
    const records=[],keys=new Set();
    function record(solution){
      const snap=snapshot(solution);
      if(!snap)return f({ok:false,code:'invalid'});
      if(keys.has(snap.key))return f({ok:false,code:'duplicate'});
      if(records.length>=MAX_RECORDS)return f({ok:false,code:'full'});
      const entry=f({key:snap.key,snap});records.push(entry);keys.add(snap.key);recordPool.add(entry);
      return f({ok:true,record:entry});
    }
    const getRecords=()=>f(records.slice());
    function clear(){const n=records.length;records.length=0;keys.clear();return n;}
    return f({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return f({model,render,create,MAX_RECORDS});
});
