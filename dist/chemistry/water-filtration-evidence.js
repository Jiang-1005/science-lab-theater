/* Classroom evidence for a simplified pore model; no water-safety or treatment instructions. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.WaterFiltrationEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=Object.freeze, own=(o,k)=>!!o&&Object.hasOwn(o,k), MAX_RECORDS=16;
  const PLACES=f({feed:'投料杯',filter:'滤纸',filtrate:'接收杯'});
  const PARTS=f({water:'水',salt:'已溶盐',liquid:'液体合计',mineral:'矿物颗粒',total:'总量'});
  const MAT=f(['water','salt','mineral','total']), IDS=f(['a','b','c']);
  const STAGES=f({ready:'未开始',transferring:'已部分转移',complete:'本轮完成'});
  const batchSigns=f({a:'○',b:'■',c:'◇'});
  const relText=f({smaller:'小于孔径',equal:'等于孔径',larger:'大于孔径'});
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const zero=f({n:0n,d:1n,text:'0'}), minIdealPore=f({n:2n,d:100n}), num=v=>typeof v==='number'&&Number.isFinite(v), hundred=f({n:100n,d:1n,text:'100'});
  const cmp=(a,b)=>{const x=a.n*b.d-b.n*a.d;return x<0n?-1:x>0n?1:0;};
  const sum=(a,b)=>({n:a.n*b.d+b.n*a.d,d:a.d*b.d});
  function exact(raw){
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    const text=String(raw);
    if(text.length>455)return null;
    const frac=/^([+-]?\d{1,210})\/(\d{1,210})$/.exec(text);
    if(frac){const d=BigInt(frac[2]);return d>0n?f({n:BigInt(frac[1]),d,text}):null;}
    const m=/^([+-]?)(?:(\d{1,150})(?:\.(\d{0,150}))?|\.(\d{1,150}))(?:e([+-]?\d{1,3}))?$/i.exec(text);
    if(!m)return null;
    const dec=m[3]??m[4]??'',scale=dec.length-Number(m[5]??0);
    if(Math.abs(scale)>180)return null;
    let n=BigInt((m[2]??'')+dec)*(m[1]==='-'?-1n:1n);
    let d=1n;if(scale>=0)d=10n**BigInt(scale);else n*=10n**BigInt(-scale);
    return f({n,d,text});
  }
  function approx(r){
    if(r.n===0n)return 0;
    const lead=Math.abs(Number(r.n))/Number(r.d);
    if(Number.isFinite(lead))return r.n<0n?-lead:lead;
    const n=String(r.n<0n?-r.n:r.n),d=String(r.d),a=n.slice(0,16),b=d.slice(0,16);
    return Number(a)/Number(b)*10**(n.length-a.length-d.length+b.length)*(r.n<0n?-1:1);
  }
  function sameVal(value,x){
    if(!num(value)||!x)return false;
    if(x.n===0n)return value===0;
    if(value===0)return false;
    const projected=approx(x);
    return Math.abs(value-projected)<=Math.max(Math.abs(value),Math.abs(projected))*3e-12;
  }
  const ratioEq=(arr,target)=>cmp(arr.reduce(sum,zero),target)===0;
  function material(raw,read){
    if(!raw||!read)return null;
    const fields={};
    for(const key of MAT){
      const x=exact(read[key]);
      if(!x||x.n<0n||!sameVal(raw[key],x))return null;
      fields[key]=x;
    }
    if(!ratioEq([fields.water,fields.salt,fields.mineral],fields.total))return null;
    const liquid=sum(fields.water,fields.salt);
    const containsLiquid=liquid.n>0n, containsParticles=fields.mineral.n>0n, containsDissolvedSalt=fields.salt.n>0n;
    if(raw.containsLiquid!==containsLiquid||raw.containsParticles!==containsParticles||
      raw.containsDissolvedSalt!==containsDissolvedSalt||raw.clearWithinModel!==(containsLiquid?!containsParticles:null))return null;
    const v=f(Object.fromEntries(MAT.map(key=>[key,raw[key]])));
    return f({exact:f({...fields,liquid}),v,containsLiquid,containsParticles,containsDissolvedSalt,clearWithinModel:raw.clearWithinModel});
  }
  function batch(raw,id,pore){
    if(!raw||raw.id!==id)return null;
    const dia=exact(raw.diameterExact),e={};
    if(!dia||dia.n<=0n||!sameVal(raw.diameter,dia))return null;
    const order=cmp(dia,pore),relation=order<0?'smaller':order>0?'larger':'equal';
    if(raw.relation!==relation||raw.passes!==(order<0))return null;
    for(const name of ['initial','feed','filter','filtrate']){
      const x=exact(raw.exact?.[name]);
      if(!x||x.n<0n||!sameVal(raw[name],x))return null;
      e[name]=x;
    }
    if(!ratioEq([e.feed,e.filter,e.filtrate],e.initial)||(raw.passes?e.filter.n!==0n:e.filtrate.n!==0n)) return null;
    return f({id,diameter:dia,relation,passes:raw.passes,exact:f(e),filter:raw.filter,filtrate:raw.filtrate,feed:raw.feed,initial:raw.initial});
  }
  function modelRead(q){
    if(!q||q.ok!==true||!q.paramsExact||!q.params||!q.ledgerExact||!own(STAGES,q.status))return null;
    const pore=exact(q.paramsExact.pore),progress=exact(q.paramsExact.progress),parts={};
    if(!pore||pore.n<=0n||!sameVal(q.params.pore,pore)||!progress||progress.n<0n||cmp(progress,hundred)>0||
      !sameVal(q.params.progress,progress))return null;
    const stage=progress.n===0n?'ready':cmp(progress,hundred)===0?'complete':'transferring';
    if(q.status!==stage)return null;
    for(const key of ['initial',...Object.keys(PLACES)]){
      const row=material(q[key],q.ledgerExact[key]);
      if(!row)return null;
      parts[key]=row;
    }
    if(parts.filter.exact.water.n!==0n||parts.filter.exact.salt.n!==0n||
      (stage==='ready'&&(parts.filter.exact.total.n!==0n||parts.filtrate.exact.total.n!==0n))||
      (stage==='complete'&&parts.feed.exact.total.n!==0n))return null;
    for(const k of MAT){
      const rem=exact(q.ledgerExact.residual?.[k]);
      if(!rem||rem.n!==0n||!ratioEq(Object.keys(PLACES).map(x=>parts[x].exact[k]),parts.initial.exact[k]))return null;
    }
    if(!Array.isArray(q.batches)||q.batches.length!==3)return null;
    const grains=IDS.map((id,i)=>batch(q.batches[i],id,pore));
    if(grains.some(x=>!x))return null;
    for(const part of ['initial',...Object.keys(PLACES)]){
      if(!ratioEq(grains.map(b=>b.exact[part]),parts[part].exact.mineral))return null;
    }
    const controlKey=MAT.slice(0,3).map(k=>parts.initial.exact[k].text).concat(grains.map(x=>x.diameter.text)).join('|');
    return f({ok:true,progress,pore,stage,parts:f(parts),batches:f(grains),controlKey,key:controlKey+'|'+pore.text+'|'+progress.text});
  }
  const clearStatus=g=>!g.containsLiquid?'没有液体':g.clearWithinModel?'液体内没有矿物颗粒（模型中清澈）':'液体内还有矿物颗粒';
  function decide(q,opts){
    const pick=opts.prediction;
    if(opts.checked!==true||(pick!=='remains'&&pick!=='gone'))return null;
    const out=q.parts.filtrate,source=q.parts.initial;
    if(!out.containsLiquid)return f({kind:'no-liquid',correct:null,split:false});
    if(!source.containsDissolvedSalt)return f({kind:'no-input-salt',correct:null,split:true});
    const result=out.containsDissolvedSalt?'remains':'gone';
    return f({kind:result,correct:result===pick,split:true});
  }
  const historyPool=new WeakSet();
  function model(opts={}){
    if(!opts||typeof opts!=='object')return f({ok:false});
    const q=modelRead(opts.solution??opts.result);
    if(!q)return f({ok:false});
    const evidence=decide(q,opts);
    const records=f(Array.isArray(opts.records)?opts.records.filter(x=>x&&historyPool.has(x)).slice(0,MAX_RECORDS):[]);
    return f({...q,evidence,records,showMethod:opts.showMethod===true,showGrains:opts.showGrains!==false});
  }
  function mass(val){
    if(val.n===0n)return '0';
    const n=approx(val);
    if(n<.01)return '＜0.01';
    return String(Number(n.toFixed(2)));
  }
  const grams=r=>mass(r)+' g';
  function progressText(q){
    if(q.stage==='ready')return '0%';
    if(q.stage==='complete')return '100%';
    const n=approx(q.progress),rounded=Number(n.toFixed(2));
    return n<.01?'＜0.01%':rounded===100?'接近 100%':String(rounded)+'%';
  }
  const stages=q=>Object.keys(PLACES).map(id=>[id,q.parts[id]]);
  const columns=checked=>checked?['water','salt','mineral','total']:['liquid','mineral','total'];
  function scale(q,g){return String(Number((100*approx(g.exact.total)/approx(q.parts.initial.exact.total)).toFixed(7)))+'%';}
  function outcomeCopy(q){
    const v=q.evidence,liquid=q.parts.filtrate;
    if(!v)return '';
    if(v.kind==='no-liquid')return '还没有滤液，这时不能判断盐去了哪里。先转移一部分再核对。';
    if(v.kind==='no-input-salt')return '原来就没有放盐，不能用这组数据证明盐被过滤掉。可以换有盐的投料再试。';
    if(v.kind==='gone')return '这一刻的滤液账没有已溶盐；请同时核对进料和滤纸两栏。';
    return liquid.clearWithinModel?
      '接收杯里的液体在模型中清澈，但盐账仍有 '+grams(liquid.exact.salt)+' 已溶盐。清澈不能证明它是纯水，更不能判断是否可饮用。':
      '接收杯里还有矿物颗粒，也测得 '+grams(liquid.exact.salt)+' 已溶盐。两项是不同的证据；'+
        // Match the exact lower bound of the existing ideal-pore control.
        (q.batches.some(g=>g.exact.filtrate.n>0n&&cmp(g.diameter,minIdealPore)<0)?
          '本模型孔径最小为 0.02 mm；这组有粒径更小的矿粒，仅调整孔径不能让它变清澈。':
          '可缩小理想孔径，看看外观变清后再读盐账。');
  }
  function result(q){
    const v=q.evidence;
    if(!v)return '';
    return '<div class="wf-e-reveal" data-filtration-feedback="'+v.kind+'" data-correct="'+(v.correct===null?'not-testable':v.correct)+'">'+
      '<strong role="status">'+(v.correct===null?'这组还不能验证预测。':v.correct?'预测与读数一致。':'读数和预测不一样。')+'</strong>'+
      ' <span data-filtration-outcome>'+esc(outcomeCopy(q))+'</span></div>';
  }
  function table(q){
    const reveal=q.evidence?.split===true,keys=columns(reveal);
    return '<table data-filtration-table data-filtration-split="'+reveal+'" aria-label="按位置记录质量（克）"><thead><tr><th scope="col">位置</th>'+
      keys.map(key=>'<th scope="col">'+PARTS[key]+'</th>').join('')+'</tr></thead><tbody>'+
      stages(q).map(([id,g])=>'<tr data-filtration-place="'+id+'"><th scope="row">'+PLACES[id]+
        '<div class="wf-e-meter" aria-hidden="true"><i data-filtration-amount style="width:'+scale(q,g)+'"></i></div></th>'+
        keys.map(key=>'<td data-filtration-part="'+key+'" data-value="'+esc(key==='liquid'?String(approx(g.exact.liquid)):g.exact[key].text)+'">'+esc(mass(g.exact[key]))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function grainText(q,g){
    if(g.exact.initial.n===0n)return '这批投料为 0 g。';
    if(q.stage==='ready')return '尚未转移。';
    return g.passes?'已到接收杯 '+grams(g.exact.filtrate)+'。':'已留在滤纸 '+grams(g.exact.filter)+'。';
  }
  function grainRows(q){
    if(!q.showGrains)return '';
    return '<section class="wf-e-grains" aria-label="三批矿物颗粒"><div class="wf-e-grain-heading">三批矿物颗粒 <small>理想孔径 '+esc(q.pore.text)+' mm</small></div>'+
      '<ul>'+q.batches.map(g=>'<li data-filtration-batch="'+g.id+'" data-relation="'+g.relation+'" data-passes="'+g.passes+'"><strong>'+
        batchSigns[g.id]+' '+g.id.toUpperCase()+' · '+esc(g.diameter.text)+' mm</strong><span>'+relText[g.relation]+
        ' · '+(g.passes?'可通过':'拦住')+'</span><small data-filtration-batch-read>'+esc(grainText(q,g))+'</small></li>').join('')+'</ul></section>';
  }
  function compare(old,q,reveal){
    if(!old||old.controlKey!==q.controlKey||cmp(old.pore,q.pore)===0)return '';
    if(cmp(old.progress,q.progress)!==0)return '两条转移进度不同，不能直接说差值由孔径造成。';
    const a=old.parts.filtrate,b=q.parts.filtrate;
    const summary='同一投料、同一进度：孔径 '+old.pore.text+' → '+q.pore.text+' mm；滤液矿物 '+grams(a.exact.mineral)+' → '+grams(b.exact.mineral)+'。';
    return summary+(reveal?'滤液的已溶盐 '+grams(a.exact.salt)+' → '+grams(b.exact.salt)+'。':'');
  }
  // Pore and progress already belong to each record. Distinguish the
  // initial physical control groups only if the notebook actually mixes
  // them; zero-mass particle diameter settings are not physical conditions.
  const historyControl=q=>q.parts.initial.containsParticles?q.controlKey:q.controlKey.split('|').slice(0,3).join('|');
  function historyConditions(m){
    const input=m.parts.initial.exact,diameters=m.batches.filter(b=>b.exact.initial.n>0n).map(b=>b.diameter.text);
    return '初始水/盐/矿物 '+[input.water.text,input.salt.text,input.mineral.text].join('/')+' g'+
      (diameters.length?'；A/B/C 粒径 '+diameters.join('/')+' mm':'');
  }
  function history(q){
    const reveal=q.evidence?.split===true,groups=new Map();
    q.records.forEach((r,i)=>{
      const key=historyControl(r.snap);
      if(!groups.has(key))groups.set(key,{number:groups.size+1,first:i});
    });
    return '<section class="wf-e-history" aria-label="手动取证记录"><strong>我的取证</strong>'+
      (q.records.length?'<ol>'+q.records.map((r,i)=>{
        const m=r.snap,out=m.parts.filtrate;
        const detail=compare(q.records[i-1]?.snap,m,reveal),group=groups.size>1?groups.get(historyControl(m)):null;
        const label=group?'<span data-filtration-group="'+group.number+'">组'+group.number+' · </span>':'';
        const condition=group?.first===i?'<br><span class="wf-e-note" data-filtration-controls>'+esc(historyConditions(m))+'</span>':'';
        return '<li data-filtration-record="'+(i+1)+'" data-progress="'+esc(m.progress.text)+'"><b>'+label+esc(m.pore.text)+' mm · '+esc(progressText(m))+'</b> · '+
          '投料杯 '+grams(m.parts.feed.exact.total)+'，滤纸 '+grams(m.parts.filter.exact.total)+'，接收杯 '+grams(out.exact.total)+'。'+
          '<br>'+esc(clearStatus(out))+(reveal&&out.containsLiquid?'；水 '+grams(out.exact.water)+'，已溶盐 '+grams(out.exact.salt)+'，矿物 '+grams(out.exact.mineral)+'。':'。')+
          condition+(detail?'<br><span class="wf-e-note">'+esc(detail)+'</span>':'')+'</li>';
      }).join('')+'</ol>':'<p class="wf-e-note">还没有手动记录。</p>')+'</section>';
  }
  const method='<p class="wf-e-note wf-e-method" data-filtration-method>只比较理想孔径和三批矿物颗粒；实际滤纸不一定有同一孔径。这里不包含吸附、湿损、滴速、堵塞或消毒。'+
    '<br><a href="https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html" target="_blank" rel="noopener noreferrer">初中化学实验目录第 17 项（仅过滤一段）</a> · '+
    '<a href="https://openstax.org/books/chemistry-2e/pages/11-1-the-dissolution-process" target="_blank" rel="noopener noreferrer">溶液的组成</a> · '+
    '<a href="https://www.cdc.gov/drinking-water/prevention/about-choosing-home-water-filters.html" target="_blank" rel="noopener noreferrer">不能凭外观判断安全</a></p>';

  const css='<style>'+
    '[data-water-filtration-evidence]{min-width:0;color:#233e51;line-height:1.47;overflow-wrap:anywhere}'+
    '[data-water-filtration-evidence] p{margin:.25rem 0}'+
    '[data-water-filtration-evidence] .wf-e-heading{display:flex;justify-content:space-between;align-items:baseline;gap:.19rem .6rem;flex-wrap:wrap}'+
    '[data-water-filtration-evidence] .wf-e-heading strong{font-size:1rem;color:#183f54}'+
    '[data-water-filtration-evidence] .wf-e-progress{font-weight:760;font-size:.82rem;color:#176758}'+
    '[data-water-filtration-evidence] .wf-e-note{font-size:.8rem;color:#3f5e6e}'+
    '[data-water-filtration-evidence] .wf-e-clear{font-size:.88rem;font-weight:760;color:#206075;margin:.37rem 0}'+
    '[data-water-filtration-evidence] table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:.82rem;letter-spacing:0;margin:.28rem 0}'+
    '[data-water-filtration-evidence] th,[data-water-filtration-evidence] td{padding:.32rem .17rem;border-bottom:1px solid #deebeb;text-align:center;vertical-align:middle}'+
    '[data-water-filtration-evidence] th:first-child{text-align:left;padding-left:.22rem;width:25%}'+
    '[data-water-filtration-evidence] thead{color:#285068;background:#eff7f7}'+
    '[data-water-filtration-evidence] td{font-weight:730;font-variant-numeric:tabular-nums;color:#24465b}'+
    '[data-water-filtration-evidence] [data-filtration-part="total"]{color:#174964;font-weight:850}'+
    '[data-water-filtration-evidence] .wf-e-meter{background:#f0f1e7;height:4px;border-radius:20px;margin-top:.13rem;max-width:3.5rem;overflow:hidden}'+
    '[data-water-filtration-evidence] .wf-e-meter i{display:block;height:100%;background:#22797c;border-radius:20px}'+
    '[data-water-filtration-evidence] .wf-e-reveal{font-size:.86rem;background:#edf8f2;border-left:3px solid #398572;padding:.36rem .47rem;border-radius:5px;margin:.32rem 0}'+
    '[data-water-filtration-evidence] .wf-e-grains{border-top:1px solid #dbe7e9;margin-top:.46rem;padding-top:.32rem}'+
    '[data-water-filtration-evidence] .wf-e-grain-heading{font-size:.86rem;font-weight:760;display:flex;justify-content:space-between;gap:.26rem;flex-wrap:wrap}'+
    '[data-water-filtration-evidence] .wf-e-grains ul{list-style:none;padding:0;margin:.22rem 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8.6rem),1fr));gap:.28rem}'+
    '[data-water-filtration-evidence] .wf-e-grains li{display:grid;gap:.06rem;border-radius:8px;background:#f6f9fc;border:1px solid #deebee;padding:.25rem .33rem;font-size:.79rem;color:#325466}'+
    '[data-water-filtration-evidence] .wf-e-grains li strong{color:#234c60}[data-water-filtration-evidence] .wf-e-grains li small{font-size:.74rem;color:#496676}'+
    '[data-water-filtration-evidence] .wf-e-history{border-top:1px solid #dbe7e9;font-size:.82rem;margin-top:.4rem;padding-top:.31rem}'+
    '[data-water-filtration-evidence] .wf-e-history ol{padding-inline-start:1.37rem;margin:.18rem 0}[data-water-filtration-evidence] .wf-e-history li{margin:.19rem 0}'+
    '[data-water-filtration-evidence] .wf-e-method a{color:#14627a;text-underline-offset:3px}'+
    '</style>';
  const set=(o,k,v)=>{if(o.getAttribute(k)!==v)o.setAttribute(k,v);};
  const txt=(o,v)=>{if(o.textContent!==v)o.textContent=v;};
  const progressLine=q=>STAGES[q.stage]+' · '+progressText(q);
  function filtrateSaltPercent(q){
    const out=q.parts.filtrate;
    if(!out.containsLiquid)return '—';
    // A salted run keeps its answer out of the DOM until the actual check.
    // With no salt committed in the initial mix there is no hidden answer.
    if(!q.evidence?.split&&q.parts.initial.containsDissolvedSalt)return null;
    const salt=out.exact.salt,solution=out.exact.liquid;
    const n=salt.n*solution.d*10000n,d=salt.d*solution.n;
    if(n===0n)return '0%';
    if(n<d)return '＜0.01%';
    const hundredths=(2n*n+d)/(2n*d);
    return (hundredths/100n)+'.'+String(hundredths%100n).padStart(2,'0')+'%';
  }
  function clarityLine(q){
    const percent=filtrateSaltPercent(q);
    return '接收杯：'+clearStatus(q.parts.filtrate)+'。'+(percent===null?'':' 已溶盐÷（水＋盐）：'+percent);
  }
  const seen=new WeakMap();
  function rootKey(q){
    return [q.controlKey,q.pore.text,q.evidence?.kind,q.evidence?.correct,q.evidence?.split,
      q.parts.filtrate.clearWithinModel,q.showGrains,q.showMethod,...q.records.map(r=>r.key)].join('|');
  }
  function patch(host,q){
    const progress=host.querySelector('[data-filtration-progress]');
    const clarity=host.querySelector('[data-filtration-clarity]');
    const out=q.evidence?host.querySelector('[data-filtration-outcome]'):null;
    const rows=stages(q).map(([id,g])=>{
      const node=host.querySelector('[data-filtration-place="'+id+'"]');
      if(!node)return null;
      const bar=node.querySelector('[data-filtration-amount]');
      const cells=columns(q.evidence?.split===true).map(key=>({key,cell:node.querySelector('[data-filtration-part="'+key+'"]')}));
      return bar&&cells.every(x=>x.cell)?{g,bar,cells}:null;
    });
    const grainNodes=q.showGrains?q.batches.map(g=>{
      const item=host.querySelector('[data-filtration-batch="'+g.id+'"]');
      return {g,node:item?.querySelector('[data-filtration-batch-read]')};
    }):[];
    if(!progress||!clarity||q.evidence&&!out||rows.some(x=>!x)||grainNodes.some(x=>!x.node))return false;
    txt(progress,progressLine(q));set(progress,'data-filtration-progress',q.progress.text);
    txt(clarity,clarityLine(q));
    if(out)txt(out,outcomeCopy(q));
    for(const row of rows){
      set(row.bar,'style','width:'+scale(q,row.g));
      for(const {key,cell} of row.cells){
        const exact=row.g.exact[key];
        txt(cell,mass(exact));
        set(cell,'data-value',key==='liquid'?String(approx(exact)):exact.text);
      }
    }
    for(const {g,node} of grainNodes)txt(node,grainText(q,g));
    return true;
  }
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host))return false;
    const q=model(opts),old=seen.get(host),key=q.ok?rootKey(q):'invalid';
    if(q.ok&&old?.key===key&&typeof host.querySelector==='function'&&patch(host,q))return true;
    const html=q.ok?'<section data-water-filtration-evidence><div class="wf-e-heading"><strong>同一份投料的质量账</strong>'+
      '<span class="wf-e-progress" data-filtration-progress="'+esc(q.progress.text)+'">'+esc(progressLine(q))+'</span></div>'+
      '<p class="wf-e-note">单位：g，不计器材自重。短线以初始投料总量为同一满格。</p>'+
      table(q)+'<p class="wf-e-note" data-filtration-conservation="true">初始 '+grams(q.parts.initial.exact.total)+'；三处合计 '+grams(q.parts.initial.exact.total)+
      '。小数显示四舍五入，守恒按未舍入的模型值核对。</p>'+
      '<p class="wf-e-clear" data-filtration-clarity>'+esc(clarityLine(q))+'</p>'+
      (q.evidence?result(q):'<p class="wf-e-note">'+(q.parts.initial.containsDissolvedSalt?'先预测，再核对滤液组成。':'这组未加盐，只作对照。要检验盐的去向，请先在实验条件中加入已溶盐。')+'</p>')+
      grainRows(q)+(q.showMethod?method:'')+history(q)+
      '<p class="wf-e-note">本模型不检验饮用安全。</p></section>':
      '<section data-water-filtration-evidence data-filtration-invalid="true"><p>还没有有效的质量账。</p></section>';
    if(old?.html!==html){host.innerHTML=css+html;seen.set(host,{key,html});}
    return q.ok;
  }

  function create(){
    const records=[],keys=new Set();
    function record(solution){
      const q=modelRead(solution);
      if(!q)return f({ok:false,code:'invalid'});
      if(keys.has(q.key))return f({ok:false,code:'duplicate'});
      if(records.length>=MAX_RECORDS)return f({ok:false,code:'full'});
      const note=f({key:q.key,snap:q});
      keys.add(q.key);records.push(note);historyPool.add(note);
      return f({ok:true,record:note});
    }
    const getRecords=()=>f(records.slice());
    function clear(){const n=records.length;records.length=0;keys.clear();return n;}
    return f({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return f({model,render,create,MAX_RECORDS});
});
