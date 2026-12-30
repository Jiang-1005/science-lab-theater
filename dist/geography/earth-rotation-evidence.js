/* Shared model-time axis for geometry of rotation; not dates, time zones or real forecasts. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.EarthRotationEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=Object.freeze,own=(o,k)=>!!o&&Object.hasOwn(o,k), MAX_RECORDS=16;
  const W=350,H=115,X0=34,X1=329,Y={a:54,b:86},TICKS=[0,6,12,18,24];
  const XM=(X1-X0)/24;
  const DISPLAY=f({
    dawn:'晨线',dusk:'昏线',day:'白昼',night:'夜晚',noon:'太阳正午',midnight:'太阳午夜'
  });
  const POINT=f({a:'A 地',b:'B 地'});
  const EVENT_NAMES=f({dawn:'晨线',dusk:'昏线',noon:'正午',midnight:'午夜'});
  const T0=f({n:0n,d:1n,text:'0',value:0}), T24=f({n:24n,d:1n,text:'24',value:24});
  const pow10=x=>10n**BigInt(x);
  const trim=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function rational(source){
    let token=source,rationalN,rationalD;
    if(source&&typeof source==='object'){
      token=source.exact;
      const {numerator,denominator}=source;
      if((typeof numerator==='string'||typeof numerator==='bigint')&&
        (typeof denominator==='string'||typeof denominator==='bigint')&&
        /^-?\d{1,160}$/.test(String(numerator))&&/^\d{1,160}$/.test(String(denominator))){
        rationalN=BigInt(numerator);rationalD=BigInt(denominator);
      }
    }
    if(typeof token!=='string'&&typeof token!=='number') return null;
    const text=String(token);
    if(text.length>324) return null;
    let n=rationalN,d=rationalD;
    const fract=/^([+-]?\d{1,160})\/(\d{1,160})$/.exec(text);
    if(n===undefined&&fract){n=BigInt(fract[1]);d=BigInt(fract[2]);}
    if(n===undefined){
      const m=/^([+-]?)(\d{1,120})(?:\.(\d{1,120}))?(?:e([+-]?\d{1,3}))?$/i.exec(text);
      if(!m) return null;
      const fraction=m[3]||'',exponent=Number(m[4]||0)-fraction.length;
      if(Math.abs(exponent)>320) return null;
      n=BigInt(m[2]+fraction)*(m[1]==='-'?-1n:1n);
      d=1n;if(exponent>=0)n*=pow10(exponent);else d=pow10(-exponent);
    }
    if(d===0n) return null;
    const converted=Number(n)/Number(d);
    const value=source&&typeof source==='object'&&typeof source.value==='number'?source.value:
      Number.isFinite(converted)?converted:Number(text);
    if(!Number.isFinite(value)||(!/^[+\-0-9./eE]+$/.test(text))) return null;
    return f({n,d,text,value});
  }
  const cmp=(a,b)=>{const v=a.n*b.d-b.n*a.d;return v<0n?-1:v>0n?1:0;};
  function inRange(value,min,max,allowMax=true){
    if(!value) return false;
    const lo=BigInt(min)*value.d,hi=BigInt(max)*value.d;
    return value.n>=lo&&(allowMax?value.n<=hi:value.n<hi);
  }
  const xOf=h=>X0+Math.max(0,Math.min(24,h))*XM;
  const coord=v=>Number(v.toFixed(8));
  const pad=n=>String(n).padStart(2,'0');
  function clock(r){
    const seconds=r.n*3600n/r.d,rem=(r.n*3600n)%r.d;
    const decimal=Number(rem*1000n/r.d);
    const h=seconds/3600n,m=seconds/60n%60n,s=seconds%60n;
    const base=pad(h)+':'+pad(m);
    if(rem===0n&&s===0n) return f({text:base,detail:'',exact:true,label:base});
    let value=base+':'+pad(s),detail='';
    if(decimal>0) value+='.'+String(decimal).padStart(3,'0').replace(/0+$/,'');
    if(rem*1000n%r.d!==0n) detail=decimal===0?'之后不足 1 毫秒':'（按毫秒截取）';
    return f({text:value,detail,exact:!detail,label:value+(detail?' '+detail:'')});
  }
  // Expose the same bounded clock formatter to the primary reference
  // display. It does not rebuild the evidence model or its history.
  function referenceClock(value){
    const r=rational(value);
    return inRange(r,0,24)?clock(r):null;
  }
  // Keep ordinary whole-second clocks as authored. Only the existing
  // two local readouts need the already bounded exact-time formatter
  // when a valid coordinate or reference produces a fractional second.
  function localDisplay(point){
    const c=referenceClock(point?.localHourExact),original=point?.localClock;
    if(!c)return f({text:original,label:original});
    const text=c.exact&&c.text.length<=8?original:(c.exact?'':'≈')+c.text;
    return f({text,label:c.exact?text:c.label});
  }
  function coordLabel(r,vertical){
    if(r.n===0n) return vertical?'赤道':'0°经线';
    if(!vertical&&(r.n===180n*r.d||r.n===-180n*r.d)) return '180°经线';
    const display=r.text.replace(/^[+-]/,'');
    const value=/\//.test(display)?'('+display+')':display;
    const hemisphere=vertical?(r.n>0n?'北纬':'南纬'):(r.n>0n?'东经':'西经');
    return hemisphere+' '+value+'°';
  }
  // Same exact geographic identity as the observation ledger, but bounded
  // for the compact live cards. Never print a tiny nonzero site as zero.
  function locationDisplay(place){
    const lon=rational(place?.longitude),lat=rational(place?.latitude);
    if(!inRange(lon,-180,180)||!inRange(lat,-60,60))return null;
    const compact=(r,vertical)=>{
      if(r.n===0n||!vertical&&(r.n===180n*r.d||r.n===-180n*r.d))return coordLabel(r,vertical);
      const direction=vertical?(r.n>0n?'北':'南'):(r.n>0n?'东':'西');
      const scaled=(r.n<0n?-r.n:r.n)*1000n,value=scaled/r.d,rest=scaled%r.d;
      if(value===0n)return direction+'<0.001°';
      const digits=String(value).padStart(4,'0'),fraction=digits.slice(-3).replace(/0+$/,'');
      return direction+(rest?'≈':'')+digits.slice(0,-3)+(fraction?'.'+fraction:'')+'°';
    };
    return f({longitude:compact(lon,false),latitude:compact(lat,true),
      label:coordLabel(lon,false)+' · '+coordLabel(lat,true)});
  }
  function eventSequence(q){
    if(!q?.events) return null;
    const out={};
    for(const k of Object.keys(EVENT_NAMES)){
      const r=rational(q.events[k]);
      if(!inRange(r,0,24,false)) return null;
      out[k]=r;
    }
    if(cmp(out.dawn,out.dusk)===0||cmp(out.noon,out.midnight)===0) return null;
    return f(out);
  }
  const noChoice=(p)=>p!=='a'&&p!=='b'&&p!=='same';
  function forecast(q,opts){
    if(opts.checked!==true||noChoice(opts.prediction)) return null;
    const secondsSame=clock(q.a.times.noon).label===clock(q.b.times.noon).label;
    const answer=q.order===-1?'a':q.order===1?'b':'same';
    return f({answer,correct:answer===opts.prediction,
      text:answer==='same'?'两地在同一参考时刻达到地方太阳正午。':POINT[answer]+'在这一参考日里先到地方太阳正午。',
      sameProjection:answer!=='same'&&secondsSame});
  }
  function readPoint(g,id,paramsExact){
    if(!g) return null;
    const lon=rational(g.longitudeExact??paramsExact?.[id]?.longitude??g.longitude);
    const lat=rational(g.latitudeExact??paramsExact?.[id]?.latitude??g.latitude);
    const time=rational(g.localHourExact??g.localHour);
    const events=eventSequence(g);
    const event=own(EVENT_NAMES,g.event)?g.event:null;
    let status=event&&own(DISPLAY,event)?event:g.status;
    if(!own(DISPLAY,status)&&own(DISPLAY,g.light)) status=g.light;
    if(!inRange(lon,-180,180)||!inRange(lat,-60,60)||!inRange(time,0,24,false)||!own(DISPLAY,status)||!events) return null;
    // Preserve the actual modeled height, not a new estimate from its clock.
    const altitude=Number.isFinite(g.solarAltitude)&&Math.abs(g.solarAltitude)<=90?g.solarAltitude:null;
    return f({id,lon,lat,time,status,clock:clock(time),times:events,altitude,location:coordLabel(lon,false)+' · '+coordLabel(lat,true)});
  }
  function stable(source){
    if(!source||source.ok!==true||!source.params||!source.groups) return null;
    const ref=rational(source.paramsExact?.referenceHour??source.referenceHourExact??source.params.referenceHour);
    const a=readPoint(source.groups.a,'a',source.paramsExact),b=readPoint(source.groups.b,'b',source.paramsExact);
    if(!inRange(ref,0,24)||!a||!b||![0,-1,1].includes(source.solarNoonReferenceOrder)||
      typeof source.samePoint!=='boolean'||source.solarNoonReferenceOrder!==cmp(a.times.noon,b.times.noon)) return null;
    const sameMeridian=cmp(a.lon,b.lon)===0||(sameAntimeridian(a.lon)&&sameAntimeridian(b.lon));
    if(source.samePoint!==(sameMeridian&&cmp(a.lat,b.lat)===0)) return null;
    if(sameMeridian!==(source.solarNoonReferenceOrder===0)) return null;
    return f({ok:true,ref,a,b,order:source.solarNoonReferenceOrder,samePoint:source.samePoint,sameMeridian,reference:clock(ref)});
  }
  const sameAntimeridian=r=>r.n===180n*r.d||r.n===-180n*r.d;
  function readGeometry(r){
    const pairs=cmp(r.times.dawn,r.times.dusk)<0?
      [['night',T0,r.times.dawn],['day',r.times.dawn,r.times.dusk],['night',r.times.dusk,T24]]:
      [['day',T0,r.times.dusk],['night',r.times.dusk,r.times.dawn],['day',r.times.dawn,T24]];
    return f(pairs.filter(([,a,b])=>cmp(a,b)<0).map(([kind,from,to])=>f({kind,from,to})));
  }
  function geometry(solution){
    const q=stable(solution);
    return q?f({width:W,height:H,x0:X0,x1:X1,cursor:xOf(q.ref.value),
      a:readGeometry(q.a),b:readGeometry(q.b)}):null;
  }
  const gcd=(x,y)=>y===0n?x:gcd(y,x%y);
  function fractionKey(r){const d=gcd(r.n<0n?-r.n:r.n,r.d);return String(r.n/d)+'/'+String(r.d/d);}
  function makeRecord(q){
    return f({reference:q.reference.label,referenceExact:q.ref.text,orderedKey:
      (cmp(q.ref,T24)===0?'0/1':fractionKey(q.ref))+'|'+[q.a,q.b].map(g=>
        (sameAntimeridian(g.lon)?'180/1':fractionKey(g.lon))+','+fractionKey(g.lat)).join('|'),
      groups:f(Object.fromEntries([q.a,q.b].map(g=>[g.id,f({location:g.location,clock:g.clock.label,status:g.status,altitude:g.altitude})])))});
  }
  // Keep records strictly tied to snapshot writes from the notebook, not arbitrary renderer text.
  const observations=new WeakSet();
  function model(opts={}){
    if(!opts||typeof opts!=='object') return f({ok:false});
    const q=stable(opts.solution);
    if(!q) return f({ok:false});
    const supplied=Array.isArray(opts.records)?opts.records:[];
    const records=f(supplied.filter(v=>v&&typeof v==='object'&&observations.has(v)).slice(0,MAX_RECORDS));
    return f({...q,feedback:forecast(q,opts),records,showMethod:opts.showMethod===true});
  }

  function bands(group){
    const y=Y[group.id],height=16;
    return readGeometry(group).map(piece=>{
      const left=xOf(piece.from.value),right=xOf(piece.to.value);
      const wide=Math.max(0,right-left);
      let hatch='';
      if(piece.kind==='night'){
        for(let line=left+4;line+6<right;line+=9){
          hatch+='M'+coord(line)+' '+(y+5)+'l6 -10 ';
        }
      }
      return '<g data-rotation-band="'+group.id+'" data-rotation-band-kind="'+piece.kind+'" data-from="'+trim(piece.from.text)+'" data-to="'+trim(piece.to.text)+'">'+
        '<rect x="'+coord(left)+'" y="'+(y-height/2)+'" width="'+coord(wide)+'" height="'+height+'" fill="'+(piece.kind==='night'?'#334d71':'#efc566')+'"/>'+
        (hatch?'<path d="'+hatch+'" fill="none" stroke="#879fba" stroke-width=".8"/>':'')+'</g>';
    }).join('');
  }
  function marker(point,kind,dimension,plain){
    const read=point.times[kind],x=xOf(read.value),y=Y[point.id];
    const rgb=kind==='noon'?'#8e3438':'#1d394d';
    const filled=kind==='dawn'?coord(x-4)+' '+(y-12)+' '+coord(x+4)+' '+(y-12)+' '+coord(x)+' '+(y-19):
      kind==='dusk'?coord(x-4)+' '+(y-19)+' '+coord(x+4)+' '+(y-19)+' '+coord(x)+' '+(y-12):
        coord(x)+' '+(y-19)+' '+coord(x+4)+' '+(y-15)+' '+coord(x)+' '+(y-11)+' '+coord(x-4)+' '+(y-15);
    return '<g data-rotation-marker="'+point.id+'" data-rotation-event="'+kind+'" data-time="'+trim(read.text)+'"'+(plain?' aria-hidden="true"':'')+'>'+
      '<title>'+POINT[point.id]+' '+EVENT_NAMES[kind]+' · 参考 '+trim(clock(read).label)+'</title>'+
      '<line x1="'+coord(x)+'" y1="'+(y-8)+'" x2="'+coord(x)+'" y2="'+(y+8)+'" stroke="'+rgb+'" stroke-width="'+dimension+'"/>'+
      '<polygon points="'+filled+'" stroke="'+rgb+'" fill="#fffdf6" stroke-width="1.4"/></g>';
  }
  // The event list stays half-open [00:00, 24:00). At the exact displayed
  // closing instant, the cursor itself can show the event from phase zero.
  function seamPin(q,point){
    const kind=point.status;
    if(cmp(q.ref,T24)!==0||!(kind==='dawn'||kind==='dusk'||kind==='noon'&&q.feedback)||
      cmp(point.times[kind],T0)!==0)return {kind:'',path:''};
    const y=Y[point.id];
    const path=kind==='dawn'?'M0 '+(y-4.8)+'L4.4 '+(y+3.8)+'L-4.4 '+(y+3.8)+'Z':
      kind==='dusk'?'M-4.4 '+(y-3.8)+'L4.4 '+(y-3.8)+'L0 '+(y+4.8)+'Z':
        'M0 '+(y-5)+'L4.2 '+y+'L0 '+(y+5)+'L-4.2 '+y+'Z';
    return {kind,path};
  }
  function cursorPin(q,point){
    const {kind,path}=seamPin(q,point);
    const k=point.id,normal=k==='a'?'<circle cx="0" cy="54" r="3.8"':
      '<rect x="-3.5" y="82.5" width="7" height="7" rx="1.15"';
    const ink=' fill="#fffefa" stroke="#135e63"';
    return normal+ink+' stroke-width="'+(k==='a'?1.8:1.7)+'" data-rotation-cursor-pin="'+k+'" display="'+(kind?'none':'inline')+'"/>'+
      '<path data-rotation-cursor-seam="'+k+'" data-phase="'+kind+'" aria-hidden="true" d="'+path+'"'+ink+' stroke-width="1.7" stroke-linejoin="round"/>';
  }
  function drawing(q){
    const ticks=TICKS.map(t=>{
      const x=xOf(t);
      return '<line x1="'+coord(x)+'" y1="29" x2="'+coord(x)+'" y2="98" stroke="#e4ebe9"/>'+
        '<text x="'+coord(x)+'" y="22" text-anchor="middle" fill="#4a5d72" font-size="11">'+pad(t)+':00</text>';
    }).join('');
    const cursor=coord(xOf(q.ref.value));
    return '<svg data-earth-rotation-timeline role="img" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" aria-label="'+trim(svgLabel(q))+'">'+
      '<rect x="0" width="350" height="115" y="0" rx="10" fill="#fbfdfc"/>'+
      '<g font-family="system-ui,-apple-system,Microsoft YaHei,sans-serif">'+ticks+
      [q.a,q.b].map(row=>'<g data-rotation-track="'+row.id+'"><text x="16" y="'+(Y[row.id]+4)+'" text-anchor="middle" font-weight="800" fill="#25455a" font-size="14">'+
        row.id.toUpperCase()+'</text>'+bands(row)+'<rect x="'+X0+'" y="'+(Y[row.id]-8)+'" width="'+(X1-X0)+'" height="16" fill="none" stroke="#91a3ad" stroke-width=".7"/></g>').join('')+
      '<g data-rotation-cursor="'+trim(q.ref.text)+'" transform="translate('+cursor+' 0)"><line x1="0" y1="27" x2="0" y2="101" stroke="#135e63" stroke-opacity=".8" stroke-width="1.35" stroke-dasharray="2.5 3"/>'+
      '<path d="M-4 101H4L0 97Z M-4 28H4L0 32Z" fill="#135e63"/>'+
      cursorPin(q,q.a)+cursorPin(q,q.b)+'</g>'+
      [q.a,q.b].map(row=>marker(row,'dawn',1.18,false)+marker(row,'dusk',1.18,false)+(q.feedback?marker(row,'noon',1.4,false):'')).join('')+
      '</g></svg>';
  }
  const svgLabel=q=>'同一参考日时间轴，参考时刻 '+q.reference.label+'，A 地 '+DISPLAY[q.a.status]+'，B 地 '+DISPLAY[q.b.status];

  const css='<style>'+
    '[data-earth-rotation-evidence]{min-inline-size:0;overflow-wrap:anywhere;color:#263b4d;line-height:1.49}'+
    '[data-earth-rotation-evidence] p{margin:.24rem 0}'+
    '[data-earth-rotation-evidence] .er-e-title{display:flex;align-items:baseline;justify-content:space-between;gap:.2rem .7rem;flex-wrap:wrap}'+
    '[data-earth-rotation-evidence] .er-e-title strong{font-size:1rem;color:#1c394d}'+
    '[data-earth-rotation-evidence] .er-e-current{font-weight:780;font-size:.86rem;color:#155955;max-inline-size:100%}'+
    '[data-earth-rotation-evidence] svg{display:block;width:100%;height:auto;margin:.24rem 0 .16rem}'+
    '[data-earth-rotation-evidence] .er-e-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9.25rem),1fr));gap:.39rem}'+
    '[data-earth-rotation-evidence] .er-e-card{min-inline-size:0;background:#eff8f6;border:1px solid #d2e6e1;border-radius:9px;padding:.36rem .45rem}'+
    '[data-earth-rotation-evidence] .er-e-card:nth-child(2){background:#f1f5fa;border-color:#dbe6f1}'+
    '[data-earth-rotation-evidence] .er-e-head{font-size:.82rem;font-weight:740;color:#2e4860;line-height:1.4}'+
    '[data-earth-rotation-evidence] .er-e-clock{display:block;font-size:clamp(1.12rem,2.2vw,1.52rem);line-height:1.25;font-weight:810;letter-spacing:-.035em;font-variant-numeric:tabular-nums;color:#233e4f}'+
    '[data-earth-rotation-evidence] .er-e-location,[data-earth-rotation-evidence] .er-e-note{font-size:.79rem;color:#456073}'+
    '[data-earth-rotation-evidence] [data-earth-rotation-detail]:empty{display:none}'+
    '[data-earth-rotation-evidence] .er-e-status{font-size:.84rem;font-weight:760;color:#21475d}'+
    '[data-earth-rotation-evidence] .er-e-key{display:flex;gap:.18rem .65rem;flex-wrap:wrap;font-size:.76rem;color:#3c566a;margin:.15rem 0 .42rem}'+
    '[data-earth-rotation-evidence] .er-e-key i{display:inline-block;vertical-align:-.02em;width:.8rem;height:.65rem;border:1px solid #5e7080;border-radius:2px;margin-right:.17rem}'+
    '[data-earth-rotation-evidence] .er-e-key .sun{background:#efc566}[data-earth-rotation-evidence] .er-e-key .dark{background:repeating-linear-gradient(135deg,#334d71,#334d71 3px,#879fba 3px,#879fba 4px)}'+
    '[data-earth-rotation-evidence] .er-e-result{margin:.37rem 0;padding:.33rem .48rem;border-left:3px solid #398383;border-radius:5px;background:#edf7f4;font-size:.84rem}'+
    '[data-earth-rotation-evidence] .er-e-result dl{display:grid;grid-template-columns:1fr 1fr;gap:.1rem .36rem;margin:.23rem 0}'+
    '[data-earth-rotation-evidence] .er-e-result dt{font-weight:730}[data-earth-rotation-evidence] .er-e-result dd{margin:0;font-variant-numeric:tabular-nums}'+
    '[data-earth-rotation-evidence] .er-e-history{font-size:.82rem;margin-top:.45rem;border-top:1px solid #dbe7e9;padding-top:.32rem}'+
    '[data-earth-rotation-evidence] .er-e-history ol{padding-inline-start:1.35rem;margin:.16rem 0}[data-earth-rotation-evidence] .er-e-history li{margin:.16rem 0}'+
    '[data-earth-rotation-evidence] .er-e-daypart{font-weight:730}[data-earth-rotation-evidence] .er-e-links a{color:#165c76;text-underline-offset:3px}'+
    '</style>';
  function card(g){
    return '<div class="er-e-card" data-earth-rotation-point="'+g.id+'" data-earth-rotation-status="'+g.status+'" data-earth-rotation-local="'+trim(g.time.text)+'">'+
      '<span class="er-e-head">'+POINT[g.id]+' · 地方太阳时</span><strong class="er-e-clock" data-earth-rotation-clock>'+trim(g.clock.text)+'</strong>'+
      '<span class="er-e-note" data-earth-rotation-detail>'+trim(g.clock.detail)+'</span>'+
      '<p class="er-e-status" data-earth-rotation-status-label>'+DISPLAY[g.status]+'</p><span class="er-e-location">'+trim(g.location)+'</span></div>';
  }
  function richResult(q){
    if(!q.feedback) return '';
    const parts=[q.a,q.b].map(g=>'<div><dt>'+POINT[g.id]+'</dt><dd data-earth-noon-reference="'+g.id+'" data-value="'+trim(g.times.noon.text)+'">'+
      trim(clock(g.times.noon).label)+'</dd></div>').join('');
    return '<div class="er-e-result" data-earth-rotation-feedback="'+q.feedback.answer+'" data-correct="'+q.feedback.correct+'" role="status"><strong>'+
      (q.feedback.correct?'预测相符。':'再看两地的正午标记。')+'</strong> '+q.feedback.text+
      '<dl aria-label="两地正午的共同参考时刻">'+parts+'</dl>'+
      (q.feedback.sameProjection?'<p class="er-e-note">两条读数显示相同，未截取的模型时刻能区分先后。</p>':'')+'</div>';
  }
  function altitudeText(angle){
    return Math.abs(angle)>0&&Math.abs(angle)<.05?(angle>0?'略高于 0°':'略低于 0°'):angle.toFixed(1)+'°';
  }
  function history(ordered){
    return '<section class="er-e-history" aria-label="手动观察记录"><strong>我的观察</strong>'+
      (ordered.length?'<ol>'+ordered.map((r,i)=>'<li data-earth-rotation-record="'+(i+1)+'" data-earth-rotation-record-reference="'+trim(r.referenceExact)+'"><b>参考 '+
        trim(r.reference)+'</b><br>'+['a','b'].map(id=>POINT[id]+' '+trim(r.groups[id].clock)+' <span class="er-e-daypart">'+DISPLAY[r.groups[id].status]+
        '</span>'+(Number.isFinite(r.groups[id].altitude)?' <span class="er-e-note" data-earth-rotation-record-altitude="'+id+'">· 太阳高度 '+trim(altitudeText(r.groups[id].altitude))+'</span>':'')+
        '<br><span class="er-e-note">'+trim(r.groups[id].location)+'</span>').join('<br>')+'</li>').join('')+'</ol>':'<p class="er-e-note">还没有手动记录。</p>')+'</section>';
  }
  const method='<p class="er-e-note er-e-links" data-earth-rotation-method="true">本模型太阳赤纬为 0°，只看理想几何；同一经线在同一参考时刻到太阳正午。'+
    '这里不由经度推出法定钟表时，也不预测真实日出。<br><a href="https://aa.usno.navy.mil/faq/eqtime" target="_blank" rel="noopener noreferrer">太阳时的定义</a> · '+
    '<a href="https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html" target="_blank" rel="noopener noreferrer">初中地理实验目录第 4 项</a></p>';
  const drawn=new WeakMap();
  const equalSet=(node,key,next)=>{
    if(node.getAttribute(key)!==next) node.setAttribute(key,next);
  };
  const equalText=(node,next)=>{
    if(node.textContent!==next) node.textContent=next;
  };
  function patchMoment(host,q){
    const setting=host.querySelector('[data-earth-rotation-reference]');
    const svg=host.querySelector('[data-earth-rotation-timeline]');
    const cursor=host.querySelector('[data-rotation-cursor]');
    const nodes=[q.a,q.b].map(g=>{
      const parent=host.querySelector('[data-earth-rotation-point="'+g.id+'"]');
      return parent&&{parent,clock:parent.querySelector('[data-earth-rotation-clock]'),
        detail:parent.querySelector('[data-earth-rotation-detail]'),status:parent.querySelector('[data-earth-rotation-status-label]')};
    });
    if(!setting||!svg||!cursor||nodes.some(x=>!x||!x.clock||!x.detail||!x.status)) return false;
    equalText(setting,'当前 '+q.reference.label);
    equalSet(svg,'aria-label',svgLabel(q));
    equalSet(cursor,'data-rotation-cursor',q.ref.text);
    equalSet(cursor,'transform','translate('+coord(xOf(q.ref.value))+' 0)');
    [q.a,q.b].forEach((g,i)=>{
      const d=nodes[i];
      equalSet(d.parent,'data-earth-rotation-status',g.status);
      equalSet(d.parent,'data-earth-rotation-local',g.time.text);
      equalText(d.clock,g.clock.text);
      equalText(d.detail,g.clock.detail);
      equalText(d.status,DISPLAY[g.status]);
      const pin=cursor.querySelector?.('[data-rotation-cursor-pin="'+g.id+'"]');
      const seam=cursor.querySelector?.('[data-rotation-cursor-seam="'+g.id+'"]');
      if(pin&&seam){
        const {kind,path}=seamPin(q,g);
        equalSet(pin,'display',kind?'none':'inline');
        equalSet(seam,'data-phase',kind);
        equalSet(seam,'d',path);
      }
    });
    return true;
  }
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host)) return false;
    const q=model(opts);
    const key=q.ok?JSON.stringify([q.a.location,q.b.location,[q.a,q.b].map(g=>Object.values(g.times).map(t=>t.text)),
      q.feedback?.answer,q.feedback?.correct,q.showMethod,q.records.map(x=>[x.referenceExact,x.orderedKey])]):'invalid';
    const prev=drawn.get(host);
    if(q.ok&&prev?.key===key&&typeof host.querySelector==='function'&&patchMoment(host,q)) return true;
    const html=q.ok?
      '<section data-earth-rotation-evidence><div class="er-e-title"><strong>共用参考日</strong><span class="er-e-current" data-earth-rotation-reference>当前 '+trim(q.reference.label)+'</span></div>'+
      drawing(q)+'<div class="er-e-key" aria-label="时间轴图例"><span><i class="sun" aria-hidden="true"></i>白昼</span><span><i class="dark" aria-hidden="true"></i>夜晚</span>'+
      '<span>△ 晨线</span><span>▽ 昏线</span>'+(q.feedback?'<span>◇ 正午</span>':'')+'</div>'+
      '<div class="er-e-cards">'+card(q.a)+card(q.b)+'</div>'+
      '<p class="er-e-note">参考日没有日期；24:00 与 00:00 是同一相位。上方读数不是当地钟表时。</p>'+
      (q.samePoint?'<p class="er-e-note" data-earth-rotation-same="point">两标记其实是同一个位置。</p>':
        q.sameMeridian?'<p class="er-e-note" data-earth-rotation-same="meridian">同一条经线上的两处，纬度不同。</p>':'')+
      richResult(q)+(q.showMethod?method:'')+history(q.records)+'</section>':
      '<section data-earth-rotation-evidence data-earth-rotation-invalid="true"><p>还没有有效的两地读数。</p></section>';
    if(prev?.html!==html){host.innerHTML=css+html;drawn.set(host,{key,html});}
    return q.ok;
  }

  function create(){
    const logged=[],keys=new Set();
    function record(solution){
      const read=stable(solution);
      if(!read) return f({ok:false,code:'invalid'});
      const entry=makeRecord(read);
      if(keys.has(entry.orderedKey)) return f({ok:false,code:'duplicate'});
      if(logged.length>=MAX_RECORDS) return f({ok:false,code:'full'});
      keys.add(entry.orderedKey);observations.add(entry);logged.push(entry);
      return f({ok:true,record:entry});
    }
    const getRecords=()=>f(logged.slice());
    function clear(){const n=logged.length;keys.clear();logged.length=0;return n;}
    return f({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return f({geometry,model,render,create,referenceClock,localDisplay,locationDisplay,MAX_RECORDS});
});
