/* 测力计与速度共用时间轴。观测曲线不平滑；参数参考线不当作读数；
 * 只有核心已认证、图中仍有完整证据的匀速段才加采样阴影。 */
(function attach(root,make){
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.FrictionCustomChart=api;
})(typeof globalThis==='object'?globalThis:this,function make(){
  'use strict';
  const seconds=8, durationMin=.6, speedMin=.08, accelerationMax=.03, gapMax=.18, usablePull=.005, meterMax=10;
  const ink='#193c47',muted='#435f69',grid='#d2e4e9',stop='#70606d';
  const c={pull:'#a83c15',friction:'#195eb1',v:'#08675b',staticLimit:'#734882',kineticTarget:'#2e705c'};
  const px=n=>Number(n.toFixed(4));
  const number=n=>Number.isFinite(n)&&Math.abs(n)<=1e12;
  const shown=(n,d=2)=>Math.abs(n)>=1e4?n.toExponential(1):
    (n>0&&n<10**-d?'＜'+(10**-d).toFixed(d):(Math.round(n*10**d+1e-10)/10**d).toFixed(d));
  // Keep the current force values consistent with the original main readout:
  // rounding a sub-limit sample to 10.00 N must not imply full scale.
  const forceReading=n=>n>9.99&&n<meterMax&&shown(n)===shown(meterMax)?'＜10':shown(n);
  const close=(x,y)=>Math.abs(x-y)<2e-8;
  const stableKeys=['surface','mass','muS','muK','g','K','speed'];
  const get=(s,k)=>s[k]??s.params?.[k];
  const modes=new Set(['rest','sliding','end']);
  function key(s){
    // New trials may carry revision ids even if their displayed settings are
    // numerically identical. Reset is also detected by decreasing time.
    const id=typeof s.trialId==='string'||number(s.trialId)?s.trialId:'';
    return [id,...stableKeys.map(k=>get(s,k))].join('|');
  }
  function normalize(s){
    if(!s||!number(s.t)||s.t<0||!number(s.pull)||s.pull<0||!number(s.v)||
      (s.mode!=='end'&&!number(s.friction))||!modes.has(s.mode))return null;
    return {t:s.t,pull:s.pull,friction:s.mode==='end'?null:Math.abs(s.friction),v:s.v,mode:s.mode,key:key(s),
      acceleration:number(s.acceleration)?s.acceleration:null,
      stopReaction:number(s.stopReaction)?s.stopReaction:null,
      steadyFor:number(s.measurableFor)?s.measurableFor:number(s.steadyFor)?s.steadyFor:null,
      taut:s.taut!==false&&s.slack!==true&&s.pull>1e-10,
      staticLimit:number(s.staticLimit)&&s.staticLimit>=0?s.staticLimit:null,
      kineticTarget:number(s.kineticTarget)&&s.kineticTarget>=0?s.kineticTarget:null,
      blocked:typeof s.staticBlocked==='boolean'?s.staticBlocked:null,gap:true};
  }

  function recent(list){
    if(!Array.isArray(list))return [];
    const rows=[];
    let later=null,hole=false;
    for(let i=list.length-1;i>=0;i--){
      const s=normalize(list[i]);
      if(!s){hole=true;continue;}
      if(later){
        if(s.t>later.t||rows[0].t-s.t>seconds+1e-9)break;
        if(s.t===later.t)continue;
        later.gap=hole||later.t-s.t>gapMax+1e-10||later.key!==s.key||later.mode==='end'||s.mode==='end';
      }
      rows.push(s);later=s;hole=false;
    }
    return rows.reverse();
  }

  function niceSpan(q){
    const base=10**Math.floor(Math.log10(q));
    return base*([1,1.25,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*base+1e-15>=q)||10);
  }
  function scale(rows,fields,extras,minSpan,top,bottom,n){
    let high=minSpan,signed=false;
    for(const r of rows)for(const k of fields){
      const y=r[k];
      if(y===null)continue;
      high=Math.max(high,Math.abs(y));if(y<0)signed=true;
    }
    for(const r of extras)if(number(r)&&r>=0)high=Math.max(high,r);
    const step=niceSpan(high*(signed?2:1)/n),span=step*n;
    const lo=signed?-span/2:0, hi=lo+span;
    const d=step<1?Math.min(5,Math.max(0,Math.ceil(-Math.log10(step))+1)):step%1?2:0;
    return {lo,hi,d,y:a=>px(bottom-(a-lo)/span*(bottom-top)),
      ticks:Array.from({length:n+1},(_,i)=>lo+(hi-lo)*i/n)};
  }

  // Preserve both extrema AND their order within each horizontal pixel. A
  // nil (e.g. friction bookkeeping at the stop) terminates that trace.
  function lineTrace(rows,field,X,Y){
    let d='', dots='', previousEnd=-2;
    for(let i=0;i<rows.length;){
      if(rows[i][field]===null){i++;continue;}
      const first=i,col=Math.floor(X(rows[i].t));
      let lo=i,hi=i;
      while(++i<rows.length&&rows[i][field]!==null&&!rows[i].gap&&Math.floor(X(rows[i].t))===col){
        if(rows[i][field]<rows[lo][field])lo=i;
        if(rows[i][field]>rows[hi][field])hi=i;
      }
      const end=i-1,inds=[first,Math.min(lo,hi),Math.max(lo,hi),end];
      let previous=-1;
      for(const j of inds){
        if(j===previous)continue;
        const q=rows[j],x=X(q.t),y=Y(q[field]);
        const move=q.gap||j===first&&first!==previousEnd+1;
        d+=(move?'M':'L')+x+' '+y;
        if(j===rows.length-1||q.mode!=='end'&&j===end&&(i>=rows.length||rows[i].gap||rows[i][field]===null))
          dots+='<circle cx="'+x+'" cy="'+y+'" r="'+(field==='pull'?3.6:field==='friction'?2.5:2.9)+'"/>';
        previous=j;
      }
      previousEnd=end;
    }
    return {d,dots};
  }
  function candidate(q){
    return q&&q.mode==='sliding'&&q.taut&&q.pull>=usablePull&&q.v>speedMin&&q.acceleration!==null&&
      Math.abs(q.acceleration)<=accelerationMax+1e-12&&(q.stopReaction===null||Math.abs(q.stopReaction)<=1e-12);
  }
  function safeWindow(rows,m,current){
    if(!m||!rows.length||!number(m.duration)||m.duration<durationMin-1e-9||m.duration>seconds)return null;
    const last=rows.at(-1),end=m.endTime??last.t,begin=m.startTime??end-m.duration;
    if(!number(begin)||!number(end)||!close(end-begin,m.duration))return null;
    const at=rows.findIndex(v=>close(begin,v.t)),until=rows.findIndex(v=>close(end,v.t));
    const locked=m.recorded||m.cleared;
    if(at<0||until<=at||(!locked&&until!==rows.length-1))return null;
    if(rows[until].steadyFor===null||rows[until].steadyFor<m.duration-2e-7)return null;
    if(!locked&&current&&(!candidate(current)||current.key!==last.key||
      current.steadyFor===null||current.steadyFor<m.duration-2e-7))return null;
    for(let i=at;i<=until;i++){
      if(!candidate(rows[i])||i>at&&(rows[i].gap||rows[i].t-rows[i-1].t>gapMax+1e-10))return null;
    }
    return {begin:rows[at].t,end:rows[until].t,tag:m.cleared?'已清除':m.recorded?'已记录':'可取样',duration:m.duration};
  }

  function render(svg,samples,showFriction=true,measurement=null,options={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const rows=recent(samples),last=rows.at(-1),current=normalize(options?.current);
    const width=Math.round(svg.clientWidth)||760,narrow=width<680,W=Math.max(360,Math.min(1200,width));
    const show=showFriction===true,refs=show&&options?.showReferences!==false;
    const ref=refs?(current??last):null;
    const staticLimit=ref?.staticLimit??null,kineticTarget=ref?.kineticTarget??null;
    const staticText=staticLimit===null?null:shown(staticLimit);
    // The solver certifies whether the block can start within the meter
    // range. Near 10 N a rounded legend must not erase that distinction.
    const limitText=staticText===shown(meterMax)&&ref?.blocked!==null
      ? (ref.blocked?'≥':'＜')+staticText : staticText;
    const hasRef=staticLimit!==null||kineticTarget!==null;
    const shift=hasRef?23:0,header=narrow?50:29;
    const forceTop=header+shift+25,forceBase=forceTop+(narrow?77:88);
    const speedTop=forceBase+40,speedBase=speedTop+(narrow?52:47),H=speedBase+28;
    const left=narrow?50:62,right=W-(narrow?14:23);
    const start=Math.max(0,(last?.t??0)-seconds);
    const X=s=>px(left+(right-left)*(s-start)/seconds);
    const window=safeWindow(rows,measurement,current);
    const force=scale(rows,show?['pull','friction']:['pull'],[staticLimit,kineticTarget],.2,forceTop,forceBase,4);
    const speed=scale(rows,['v'],[],.2,speedTop,speedBase,2);
    const label=last?.mode==='end'?'台端挡住':last?.mode==='rest'?(last.blocked?'静止 · 量程不足':'静止'):
      last?.mode==='sliding'?(last.taut?'滑动':'滑动 · 松簧'):'';
    const detail=last?'力和速度。共用最近 8 秒时间窗。测力计 '+forceReading(last.pull)+' 牛，木块速度 '+shown(last.v)+' 米每秒。'+
      (label?label+'。':'')+(show&&last.friction!==null?'本帧模型摩擦力大小 '+forceReading(last.friction)+' 牛。':'')+
      (staticLimit!==null?'模型静摩擦上限 '+limitText+' 牛。':'')+
      (kineticTarget!==null?'模型滑动参考 '+shown(kineticTarget)+' 牛。':'')+
      (window?window.tag+'，符合条件 '+shown(window.duration)+' 秒。':'')+
      (last.mode==='end'?'台端托挡不作摩擦取样。':'')
      :'尚无力和速度采样。';
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.setAttribute('role','img');svg.setAttribute('aria-label',detail);
    const out=['<g font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="font-variant-numeric:tabular-nums" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'];
    const add=s=>out.push(s);
    const text=(x,y,s,size=narrow?13.3:14.2,color=muted,anchor='start',weight=630,more='')=>
      add('<text x="'+px(x)+'" y="'+px(y)+'" text-anchor="'+anchor+'" fill="'+color+'" font-size="'+size+
        '" font-weight="'+weight+'" '+more+'>'+String(s).replaceAll('<','&lt;').replaceAll('>','&gt;')+'</text>');
    const line=(x,y,z,v,s,weight=1,extra='')=>
      add('<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(z)+'" y2="'+px(v)+'" stroke="'+s+'" stroke-width="'+weight+'" '+extra+'/>');
    const box=(x,y,w,h,fill,r=0,more='')=>
      add('<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(h)+'" rx="'+r+'" fill="'+fill+'" '+more+'/>');
    const dash='stroke-dasharray="5 5"';
    function legend(x,y,name,k,unit,color,pattern=''){
      line(x,y-4.7,x+20,y-4.7,color,k==='pull'?4:2.45,pattern);
      const value=k==='staticLimit'?staticLimit:k==='kineticTarget'?kineticTarget:last?.[k];
      text(x+25,y,name+' '+(value===null||value===undefined?'—':(k==='staticLimit'?limitText:k==='pull'||k==='friction'?forceReading(value):shown(value))+' '+unit),
        narrow?12.6:14,ink,'start',700,'data-legend="'+k+'"');
    }
    legend(8,20,'测力计','pull','N',c.pull);
    if(show)legend(narrow?8:W*.26,narrow?42:20,'摩擦力','friction','N',c.friction,dash);
    legend(narrow?W*.53:W*.52,20,'速度','v','m/s',c.v);
    if(last)text(W-9,narrow?42:20,shown(last.t)+' s · '+label,narrow?12.1:13.6,
      last.mode==='end'?stop:ink,'end',670);
    if(hasRef){
      if(staticLimit!==null)legend(8,header+15,'静摩擦上限','staticLimit','N',c.staticLimit,'stroke-dasharray="2 3"');
      if(kineticTarget!==null)legend(narrow?W*.53:W*.41,header+15,'滑动参考','kineticTarget','N',c.kineticTarget,'stroke-dasharray="8 4"');
      if(!narrow)text(W-10,header+15,'虚线参考 ≠ 实际测力计读数',12.1,muted,'end');
    }

    const tickText=(v,d)=>Math.abs(v)>=1e4?v.toExponential(1):String(Number(v.toFixed(d)));
    for(const [axis,k,top,base,fill,title] of [[force,'force',forceTop,forceBase,'#f6fafc','力 / N'],
      [speed,'speed',speedTop,speedBase,'#f0f8f5','速度 / m/s']]){
      box(left,top,right-left,base-top,fill,5,'data-axis="'+k+'" data-min="'+axis.lo+'" data-max="'+axis.hi+'"');
      text(left,top-7,title,narrow?12.3:13.2,ink,'start',750);
      if(k==='speed')text(right,top-7,'时间 / s',12,muted,'end',670);
      if(window)box(X(window.begin),top,X(window.end)-X(window.begin),base-top,'#c8ebe0',0,
        'data-window="sample" data-start="'+window.begin+'" data-end="'+window.end+'"');
      for(const v of axis.ticks){
        const y=axis.y(v);
        line(left,y,right,y,v===0?'#93aeb7':grid,v===0?1.3:.93);
        text(left-7,y+4.1,tickText(v,axis.d),narrow?11.9:12.6,muted,'end',600,
          'data-axis-tick="'+k+'" data-value="'+v+'"');
      }
    }
    for(let i=0;i<=4;i++){
      const t=2*Math.ceil(start/2)+i*2;
      if(t>start+seconds+1e-9)break;
      const x=X(t);
      line(x,forceTop,x,forceBase,grid);
      line(x,speedTop,x,speedBase,grid);
      text(x,H-8,tickText(t,1),12,muted,'middle',620);
    }
    // References only span the latest same-parameter trial. Their projection
    // and legend remain separate even when mu_s and mu_k are equal.
    if(ref){
      let first=rows.length-1;
      while(first>0&&rows[first].key===rows[first-1].key)first--;
      const matching=rows[first]?.key===ref.key;
      const x0=matching?X(Math.max(start,rows[first].t)):X(Math.min(start+seconds,Math.max(start,ref.t)));
      if(staticLimit!==null)line(x0,force.y(staticLimit),right,force.y(staticLimit),c.staticLimit,1.5,
        'stroke-dasharray="2 4" data-reference="staticLimit" data-value="'+staticLimit+'"');
      if(kineticTarget!==null)line(x0,force.y(kineticTarget),right,force.y(kineticTarget),c.kineticTarget,1.4,
        'stroke-dasharray="8 5" data-reference="kineticTarget" data-value="'+kineticTarget+'"');
    }
    if(!last)text(W/2,(forceTop+forceBase)/2+4,'尚无采样',14,muted,'middle');
    else{
      if(window){
        const a=X(window.begin),b=X(window.end),y=forceBase+13;
        line(a,y,b,y,c.v,2.35);
        for(const x of [a,b])line(x,y-3,x,y+3,c.v,1.55);
        const before=b>(left+right)/2;
        text(before?a-6:b+6,y+4,window.tag+' '+shown(window.duration)+' s',12.2,c.v,before?'end':'start',740);
      }
      const at=X(last.t);
      line(at,forceTop,at,speedBase,last.mode==='end'?stop:'#889fa8',last.mode==='end'?1.75:1.1,
        'stroke-dasharray="2 4"'+(last.mode==='end'?' data-terminal="true"':''));
      for(const [k,axis,w,extra] of [['pull',force,3.8,''],['friction',force,2.1,dash],['v',speed,2.6,'']]){
        if(k==='friction'&&!show)continue;
        const {d,dots}=lineTrace(rows,k,X,axis.y);
        if(!d)continue;
        add('<path data-series="'+k+'" d="'+d+'" stroke="'+c[k]+'" fill="none" stroke-width="'+w+'" '+extra+'/>');
        add('<g fill="'+c[k]+'" stroke="#fff" stroke-width=".95">'+dots+'</g>');
      }
    }
    add('</g>');svg.innerHTML=out.join('');
  }
  return Object.freeze({render});
});
