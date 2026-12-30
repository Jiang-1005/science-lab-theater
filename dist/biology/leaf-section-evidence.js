/* 理想双子叶切面与相对通量证据。不是显微照片、真实标尺或全物种结论。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.LeafSectionEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const source='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=45';
  const textbook='https://openstax.org/books/biology-2e/pages/30-4-leaves';
  const layerNames={'cuticle':'上侧角质层','upper-epidermis':'上表皮','palisade':'栅栏组织','spongy':'海绵组织',
    'lower-epidermis':'下表皮','lower-cuticle':'下侧角质层','air-spaces':'组织气隙',midrib:'主脉',xylem:'木质部',phloem:'韧皮部',
    stoma:'气孔','guard-cells':'保卫细胞',none:'不高亮'};
  const memo=new WeakMap(), mounted=new WeakMap(), phone=new WeakMap();
  const finite=Number.isFinite;
  const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
  const fmt=(x,d=3)=>x===0?'0':x<10**-d?'＜'+(10**-d).toFixed(d):String(+x.toFixed(d));
  const px=x=>+x.toFixed(5);
  const exact=(n,s)=>typeof s==='string'&&s.length<=80&&/^\d+(?:\.\d+)?$/.test(s)?s:String(n);

  function read(q){
    if(q&&typeof q==='object'&&memo.has(q))return memo.get(q);
    const p=q?.params,g=q?.geometry,f=q?.flux;
    if(!q?.ok||!p||!g||!g.window||!g.stomata||!g.midrib||!f||!q.anatomy?.lowerStomataOnly||
      !['section','aperture','humidity'].every(k=>finite(p[k])&&p[k]>=0&&p[k]<=100)||
      !finite(g.window.min)||!finite(g.window.max)||g.window.min>=g.window.max||
      !finite(g.focusX)||!Array.isArray(g.layers)||!Array.isArray(g.bladeIntervals)||!Array.isArray(g.stomata.sections)||
      !finite(g.stomata.gap)||g.stomata.gap<0||typeof g.stomata.open!=='boolean'||
      typeof f.positive!=='boolean'||!finite(f.value)||f.value<0||f.value>100||
      f.positive!==(f.value>0)||f.visibleAtWindow!==(f.positive&&g.stomata.sections.some(p=>!!p.openingClip)))return null;
    const e=Object.freeze(Object.fromEntries(['section','aperture','humidity'].map(k=>[k,exact(p[k],q.paramsExact?.[k])])));
    if(g.stomata.open!==(e.aperture!=='0'))return null;
    const qshape=Object.freeze({section:p.section,opening:p.aperture,humidity:p.humidity,meta:e,
      window:g.window,center:g.focusX,midrib:g.midrib,stomata:g.stomata,blade:g.bladeIntervals,layers:g.layers,
      flux:f,highlight:q.highlight?.id});
    if(Object.isFrozen(q)&&Object.isFrozen(g)&&Object.isFrozen(f))memo.set(q,qshape);
    return qshape;
  }
  const pick=r=>read(r?.snapshot??r?.solution??r?.result??r);
  const aligned=(a,b)=>a.meta.section===b.meta.section&&a.meta.aperture===b.meta.aperture;
  function comparison(q,notes){
    if(!q||!q.stomata.open)return null;
    const same=notes.filter(r=>aligned(q,r));
    const earlier=same.filter(r=>r.meta.humidity!=='100'&&r.flux.positive);
    const active=earlier.find(a=>earlier.some(b=>a.meta.humidity!==b.meta.humidity&&a.flux.exact!==b.flux.exact));
    const saturated=same.find(r=>r.meta.humidity==='100'&&r.flux.trueZero&&r.stomata.open);
    return active&&saturated?{active,saturated,different:earlier.find(b=>active.meta.humidity!==b.meta.humidity&&active.flux.exact!==b.flux.exact)}:null;
  }
  function model(args={}){
    const q=read(args.solution);
    if(!q)return {ok:false};
    const notes=Array.isArray(args.records)?args.records.map(pick).filter(Boolean):[];
    const chosen=args.selected??q.highlight;
    const selected=own(layerNames,chosen)?chosen:'none';
    const pair=comparison(q,notes),prediction=args.prediction==='yes'||args.prediction==='no';
    return {ok:true,q,selected,notes,pair,canCheck:!!pair,showFlow:args.showFlow!==false,
      showLabels:args.showLabels!==false,showMethod:args.showMethod===true,...(args.replay===true?{replay:true}:{}),
      feedback:args.checked===true&&prediction?(pair?(args.prediction==='no'?'correct':'explain'):'pending'):null};
  }
  const colors={ink:'#2e5139',line:'#719168',air:'#f2f9ed',soft:'#dbecd0',upper:'#cae2ab',lower:'#d3e8b8',
    borders:'#7ca375',pal:'#8dbc74',sp:'#abd092',guard:'#68a474',pore:'#244d3d',accent:'#9b6325',flux:'#216f83'};
  function view(m){
    if(!m?.ok)return '';
    const q=m.q,W=344,H=270,x0=15,x1=241,top=52,bottom=168,w=q.window.max-q.window.min,z=(x1-x0)/w;
    const X=v=>x0+z*(v-q.window.min),Y=v=>top+(1-v)*(bottom-top)/2;
    const defs=Object.fromEntries(q.layers.map(o=>[o.id,o]));
    const L=(id)=>Y(defs[id].yMax),R=(id)=>Y(defs[id].yMin);
    const line=(x,y,xx,yy,a)=>'<line x1="'+px(x)+'" y1="'+px(y)+'" x2="'+px(xx)+'" y2="'+px(yy)+'" '+a+'/>';
    const box=(x,y,ww,hh,a)=>'<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(Math.max(0,ww))+'" height="'+px(Math.max(0,hh))+'" '+a+'/>';
    const txt=(x,y,s,a='start',sz=11.5,weight=680)=>'<text x="'+px(x)+'" y="'+px(y)+'" fill="'+colors.ink+'" text-anchor="'+a+
      '" font-size="'+sz+'" font-weight="'+weight+'">'+esc(s)+'</text>';
    const layer=(id,inner)=>'<g data-leaf-layer="'+id+'" data-selected="'+(m.selected===id)+'">'+inner+'</g>';
    const stroke=(id,normal)=>m.selected===id?colors.accent:normal;
    const sw=(id)=>m.selected===id?'2':'1';
    const ports=q.stomata.sections.filter(p=>p.centerInside||p.openingClip),
      stomaPresent=ports.length>0, guardsOnly=!stomaPresent&&q.stomata.sections.some(p=>p.guardClips.length);
    const desc='典型陆生双子叶的模型剖面，不是显微照片或真实尺度。'+
      (q.blade.length?'叶肉从上侧角质层、上表皮，到密排栅栏组织、带气隙的海绵组织和下表皮。':'')+
      (q.midrib.visible?('当前切到主脉。'+vessels(q)):'当前没切到主脉。')+
      (stomaPresent?(q.stomata.open?'图示下表皮气孔张开。':'图示下表皮气孔闭合。'):(guardsOnly?'此窗只切到保卫细胞边缘。':'此窗没切到气孔。'));
    let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" data-leaf-diagram="section" data-window-min="'+
      q.window.min+'" data-window-max="'+q.window.max+'" aria-label="'+esc(desc)+'" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif">'+
      '<title>'+esc(desc)+'</title>'+box(1,1,W-2,H-2,'rx="14" fill="#fcfefa" stroke="#d2e3cf"')+
      txt(14,24,'典型双子叶剖面','start',13.9,760)+txt(330,24,'示意 · 不按倍率','end',10.75)+
      box(x0,top,x1-x0,bottom-top,'fill="'+colors.air+'" stroke="#d5e8d2"');
    const clipId='leaf-evidence-section-box';
    out+='<defs><clipPath id="'+clipId+'"><rect x="'+x0+'" y="'+top+'" width="'+(x1-x0)+'" height="'+(bottom-top)+'"/></clipPath></defs><g clip-path="url(#'+clipId+')">';
    // The guard drawings are not holes. Cut the lower layers only
    // where the real aperture actually overlaps the selected section.
    const apertures=ports.flatMap(p=>p.openingClip?[p.openingClip]:[]);
    const cut=(strips)=>{
      let remaining=strips;
      for(const {min:left,max:right} of apertures)remaining=remaining.flatMap(s=>{
        if(right<=s.min||left>=s.max)return [s];
        return [left>s.min?{min:s.min,max:left}:null,right<s.max?{min:right,max:s.max}:null].filter(Boolean);
      });
      return remaining;
    };
    function band(id,color,covered=q.blade){
      return layer(id,covered.map(s=>box(X(s.min),L(id),z*(s.max-s.min),R(id)-L(id),
        'fill="'+color+'" stroke="'+stroke(id,colors.borders)+'" stroke-width="'+sw(id)+'"')).join(''));
    }
    const porous=cut(q.blade);
    out+=band('cuticle','#b5d597')+band('upper-epidermis',colors.upper)+band('palisade','#d8e9c5')+
      band('spongy',colors.air)+band('lower-epidermis',colors.lower,porous)+band('lower-cuticle','#b5d597',porous);

    function cells(id,step,allowed,shape){
      let items='';
      for(const s of allowed){
        for(let j=Math.floor((s.min+1)/step);j*step-1<s.max;j++){
          const l=Math.max(s.min,j*step-1),r=Math.min(s.max,(j+1)*step-1);
          const width=(r-l)*z;
          if(width>2)items+=shape(X(l),width,L(id),R(id),j);
        }
      }
      return layer(id,items);
    }
    function epi(x,d,a,b,j){
      const f=j%2,bg=f?'#e1efc9':'#cae1ab';
      return '<path d="M'+px(x+1)+' '+px(a+1)+'Q'+px(x+d*.55)+' '+px(a-1)+' '+px(x+d-1)+' '+px(a+2)+
        'L'+px(x+d-1)+' '+px(b-2)+'Q'+px(x+d*.54)+' '+px(b+.4)+' '+px(x+1)+' '+px(b-2)+'Z" fill="'+bg+'" stroke="#94b57e" stroke-width=".75"/>';
    }
    out+=cells('upper-epidermis',.048,q.blade,epi)+cells('lower-epidermis',.048,porous,epi);
    out+=cells('palisade',.025,q.blade,(x,d,a,b,j)=>{
      const f=(j%3)-1;
      return '<path d="M'+px(x+1.5)+' '+px(a+2)+'Q'+px(x+d*.57)+' '+px(a+2+f)+' '+px(x+d-1.7)+' '+px(a+4)+
        'L'+px(x+d-2)+' '+px(b-4+f)+'Q'+px(x+d*.45)+' '+px(b+f)+' '+px(x+2)+' '+px(b-2)+'Z" fill="'+
        (j%2?'#a7ca87':colors.pal)+'" stroke="#76ab70" stroke-width="1"/>';
    });
    out+=cells('spongy',.046,q.blade,(x,d,a,b,j)=>{
      const h=b-a,draw=(dy,flip)=>'<path d="M'+px(x+1)+' '+px(a+dy+h*.19)+'Q'+px(x+d*.15)+' '+px(a+dy+2)+' '+px(x+d*.4)+' '+px(a+dy+4)+
       'T'+px(x+d*.96)+' '+px(a+dy+h*.16)+'Q'+px(x+d*.98)+' '+px(a+dy+h*.33)+' '+px(x+d*.73)+' '+px(a+dy+h*.31)+
       'T'+px(x+d*.32)+' '+px(a+dy+h*.38)+'Q'+px(x+4)+' '+px(a+dy+h*.32)+' '+px(x+1)+' '+px(a+dy+h*.19)+'Z" fill="'+
       (flip?'#b7d79b':colors.sp)+'" stroke="#79a872" stroke-width="1"/>';
      return draw(j%3*1.4,j%2)+draw(h*.48+(j%2)*2,(j+1)%2);
    });
    // Keep voids unfilled. A selected "air spaces" inspection adds only a
    // callout around existing gaps, even in blade windows with no stoma.
    if(m.selected==='air-spaces'&&q.blade.length){
      let marks='';
      for(const part of q.blade){
        const left=X(part.min),right=X(part.max),low=R('spongy'),high=L('spongy');
        for(let x=left+13;x<right-10;x+=27){
          marks+='<ellipse cx="'+px(x)+'" cy="'+px(high+(low-high)*.46)+
            '" rx="7.9" ry="2.5" fill="none" stroke="'+colors.accent+'" stroke-width="1.1" stroke-dasharray="2 1" data-leaf-intercellular="true"/>';
        }
      }
      if(marks)out+=layer('air-spaces',marks);
    }
    if(q.midrib.visible){
      const a=X(q.midrib.clip.min),d=q.midrib.width*z,cy=(top+bottom)/2;
      if(d>0){
        out+=layer('midrib',box(a,top,d,bottom-top,'rx="6" fill="#dde9be" stroke="'+stroke('midrib','#8fae79')+'" stroke-width="'+
          (d<1?'.15':sw('midrib'))+'" data-leaf-midrib="'+q.midrib.visibility+'" data-width="'+q.midrib.width+'"'));
        for(const [id,color] of [['xylem','#d6b984'],['phloem','#b6ce91']]){
          const tissue=q.midrib[id];
          if(!tissue?.visible||!tissue.clip||tissue.width<=0)continue;
          const x=X(tissue.clip.min), width=tissue.width*z, y=Y(tissue.y),cl=Math.min(width,58),cx=x+width/2,ry=id==='xylem'?12:10;
          let cell='<ellipse cx="'+px(cx)+'" cy="'+px(y)+'" rx="'+String(cl*.43)+'" ry="'+ry+'" fill="'+color+
            '" stroke="'+stroke(id,'#8a9d63')+'" stroke-width="'+(width<1?'.15':sw(id))+'" data-leaf-bundle="'+id+'" data-width="'+tissue.width+'"/>';
          if(cl>=18)for(let i=-1;i<=1;i++)cell+='<ellipse cx="'+px(cx+i*cl*.23)+'" cy="'+px(y+(i%2)*2)+'" rx="'+(id==='xylem'?4.4:3.5)+'" ry="'+
            (id==='xylem'?5.4:3.2)+'" fill="#f4edca" stroke="#9cac76" stroke-width=".75"/>';
          out+=layer(id,cell);
          const labelX=cx+cl*.43+5;
          if(m.showLabels&&width>57&&labelX+38<x1)out+=txt(labelX,y+4,layerNames[id],'start',10.6,720);
        }
      }
    }
    for(const p of ports){
      const x=X(p.x),ch=Math.min(17,z*.018+2),a=Y(-.58),b=Y(-.9);
      out+=layer('air-spaces','<path d="M'+px(x-ch)+' '+px(a)+'Q'+px(x-5)+' '+px(a-9)+' '+px(x+ch)+' '+px(a-3)+
        'Q'+px(x+ch+4)+' '+px(a+10)+' '+px(x+ch*.41)+' '+px(b)+'H'+px(x-ch*.41)+'Q'+px(x-ch-4)+' '+px(a+5)+' '+px(x-ch)+' '+px(a)+'Z" fill="'+
        colors.air+'" stroke="'+stroke('air-spaces','#9bbc8d')+'" stroke-width="'+sw('air-spaces')+'" data-leaf-air-pocket="true"/>');
    }
    function guards(cx,cy,openHalf,body,h){
      const g=String(openHalf),A=-openHalf, B=openHalf;
      const mark=(a,sign)=>'<path d="M'+a+' '+(-h*.53)+' C'+(a+sign*body*.68)+' '+(-h*.79)+' '+(a+sign*body)+' '+(-h*.72)+' '+(a+sign*body)+' 0 C'+
        (a+sign*body)+' '+(h*.73)+' '+(a+sign*body*.63)+' '+(h*.76)+' '+a+' '+(h*.53)+' Z" fill="'+colors.guard+
        '" stroke="'+stroke('guard-cells','#436e51')+'" stroke-width="'+sw('guard-cells')+'" data-leaf-guard-edge="'+a+'"/>';
      return '<g transform="translate('+px(cx)+' '+px(cy)+')" data-leaf-pore-gap="'+q.stomata.gap+'" data-half-width="'+g+'" data-open="'+q.stomata.open+'">'+
        (q.stomata.open?'<rect x="'+A+'" y="'+(-h*.53)+'" width="'+(2*openHalf)+'" height="'+(h*1.06)+'" fill="'+colors.air+
         '" data-leaf-layer="stoma" data-selected="'+(m.selected==='stoma')+'"/>' : '')+
        layer('guard-cells',mark(A,-1)+mark(B,1))+
        (m.selected==='stoma'?'<ellipse cx="0" cy="0" rx="'+px(Math.max(4.2,openHalf+2.2))+'" ry="'+px(h*.66)+
          '" fill="none" stroke="'+colors.accent+'" stroke-width="1.15" stroke-dasharray="3 2" data-leaf-pore-focus="true"/>' : '')+'</g>';
    }
    const yGuard=Y(-.86);
    for(const p of ports){
      const clip=p.openingClip;
      out+='<g data-leaf-section-pore="'+p.id+'"'+(clip?' data-leaf-opening-clip="'+esc(clip.minExact+'|'+clip.maxExact)+'"':'')+'>'+
        guards(X(p.x),yGuard,z*q.stomata.halfGap,z*.009,8.5)+'</g>';
    }
    // One window can contain an open pore and a cropped guard from a different pore.
    for(const p of q.stomata.sections)if(!p.centerInside&&!p.openingClip)for(const {clip} of p.guardClips){
      const left=X(clip.min),width=z*(clip.max-clip.min);
      const fill=m.selected==='guard-cells'?colors.accent:colors.guard;
      if(width>.05)out+=layer('guard-cells',box(left,yGuard-3.5,width,7,'rx="3" fill="'+fill+'" data-leaf-cut-guard="true"'));
    }
    out+='</g>';
    if(m.showLabels&&q.blade.length){
      const labels=[['cuticle',56],['upper-epidermis',74],['palisade',99],['spongy',127],['lower-epidermis',155],['lower-cuticle',173]];
      for(const [key,y] of labels){
        const end=(L(key)+R(key))/2;
        out+=line(x1+1,end,258,y-4,'stroke="'+stroke(key,'#8aad85')+'" stroke-width="'+sw(key)+'"')+
          txt(263,y,layerNames[key],'start',11.35,m.selected===key?820:660);
      }
    }
    const inset='典型示意 · 只有下表皮画气孔';
    out+=box(11,183,322,72,'rx="11" fill="#edf7e9" stroke="#d4e7d3"')+txt(22,201,stomaPresent?'下表皮气孔 · 放大':guardsOnly?'剖面只切到保卫细胞边缘':'当前剖面没切到气孔','start',11.8,770);
    if(stomaPresent){
      const g=q.stomata.halfGap*388,micro=q.stomata.open&&g*2<1.35;
      out+=guards(160,224,g,30,25);
      out+=txt(micro?211:227,225,micro?'开隙小于图面分辨率':q.stomata.open?'孔隙仍开':'两细胞相接','start',micro?10.15:11.2,730);
      if(m.showFlow&&q.flux.visibleAtWindow){
        out+=line(160,micro?239:206,160,248,'stroke="'+colors.flux+'" stroke-width="1.55" data-leaf-flux-arrow="out" data-placement="'+(micro?'outside':'pore')+'"')+
          '<path d="M155.8 242L160 248L164.2 242" fill="none" stroke="'+colors.flux+'" stroke-width="1.6" stroke-linecap="round"/>';
      }
    }
    out+=txt(22,stomaPresent?249:234,stomaPresent?'保卫细胞':inset,'start',10.7)+
      txt(329,264,'模型示意，不是显微照片','end',10.2,620);
    return out+'</svg>';
  }

  const css='<style>'+
    '.lse{min-width:0;color:#294c37;font-variant-numeric:tabular-nums}.lse p,.lse h3{margin:0;line-height:1.42}.lse h3{font-size:1rem}.lse-board{display:grid;gap:8px}.lse-board svg{display:block;width:100%;height:auto;max-width:560px;margin-inline:auto}.lse-live,.lse-log,.lse-reply{border:1px solid #cee1cf;border-radius:13px;padding:8px 10px;background:#fcfefa;min-width:0}.lse-live h3{margin-bottom:4px}.lse-live p,.lse-log p,.lse-reply,.lse-method{font-size:.83rem;overflow-wrap:anywhere}.lse-live strong{font-weight:770}.lse-value{font-size:1.3rem}.lse-caption{color:#49694e;margin-top:3px!important}.lse-log ol{list-style:none;margin:0;padding:0}.lse-log li{margin-top:5px;padding-top:5px;border-top:1px solid #dfebdf}.lse-replay{font:inherit;font-weight:700;color:#285d42;border:1px solid #bcd0bd;border-radius:6px;padding:0 6px;min-height:32px;background:#edf5ed;cursor:pointer}.lse-replay:focus-visible{outline:2px solid #286855;outline-offset:2px}.lse-replay:disabled{opacity:.55;cursor:default}.lse-log,.lse-reply{margin-top:8px}.lse-reply{background:#edf7ee;border-color:#c3dbc6}.lse-reply[data-leaf-feedback=pending]{background:#fff8eb;border-color:#ecd8b7}.lse-method{color:#45674e;margin-top:7px!important}.lse-method a{color:#286855}@media(min-width:850px){.lse-board{grid-template-columns:minmax(310px,1fr) minmax(0,1fr);align-items:center}}'+
    '</style>';
  const finiteDecimal=s=>typeof s==='string'&&s.length<=160&&/^\d+(?:\.\d+)?$/u.test(s);
  function reading(value,raw){
    const short=fmt(value);
    if(!finiteDecimal(raw))return short;
    // An exact upper endpoint is a different model state from a nearby
    // input that happens to round to it. Keep the compact lower-bound cue.
    if(short==='100'&&raw!=='100')return '略低于 100';
    if(short==='＜0.001')return short;
    const fraction=raw.split('.')[1]??'';
    return fraction.length<=6?raw:'约 '+short;
  }
  const fluxReading=(f)=>f?.positive===true?reading(f.value,f.exact):f?.trueZero===true?'0':'—';
  const percentReading=(value,raw)=>reading(value,raw)+'%';
  const humidity=q=>percentReading(q.humidity,q.meta.humidity);
  const opening=q=>percentReading(q.opening,q.meta.aperture)+'（'+(q.stomata.open?'开':'闭')+'）';
  function shortDifference(a,b){
    // Inline evidence only for the exact numbers already readable in the
    // two rows. A longer rational tail is not a finer physical simulation.
    if(!finiteDecimal(a)||!finiteDecimal(b))return null;
    const digits=s=>{const [w,f='']=s.split('.');return {n:BigInt(w+f),places:f.length};};
    const x=digits(a),y=digits(b),places=Math.max(x.places,y.places);
    if(places>6)return null;
    const d=x.n*10n**BigInt(places-x.places)-y.n*10n**BigInt(places-y.places);
    if(!d)return null;
    const z=String(d<0n?-d:d).padStart(places+1,'0'),
      f=places?z.slice(-places).replace(/0+$/u,''):'',
      text=(places?z.slice(0,-places):z)+(f?'.'+f:'');
    return {larger:d>0n?'a':'b',text};
  }
  function fluxText(q){
    if(q.flux.positive)return q.flux.visibleAtWindow?'模型净方向：由下表皮气孔向外。':'本片模型仍有相对通量；当前窗没切到气孔，未画方向。';
    if(q.flux.zeroReason==='saturated')return '气孔还开，此模型的空气已饱和，净通量为 0。';
    if(q.flux.zeroReason==='closed-and-saturated')return '本模型气孔已闭，空气也已饱和。';
    return '气孔已闭；这个模型不计算其它失水路径。';
  }
  function vessels(q){
    const x=q.midrib.xylem?.visible===true,p=q.midrib.phloem?.visible===true;
    return x&&p?'当前切面木质部在上、韧皮部在下。':x?'切到上部木质部，没切到韧皮部。':
      p?'切到下部韧皮部，没切到木质部。':'只见主脉边缘，未切到木质部或韧皮部。';
  }
  function live(m){
    const q=m.q;
    return '<section class="lse-live" data-leaf-flux-value="'+q.flux.value+'" data-exact="'+esc(q.flux.exact)+'" data-positive="'+q.flux.positive+
      '"><h3>相对水汽通量</h3><p><strong class="lse-value">'+esc(fluxReading(q.flux))+'</strong> · 模型指数</p>'+
      '<p>开度 '+esc(opening(q))+' · 相对湿度 '+esc(humidity(q))+'</p><p>'+fluxText(q)+'</p>'+
      '<p class="lse-caption">'+(q.midrib.visible?(q.midrib.visibility==='full'?'已切到主脉。':'只切到部分主脉。')+
      vessels(q):'当前没切到主脉，仍可观察图示的叶肉与表皮。')+'</p></section>';
  }
  function journal(m){
    return '<h3>手记 <small>· 只显示实际留存</small></h3>'+
      (m.notes.length?'<ol>'+m.notes.map((q,i)=>{
        const same=aligned(q,m.q),n=i+1,
          lead=m.replay?'<button type="button" class="lse-replay" data-leaf-replay="'+n+'" title="只恢复模型参数">恢复第 '+n+' 笔条件</button>':'<strong>第 '+n+' 笔</strong>';
        return '<li data-leaf-record="'+n+'" data-same="'+same+'" data-section="'+esc(q.meta.section)+'" data-aperture="'+esc(q.meta.aperture)+
          '" data-humidity="'+esc(q.meta.humidity)+'" data-flux="'+esc(q.flux.exact)+'"><p>'+lead+' · 剖位 '+esc(reading(q.section,q.meta.section))+
          ' · 开度 '+esc(opening(q))+' · 湿度 '+esc(humidity(q))+'</p><p>相对通量 '+esc(fluxReading(q.flux))+
          (same?'':' · 另一剖位或开度，不并入本轮')+'</p></li>';
      }).join('')+'</ol>':'<p class="lse-caption">先测再存。固定剖位与非零开度，改变湿度，最后观察 100% 湿度。</p>');
  }
  function feedback(m){
    if(!m.feedback)return '';
    let p='请保持同一剖位和同一非零开度，留两次未饱和的不同湿度，再留一次湿度 100%。';
    if(m.feedback!=='pending'){
      const {active,different,saturated}=m.pair,record=m.notes.indexOf(saturated)+1;
      p=(m.feedback==='correct'?'<strong>猜对了。</strong> ':'')+
        '<strong data-leaf-zero-record="'+record+'">第 '+record+' 笔</strong>：气孔还开，湿度 100%，模型净通量为 0。'+
        '固定开度时，模型净通量与“离 100% 还差多少”成正比；空气越湿，通量越小。这不说明真实叶片没有其它失水。';
      if(fmt(active.flux.value)===fmt(different.flux.value)){
        const exactShown=f=>fluxReading(f)===f.exact;
        const delta=exactShown(active.flux)&&exactShown(different.flux)?
          shortDifference(active.flux.exact,different.flux.exact):null;
        p+='两笔非饱和的显示值很接近，未舍入的模型读数仍有差别。';
        if(delta){
          const a=m.notes.indexOf(active)+1,b=m.notes.indexOf(different)+1,
            [hi,lo]=delta.larger==='a'?[a,b]:[b,a];
          p+=' <span data-leaf-positive-contrast="true">第 '+hi+' 笔比第 '+lo+' 笔高 '+delta.text+'（按设定计算的模型指数）。</span>';
        }else p+=' 这只说明十进制设定的计算不同，不是画面可分辨或实测的差。';
      }
    }
    return '<div class="lse-reply" role="status" data-leaf-feedback="'+m.feedback+'">'+p+'</div>';
  }
  function renderDiagram(host,args={}){
    if(!host||typeof host!=='object')return false;
    const m=model(args),svg=view(m);
    if(phone.get(host)!==svg){host.innerHTML=svg;phone.set(host,svg);}
    return m.ok;
  }
  function render(host,args={}){
    if(!host||typeof host!=='object')return null;
    const m=model(args);
    if(!m.ok){host.innerHTML='';mounted.delete(host);return m;}
    const template=css+'<section class="lse" aria-label="典型叶片切面和水汽通量观察"><div class="lse-board"><div data-lse-slot="view"></div><div data-lse-slot="live"></div></div>'+
      '<section class="lse-log" data-lse-slot="journal"></section><div data-lse-slot="feedback"></div><div data-lse-slot="method"></div></section>';
    const parts={view:view(m),live:live(m),journal:journal(m),feedback:feedback(m),method:m.showMethod?
      '<p class="lse-method">同温、供水足；相对通量＝开度百分数 × (1−湿度比例)。忽略角质层失水与风。<a href="'+source+'" target="_blank" rel="noopener noreferrer">实验目录第20项</a> · <a href="'+textbook+'" target="_blank" rel="noopener noreferrer">叶片结构</a></p>':''};
    let prior=mounted.get(host);
    if(!prior||!host.querySelector?.('[data-lse-slot]')){prior={};host.innerHTML=template;mounted.set(host,prior);}
    if(!host.querySelector?.('[data-lse-slot]')){
      host.innerHTML=template.replace(/(data-lse-slot="([a-z]+)"[^>]*>)(<\/(?:div|section)>)/g,(_,a,k,b)=>a+parts[k]+b);
      return m;
    }
    for(const [k,v] of Object.entries(parts))if(prior[k]!==v){
      const el=host.querySelector('[data-lse-slot="'+k+'"]');
      if(el){el.innerHTML=v;prior[k]=v;}
    }
    return m;
  }
  return Object.freeze({render,renderDiagram,model,view,fluxReading,percentReading,canCheck:(s,notes)=>!!comparison(read(s),Array.isArray(notes)?notes.map(pick).filter(Boolean):[])});
});
