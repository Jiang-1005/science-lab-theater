/* One flat ruler, two wholes and a tray of immutable-length pieces.
 * This board illustrates positions and occupancy; it never grades a half. */
(function attach(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FractionBoard=api;
})(globalThis,function fractionBoard(){
  'use strict';
  const W=774,U=39,X=111,H=55,BANK=355,BANKSTEP=58,PIECE_H=45,PIECE_R=6;
  const Y=Object.freeze({a:76,b:253});
  const labels=Object.freeze({a:'甲',b:'乙'});
  const scheme=[
    ['#f9db87','#f3c96b','#dfa655','#4a370e'],
    ['#f1bd9a','#ed9878','#ce7154','#512a26'],
    ['#9ce3d7','#77cfbc','#4ead9c','#113e3a'],
    ['#bdcbed','#97b6e1','#789acf','#253759'],
    ['#ddcaeb','#cbb4e2','#ab8bc6','#39294d'],
    ['#e0e2a4','#cfdb86','#abb94d','#35432a']
  ];
  const prefixMap=new WeakMap();let serial=0;
  const validID=x=>typeof x==='string'&&x.length>0;
  const grid=n=>Number.isInteger(n)&&n>0&&n<=16;
  const idOf=x=>typeof x==='string'?x:x?.id;
  // Last one-cell baseline is 35; leave room for both its descenders
  // and the next selected strip's outline above its own face.
  const labelBand=p=>p.length===1?44:20;
  const attr=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=x=>Math.round(x*1000)/1000;
  const cartLabel=id=>/^[ab][12]$/.test(id)?id.toUpperCase():id.length<=5?id:id.slice(0,4)+'…';
  const shown=x=>typeof x==='string'?attr(x):String(x);
  function geometry(state){
    if(!state||!grid(state.a)||!grid(state.b)||!Array.isArray(state.pieces))return null;
    const tracks={a:{x:X,y:Y.a,w:U*state.a,h:H,length:state.a},b:{x:X,y:Y.b,w:U*state.b,h:H,length:state.b}};
    const seats=Object.create(null),positions=Object.create(null);
    const pieces=state.pieces.filter(p=>p&&validID(p.id)&&grid(p.length));
    const layouts={}, hasOverlap=(p,q)=>p.id!==q.id&&p.start<q.start+q.length&&q.start<p.start+p.length;
    let growth=0;
    for(const name of ['a','b']){
      const current=pieces.filter(p=>p.track===name),r=tracks[name];
      r.y+=growth;
      const rows=current.map(p=>{
        const order=current.filter(q=>q===p||hasOverlap(p,q)),i=order.indexOf(p),n=order.length;
        return {p,stack:n>1,shift:n===1?0:n===2?(i===0?-11:10):(i%3-1)*12};
      });
      // Keep compact pairs when their labels fit. A one-cell strip has two
      // lines (its number and length), so exposing only its first lip would
      // hide its length and give a grab there to a later, opaque strip.
      const labelCovered=rows.some(({p,shift},i)=>rows.slice(i+1).some(q=>
        hasOverlap(p,q.p)&&q.shift<shift+labelBand(p)));
      if(labelCovered){
        for(const [i,row] of rows.entries()){
          // Disjoint strips can still share a layer; where they overlap, a
          // later strip leaves the earlier caption clear. Keep DOM order,
          // all X positions and the common unit; never change assessment.
          let shift=0;
          for(let j=0;j<i;j++)if(hasOverlap(row.p,rows[j].p))
            shift=Math.max(shift,rows[j].shift+Math.max(24,labelBand(rows[j].p)));
          row.shift=shift;
        }
        const added=Math.max(...rows.map(row=>row.shift));
        r.h+=added;growth+=added;
      }
      // A compact mixed stack can leave its lower one-cell caption
      // below the ordinary proof-band top. Reserve only the missing lower
      // margin so both the strip's text and the overlap evidence stay visible.
      // Common grid length and each strip's in-rail position are unchanged.
      const proofBottom=Math.max(r.h,...rows.filter(row=>row.stack&&row.p.length===1).map(row=>55+row.shift));
      const proofMargin=proofBottom-r.h;
      r.h=proofBottom;growth+=proofMargin;
      layouts[name]=rows;
    }
    const bankY=BANK+growth;
    // Balance equally legal row breaks rather than assigning a sad orphan
    // tile to a very tall second row. The length and common ruler never change.
    const gap=.57,total=pieces.reduce((n,p)=>n+p.length,0),list=[{rows:0,cost:0,end:pieces.length}];
    const target=total/Math.max(1,Math.ceil(total/16));
    list[pieces.length]=list[0];
    for(let i=pieces.length-1;i>=0;i--){
      let extent=0,best=null;
      for(let j=i;j<pieces.length;j++){
        extent+=pieces[j].length+(j===i?0:gap);
        if(extent>16+1e-9)break;
        const prior=list[j+1],rows=prior.rows+1,cost=prior.cost+(extent-target)**2;
        if(best===null||rows<best.rows||(rows===best.rows&&cost<best.cost))best={rows,cost,end:j+1};
      }
      list[i]=best;
    }
    let row=0;
    for(let i=0;i<pieces.length;row++){
      const end=list[i].end;let used=0;
      for(;i<end;i++){
        const p=pieces[i];
        seats[p.id]={x:X+U*used,y:bankY+32+row*BANKSTEP,width:p.length*U,index:i};
        used+=p.length+gap;
      }
    }
    row=Math.max(0,row-1);
    for(const p of pieces.filter(p=>p.track==='bank')){
      const seat=seats[p.id];positions[p.id]={...seat,track:'bank',stack:false};
    }
    for(const name of ['a','b'])for(const {p,stack,shift} of layouts[name]){
      positions[p.id]={x:X+U*p.start,y:tracks[name].y+6+shift,width:p.length*U,
        index:seats[p.id].index,track:name,stack};
    }
    const bank={x:X-9,y:bankY+26,w:U*16+18,h:row*BANKSTEP+60},height=bankY+row*BANKSTEP+112;
    return {width:W,height,unit:U,tracks,seats,bank,positions,pieces};
  }
  function svgPoint(el,clientX,clientY,geo){
    if(!el||![clientX,clientY].every(Number.isFinite))return null;
    if(typeof el.createSVGPoint==='function'&&typeof el.getScreenCTM==='function'){
      try{
        const m=el.getScreenCTM();
        if(m){
          const v=el.createSVGPoint();v.x=clientX;v.y=clientY;
          const ans=v.matrixTransform(m.inverse());
          if(Number.isFinite(ans.x)&&Number.isFinite(ans.y))return {x:ans.x,y:ans.y};
        }
      }catch(_){}
    }
    const r=el.getBoundingClientRect?.();if(!r||r.width<=0||r.height<=0||!geo)return null;
    const scale=Math.min(r.width/geo.width,r.height/geo.height);
    const left=r.left+(r.width-geo.width*scale)/2,top=r.top+(r.height-geo.height*scale)/2;
    return {x:(clientX-left)/scale,y:(clientY-top)/scale};
  }
  function clientPoint(svg,x,y,{state}={}){
    return svgPoint(svg,x,y,state?geometry(state):prefixMap.get(svg)?.geo);
  }
  function inPaintedFace(pt,{x,y,width}){
    const dx=pt.x-x,dy=pt.y-y,r=PIECE_R;
    if(dx<0||dx>width||dy<0||dy>PIECE_H)return false;
    const ox=Math.max(0,r-dx,dx-width+r),oy=Math.max(0,r-dy,dy-PIECE_H+r);
    return ox*ox+oy*oy<=r*r;
  }
  function visiblePieceAt(svg,x,y,nativeId){
    const geo=prefixMap.get(svg)?.geo,pt=svgPoint(svg,x,y,geo),native=geo?.positions[nativeId];
    if(!pt||!native)return nativeId;
    const inFace=pos=>inPaintedFace(pt,pos);
    // An expanded transparent hit may extend into its neighbor. Only the
    // neighbor's actually painted face takes priority, never empty space.
    if(inFace(native))return nativeId;
    return geo.pieces.findLast(p=>inFace(geo.positions[p.id]))?.id??nativeId;
  }
  function grabOffset(svg,x,y,{state,piece}={}){
    const geo=state?geometry(state):prefixMap.get(svg)?.geo;
    const p=geo?.pieces.find(p=>p.id===idOf(piece)),pos=p&&geo.positions[p.id];
    const pt=pos&&svgPoint(svg,x,y,geo);
    return pt?Math.min(p.length,Math.max(0,(pt.x-pos.x)/U)):null;
  }
  function within(pt,r){
    return pt.x>=r.x-1e-7&&pt.x<=r.x+r.w+1e-7&&pt.y>=r.y-1e-7&&pt.y<=r.y+r.h+1e-7;
  }
  function locate(svg,x,y,{state,piece,offset=0,origin=null}={}){
    const geo=state?geometry(state):prefixMap.get(svg)?.geo;
    if(!geo||!Number.isFinite(offset))return null;
    const tile=geo.pieces.find(p=>p.id===idOf(piece));
    if(!tile||offset<0||offset>tile.length)return null;
    const pt=svgPoint(svg,x,y,geo);if(!pt)return null;
    for(const track of ['a','b']){
      const r=geo.tracks[track];
      if(!within(pt,r)){
        // A compact stack's coloured lip can protrude beyond its rail. A
        // horizontal slide still belongs to that rail, but a grip in a
        // transparent margin or a release farther out must never acquire it.
        const pos=geo.positions[tile.id],edge=Math.max(r.y,Math.min(r.y+r.h,pt.y));
        if(!origin||track!==tile.track||!pos.stack||!inPaintedFace(origin,pos)||
          (pt.y<edge?pt.y<origin.y-1e-7:pt.y>origin.y+1e-7)||!within({x:pt.x,y:edge},r))continue;
      }
      const start=Math.round((pt.x-X)/U-offset);
      if(start<0||start+tile.length>r.length)return null;
      return {track,start:Object.is(start,-0)?0:start};
    }
    if(within(pt,geo.bank))return {track:'bank',start:null};
    return null;
  }
  function rr(x,y,w,h,r,props=''){
    return '<rect x="'+num(x)+'" y="'+num(y)+'" width="'+num(w)+'" height="'+num(h)+'" rx="'+r+'" '+props+'/>';
  }
  function tx(x,y,word,body=''){
    return '<text x="'+num(x)+'" y="'+num(y)+'" '+body+'>'+shown(word)+'</text>';
  }
  function path(d,body=''){return '<path d="'+d+'" '+body+'/>';}
  function fmtDefs(p){
    const tile=scheme.map(([hi,base,low],i)=>'<linearGradient id="'+p+'p'+i+'" x2="0" y2="1">'+
      '<stop stop-color="'+hi+'"/><stop offset=".54" stop-color="'+base+'"/><stop offset="1" stop-color="'+low+'"/></linearGradient>').join('');
    return '<defs><linearGradient id="'+p+'frame" x2="0" y2="1"><stop stop-color="#fffef8"/><stop offset="1" stop-color="#edf1ec"/></linearGradient>'+
      '<linearGradient id="'+p+'inset" x2="0" y2="1"><stop stop-color="#bcccce"/><stop offset=".12" stop-color="#d8e5e4"/>'+
      '<stop offset="1" stop-color="#f1f7f3"/></linearGradient>'+
      '<pattern id="'+p+'slash" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M-2 2l4-4M0 10L10 0m-2 12 4-4" '+
      'stroke="#744829" stroke-width="1.7" opacity=".78"/></pattern>'+tile+'</defs>';
  }
  function cap(tag){return '<g font-family="system-ui, Microsoft YaHei, sans-serif" '+tag+'>';}
  function placeTrack(g,key,pfx,analysis){
    const r=g.tracks[key],w=r.w,x=r.x,y=r.y,h=r.h,l=r.length,right=x+w,a=analysis?.tracks?.[key],declared=Array.isArray(a?.occupancy)&&a.occupancy.length===l;
    const occ=declared?a.occupancy:new Array(l).fill(0);
    const has=declared&&occ.some(v=>v>0);
    let out='<g id="'+pfx+'track-'+key+'" font-family="inherit">';
    out+=rr(x-9,y-9,w+18,h+23,9,'fill="#d9e0d7"');
    out+=rr(x-7,y-7,w+14,h+15,7,'fill="#fbfdf8" stroke="#9aaeb0" stroke-width="1.6"');
    out+=rr(x,y,w,h,4,'fill="url(#'+pfx+'inset)" stroke="#53707a" stroke-width="2" data-track="'+key+'" data-unit="'+U+'"');
    out+=path('M'+(x+4)+' '+(y+5)+'H'+(right-4),'stroke="#eaf9f8" stroke-width="1.6" opacity=".81"');
    out+=path('M'+(x-2)+' '+(y-17)+'v-11H'+(right+2)+'v11','stroke="#3e646a" stroke-width="1.8" fill="none"');
    out+=tx(x,y-32,labels[key]+'的单位 1','font-size="26" font-weight="740" fill="#153d48"');
    // Leave room for the unit caption on 2–4 cell tracks; the ruler itself stays to scale.
    out+=tx(Math.max(right,x+5*U),y-32,l+' 格','text-anchor="end" font-size="25" font-weight="790" fill="#234d52" style="font-variant-numeric:tabular-nums"');
    out+=rr(39,y+1,49,54,9,'fill="'+(key==='a'?'#eaf0d8':'#ddebe9')+'" stroke="#90a9a8"');
    out+=tx(63.5,y+37,labels[key],'text-anchor="middle" font-size="26" font-weight="740" fill="#234d55"');
    for(let i=0;i<l;i++){
      const x0=x+i*U;
      if(i>0)out+=path('M'+x0+' '+y+'v'+h,'stroke="#77989d" stroke-width="1.45" opacity=".90"');
      if(!occ[i])out+=rr(x0+8,y+19,U-16,18,4,'fill="none" stroke="#536f72" stroke-width="1.2" opacity="'+(has?.71:.38)+'" stroke-dasharray="3 3" '+(has?'data-gap="'+key+'-'+i+'"':''));
    }
    for(let i=0;i<=l;i++){
      const t=x+i*U,major=i===l||i%2===0;
      out+=path('M'+t+' '+(y+h+9)+'v'+(major?11:6),'stroke="#48616a" stroke-width="'+(major?1.5:1.05)+'"');
      if(major)out+=tx(t,y+h+28,i,'text-anchor="middle" fill="#38535a" font-size="17" font-weight="640" style="font-variant-numeric:tabular-nums"');
    }
    out+='</g>';
    return out;
  }
  function proof(g,key,pfx,analysis){
    const a=analysis?.tracks?.[key],o=a?.occupancy;
    if(!Array.isArray(o)||o.length!==g.tracks[key].length||!o.some(n=>n>0))return '';
    const y=g.tracks[key].y,H0=g.tracks[key].h,issues=[];
    let layer='<g pointer-events="none" aria-hidden="true">';
    let overlap=0,empty=0;
    o.forEach((n,i)=>{
      const xx=X+i*U;
      if(n>1) {
        overlap++;
        layer+=rr(xx+2,y+H0-9,U-4,10,2,'fill="url(#'+pfx+'slash)" stroke="#684a35" stroke-width="1.2" data-overlap="'+key+'-'+i+'"');
        // Keep the cross inside its existing overlap band, not on a
        // stacked one-cell strip's printed length directly above it.
        layer+=rr(xx+13,y+H0-8.5,13,9,2,'fill="#fff2e2" opacity=".94" data-overlap-cross-badge="'+key+'-'+i+'"');
        layer+=path('M'+(xx+16)+' '+(y+H0-1.5)+'l7 -6m-7 0 7 6','stroke="#693e2a" stroke-width="2.1" stroke-linecap="round" opacity=".93"');
      }
      if(n===0)empty++;
    });
    if(overlap)issues.push('重叠 '+overlap);
    if(empty)issues.push('空缺 '+empty);
    if(!issues.length)issues.push('已铺满');
    for(const [i,msg] of issues.entries())layer+=tx(63.5,y+H0+24+i*19,msg,
      'text-anchor="middle" font-weight="700" font-size="15" fill="'+(overlap||empty?'#593f28':'#3d6865')+'"');
    return layer+'</g>';
  }
  function pieceSVG(tile,pos,pfx,selected=false,isGhost=false,invalid=false){
    const {x,y,width:w,index,stack}=pos,swatch=index%scheme.length,ink=scheme[swatch][3],h=PIECE_H,short=tile.length<=2;
    if(isGhost){
      return '<g pointer-events="none" data-ghost="'+attr(tile.id)+'">'+rr(x,y,w,h,6,
        'fill="'+(invalid?'#fff5e8':'#e1f3e8')+'" fill-opacity=".79" stroke="'+(invalid?'#aa602d':'#215d5d')+
        '" stroke-width="3" stroke-dasharray="6 4"')+tx(x+w*.5,y+29,tile.length+' 格',
        'text-anchor="middle" font-size="20" font-weight="750" fill="#224f57"')+'</g>';
    }
    const homes=pos.track==='bank'?'在备料盒':'在'+labels[pos.track]+'的整体，从第 '+tile.start+' 格线到第 '+(tile.start+tile.length)+' 格线';
    let a='<g role="button" tabindex="0" data-piece="'+attr(tile.id)+'" data-piece-track="'+attr(pos.track)+
      '" data-units="'+tile.length+'" aria-pressed="'+String(selected)+'" aria-label="'+attr(cartLabel(tile.id)+'，'+tile.length+' 格，'+homes)+'">';
    a+=rr(x,y+4,w,h,6,'fill="'+ink+'" opacity=".35" pointer-events="none"');
    a+=rr(x,y,w,h,PIECE_R,'fill="url(#'+pfx+'p'+swatch+')" stroke="'+ink+'" stroke-width="'+(selected?2.65:1.55)+
      '" pointer-events="none" data-piece-face="true"');
    a+=path('M'+num(x+5)+' '+num(y+4.5)+'H'+num(x+w-5),'stroke="#ffffff" opacity=".70" stroke-width="2" stroke-linecap="round" pointer-events="none"');
    for(let i=1;i<tile.length;i++){
      const u=x+i*U;
      a+=path('M'+num(u)+' '+num(y+7)+'v'+(h-14),'stroke="'+ink+'" stroke-width="1.2" opacity=".53" pointer-events="none"');
      a+=path('M'+num(u+1)+' '+num(y+7)+'v'+(h-14),'stroke="#fff" stroke-width="1" opacity=".32" pointer-events="none"');
    }
    a+=path('M'+num(x+.7)+' '+num(y+5.5)+'v'+(h-11)+' M'+num(x+w-.7)+' '+num(y+5.5)+'v'+(h-11),
      'stroke="'+ink+'" stroke-width="2.4" opacity=".95" stroke-linecap="round" pointer-events="none"');
    const pTitle=cartLabel(tile.id);
    if(tile.length===1){
      a+=tx(x+w*.5,y+(stack?15:18),pTitle,'text-anchor="middle" fill="'+ink+'" font-size="15" font-weight="730"');
      a+=tx(x+w*.5,y+35,'1 格','text-anchor="middle" fill="'+ink+'" font-size="12" font-weight="720"');
    }else{
      // Let both labels remain above the cover line if the two pieces share
      // exactly the same X interval, rather than identifying them by hue.
      a+=tx(x+(short?7:11),y+(stack?17:29),pTitle,'text-anchor="start" fill="'+ink+'" font-size="'+(short||stack?17:21)+'" font-weight="790"');
      a+=tx(x+w-(short?7:11),y+(stack?17:28),tile.length+' 格','text-anchor="end" fill="'+ink+'" font-size="'+(short||stack?15:19)+'" font-weight="790"');
      if(!short)for(const k of [-1,0,1]){
        a+='<circle cx="'+num(x+w*.5+k*5.8)+'" cy="'+num(y+26)+'" r="1.25" fill="'+ink+'" opacity=".60" pointer-events="none"/>';
      }
    }
    if(selected)a+=rr(x-3,y-3,w+6,h+6,8,'fill="none" stroke="#164c50" stroke-width="2.4" stroke-dasharray="6 3" pointer-events="none" data-selected-piece="true"');
    a+=rr(x,stack?y-1:y-9,w,stack?h+2:h+18,5,'fill="transparent" stroke="transparent" stroke-width="'+(stack?2:9)+
      '" vector-effect="non-scaling-stroke" pointer-events="all" data-piece-hit="'+attr(tile.id)+'" style="cursor:grab"');
    return a+'</g>';
  }
  // The paint belongs to an individual strip, not its current tray slot.
  // Deleting an unrelated strip must not repaint the teacher's other pieces.
  function identityColors(g,colors){
    const sync=globalThis.ScienceLiveFractionStage?.syncPaintSlots;
    if(sync){sync(g.pieces,colors);return;}
    // Standalone fallback when the optional 3D donor is unavailable.
    const present=new Set(g.pieces.map(t=>t.id));
    for(const id of colors.keys())if(!present.has(id))colors.delete(id);
    const counts=scheme.map(()=>0);
    for(const color of colors.values())counts[color]++;
    for(const tile of g.pieces){
      if(colors.has(tile.id))continue;
      const preferred=g.positions[tile.id].index%scheme.length;
      let color=preferred;
      // Keep the usual six-color order. When a deletion freed a color,
      // prefer that unused slot; only share a color when all six are used.
      for(let i=1;i<scheme.length;i++){
        const next=(preferred+i)%scheme.length;
        if(counts[next]<counts[color])color=next;
      }
      colors.set(tile.id,color);counts[color]++;
    }
  }
  function displayPieces(g,p,selection,colors){
    return g.pieces.map(t=>{
      const pos=g.positions[t.id];return pos?pieceSVG(t,{...pos,index:colors.get(t.id)},p,selection===t.id):'';
    }).join('');
  }
  function moveGhost(g,ghost,p){
    if(!ghost||!validID(ghost.id))return '';
    const t=g.pieces.find(p=>p.id===ghost.id);if(!t)return '';
    if(ghost.track==='bank')return pieceSVG(t,g.seats[t.id],p,false,true,ghost.valid===false);
    const r=g.tracks[ghost.track],n=ghost.start;
    if(!r||!Number.isInteger(n)||n<0||n+t.length>r.length)return '';
    return pieceSVG(t,{x:X+n*U,y:r.y+6,width:t.length*U,index:g.seats[t.id].index},
      p,false,true,ghost.valid===false);
  }
  function render(svg,{state,analysis,selection=null,ghost=null}={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const g=geometry(state);if(!g)return;
    let live=prefixMap.get(svg);
    if(!live){live={p:'fraction-board-'+(++serial)+'-',key:null,ghostKey:null,geo:g,colors:new Map()};prefixMap.set(svg,live);}
    const p=live.p,sel=idOf(selection)||null;
    const occup=['a','b'].map(k=>analysis?.tracks?.[k]?.occupancy||null);
    const key=JSON.stringify([state.a,state.b,g.pieces.map(t=>[t.id,t.length,t.track,t.start]),occup,sel]);
    live.geo=g;
    if(live.key!==key){
      identityColors(g,live.colors);
      const inFocus=svg.ownerDocument?.activeElement;
      const focusId=svg.contains?.(inFocus)?inFocus?.getAttribute?.('data-piece'):null;
      svg.setAttribute('viewBox','0 0 '+W+' '+g.height);
      svg.setAttribute('preserveAspectRatio','xMidYMid meet');
      if(!svg.hasAttribute?.('role'))svg.setAttribute('role','group');
      if(!svg.hasAttribute?.('aria-label'))svg.setAttribute('aria-label','两条同格距分数条轨道与备料盒');
      let art=fmtDefs(p)+cap('')+rr(19,20,736,g.height-35,14,'fill="#c4d0ca" opacity=".55"')+
        rr(17,14,740,g.height-34,14,'fill="url(#'+p+'frame)" stroke="#aabbb2" stroke-width="1.6"')+
        path('M32 31H742','stroke="#fff" stroke-width="2" opacity=".89"');
      art+=placeTrack(g,'a',p,analysis)+placeTrack(g,'b',p,analysis);
      art+=rr(g.bank.x,g.bank.y,g.bank.w,g.bank.h,10,'fill="#edf2e6" stroke="#9bb2a6" stroke-width="1.6" data-track="bank"');
      art+=path('M'+(g.bank.x+11)+' '+(g.bank.y+5)+'H'+(g.bank.x+g.bank.w-11),'stroke="#fff" stroke-width="1.6" opacity=".80"');
      art+=tx(X,g.bank.y-9,'备料盒','font-size="23" font-weight="790" fill="#36555a"');
      art+=tx(W-36,g.bank.y-9,'两行左端对齐，每格一样长','text-anchor="end" font-size="20" font-weight="650" fill="#476165"');
      for(const pos of Object.values(g.seats))
        art+=rr(pos.x,pos.y+1,pos.width,45,6,'fill="none" stroke="#8ba09a" stroke-width="1.3" opacity=".64" stroke-dasharray="4 4"');
      art+=displayPieces(g,p,sel,live.colors)+proof(g,'a',p,analysis)+proof(g,'b',p,analysis)+
        '<g data-ghost-layer="true" pointer-events="none">'+moveGhost(g,ghost,p)+'</g></g>';
      svg.innerHTML=art;live.key=key;live.ghostKey=JSON.stringify(ghost);
      if(focusId){
        const nodes=svg.querySelectorAll?.('[data-piece]')||[];
        for(const n of nodes)if(n.getAttribute('data-piece')===focusId){n.focus?.({preventScroll:true});break;}
      }
      return;
    }
    const next=JSON.stringify(ghost);
    if(next!==live.ghostKey){
      const node=svg.querySelector?.('[data-ghost-layer]');
      if(node)node.innerHTML=moveGhost(g,ghost,p);
      live.ghostKey=next;
    }
  }
  // Read only this board's assigned slot; never expose/change its live map.
  const paintSlot=(svg,id)=>prefixMap.get(svg)?.colors.get(id);
  return Object.freeze({render,locate,grabOffset,clientPoint,visiblePieceAt,geometry,paintSlot});
});
