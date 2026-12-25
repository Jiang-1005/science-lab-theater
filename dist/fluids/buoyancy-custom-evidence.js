/* 正侧测量：横纵以同一把厘米尺绘制，水槽深度不画作正面宽度。
 * 只使用浮力核心的已求解快照；主图不重复解静水方程，不捏造无效读数。 */
(function attach(root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof define === 'function' && define.amd) define([], () => api);
  if (root) root.BuoyancyCustomEvidence = api;
})(typeof globalThis === 'object' ? globalThis : this, function make() {
  'use strict';
  const H = 294;
  const palette = {
    ink:'#193e4c', muted:'#496775', blue:'#055caa', green:'#046d55', copper:'#ac420e',
    current:'#067fac', initial:'#36769c', major:'#2f586a', minor:'#6d8995', pale:'#fbfeff'
  };
  const states = ['air','partial','submerged'];
  const dimensions = ['width','depth','height','blockWidth','blockDepth','blockHeight'];
  const scalars = ['initialWaterline','waterline','bottom','lowest','highest','immersed','volume',
    'tankArea','blockArea','blockVolume','weight','buoyancy','tension','mass','density','g'];
  const cache = new WeakMap();
  let serial = 0;
  const rnd = n => Number(n.toFixed(8));
  const number = (n,d=3) => String(Number(n.toFixed(d)));
  const display = (n,d=2) => n.toFixed(d);
  const dashes = 'stroke-dasharray="3.2 3.1"';
  const finite = Number.isFinite;
  const near = (a,b) => Math.abs(a-b) < 1e-7 * Math.max(1,Math.abs(a),Math.abs(b));
  const clamp = (n,lo,hi) => Math.min(hi,Math.max(lo,n));

  // One common representation scale for the actual 3D arrows and the
  // side-view SVG. Broad deterministic bands preserve meaningful same-scale
  // comparisons across ordinary mass/force settings; the visible ruler
  // changes explicitly at a band boundary. Force values are never changed.
  const forceReferenceBands=Object.freeze([.0025,.01,.025,.1,.25,1,2.5,10,25,100,250,1000]);
  function arrowScale(q){
    if(!q||!Number.isFinite(q.weight)||q.weight<=0||!Number.isFinite(q.blockHeight)||q.blockHeight<=0)return null;
    const reference=forceReferenceBands.find(x=>x>=q.weight)??forceReferenceBands.at(-1);
    const extent=6,division=reference/4;
    const divisionLabel=division<.1?String(Number((division*1000).toPrecision(12)))+' mN':String(division)+' N';
    return Object.freeze({reference,division,divisionLabel,extent,worldPerNewton:extent/reference,svgPerNewton:145/reference});
  }

  // Ceil to a stable 1/2/5 decade. This controls ticks only; never quantizes
  // the molecule, force or marker coordinates and never adjusts the input.
  function nice(target) {
    const unit = 10 ** Math.floor(Math.log10(target));
    const q = target / unit;
    return unit * (q <= 1 + 1e-10 ? 1 : q <= 2 + 1e-10 ? 2 : q <= 5 + 1e-10 ? 5 : 10);
  }
  const digits = v => clamp(Math.ceil(-Math.log10(v)-1e-10),0,7);
  function valid(q) {
    if (!q || q.ok !== true || !states.includes(q.mode) ||
      !dimensions.every(k=>finite(q[k])&&q[k]>0&&q[k]<=30) ||
      !scalars.every(k=>finite(q[k])&&q[k]>=0)) return false;
    return q.highest <= q.height && q.lowest <= q.bottom && q.bottom <= q.highest &&
      q.highest > q.lowest && q.blockWidth < q.width && q.blockDepth < q.depth &&
      q.initialWaterline > 0 && q.initialWaterline <= q.waterline && q.waterline <= q.height+1e-8 &&
      q.immersed <= q.blockHeight+1e-8 && q.volume <= q.blockVolume+1e-8 &&
      q.weight > 0 && q.tension > 0 && q.weight <= 600+1e-8 && q.buoyancy <= q.weight &&
      q.tankArea > q.blockArea && q.blockArea > 0 && q.blockVolume > 0 &&
      near(q.tankArea,q.width*q.depth) && near(q.blockVolume,q.blockArea*q.blockHeight) &&
      near(q.blockArea,q.blockWidth*q.blockDepth) && near(q.volume,q.immersed*q.blockArea) &&
      near(q.tension+q.buoyancy,q.weight) &&
      near(q.waterline,q.initialWaterline+q.volume/q.tankArea);
  }

  function boxWidth(svg) {
    return svg.clientWidth > 0 && svg.clientHeight > 0
      ? clamp(Math.round(H*svg.clientWidth/svg.clientHeight),372,560) : 460;
  }
  // Maps the relative change of two pointer positions to centimeters,
  // including xMidYMid letterboxing. No bounds here: clipping each endpoint
  // would break a child grabbing at the edge of the handle.
  function liftAt(svg,clientY) {
    const info=cache.get(svg);
    if (!info || !finite(clientY)) return null;
    const rect=svg.getBoundingClientRect?.();
    if (!rect || !finite(rect.top)) return null;
    const scale=Math.min(rect.width/info.W,rect.height/H);
    if (!finite(scale) || scale<=0) return null;
    const py=(clientY-rect.top-(rect.height-H*scale)/2)/scale;
    return (info.floor-py)/info.cm-info.halfBody;
  }

  function render(svg,q,options) {
    if (!svg || typeof svg.setAttribute !== 'function') return;
    const W=boxWidth(svg), show=options?.showForces===true, ok=valid(q);
    const attrs={viewBox:'0 0 '+W+' '+H,role:'img',preserveAspectRatio:'xMidYMid meet',
      'data-state':ok?q.mode:'invalid','data-forces':ok&&show,'data-force-scale-reference':''};
    for (const [k,v] of Object.entries(attrs)) svg.setAttribute(k,String(v));
    if (!ok) {
      cache.delete(svg);
      for(const k of ['data-y-floor','data-cm-scale','data-bottom-min','data-bottom-max']) svg.setAttribute(k,'');
      svg.setAttribute('aria-label','当前参数不能绘制测量图');
      svg.innerHTML='<text x="50%" y="50%" text-anchor="middle">当前参数不能绘制测量图</text>';
      return;
    }

    const narrow=W<398, compact=narrow&&svg.clientHeight<300;
    const floor=compact?247:266;
    const cardW=Math.round(clamp(135+(W-372)*.40,135,218)), inset=W-cardW-7, rightCard=inset+cardW;
    const x0=45,x1=inset-17,cx=(x0+x1)/2,topHeight=Math.max(q.height,q.highest+q.blockHeight);
    const cm=Math.min((x1-x0)/q.width,(floor-49)/topHeight),Y=h=>rnd(floor-h*cm);
    const halfBody=q.blockHeight/2;
    const prefix=cache.get(svg)?.prefix||'bc-measure-'+(++serial)+'-';
    cache.set(svg,{prefix,W,floor,cm,halfBody});
    for (const [k,v] of Object.entries({'data-y-floor':floor,'data-cm-scale':cm,
      'data-bottom-min':q.lowest,'data-bottom-max':q.highest})) svg.setAttribute(k,String(v));

    const tankW=rnd(q.width*cm), tankH=rnd(q.height*cm), tx=rnd(cx-tankW/2), tr=rnd(tx+tankW);
    const tankY=Y(q.height), bx=rnd(cx-q.blockWidth*cm/2), bw=rnd(q.blockWidth*cm), bh=rnd(q.blockHeight*cm);
    const br=rnd(bx+bw), by=Y(q.bottom+q.blockHeight), base=Y(q.bottom);
    const surface=Y(q.waterline), initial=Y(q.initialWaterline), waterHeight=rnd(floor-surface);
    const wetTop=Y(q.bottom+q.immersed);
    const wet=q.immersed>0, crosses=surface>by+1e-7&&surface<base-1e-7, dense=q.density>1050;
    const lineColor=dense?'#00756f':palette.current;
    const cardMid=(inset+rightCard)/2;
    const maxRise=Math.min(q.height-q.initialWaterline,q.blockVolume/q.tankArea);
    const stepR=nice(Math.max(1e-6,maxRise)/4), stepsR=clamp(Math.ceil(maxRise/stepR - 1e-8),1,6);
    const yRange=stepR*stepsR, rise=q.waterline-q.initialWaterline, dp=Math.max(2,digits(stepR));
    const cmval = n => display(n,dp);
    const nonzero = (n,d,format) => n>0&&n<10**(-d) ? '小于 '+display(10**(-d),d) : format(n,d);
    const forceVal = n => n > 0 && n < .001 ? '＜0.001' : display(n,3);
    const claim='正侧测量。水槽宽 '+number(q.width)+'、深 '+number(q.depth)+'、高 '+number(q.height)+' 厘米。'+
      '物块宽 '+number(q.blockWidth)+'、深 '+number(q.blockDepth)+'、高 '+number(q.blockHeight)+' 厘米。'+
      '测力计 '+forceVal(q.tension)+' 牛，物块底面距槽底 '+display(q.bottom,3)+' 厘米，浸入 '+nonzero(q.immersed,3,display)+' 厘米。'+
      '初始液面 '+cmval(q.initialWaterline)+'、当前液面 '+cmval(q.waterline)+' 厘米，排开液体 '+nonzero(q.volume,3,number)+' 立方厘米，液体密度 '+
      number(q.density/1000,4)+' 克每立方厘米。'+
      (show?'拉力向上，重力向下 '+forceVal(q.weight)+' 牛。'+(wet?'浮力向上 '+forceVal(q.buoyancy)+' 牛。':'模型不计空气浮力。'):'')+
      '拖动橙色拉柄，或用滑块改变底高。';
    svg.setAttribute('aria-label',claim);
    const parts=[];
    const add = s=>parts.push(s);
    const fill = s=>'url(#'+prefix+s+')';
    function grad(id,vertical,colors) {
      add('<linearGradient id="'+prefix+id+'" x2="'+(vertical?'0%':'100%')+'" y2="'+(vertical?'100%':'0%')+'">');
      colors.forEach((c,i)=>add('<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>'));
      add('</linearGradient>');
    }
    const line = (x,y,z,v,s,width=1,more='') =>
      add('<line x1="'+rnd(x)+'" y1="'+rnd(y)+'" x2="'+rnd(z)+'" y2="'+rnd(v)+'" stroke="'+s+'" stroke-width="'+width+'" '+more+'/>');
    const rect = (x,y,w,h,r,s,more='') =>
      add('<rect x="'+rnd(x)+'" y="'+rnd(y)+'" width="'+rnd(Math.max(0,w))+'" height="'+rnd(Math.max(0,h))+'" rx="'+rnd(r)+'" fill="'+s+'" '+more+'/>');
    const dot = (x,y,r,s,more='') =>
      add('<circle cx="'+rnd(x)+'" cy="'+rnd(y)+'" r="'+r+'" fill="'+s+'" '+more+'/>');
    const text = (x,y,s,ink=palette.ink,sz=14,weight=650,anchor='middle',more='') =>
      add('<text x="'+rnd(x)+'" y="'+rnd(y)+'" text-anchor="'+anchor+'" fill="'+ink+'" font-size="'+sz+'" font-weight="'+weight+'" '+more+'>'+s+'</text>');

    add('<title>'+claim+'</title><defs>');
    grad('liquid',true,dense?['#b7f4e5','#6bd8ce','#4db6bf']:['#bdeeff','#79d7fa','#60baed']);
    grad('alloy',false,['#f69a3c','#ffd77f','#ffb048','#df6719']);
    grad('rim',true,['#b7d2da','#ecf8f9','#97b9c5']);
    grad('glass',false,['#eaf8fb','#fcfeff','#eff8f9']);
    add('</defs><g font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif"' +
      ' style="font-variant-numeric:tabular-nums;user-select:none" pointer-events="none" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">');

    // Length guides, inside tank outline, and object use the same transform.
    rect(tx,tankY,tankW,tankH,0,fill('glass'),'data-role="tank"');
    rect(tx,surface,tankW,waterHeight,0,fill('liquid'),'data-role="liquid"');
    const axis = tx-14;
    const major = nice(22/cm), minor = major/2;
    const maxTick = Math.floor(topHeight/minor+1e-7);
    const dd = Math.max(0,digits(minor)+1);
    for(let i=0;i<=maxTick;i++){
      const h=i*minor, py=Y(h), main=i%2===0;
      line(axis,py,axis+(main?7:4),py,main?palette.major:palette.minor,main?1.6:1.15,
        'data-tick-cm="'+number(h,dd)+'" data-major="'+main+'"');
      if(main){
        text(axis-5,py+4,number(h,dd),palette.muted,13,620,'end');
        if(h>0&&h<q.height) line(tx,py,tr,py,'#659cae',.75,'stroke-opacity=".28"');
      }
    }
    const axisTop=Y(topHeight), inward=axis>62;
    const axisLabelY=inward?Math.max(46,axisTop-4):axisTop-8;
    line(axis,axisTop,axis,floor,'#567789',1.15);
    text(axis-(inward?25:3),axisLabelY,'cm',palette.muted,13,700);
    for (const x of [tx,tr]) {
      const dir=x===tx?-1:1;
      line(x+2*dir,tankY,x+2*dir,floor+1,'#80a9b9',5);
      line(x+2*dir,tankY,x+2*dir,floor,'#e8fbff',2.45);
      line(x-2*dir,tankY,x+6*dir,tankY,'#749eae',3.2);
      line(x-dir,tankY-1,x+6*dir,tankY-1,'#fcffff',1.25);
      if(tankW>37)line(x-5*dir,tankY+6,x-5*dir,floor-6,'#fff',2.6,'stroke-opacity=".65"');
    }
    rect(tx-3,floor+2,tankW+6,4.5,2,fill('rim'),'stroke="#8fb1ba"');
    line(tx,floor,tr,floor,'#5a91a2',1.5);
    line(cx,33,cx,by,'#315261',2);
    if(wet || Math.abs(rise)>1e-12)
      line(tx,initial,tr,initial,palette.initial,1.25,dashes+' data-role="initial-level"');
    rect(bx,by,bw,bh,Math.min(3,bw/8,bh/8),fill('alloy'),'data-role="block" stroke="#a34a11" stroke-width="1.35"');
    if(Math.min(bw,bh)>19)
      rect(bx+2.6,by+2.6,bw-5.2,bh-5.2,1.4,'none','stroke="#fff5c9" stroke-width="1.25"');
    // Draw a physical-size block even if tiny. The hint/large invisible hit
    // area is intentionally separate and never changes the measured outline.
    if(wet) rect(bx,wetTop,bw,q.immersed*cm,0,'#167eae','data-role="wet-block" opacity=".25"');
    line(tx,surface,crosses?bx:tr,surface,lineColor,2.25,'data-role="waterline"');
    if(crosses){
      line(br,surface,tr,surface,lineColor,2.25);
      if(bw>3)line(bx+.6,surface,br-.6,surface,'#f6ffff',1.15);
    }
    if(Math.abs(base-surface)>2.3)line(axis+1,base,bx-1.8,base,'#9e541d',1.3,dashes);
    dot(axis,base,3,palette.copper);
    const sideGap=tr-br, braceX=br+Math.min(13,sideGap*.62);
    if(wet&&sideGap>7){
      const tip=Math.max(2,Math.min(4,sideGap/6));
      line(braceX,wetTop,braceX,base,palette.blue,1.95,'data-role="wet-height"');
      for(const level of [wetTop,base])line(braceX-tip,level,braceX+tip,level,palette.blue,1.4);
    }
    const handleY=bw>=29&&bh>=31?(by+base)*.5:Math.max(44,by-9);
    const onBody=handleY>by;
    const handleW=onBody?Math.min(26,bw-5):19,handleH=onBody?Math.min(25,bh-5):12;
    rect(cx-handleW/2,handleY-handleH/2,handleW,handleH,4,'#a34e14','stroke="#ffd782" stroke-width="1.15" data-role="grip"');
    for(const y of onBody?[-4,3]:[0])for(const x of [-3.5,3.5])dot(cx+x,handleY+y,1.65,'#ffe9b4');

    rect(cx-80,5,160,30,6.5,'#154c4d','stroke="#0d3837"');
    text(cx-50,25,'测力计','#dcfffa',13.4,680);
    rect(cx-23,8,99,24,4,'#d8ffed');
    const reading=forceVal(q.tension)+' N';
    text(cx+26.5,25.9,reading,'#0d524d',reading.length>9?17.3:19,760,'middle','data-role="tension"');

    rect(inset,8,cardW,225,10,palette.pale,'stroke="#bed8e1" stroke-width="1.2"');
    if(!show){
      text(cardMid,29,'液面高度放大',palette.ink,narrow?14.5:16,760);
      const a=inset+46,b=rightCard-49,low=151,high=60, yZoom=value=>low-(value/yRange)*(low-high);
      const now=yZoom(rise);
      rect(a,high,b-a,low-high,0,'#e5f3f7','data-role="magnifier" data-baseline="'+q.initialWaterline+'" data-span-cm="'+rnd(yRange)+'"');
      if(wet&&rise>0)rect(a,now,b-a,low-now,0,fill('liquid'));
      for(let i=0;i<=stepsR;i++){
        const py=yZoom(i*stepR),p=q.initialWaterline+i*stepR;
        line(a,py,a+6,py,palette.muted,1.35,'data-magnifier-tick="'+number(p,dp)+'"');
        text(a-5,py+4.8,cmval(p),palette.muted,dp>=4&&narrow?10.4:12,650,'end');
      }
      line(a,low,b,low,palette.initial,1.1,dashes);
      line(a,now,b,now,lineColor,2.15,'data-role="magnified-level"');
      dot(b,now,2.65,lineColor);
      text(rightCard-6,now+4.8,cmval(q.waterline),palette.blue,dp>=4&&narrow?10.7:13.8,760,'end');
      text(cardMid,176,'初始 '+cmval(q.initialWaterline)+' cm',palette.muted,narrow?12:13.2,650);
      line(inset+10,188,rightCard-10,188,'#d5e7ec');
      text(cardMid,214,'浸入 '+(q.immersed>0&&q.immersed<.005?'＜0.01':display(q.immersed,2))+' cm',palette.blue,narrow?15:16.5,730);
    } else {
      text(cardMid,29,'受力对照 / N',palette.ink,narrow?14.5:16,760);
      const scale=arrowScale(q),tick=scale.division,rate=scale.svgPerNewton,origin=198;
      svg.setAttribute('data-force-scale-reference',String(scale.reference));
      const join=origin-q.tension*rate, head=origin-q.weight*rate;
      const forceX=cardMid-10, weightX=cardMid+10;
      for(const py of [head,origin])line(forceX-6,py,weightX+6,py,'#809fa9',1.35,dashes);
      function arrow(key,x,from,to,s) {
        if(Math.abs(to-from)<1e-10)return;
        const d=Math.sign(to-from),size=Math.min(10,Math.abs(to-from)*.65),w=Math.min(6,size*.72);
        const shoulder=to-d*size, shaft=Math.min(2.15,w*.48);
        const hull=[[x,to],[x+w,shoulder],[x+shaft,shoulder],[x+shaft,from],[x-shaft,from],[x-shaft,shoulder],[x-w,shoulder]];
        add('<path fill="'+s+'" data-force="'+key+'" data-from="'+rnd(from)+'" data-to="'+rnd(to)+'" d="M'+
          hull.map(([x,y])=>rnd(x)+' '+rnd(y)).join('L')+'Z"/>');
      }
      arrow('tension',forceX,origin,join,palette.green);
      if(q.buoyancy>0)arrow('buoyancy',forceX,join,join-q.buoyancy*rate,palette.blue);
      arrow('weight',weightX,head,origin,palette.copper);
      const lx=(inset+forceX-8)/2,rx=(rightCard+weightX+8)/2;
      function forceLabel(x,y,key,n,color){
        const t=forceVal(n);
        text(x,y-4,key,color,narrow?12.5:14,700);
        text(x,y+13,t,color,t.length>5&&narrow?12.25:15.4,750);
      }
      const pivot=(origin+head)/2;
      let tCenter=(origin+join)/2, bCenter=(join+head)/2;
      // Arrow lengths remain literal, but their text can make room when
      // one of the two positive forces approaches zero.
      if(q.buoyancy>0&&tCenter-bCenter<33){tCenter=pivot+17;bCenter=pivot-17;}
      forceLabel(lx,tCenter,'拉力 ↑',q.tension,palette.green);
      if(q.buoyancy>0)forceLabel(lx,bCenter,'浮力 ↑',q.buoyancy,palette.blue);
      forceLabel(rx,pivot,'重力 ↓',q.weight,palette.copper);
      const sx=inset+12, sy=219, sw=tick*rate;
      line(sx,sy,sx+sw,sy,palette.muted,1.4);
      line(sx,sy-3,sx,sy+3,palette.muted,1.2);
      line(sx+sw,sy-3,sx+sw,sy+3,palette.muted,1.2);
      text(sx+sw+6,sy+4,scale.divisionLabel,palette.muted,11.6,650,'start','data-force-scale="'+tick+'"');
    }
    text(cardMid,253,'密度 '+number(q.density/1000,4)+' g/cm³',palette.muted,narrow?11.9:13,650);
    text(cx,compact?270:284,'水槽 宽 '+number(q.width,2)+' × 深 '+number(q.depth,2)+' cm',palette.muted,narrow?11:12,620);
    add('</g>');

    // The grab zone follows the orange handle and the associated block.
    // At minimum admissible dimensions, the real solid can be only a few px wide.
    const wHit=Math.max(58,bw+6),topHit=Math.min(handleY-29,by-3);
    const lowerHit=Math.max(handleY+29,base+3);
    const yHit=Math.max(36,topHit), heightHit=Math.min(H-2-yHit,Math.max(58,lowerHit-yHit));
    rect(cx-wHit/2,yHit,wHit,heightHit,7,'none','pointer-events="all" cursor="ns-resize" data-lift="block"');
    svg.innerHTML=parts.join('');
  }
  return Object.freeze({render,liftAt,arrowScale});
});
