/* 双液电池共用核心；导线与盐桥各有开合，虚拟读数不代替真实测量。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.GalvanicCellEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const finite=Number.isFinite;
  const fields=['zinc','copper','load','internal'];
  const cases=['bridge-open','wire-open','conducting'];
  const names={'conducting':'两路都接通','bridge-open':'导线通，盐桥缺','wire-open':'导线断，盐桥接','both-open':'两路都断'};
  const readMemory=new WeakMap(), mountMemory=new WeakMap();
  const official='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=70';
  const textbook='https://openstax.org/books/chemistry-2e/pages/17-2-galvanic-cells';

  // One display precision across the live panel, diagram and saved observations.
  const f4=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:4,useGrouping:false});
  const fmt=v=>f4.format(v).replace('-','−');
  const stateLabel=(bridge,wire)=>bridge?(wire?'conducting':'wire-open'):wire?'bridge-open':'both-open';
  function read(q){
    if(q&&typeof q==='object'&&readMemory.has(q))return readMemory.get(q);
    if(!q?.ok||!q.params||!fields.every(k=>finite(q.params[k])&&q.params[k]>=0)||
      typeof q.params.bridge!=='boolean'||typeof q.params.wire!=='boolean')return null;
    const {bridge,wire}=q.params,status=stateLabel(bridge,wire),working=status==='conducting';
    if(q.status!==status||q.conducting!==working||!q.readings||!q.theory||!finite(q.theory.emf)||q.theory.emf<=0||
      !finite(q.current)||q.current<0)return null;
    const meters=q.readings,d=q.directions;
    if(working){
      if(meters.current!==q.current||q.current<=0||!finite(meters.loadVoltage)||meters.loadVoltage<=0||
        meters.loadVoltage!==q.loadVoltage||d?.electrons!=='zn-to-cu'||d?.current!=='cu-to-zn'||
        d?.anions!=='to-zn'||d?.cations!=='to-cu')return null;
    }else if(q.current!==0||meters.current!==null||meters.loadVoltage!==null||q.loadVoltage!==null||
      !d||Object.values(d).some(value=>value!==null))return null;
    const profile=Object.freeze(Object.fromEntries(fields.map(k=>{
      const e=q.paramsExact?.[k];
      return [k,typeof e==='string'&&e.length<=100&&/^\d+(?:\.\d+)?$/.test(e)?e:String(q.params[k])];
    })));
    const steady=q.steady;
    const power=working&&finite(steady?.loadPower)&&steady.loadPower>=0&&
      finite(steady?.internalPower)&&steady.internalPower>=0
      ?Object.freeze({load:steady.loadPower,internal:steady.internalPower,total:steady.loadPower+steady.internalPower}):null;
    const drop=working&&finite(steady?.internalDrop)&&steady.internalDrop>0?steady.internalDrop:null;
    const m=Object.freeze({status,bridge,wire,working,profile,key:JSON.stringify(profile),current:q.current,
      voltage:meters.loadVoltage,ampere:meters.current,E:q.theory.emf,shift:q.theory.emfShift,
      standard:q.theory.standardEMF,power,drop,directions:Object.freeze({...d})});
    if(Object.isFrozen(q)&&Object.isFrozen(q.params)&&Object.isFrozen(q.readings)&&Object.isFrozen(q.theory)&&(!steady||Object.isFrozen(steady)))readMemory.set(q,m);
    return m;
  }
  const readNote=r=>read(r?.snapshot??r?.solution??r?.result??r);
  const ready=(q,records)=>{
    if(!q||!Array.isArray(records))return false;
    const present=new Set(records.map(readNote).filter(r=>r&&r.key===q.key).map(r=>r.status));
    return cases.every(code=>present.has(code));
  };
  function model(args={}){
    const q=read(args.solution);
    if(!q)return {ok:false};
    const notes=[];
    if(Array.isArray(args.records))for(const x of args.records){
      const rec=readNote(x);
      if(rec)notes.push({rec,same:rec.key===q.key});
    }
    const seen=new Set(notes.filter(x=>x.same).map(x=>x.rec.status));
    const canCheck=cases.every(c=>seen.has(c));
    const checked=args.checked===true&&['yes','no'].includes(args.prediction);
    return {ok:true,q,notes,canCheck,seen,feedback:!checked?null:canCheck?
      args.prediction==='no'?'correct':'explain':'pending',showMethod:args.showMethod===true};
  }
  function emf(q){
    return finite(q.shift)&&q.shift!==0&&finite(q.standard)&&fmt(q.E)===fmt(q.standard)?
      (q.shift>0?'略高于 ':'略低于 ')+q.standard.toFixed(2):fmt(q.E);
  }

  function diagram(m){
    if(!m?.ok)return '';
    const q=m.q,W=338,H=241;
    const ink='#23464e',wire='#216d74',bridge='#78542a',muted='#5b7880',
      grey='#739196',e='#125e4e',neg='#674394',pos='#a65622';
    const rect=(x,y,w,h,fill,more='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" '+more+'/>';
    const path=(d,stroke,more='')=>'<path d="'+d+'" fill="none" stroke="'+stroke+'" '+more+'/>';
    const txt=(x,y,t,anchor='start',size=12.4,w=690)=>'<text x="'+x+'" y="'+y+'" fill="'+ink+'" font-size="'+size+'" font-weight="'+w+
      '" text-anchor="'+anchor+'">'+esc(t)+'</text>';
    const circle=(x,y,r,fill,stroke)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.5"/>';
    const arrow=(d,tip,color,label,from,to)=>'<g data-galvanic-direction="'+label+'" data-from="'+from+'" data-to="'+to+'">'+
      path(d,color,'stroke-width="2.4" stroke-linecap="round" '+(label==='current'?'stroke-dasharray="4 3"':''))+path(tip,color,'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"')+'</g>';
    const aria='锌侧在左，铜侧在右。外部导线'+(q.wire?'接通':'断开')+'，盐桥'+(q.bridge?'接通':'缺失')+'。'+
      (q.working?'外线电子从锌到铜，约定电流方向相反（铜到锌）；盐桥阴离子移向锌侧，阳离子移向铜侧。方向符号，不是粒子计数。':'没有持续的电子或盐桥离子流。');
    let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" data-galvanic-diagram="true" '+
      'font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" aria-label="'+esc(aria)+'">'+
      '<title>'+esc(aria)+'</title>'+rect(1.5,1.5,W-3,H-3,'#fcfefe','rx="15" stroke="#cfe3e6"')+
      rect(16,12,W-32,72,'#eef7f7','rx="10"')+
      txt(25,31,'外部导线','start',13.1,750)+txt(W-24,31,q.wire?'接通':'断开','end',12.3,740)+
      '<g data-galvanic-path="wire" data-open="'+String(!q.wire)+'">'+
      path(q.wire?'M70 151V55H268V151':'M70 151V55H148M190 55H268V151',q.wire?wire:grey,'stroke-width="2.6" stroke-linejoin="round"')+
      (!q.wire?path('M148 55l25 -15',grey,'stroke-width="2.4" stroke-linecap="round"')+
        circle(148,55,2.6,'#fff',grey)+circle(190,55,2.6,'#fff',grey):'')+
      rect(222,48,26,14,'#fcfefe','rx="2.2" stroke="#719095" stroke-width="1.2" data-galvanic-load="model"')+
      txt(235,59,'R','middle',10.5,750)+'</g>';
    if(q.working){
      s+=arrow('M146 55H192','M186 49l6 6-6 6',e,'electrons','Zn','Cu')+txt(133,48,'e⁻','end',12.4,780)+
        arrow('M195 73H153','M159 67l-6 6 6 6','#395666','current','Cu','Zn')+txt(207,77,'I 约定方向','start',11.8,700);
    }
    const frame=(left,fill,solution)=>'<g>'+rect(left,127,112,76,'#f9fcfc','rx="10" stroke="#bcd8de"')+
      rect(left+4,154,104,44,fill,'rx="4" stroke="#d1e4e6"')+txt(left+54,190,solution,'middle',11.3,670)+'</g>';
    s+=frame(27,'#eff4f5','锌侧溶液')+frame(199,'#b9e4fb','铜侧溶液')+
      rect(63,124,14,49,'#e5ecee','rx="2" stroke="#86a3a8"')+rect(261,124,14,49,'#e0af8f','rx="2" stroke="#a36d50"')+
      circle(70,124,3.15,'#fcffff',wire)+circle(268,124,3.15,'#fcffff',wire)+
      txt(70,221,'锌  Zn  −','middle',14,760)+txt(268,221,'铜  Cu  +','middle',14,760);
    const y=115;
    s+='<g data-galvanic-path="bridge" data-open="'+String(!q.bridge)+'">';
    if(q.bridge){
      s+=path('M121 166V'+(y+10)+'Q121 '+y+' 131 '+y+'H207Q217 '+y+' 217 '+(y+10)+'V166',
        '#c4b194','stroke-width="8" stroke-linecap="round" stroke-linejoin="round"')+
        path('M121 166V'+(y+10)+'Q121 '+y+' 131 '+y+'H207Q217 '+y+' 217 '+(y+10)+'V166',bridge,
          'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
    }else{
      s+=path('M121 166V126M217 126V166',muted,'stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round" data-guide="bridge-absent"')+
        path('M154 113h14m3 0h14',muted,'stroke-width="1.8" stroke-dasharray="2 3"')+
        path('M163 107l12 12m0 -12l-12 12',neg,'stroke-width="1.7" stroke-linecap="round"');
    }
    s+='</g>'+txt(169,94,q.bridge?'盐桥接通':'盐桥缺失','middle',12.8,750);
    if(q.working){
      s+=arrow('M148 126H132V156','M128 150l4 6 4 -6',neg,'anions','bridge','Zn')+
        arrow('M190 126H206V156','M202 150l4 6 4 -6',pos,'cations','bridge','Cu')+
        txt(145,147,'−','start',13.8,850)+txt(193,147,'+','end',13.8,850);
    }
    return s+'</svg>';
  }

  const css='<style>'+
    '.gce{min-width:0;color:#23464e;font-variant-numeric:tabular-nums}.gce h3,.gce p{margin:0;line-height:1.42}.gce h3{font-size:1rem}.gce-diagram svg{width:100%;height:auto;display:block;max-height:350px;max-width:570px;margin-inline:auto}.gce-flex{display:grid;gap:8px;min-width:0}.gce-readouts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}.gce-readouts div{min-width:0;border:1px solid #cfe3e6;border-radius:11px;padding:6px 8px;background:#f9fcfd}.gce-readouts small{display:block;color:#456a73;font-size:.77rem}.gce-readouts strong{display:block;font-size:1.1rem;overflow-wrap:anywhere;margin-bottom:2px}.gce-readouts p{font-size:.76rem;line-height:1.3}.gce-basis{font-size:.83rem;color:#426773;margin:5px 0!important}.gce-detail{color:#3b606a;font-size:.79rem;margin-top:4px!important}[data-galvanic-power-split]>span{display:inline-block;white-space:nowrap}.gce-log{margin-top:9px;border:1px solid #cfe3e6;border-radius:12px;padding:8px 9px;background:#fcfefe}.gce-log ol{list-style:none;margin:0;padding:0}.gce-log li{padding-top:5px;margin-top:5px;border-top:1px solid #dfebee}.gce-log p{font-size:.81rem;overflow-wrap:anywhere}.gce-log .gce-ineligible{color:#65552d}.gce-progress{display:flex;gap:4px 6px;flex-wrap:wrap;margin:5px 0}.gce-progress span{border:1px solid #cadcdb;border-radius:6px;padding:1px 4px;font-size:.76rem}.gce-progress span[data-observed=true]{border-color:#a7cec4;background:#ebf8f3;color:#225f56}.gce-answer{margin-top:7px;padding:8px 9px;border:1px solid #b9dbd1;background:#eff8f4;border-radius:11px;font-size:.83rem}.gce-answer[data-galvanic-feedback=pending]{background:#fff8eb;border-color:#ecdab6}.gce-method{font-size:.81rem;margin-top:5px!important}.gce-method a{color:#15626e}@media(min-width:850px){.gce-flex{grid-template-columns:minmax(310px,1fr) minmax(0,1fr);align-items:center}}@media(max-width:359px){.gce-readouts div{padding-inline:4px}.gce-readouts strong{font-size:1rem}}'+
    '</style>';

  function dropLabel(q){
    return q.drop===null?'':'<span data-galvanic-internal-drop="true" data-model-volts="'+q.drop+'">模型内阻压降 Ir：'+fmt(q.drop)+' V</span>';
  }
  function readings(m){
    const q=m.q;
    const tile=(key,label,value,detail,num)=>'<div data-galvanic-reading="'+key+'" data-reading-value="'+(num===null?'none':num)+'"'+(key==='current'?' data-model-value="'+q.current+'"':'')+'>'+
      '<small>'+label+'</small><strong>'+esc(value)+'</strong><p>'+detail+'</p></div>';
    return '<p class="gce-basis">'+names[q.status]+'</p><div class="gce-readouts">'+
      tile('emf','理论 E',emf(q)+' V','按虚拟条件计算',q.E)+
      tile('voltage','负载 U',q.voltage===null?'未读':fmt(q.voltage)+' V',q.voltage===null?'没有负载读数':'虚拟表读数',q.voltage)+
      tile('current',q.working?'电流 I':'稳态 I',fmt(q.current)+' A',q.working?'虚拟表读数':'没有持续电流，表未读',q.ampere)+'</div>'+
      (q.drop===null?'':'<p class="gce-detail">'+dropLabel(q)+'</p>')+
      (q.power?'<p class="gce-detail" data-galvanic-power-split="true">模型功率（mW）：<span>负载 '+(1000*q.power.load).toFixed(3)+
        '</span> <span>· 等效内耗 '+(1000*q.power.internal).toFixed(3)+'</span> <span>· 电源总功率 '+(1000*q.power.total).toFixed(3)+'</span></p>':'')+
      (q.working?'<p class="gce-detail">e⁻：锌 → 铜；约定电流：铜 → 锌。盐桥阴离子往锌侧，阳离子往铜侧。符号只标方向。</p>':
        '<p class="gce-detail">E 是计算值；这里没有 U 或 I 的电表读数。</p>');
  }
  function journal(m){
    const chip=cases.map(c=>'<span data-galvanic-observed="'+c+'" data-observed="'+m.seen.has(c)+'">'+(m.seen.has(c)?'✓ ':'○ ')+names[c]+'</span>').join('');
    let out='<h3>手记 <small>· 同条件三组</small></h3><div class="gce-progress" aria-label="同参数三组证据完成状态">'+chip+'</div>';
    if(!m.notes.length)return out+'<p class="gce-detail">用「存本次接法」留下观察。没有自动填好的读数。</p>';
    out+='<ol>';
    for(const [i,{rec:r,same}] of m.notes.entries()){
      const v=r.voltage===null?'未读':fmt(r.voltage)+' V';
      const I=r.ampere===null?'稳态 0 A，表未读':fmt(r.ampere)+' A';
      const profile='锌 '+esc(r.profile.zinc)+'、铜 '+esc(r.profile.copper)+' mol/L；外载 '+esc(r.profile.load)+' Ω、内阻 '+esc(r.profile.internal)+' Ω';
      out+='<li data-galvanic-case="'+r.status+'" data-same="'+same+'"><p><strong>第 '+(i+1)+' 笔 · '+names[r.status]+'</strong>'+
        (!same?' <span class="gce-ineligible">另有条件，不参与核对</span>':'')+'</p><p>E '+esc(emf(r))+
        ' V（理论） · U '+esc(v)+' · I '+esc(I)+(r.drop===null?'':' · '+dropLabel(r))+'</p><p class="gce-detail">'+profile+'</p></li>';
    }
    return out+'</ol>';
  }
  function verdict(m){
    if(!m.feedback)return '';
    let text='先在相同浓度、外载和内阻下，手存这三种开合的真实观察。';
    if(m.feedback!=='pending')text=(m.feedback==='correct'?'<strong>猜对了。</strong> ':'<strong>再看三笔手记。</strong> ')+
      '只有外线和盐桥都接通，模型才有持续电流。电子经过外线；盐桥里的离子帮助两侧维持电荷平衡。';
    return '<div class="gce-answer" role="status" data-galvanic-feedback="'+m.feedback+'">'+text+'</div>';
  }

  function render(host,args={}){
    if(!host||typeof host!=='object')return null;
    const m=model(args);
    if(!m.ok){host.innerHTML='';mountMemory.delete(host);return m;}
    const structure=css+'<section class="gce" aria-label="双液电池两条通路的证据"><div class="gce-flex">'+
      '<div class="gce-diagram" data-gce-slot="diagram"></div><div data-gce-slot="readings"></div></div>'+
      '<section class="gce-log" data-gce-slot="journal"></section><div data-gce-slot="verdict"></div><div data-gce-slot="method"></div></section>';
    const parts={diagram:diagram(m),readings:readings(m),journal:journal(m),verdict:verdict(m),method:m.showMethod?
      '<p class="gce-method">相同配方与电阻只分别变一条通路。数值来自理想模型，不是实物读数。'+
      '<a href="'+official+'" target="_blank" rel="noopener noreferrer">实验目录第 28 项</a> · <a href="'+textbook+'" target="_blank" rel="noopener noreferrer">原电池</a></p>':''};
    let state=mountMemory.get(host);
    if(!state||!host.querySelector?.('[data-gce-slot]')){state={};host.innerHTML=structure;mountMemory.set(host,state);}
    if(!host.querySelector?.('[data-gce-slot]')){
      host.innerHTML=structure.replace(/(data-gce-slot="([a-z]+)"[^>]*>)(<\/(?:div|section)>)/g,(_,a,k,b)=>a+parts[k]+b);
      return m;
    }
    for(const [k,v] of Object.entries(parts))if(state[k]!==v){
      const el=host.querySelector('[data-gce-slot="'+k+'"]');
      if(el){el.innerHTML=v;state[k]=v;}
    }
    return m;
  }
  return Object.freeze({render,model,canCheck:(q,records)=>ready(read(q),records),diagram});
});
