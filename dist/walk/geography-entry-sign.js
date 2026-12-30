(function(g){'use strict';
function build(T,parent,{d=6.2}={}){
 const Z=d/2;
 const group=new T.Group();group.name='Geography | exterior name and recessed exhibit guide';parent.add(group);
 const metal=new T.MeshStandardMaterial({color:0x264449,metalness:.27,roughness:.54});
 const bronze=new T.MeshStandardMaterial({color:0xd7a060,metalness:.34,roughness:.46});
 function box(w,h,l,x,y,z,material,name){const m=new T.Mesh(new T.BoxGeometry(w,h,l),material);m.position.set(x,y,z);m.name=name;group.add(m);return m;}
 // Fixed inscriptions on opaque solids, independent of camera and screen size.
 function lettering(label,w,h,y,z,main){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=1024;c.height=Math.round(c.width*h/w);
  const ctx=c.getContext('2d');if(!ctx)return;
  const ink=main?'#ffeac1':'#173839';
  ctx.fillStyle=main?'#113c40':'#ffeac1';ctx.fillRect(0,0,c.width,c.height);
  if(main){
   // Contour lines in the margins stop outside the letterforms.
   ctx.lineWidth=3;ctx.strokeStyle='#bda366';
   for(const side of [-1,1]){
    ctx.save();ctx.translate(side<0?0:c.width,0);ctx.scale(-side,1);
    for(let i=0;i<5;i++){
     ctx.beginPath();ctx.moveTo(128-i*24,-4);
     ctx.bezierCurveTo(135-i*24,76,17-i*24,95,61-i*24,163);
     ctx.bezierCurveTo(86-i*24,203,156-i*24,221,148-i*24,c.height+6);ctx.stroke();
    }
    ctx.restore();
   }
  }
  const size=main?186:122,chars=[...label],columns=[0];
  for(let i=1;i<chars.length;i++)
   columns.push(columns[i-1]+(main?237:(chars[i]==='·'||chars[i-1]==='·'?108:128)));
  ctx.font='700 '+size+'px '+(main?'"Microsoft YaHei","PingFang SC",sans-serif':'"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif');
  if(main)ctx.font='700 '+size+'px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillStyle=ink;
  const metrics=ctx.measureText('地'),dy=metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent;
  const baseline=(c.height+(Number.isFinite(dy)?dy:size*.72))/2;
  chars.forEach((ch,i)=>ctx.fillText(ch,c.width/2+columns[i]-columns[columns.length-1]/2,baseline));
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx}));
  face.name=main?'Geography | street-facing enamel inscription':'Geography | exhibit names under the lintel';
  face.position.set(0,y,z);group.add(face);
 }
 // Approach: full letter height above the lintel, within its existing outer edge.
 const y=3.365;
 box(3.05,.91,.092,0,y,Z+.046,metal,'patinated sign casing bedded into the facade');
 box(2.986,.846,.032,0,y,Z+.108,bronze,'bronze stepped fascia rim');
 lettering('地理馆',2.926,.786,y,Z+.126,true);
 // At the threshold the high sign is above the field of view. Keep a close
 // reading plane on the original cantilevers, with the ties outside the text.
 const z=Z-1.20;
 for(const x of [-.425,.425])box(.032,.04,1.15,x,2.69,Z-.66,metal,'bronze carrier socketed in stone lintel');
 box(.944,.238,.052,0,2.69,z,metal,'recessed guide above the clear opening');
 for(const x of [-.454,.454])box(.018,.226,.022,x,2.69,z+.022,bronze,'bronze end strap');
 lettering('自转·冷锋·月相',.87,.203,2.69,z+.028,false);
 return group;
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceGeographyEntrySign=api;
})(globalThis);
