/* Same-core water traces, separate switch state, and explicitly saved observations. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.WaterFeedbackEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function waterFeedbackEvidence(){
  'use strict';
  const saved=new WeakSet(),cache=new WeakMap(),seriesCache=new WeakMap(),empty=Object.freeze([]);
  const groups=['open','feedback'],fields=['area','initial','target','flow','loss','openStart','openDuration','disturbanceTime','disturbanceDepth','band','sensorFaultAt'];
  const names={open:'开环槽',feedback:'闭环槽'},ink={open:'#964923',feedback:'#146c70',text:'#284951',quiet:'#49696d',line:'#d1e3e5',now:'#584280',event:'#a44d25'};
  const finite=Number.isFinite,range=(x,l,h)=>finite(x)&&x>=l&&x<=h;
  const near=(a,b,s=1)=>finite(a)&&finite(b)&&Math.abs(a-b)<=64*Number.EPSILON*Math.max(s,Math.abs(a),Math.abs(b));
  const safeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const raw=/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i,sup='⁰¹²³⁴⁵⁶⁷⁸⁹';
  const exact=(v,literal)=>{const s=typeof literal==='string'?literal:String(v);return raw.test(s)&&s.length<245&&Number(s)===v?s:null;};
  function parse(s){
    if(typeof s!=='string'||!raw.test(s)||s.length>=245)return null;
    const [base,e]=s.toLowerCase().split('e'),[w,d='']=base.split('.'),power=Number(e??0);
    return Number.isInteger(power)&&Math.abs(power)<250?{n:BigInt(w+d),e:power-d.length}:null;
  }
  function cmp(a,b){
    if(typeof a!=='string'||typeof b!=='string'||!raw.test(a)||!raw.test(b))return null;
    if(a===b)return 0;
    const A=Number(a),B=Number(b);
    if(A!==B&&finite(A)&&finite(B))return A<B?-1:1;
    const u=parse(a),v=parse(b);if(!u||!v)return null;
    const e=Math.min(u.e,v.e),p=u.n*10n**BigInt(u.e-e),q=v.n*10n**BigInt(v.e-e);
    return p<q?-1:p>q?1:0;
  }
  function config(p,e){
    if(!p)return null;
    const x=[];
    for(const k of fields){
      if(k==='sensorFaultAt'&&p[k]===null){x.push(null);continue;}
      if(!finite(p[k])||p[k]<0)return null;
      const t=exact(p[k],e?.[k]);if(t===null)return null;
      x.push(t);
    }
    return JSON.stringify(x);
  }
  function capacity(p,paramsExact){
    const area=parse(exact(p?.area,paramsExact?.area));
    // Compare with the model's decimal area times the 80 cm rim, not a
    // second rounding of its rendered area. Equal floats can straddle it.
    return area?(area.n*80n)+'e'+area.e:null;
  }
  function tray(g,id,p,t,cap,{account=true}={}){
    const volume=exact(g?.volume,g?.volumeExact);
    if(!g||!range(g.height,0,80)||volume===null||cmp(volume,cap)===1||!near(g.height*p.area,g.volume)||
       typeof g.pumpOn!=='boolean'||!range(g.inflowRate,0,p.flow)||!range(g.actualLossRate,0,p.loss)||
       !finite(g.overflowRate)||g.overflowRate<0||
       g.inflowRate!==(g.pumpOn?p.flow:0))return null;
    const collect=g.sensor;
    if(id==='open'&&collect!==null)return null;
    if(id==='feedback'){
      if(collect?.status==='connected'){
        if(!range(collect.height,0,80)||!range(collect.sampledAt,0,t))return null;
      }else if(collect?.status==='disconnected'){
        if(collect.height!==null||g.pumpOn)return null;
      }else return null;
    }
    const ledger=g.ledger,deficit=exact(g.targetDeficit,g.targetDeficitExact),
      removed=exact(ledger?.disturbance,g.ledgerExact?.disturbance);
    if(deficit===null||removed===null)return null;
    if(account){
      if(!ledger||!['initial','inflow','loss','disturbance','overflow','unmetLoss','unmetDisturbance']
        .every(k=>finite(ledger[k])&&ledger[k]>=0))return null;
      const total=ledger.initial+ledger.inflow-ledger.loss-ledger.disturbance-ledger.overflow;
      if(!near(total,g.volume,ledger.initial+ledger.inflow))return null;
    }
    return {height:g.height,pumpOn:g.pumpOn,inflowRate:g.inflowRate,actualLossRate:g.actualLossRate,overflowRate:g.overflowRate,deficit,removed,
      sensor:collect?{...collect}:null,ledger:account?{...ledger}:null};
  }
  function input(s){
    const p=s?.params,axis=s?.axis,t=s?.t;
    if(s?.ok!==true||!range(t,0,120)||axis?.time?.[0]!==0||axis?.time?.[1]!==120||
      axis?.height?.[0]!==0||axis?.height?.[1]!==80||!range(p?.area,40,160)||!range(p?.target,20,65)||
      !range(p?.flow,0,300)||!range(p?.loss,0,300)||!range(p?.band,1,5)||!range(p?.disturbanceTime,0,120))return null;
    const key=config(p,s.paramsExact),time=exact(t,s.paramsExact?.t),event=exact(p.disturbanceTime,s.paramsExact?.disturbanceTime),
      cap=capacity(p,s.paramsExact);
    if(key===null||time===null||event===null||cap===null)return null;
    const open=tray(s.groups?.open,'open',p,t,cap),feedback=tray(s.groups?.feedback,'feedback',p,t,cap);
    return open&&feedback?{p,key,t,time,event,open,feedback,insufficient:cmp(exact(p.flow,s.paramsExact?.flow),exact(p.loss,s.paramsExact?.loss))<=0}:null;
  }
  function readSeries(s,q){
    if(s&&seriesCache.has(s)){
      const first=seriesCache.get(s);
      if(first.key===q.key)return first;
    }
    const times=s?.times,timesExact=s?.timesExact,g=s?.groups,p=s?.params,cap=capacity(p,s?.paramsExact);
    if(s?.ok!==true||cap===null||config(p,s.paramsExact)!==q.key||!Array.isArray(times)||times.length<2||times.length>2000||
      times[0]!==0||times.at(-1)!==120||!Array.isArray(timesExact)||timesExact.length!==times.length||!Array.isArray(g?.open)||!Array.isArray(g?.feedback)||
      !groups.every(k=>g[k].length===times.length)||!Array.isArray(s.jumps))return null;
    const traces={open:[],feedback:[]},switches=[];
    for(let i=0;i<times.length;i++){
      const t=times[i],time=exact(t,timesExact[i]);
      if(!range(t,0,120)||!time||(i>0&&cmp(time,timesExact[i-1])!==1))return null;
      for(const k of groups){
        const m=tray(g[k][i],k,p,t,cap,{account:false});if(!m)return null;
        traces[k].push({t,time,h:m.height,deficit:m.deficit,removed:m.removed});
        // Count the sampled command, including a start at t=0 and a fault stop.
        // A zero-flow pump can still receive an on command.
        if(k==='feedback'&&m.pumpOn!==(switches.at(-1)?.on??false)){
          switches.push(Object.freeze({time,on:m.pumpOn,fault:m.sensor.status==='disconnected'}));
        }
      }
    }
    const jumps=[];let prev=-1;
    for(const j of s.jumps){
      const time=exact(j?.t,j?.tExact);
      if(!range(j?.t,0,120)||!time||j.t<=prev||cmp(time,q.event)!==0)return null;
      const i=timesExact.findIndex(t=>cmp(t,time)===0);
      if(i<0)return null;
      const obj={t:j.t,time};
      for(const k of groups){
        if(!range(j[k]?.before,0,80)||!range(j[k]?.after,0,j[k].before)||!near(j[k].after,traces[k][i].h))return null;
        obj[k]={before:j[k].before,after:j[k].after,deficit:traces[k][i].deficit,removed:traces[k][i].removed};
      }
      jumps.push(obj);prev=j.t;
    }
    const answer={key:q.key,traces,jumps,switches};
    if(Object.isFrozen(s)&&Object.isFrozen(times)&&Object.isFrozen(timesExact)&&Object.isFrozen(g)&&groups.every(k=>Object.isFrozen(g[k])&&g[k].every(Object.isFrozen))&&Object.isFrozen(s.jumps))seriesCache.set(s,answer);
    return answer;
  }
  function guess(x){
    if(x==='closed'||x==='feedback')return 'feedback';
    if(x==='open'||x==='both')return x;
    return x==='neither'||x==='none'?'neither':null;
  }
  function checkWindow(trajectory){
    if(!trajectory)return {status:'no-series',answer:null};
    const j=trajectory.jumps[0];
    if(!j||!groups.some(k=>cmp(j[k].removed,'0')===1))return {status:'no-disturbance',answer:null};
    const trials={};
    for(const k of groups){
      const low=cmp(j[k].deficit,'0')===1&&cmp(j[k].removed,'0')===1;
      const hit=low&&trajectory.traces[k].find(n=>cmp(n.time,j.time)===1&&cmp(n.deficit,'0')===0);
      trials[k]={low,hit:hit?hit.time:null};
    }
    if(!Object.values(trials).some(c=>c.low))return {status:'not-below',answer:null,trials};
    const a=trials.open.hit!==null,b=trials.feedback.hit!==null;
    return {status:'checked',answer:a?(b?'both':'open'):(b?'feedback':'neither'),trials};
  }
  function observations(trajectory,q,full){
    if(!trajectory)return null;
    const end=full?'120':q.time,shown={open:[],feedback:[]};
    for(const k of groups){
      const trace=trajectory.traces[k],jump=trajectory.jumps[0];
      for(const d of trace){
        if(cmp(d.time,end)===1)break;
        const edge=jump&&cmp(jump.time,d.time)===0;
        if(edge&&cmp(jump[k].removed,'0')===1)shown[k].push({t:d.t,time:d.time,h:jump[k].before,edge:'before'});
        shown[k].push({t:d.t,time:d.time,h:d.h,edge:edge?'after':null});
      }
      if(!full&&cmp(shown[k].at(-1)?.time,q.time)!==0)shown[k].push({t:q.t,time:q.time,h:q[k].height,edge:null});
    }
    return shown;
  }
  function model({solution,series,prediction,checked=false,records,showFull=false}={}){
    const q=input(solution);
    if(!q)return {ok:false};
    const traj=readSeries(series,q),pred=guess(prediction),expanded=checked===true&&pred!==null;
    const result=expanded?checkWindow(traj):null;
    const full=expanded&&!!traj||showFull===true&&!!traj;
    return {ok:true,...q,prediction:pred,checked:expanded,result,full,lines:observations(traj,q,full),
      records:(Array.isArray(records)?records:[]).filter(r=>r&&saved.has(r))};
  }
  function cycles(solution,series){
    const q=input(solution),events=q&&readSeries(series,q)?.switches;
    if(!events)return null;
    const inflow=exact(q.feedback.ledger.inflow,solution.groups.feedback.ledgerExact?.inflow);
    if(inflow===null||cmp(inflow,'0')<0)return null;
    let lo=0,hi=events.length;
    while(lo<hi){
      const i=(lo+hi)>>1;
      if(cmp(events[i].time,q.time)<=0)lo=i+1;else hi=i;
    }
    const last=events[lo-1]??null;
    if((last?.on??false)!==q.feedback.pumpOn)return null;
    // The clock starts with the relay off. Every subsequent edge alternates.
    const observed=Object.freeze({starts:Math.ceil(lo/2),stops:Math.floor(lo/2),last,inflow});
    return {observed,next:events[lo]?.time??null};
  }
  function create(){
    let all=[];
    function getRecords(solution){
      const q=solution===undefined?null:input(solution);
      return Object.freeze((solution===undefined?all:q?all.filter(x=>x.key===q.key):[]).slice());
    }
    function record(solution,series){
      const q=input(solution);
      if(!q)return Object.freeze({ok:false,code:'invalid',entries:empty});
      if(all.some(x=>x.key===q.key&&cmp(x.time,q.time)===0))return Object.freeze({ok:false,code:'duplicate',entries:getRecords()});
      // The sample is held between clock edges. Archive it when the teacher
      // presses Save, not from the later liquid surface or the current card.
      const pick=k=>{
        const g=q[k],r={height:g.height,command:cmd(g)};
        if(g.sensor){
          const connected=g.sensor.status==='connected';
          r.sensor=Object.freeze({status:g.sensor.status,height:connected?g.sensor.height:null,
            sampledAt:connected?g.sensor.sampledAt:null});
        }
        return Object.freeze(r);
      };
      const depth=range(q.p.disturbanceDepth,0,80)?exact(q.p.disturbanceDepth,solution.paramsExact?.disturbanceDepth):null;
      const disturbance=depth===null?null:Object.freeze({time:q.event,depth});
      const counts=series&&cycles(solution,series)?.observed;
      const row=Object.freeze({...(counts?{counts}:{}),time:q.time,key:q.key,open:pick('open'),feedback:pick('feedback'),target:q.p.target,flow:q.p.flow,loss:q.p.loss,disturbance});
      saved.add(row);all.push(row);
      return Object.freeze({ok:true,entry:row,entries:getRecords()});
    }
    function clear(solution){
      if(solution===undefined){const n=all.length;all=[];return n;}
      const q=input(solution);if(!q)return 0;
      const length=all.length;all=all.filter(x=>x.key!==q.key);return length-all.length;
    }
    return Object.freeze({getRecords,record,clear,render:(host,o={})=>render(host,{...o,records:getRecords()})});
  }

  const W=356,H=211,L=42,R=333,T=40,B=165;
  const sx=(R-L)/120,sy=(B-T)/80,x=t=>L+sx*t,y=h=>B-sy*h,px=n=>Number(n.toFixed(8));
  const power=e=>String(e).replace('-','⁻').replace(/\d/g,i=>sup[+i]);
  function fmt(s){
    const n=Number(s);
    if(n===0)return '0';
    if(n>0&&n<.001){const [m,e]=n.toExponential(3).split('e');return Number(m)+'×10'+power(+e);}
    return String(Number(n.toPrecision(7)));
  }
  const num=(n,tag='')=>'<span '+tag+' title="'+safeText(String(n))+'">'+safeText(fmt(n)).replace('×','<wbr>×')+'</span>';
  const exactTime=s=>Number(s)<.001||cmp(s,fmt(s))===0?num(s):'<span style="overflow-wrap:anywhere">'+safeText(s)+'</span>';
  function drawn(points){
    // Adjacent model samples on the same straight screen segment need no
    // extra SVG vertices. Retain every jump and every change of route.
    return points.filter((a,i)=>{
      if(!i||i===points.length-1||a.edge)return true;
      const p=points[i-1],n=points[i+1],d=n.t-p.t;
      if(p.edge||n.edge||a.t===p.t||a.t===n.t||d<=0)return true;
      return Math.abs(a.h-(p.h+(n.h-p.h)*(a.t-p.t)/d))>1e-8;
    });
  }
  function plot(m){
    const o=[],add=s=>o.push(s),tNow=x(m.t),tEvent=x(m.p.disturbanceTime);
    const eventRequested=m.p.disturbanceDepth>0;
    const beforeEvent=cmp(m.time,m.event)===-1;
    const actuallyRemoved=groups.some(k=>cmp(m[k].removed,'0')===1);
    const line=(x1,y1,x2,y2,c,w,extra='')=>add('<line x1="'+px(x1)+'" y1="'+px(y1)+'" x2="'+px(x2)+'" y2="'+px(y2)+
      '" stroke="'+c+'" stroke-width="'+w+'" '+extra+'/>');
    const text=(a,b,s,sz=11,anchor='start',c=ink.quiet)=>add('<text x="'+px(a)+'" y="'+px(b)+'" font-size="'+sz+
      '" text-anchor="'+anchor+'" fill="'+c+'" font-weight="680">'+safeText(s)+'</text>');
    const info='开环虚线与菱形、闭环实线与圆，共享时间和水位刻度。紫线为当前时刻；纵轴只画水位。'+
      (eventRequested?'橙虚线是两槽共用的预设扰动时刻。':'本轮没有预设扰动。');
    add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+info+
      '" data-water-evidence-plot="true" data-water-time-domain="0 120" data-water-height-domain="0 80" data-water-x-origin="'+L+
      '" data-water-x-unit="'+sx+'" data-water-y-origin="'+B+'" data-water-y-unit="'+sy+
      '" style="display:block;width:100%;height:auto;max-width:760px;margin-inline:auto;font-family:Noto Sans CJK SC,Microsoft YaHei,sans-serif;font-variant-numeric:tabular-nums"><g aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">');
    add('<rect x=".5" y=".5" width="355" height="210" rx="11" fill="#fcfeff" stroke="'+ink.line+'"/>');
    add('<rect x="'+L+'" y="'+T+'" width="'+(R-L)+'" height="'+(B-T)+'" rx="3" fill="#f1f8f8"/>');
    text(12,24,'水位（cm）',13,'start',ink.text);
    text(345,23,'当前  '+fmt(m.time)+' s',11.5,'end',ink.now);
    // Keep the target key above the plotted field; a water trace can run
    // directly through the former right-hand label at this same ordinate.
    line(123,19.5,140,19.5,'#769091',1,'stroke-dasharray="2 3" data-water-target-key="true"');
    text(145,23,'目标 '+fmt(m.p.target),10.5,'start');
    for(const n of [0,20,40,60,80]){
      line(L,y(n),R,y(n),'#d2e5e6',.84,'data-water-height-tick="'+n+'"');text(L-6,y(n)+4,n,11,'end');
    }
    for(const n of [0,30,60,90,120]){
      line(x(n),T,x(n),B,'#d6e8e9',.84,'data-water-time-tick="'+n+'"');text(x(n),B+16,n,11,'middle');
    }
    line(L,y(m.p.target),R,y(m.p.target),'#769091',1,'stroke-dasharray="2 3" data-water-target="'+m.p.target+'"');
    // A teacher can stop precisely at the requested disturbance. Keep
    // the orange dash visible below the unchanged, coincident purple
    // cursor. Butt caps in that composite avoid lengthening the dash
    // into the purple anti-aliased gaps. Distinct times keep the old ink.
    if(eventRequested){
      const together=cmp(m.time,m.event)===0;
      line(tEvent,T,tEvent,B,ink.event,together?4.2:2.1,'stroke-opacity=".62" stroke-dasharray="6 4" '+(together?'stroke-linecap="butt" ':'')+'data-water-disturbance-time="'+m.event+'"');
    }
    if(m.lines)for(const k of ['feedback','open']){
      const r=m.lines[k];
      if(r.length<2)continue;
      const d=drawn(r).map((p,i)=>(i?'L':'M')+px(x(p.t))+' '+px(y(p.h))).join(' ');
      add('<path d="'+d+'" fill="none" stroke="'+ink[k]+'" stroke-width="'+(k==='open'?2.05:2.8)+
        '" '+(k==='open'?'stroke-dasharray="5 3" ':'')+'data-water-line="'+k+'" data-water-trace-through="'+r.at(-1).time+'"/>');
      for(let i=1;i<r.length;i++)if(r[i-1].edge==='before'&&r[i].edge==='after'){
        line(x(r[i].t),y(r[i-1].h),x(r[i].t),y(r[i].h),ink[k],1.35,'stroke-opacity=".55" data-water-jump="'+k+
          '" data-water-before="'+r[i-1].h+'" data-water-after="'+r[i].h+'"');
      }
    }
    line(tNow,T-2,tNow,B,ink.now,1.45,'data-water-cursor="'+m.time+'"');
    for(const k of groups){
      const yy=y(m[k].height),attr='data-water-point="'+k+'" data-water-point-height="'+m[k].height+'"';
      if(k==='open')add('<path d="M'+px(tNow)+' '+px(yy-5.6)+' L'+px(tNow+5.6)+' '+px(yy)+' L'+px(tNow)+' '+px(yy+5.6)+
        ' L'+px(tNow-5.6)+' '+px(yy)+' Z" fill="white" stroke="'+ink[k]+'" stroke-width="1.5" '+attr+'/>');
      else add('<circle cx="'+px(tNow)+'" cy="'+px(yy)+'" r="3.05" fill="white" stroke="'+ink[k]+'" stroke-width="1.5" '+attr+'/>');
    }
    text(12,198,eventRequested?'橙虚线：'+fmt(m.event)+' s '+(beforeEvent?'预设外扰':actuallyRemoved?'同一外扰请求':'扰动请求，未移水'):'未设外扰',9.7,'start',eventRequested?ink.event:ink.quiet);
    text(345,198,'时间（s）',10.8,'end');
    add('</g></svg>');return o.join('');
  }

  const panel='min-width:0;box-sizing:border-box;border:1px solid '+ink.line+';border-radius:11px;background:#fafeff;padding:8px 10px;overflow-wrap:anywhere';
  const note='margin:4px 0 0;color:'+ink.quiet+';line-height:1.45';
  const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:8px';
  const cmd=(water)=>water.sensor?.status==='disconnected'?'fault':water.pumpOn?'on':'off';
  const cmdName={fault:'传感器断开，命令关',on:'泵命令开',off:'泵命令关'};
  function probeLine(sensor,record=false){
    if(!sensor)return '';
    const tag=record?'data-water-record-sensor':'data-water-sensor',missing=sensor.status==='disconnected';
    return '<p '+tag+'="'+(missing?'missing':'reading')+'" style="'+note+'">'+(missing?
      (record?'闭环探头无读数，不是 0 cm。':'传感读数缺失，不是 0 cm。'):(record?'闭环探头：':'传感：')+num(sensor.height)+' cm（'+num(sensor.sampledAt)+' s 采样）')+'</p>';
  }
  function cards(m){
    return '<div style="'+grid+'">'+groups.map(k=>{
      const g=m[k],state=cmd(g);
      const sensor=probeLine(g.sensor);
      return '<div style="'+panel+'" data-water-state="'+k+'"><strong style="color:'+ink[k]+'">'+names[k]+
        (k==='open'?' · ◇ 虚线':' · ○ 实线')+'</strong><p style="'+note+'"><b data-water-current-height="'+g.height+'">'+num(g.height)+'</b> cm</p>'+
        '<p style="'+note+'"><b data-water-command="'+state+'">'+cmdName[state]+'</b></p>'+sensor+
        '<p style="'+note+';font-size:.84em">当前入流 '+num(g.inflowRate)+'，流失 '+num(g.actualLossRate)+' mL/s</p>'+
        (g.ledger.inflow>0||g.ledger.loss>0?'<p data-water-cumulative-flow style="'+note+';font-size:.83em">累计入流 '+num(g.ledger.inflow)+' mL · 累计实际流失 '+num(g.ledger.loss)+' mL</p>':'')+
        (g.ledger.disturbance>0?'<p style="'+note+';font-size:.83em">外扰实际移水 '+num(g.ledger.disturbance)+' mL。</p>':'')+
        (g.ledger.overflow>0?'<p style="'+note+';font-size:.83em">累计溢出 '+num(g.ledger.overflow)+' mL。</p>':'')+
        (g.ledger.unmetLoss>0||g.ledger.unmetDisturbance>0?'<p style="'+note+';font-size:.83em">可用水不足，部分请求未排出。</p>':'')+'</div>';
    }).join('')+'</div>';
  }
  function ruleAndAnswer(m){
    const limited=m.insufficient;
    const limit=limited?'<p data-water-flow-limit="true" style="'+note+'">这组的泵最大入流不超过持续流失。水位偏低时，即使闭环命令开，也没有净补水。</p>':'';
    const r=m.result;
    if(!m.checked){
      const relation=cmp(m.time,m.event);
      const notePrecision=m.p.disturbanceDepth>0&&m.t===m.p.disturbanceTime&&relation!==0?
        '<p data-water-exact-time-note="true" style="'+note+'">图上两个时刻看似重合；按精确秒数，当前'+(relation===-1?'尚未到':'已经过')+'外扰。</p>':'';
      return '<p style="'+note+'">'+(m.prediction?'留下预测后，点核对再看完整模拟窗口。':'先猜受扰后哪一槽能补回目标，再点核对。')+'</p>'+notePrecision;
    }
    const feedback='<p style="'+note+'" data-water-rule="true">闭环每 0.25 s 读水位；不高于目标减回差时开泵，达到目标关泵，中间保留上次命令。传感器断开时，本模型关泵。</p>';
    const missing=r?.status==='no-series'?'还没有完整的模型轨迹，不能核对回补。':r?.status==='no-disturbance'?'没有可核实的降水位事件，先设置外扰。':r?.status==='not-below'?
      '扰动没有使水位落到目标以下，这一轮没有可对照的回补过程。':'';
    if(missing)return '<div style="'+panel+';margin-top:7px" data-water-outcome="'+r.status+'"><strong>'+missing+'</strong>'+feedback+limit+'</div>';
    const titles={open:'开环槽在窗口内达到目标',feedback:'闭环槽在窗口内达到目标',both:'两槽在窗口内都达到目标',neither:'窗口内未观测到两槽中的任何一槽回到目标'};
    return '<div style="'+panel+';margin-top:7px" data-water-outcome="'+r.answer+'" data-water-match="'+(m.prediction===r.answer)+'">'+
      '<strong>'+titles[r.answer]+'。</strong><p style="'+note+'">'+groups.map(k=>{
        const s=r.trials[k];return names[k]+'：'+(!s.low?'外扰后未低于目标或没有移走水':s.hit===null?'0–120 s 未见回补':'到 '+exactTime(s.hit)+' s 时模型采样已达到目标');
      }).join('；')+'。这里不把未见回补当成永远不能恢复。</p>'+feedback+limit+'</div>';
  }
  // A stored observation belongs to its own exact scenario, not the current form.
  // The existing frozen key carries every accepted parameter (with null for no fault).
  const exactCondition=s=>cmp(s,fmt(s))===0?num(s):'<span style="overflow-wrap:anywhere">'+safeText(s)+'</span>';
  function recordConditions(r){
    const [area,initial,target,flow,loss,openStart,openDuration,,,band,faultAt]=JSON.parse(r.key);
    const v=exactCondition,open=cmp(openDuration,'0')===0?'开环不启泵':'开环 '+v(openStart)+' s 起，开 '+v(openDuration)+' s';
    return '面积 '+v(area)+' cm² · 初始 '+v(initial)+' cm · 目标 '+v(target)+' cm；泵 '+v(flow)+' / 流失 '+v(loss)+' mL/s；回差 '+v(band)+' cm；'+open+'；'+(faultAt===null?'未设断线':'断线 '+v(faultAt)+' s');
  }
  function records(m){
    if(!m.records.length)return '<p style="'+note+';font-size:.84em">只手存所选时刻，不把预测当记录。</p>';
    return '<details data-water-records="'+m.records.length+'" style="'+note+'"><summary>已手存 '+m.records.length+' 次同时观察</summary><div style="'+grid+'">'+m.records.map((r,i)=>
      '<div style="'+panel+'" data-water-record-time="'+r.time+'"><strong>记录 '+(i+1)+' · '+exactTime(r.time)+' s</strong>'+
      '<p style="'+note+';font-size:.83em" data-water-record-conditions="true">'+recordConditions(r)+'</p><p style="'+note+'">'+
      groups.map(k=>names[k]+' '+num(r[k].height)+' cm（'+cmdName[r[k].command]+'）').join('；')+'</p>'+probeLine(r.feedback.sensor,true)+
      (r.counts?'<p style="'+note+';color:'+ink.feedback+'" data-water-starts="'+r.counts.starts+'" data-water-stops="'+r.counts.stops+'">'+
        '<strong>闭环泵命令 · 启 '+r.counts.starts+' 次，停 '+r.counts.stops+' 次</strong><br>累计供水 '+safeText(r.counts.inflow)+' mL</p>':'')+
      (r.disturbance?'<p data-water-record-disturbance="'+safeText(r.disturbance.depth)+'" data-time="'+safeText(r.disturbance.time)+'" style="'+note+
        ';font-size:.83em">'+(cmp(r.disturbance.depth,'0')===0?'未设外扰':'外扰设置：'+exactCondition(r.disturbance.time)+' s，设定抽低 '+exactCondition(r.disturbance.depth)+' cm')+'</p>':'')+'</div>').join('')+
      '</div><p style="'+note+';font-size:.84em">条件不同不能直接把差异归因于闭环。</p></details>';
  }
  function render(host,opts){
    const m=model(opts);
    if(!host||typeof host.setAttribute!=='function')return m;
    const fallback=!m.ok?'<p role="status" data-water-evidence="invalid">没有可核对的水位数据。</p>':null;
    const prior=cache.get(host)??{};
    if(fallback){if(prior.html!==fallback)host.innerHTML=fallback;cache.set(host,{html:fallback});return m;}
    const head='<section aria-label="水位反馈对照证据" data-water-evidence="'+(m.checked?'checked':'awaiting')+
      '" style="min-width:0;color:'+ink.text+';font-size:clamp(13px,2.25vw,15px);line-height:1.42">';
    const frame='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,272px),1fr));align-items:start;gap:8px">';
    const chunks={plot:plot(m),state:cards(m),answer:ruleAndAnswer(m),records:records(m)};
    if(typeof host.querySelector!=='function'){
      const html=head+frame+chunks.plot+chunks.state+'</div>'+chunks.answer+chunks.records+'</section>';
      if(prior.html!==html)host.innerHTML=html;cache.set(host,{html});return m;
    }
    const part=k=>'<div data-water-part="'+k+'" style="min-width:0"></div>';
    const find=k=>host.querySelector('[data-water-part="'+k+'"]');
    let locations=prior.locations,last=prior.chunks;
    if(!locations||locations.plot!==find('plot')){
      host.innerHTML=head+frame+part('plot')+part('state')+'</div>'+part('answer')+part('records')+'</section>';
      locations={};last={};for(const k of Object.keys(chunks))locations[k]=find(k);
    }
    const frameNode=host.querySelector('[data-water-evidence]');
    if(frameNode)frameNode.setAttribute('data-water-evidence',m.checked?'checked':'awaiting');
    for(const [k,html] of Object.entries(chunks)){
      const node=locations[k];if(!node||last?.[k]===html)continue;
      const old=k==='records'?node.querySelector('[data-water-records]'):null,open=old?.open===true,
        focused=!!old&&host.ownerDocument?.activeElement===old.querySelector('summary');
      node.innerHTML=html;
      if(old){
        const next=node.querySelector('[data-water-records]');
        if(next&&open)next.open=true;
        if(next&&focused)next.querySelector('summary')?.focus();
      }
    }
    cache.set(host,{locations,chunks});return m;
  }
  return Object.freeze({model,render,create,cycles});
});
