/* Chemical bond polarity, translated to a common origin. Same core snapshot as 3D; no second solver. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.PolarityEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function polarityEvidence(){
  'use strict';
  const modes={water:'H₂O · 弯折形',co2:'CO₂ · 直线形',hypothetical:'假想两键 · 非实际分子'};
  const names={a:'A',b:'B',sum:'合成'};
  const ink={a:'#126388',b:'#994611',sum:'#584385',dark:'#264453',muted:'#4a6874',axis:'#68848e'};
  const rise='⁰¹²³⁴⁵⁶⁷⁸⁹',ns='http://www.w3.org/2000/svg',cache=new WeakMap();
  const isNum=Number.isFinite, validPrediction=p=>p==='cancel'||p==='nonzero';
  const vec=v=>Array.isArray(v)&&v.length===3&&v.every(isNum)&&v[2]===0;
  const mag=v=>Math.hypot(...v), close=(a,b)=>{
    const scale=Math.max(Math.abs(a),Math.abs(b));
    return a===b||(scale>=2.23e-308&&Math.abs(a-b)<=scale*Number.EPSILON*48);
  };
  // Core retains the exact decimal A−B before projection. Two individual
  // displayed doubles can lose it, so do not infer zero from their subtraction.
  function closeSum(total,a,b){
    return close(total,a+b)||(Math.sign(a)*Math.sign(b)<0&&
      Math.abs(total-(a+b))<=Math.max(Math.abs(a),Math.abs(b))*4*Number.EPSILON);
  }
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const nfmt=n=>String(Number(n.toFixed(9)));
  const supers=n=>String(n).replaceAll('-','⁻').replaceAll('+','⁺').replace(/\d/g,d=>rise[+d]);
  function number(n,{signed=false}={}){
    if(!isNum(n))return {text:'—',rounded:false};
    if(n===0)return {text:'0',rounded:false};
    const a=Math.abs(n),prefix=n<0?'−':signed?'+':'';
    const short=Number(a.toPrecision(5)),rounded=short!==a;
    if(a<0.001||a>=1e5){
      const [mant,exp]=a.toExponential(4).split('e');
      return {text:prefix+Number(mant)+'×10'+supers(+exp),rounded};
    }
    return {text:prefix+short,rounded};
  }
  function takeBond(b){
    const p=b?.polarity;
    if(!vec(p?.vector)||!isNum(p.magnitude)||p.magnitude<0||p.magnitude>3||
      p.draw!==(p.magnitude>0)||!vec(b.axis))return null;
    const visibleNorm=mag(p.vector);
    if(p.magnitude===0){
      if(visibleNorm!==0||p.direction!==null)return null;
    }else if(!vec(p.direction)||!close(mag(p.direction),1)||
      !p.vector.every((n,i)=>close(n,p.direction[i]*p.magnitude)))return null;
    return {x:p.vector[0],y:p.vector[1],magnitude:p.magnitude,dx:p.direction?.[0],dy:p.direction?.[1]};
  }

  const visibleResult=q=>q.checked===true||q.demonstrating===true;
  const resultState=q=>q.demonstrating?'demonstration':q.checked?'checked':'awaiting';
  function model({result,prediction,checked=false,demonstration=false,showTheory=false,showBonds=true}={}){
    const p=result?.params;
    if(result?.ok!==true||result.convention!=='chemical'||!p||!Object.hasOwn(modes,p.mode)||
      !isNum(p.angle)||p.angle<30||p.angle>180||!Array.isArray(result.bonds)||result.bonds.length!==2)return {ok:false};
    if((p.mode==='water'&&p.angle!==104.5)||(p.mode==='co2'&&p.angle!==180))return {ok:false};
    if(result.bonds[0]?.id!=='a'||result.bonds[1]?.id!=='b'||
       result.geometry?.plane!=='xy'||typeof result.geometry.straight!=='boolean')return {ok:false};
    const A=takeBond(result.bonds[0]),B=takeBond(result.bonds[1]),r=result.resultant;
    if(!A||!B||!vec(r?.vector)||!isNum(r.magnitude)||r.magnitude<0||r.magnitude>6||
      typeof r.isZero!=='boolean'||r.isZero!==(r.magnitude===0)||r.hasDirection!==!r.isZero||
      !closeSum(r.vector[0],A.x,B.x)||!closeSum(r.vector[1],A.y,B.y))return {ok:false};
    if(r.isZero){
      if(mag(r.vector)!==0||r.direction!==null)return {ok:false};
    }else if(!vec(r.direction)||!close(mag(r.direction),1)||
        !r.vector.every((n,i)=>close(n,r.direction[i]*r.magnitude)))return {ok:false};

    // The bound depends only on original strengths, never on the unchecked sum.
    const largest=A.magnitude+B.magnitude;
    const domain=[1,1.5,2,3,4,5,6].find(n=>n>=largest)??6;
    const graded=checked===true&&validPrediction(prediction);
    const demonstrating=demonstration===true&&p.mode==='hypothetical'&&!graded&&!validPrediction(prediction);
    const reveal=graded||demonstrating;
    const sum=reveal?{x:r.vector[0],y:r.vector[1],magnitude:r.magnitude,isZero:r.isZero}:null;
    return {ok:true,mode:p.mode,angle:p.angle,straight:result.geometry.straight,domain,A,B,checked:graded,
      predicted:validPrediction(prediction)?prediction:null,
      correct:graded?((prediction==='cancel')===r.isZero):null,sum,
      ...(demonstrating?{demonstrating:true}:{}),showTheory:showTheory===true&&reveal,showBonds:showBonds!==false};
  }

  function presented(q,frame){
    if(!q.ok||frame!=='molecule-front')return q;
    // Match the fixed molecule-front renderer without rotating the solver's
    // signed data. An orbit is a different view, not a different proof frame.
    const clean=n=>n===0?0:n;
    const orient=v=>v&&{...v,x:clean(v.y),y:clean(-v.x),
      ...(isNum(v.dx)?{dx:clean(v.dy),dy:clean(-v.dx)}:{})};
    return {...q,frame,A:orient(q.A),B:orient(q.B),sum:orient(q.sum)};
  }
  const W=342,H=259,cx=171,cy=135,half=101;
  function diagram(q){
    const front=q.frame==='molecule-front',s=half/q.domain,x=n=>cx+s*n,y=n=>cy-s*n;
    const out=[],add=t=>out.push(t);
    const line=(x1,y1,x2,y2,color,w,tail='')=>add('<line x1="'+nfmt(x1)+'" y1="'+nfmt(y1)+'" x2="'+nfmt(x2)+'" y2="'+nfmt(y2)+'" stroke="'+color+'" stroke-width="'+w+'" '+tail+'/>');
    const text=(u,v,t,w=11,color=ink.dark,anchor='start',tail='')=>add('<text x="'+nfmt(u)+'" y="'+nfmt(v)+'" fill="'+color+'" font-size="'+w+'" font-weight="690" text-anchor="'+anchor+'" '+tail+'>'+esc(t)+'</text>');
    const circle=(u,v,r,fill,tail='')=>add('<circle cx="'+nfmt(u)+'" cy="'+nfmt(v)+'" r="'+r+'" fill="'+fill+'" '+tail+'/>');
    const marker=(u,v,r,fill,tail='')=>add('<path d="M'+nfmt(u)+' '+nfmt(v-r)+' '+nfmt(u+r)+' '+nfmt(v)+' '+nfmt(u)+' '+nfmt(v+r)+' '+nfmt(u-r)+' '+nfmt(v)+'Z" fill="'+fill+'" '+tail+'/>');
    const arrow=(v,id)=>{
      const ex=x(v.x),ey=y(v.y),len=Math.hypot(s*v.x,s*v.y);
      if(v.magnitude===0||len<1.5)return;
      const dx=s*v.x/len,dy=-s*v.y/len,head=Math.min(id==='sum'?10:9,len*.45),side=head*.56;
      const group='data-polarity-vector="'+id+'" data-vector-x="'+v.x+'" data-vector-y="'+v.y+'"';
      add('<g '+group+'>');
      line(cx,cy,ex,ey,ink[id],id==='sum'?5.5:3.15,id==='b'?'stroke-dasharray="5 4"':'');
      if(len>=5){
        const bx=ex-dx*head,by=ey-dy*head;
        add('<path d="M'+nfmt(bx-dy*side)+' '+nfmt(by+dx*side)+'L'+nfmt(ex)+' '+nfmt(ey)+'L'+nfmt(bx+dy*side)+' '+nfmt(by-dx*side)+
          (id==='b'?'':'Z')+'" fill="'+(id==='b'?'none':ink[id])+'" stroke="'+ink[id]+'" stroke-width="'+(id==='b'?1.5:.75)+'"/>');
      }
      add('</g>');
    };
    const label=(v,id)=>{
      const d=Math.hypot(s*v.x,s*v.y);
      if(v.magnitude===0||d<12)return;
      const ex=x(v.x),ey=y(v.y);
      // Shift to the side of the tip. Keep the axis captions and origin legible.
      const right=v.x>=0,xx=ex+(right?11:-11),yy=ey+(v.y>=0?-7:14);
      text(xx,yy,names[id],12.7,ink[id],right?'start':'end',
        'paint-order="stroke fill" stroke="#fbfdff" stroke-width="3" data-polarity-arrow-label="'+id+'"');
    };
    const projection=(v,id)=>{
      const ex=x(v.x),ey=y(v.y),style=id==='a'?'2 3':'1 4';
      if(v.x===0||v.y===0||Math.hypot(s*v.x,s*v.y)<1.5)return;
      line(ex,ey,ex,cy,ink[id],1,'stroke-opacity=".55" stroke-dasharray="'+style+'" data-polarity-drop="'+id+'-x"');
      line(ex,ey,cx,ey,ink[id],1,'stroke-opacity=".55" stroke-dasharray="'+style+'" data-polarity-drop="'+id+'-y"');
      if(id==='a'){circle(ex,cy,2.8,'#fafdff','stroke="'+ink[id]+'" stroke-width="1.1"');circle(cx,ey,2.8,'#fafdff','stroke="'+ink[id]+'" stroke-width="1.1"');}
      else {marker(ex,cy,3.5,'#fafdff','stroke="'+ink[id]+'" stroke-width="1.05"');marker(cx,ey,3.5,'#fafdff','stroke="'+ink[id]+'" stroke-width="1.05"');}
    };
    add('<g aria-hidden="true" stroke-linejoin="round" stroke-linecap="round" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, sans-serif" style="font-variant-numeric:tabular-nums;user-select:none">');
    add('<rect x=".5" y=".5" width="341" height="258" rx="14" fill="#fbfdff" stroke="#ccdde5"/>');
    add('<rect x="69" y="33" width="204" height="204" rx="3" fill="#f2f8fb" stroke="#dce8ee"/>');
    text(15,23,front?'分子平面正视 · 同一原点':'移到同一原点',front?12.1:13.5,ink.dark);
    text(W-15,22,'同一相对刻度',10.5,ink.muted,'end');
    for(const a of [-1,-.5,.5,1]){
      const f=q.domain*a;
      line(x(f),cy-half,x(f),cy+half,'#d5e4ea',.88);
      line(cx-half,y(f),cx+half,y(f),'#d5e4ea',.88);
    }
    line(cx-half-8,cy,cx+half+8,cy,ink.axis,1.05,'data-polarity-axis="x"');
    line(cx,cy+half+6,cx,cy-half-6,ink.axis,1.05,'data-polarity-axis="y"');
    add('<path d="M277 131l5 4-5 4M167 32l4-5 4 5" fill="none" stroke="'+ink.axis+'" stroke-width="1.05"/>');
    for(const a of [-1,-.5,.5,1]){
      const f=q.domain*a;
      line(x(f),cy-2.5,x(f),cy+2.5,ink.axis,.84);
      line(cx-2.5,y(f),cx+2.5,y(f),ink.axis,.84);
    }
    text(291,139,'x',13,ink.dark);
    text(187,35,'y',13,ink.dark);
    text(cx-half,252,'−'+q.domain,10.8,ink.muted,'middle');
    text(cx+half,252,'+'+q.domain,10.8,ink.muted,'middle');
    text(61,cy-half+4,'+'+q.domain,10.8,ink.muted,'end');
    text(61,cy+half+4,'−'+q.domain,10.8,ink.muted,'end');
    if(visibleResult(q)){
      if(q.showBonds){projection(q.A,'a');projection(q.B,'b');}
      const {x:ax,y:ay}=q.A,{x:bx,y:by}=q.B;
      if(q.showBonds&&Math.abs(ax*by-ay*bx)>0&&Math.hypot(s*ax,s*ay)>7&&Math.hypot(s*bx,s*by)>7){
        line(x(ax),y(ay),x(q.sum.x),y(q.sum.y),ink.b,1.65,
          'stroke-dasharray="4 4" stroke-opacity=".68" data-polarity-translated="b"');
      }
      arrow(q.sum,'sum');
    }
    if(q.showBonds){arrow(q.A,'a');arrow(q.B,'b');label(q.A,'a');label(q.B,'b');}
    if(visibleResult(q)&&q.sum.isZero)circle(cx,cy,6.3,'#fbfdff','stroke="'+ink.sum+'" stroke-width="2.1" data-polarity-render-zero="true"');
    if(visibleResult(q)&&!q.sum.isZero&&Math.hypot(s*q.sum.x,s*q.sum.y)>=5)
      marker(x(q.sum.x),y(q.sum.y),3.6,ink.sum,'stroke="#fbfdff" stroke-width=".7" data-polarity-sum-tip="true"');
    circle(cx,cy,2.45,ink.dark);
    text(cx+8,cy+13,'0',11.6,ink.dark,'start','paint-order="stroke fill" stroke="#fbfdff" stroke-width="3"');
    add('</g>');
    const a11y=(front?'以分子平面正视为参考，环视不会改变此处的坐标。':'')+(q.showBonds?'以相同原点和平面 x、y 相对单位表示 A、B，长度为零时不画箭。':'已隐藏化学键极性箭。')+
      (visibleResult(q)?(q.sum.isZero?'合成为零，不画方向箭。':'合成非零，分量和读数见图旁。'):
        '核对后显示两方向投影相加。');
    const attrs={viewBox:'0 0 '+W+' '+H,role:'img','aria-label':a11y,'data-polarity-evidence-diagram':'true',
      'data-polarity-angle':q.angle,'data-polarity-geometry':q.straight?'straight':'bent',
      'data-polarity-scale':s,'data-polarity-axis-domain':q.domain,
      'data-polarity-origin-x':cx,'data-polarity-origin-y':cy,...(front?{'data-polarity-frame':q.frame}:{})};
    return {attrs,body:out.join(''),s};
  }

  const attrString=attrs=>Object.entries(attrs).map(([k,v])=>k+'="'+esc(v)+'"').join(' ');
  function tcell(n,showSign){
    const a=number(n,{signed:showSign});
    return '<span title="'+esc(n)+'">'+esc(a.text).replace('×','<wbr>×')+'</span>';
  }
  function resultHtml(q,s){
    const card='min-width:0;padding:14px 15px;border:1px solid #cedee6;border-radius:13px;background:#f5fafc;color:#264453;';
    if(!visibleResult(q)){
      const prompt=q.predicted?'已作预测。点「核对」后看两方向怎样相加。':'先预测合成是否为零，再看两方向怎样相加。';
      return '<div style="'+card+'" data-polarity-awaiting="true"><strong>两根箭相加</strong><p style="margin:8px 0 0;color:#4a6874">'+prompt+'</p></div>';
    }
    const v=q.sum,len=Math.hypot(s*v.x,s*v.y),u=number(v.magnitude);
    const magnitude=v.isZero?'0 · 无方向':(u.rounded?'≈':'')+u.text+' 相对单位';
    const feedback=q.demonstrating?'连续演示，未核对本次预测。':q.correct?'预测与模型相符。':'预测与模型不同。沿 x、y 各看一次。';
    const tiny=!v.isZero&&len<5?'合成非零，长度小到图上难辨。':'';
    const absentA=q.A.magnitude===0,absentB=q.B.magnitude===0;
    const shape=absentA&&absentB?'A、B 本身均为零':v.isZero?'等大反向，恰好抵消':tiny?'极小非零':
      absentA?'仅 B 非零':absentB?'仅 A 非零':'没有完全抵消';
    const theory=absentA&&absentB?'两个零向量相加，结果仍是零向量，与夹角无关。':
      absentA||absentB?'加上零向量，不改变另一向量的方向和大小。':
      '把 B 平移到 A 的箭尖，方向和长度都不变。新箭尖相对原点的位置，就是 x、y 两方向各自的和。';
    const th='<th scope="col" style="padding:3px 4px;">';
    function row(k,label){
      return '<tr data-polarity-projection="'+k+'" style="border-top:1px solid #d4e3e9;"><th scope="row" style="text-align:left;padding:5px 3px">'+
        label+'</th><td data-polarity-component="a">'+tcell(q.A[k],true)+'</td><td data-polarity-component="b">'+tcell(q.B[k],true)+'</td><td data-polarity-component="sum">'+tcell(v[k],true)+'</td></tr>';
    }
    const assessment=q.demonstrating?' data-polarity-demonstration="true"':' data-polarity-match="'+q.correct+'"';
    return '<div style="'+card+'" data-polarity-verdict="'+(v.isZero?'zero':'nonzero')+'"'+assessment+'>'+
      '<strong style="color:#584385">'+shape+'</strong><div data-polarity-magnitude="'+v.magnitude+'" style="font-size:clamp(16px,2.7vw,22px);font-weight:800;margin-top:3px;color:#453364;overflow-wrap:anywhere">'+
      magnitude+'</div><p style="margin:5px 0 8px;color:#4a6874">'+feedback+'</p>'+
      (tiny?'<p data-polarity-small="true" style="margin:0 0 8px;color:#4a6874">'+tiny+'</p>':'')+
      '<table aria-label="'+(q.frame==='molecule-front'?'分子平面正视，':'')+'水平和竖直分量对照，相对单位" style="width:100%;border-collapse:collapse;text-align:right;table-layout:auto;font-size:.9em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere">'+
      '<thead><tr>'+th+'方向</th>'+th+'A（实）</th>'+th+'B（虚）</th>'+th+'相加</th></tr></thead><tbody>'+row('x','水平 x')+row('y','竖直 y')+'</tbody></table>'+
      '<p style="margin:7px 0 0;color:#4a6874;font-size:.86em">单位为相对值。读数有舍入，不用显示的近似值判零。</p>'+
      (q.showTheory?'<p data-polarity-theory="true" style="margin:8px 0 0;padding-top:7px;border-top:1px solid #d4e3e9">'+theory+'</p>':'')+'</div>';
  }

  function html(q){
    if(!q.ok)return '<p role="status" data-polarity-evidence="invalid">没有可核对的模型数据。</p>';
    const d=diagram(q);
    const k=(x,id)=>{
      const typ=id==='a'?'实线':'虚线';
      return '<span data-polarity-legend="'+id+'" style="white-space:normal;color:'+ink[id]+';font-weight:720">'+names[id]+' · '+typ+
        (x.magnitude===0?'（长为 0，不画箭）':Math.hypot(d.s*x.x,d.s*x.y)<1.5?'（太短，图上不标）':'')+'</span>';
    };
    const angle=number(q.angle);
    const angleText=angle.text==='180'&&!q.straight?'略小于 180°':(angle.rounded?'约 ':'')+angle.text+'°';
    return '<section aria-label="投影与抵消证据" data-polarity-evidence="'+resultState(q)+
      '" style="color:#264453;font-size:clamp(13px,2.3vw,15px);line-height:1.5">'+
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:3px 14px;margin:0 0 8px;">'+
      '<strong>'+modes[q.mode]+'</strong><span style="color:#4a6874">两键夹角 <strong data-polarity-geometry-angle="'+q.angle+'">'+angleText+'</strong></span></div>'+
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,255px),1fr));align-items:start;gap:10px;">'+
      '<svg xmlns="'+ns+'" '+attrString(d.attrs)+' style="display:block;width:100%;height:auto;max-width:465px;margin-inline:auto">'+d.body+'</svg>'+
      resultHtml(q,d.s)+'</div>'+
      '<div style="display:flex;flex-wrap:wrap;gap:2px 16px;margin-top:7px">'+(q.showBonds?k(q.A,'a')+k(q.B,'b'):'')+
      (visibleResult(q)&&!q.sum.isZero&&Math.hypot(d.s*q.sum.x,d.s*q.sum.y)>=5?'<span style="color:#584385;font-weight:720">合成 · 粗箭与菱形</span>':'')+
      '</div><p style="margin:4px 0 0;color:#4a6874;font-size:.87em">'+
      (q.mode==='hypothetical'?'假想箭只有方向和相对长度，不表示真实分子。':'本图用化学键极性箭，指向偏负端。长度只供本模型推理，不是实际电偶极矩，也不能比较不同分子的极性强弱。')+
      '</p></section>';
  }

  function render(host,options){
    const q=model(options);
    if(!host||typeof host.setAttribute!=='function')return q;
    const display=presented(q,options?.frame);
    if(host.namespaceURI===ns&&host.localName==='svg'){
      const d=q.ok?diagram(display):{attrs:{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':'没有可核对的模型数据'},body:'<text x="16" y="30">没有可核对的模型数据。</text>'};
      if(!q.ok)for(const k of ['data-polarity-evidence-diagram','data-polarity-angle','data-polarity-geometry','data-polarity-scale','data-polarity-axis-domain','data-polarity-origin-x','data-polarity-origin-y'])host.removeAttribute(k);
      for(const [k,v] of Object.entries(d.attrs))host.setAttribute(k,String(v));
      host.setAttribute('data-polarity-evidence',q.ok?resultState(q):'invalid');
      if(cache.get(host)!==d.body){host.innerHTML=d.body;cache.set(host,d.body);}
    }else{
      const content=html(display);
      if(cache.get(host)!==content){host.innerHTML=content;cache.set(host,content);}
    }
    return q;
  }
  return Object.freeze({model,render,number});
});
