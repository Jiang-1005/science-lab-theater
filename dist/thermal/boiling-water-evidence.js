/* Paired ideal-water observations. All points and energy readings come from the model. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.BoilingWaterEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=Object.freeze, own=(o,k)=>!!o&&Object.hasOwn(o,k);
  const MAX_RECORDS=16, D=f({w:396,h:185,l:43,r:372,t:22,b:150}), TMAX=1800;
  const KEYS=f(['power','mass','initialTemperature','pressure']);
  const NAMES=f({a:'甲 A',b:'乙 B'});
  const HUES=f({a:'#146973',b:'#963852'});
  const PHASE=f({unpowered:'无净输入',heating:'还没沸腾','at-boil':'刚到沸点',boiling:'正在沸腾',dry:'无液水'});
  const CHANGE_NAMES=f({power:'净功率',mass:'初始水量',initialTemperature:'起始水温',pressure:'环境气压'});
  const UNITS=f({
    temperature:f({mark:'T',label:'液态水温度',unit:'°C',max:100,ticks:[0,25,50,75,100],digits:2}),
    remaining:f({mark:'M',label:'剩余液态水质量',unit:'g',max:250,ticks:[0,50,100,150,200,250],digits:2})
  });
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=n=>typeof n==='number'&&Number.isFinite(n);
  const axisX=t=>D.l+(D.r-D.l)*Math.max(0,Math.min(TMAX,t))/TMAX;
  const axisY=(n,max)=>D.b-(D.b-D.t)*Math.max(0,Math.min(max,n))/max;
  const pos=n=>Number(n.toFixed(7));
  const sv=(v,p)=>String(Number(v.toFixed(p)));
  const close=(a,b)=>Math.abs(a-b)<=3e-9*Math.max(Math.abs(a),Math.abs(b),1);
  const exactNumber=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d{1,3})?$/i;
  function decimal(raw){
    const s=String(raw);
    if(s.length>1305) return null;
    const fraction=/^([+-]?\d{1,650})\/(\d{1,650})$/.exec(s);
    if(fraction){
      const d=BigInt(fraction[2]);
      return d>0n?f({n:BigInt(fraction[1]),d,text:s}):null;
    }
    if(s.length>200||!exactNumber.test(s)) return null;
    const [mantissa,exponent]=s.toLowerCase().split('e');
    const [whole,part='']=mantissa.replace(/^[+-]/,'').split('.');
    const exp=Number(exponent||0)-part.length;
    if(Math.abs(exp)>200) return null;
    let m=BigInt((whole+part)||'0')*(mantissa.startsWith('-')?-1n:1n),denom=1n;
    if(exp<0) denom=10n**BigInt(-exp);else m*=10n**BigInt(exp);
    return f({n:m,d:denom,text:s});
  }
  const cmp=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  function approximate(r){
    if(r.n===0n)return 0;
    const n=String(r.n<0n?-r.n:r.n),d=String(r.d);
    const leadN=n.slice(0,16),leadD=d.slice(0,16),shift=(n.length-leadN.length)-(d.length-leadD.length);
    return Number(leadN)/Number(leadD)*10**shift*(r.n<0n?-1:1);
  }
  function timeReading(t,exact){
    const p=num(t)?decimal(exact??t):null;
    return p&&p.n>=0n&&p.n<=1800n*p.d&&t>=0&&t<=1800&&close(t,approximate(p))?f({t,exact:p}):null;
  }
  function settings(q){
    const exact={}, values=[];
    for(const id of ['a','b']){
      const p=q.params?.[id]??q.groups?.[id];
      if(!p)return null;
      exact[id]={};
      for(const key of KEYS){
        const val=p[key],raw=q.paramsExact?.[id]?.[key]??val;
        const v=num(val)?decimal(raw):null;
        if(!v||!close(val,approximate(v))) return null;
        exact[id][key]=v; values.push(v.text);
      }
      f(exact[id]);
    }
    return f({exact:f(exact),key:values.join('|')});
  }
  function event(q){
    if(q===null||q===undefined) return null;
    const t=q.time;if(!num(t)||t<0||typeof q.inWindow!=='boolean') return null;
    const exact=decimal(q.exact??t);
    if(!exact||exact.n<0n||!close(t,approximate(exact))||q.inWindow!==(exact.n<=1800n*exact.d)) return null;
    return f({t,exact,inWindow:q.inWindow});
  }
  function group(q,id){
    if(!q||!own(PHASE,q.phase))return null;
    const nums=[q.power,q.mass,q.initialTemperature,q.pressure,q.boilingPoint,q.remainingMass,q.energyIn,q.sensibleEnergy,q.latentEnergy];
    if(nums.some(n=>!num(n)||n<0)||q.boilingPoint>100.00000001||q.remainingMass>q.mass+1e-8||
      !close(q.energyIn,q.sensibleEnergy+q.latentEnergy)) return null;
    const dry=q.phase==='dry';
    if(dry?(q.temperature!==null||q.remainingMass!==0):(q.temperature===null||!num(q.temperature)||
      q.temperature<0||q.temperature>100.00000001||q.remainingMass<=0)) return null;
    const boil=event(q.events?.boil),gone=event(q.events?.dry);
    const zero=q.power===0;
    if(zero?(q.phase!=='unpowered'||boil||gone):(!boil||!gone||cmp(boil.exact,gone.exact)>=0)) return null;
    const boilingPoint=decimal(q.boilingPointExact??q.boilingPoint);
    if(!boilingPoint||!close(approximate(boilingPoint),q.boilingPoint))return null;
    return f({id,phase:q.phase,temperature:q.temperature,remaining:q.remainingMass,energy:q.energyIn,sensible:q.sensibleEnergy,
      latent:q.latentEnergy,boilingPoint:q.boilingPoint,boilingPointExact:boilingPoint,boil,gone,pressure:q.pressure,power:q.power});
  }
  function snapshot(q){
    if(!q||q.ok!==true) return null;
    const clock=timeReading(q.t,q.paramsExact?.t??q.tExact);
    const a=group(q.groups?.a,'a'),b=group(q.groups?.b,'b'),conf=settings(q);
    if(!clock||!a||!b||!conf) return null;
    const boilingPointOrder=cmp(a.boilingPointExact,b.boilingPointExact);
    if(q.boilingPointOrder!==undefined&&q.boilingPointOrder!==boilingPointOrder)return null;
    const changed=f(KEYS.filter(k=>cmp(conf.exact.a[k],conf.exact.b[k])!==0));
    return f({ok:true,t:clock.t,time:clock.exact,a,b,conf,changed,boilingPointOrder});
  }
  const seriesCache=new WeakMap();
  function curveSerie(series){
    if(!series||series.ok!==true||typeof series!=='object') return null;
    if(seriesCache.has(series))return seriesCache.get(series);
    const ts=series.times,A=series.groups?.a,B=series.groups?.b,conf=settings(series);
    if(!Array.isArray(ts)||!Array.isArray(A)||!Array.isArray(B)||ts.length<2||ts.length>250||A.length!==ts.length||B.length!==ts.length||!conf||
      ts[0]!==0||ts.at(-1)!==TMAX) return null;
    const data={a:[],b:[]};let last;
    for(let i=0;i<ts.length;i++){
      const time=timeReading(ts[i],series.timesExact?.[i]);
      if(!time||(last&&cmp(last,time.exact)>=0)) return null;
      for(const [id,raw] of [['a',A[i]],['b',B[i]]]){
        if(!raw||!own(PHASE,raw.phase)||!num(raw.remainingMass)||raw.remainingMass<0||raw.remainingMass>250||
          (raw.phase==='dry'?(raw.temperature!==null||raw.remainingMass!==0):
            (!num(raw.temperature)||raw.temperature<0||raw.temperature>100||raw.remainingMass<=0))) return null;
        if(data[id].at(-1)?.phase==='dry'&&raw.phase!=='dry')return null;
        data[id].push(f({...time,temp:raw.temperature,mass:raw.remainingMass,phase:raw.phase}));
      }
      last=time.exact;
    }
    const prepared=f({conf,a:f(data.a),b:f(data.b),raw:series});
    if(Object.isFrozen(series)&&Object.isFrozen(series.times)&&Object.isFrozen(A)&&Object.isFrozen(B))seriesCache.set(series,prepared);
    return prepared;
  }

  const chooseMode=m=>m==='temperature'?[m]:m==='remaining'||m==='mass'?['remaining']:['temperature','remaining'];
  const okEarlier=x=>x==='a'||x==='b'||x==='same'||x==='neither';
  const okHotter=x=>x==='a'||x==='b'||x==='same';
  function answerEarlier(q){
    const a=q.a.boil?.inWindow===true?q.a.boil:null,b=q.b.boil?.inWindow===true?q.b.boil:null;
    if(!a&&!b)return 'neither';
    if(!b)return 'a';if(!a)return 'b';
    const o=cmp(a.exact,b.exact);
    return o<0?'a':o>0?'b':'same';
  }
  function answerHotter(q){
    const o=q.boilingPointOrder;
    return o>0?'a':o<0?'b':'same';
  }
  const checks=(opt,k)=>opt===true||opt?.[k]===true;
  function verdict(q,opts){
    const picks=opts.prediction||{};
    const result={};
    if(checks(opts.checked,'earlier')&&okEarlier(picks.earlier)){
      const answer=answerEarlier(q);
      const note=answer==='same'?'两杯在观察窗内同时到达沸点。':
        answer==='neither'?'30 分钟内两杯都没到沸点。':NAMES[answer]+'先在观察窗内到达沸点。';
      result.earlier=f({answer,correct:answer===picks.earlier,note});
    }
    if(checks(opts.checked,'hotter')&&okHotter(picks.hotter)){
      const answer=answerHotter(q);
      const note=answer==='same'?(q.changed.includes('pressure')?'按模型计算精度，两杯的沸点相同。':
        '本模型中同气压的两杯，沸点相同。'):NAMES[answer]+'所在的示意环境气压更高，模型沸点更高。';
      result.hotter=f({answer,correct:answer===picks.hotter,note});
    }
    return f(result);
  }
  const observations=new WeakSet();
  function model(opts={}){
    if(!opts||typeof opts!=='object')return f({ok:false});
    const q=snapshot(opts.solution);
    if(!q)return f({ok:false});
    const s=curveSerie(opts.series);
    const records=Array.isArray(opts.records)?opts.records.filter(x=>x&&observations.has(x)).slice(0,MAX_RECORDS):[];
    return f({...q,series:s?.conf.key===q.conf.key?s:null,modes:f(chooseMode(opts.mode)),showFull:opts.showFull===true,
      feedback:verdict(q,opts),revisitBoil:opts.revisitBoil===true,showMethod:opts.showMethod===true,records:f(records)});
  }

  const format=(v,p)=>{
    if(v===null)return '无液水';
    if(v>0&&v<10**(-p))return '＜'+String(10**(-p));
    return sv(v,p);
  };
  function temperatureLabel(g){
    if(g.temperature===null)return '不读水温';
    const shown=format(g.temperature,2),threshold=format(g.boilingPoint,2);
    if(g.phase==='heating'&&shown===threshold){
      const exact=g.boilingPointExact;
      if(exact.n*100n%exact.d===0n)return '略低于 '+threshold+' °C';
      return '略低于沸点（平台约 '+threshold+' °C）';
    }
    return shown+' °C';
  }
  function heatParts(total,sensible,latent){
    const [t,s,l]=[total,sensible,latent].map(v=>format(v,1));
    // Compare the printed tenths, not a second rounding of the model.
    // A ＜0.1 readout already discloses its own precision limit.
    const printedTenths=[t,s,l].map(v=>Math.round(Number(v)*10));
    const [tt,ss,ll]=printedTenths;
    const approx=printedTenths.every(Number.isFinite)&&tt!==ss+ll;
    return {total:(approx?'约 ':'')+t+' J',sensible:s+' J',latent:l+' J'};
  }
  const timeText=q=>{
    const v=q.time,ms=v.n*1000n/v.d;
    const value=Number(ms)/1000;
    if(ms===0n&&v.n>0n)return '＜0.001 s';
    if(v.n*1000n%v.d!==0n)return sv(value,3)+' s（截到毫秒）';
    return sv(value,3)+' s';
  };
  const endpoint=(evt)=>evt?.inWindow===true?timeText({time:evt.exact}):'窗内未到';
  function configKey(q,seriesId){
    return [q.conf.key,seriesId,q.modes.join(':'),q.showFull,
      Object.keys(q.feedback).map(k=>k+':'+q.feedback[k].answer+':'+q.feedback[k].correct).join(','),
      q.revisitBoil,q.showMethod,q.records.map(x=>x.key).join(',')].join('|');
  }
  const pathCache=new WeakMap();
  function pathInfo(data,id,kind,groupView){
    const spec=UNITS[kind], rows=data[id], temperature=kind==='temperature';
    const lines=[];
    let end=null;
    for(const row of rows){
      const value=temperature?row.temp:row.mass;
      if(value===null){
        const dry=groupView.gone;
        if(temperature&&dry?.inWindow&&lines.length&&cmp(row.exact,dry.exact)===0){
          end=f({x:pos(axisX(dry.t)),y:pos(axisY(groupView.boilingPoint,spec.max)),time:dry.exact.text});
          lines.push('L'+end.x+' '+end.y);
        }
        break;
      }
      lines.push((lines.length?'L':'M')+pos(axisX(row.t))+' '+pos(axisY(value,spec.max)));
    }
    return f({path:lines.join(' '),end});
  }
  function graphData(q,kind){
    if(!q.series)return null;
    let data=pathCache.get(q.series);
    if(!data){data={};pathCache.set(q.series,data);}
    if(!data[kind]) data[kind]=f({a:pathInfo(q.series,'a',kind,q.a),b:pathInfo(q.series,'b',kind,q.b)});
    return data[kind];
  }
  function curve(q,id,kind){
    const data=graphData(q,kind)?.[id];
    if(!data)return '';
    const hue=HUES[id];
    return '<path data-boiling-water-line="'+id+'" fill="none" stroke="'+hue+'" stroke-width="'+(id==='a'?'2.55':'2.35')+
      '" stroke-linejoin="round" stroke-linecap="round" '+(id==='b'?'stroke-dasharray="6 4" ':'')+'d="'+data.path+'"/>';
  }
  const seeDry=(q,id)=>q.showFull||!!q[id].gone&&cmp(q.time,q[id].gone.exact)>=0;
  function dryLimit(q,id,kind){
    const end=graphData(q,kind)?.[id]?.end;
    if(!end)return '';
    const visible=seeDry(q,id);
    // Keep B's existing diamond identity at the exact terminal point. Its
    // open centre leaves A's coincident endpoint visible.
    if(id==='b')return '<path data-boiling-water-dry-limit="'+id+'" data-time="'+esc(end.time)+'" transform="translate('+end.x+' '+end.y+')" d="M0 -7L7 0L0 7L-7 0Z" fill="none" stroke="'+HUES[id]+
      '" stroke-width="1.65" visibility="'+(visible?'visible':'hidden')+'"'+(visible?'':' style="display:none"')+
      '><title>到无液水前的曲线端点，不是干后温度</title></path>';
    return '<circle data-boiling-water-dry-limit="'+id+'" data-time="'+esc(end.time)+'" cx="'+end.x+'" cy="'+end.y+'" r="3.8" fill="#fffefa" stroke="'+HUES[id]+
      '" stroke-width="1.65" visibility="'+(visible?'visible':'hidden')+'"'+(visible?'':' style="display:none"')+
      '><title>到无液水前的曲线端点，不是干后温度</title></circle>';
  }
  // B's own shape stays centred on its sample. Where its outline meets
  // A's actual visible marker, place that outline behind A's filled circle.
  function markerOverlap(q,kind){
    const spec=UNITS[kind],b=q.b[kind];
    if(b===null)return '';
    const x=pos(axisX(q.t)),y=pos(axisY(b,spec.max));
    const meets=(px,py,r)=>{
      const dx=Math.abs(px-x),dy=Math.abs(py-y),
        t=Math.max(0,Math.min(1,(dx-dy+7)/14));
      return Math.hypot(dx-7*t,dy-7*(1-t))<=r+3.7/2;
    };
    const end=graphData(q,kind)?.a?.end;
    if(end&&seeDry(q,'a')&&meets(end.x,end.y,3.8+1.65/2))return 'dry';
    const a=q.a[kind];
    return a!==null&&meets(x,pos(axisY(a,spec.max)),4.3+1)?'live':'';
  }
  function marker(q,id,kind){
    const spec=UNITS[kind],v=q[id][kind],x=pos(axisX(q.t)),y=v===null?0:pos(axisY(v,spec.max));
    const shape=id==='a'?'<circle cx="0" cy="0" r="4.3" fill="#fffdf9" stroke="'+HUES[id]+'" stroke-width="2"/>':
      '<path data-boiling-water-marker-halo="b" d="M0 -7L7 0L0 7L-7 0Z" fill="none" stroke="#fff" stroke-width="'+(markerOverlap(q,kind)?0:3.7)+'"/><path d="M0 -7L7 0L0 7L-7 0Z" fill="none" stroke="'+
      HUES[id]+'" stroke-width="1.8"/>';
    return '<g data-boiling-water-marker="'+id+'" data-reading="'+(v===null?'no-liquid':v)+'" transform="translate('+x+' '+y+')"'+
      (v===null?' visibility="hidden" style="display:none"':'')+'>'+shape+'</g>';
  }
  function markers(q,kind){
    const da=dryLimit(q,'a',kind),db=dryLimit(q,'b',kind),a=marker(q,'a',kind),b=marker(q,'b',kind),
      overlap=markerOverlap(q,kind);
    return overlap==='dry'?b+da+db+a:overlap==='live'?da+db+b+a:da+db+a+b;
  }
  function chartLabel(q,kind){
    const spec=UNITS[kind],read=id=>kind==='temperature'?
      q[id].temperature===null?'无液水':temperatureLabel(q[id]):format(q[id][kind],spec.digits)+' '+spec.unit;
    return spec.label+'，共同时间0到1800秒，当前 '+timeText(q)+'，甲 '+read('a')+'，乙 '+read('b');
  }
  function drawing(q,kind,instance){
    const spec=UNITS[kind],now=pos(axisX(q.t)),clip=instance+'-'+spec.mark;
    const grid=spec.ticks.map(v=>{
      const y=pos(axisY(v,spec.max));
      return '<path d="M'+D.l+' '+y+'H'+D.r+'" stroke="#dce9e9"/><text x="34" y="'+(y+4)+'" fill="#4b6470" text-anchor="end" font-size="12">'+v+'</text>';
    }).join('')+[0,450,900,1350,1800].map(t=>{
      const x=pos(axisX(t));
      return '<path d="M'+x+' '+D.t+'V'+D.b+'" stroke="#e7eded"/><text x="'+x+'" y="168" fill="#41606e" text-anchor="middle" font-size="12">'+t+'</text>';
    }).join('');
    const ext=q.showFull?D.r+3:now;
    return '<section class="bw-e-chart"><strong>'+spec.label+' <small>（'+spec.unit+'）</small></strong>'+
      '<svg data-boiling-water-chart="'+kind+'" role="img" viewBox="0 0 '+D.w+' '+D.h+'" xmlns="http://www.w3.org/2000/svg" aria-label="'+esc(chartLabel(q,kind))+'">'+
      '<defs><clipPath id="'+clip+'" clipPathUnits="userSpaceOnUse"><rect data-boiling-water-clip="true" x="'+(D.l-3)+'" y="0" width="'+pos(ext-D.l+3)+'" height="'+D.h+'"/></clipPath></defs>'+
      '<rect x="0" y="0" width="'+D.w+'" height="'+D.h+'" rx="12" fill="#fafdfe"/><g font-family="system-ui,-apple-system,Microsoft YaHei,sans-serif">'+grid+
      '<path d="M'+D.l+' '+D.t+'V'+D.b+'H'+D.r+'" stroke="#92adb5" fill="none"/>'+
      '<g clip-path="url(#'+clip+')">'+curve(q,'a',kind)+curve(q,'b',kind)+'</g>'+
      '<g data-boiling-water-cursor="'+esc(q.time.text)+'" transform="translate('+now+' 0)"><path d="M0 '+(D.t-5)+'V'+(D.b+3)+
      '" stroke="#496980" stroke-width="1.3" stroke-dasharray="3 3"/><path d="M-3 14H3L0 19Z" fill="#496980"/></g>'+
      markers(q,kind)+
      '<text x="'+D.r+'" y="181" text-anchor="end" fill="#4d6b78" font-size="10">共用时间 s</text></g></svg></section>';
  }

  const CSS='<style>'+
    '[data-boiling-water-evidence]{min-inline-size:0;overflow-wrap:anywhere;color:#20384b;font:inherit;line-height:1.42}'+
    '[data-boiling-water-evidence] p{margin:.28rem 0}'+
    '[data-boiling-water-evidence] .bw-e-header{display:flex;justify-content:space-between;align-items:baseline;gap:.2rem .55rem;flex-wrap:wrap}'+
    '[data-boiling-water-evidence] .bw-e-now{font-weight:770;font-size:.85rem;color:#17646a}'+
    '[data-boiling-water-evidence] .bw-e-note{font-size:.79rem;color:#486373}'+
    '[data-boiling-water-evidence] .bw-e-controls{font-size:.82rem;color:#244c5b}'+
    '[data-boiling-water-evidence] .bw-e-key{display:flex;flex-wrap:wrap;gap:.15rem .75rem;font-size:.82rem;color:#315166;margin-top:.12rem}'+
    '[data-boiling-water-evidence] .bw-e-a{font-weight:790;color:#146973}[data-boiling-water-evidence] .bw-e-b{font-weight:790;color:#963852}'+
    '[data-boiling-water-evidence] .bw-e-graphs,[data-boiling-water-evidence] .bw-e-now-readings{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:.45rem}'+
    '[data-boiling-water-evidence] .bw-e-chart{min-width:0;border:1px solid #dce9ec;border-radius:10px;background:#fafdfe;padding:.33rem .34rem .12rem}'+
    '[data-boiling-water-evidence] .bw-e-chart>strong{display:block;padding-left:.2rem;color:#234357;font-size:.92rem}'+
    '[data-boiling-water-evidence] svg{display:block;width:100%;height:auto}'+
    '[data-boiling-water-evidence] .bw-e-now-readings{margin-top:.43rem}'+
    '[data-boiling-water-evidence] .bw-e-heat-share{grid-column:1/-1;max-width:396px;margin:.08rem auto 0}'+
    '[data-boiling-water-evidence] .bw-e-cup{border:1px solid #d5e7ed;border-radius:9px;padding:.28rem .43rem;background:#f6fbfd;font-size:.83rem;min-width:0}'+
    '[data-boiling-water-evidence] .bw-e-cup strong{font-size:.87rem}[data-boiling-water-evidence] .bw-e-cup-value{font-weight:770;color:#254858}'+
    '[data-boiling-water-evidence] .bw-e-result{margin:.44rem 0;border-left:3px solid #317989;background:#ecf6f6;border-radius:5px;padding:.32rem .45rem;font-size:.84rem}'+
    '[data-boiling-water-evidence] [data-bw-boil-jump]{max-inline-size:100%;white-space:normal;text-align:start;color:#216985;font-size:inherit}'+
    '[data-boiling-water-evidence] .bw-e-history{margin-top:.5rem;border-top:1px solid #dbe7e8;padding-top:.28rem;font-size:.81rem}'+
    '[data-boiling-water-evidence] .bw-e-history ol{padding-inline-start:1.35rem;margin:.15rem 0}[data-boiling-water-evidence] .bw-e-history li{margin:.23rem 0}'+
    '[data-boiling-water-evidence] .bw-e-method a{color:#216985;text-underline-offset:3px}'+
    '</style>';
  const reading=(g,exposed=false)=>PHASE[g.phase]+' · '+(exposed?'探头露出 · 模型水温 ':'')+temperatureLabel(g)+' · 剩 '+format(g.remaining,2)+' g';
  function ledger(g){
    const heat=heatParts(g.energy,g.sensible,g.latent);
    return '已输入 '+heat.total+'：升温 '+heat.sensible+'，汽化 '+heat.latent;
  }
  // The two bars share one absolute scale, fixed for the applied conditions
  // over the whole observation window. The pre-existing Core dry events
  // stop net input at water exhaustion, not at an assumed heater runtime.
  const HEAT_WIDTH=315,HEAT_LEFT=36;
  function heatVisual(q){
    const endpoint=g=>g.power===0?0:g.power*Math.min(TMAX,g.gone.t);
    const end=Math.max(endpoint(q.a),endpoint(q.b));
    if(!num(end)||end<0)return null;
    const step=end>0?10**(Math.floor(Math.log10(end))-1):0,
      max=step>0?Math.max(end,Math.ceil(end/step)*step):end;
    if(!num(max)||max<0)return null;
    const rows=[];
    for(const id of ['a','b']){
      const g=q[id];
      if((max===0&&g.energy!==0)||(max>0&&g.energy-max>max*3e-9))return null;
      // Draw genuine zero as zero; a subpixel positive quantity never
      // receives a minimum visible width. Only contain floating roundoff.
      const sensible=max>0?Math.min(HEAT_WIDTH,HEAT_WIDTH*g.sensible/max):0,
        latent=max>0?Math.min(HEAT_WIDTH-sensible,HEAT_WIDTH*g.latent/max):0;
      rows.push({id,sensible,latent,heat:g});
    }
    const limit=max>=1000?Number((max/1000).toPrecision(4))+' kJ':Number(max.toPrecision(4))+' J',
      scale='共尺 '+(max===0?'0 J':'0–'+limit);
    return {max,scale,rows,aria:'两杯净输入热量同一固定尺度。'+scale+'。'+
      rows.map(r=>NAMES[r.id]+' '+ledger(r.heat)).join('；')};
  }
  function heatGraphic(q){
    const v=heatVisual(q);if(!v)return '';
    const line=(r,i)=>{
      const y=21+i*16;
      return '<text x="5" y="'+(y+10.8)+'" fill="'+HUES[r.id]+'" font-size="14" font-weight="720">'+NAMES[r.id][0]+'</text>'+
        '<rect x="'+HEAT_LEFT+'" y="'+y+'" width="'+HEAT_WIDTH+'" height="11" fill="#e1e8e9" rx="2"/>'+
        '<rect data-boiling-water-heat="'+r.id+'-sensible" data-energy-j="'+r.heat.sensible+'" x="'+HEAT_LEFT+'" y="'+y+'" width="'+r.sensible+'" height="11" fill="#286d75"/>'+
        '<rect data-boiling-water-heat="'+r.id+'-latent" data-energy-j="'+r.heat.latent+'" x="'+(HEAT_LEFT+r.sensible)+'" y="'+y+'" width="'+r.latent+'" height="11" fill="#b06b2c"/>';
    };
    return '<svg class="bw-e-heat-share" data-boiling-water-heat-domain="'+v.max+'" viewBox="0 0 360 51" role="img" aria-label="'+esc(v.aria)+
      '" font-family="system-ui, Microsoft YaHei, Noto Sans CJK SC, sans-serif">'+
      '<rect x="5" y="5" width="10" height="10" fill="#286d75"/><text x="20" y="14" fill="#286d75" font-size="15">升温</text>'+
      '<rect x="60" y="5" width="10" height="10" fill="#b06b2c"/><text x="75" y="14" fill="#864d18" font-size="15">汽化</text>'+
      '<text data-boiling-water-heat-scale x="351" y="14" text-anchor="end" font-size="15" fill="#315166">'+esc(v.scale)+'</text>'+
      v.rows.map(line).join('')+'</svg>';
  }
  function row(g){
    return '<div class="bw-e-cup" data-boiling-water-current-cup="'+g.id+'" data-phase="'+g.phase+'"><strong class="bw-e-'+g.id+'">'+NAMES[g.id]+'</strong>'+
      '<p class="bw-e-cup-value" data-boiling-water-state>'+esc(reading(g))+'</p><p class="bw-e-note" data-boiling-water-ledger>'+esc(ledger(g))+'</p></div>';
  }
  function feedback(q){
    return Object.entries(q.feedback).map(([kind,test])=>{
      const earlier=kind==='earlier';const vals=[q.a,q.b].map(g=>earlier?endpoint(g.boil):format(g.boilingPoint,2)+' °C');
      const near=test.answer!=='same'&&test.answer!=='neither'&&vals[0]===vals[1];
      const value=(id,i)=>earlier&&q.revisitBoil&&q[id].boil?.inWindow===true?
        '<button type="button" data-bw-boil-jump="'+id+'" data-bw-boil-time="'+esc(q[id].boil.exact.text)+'" aria-label="看'+NAMES[id]+'刚到沸点的时刻：'+esc(vals[i])+'" title="看刚到沸点的双杯">看 '+esc(vals[i])+'</button>':esc(vals[i]);
      return '<div class="bw-e-result" data-boiling-water-feedback="'+kind+'" data-answer="'+test.answer+'" data-correct="'+test.correct+'" role="status"><strong>'+
        (test.correct?'预测相符。':'再对照两杯。')+'</strong> '+test.note+
          '<p>甲 '+value('a',0)+'；乙 '+value('b',1)+'。'+(near?'显示精度下看起来相同，模型输入或时刻并不完全一样。':'')+'</p></div>';
    }).join('');
  }
  function conditions(q){
    return q.changed.length===0?'两杯条件完全相同。':q.changed.length===1?'只改了'+CHANGE_NAMES[q.changed[0]]+'，其余相同。':
      '同时改了'+q.changed.map(k=>CHANGE_NAMES[k]).join('、')+'，不能当作只改一项。';
  }
  function incremental(first,second,id){
    if(!first||first.conf.key!==second.conf.key||cmp(first.time,second.time)>=0) return '';
    const a=first[id],b=second[id],diff=key=>Math.max(0,b[key]-a[key]);
    if(b.energy<a.energy||b.sensible<a.sensible||b.latent<a.latent)return '';
    if(diff('energy')===0&&a.power>0&&a.phase!=='dry')return '；两次累计值在模型读数精度下未区分开。';
    const heat=heatParts(diff('energy'),diff('sensible'),diff('latent'));
    return '；较上条多输入 '+heat.total+'（升温 '+heat.sensible+'、汽化 '+heat.latent+'）';
  }
  function settingsLabel(q,id){
    const x=q.conf.exact[id];
    return x.power.text+' W / '+x.mass.text+' g / '+x.initialTemperature.text+' °C / '+x.pressure.text+' kPa';
  }
  function history(records){
    return '<section class="bw-e-history" aria-label="手动观察记录"><strong>我的取证</strong>'+
      (records.length?'<ol>'+records.map((r,i)=>{
        const q=r.snap;
        return '<li data-boiling-water-record="'+(i+1)+'" data-time="'+esc(q.time.text)+'"><b>'+esc(timeText(q))+'</b> · '+esc(conditions(q))+
        '<br>'+[q.a,q.b].map(g=>NAMES[g.id]+' '+esc(reading(g,r.probeExposure?.[g.id]))+'<br><span class="bw-e-note">'+esc(ledger(g)+incremental(records[i-1]?.snap,q,g.id))+
          '<br>'+esc(settingsLabel(q,g.id))+'</span>').join('<br>')+'</li>';
      }).join('')+'</ol>':'<p class="bw-e-note">还没有手动记录。</p>')+'</section>';
  }
  const METHOD='<p class="bw-e-note bw-e-method">这里只算杯中水得到的净热量。它在模型里分成升温和汽化两部分，不包括散热或容器吸热。'+
    '<a href="https://openstax.org/books/physics/pages/11-3-phase-change-and-latent-heat" target="_blank" rel="noopener noreferrer">相变与潜热</a> · '+
    '<a href="https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html" target="_blank" rel="noopener noreferrer">初中物理实验目录第 4 项</a></p>';
  const seen=new WeakMap(), seriesIds=new WeakMap();let counter=0,seriesCounter=0;
  function getSeriesId(q){const ref=q.series?.raw;if(!ref)return 0;if(!seriesIds.has(ref))seriesIds.set(ref,++seriesCounter);return seriesIds.get(ref);}
  const updateAttr=(obj,key,value)=>{const v=String(value);if(obj.getAttribute(key)!==v)obj.setAttribute(key,v);};
  const updateText=(obj,value)=>{if(obj.textContent!==value)obj.textContent=value;};
  function patchHeatVisual(host,q){
    const v=heatVisual(q),svg=host.querySelector('[data-boiling-water-heat-domain]');
    if(!v)return !svg;
    if(!svg)return false;
    const scale=svg.querySelector('[data-boiling-water-heat-scale]'),
      parts=v.rows.map(r=>({r,s:svg.querySelector('[data-boiling-water-heat="'+r.id+'-sensible"]'),
        l:svg.querySelector('[data-boiling-water-heat="'+r.id+'-latent"]')}));
    if(!scale||parts.some(p=>!p.s||!p.l))return false;
    updateAttr(svg,'data-boiling-water-heat-domain',v.max);updateAttr(svg,'aria-label',v.aria);updateText(scale,v.scale);
    for(const {r,s,l} of parts){
      updateAttr(s,'data-energy-j',r.heat.sensible);updateAttr(s,'width',r.sensible);
      updateAttr(l,'data-energy-j',r.heat.latent);updateAttr(l,'x',HEAT_LEFT+r.sensible);updateAttr(l,'width',r.latent);
    }
    return true;
  }
  function patchMoment(host,q){
    const now=host.querySelector('[data-boiling-water-now]');
    if(!now)return false;
    const parts=q.modes.map(kind=>{
      const chart=host.querySelector('[data-boiling-water-chart="'+kind+'"]');
      if(!chart)return null;
      const cursor=chart.querySelector('[data-boiling-water-cursor]'),clip=chart.querySelector('[data-boiling-water-clip]');
      const a=chart.querySelector('[data-boiling-water-marker="a"]'),b=chart.querySelector('[data-boiling-water-marker="b"]');
      const halo=b?.querySelector('[data-boiling-water-marker-halo="b"]'),parent=b?.parentNode;
      return cursor&&clip&&a&&b&&halo&&parent===a.parentNode&&parent?.insertBefore?{kind,chart,cursor,clip,a,b,halo,parent,dryA:chart.querySelector('[data-boiling-water-dry-limit="a"]'),
        dryB:chart.querySelector('[data-boiling-water-dry-limit="b"]')}:null;
    });
    const cards=['a','b'].map(id=>{
      const element=host.querySelector('[data-boiling-water-current-cup="'+id+'"]');
      if(!element)return null;
      const state=element.querySelector('[data-boiling-water-state]'),ledger=element.querySelector('[data-boiling-water-ledger]');
      return state&&ledger?{element,state,ledger,id}:null;
    });
    if(parts.some(x=>!x)||cards.some(x=>!x)||!patchHeatVisual(host,q))return false;
    updateText(now,'当前 '+timeText(q));
    const x=pos(axisX(q.t));
    for(const part of parts){
      updateAttr(part.chart,'aria-label',chartLabel(q,part.kind));
      updateAttr(part.cursor,'transform','translate('+x+' 0)');
      updateAttr(part.cursor,'data-boiling-water-cursor',q.time.text);
      const overlap=markerOverlap(q,part.kind),ahead=overlap==='dry'?part.dryA:overlap==='live'?part.a:part.a.nextSibling;
      updateAttr(part.halo,'stroke-width',overlap?0:3.7);
      // Preserve the original order at separation; a coincident B outline
      // is painted first, never by moving either sample coordinate.
      if(overlap==='dry'&&!ahead)return false;
      if(ahead!==part.b&&part.b.nextSibling!==ahead)part.parent.insertBefore(part.b,ahead);
      const ext=q.showFull?D.r+3:x;
      updateAttr(part.clip,'width',pos(ext-D.l+3));
      for(const [id,dryEnd] of [['a',part.dryA],['b',part.dryB]]) if(dryEnd){
        const visible=seeDry(q,id);
        updateAttr(dryEnd,'visibility',visible?'visible':'hidden');
        updateAttr(dryEnd,'style',visible?'':'display:none');
      }
      for(const id of ['a','b']){
        const v=q[id][part.kind],y=v===null?0:pos(axisY(v,UNITS[part.kind].max));
        updateAttr(part[id],'data-reading',v===null?'no-liquid':v);
        updateAttr(part[id],'visibility',v===null?'hidden':'visible');
        updateAttr(part[id],'style',v===null?'display:none':'');
        updateAttr(part[id],'transform','translate('+x+' '+y+')');
      }
    }
    for(const c of cards){
      const g=q[c.id];
      updateAttr(c.element,'data-phase',g.phase);
      updateText(c.state,reading(g));updateText(c.ledger,ledger(g));
    }
    return true;
  }
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host))return false;
    const q=model(opts),old=seen.get(host),serial=old?.serial??'boiling-chart-'+(++counter);
    const key=q.ok?configKey(q,getSeriesId(q)):'invalid';
    if(q.ok&&old?.key===key&&typeof host.querySelector==='function'&&patchMoment(host,q))return true;
    const h=q.ok?'<section data-boiling-water-evidence><div class="bw-e-header"><strong>两杯变化</strong><span class="bw-e-now" data-boiling-water-now>当前 '+esc(timeText(q))+'</span></div>'+
      '<p class="bw-e-controls">'+esc(conditions(q))+'</p>'+
      '<div class="bw-e-key"><span class="bw-e-a">○ 甲 A · 实线</span><span class="bw-e-b">◇ 乙 B · 虚线</span></div>'+
      '<p class="bw-e-note">'+(q.showFull?'曲线是模型全程；图上标记才是当前时刻。':'曲线只显示到当前时刻。')+
      (!q.series?' 暂无曲线数据，仅显示当前读数。':'')+'</p>'+
      '<div class="bw-e-graphs">'+q.modes.map(kind=>drawing(q,kind,serial)).join('')+'</div>'+
      '<div class="bw-e-now-readings">'+row(q.a)+row(q.b)+heatGraphic(q)+'</div>'+
      feedback(q)+(q.showMethod?METHOD:'')+history(q.records)+'</section>':
      '<section data-boiling-water-evidence data-boiling-water-invalid="true"><p>还没有可读的两杯模型数据。</p></section>';
    if(old?.key!==key||old?.html!==h){host.innerHTML=CSS+h;seen.set(host,{key,serial,html:h});}
    return q.ok;
  }

  function recordKey(q){return q.conf.key+'@'+q.time.text;}
  function create(){
    const data=[],keys=new Set();
    function record(solution,probeExposure){
      const snap=snapshot(solution);
      if(!snap)return f({ok:false,code:'invalid'});
      const key=recordKey(snap);
      if(keys.has(key))return f({ok:false,code:'duplicate'});
      if(data.length>=MAX_RECORDS)return f({ok:false,code:'full'});
      const exposure=typeof probeExposure?.a==='boolean'&&typeof probeExposure?.b==='boolean'?f({
        a:snap.a.temperature!==null&&probeExposure.a,b:snap.b.temperature!==null&&probeExposure.b}):null;
      const r=exposure?f({key,snap,probeExposure:exposure}):f({key,snap});
      keys.add(key);data.push(r);observations.add(r);
      return f({ok:true,record:r});
    }
    const getRecords=()=>f(data.slice());
    function clear(){const n=data.length;data.length=0;keys.clear();return n;}
    return f({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return f({model,render,create,MAX_RECORDS});
});
