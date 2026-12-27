/* Two exact, shared-domain time traces. Only Core samples are painted; no
 * per-trace normalization, peak guessing, audio playback or mic access. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SoundWaveDiagram=api;
})(globalThis,function build(){
  'use strict';
  const NS='http://www.w3.org/2000/svg',FONTS='system-ui, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  // Keep A's period-caliper ink clear of B's badge/reading in the ordinary
  // wide view. Move only the second rail and its downstream footer; no
  // rescaling or independent gain/time axes.
  const dims={wide:{w:830,h:540,left:78,right:798,top:90,ph:132,second:329,badge:24},
    compact:{w:424,h:448,left:48,right:400,top:80,ph:106,second:272,badge:20}};
  // In the optional comparison keep the first timing ruler clear of the
  // second rail's legend, even at the compact/wide breakpoint. The later
  // spectrum follows the added canvas height; no plot or text is scaled down.
  const timbreDims={wide:{...dims.wide,h:591,top:82,ph:106,second:295},
    compact:{...dims.compact,h:503,top:70,ph:88,second:249}};
  const C={ink:'#2c5055',mute:'#506a69',rule:'#93aea2',major:'#c8dcd0',minor:'#e2ece2',axis:'#77958c',
    a:'#286f78',b:'#a6623f',aDark:'#215e66',bDark:'#8e512e'};
  const ids=new WeakMap();let seq=0;
  const num=x=>Number(x.toFixed(10)),fin=x=>typeof x==='number'&&Number.isFinite(x),
    repr=x=>fin(x)?String(Number(x.toPrecision(8))):'—';
  const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    attr=(k,v)=>` ${k}="${safe(v)}"`;
  function tx(x,y,text,o={}){
    return `<text x="${num(x)}" y="${num(y)}" text-anchor="${o.anchor||'middle'}" font-size="${o.size||16}" font-weight="${o.weight||620}" fill="${o.color||C.ink}"${o.data||''}>${safe(text)}</text>`;
  }
  function line(x1,y1,x2,y2,o={}){
    return `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}"${attr('stroke',o.color||C.rule)}${attr('stroke-width',o.width||1)} stroke-linecap="round"${o.dash?attr('stroke-dasharray',o.dash):''}${o.data||''}/>`;
  }
  function valid(s){
    if(!s?.ok||!Array.isArray(s.timesMs)||s.timesMs.length<2)return false;
    const W=s.axis?.time?.[1];
    const axis=s.axis?.amplitude,scale=s.timbre ? .15 : 1;
    return [5,10,20].includes(W)&&s.axis.time[0]===0&&axis?.[0]===-scale&&axis[1]===scale&&
      s.timesMs[0]===0&&s.timesMs.at(-1)===W&&s.timesMs.every(fin)&&
      [s.tracks?.a,s.tracks?.b].every(v=>v&&fin(v.frequency)&&fin(v.amplitude)&&v.amplitude>=0&&v.amplitude<=1&&
        Array.isArray(v.samples)&&v.samples.length===s.timesMs.length&&v.samples.every(j=>fin(j)&&Math.abs(j)<=scale)&&(!s.timbre||Array.isArray(v.signal?.partials)));
  }
  function layout(host,o){
    if(typeof o.compact==='boolean')return o.compact?dims.compact:dims.wide;
    const w=host.clientWidth||host.parentElement?.clientWidth;
    return fin(w)&&w>0&&w<595?dims.compact:dims.wide;
  }
  // The compact SVG scales to its observed host width. On a phone, its
  // fixed coordinate labels used to be less than 10 CSS px. Keep the
  // existing scale/plot heights and source samples, but give numerical
  // ticks, period calipers and the units note a readable CSS-pixel floor.
  // Only the narrow compact chart receives extra annotation space.
  function readableCompact(d,cssWidth,timbre){
    if(d.w!==dims.compact.w||!fin(cssWidth)||cssWidth<=0)return d;
    const floor=12*d.w/cssWidth;
    if(floor<=12.4)return d;
    // Avoid an unbounded viewBox on a transient one-pixel hidden surface.
    // The stage redraws after layout; actual supported phone widths >=260
    // CSS px receive the full 12px floor.
    const axis=Math.max(12.4,Math.min(20,floor)),time=Math.max(12.7,axis),
      period=Math.max(14,axis),footer=Math.max(12.95,axis),
      spectrumTick=Math.max(12.5,axis),spectrumHz=Math.max(13,axis),spectrumTitle=Math.max(14,axis),
      timePad=Math.max(19,Math.ceil(time+5)),periodPad=Math.max(34,Math.ceil(timePad+period*.78+6)),
      periodBaseline=Math.max(4.4,period*.34),
      railGutter=Math.ceil(Math.max(0,periodPad-34+periodBaseline-4.4+(period-14)*.24+3)),
      spectrumHzPad=Math.max(19,Math.ceil(spectrumHz+4)),
      spectrumBottom=50+Math.ceil(Math.max(0,footer-12.95)+Math.max(0,spectrumHz-13)*.8+5),
      spectrumGutter=timbre?Math.ceil(spectrumBottom-50+Math.max(0,spectrumTitle-14)+3):0;
    // The longer bipolar ±0.15 labels need a little more left space;
    // the pure ±1 axis and right bound of both plots remain unchanged.
    const left=timbre?Math.max(d.left,Math.ceil(axis*2.7+11)):d.left;
    return {...d,left,second:d.second+railGutter,h:d.h+2*railGutter+spectrumGutter,
      readable:{axis,time,period,footer,spectrumTick,spectrumHz,spectrumTitle,timePad,
        periodPad,periodBaseline,spectrumHzPad,spectrumBottom}};
  }
  function spectrum(state,d,compact){
    const {left:L,right:R,h,readable:r}=d,base=h-(r?r.spectrumBottom:compact?50:60),height=compact?32:44,dx=compact?4:5;
    const a=state.tracks.a.signal.partials,b=state.tracks.b.signal.partials;
    const frequencies=[...new Set([...a,...b].map(p=>p.frequency))].sort((x,y)=>x-y);
    // Track A is the fixed pure reference; use its actual coefficient
    // as full scale, never normalize B independently when its mix changes.
    const max=a[0].coefficient,datum=.05,datumY=base-height*datum/max;
    let s='<g data-timbre-spectrum="true">'+
      tx(L,base-height-(compact?11:12),'数字频谱振幅 · A / B',{anchor:'start',size:r?.spectrumTitle??(compact?14:18),weight:740})+
      line(L,base,R,base,{color:C.axis})+
      line(L,datumY,R,datumY,{color:C.major,dash:'3 3',data:attr('data-spectrum-tick',datum)})+
      tx(L-6,datumY+(r?r.spectrumTick*.34:4),String(datum),{anchor:'end',size:r?.spectrumTick??(compact?12.5:15),
        color:C.mute,data:attr('data-spectrum-tick-label',datum)});
    for(const [i,frequency] of frequencies.entries()){
      const cx=L+(R-L)*(i===0?.3:.72);
      for(const [index,key] of ['a','b'].entries()){
        const component=state.tracks[key].signal.partials.find(p=>p.frequency===frequency);
        if(!component)continue;
        const x=cx+(index===0?-dx:dx)*1.5,value=component.coefficient;
        s+=line(x,base,x,base-height*value/max,{color:C[key],width:compact?5:7,
          data:attr('data-spectrum-track',key)+attr('data-spectrum-hz',frequency)+attr('data-spectrum-coefficient',value)});
      }
      s+=tx(cx,base+(r?r.spectrumHzPad:compact?19:23),frequency+' Hz',{size:r?.spectrumHz??(compact?13:16),color:C.mute});
    }
    return s+'</g>';
  }
  function frame(state,d,id,cssWidth,canPick,pin){
    const compact=d.w===dims.compact.w,{w,h,left:L,right:R,ph,badge,readable:r}=d,wide=!compact;
    const baseline=`<defs><linearGradient id="${id}-paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffef5"/><stop offset="1" stop-color="#eef6ea"/></linearGradient>
       <clipPath id="${id}-a"><rect x="${L-1.55}" y="${d.top-1.55}" width="${R-L+3.1}" height="${ph+3.1}"/></clipPath>
       <clipPath id="${id}-b"><rect x="${L-1.55}" y="${d.second-1.55}" width="${R-L+3.1}" height="${ph+3.1}"/></clipPath>
       </defs><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="${wide?16:13}" fill="url(#${id}-paper)" stroke="#dae7db"/>`;
    if(!valid(state))return{html:baseline+tx(w*.5,h*.44,'请先应用有效的双轨参数',{size:wide?22:17,color:C.mute}),title:'没有可绘制的有效声波参数',ms:null};
    const W=state.axis.time[1],ms=t=>L+(R-L)*t/W,ticks=Array.from({length:5},(_,i)=>W*i/4),
      desc=[],nearZero=[],pxPerUnit=cssWidth/w,timbre=Boolean(state.timbre),limit=state.axis.amplitude[1];
    let s=baseline;
    s+=tx(L,compact?27:31,'同一时窗与振幅刻度',{anchor:'start',size:compact?16.2:21.2,weight:750});
    s+=tx(R,compact?27:31,`${W} ms`,{anchor:'end',size:compact?15.4:20.7,weight:750,color:C.mute});
    if(canPick)s+=tx((L+R)*.55,compact?27:31,'点波形看膜片',{size:compact?10.5:14,color:C.mute});
    const atPin=Number.isInteger(pin)&&pin>=0&&pin<state.timesMs.length;
    for(const [index,key] of ['a','b'].entries()){
      const T=index===0?d.top:d.second,B=T+ph,Y=(a)=>T+(1-a/limit)*ph*.5,o=state.tracks[key],
        freq=repr(o.frequency),amp=repr(o.amplitude),flat=o.amplitude===0,co=C[key],name=key.toUpperCase();
      s+=`<g data-track="${key}" data-frequency-hz="${o.frequency}" data-amplitude="${o.amplitude}" data-window-ms="${W}">
        <rect data-plot="${key}" x="${L}" y="${T}" width="${R-L}" height="${ph}" fill="#fcfdf5" stroke="${C.rule}" stroke-width="1.06" data-time-min-ms="0" data-time-max-ms="${W}" data-amplitude-min="${-limit}" data-amplitude-max="${limit}"${canPick?' tabindex="0" role="slider" style="cursor:crosshair"'+attr('aria-label',name+' 轨取样时刻；左右键选择，回车看膜片')+attr('aria-valuemin',0)+attr('aria-valuemax',W)+attr('aria-valuenow',atPin?state.timesMs[pin]:0)+attr('aria-valuetext',(atPin?state.timesMs[pin]:0)+' 毫秒'):''}/>`;
      const hy=T-(compact?20:25),bcy=hy-(compact?6:7.5),dash=index===0?null:'7 4';
      s+=`<rect x="${L}" y="${num(bcy-badge*.5)}" width="${badge}" height="${badge}" rx="4" fill="${co}"/>`+
        tx(L+badge*.5,hy,name,{size:compact?13.6:17.9,weight:820,color:'#fff9e5'});
      const icon=L+badge+(compact?9:13),l=compact?19:26;
      s+=line(icon,bcy,icon+l,bcy,{color:co,width:2.6,dash});
      s+=tx(icon+l+(compact?7:10),hy,`${timbre?'基频 ':flat?'设置 ':''}${freq} Hz`,{size:compact?15.3:20.4,weight:740,color:co,anchor:'start'});
      s+=tx(R,hy,timbre?`周期 RMS ≈ ${o.signal.rms.toFixed(4)}`:`相对振幅 ${amp}`,{anchor:'end',size:compact?13.9:18.5,color:co,weight:700});
      for(let t=1;t<16;t++){
        const x=ms(W*t/16),major=t%4===0;
        s+=line(x,T,x,B,{color:major?C.major:C.minor,width:major?1.035:.76});
      }
      for(let j=-3;j<=3;j++)if(j!==0){
        const y=Y(j*.25*limit);
        s+=line(L,y,R,y,{color:j%2===0?C.major:C.minor,width:j%2===0?1:.76});
      }
      s+=line(L,Y(0),R,Y(0),{color:C.axis,width:1.17,data:attr('data-zero-line',key)});
      for(const v of [-limit,0,limit]){
        const y=Y(v);s+=line(L-4.5,y,L,y,{color:C.axis,data:attr('data-amplitude-tick',v)});
        s+=tx(L-(compact?8:11),y+(r?r.axis*.35:compact?4.4:5),v>0?'+'+limit:v<0?'−'+limit:'0',{size:r?.axis??(compact?12.4:16.2),
          anchor:'end',color:C.mute,weight:660});
      }
      for(const t of ticks){
        const x=ms(t);s+=line(x,B,x,B+5,{color:C.axis,data:attr('data-time-ms',t)});
        s+=tx(x,B+(r?r.timePad:compact?19:24),repr(t)+(t===W?' ms':''),{size:r?.time??(compact?12.7:16.3),color:C.mute,
          anchor:r&&t===W?'end':'middle'});
      }
      const pointY=o.samples.map(v=>num(Y(v))),zero=num(Y(0));
      // Use the already drawn coordinates and the real shared viewport, never
      // a separate gain/scale: a nonzero path can project inside one CSS pixel.
      const tiny=!flat&&pointY.every(y=>Math.abs(y-zero)*pxPerUnit<1);
      if(tiny)nearZero.push(name);
      const ruler=!flat&&!tiny&&o.fullCycleInWindow===true&&fin(o.periodMs)&&o.periodMs>0&&o.periodMs<=W;
      if(ruler){
        // The two ends are the same rising phase (t=0 and t=T) on the
        // real, shared time axis. The ruler is not a live audio trace.
        const end=ms(o.periodMs),middle=(L+end)*.5,y=B+(r?r.periodPad:compact?34:42),ink=C[key+'Dark'],
          halfLabel=r?Math.max(24,Math.ceil(r.period*1.55+5)):compact?24:30,internal=end-L>=2*halfLabel+16,
          rulerLine=(a,b)=>line(a,y,b,y,{color:ink,width:2.15});
        s+='<g data-period-ruler="'+key+'"'+attr('data-period-ms',o.periodMs)+' aria-hidden="true">'+
          line(L,y-4.4,L,y+4.4,{color:ink,width:2.15,data:attr('data-period-edge','start')})+
          line(end,y-4.4,end,y+4.4,{color:ink,width:2.15,data:attr('data-period-edge','end')})+
          (internal?rulerLine(L,middle-halfLabel)+rulerLine(middle+halfLabel,end):rulerLine(L,end))+
          tx(internal?middle:end+8,y+(r?r.periodBaseline:compact?4.4:5.1),'一周期',
            {anchor:internal?'middle':'start',size:r?.period??(compact?14:17),color:ink,weight:690})+'</g>';
      }
      const d0=pointY.map((y,i)=>`${i===0?'M':'L'}${num(ms(state.timesMs[i]))} ${y}`).join('');
      s+=`<g clip-path="url(#${id}-${key})"><path data-wave="${key}" data-wave-flat="${String(flat)}" data-near-zero-line="${String(tiny)}" data-sample-count="${o.samples.length}" data-first-amplitude="${o.samples[0]}" data-last-amplitude="${o.samples.at(-1)}" d="${d0}" stroke="${co}" stroke-width="${index===0?2.75:2.90}" stroke-linecap="round" stroke-linejoin="round" fill="none"${dash?attr('stroke-dasharray',dash):''}/></g>`;
      if(atPin){
        const px=ms(state.timesMs[pin]),py=Y(o.samples[pin]);
        s+='<g pointer-events="none" aria-hidden="true">'+line(px,T,px,B,{color:co,dash:'2 4',width:1.25})+
          '<circle data-clock-sample="'+key+'" data-index="'+pin+'" cx="'+num(px)+'" cy="'+num(py)+'" r="'+(compact?3.5:4.5)+'" fill="'+co+'" stroke="#fffdf2" stroke-width="1.5"/></g>';
      }
      s+='</g>';
      desc.push(timbre?`${name}轨基频 ${freq} 赫兹，频谱成分 ${o.signal.partials.map(p=>p.frequency).join('、')} 赫兹，整周期数字均方根约 ${o.signal.rms.toFixed(4)}，细尺标出一个周期。`:
        `${name}轨频率设置 ${freq} 赫兹，相对振幅 ${amp}${flat?'，是零振幅直线，不能由此观察音调':tiny?'，波形贴近零线，振幅非零':ruler?'，细尺标出一个周期':''}。`);
    }

    if(timbre)s+=spectrum(state,d,compact);
    const footer=timbre?'整周期 RMS 相同；非窗内统计、非响度':nearZero.length?`${nearZero.join('、')} 轨贴近零线，振幅非零`:'相对振幅，不是声压级';
    s+=tx(L,h-11,footer,{anchor:'start',size:r?.footer??(compact?12.95:16.6),color:C.mute,
      data:nearZero.length?attr('data-near-zero-tracks',nearZero.join(',')):''});
    return{html:s,title:`共享 0 到 ${W} 毫秒横轴、${timbre?'负0.15到正0.15':'负1到正1'}的相对振幅纵轴。${desc.join('')}`,ms:W};
  }
  function render(host,o={}){
    if(!host||typeof host!=='object')return null;
    const standard=layout(host,o),state=o.solution??o.live,
      base=state?.timbre?timbreDims[standard===dims.compact?'compact':'wide']:standard,svg=String(host.tagName||host.nodeName||'').toLowerCase()==='svg'||host.namespaceURI===NS;
    let id=ids.get(host);if(!id){id='soundwave-'+(++seq);ids.set(host,id);}
    const measure=host.clientWidth||host.parentElement?.clientWidth,
      cssWidth=fin(measure)&&measure>0?measure:base.w,d=readableCompact(base,cssWidth,Boolean(state?.timbre));
    const r=frame(state,d,id,cssWidth,o.canPick===true,o.pin),at={viewBox:`0 0 ${d.w} ${d.h}`,preserveAspectRatio:'xMidYMid meet',role:o.canPick?'group':'img','aria-label':r.title,
      'font-family':FONTS,'data-time-unit':'ms','data-window-ms':r.ms??'','data-amplitude-range':r.ms!==null&&state?.timbre?'-0.15,0.15':'-1,1'};
    if(svg){for(const [k,v] of Object.entries(at))host.setAttribute?.(k,v);host.innerHTML=r.html;}
    else host.innerHTML=`<svg xmlns="${NS}"${Object.entries(at).map(([k,v])=>attr(k,v)).join('')}>${r.html}</svg>`;
    return standard===dims.compact?'compact':'wide';
  }
  return Object.freeze({render});
});
