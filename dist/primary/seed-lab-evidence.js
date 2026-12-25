/* 同日观察证据：记录而非预测。每个 k/N 来自 Core.rows，缺测不补点或插值。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.SeedLabEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function seedLabEvidence(){
  'use strict';
  const cache=new WeakMap(),days=Array.from({length:11},(_,i)=>i),groups=['a','b'];
  const names={water:'水分',air:'通气',temp:'温度',light:'光照',batch:'种子批次',count:'起始粒数'};
  // Match the physical A (ochre) and B (teal) trays, even after their screen order reverses.
  const pal={a:{ink:'#934a13',wash:'#fff0dc'},b:{ink:'#0e6580',wash:'#e5f3f8'}};
  const c={ink:'#1b3c48',muted:'#496571',rim:'#c7dce2',grid:'#d3e2e6',axis:'#527380',paper:'#fbfeff'};
  const num=Number.isFinite;
  const int=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h;
  const dayOk=n=>int(n,0,10);
  const textSafe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
  const px=n=>Number(n.toFixed(7));
  const pct=n=>Number(n.toFixed(1))+'%';
  const diff=n=>n>0?'+'+Number(n.toFixed(1)):n<0?'−'+Number((-n).toFixed(1)):'0';
  const ratio=s=>s.germinated+'/'+s.total;
  const groupName=k=>k==='a'?'A':'B';

  function allowedCell(s){
    return s===null||(s&&int(s.total,1,30)&&int(s.germinated,0,s.total)&&num(s.rate)&&s.rate>=0&&s.rate<=100&&
      Math.abs(s.rate-100*s.germinated/s.total)<1e-10);
  }
  function normalize(rows,assessment){
    if(!Array.isArray(rows)||rows.length>11)return null;
    const map=new Map();
    for(const r of rows){
      if(!r||!dayOk(r.day)||map.has(r.day)||!allowedCell(r.a)||!allowedCell(r.b))return null;
      if(r.a&&r.b){
        const delta=100*(r.b.germinated*r.a.total-r.a.germinated*r.b.total)/(r.a.total*r.b.total);
        if(!num(r.delta)||Math.abs(r.delta-delta)>1e-10)return null;
      }else if(r.delta!==null)return null;
      map.set(r.day,r);
    }
    const out=days.map(d=>map.get(d)??{day:d,a:null,b:null,delta:null});
    for(const k of groups){
      let last=null;
      for(const r of out){
        const s=r[k];
        if(!s)continue;
        const expected=assessment?.ok===true?assessment[k]?.count:null;
        if((expected!=null&&s.total!==expected)||(last&&(last.total!==s.total||last.germinated>s.germinated)))return null;
        last=s;
      }
    }
    return out;
  }
  function limits(assessment){
    if(assessment?.ok!==true)return {kind:'unverified',label:'方案待核',detail:'当前不能判断是否只改变了一个条件。'};
    const changes=Array.isArray(assessment.differing)?[...new Set(assessment.differing.filter(k=>Object.hasOwn(names,k)))]:[];
    const variables=changes.filter(k=>['water','air','temp','light'].includes(k));
    const unmatched=changes.filter(k=>k==='batch'||k==='count');
    if(assessment.matched!==true||unmatched.length){
      const observed=unmatched.length?unmatched.map(k=>names[k]).join('、')+'不同':'批次或起始粒数未对齐';
      return {kind:'mismatched',label:'样本不齐',detail:observed+'。'+
       (variables.length>1?'还同时改了'+variables.map(k=>names[k]).join('和')+'。':'')+'同日数字可对照，不能把差归因给某一个条件。'};
    }
    if(variables.length>1)return {kind:'multiple',label:'不止一个变化',detail: variables.map(k=>names[k]).join('和')+
      '同时变了。即使有同日差，也不能单独归因。'};
    if(assessment.reason==='air-unrecorded')return {kind:'unverified',label:'通气未核',detail:'至少一盒未记录通气条件。同日数字可比较，不能断定只变了一个条件。'};
    if(!variables.length)return {kind:'none',label:'条件相同',detail:'没有设置不同的水分、通气、温度或光照。这不是单变量对照。'};
    if(assessment.isControlled===true&&variables[0]===assessment.onlyVariable)
      return {kind:'controlled',label:'只改'+names[variables[0]],detail:variables[0]==='air'?'通气设定不等于测得氧量；盒盖也可能改变湿度，实物需核对。':'按这个方案可作同日对照；这只是这次所记的数据。'};
    return {kind:'unverified',label:'方案待核',detail:'当前未确认比较控制条件。'};
  }
  const origin=s=>s==='sample'||s==='example'||s==='simulated'?
    {id:'sample',short:'模拟示例 · 非实测'}:s==='manual'||s==='observed'?
    {id:'manual',short:'手填观察记录'}:{id:'unknown',short:'来源未标明'};
  function model({rows=[],assessment,day=0,source='manual',compareDayA,compareDayB}={}){
    const points=normalize(rows,assessment);
    if(!points)return {ok:false};
    const defaultDay=dayOk(day)?day:0;
    const dayA=compareDayA===undefined?defaultDay:dayOk(compareDayA)?compareDayA:null;
    const dayB=compareDayB===undefined?defaultDay:dayOk(compareDayB)?compareDayB:null;
    const a=dayA===null?null:points[dayA].a,b=dayB===null?null:points[dayB].b;
    const paired=dayA!==null&&dayB!==null&&dayA===dayB;
    const delta=paired&&a&&b?points[dayA].delta:null;
    const status=dayA===null||dayB===null?'bad-day':!paired?'different-day':a&&b?'paired':'missing';
    const degree=limits(assessment),label=origin(source);
    const n=points.reduce((count,r)=>count+!!r.a+!!r.b,0);
    return {ok:true,points,dayA,dayB,a,b,delta,status,degree,source:label,observations:n};
  }

  function plot(q,width){
    const narrow=width<560,fractionLabels=narrow&&q.observations>0;
    const W=narrow?Math.max(302,Math.min(354,width)):Math.max(575,Math.min(920,width)),H=narrow?(fractionLabels?275:230):266;
    // The 11 uncompressed day columns keep their original width. The
    // compact ratio reads like a fraction, with room above/below points.
    // Its scientific coordinates and original plot height are unchanged.
    const left=narrow?43:56,right=W-19,top=narrow?(fractionLabels?70:53):57,bottom=narrow?(fractionLabels?198:181):211;
    const x=d=>left+(right-left)*d/10,y=r=>bottom-(bottom-top)*r/100;
    const out=[],add=s=>out.push(s);
    const rect=(x,y,w,h,r,fill,tail='')=>add('<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(h)+'" rx="'+r+'" fill="'+fill+'" '+tail+'/>');
    const line=(x,y,z,u,ink,w=1,tail='')=>add('<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(z)+'" y2="'+px(u)+'" stroke="'+ink+'" stroke-width="'+w+'" '+tail+'/>');
    const text=(x,y,t,sz=13,ink=c.ink,weight=640,anchor='start',tail='')=>add('<text x="'+px(x)+'" y="'+px(y)+'" font-size="'+sz+'" fill="'+ink+'" font-weight="'+weight+'" text-anchor="'+anchor+'" '+tail+'>'+textSafe(t)+'</text>');
    const speak='A、B 共用第 0 到 10 天、百分之 0 到 100 的坐标。点旁的数字是已露胚根数比本组起始数。缺记不画点；可展开下方文字表。';
    add('<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+speak+'" data-seed-chart="true" data-rate-domain="0 100" data-day-domain="0 10" '+
      'style="display:block;width:100%;height:auto;max-height:300px;font-family:system-ui,Microsoft YaHei,PingFang SC,sans-serif;font-variant-numeric:tabular-nums;overflow:visible" xmlns="http://www.w3.org/2000/svg">');
    rect(0,0,W,H,13,'#f9fcfd','stroke="'+c.rim+'"');
    text(12,22,'累计露胚根比例（%）',narrow?12.7:16,c.ink,770);
    function dot(xx,yy,k,r,tail=''){
      if(k==='a')add('<circle cx="'+px(xx)+'" cy="'+px(yy)+'" r="'+r+'" fill="'+pal[k].ink+'" stroke="#fff" stroke-width="1.18" '+tail+'/>');
      else add('<path d="M'+px(xx)+' '+px(yy-r)+' '+px(xx+r)+' '+px(yy)+' '+px(xx)+' '+px(yy+r)+' '+px(xx-r)+' '+px(yy)+'Z" fill="'+pal[k].ink+'" stroke="#fff" stroke-width="1.05" '+tail+'/>');
    }
    const legendA=W-(narrow?84:128),legendB=W-(narrow?36:67);
    dot(legendA,17,'a',4.8);text(legendA+8,21,'A 组',narrow?10.1:12,pal.a.ink,730);
    dot(legendB,17,'b',4.5);text(legendB+8,21,'B 组',narrow?10.1:12,pal.b.ink,730);
    rect(left,top,right-left,bottom-top,4,'#f4f9fb');
    if(q.dayA===q.dayB&&q.dayA!==null){
      rect(x(q.dayA)-7,top,14,bottom-top,4,'#e2eff4','data-seed-focus-day="'+q.dayA+'"');
    }else{
      if(q.dayA!==null)line(x(q.dayA),top,x(q.dayA),bottom,pal.a.ink,.85,'stroke-dasharray="2 3" data-seed-focus-a="'+q.dayA+'"');
      if(q.dayB!==null)line(x(q.dayB),top,x(q.dayB),bottom,pal.b.ink,.85,'stroke-dasharray="2 3" data-seed-focus-b="'+q.dayB+'"');
    }
    for(const r of [0,25,50,75,100]){
      const yy=y(r);
      line(left-4,yy,right,yy,r===0?c.axis:c.grid,r===0?1.18:.85,'data-seed-rate-tick="'+r+'"');
      text(left-(narrow?22:25),yy+4,r,narrow?10.5:12,c.muted,650,'end');
    }
    line(left,top,left,bottom,c.axis,1.15);
    for(const d of days){
      const xx=x(d);
      line(xx,top,xx,bottom,c.grid,.72,'stroke-dasharray="2 4"');
      line(xx,bottom,xx,bottom+4,c.axis,.9,'data-seed-day-tick="'+d+'"');
      text(xx,bottom+(fractionLabels?58:34),d,narrow?10.4:11.7,c.muted,650,'middle');
    }
    text(right,bottom+(fractionLabels?70:46),'天',narrow?9.6:11,c.muted,660,'end');
    if(q.observations===0){
      const center=(left+right)/2;
      rect(center-59,107,118,25,6,'#fcfefe','stroke="'+c.rim+'"');
      text(center,124,'还没有观察记录',narrow?11.5:13,c.muted,735,'middle','data-seed-empty="true"');
    }
    for(const k of groups){
      for(let d=1;d<=10;d++){
        const a=q.points[d-1][k],b=q.points[d][k];
        if(!a||!b)continue;
        line(x(d-1),y(a.rate),x(d),y(b.rate),pal[k].ink,narrow?1.65:2.05,
          'data-seed-segment="'+k+'" data-from-day="'+(d-1)+'" data-to-day="'+d+'"'+(k==='b'?' stroke-dasharray="5 3"':''));
      }
    }
    for(const r of q.points){
      const xx=x(r.day),both=r.a&&r.b,same=both&&r.a.rate===r.b.rate;
      for(const k of groups){
        const s=r[k];
        if(!s)continue;
        const yy=y(s.rate),other=r[k==='a'?'b':'a'];
        const above=!other||s.rate>other.rate||(same&&k==='a');
        dot(xx,yy,k,same&&k==='a'?6.8:k==='a'?4.75:4.5,
          'data-seed-point="'+k+'" data-day="'+r.day+'" data-k="'+s.germinated+'" data-total="'+s.total+'" data-rate="'+s.rate+'" data-x="'+px(xx)+'" data-y="'+px(yy)+'"');
        const label=ratio(s);
        if(fractionLabels){
          // A five-character 29/30 used to fit a ~24-unit day column
          // only by shrinking the font AND squeezing the actual glyphs.
          // The vertical fraction is exactly the same numerator and
          // denominator, no abbreviated count, proxy, percentage or
          // moving a point to accommodate its label.
          const nY=yy+(above?-31:22),dY=yy+(above?-13:40),barY=nY+4.5;
          const ink=pal[k].ink,halo='#f9fcfd',size=14;
          add('<g data-seed-point-label="'+k+'" data-day="'+r.day+'" data-ratio="'+label+'" aria-label="'+label+'">');
          // Explicit subjacent halo rather than relying on a renderer
          // honoring paint-order. The actual ink is drawn afterwards.
          for(const [labelY,digits] of [[nY,s.germinated],[dY,s.total]]){
            text(xx,labelY,digits,size,halo,760,'middle','aria-hidden="true" stroke="'+halo+'" stroke-width="2.3" stroke-linejoin="round"');
          }
          line(xx-10,barY,xx+10,barY,halo,3.1,'aria-hidden="true" stroke-linecap="round"');
          line(xx-9.2,barY,xx+9.2,barY,ink,1.15,'data-seed-fraction-bar="true" stroke-linecap="round"');
          text(xx,nY,s.germinated,size,ink,760,'middle','data-seed-numerator="true"');
          text(xx,dY,s.total,size,ink,760,'middle','data-seed-denominator="true"');
          add('</g>');
        }else{
          text(xx,yy+(above?-9:17),label,12.8,pal[k].ink,760,'middle',
            'paint-order="stroke" stroke="#f9fcfd" stroke-width="2.5" data-seed-point-label="'+k+'" data-day="'+r.day+'"');
        }
      }
    }
    add('</svg>');
    return out.join('');
  }

  const ui={
    panel:'border:1px solid #c7dce2;border-radius:11px;background:#f7fbfd;color:#1a3e4c;min-width:0;padding:.65rem .75rem;overflow-wrap:anywhere',
    short:'margin:.2rem 0;line-height:1.45;overflow-wrap:anywhere',
    td:'text-align:left;border-bottom:1px solid #d6e5eb;padding:.36rem .22rem;overflow-wrap:anywhere;vertical-align:middle'
  };
  function render(host,options={}){
    if(!host||typeof host.setAttribute!=='function')return;
    const q=model(options);
    const width=host.clientWidth||760;
    const out=[],add=s=>out.push(s);
    const prior=host.querySelector?.('[data-seed-text-table]');
    const oldExpandable=prior?.open===true;
    const ownerDocument=host.ownerDocument;
    const restoreSummary=prior?.querySelector?.('summary')===ownerDocument?.activeElement&&!!ownerDocument;
    if(!q.ok){
      add('<p style="'+ui.panel+'" data-seed-status="invalid">这份记录暂时无法读取；没有补画或补零。</p>');
    }else{
      add('<section aria-label="种子观察证据" data-seed-view="'+q.source.id+'" data-seed-observation-count="'+q.observations+'">');
      add('<p style="'+ui.short+';font-weight:750" data-seed-source="'+q.source.id+'">'+q.source.short+'</p>');
      add(plot(q,width));
      add('<div style="'+ui.panel+';margin-top:.42rem" data-seed-comparison="'+q.status+'">');
      add('<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem">');
      for(const [i,k] of groups.entries()){
        const d=i===0?q.dayA:q.dayB,s=q[k];
        add('<div style="background:'+pal[k].wash+';border-radius:8px;padding:.42rem .48rem" data-seed-current="'+k+'" data-day="'+(d??'')+'">');
        add('<div style="color:'+pal[k].ink+';font-weight:730">'+groupName(k)+' 组'+(d===null?'':' · 第 '+d+' 天')+'</div>');
        add(s?'<strong data-seed-current-count="'+k+'">'+ratio(s)+'</strong> · '+pct(s.rate):
          '<strong data-seed-current-gap="'+k+'">'+(d===null?'请选择有效观察日':'未记，不是 0')+'</strong>');
        add('</div>');
      }
      add('</div>');
      const message=q.status==='different-day'?'两组不是同一天，不计算百分点差。':
        q.status==='bad-day'?'观察日必须是 0–10 天的整数。':q.status==='missing'?'同日都有记录时才算差；缺记不是 0。':
        'B − A：'+diff(q.delta)+' 个百分点';
      add('<p style="'+ui.short+';font-weight:740"'+(q.delta!==null?' data-seed-delta="'+q.delta+'" data-day="'+q.dayA+'"':'')+'>'+message+'</p>');
      const previousDelta=options.previousDelta;
      if(q.source.id==='manual'&&q.degree.kind==='controlled'&&q.delta!==null&&num(previousDelta)&&Math.abs(previousDelta)<=100)
        add('<p style="'+ui.short+';font-size:.86rem" data-seed-repeat-contrast="true">同条件两轮 · 第 '+q.dayA+' 天 · B − A（百分点）：本轮 '+diff(q.delta)+'；上一轮 '+diff(previousDelta)+'。</p>');
      add('<p style="'+ui.short+';font-size:.86rem" data-seed-limit="'+q.degree.kind+'"><strong>'+q.degree.label+'：</strong>'+q.degree.detail+'</p>');
      add('</div>');
      add('<details data-seed-text-table="true" '+(oldExpandable?'open':'')+' style="'+ui.panel+';margin-top:.42rem">');
      add('<summary style="cursor:pointer;font-weight:740">文字对照表 · 第 0–10 天</summary>');
      add('<p style="'+ui.short+';font-size:.83rem">计数为已露胚根粒数／起始粒数。“未记”不是 0。</p>');
      add('<table style="table-layout:fixed;width:100%;border-collapse:collapse;font-size:.83rem;font-variant-numeric:tabular-nums">'+
        '<colgroup><col style="width:15%"><col style="width:29%"><col style="width:29%"><col style="width:27%"></colgroup>'+
        '<thead><tr>'+['天','A 组','B 组','B − A（百分点）'].map(t=>'<th scope="col" style="'+ui.td+'">'+t+'</th>').join('')+'</tr></thead><tbody>');
      for(const r of q.points){
        add('<tr data-seed-text-day="'+r.day+'"><th scope="row" style="'+ui.td+'">'+r.day+'</th>');
        for(const k of groups){
          const s=r[k];
          add('<td style="'+ui.td+'" data-seed-cell="'+k+'"'+(s?'':' data-seed-gap="true"')+'>'+
              (s?'<strong>'+ratio(s)+'</strong> <span style="white-space:nowrap">('+pct(s.rate)+')</span>':'未记')+'</td>');
        }
        add('<td style="'+ui.td+'" '+(r.delta===null?'data-seed-gap="true"':'data-seed-row-delta="'+r.delta+'"')+'>'+
          (r.delta===null?'不计算':diff(r.delta))+'</td></tr>');
      }
      add('</tbody></table></details></section>');
    }
    const html=out.join('');
    if(cache.get(host)!==html){
      host.innerHTML=html;
      cache.set(host,html);
      if(restoreSummary)host.querySelector?.('[data-seed-text-table] summary')?.focus?.({preventScroll:true});
    }
    host.setAttribute('data-seed-evidence',q.ok?'ready':'invalid');
    return q;
  }
  return Object.freeze({model,render});
});
