/* Ordinary moon phases in a schematic system, not an ephemeris, eclipse
 * simulator, or physically scaled set of bodies. The celestial observer
 * drawing belongs to Core/Evidence, not the orbit camera in this module. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MoonPhaseStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=PI*2,R=10.4,SUN=22.4;
  const beamStart=18.95,framingWest=-13.05;
  const RADII=Object.freeze({earth:2.13,moon:1.18,sun:3.28});
  const defaults=Object.freeze({azimuth:28,elevation:39,zoom:1});
  const fin=(x,b)=>Number.isFinite(x)?x:b,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const tag={
    earth:{title:'地球',tone:'#346e79',ice:'#e6f2e9'},
    moon:{title:'月球',tone:'#596d79',ice:'#eff3ea'},
    sun:{title:'太阳',tone:'#9c582b',ice:'#fff0d3'}
  };
  const fixedLighting=Object.freeze([1,0,0]);
  function sunDot(normal,light=fixedLighting){
    if(!Array.isArray(normal)||normal.length!==3)return NaN;
    const r=Math.hypot(...normal),s=Math.hypot(...light);
    return r>0&&s>0?(normal[0]*light[0]+normal[1]*light[1]+normal[2]*light[2])/(r*s):NaN;
  }
  function shadeValue(normal,light){
    const k=sunDot(normal,light);
    return {cosine:k,lit:k>0,direct:Math.max(k,0)};
  }
  // Low-frequency, deterministic albedo. Textures are illustrative, not
  // atlas imagery. They have no illumination, terrain elevation or size data.
  function localNoise(x,y,seed){
    let r=Math.imul(x+seed,0x45d9f3b)^Math.imul(y+seed,0x9e3779b1);
    r=Math.imul(r^(r>>>15),0x119de1f3);r^=r>>>16;return (r>>>0)/4294967296;
  }
  function smoother(v){return v*v*(3-2*v);}
  function noise(u,v,n,m,seed){
    const a=u*n,b=v*m,x=Math.floor(a),y=Math.floor(b),fx=smoother(a-x),fy=smoother(b-y),j=((x%n)+n)%n,k=(j+1)%n,
      p=localNoise(j,y,seed),q=localNoise(k,y,seed),r=localNoise(j,y+1,seed),s=localNoise(k,y+1,seed);
    return (p+(q-p)*fx)*(1-fy)+(r+(s-r)*fx)*fy;
  }
  function texturePaint(c,w,h,kind){
    const im=c.createImageData(w,h),d=im.data,
      lakes=[[.218,.359,.083,.114,.46],[.317,.344,.052,.068,.38],[.475,.513,.129,.143,.39],
        [.569,.392,.071,.095,.32],[.686,.322,.102,.103,.56],[.773,.401,.057,.082,.37],
        [.903,.562,.091,.075,.31],[.392,.689,.059,.061,.28]];
    for(let y=0,i=0;y<h;y++){
      const v=y/(h-1);
      for(let x=0;x<w;x++,i+=4){
        const u=x/w;
        if(kind==='solar'){
          let broad=noise(u,v,10,8,153),small=noise(u+(.025*broad),v,38,15,85),
            grain=noise(u,v,136,85,240);
          const poleDistance=Math.min(v,1-v);
          if(poleDistance<.13){
            // Longitude collapses to a single point at the two poles. Sample
            // this illustrative granulation in a local spherical cap, not
            // in the pinched longitude strip. Blend before colouring; the
            // original mid-latitude and equatorial texture are unchanged.
            const radius=Math.sin(PI*poleDistance),angle=TAU*u,
              // Use the original warm palette at both cap anchors. The
              // southern anchor is a neutral patch rather than a bright
              // disc when viewed from underneath the orbital plane.
              pu=(v<.5?.5:.325)+radius*Math.cos(angle)/TAU,
              pv=(v<.5?.18:.345)+radius*Math.sin(angle)/PI,
              mix=1-smoother(clamp((poleDistance-.06)/.07,0,1));
            const capBroad=noise(pu,pv,10,8,153),capSmall=noise(pu+(.025*capBroad),pv,38,15,85),
              capGrain=noise(pu,pv,136,85,240);
            broad+=(capBroad-broad)*mix;small+=(capSmall-small)*mix;grain+=(capGrain-grain)*mix;
          }
          const flow=.5+.5*Math.sin((broad*.72+small*.20+grain*.06)*24+v*23);
          d[i]=245+grain*9;d[i+1]=128+64*broad+23*flow+26*grain;d[i+2]=42+42*broad+31*flow+25*grain;
        }else{
          const cloud=noise(u,v,8,5,31)*.52+noise(u,v,19,13,549)*.31+noise(u,v,54,32,99)*.11+noise(u,v,176,89,198)*.06;
          let mare=0;
          for(const [x0,y0,rx,ry,p] of lakes){
            let z=Math.abs(u-x0);z=Math.min(z,1-z)/rx;
            const q=(v-y0)/ry,blob=z*z+q*q;
            if(blob<2.50)mare=Math.max(mare,p*Math.exp(-blob*(1.01+.70*cloud)));
          }
          const s=184+52*(cloud-.5)-143*mare+10*(localNoise(x,y,11)-.5);
          d[i]=s+3;d[i+1]=s+5;d[i+2]=s+7;
        }
        d[i+3]=255;
      }
    }
    c.putImageData(im,0,0);
    if(kind==='solar')return;
    const rnd=(j,m)=>localNoise(j,m,14);
    for(let i=0;i<162;i++){
      const x=rnd(i,71)*w,y=(.055+.884*rnd(i,29))*h,r=.60+rnd(i,57)**5*23;
      for(const x0 of [x-w,x,x+w]){
        if(x0+r<0||x0-r>w)continue;
        const g=c.createRadialGradient(x0-.11*r,y+.10*r,.04*r,x0,y,r);
        g.addColorStop(0,'rgba(65,75,77,.06)');g.addColorStop(.66,'rgba(68,78,81,.15)');
        g.addColorStop(.82,'rgba(71,81,86,.12)');g.addColorStop(.92,'rgba(232,237,232,.26)');g.addColorStop(1,'rgba(222,232,230,0)');
        c.fillStyle=g;c.beginPath();c.ellipse(x0,y,r,r*.89,0,0,TAU);c.fill();
      }
    }
    // The original illustrative equirectangular crater paint is regular
    // away from the poles. Longitude collapses there: directly wrapping
    // circles and pixel grain made them stretch into radial spokes.
    // Re-use the existing finished albedo in a tangent-plane cap, keeping
    // its original crater/rim palette and the non-polar pixels untouched.
    // This remains illustrative lunar art, not a lunar elevation dataset.
    const cap=c.getImageData(0,0,w,h),old=cap.data.slice();
    const sample=(x,y,k)=>{
      const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,
        row=n=>Math.max(0,Math.min(h-1,n))*w,wrap=n=>(n%w+w)%w,
        l=old[(row(j)+wrap(i))*4+k],r=old[(row(j)+wrap(i+1))*4+k],
        p=old[(row(j+1)+wrap(i))*4+k],q=old[(row(j+1)+wrap(i+1))*4+k];
      return (l+(r-l)*a)*(1-b)+(p+(q-p)*a)*b;
    };
    for(let y=0;y<h;y++){
      const v=y/(h-1),d=Math.min(v,1-v);if(d>=.145)continue;
      const pu=v<.5?.35:.45,pv=v<.5?.26:.74,
        radius=Math.sin(PI*d),mix=1-smoother(clamp((d-.07)/.075,0,1));
      for(let x=0;x<w;x++){
        const a=TAU*x/w,u=pu+radius*Math.cos(a)/(TAU*Math.sin(PI*pv)),
          t=pv+radius*Math.sin(a)/PI,i=4*(y*w+x);
        for(let k=0;k<3;k++){
          const value=sample(u*w,t*(h-1),k);
          cap.data[i+k]=old[i+k]+(value-old[i+k])*mix;
        }
      }
    }
    c.putImageData(cap,0,0);
  }

  // Illustrative local crater relief, registered to the original albedo
  // painter. Height is an artistic dimensionless field, not a lunar DEM;
  // nothing here displaces the sphere or changes the Core's illumination.
  function lunarReliefPaint(c,w,h){
    const z=new Float32Array(w*h),rnd=(j,m)=>localNoise(j,m,14);
    for(let i=0;i<162;i++){
      const cx=rnd(i,71)*w,cy=(.055+.884*rnd(i,29))*h,r=.60+rnd(i,57)**5*23,ry=.89*r;
      for(let y=Math.max(0,Math.floor(cy-ry));y<Math.min(h,Math.ceil(cy+ry));y++){
        const vy=(y+.5-cy)/ry;
        for(let x=Math.floor(cx-r);x<Math.ceil(cx+r);x++){
          const q=Math.hypot((x+.5-cx)/r,vy);if(q>=1)continue;
          const bowl=-.12*r*(1-smoother(clamp(q/.78,0,1))),
            rim=.037*r*(q<=.89?smoother(clamp((q-.66)/.23,0,1)):1-smoother(clamp((q-.89)/.11,0,1)));
          z[y*w+(x%w+w)%w]+=bowl+rim;
        }
      }
    }
    // Match the identical tangent-cap blend used by lunar albedo. The
    // remap is on the height field before its metric-consistent gradient.
    const old=z.slice(),wrap=i=>(i%w+w)%w,ix=(x,y)=>Math.max(0,Math.min(h-1,y))*w+wrap(x);
    function sample(x,y){
      const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,l=old[ix(i,j)],r=old[ix(i+1,j)],p=old[ix(i,j+1)],q=old[ix(i+1,j+1)];
      return (l+(r-l)*a)*(1-b)+(p+(q-p)*a)*b;
    }
    for(let y=0;y<h;y++){
      const v=y/(h-1),d=Math.min(v,1-v);if(d>=.145)continue;
      const pu=v<.5?.35:.45,pv=v<.5?.26:.74,radius=Math.sin(PI*d),mix=1-smoother(clamp((d-.07)/.075,0,1));
      for(let x=0;x<w;x++){
        const a=TAU*x/w,u=pu+radius*Math.cos(a)/(TAU*Math.sin(PI*pv)),t=pv+radius*Math.sin(a)/PI,j=y*w+x;
        z[j]=old[j]+(sample(u*w,t*(h-1))-old[j])*mix;
      }
    }
    const out=c.createImageData(w,h),scale=.65;
    for(let y=0;y<h;y++){
      const latitudeMetric=Math.sin(PI*y/(h-1)),pole=smoother(clamp(Math.min(y,h-1-y)/3,0,1)),ew=Math.max(latitudeMetric,.015);
      for(let x=0;x<w;x++){
        let du=(z[ix(x+1,y)]-z[ix(x-1,y)])*.5/ew*pole,dv=(z[ix(x,y-1)]-z[ix(x,y+1)])*.5*pole;
        const l=Math.hypot(du,dv),bound=l>scale?scale/l:1;
        du*=bound;dv*=bound;
        const i=(y*w+x)*4,rx=Math.round(du/scale*127)+128,gy=Math.round(dv/scale*127)+128;
        out.data[i]=rx;out.data[i+1]=gy;out.data[i+2]=(rx===128&&gy===128)?0:255;out.data[i+3]=255;
      }
    }
    c.putImageData(out,0,0);
  }
  // Same project Natural Earth 1:110m physical land v4.1.0 minus lakes v5.0.0 (public domain).
  // https://www.naturalearthdata.com/downloads/110m-physical-vectors/
  // Copy the existing offline WGS84 4×4 coverage mask exactly, not political borders.
  // Local copy keeps the original standalone page synchronous/offline and its POT texture size.
  const COAST_W=768,COAST_H=384,coastRuns=
    'b29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29v'+
    'b1xyc3Nzc3R3d3d3d3d1c3Nzc3Nzc3Nzc3NzcW9vb29vW3Jzc3Nzc3d3d3d1c3NzdXd3d3d3d3d3d3Nzc3Nzc3NzcSxzdXd3d3d3d3d3eX6afXt5d3VzcW9v'+
    'b29vSHBzc3NxAXR7pX57end0H3N3en2vfXp1b29vb288cnNzc3V3eHyEfXuofnt3dQRwc3Nzc3Nzc3Nzc3NwAnN3ent7d3ZzcAF7nnx3d3d3eHt7e3h3d3d3'+
    'd3d0c3N0cW9vb29vOnF7sX57d3d3c3NwAXJ3e3t+jnx8i357fH5+pX17end3e32AfnYEcXNzdHd3eHt7e3h3d3dzb29vb28gc3Nzc3NxAHF1ea5+e3h4dHAB'+
    'cXN0eNN5dnd7fI98dm9vA3Bzc3Fvb28UcXZ7fYR5dHAAcXd7fqd9e3d1cQBxdHd7fuZ9e3d1cm8NcHNzc3NzcHF2d3d1clZydnp+hH15dXBvb28Pd4x8e3h3'+
    'd3N1d3d3d3EAcnN3en6XeXECcnl+4357e3t7eHVwRnR3d3p7e4B7eXd5foB+e3t5d3RxKXaCfnh3d3NzcFNwdXyLfnhxb29vDHB4kXlxfJ1+e3lxBHJzd3d7'+
    'feJ+dzxwc3R3eXYCcnt7e3p2dXp7e32MfngpcHNyXXJ+jHpzb29ochJxdXp7e3yMfXl1dn6Re3t7eHd3cg1zdH7he3E8dY99enZ0c3N3d3d3d3d3d3d3c28d'+
    'cnp9i3gBcHNzcW9vVHBzcAp7foF8e3d3c3IDcXNzcgV1i355dHR0d36RfHIKcnN2d3t75Xg/dX6Sd3JvKnF0d3d7e32BfXt7cnB6g316dnNvb093e3t7dnIJ'+
    'cnl7e32De3EBcoN8dgN1eod8dXF7l3gDcHZ3ent+7EFwdX2MeXNwAnJzc28zcn2Id29vTHF2d3p7eXdyDnBzd3h7enABdHl9e3l1CXIDcHNzcHN3fo5+end0'+
    'cARxenzvRHR5fIh7A3F8gnp3c3FvLnN7eHd3d3Nzc3Fvb0Jyc3NzdXd3BXR3e3t5d3Mccnd3e3t2C3yBfnt6fot+enIMc3V3d3d5e3t7fOR1RXF4hXhyBHF3'+
    'eHt6d3RxbzZzdXh7eHZzb287dHl9hX4odHd3d3d0cAdwc3V3e5B1c3NyDXV3eXt953x7eXBEc3h8gn1rcEV1fYR+e3dzc3BvbzVxd36Fe3t5cQBwCXF4e3t0'+
    'D3N3d3d4cwF2eoR7e3t7e3ZwAXyTfnt3cg1wdXrmeXJMcXNzcWNwc3d6fYJ+dUN7i3p1eXt7e3t7e3d0cW9vKXV9gnt6dnMDdHyCfHt4d3ICcXuCcwBwcgd4'+
    'e3uGdgVwc3d+g3QHc3NzcARwc3N3dnIUcHV5e3t7eXd3d3d3d3d3d3d5e37Tfnp0bzhwc3d6e3t7foV+e3l3dTNwc3Nzc3d2cQBzd3t+nH16czJzdHd3d3Rz'+
    'c3Nwb2RweYl9eHNyAHZ+gX6CdAV4e3t8hXYDcnRwAXCFenVzc3NzAXFzdnd3d3p7eXd3dCpxdHh70X5vM3B0d3t9h3t5d3RzMnF0d3d3d3h9q3QvcX6Ke3l3'+
    'dHFvXnZ7fYB7e3t7e3t7fYt7cAhzhH1wAHB6g3gBeph+dCx+z3p3cG8ucHV5fId6dnNxMnBzc3R4fLB+enYwdX2NfHAAcHyAfXt7eHd2c3FvWnZ7foF+e3h2'+
    'c3Nzc3AOcXNxA3F1eHt7e3hwAHB3d3p7fpJ8eXMtc3jNfXNvL3B+hX55dHA1dn6xfHh1cjVyeHt6d3Vzc3Nzc3N0dgVzdnd3eXhyb0Nwd3d5e3t7e3t3d3Nz'+
    'c3NzcgZyc3NzcCNyc3AHcHNzc3Nzc3NzcgRxcTN1fsl9d3d3cW8scnh+hHpzOHJ8r352b28qcXyNfXhxH3V2c3Bzc3NxAXB5foV9e3QFcHNzcwVzcgFxc3Nz'+
    'c3NxLHJ+yXxwbyxyeYV9dC5wc3N3d3d3d3d3d3d5e7J9e3d3enUBcnNzc3NzcgtzcyFwdXd3dnJvVHV+jX16d3R0cg1zcHh+gXkFcn6FfXQBeod9cwJxeH2C'+
    'fHAAcXd7fYJ6cXV+hHx2cSpyfMJ+eHd3d3Zyby11fIR4cC9zxH55iXkHcId6dXEXcXh7e3t7e3lxb1F5jHt3d3h7gnxzc3Z3d3EBcnd0AHB9gX56fHgEcnNz'+
    'dn2EeXMBeoR7d3UDc4V9cnJ+hn53cHd7e3d4eHd3cipwesJ+dm8vd36EfHMZc3l7e3h3dnMDdXMJcNR8e3t7e3yKeBZwdXRzc3JvU3WKfnVwd36MfHuCfHBz'+
    'hHcEdHp+iH4AcX6BfXMFcn6Gfn6IfgFxc3l+gH15dXIqcn6+e3N1eXx3by6FdxpwfoZxAnZ+cgJyc3Nzc3EAeeR+cRR5iHx7e3l3d3dzc3Nxb0Ryfol3cHB7'+
    'lHlyfYRxBnR5foV7AXV4d3IGc5J+fIl9d3EmdcJ9d3BvLHF7hnYZcXyGeQFwdXuAcXd6foV8dnzjdgZxDXWUeXA+ent4dXIrcHJBcnV5foR7AXN3enyaegl2'+
    'e359eXVycHiDe3QFfp98c3V3eHMhdHl3d3m6foV4byx4e32EfHMWcXmHeQF3foF9AHjvenADeYB9eHR3eHt7end0dHl7e3d+lH14czpwdXx7e3h1JnJzcXV6'+
    'gn14cHFzc3I8cHp3dHIFcXd5fJl1cA57hnkFcXl+onpzcCNwdXu3fnJ3foNzYHF3d3d3d3d7e3t3dHAxfIR9dXASd4p4AHB4g37vgH56dnJ1qX56dXNzc3Nz'+
    'dXd3d3d2c3NwKHaBJnJzd3t+jnl3dHN0d3RyKnFzcBJ2d3d3d3d3d3d3e3uSe3ZyC3uHfHADc3l8pX57eHUcdYJ+e3x+tH11AXB3eHd1cV5wd36LfHlxMHBz'+
    'c3Nzc3ISdotxAXfvw353TnF3fpx9e3t7eXd1dnd4d3NwFXJ0d3p3cHF7gH11AnF0DXB1d3l7e3t7e32WfnpzA3B3dXEAdn6GfnMIcnN2d3t7e4h9dnuUfXIa'+
    'e4Z+s3t7e3t7e3p1WHBzd3p8e3t7fo16TXuKcgBy78V8FXR3dXNzcTJ9rHt7d3dzcQZwdXd3dHR5fYp9dXmAe3Fzd4J6dnIFc32ce3t3cwFyeH6CfHQAdHyE'+
    'end2cgl3gnt7eXRzc3IFcXV+kX5yGXZ8gnp2cXq2fnl0WHN7l313fIB8dXA3doB9e3t3d3VxBX2KAX3vxX54dHNzd3d3d3d3d3Vzc3Nzd3MCcH6Le3l3c3Ej'+
    'cXZ9s3x3c3AAdXuhe3l3dHMAcHVzc3d6fop+e3d3d3d6e4N9cANwdXp8e3yBeAF2hnsAcXlzBXeGfnYIcn6QfHcbcHECcLR9eHRZdX2ge3t5d3d1cTBwd36F'+
    'fnp1cAN1foZ9AXZ7fO/We3MBcX6PfXl0fnl1cBdyful+gH13cXJ7e3t5d3d3dnNzcnd3d3p7d3ECcnNyB3BzcXBzAnWGe3d+gXtwA3uHeAhxc3d5fIt8dCBy'+
    'dnyxenZxWXB3fal9eHMKcxBxdXl9dQVxdXp8dQBweYp6dnEBcHyGfXMBee/YeXuYenVwFHJ2en7pfnl0Cnd+hXlyc3NxB3KCfXoAcnN9i30DeYd4CXZ4eHIA'+
    'cXZ8in56dnIadH6qfnt7e3d3c3NwW3F4fq5+eXVwBnWBfHt5cAZxdXl9gnt1c3mIfX6OfHZ4iH0BfO/vhX55cxVwdn3ne3t3d3d3d3d3e3x+dgBxeYp8eHR2'+
    'd3l7eXeEdI58cgBweoh+dAd4gnsDeY5+enIVcn6pfHRicHi1eHAEcn6BfHt2AnN2en6vfnIBdO/viH12FXB574N9mn6QeH2Kdgd0e3t5cQNzkXdwE32peXBi'+
    'cXy3eQR1gnMDd7J7cAF57++Ke3KCe3t6cw9wdXvVfHp3dXd+zH13cRB1fpJ9e3t6EHB9pn51Y3N+p357eHuMdwV0gX11c3d4frF3AXJ37++MeoZ7cwdzdnp9'+
    'gHsCd819e3h3c3EDcHNzAXHCe3F2eHd2chJ5in53d3d9h3cQc6R9eHMWc3d3enUDcXRxAXR5fn57ejl2qn11AXFzd3l7g3t5cQBzent7dXB8uHpzdH7v74N7'+
    'c3aQenECcXZ62Xt7e3t2BHFzc3N6wXxxchZ0i3sDd4R+dhFwep57eXZzchh1hH13dXqCfn6EezdweZN8eHZzdXqTfnIFcXABcHZ97+/HfgF2dXN0d36GdHNz'+
    'cQRwdX3ceHAAdHYAcXfEenB3gHl1cQtwc3Nzc3d3d3eMeXECcXl+gHtxFHR+mHtzcR9zc3Z6j3xzNHJ8kn51BXB+knUJe+/vyXAGc3p+hAt5iXx80HuBenzF'+
    'fHAAfYN8dnEHcHyWenVwAnMXd5d4InJ3e3yPfXQzdX6TdQV1epN3And9enZxAXJ+7+/GfXgKcXl9gHoMcHN2d3ZzdXp0cHJ976p3cABwh314BXJ6gXt7e3t0'+
    'dXqPfnUac5dzJHF1fYx9d3AycXqVdQN1fZV6cgFzfoJ9e37v78N+d3NyKXHvpXt2c3NxAniEfXZ8gXd5cw1wdXyOcxp7lX1wJHB5e36HfHh0cDNwd36UeXEB'+
    'cHZ9mX56dX7v78t3E3V7d3t2c3EMdXd2fO+keAZ1c3N+gHx1AXBzd3l5dBB7hX15eoR8GnB7k31yKnFzdHd3c3A1cXd+lHlxAnJ87+/scxVxdXh0B3N7e3p7'+
    '7Xt3eHykfXt0CXNxAnJzc3ATcHV8hXlxdXp+gHkcdpB9dWZyd3yUfndwA3Tv7+5+dh9yfeZ9dHd7hHtycXN2eX6hfHIQeoF5cAd0dHIEcQVwdHl9gn52AXFx'+
    'HXJ8jX1md32WfQZ9m3p67++vfHt5mX16e32Aeh516X5zAHB1d3RwdX2ldxJzdXADcn56AXeDfXt7fYB9dnAGcHN1d3t2IXF+jXNjcHyYdQZ3mndzcXjv7617'+
    'AXmVfnp1cSNx5H17gX55cwRze6Z1G3ZxAXSKfndwLXWNc2NzmH0HcZF9dXd9hH5zAHB97++ffnt6d3ZzfoR7cABzkn54dHIoc36ce3bDfnp2cwRzdHuneCBx'+
    'jHt3c3NxKnN9inlkcZh8cAZ0kH5yAnN7g310cXrv7553BXSBfnlxAXF8kH11LXuafHN6hH52c3J5fr19e3ureyJ9j3csc3Nzc3R9hHFlmXxxBXN8kXICcH7v'+
    '76N8cgd4dnABc3qLfYN6dCt2e3t2cHV9l3xwd4ZwA3J2en6Be+VzInWPdwhydSd1fn17d2Z8mX53BnJ+gnx5dnIDc3mCfnFzd3vv76N3DHN7hnyBfnl0cAB1'+
    'fX5xLnN3cgJ1c3Fxe5B9dQF+gnl3c3EMcnV4e+Ajco97B3WBdG8iepp4B3FzcAJwcQNze4N8fu/vmnx7h3ULcHmDe3R3d3MAc3IGcTl5j3xwAnh4dXAVdX27'+
    'fnlzAHJ3d3uZInWRBnOCfnJvIXWHfnd3hHp6h3oJcHZ5fYN7e33v75R8e3t3d3d3d3d7e3t4cQJzhX5zCXZ+hHNIdnt4cXl3gHx9enmGeh51fbd+d3d8n3t4'+
    'd3EdcpJ8d3ICc36DfnJvIHCGeXEBd4F8cnF6hH54dXAJcO/vm3hwEXF3d3dzc3AJcHuEfnNPcgFwfoV4IXR4e3t7e9h5HnJ7kn52d32GfnNvCHKCfnIRcXh9'+
    'gHx6cwR9gH19hnsNc3jv75d7ciN0foR9cVN0g314cXF3eXYme8F7c36RcB95nX5ybwZyfoF+ch51iXcKcHABcO/vlX51IXN3enuGfHNSdX2BenIBeoJ5cSVy'+
    'wHwAdJJ6AXFxG3B8nX5ybwV5gn2CeRd0fHcBfIhzCHB5fnxwAHTv75R4cCJ5jHBOc3qBfnlwAnZ9eHIoc32+fnV+k3yCfXl2cRh2nn1vBX6GcxRyfIJwAXF+'+
    'hn5wCHuCfHp97++Se3IicHuNTXR7gXx0NHe8fXudenMWdp51bwV1hXUVeoN6cAF0hnUJ7++XfnYkeY5JcXN2eIJ6cDZ93XlzcBJyfp95cm8EhHxzchR7gnxz'+
    'cHN3dn2BfnJzcwrv75Z5cCV+i3tzckdweIF7dnR2cTh2ft99dnAOd36ienBvAnlzhH5yE3qBfXAAeIF+eHt7dA1878l+cnu2fXMmdIxzRnB2e4B7dXA/dn7i'+
    'fXt7dQVxdn2lfnp3dHFpdXt6cwF5hXxwEnB+gH5wAXV9cw5wdHd+78l6AH20fncoc4x1RXV6eHZxQ3flcwNwfK14ZnJ7g3gAcHN1eoN6dBJ7gXhyAnEGcnZ6'+
    'gH15cgB978t8cHG1fXt3dieJfnp1cG8YcXVzdgFxe71+eYF6dHufcwRwfa1xY3B5hXMEeYR3EXaDdnZ5gH54cQBzeH3v035wAHi5dQFze3t2A3N3GnuHfm8c'+
    'cYF6A3R+u3pzgHoBdp94BXatfXhyYXeFfQV2hH5wCnBycHd6dn6Jfn3v1XxycHh+u3uDfHEBdX0ad4d6bx1zfnYEert9d3d3AXB+nn1wBHGvfmJ9hQJ+iHgI'+
    'dXrv5n53AXTDfnN6gXQZc4V7eXNvHnJ7cANzfL51AXafeAV8r3Fhe4R1AXB8iXx6cwR27+d8cQBwd8V3e4F3Gn6DcG8icXcFcXy9dQF7n3IDcH6vcmB4g312'+
    'AnF3i3UDcH7v5XxzcXl7x3Z+gXcaeYJ7byy/eXByoHdwAXeueXJgcHd6e3hyA3B9i3cEee/jdnNyAHZ+yHxwe4F4GnWBfXJvLHe/ewB5oH11eat9enZyeYB1'+
    'a3B5foh8AXF1e+/lfXt+ynIAcoF+G313by1zcHl9vnF1zXtyAXJ+gHlrdH6Fe3t7e3dwdn7v78V+AnuBdW9KfIB8eHl4e7t9fr58e3t7e3t7fYR8dgN8gHtq'+
    'cHh+ent5cHJxBn7v78Z7AnuBfW9KcHd5gnl0fe+JeQNxd3RxAXIGd4F6fXNpdHAJcXZ87+/HegJ7gndvTHR7gXpxdX3vhXt0BXF5fXx1BnF+g3l0eHdybXx2'+
    'dnzv78p1An2AfoB+cG9NdYJ6AHXIfHt+pnlxAHJ5e4F9dAJxc3AEcnyIemhwc3NwAHnv781xAXKBcXBzcm9PdHl7cgB5xX13cAJyfqJ5cHV8hXYJcX2Je3lm'+
    'e4R97+/MfAJzgHtvVHx+enNzxHpwBXR7fJ92cn6GdAp0fYtxZXd+7+/QfHACcIB0b1R0gX1wwX51cANwBHKdfnV1iHUKc3d3d3d3d3d7gHp2gXhnc3h+7+/M'+
    'fHAEgHlvVX2BfcB4cAJyeX1wBXubfXR4iXoAcAVwCHF7dgB2gXNpcXzSfXl3dXuXfXvvyHxwBHOBeW9UecJ+fIB7d3yDeXJ1d3t4dH2odH50cAJwfAxxdnZr'+
    'cHzDe3d6hn13d3UAcnyWfHl0AnEAeqt7c3R4dXR3d3l3du+NcwVygHd+c29Td9B8gXhzdnd3eXyienV2fHtyAHmAd3BvCnB8wX5wAHBzd3l+gXoFe5V1B3eq'+
    'eXF3hXt77414B3cAcXFvU3XNd3NwAHN3dAVwfKJ9eHt7fIB+d3BvC3iceXd9oH5yA3B1fYF8cAN5k3x3dAh6qXwAeu+VdQdwb1d2zHZxAXF9gXtxAnEAcHyZ'+
    'fnl3d3d5hXx3cG8Ne5t1AXt5fJ50BHN5fYN+d3N8k3xwBnN7e3p9qnh875N+cwh1eW9Wd8t6egF5foNzAnd0AHaZenAAcXmCfnh0cG8Qe5t0AXEAcX6beHIH'+
    'e4B9dXACdH2RfXAFcQB378N9cgl7gHpwb1R6zHIAc4R+cQFwfYh8fo59eHEBcIJ8dW8UfpJ+d3h+hHgEdZtzCHByB3J4j35yBXd+78N8cAqCfXdxAHVwb098'+
    'y30Bd4Rye3oAdIN9eHVzcXMAeIt8d3IFgXdvB3FzcAp1kX56cQJ1hHtyA3mZfhVyfI5+cgVz78J5cApyhX2Ac29Occx4AXOHAHiCfnR0d3d3c3h+inxwbxBx'+
    'eYZ7eXp7e3t7fol+end3enuAeXAFfYVyA3R5fpV9chd4jncGe++6fn2CfncKdXd6hn11b053zHoCh36Cfnp3e5BwbxF7mHcLdnAAdYV7BXF5lHUZcHZ+i3cH'+
    'dHjvt3lwcHl7dQtzhn50cG9Qdcx7AXCIeXBwcHB5kW8Sc5h2CnmAcwF1foR8cQVwdn6Rcxt1jHUIe++0fHMRe4F9cXh+gHNvU8x+cHB6hXZzcQBwdXmTd3Zv'+
    'EHOYdgp4gHICcXyEfnh3cgRyfJB7CHJ1eXt7e3dxCnGNdQd+dnXvsXUTd4F1AXByb1SXenyzfX6GfHd3eX6SfXp3d3JvEHGWfnQLcHcFdn6FdnAEd5F5cgRz'+
    'e4d6dAdxeY51BnYBee+vexRxc3Ryb1iXfHfRfXh4cW8Ve5J9dXMMcXR7cAd5hH54cQJ7iXt7fIJ8d3d0fXx7e3yMenZ3eHt3eZFyBXFwAXnvnXyPehRwfYB9'+
    'b1dz6X10c3FvF32RfnIOc4F8CHF5g3yAd3AAe4V9gH5xAnSAd3Nzc3eqfHdwA3SAfH3vm353cAB6jXYVdoJ0b1ZwfOlvGXKSchCBewp2gXcBeXQAcnyEdXV7'+
    'dwNxea57c3EDdHzvnHtxAXR+gn5+hX13cRZ2gnpvV3PoeG8ZeZF7EYF7C3iAenEEcoR9cAV7r3cGdu+beQN9gHx1cgBwd3yDcBhzgntvWOR9gHN4bxlzknoR'+
    'fHZ0C3B9gHcFdoR2BXR+rX5xBnN675d5c3MDcXl2BXuCfnQYd4J4b1h14nt7gHtvGnKSfXAfcYBzB3mDe3AEc65zCHHvln5wDXGFeRZwfoF5b1p14X11fnhv'+
    'G3J8j35wGXBzc3NzdXd3eQl9g35xA3mudQhz75d5cAx7hnYUcHqBfW9ceOFzd28de45+dxp1hHkLeYJ5dnEEeK18cAdz75l5AXB5d3AFcHZyfIRyEnJ9gntv'+
    'XHF+4HRxbx18gX6KeQ9yc3IBcHV4dQRxdnyBdgtygXxzB3yufHUG75l+eXV+g3EGcH6DfA5zcAB3hHtvXXfgfG8ec3JzAHB7gn17e3t7eAZxc3R3d3d4eHZ8'+
    'gnx7gn16dAVwd3QMd36AcAdze3t9gnx7fIR9eX1+nnt3dnN3eXzvnnx4dXAGdXyEcQxwfn58hXVvXn3gc28icn6AdglxeH2SeBdxc3ALdnx6AnZ+fnt6cAF3'+
    '78N7CnmFcwx3iG9fcn7fdG8jdHZwBnJ1eH6UfHAZcBhw78F9dQtxhXMIcXIAcYlyb19yft1+cm8icH6AfHd3d3MAcXqZcxl3eXd3d3INdnd1cQF078B9cAxy'+
    'hHwFcnp8g32IeW9hd9x+dG8jeaJ+cBtyd3dzC3B+gHxzAnPvwHcNdIF+eHRxBHR+jXl0b2Jwd3p913pybyRzon1yLnIEd+/Be3ILcnd3cQVxe4J6eXdzfIF+'+
    'dnNvanB0fdN8eG8ldX6ifTRy78N8FHN+e3t2eHd+gHV6gH1yb25wdtF3byV1fKZ3MnnvxHMRcnZ+gHcAdoB9eXxwcHZwb28BdM94byRwfKl6dXFwLXLvxXsR'+
    'eYN2dYBxb28Ifcx8cm8le698eHIKcXqBfHpwF3jvxnYQcHqCcQBwb28Jd8t5byZws3sIc4V9eXNxFH3vx3QRfIB7b28McH6BfnV7fcN8byd3tHMHeYl5c3N1'+
    'cQVyc3NwBHTvyH4QcYF1b28NdoF+AnnCdW8nfbR+e3dyBHWOfHhzAHJ6gn11dnNwc37vyRF4dG9vD32BcwF1wnNvJ3u4fXlxAHB87+Z9cm9vI3OBdAJ9r351'+
    'c3NzdXNzdn6BfoR2byd3u3p+vXZ9fO+ncm9vJHuAfnIBc6V+end4fXx8g3MGcnp0AHKDe28mcHzYe594cQJ576d0b28kdX5+cgF5o3cGdXt8eXQLdYNxbyRw'+
    'fNl5g3qaewNx76dzb28lcn5+cgByfqB+dRl5gntvI3R92nt7gXt7m3ADd++mcG9vJneAfXAAcn6dfnUbdoNybyF13XZ+gHZ+m3cEfO+keG9vJXF0foF1AXJ3'+
    'm31wHHqDdW8edX3ffXJ7cHN7mn0EcnrvoX5xb28mcHyDcwJ6mnUddIN7bx104nUCcX6afXIEcHjvn3Vvbyl1fIF+cgFxfJlzHnuBe4BxAHFzc3NvFnB94n0D'+
    'dJt9cwV0fYJ5dHN575V7b28rcHN9gXABcHeYcx5xg3MAc3d1cHlvFHJ75HUDeZwHcnZxAXFx75R+cW9vLXB6gHUCdZh5H3eCcAR0bxNx5n1wAnB+mwBxdwh2'+
    'dQB875N3b28vdIB8AnF7l3cgd4B8bxp353gDcpt1eYAHdoBwAHBzc3d7fot9fO98b28wc4F3A3J+lXAgcHVyA3lvFXnocgN7mn58fgZ5gXMGcHN1d3Vzc3Nz'+
    'cwN57X5wAnV7b28rcHmAfQR0lHsncYB1bxNy6X1wAnabfnsFeYJ7FXvrfnMCdYB+b28tc317cgNyfZJ3KHV3bxJ163wDdX2bd3Z3d3d6hHlwE3Tqe3ECcH6A'+
    'eW9vLnB8fnEDcHyRdylybxFxfut8BHB9pn57eHERcXfmfnYEeYFyb28vcYB2BHB+kHcec3Z2c3Nxbxd57HwFdal8cBJzfeN5cAV6gH1vbzFxBnKQdBtzeoB4'+
    'e36Ce3JvFXvte3AEfal6cRJwfKt1d32vfXd3cwd1gHZvN3RvAXiPdBpyfntzAXl7foF+fYB4cG8Qc+99cgN7qnYScXyrcQByrH5ydXALem84cQFxbnGPexp3'+
    'cwZyeX2CfHJvDnLvgXwDeql9cBJwe6V8e3hwcXICfKF7foV6dW9Mc3JxcWx4j3MOcnd7e3t8ehB6gX52c28Mc++CcQJ2qH5yFXmDeZ14CXifenABcX2AdnNv'+
    'UnB6a36PeA17hXoQcnp9gnpzcG8Jcn3vgXADfKdzF3Z6dnAAfJx5CXGdfnQEgH5vVnBpdJB+cgyFfHATfIN+dG8JcX7vgARyfKR5dB17m35wCnWbfnIFd3dv'+
    'Vnp9cmdwfpB+cApxhXQTcnd3d3d3dnEAcnd0cnZ3cW8Ce++AcgV5o3Eee5l+d3AMeHyZcgRxdnt8dm9Ve4B2aHJ+kHcKd4V0HHF3hH5zcG9974B1BnqicR57'+
    'mHZwD3SYegRxfoJ1b1V1cWpweY9+cgdxeIZxHXF+hXlzbnrvgHoGdKB9d3Eed5d1EXB9l3gEc4J5b29VcpB9eXBwc3d5fYZ+eRN2d3NwA3h6d3Z7gX5+fXt8'+
    'fnAAcnd3c2h374F0BnyefHAgdJZ4E3OYcwNxfIB5cRRzd3Fxb289cHV6fI59i34Ud4F7cQJxdnNzc3WAc3EFc3t7eGh374J6BXOcfnt0IXCVdRV6l35wBHAW'+
    'fIF8b29BeJp7FnEKcm8EeO+DdQVzfppwJH2SfXMWd5h6G3KCfW9vQnF5fpd7byh874N9BniXfHt3JXmReXAXdpl2GnODc29vQ3B1eH6UeG8nc++FdAZ+k3x3'+
    'cyh2kXIYeoN3dZN+dBlzg3Bvb0ZwdnyDe3d5fol6cANwbyJz74V5BnuSeCtzjn13cRl+gXxyAX2UeRdyeYF+dm9vSnB1d3MDd4h7eXp7ent+gX13bx5374V+'+
    'dQV7knIse4xyHHB0dQN6lXgWc4J3b29UdZJ8cm8bcu+IeAR9j3x3cC1xfop8JHeWcxVwgnNvb1V1fpF2bxpzfu+JfHICeIx8dXExdop8JHWWeBZ2fIB2b29W'+
    'cn2Qdm8bd++LcwFyi3k1iyRxlnwXdYB8dXdzb29Vc3R5jH5vHX3vin5yAXyHenNyNnuKciR8lnAWdXx7fIF8c29vVnJ0eoB7fIZ7bx1874t+cgB7g3p3dnE5'+
    'd4pzJHOCe3d8kHMVcHt4AXd3gHRvb1t4hnxvHXzvjH50d4F+dT11inElfYF3AHuQcxZ3gHECd3xvb1twe4V8F3J2bwN47450AHBAfYh7JoJ2AnR9jRh3BHB1'+
    'e3Rvb1p7fXmCdxZzfn5wAHhwb3B974B0inxxDXJ6MnWIdCZ9gXEEfYwacQNwfH1vb1pwe3J2gXUUcHqAfHUBfHp3cW5yeO+LfHIJc3N4e4EzeodzJnaAegV1'+
    'i3cae3t4AXV6gHFvb1pwgHuBdhByen2DfnN6foJ+cg1yYHN974p+cARwdnt9hTNxh3MmeYB1BnyIfXMVdnEDe353cXR2enFwb29bfYJ9cA5wfoZ2hXt3d3h6'+
    'cgFye3t7dnB3gGF074t8c3V5fIl7NHyGcyZ+fgdwdnmEfncWcH1yA3ZxfHp3AHtxb29cfH1+gXkOc4Z4cH2Jfnp4foJ6c3d3YnnvmXQ0doR+cCd7eQp0foF+'+
    'chd5cgV0gH5yAHFvb150dX2BfHADcHd1BXeGdwB6k3djde+YcDRxhHYAcXglfngKcYF+chd5dAZ5gHUCdXNvb196gXtxAHB4fX5+gHhwAHB7h352lXRjee+W'+
    'fDZ8gnx1AHaAeSN0gH57cQhzgHxxFnB6dAdwdwJxd4B0b29edYN7foB9cHB6gHx3fKB5c2Jy75Z1NnJ+gHsCeoF0IneCeQl2GHRxCXBzAHCCd29vX3N0dXuB'+
    'eHABcqZ9c2F+75R+OHJ8cgKCfCJ3doF+LnV9gHuDem9vYnB4fX1wAXCodWB275R3Pn2CcyN1gXIsdYF6fIN7b29kdHQDdKhyYHd+75F+cD57gnYkeoB5LHx3'+
    'cQBygnx+b29rdqd5cmBxeO+Qdz95gnMkcn6AenYecntyCHECd4F4cnlvb2txqH5zYXWafHt7e3t83X1AcH6AeHAldYJ5cBx8gH4McYF9AHFvb2twqnp3dnt7'+
    'eXVwWnJ8lH55dAVwfNx0QXIocIN8cBlweYJ5cQtxeX1vb210snx0WnmRfXVwCHDbe2J3eHd1cwRyhHwYcXyFfHFvb28KcLR3WnZ+g3x1cwJzc3h9enUMeIV+'+
    '0n5wYnSDeQR6hHYWdX6FfXNwb29vCnC1d1pwd3t4chl7gHx3dXB60nNkdYN3A3WEeRV3h3tvb28McXy1e28OcHzQdWZ4g3gCcoR4FHOHc29vbw1xfrZxbw96'+
    'znlodH6CenABdYN4E3J+hnpvb28Oe7d2bw9zzXlqdIN8cAF8gnsQcXR3fod4b29vDHV8uHxvD3PMeWx7g3xwAHN9gnUOdox1b29vC3u6cW8OeMp+dW53g3p3'+
    'd3F4gX4KcHABeox6E3Jvb2V0frp+dW8NfMl7cW8Ad4V9cnV+gHUJe355fI18cQxzBH12cG9vYnN7vHZvDX7HfnZvAnB+hX5wcnNwCHWSfnICdXhzBHh7A3GB'+
    'd29vYXm9fG8OfsZ+cm8EeYZ6C3eRdXNwAXmEfoF9cANwgXdvb2F9vXFvDXKxeXZ+kXxwbwVzh3xyCXeQewNzeXNzc3AAc3Z0cAV8dnNvb2B2vn17endxbwl4'+
    'r3gCdJB+cG8HdYdxCXSQewN5cw55cAdxb29YfMJzdXl0cG8EcX6ufgNzj35ybwl1hXxwCXB+j3oDfnUCc3V4CHB4BHJ1eYB+enZvb1R3w3qDenRvAnGwA3mP'+
    'dm8Le4V+eAl1jnhwAnSBdXWBeXEOcn6Fcm9vU3bKfnVvAXiufgJ4j3twbwtzhn4KdYx7BHeDfndwEHBzfIN0BHBzc3Jvb0p2gH7KcW8AcH6teQJ5jnNvDnqG'+
    'dwqMeQR8g3gUcXt7e353AnB3foJ8dW9vSHB3dMp2enx5dHBscq19dXt6fox9dG8PcH6GfncIjHcDdIJ9gXMUdHl7fnsCeoZ9endyEnJ1b28xe9B8e3t7dmh1'+
    'vnpvEXJ+h3IHcnd3eoF7hXQDdYF8AIF+cAVwc3MBfYF9eXIBcHiDenF3i3x1cBB0eXNvby551n10Z3WmfpVybxJ0h3IKcHQBcnZ8gX5wBHeAewB+gQd7gHMA'+
    'c3Nzc3d5A3uAe4F+jn56dXAOcHl1b28rcHzZeWd1pXaUem8Ud4YRcXlycQZ+ewByfYB5FHZ2AHV+k3pwDHBxeXRvbyp123lneKRze5J+cm8Vdn6Dexx7ewF6'+
    'gHx1F3B3eX2RfnILeYByeW9vKnfcfHVwZXujcnmSdm8XcXqCextwgH4BcXB7ext0e5B+cQdwAHJ8fQNwb28ncH7feWN0o3V3knBvGXmBextyfn0CcHt2FnBw'+
    'BHJ8j3cDcnNxdnl0fnt0A3J1b28mcH3gcGN+onZzkXtvG3Z3dXZ0c3A3eXYFcpB+eHIAcnuCfngGfnNvbyVweOB0Y3uieXSRfG8ddoJ+eHEDcDB8cwZ6knMB'+
    'cXd2cAdzfnRvbyZyft54Y3F+onJzfpB7cW8benyDfHd3d3SAfXl1cCxzB3aQe3NwDnV2cHdvbyVy3nxkeaJ+cnuQfnBvHHB7i3k1dZB+cBJydwBxcG9vInnd'+
    'emR0o3h3kHtvIHN2dnV4fYV7eXdzMHiLenV4fYJ8chRweHdwb28gcH3cd2Wkcn6Pe28mcnZ5e3t7e36Be3MDd3NyAXJ1cABwdnAGcnEUc4F5dnl+hH1xA3SC'+
    'fnEVdHoAcXBvbx513HNkcH2jenqPfG8udXh0AneBfXoAcnyAfnx7dwNxen6AeXAacn6DfAV6gnsXcHF5b28ffdp8ZXe3dW8zcnMMcXl+fHZwHXJ3d3p7dQVw'+
    'fIJ4dBRwcAB5cm9vHnXZfnFlcat5fol8bzdwd4B5cARwfoB1LXB7gnx2E3OAegB0b28ffdd+cmd7qnl0inRvOHN7dgR3fXgwd3t+gH13cRVwb28fddZ+cmhy'+
    'fqpzi3Jvbwdze3QVdnpwb28efdR+cmp7qnaLc29RcHITeHdvb0h11HZre6pzeIpzb1Fxen1yEX57b29Je9J9bH2pfQB7inQQcG9Ac4F6dXUAc3V1CXSAfnJv'+
    'b0hz0X5ya3eqfACLdxB5eG87cnt9fYlwCHmBeW9vSXjPfXRrdaxyfIp3EHuAc285cH2LeAl5gnJvb0hwfc5za3GtdHuKdw9zgXlvOXOLdgqDc29vSX3ObHit'+
    'e3OKdw54foF9bzFwdXMDcoxxCoN1b29Jd85sfa1+fH2Jeg59g28wd4J4AnuLeAt+gntzd29vR3B7zWtwu30McHqEcW8tcX2EeXNzeYsMfYV4LHRyb28ZeIp9'+
    'wGt2u3cLcn2FeG8scHyVenAKfYYsd3lvbxpye4d+cHm/a3y6fnAJcXR+hXR2byx6l353cQdyh3ArcXMac29vAHZ+hn1xfb19a7t1B3F3eohzbytwdn2ZfnUG'+
    'd4d0LHJ1F3B3cG9vAXB3foV9vnpqcbl+dQh1inNvKXB4dJ15cgR9h3ktcxZ5fXdvbwRwd37Dd2u3fHUKfIl6byp8gHV+nnsCdIl1RHFvbwh1w3RrtXxzC3OK'+
    'd28qo3x2dX2JekF1fH1xb28JdX3AfHBrerN8cAxwinVvKXOxe0F3gHxvbwtwwHdscX6xeQ9+iXBvKHJ8sX1vb1F+v3RtcrB1EHmIem8pe7N4cG9vT3u/c258'+
    'rX51EXOIdW8oeLV+d29vTnu+eW91rXMSc4hwbyNwdnd5frh8cm9vTHm9fHBvcH6sE3uHeW8icnh9vnMfe3pwb28od71ybwF3rHcRc4h0bx5xeX59wXkfcHx+'+
    'cm9vJ3e8fW8CcH2scQ9yfId+bx51fsV3H3B8fnVvbyZ6vHpvA3J+q3YPeIh6bxtwc3zHfSBweIB5b28le7p+dW8FeKt6D3qIdW8acXp+yXh1IHJ5cW9vJLt5'+
    'bwZzq3sPd4hwbxpzzXpvb0e1fnl1cW8Jc6t6D3GHfG8bc818b29Gc7N+eHBvDHOrexB7hndvG3rOdW9vRXWxenJvD3GreBB7hnFvG9B5b29Ed69+dG8Sfqh7'+
    'dBF3hXtvHHvQeW9vQ3qufnBvE3qmeXETcHh+gX13cW8cc9F5b29CfK1+cm8UdqR8cRdwdnRvH3F60XRvb0Gud28VcaR6bzpweXfReW9vQa5zbxZ8pHFvOnzS'+
    'e29vQHGudm8WeaN9bztz0ntvb0BzrndvFnGjeG88etF7b29Ad65zbxd4onVvPHfSdW9vPnB+rX5wbxh5oXFvPHB80Xdvbz52rX51bxp9n3ZvPnXRd29vPnet'+
    'cm8bc51+c29Ae9Bzb28+c6x3bx17nHJvQXnPfm9vP3WrfG8ecZt3b0J4z3lvbz96q3NvH3iZfHBvQnLPd29vP3uqdW8hfJd+cW9Ees52b28/eqh+dW8icpZ8'+
    'cG9Fcpp9eXZzc3N1fatxb28/d6d8cW8klXxwb0eUfnt7e3ZyB3Nzead5b29Ad6dxbyR2lHlwb0dwkn53cA9xfKR9cm9vQHyme28ldJJ9dG9Jc5B+chN2foR5'+
    'nHpwb29AcKZ6cG8mj3x5dG9KcnqQdxV0g3oAfptxb29BdZt5iHxvKHuFfXdzc3Jzd3N0cG9Md4h6d3RzdHd2c3MXeIB+dgB1m3hvb0J8m3Z0d3mEe3JvKXd+'+
    'gHx1cm9XdX2Ee3YgdYB4AXx8mnAsc3JvbxJznXpwAHFzc3dzbyxwc29bcHd7e3t0I3FxAHV9cHyYei1zfnNvbxF5nnxvb29NcABwfpd+ci54gH1vbw9wn3tv'+
    'b29QcHN8lXgweYB0b28OdqB6b29vUXCVczF5e29vDnygfW9vb1J6lDJxfnZ8cG9vCnuhc29vb1J2lDN3gXNvbwp+oHdvb29UeYh+hXt5d3Ezc4F9dnFweXhv'+
    'bwV7nn53b29vVnN4e36CfHF8g3dwN3SGeG9vBXiWfYJ7e3l0b29vXHJ4eHAAcHV9fnQ5eIZyb28FdJZzb29vanBwOHB7hH53dm9vBnqWdW9vb281cHh9g3hv'+
    'bwdyl3Bvb29vOHqCdW9vB3aXc29vb2dwOnUDdYF5b28IeJF0dHl7eXRvb29oc4B9d3R4fH50MXyAc3VzcH6AfXBvbwh7kXNvb29ufIV3MHSBfoB7cHd5cW9v'+
    'CZJ1AHBvb29scoV2L3OEdW9vDHKAc3WQfH52b29vbH2DfC9wfIN5b28NdoAAdZB6cm9vb212gn14LnB8g3lvbw5xdAB5j3Vvb29vAHuAfHAudn6De29vEn6O'+
    'fG9vb28ydX2EeXdvbw94eHWPe29vb28wdoV7cG9vEX6RdW9vb28ucHmGdG9vEXGPd29vb28xfIZ7b28SdI50b29vbzF4h3NvbxF1j29vb28ydHt7foJ7c29v'+
    'EXB6fY57cG9vb28zcHd3dW9vFXB5jn53dG9vb29vb0pyfJF6b29vb29vSnqRfnNvb29vb29JcZB+d3Bvbz9wb29vbwlzkHVvb0Byfnl3cW9vb28Gc498b29B'+
    'dYJzb29vbweOe3Jvb0Fwc29vb28Kfot+cm9vb29vb1Bzi3lvb29vb29Rc4t9EXV4c3h7c29vb29vbzl1jHUOcn1+fIF9dW9vb29vbzp5iXt3d3EOdnAAc3Bv'+
    'b29vb289cnmEfnl2e315b29vb29vUnV7eHuCe3GDeG9vb29vb1Jyfn16en13eoRzb29vb29vUnB3gX19hnlxb29vb29vUnF4fol8eXZvb29vb29RcHZ4e4R8'+
    'dXt7dm9vb29vb1Vwdnd4dG9vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29v'+
    'b29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vb29vUHB3fIB2b29vb29vVnBzd3l+gHp2cG9vb29vb1Nzc3h5dHAAc3Fvb29vb29TcXmA'+
    'fnVvb29vb29ZdYJ3b29vD3BDdnFvb28BdXyDem9vFHFzd3d3d3dzcV9weYB9eHIRcnZyKnGAem9vb3Z+g3t7eHBvbw9wdXp+iHxAdnIZcHd+hHlxCnF4foR7'+
    'cg9xcAxwc3Nzdnd3d3d7fYF1b29sdH2De3JvbxJxeox5cz11gH5zF3eJenRzc3Nzc3V3eXyJfHt7eXMHdXuCfnt7e36Ce3t4e36NeHRzc3Nzc3N2d3d3d3d3'+
    'd3d1c3Jvb1d0g350b28PcHZ7e3yQfXdzcwdxJHF1d3d3d3h7e3t7fYN+e3p4e3t7e3t6e3t7dnN2d3d3ent7d32lfHt3d3d6fbN5b29WcoNxb28KcHR4e3l5'+
    'mX54cgJzeYF7end2c3NwGnJ775h8dG9vVn6CdW9vBnBzdnuydRNxdnp+7518eHRxb29QdoR6dG9fdnt6dgtwdHl7uHIRd++mfHt4d3RzAnV5dG9vO3J7gHxw'+
    'AXeHfnlxb1t5g3t2c3V1BHd7vHoQeO+zfnhzb284foJ7AHKKfnBvVXBzc3d9iX12c3V6vX11CHBzc3N1d3l877h+e3t5dm9vMoR5cYt6byNze3h2d3YEcXZ6'+
    'e3t2AHV6e3uDfHt6d3dwDXJ0eX3PeXEIcHzvxX13c3Bvby1whXZ1i3hwbxxzdnd7foV9cwBxdn6Efox+d3N2d3d5e3t7e3t7ftN9c3NwB3zvyX54c3IAcHJv'+
    'byRyc3N4hX4AeYt4bwJwend2BnFzcARyc3d3e3vvmH5xBXd+79h7e3d0cW9vFXR5i3EAe4p+anR7gXtzAXuCe3h3ent+g350dnzvnnxwBHB8799+enVvR3B8'+
    'gHx7e3h3d3RzdnYtfYR9hXgBdItwaHbvuHhxA3R97+J+cG9HcHV4e3d3d3d3d3d3dQ1wHnNzcgBxent6d3NzAnB6i3plcXZ977x9fu/kfHFvRX17e3t7e3t7'+
    'eHZyEXJ+e3RwJXBzdXh+jH5xYHN2eX3v7++1fHBvE3B4eXVxBHJ3dHMDcR91iX1yA3Nzdnd7e317d3d3eH6DfoJ5c3NzcQRxfHp0c3NzcwdxdXd5e3t+k3Zd'+
    'cnrv7++5fHBvFnFzdnVxAnF4fYJ7dnAHdHl3cBR4qX57eHmIeXNzdHd6fZl7cF16fu/v77V+d3NzcG8CcXN3d3Nzc3R3dnNxcHNzc3R3dXNzcwxwdXl8gX17'+
    'enyDfHEBchFwc3N50Xx2YHLv7++yend0cG8Bc3V3e36ye36Afnl3c3NwD3N9zHZhcHZ77+/vsX51ZXN1d3MBcnR3e3t7e37CfXl7e3t9hXt7eHd5yn15cV9z'+
    'd3rv7++yfXdwZXSDfu+xfXt4d3RxXXN2eXzv7++1fHBofO+wfXd1c1lxc3Nzc3Z3d3t97+/vunFkcnZ7e3t+76F9e3t7eXd3d3d3d3d3d3VWcHZ3e3vv7+/F'+
    'e1B5eXRwc3NzdXd3dQRwc3Z6fe+nfHdzc3BdcXV57+/vyn1xT3aJfXt7e++yfHdwVXBzdXl97+/vzn5xTnF777p9e3t7e3t4czNxd3d6fIB7endyEnN3eXvv'+
    '7+/VfXRxQHB6gnt5dHAEcnZ6fu+0fHA6dn6IfXUPde/v7958cD1weIR+dwZweXt7e3zvr3g5cXyLfnEOd+/v79R8e3t7e3h3dHNyQXF2enx7e3twDnNzc3Nz'+
    'dXh776V8eHA1dH6Ndg5xd3d3d3d2c3Nzc3IAc+/v78V+c2tzdn7vo3p0HnV+fHQNc3R4fY5+dRx47+/vxHFtcXrvpnt7eHd3dHIMd3t7e3t7eHd3e4J3CnSP'+
    'fHp3dHEdcnR57+/vwnZicXIFcXV4fO+wfXp2cwhxdXh3d3d3d3d7e3oLcHR4e3t7e3t7e3p3d3RzcBdyc3V3d3d7e3t+7+/vxnZbc3Z5fnyFe3d5e++6fXt3'+
    'd3Zzc3NxMXF0d3d3d3d3eHt77+/v0356cFtwdnl778x9e3p3dHIVcXN3eHt7e3t7e3h3d3d1c3IBdn7v7+/gfnZwXn3v0Xx6d3MJcXR3eXt97+/v74h+enZy'+
    'WnXv1n11AnN2eHvv7+/vk357d3NwVHJ+79h6en7v7+/vnH17eHd0cU5zeXt7fe/v7+/v74p+dBZydnNwAHB0d3VwAXF2e3t7fYJ8eHRwI3J5fe/v7+/v74t8'+
    'e3p1AXBzc3V3c3MFd4N9hHx8jHx5d3dzc3Iic3Nzc3Nzc3d3d3fv7+/v7++Lfnt5d3Sie3p3dXNzc3EFcXNzd3d2c3Nzc3MNc3N0d3nv7+/v7+/PfHt4d3Z3'+
    'eXt87+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+c=';
  let coast;
  function landCoverage(){
    if(coast)return coast;
    const a=new Uint8Array(COAST_W*COAST_H),digits='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let at=0,bits=0,value=0;
    for(const char of coastRuns){
      if(char==='=')break;
      value=(value<<6)|digits.indexOf(char);bits+=6;
      if(bits<8)continue;
      bits-=8;const op=(value>>>bits)&255;
      if(op<112){at+=op+1;}else if(op<127){a[at++]=op-111;}else{
        const end=at+(op-128)+1;a.fill(16,at,end);at=end;
      }
    }
    return (coast=a);
  }
  function earthPaint(c,w,h){
    const img=c.createImageData(w,h),d=img.data,coverage=landCoverage();
    const spanX=COAST_W/w,spanY=COAST_H/h;
    for(let y=0,i=0;y<h;y++){
      const v=y/(h-1),y0=y*spanY,y1=(y+1)*spanY,
        pole=Math.min(y,h-1-y),p=clamp((pole-1)/5,0,1),detail=p*p*(3-2*p);
      for(let x=0;x<w;x++,i+=4){
        const u=x/w,x0=x*spanX,x1=(x+1)*spanX;
        // Area-average fractional land cover, including lakes, into the
        // original 512×256 power-of-two texture. No nearest-neighbour coast
        // relocation or synthetic polygon boundaries at the seam.
        let area=0;
        for(let j=Math.floor(y0);j<Math.ceil(y1)&&j<COAST_H;j++){
          const dy=Math.min(y1,j+1)-Math.max(y0,j);
          for(let k=Math.floor(x0);k<Math.ceil(x1)&&k<COAST_W;k++){
            const dx=Math.min(x1,k+1)-Math.max(x0,k);
            area+=coverage[j*COAST_W+k]*dx*dy;
          }
        }
        const shore=area/(16*spanX*spanY),
          n=.5+detail*(noise(u,v,12,9,67)-.5),
          m=.5+detail*(noise(u,v,27,17,81)-.5),
          z=.5+detail*(noise(u,v,93,55,201)-.5);
        // Match the geography globe's restrained atlas art. Relief colour,
        // polar land tint and haze are decorative, never a weather/ice model.
        const ice=shore*clamp((Math.abs(.5-v)-.400-.026*(n-.5))*27,0,.88),
          clouds=detail*clamp((noise(u+n*.034,v,31,73,575)-.725)*.60,0,.14),
          ocean=[50+29*n+8*z,118+33*n+13*m,141+36*n+9*z],
          green=[146+24*n+12*z,170+22*n+13*m,109+19*n+8*z];
        for(let channel=0;channel<3;channel++){
          const paint=ocean[channel]+(green[channel]-ocean[channel])*shore;
          d[i+channel]=(paint+([245,241,224][channel]-paint)*ice)*(1-clouds)+242*clouds;
        }
        d[i+3]=255;
      }
    }
    c.putImageData(img,0,0);
  }
  // Renderer-neutral celestial apparatus. Callers own their scene, viewport,
  // controls and presented-frame receipt. Only the apparatus's assets are
  // disposed here; no renderer, camera, scene lights, or global handlers.
  function buildApparatus(T,parent,{makeCanvas,maxAnisotropy=1,lunarRelief=false,observerGuide=false}={}){
    if(!T||!parent?.isObject3D||typeof makeCanvas!=='function')return null;
    const assets=new Set();
    const keep=a=>{assets.add(a);return a;};
    const put=(p,x,a=0,b=0,c=0)=>{p.add(x);x.position.set(a,b,c);return x;};
    const group=(p,n,a=0,b=0,c=0)=>{const x=put(p,new T.Group(),a,b,c);x.name=n;return x;};
    const mesh=(p,j,m,a,b,c)=>put(p,new T.Mesh(j,m),a,b,c);
    function tex(w,h,paint,mapped=false){
      const doc=makeCanvas();doc.width=w;doc.height=h;
      paint(doc.getContext('2d'),w,h);
      const m=keep(new T.CanvasTexture(doc));m.colorSpace=T.SRGBColorSpace;
      if(mapped)m.wrapS=T.RepeatWrapping;
      m.generateMipmaps=mapped;m.minFilter=mapped?T.LinearMipmapLinearFilter:T.LinearFilter;
      m.anisotropy=Math.min(8,maxAnisotropy||1);return m;
    }
    const globeTex=tex(512,256,earthPaint,true),lunarTex=tex(512,256,(c,w,h)=>texturePaint(c,w,h,'lunar'),true),
      hotTex=tex(512,256,(c,w,h)=>texturePaint(c,w,h,'solar'),true);
    const localSun=lunarRelief===true?new T.Vector3(1,0,0):null;
    const relief=localSun?tex(512,256,lunarReliefPaint,true):null;
    if(relief)relief.colorSpace=T.NoColorSpace;
    const sphere=keep(new T.SphereGeometry(1,80,56)),moonIndex=sphere.index,moonPositions=sphere.attributes.position,
      moonIndexCount=moonIndex.count,moonPositionCount=moonPositions.count;
    const sunVector=new T.Vector3(1,0,0),raysVector=new T.Vector3(-1,0,0);
    const rawMoon=keep(new T.ShaderMaterial({
      uniforms:{sunDirection:{value:sunVector},albedo:{value:lunarTex},...(localSun?{localSunDirection:{value:localSun},craterSlope:{value:relief}}:{})},
      vertexShader:`
        varying vec2 moonUV;
        varying vec3 worldSurfaceNormal;${localSun?'\n        varying vec3 localSurfaceNormal;':''}
        void main(){
          moonUV=uv;${localSun?'\n          localSurfaceNormal=normal;':''}
          worldSurfaceNormal=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        uniform vec3 sunDirection;
        uniform sampler2D albedo;
        varying vec3 worldSurfaceNormal;
        varying vec2 moonUV;${localSun?'\n        varying vec3 localSurfaceNormal;\n        uniform vec3 localSunDirection;\n        uniform sampler2D craterSlope;':''}
        void main(){
          vec3 n=normalize(worldSurfaceNormal);
          float lambert=max(0.0,dot(n,normalize(sunDirection)));
          float direct=pow(lambert,0.58);${localSun?`\n          // Only a light-side texture modulation: the geometric terminator\n          // and its solved half-lit area are untouched.\n          if(lambert>0.0){\n            vec3 slopes=texture2D(craterSlope,moonUV).rgb;\n            if(slopes.b>0.0){\n              vec2 s=(slopes.rg*255.0-128.0)*(0.65/127.0);\n              vec3 base=normalize(localSurfaceNormal);\n              float a=moonUV.x*6.28318530718;\n              vec3 east=vec3(sin(a),0.0,cos(a));\n              vec3 north=normalize(cross(base,east));\n              vec3 detail=normalize(base-east*s.x-north*s.y);\n              float localLight=max(0.0,dot(detail,normalize(localSunDirection)));\n              float contrast=clamp(pow(localLight/max(lambert,0.001),0.58),0.76,1.24);\n              direct*=mix(1.0,contrast,smoothstep(0.025,0.22,lambert));\n            }\n          }`:''}
          vec3 al=texture2D(albedo,moonUV).rgb;
          vec3 dim=al*vec3(0.260,0.292,0.324)+vec3(0.014,0.025,0.037);
          vec3 sunlight=al*vec3(0.94,0.90,0.82)*direct;${localSun?`\n          // The existing lunar albedo's maria/highlands have a broad\n          // contrast around its mean linear luminance. Keep it in the\n          // direct-light term, never paint illumination into the texture.\n          float terrain=dot(al,vec3(0.2126,0.7152,0.0722));\n          float broadContrast=clamp(1.0+(terrain-0.46)*1.45,0.82,1.15);\n          sunlight*=mix(1.0,broadContrast,smoothstep(0.025,0.22,lambert));`:''}
          gl_FragColor=vec4(dim+sunlight,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    const earthPaintMat=keep(new T.MeshPhongMaterial({map:globeTex,shininess:24,specular:'#547d78'})),
      solarMat=keep(new T.MeshBasicMaterial({map:hotTex,color:'#fff5db',toneMapped:false}));
    function atmosphere(color,opacity,falloff){
      return keep(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,toneMapped:false,
        uniforms:{shade:{value:new T.Color(color)},opacityAmount:{value:opacity},falloff:{value:falloff}},
        vertexShader:`
        varying vec3 vn;
        void main(){
           vn=normalize(normalMatrix*normal);
           gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
        fragmentShader:`
        varying vec3 vn;
        uniform vec3 shade;
        uniform float opacityAmount;
        uniform float falloff;
        void main(){
          // Orthographic rays share one view direction, +Z toward the camera.
          float limb=pow(clamp(1.0-max(0.0,normalize(vn).z),0.0,1.0),falloff);
          gl_FragColor=vec4(shade,limb*opacityAmount);
          #include <colorspace_fragment>
        }`}));
    }
    const rig=group(parent,'moon-phase-instrument'),solar=group(rig,'sun-body',SUN),
      earth=group(rig,'earth-body'),moon=group(rig,'moon-body'), orbit=group(rig,'orbit-guide'),
      rays=group(rig,'parallel-rays');
    function world(p,n,r,m){
      const o=mesh(p,sphere,m);o.name=n;o.scale.setScalar(r);o.castShadow=false;o.receiveShadow=false;return o;
    }
    const moonBody=world(moon,'moon-surface',RADII.moon,rawMoon);
    const earthBody=world(earth,'earth-surface',RADII.earth,earthPaintMat);
    earthBody.rotation.y=-.35; // Art-facing globe, not a time-based spin.
    world(earth,'atmosphere-earth',RADII.earth*1.032,atmosphere('#8bd3d8',.315,2.9)).renderOrder=5;
    world(solar,'sun-surface',RADII.sun,solarMat);
    world(solar,'atmosphere-sun',RADII.sun*1.037,atmosphere('#ffd68a',.455,2.35)).renderOrder=4;
    const shell=keep(new T.MeshBasicMaterial({color:'#719399',transparent:true,opacity:.34,depthWrite:false}));
    const ring=mesh(orbit,keep(new T.TorusGeometry(R,.032,8,144)),shell);
    ring.rotation.x=-HALF;ring.name='orbital-radius-line';
    const markerMat=keep(new T.MeshBasicMaterial({color:'#638d93',transparent:true,opacity:.61,depthWrite:false})),
      pegGeometry=keep(new T.SphereGeometry(.065,14,9));
    for(let i=0;i<16;i++){
      const x=R*Math.cos(i*TAU/16),z=R*Math.sin(i*TAU/16);
      const knot=mesh(orbit,pegGeometry,markerMat,x,0,z);if(i%4===0)knot.scale.setScalar(1.85);
    }
    orbit.userData.radius=R;orbit.userData.worldPlane='XZ';
    // The angle is travel from the fixed sunward +X direction, not the
    // undirected angle between two rays. A restrained inner arc alongside
    // the unchanged orbital ring distinguishes a quarter, three quarters
    // and a full turn, including the coincident 0° and 360° positions.
    // Its tube and zero mark clear the actual lunar sphere at every phase.
    const angleGuide=group(rig,'orbital-angular-sweep'),sweepRadius=R-RADII.moon-.38,tubeRadius=.132,
      sweepInk=keep(new T.MeshBasicMaterial({color:'#477d81',depthWrite:false})),
      zeroMark=mesh(angleGuide,keep(new T.CylinderGeometry(.095,.095,.56,12)),sweepInk,sweepRadius-.25,0,0);
    zeroMark.rotation.z=HALF;zeroMark.name='orbital-angle-zero';
    // This is a measuring annotation, not matter that can eclipse the
    // celestial bodies. Draw it before their opaque surfaces, without
    // writing depth. Their real geometry and original labels always win.
    angleGuide.renderOrder=-2;
    const count=144,sides=8,capA=(count+1)*sides,capB=capA+1,
      sweepPos=new Float32Array((capB+1)*3),sweepIndex=new Uint16Array(count*sides*6+sides*6),
      strip=new Uint16Array(count*sides*6),sweepGeometry=keep(new T.BufferGeometry()),
      tubeRing=Array.from({length:sides},(_,k)=>[tubeRadius*Math.cos(k*TAU/sides),tubeRadius*Math.sin(k*TAU/sides)]);
    let si=0;
    for(let i=0;i<count;i++)for(let k=0;k<sides;k++){
      const a=i*sides+k,b=i*sides+(k+1)%sides,c=b+sides,d=a+sides;
      strip[si++]=a;strip[si++]=c;strip[si++]=b;strip[si++]=a;strip[si++]=d;strip[si++]=c;
    }
    sweepGeometry.setAttribute('position',new T.BufferAttribute(sweepPos,3).setUsage(T.DynamicDrawUsage));
    sweepGeometry.setIndex(new T.BufferAttribute(sweepIndex,1).setUsage(T.DynamicDrawUsage));
    sweepGeometry.boundingSphere=new T.Sphere(new T.Vector3(),sweepRadius+tubeRadius+.01);
    sweepGeometry.setDrawRange(0,0);
    const sweep=mesh(angleGuide,sweepGeometry,sweepInk);sweep.name='orbital-angle-current-arc';
    // Precompute the entire two-and-a-half-degree mesh once; each update
    // restores at most the last cropped ring and writes only the new exact
    // endpoint. Neither orbiting nor playing allocates a new geometry.
    const vertex=(i,x,y,z)=>{sweepPos[i*3]=x;sweepPos[i*3+1]=y;sweepPos[i*3+2]=z;};
    function writeRing(i,c,s){
      for(let k=0;k<sides;k++){
        const [x,y]=tubeRing[k],r=sweepRadius+x;
        vertex(i*sides+k,r*c,y,-r*s);
      }
    }
    function fullRing(i){const t=i*TAU/count;writeRing(i,Math.cos(t),Math.sin(t));}
    for(let i=0;i<=count;i++)fullRing(i);
    vertex(capA,sweepRadius,0,0);
    let sweepKey=null,lastCropped=0;
    function updateSweep(q){
      if(sweepKey===q.angleExact)return;
      sweepKey=q.angleExact;
      const theta=q.params.angle*PI/180,segments=Math.min(count,Math.max(1,Math.ceil(theta/TAU*count)));
      sweep.visible=q.angleExact!=='0';
      if(!sweep.visible){sweepGeometry.setDrawRange(0,0);return;}
      // The closing ring uses the same stable Core direction as the Moon,
      // even when the precise decimal angle is very close to a quadrant.
      if(lastCropped&&lastCropped!==segments)fullRing(lastCropped);
      const end=q.geometry.earthToMoon;
      writeRing(segments,end[0],-end[2]);lastCropped=segments;
      vertex(capB,sweepRadius*end[0],0,sweepRadius*end[2]);
      const bodyCount=segments*sides*6;sweepIndex.set(strip.subarray(0,bodyCount));
      let i=bodyCount;
      if(q.angleExact!=='360')for(let k=0;k<sides;k++){
        const next=(k+1)%sides,a=segments*sides+k,b=segments*sides+next;
        sweepIndex[i++]=capA;sweepIndex[i++]=k;sweepIndex[i++]=next;
        sweepIndex[i++]=capB;sweepIndex[i++]=b;sweepIndex[i++]=a;
      }
      sweepGeometry.setDrawRange(0,i);sweepGeometry.attributes.position.needsUpdate=true;sweepGeometry.index.needsUpdate=true;
    }
    const illumination=keep(new T.MeshBasicMaterial({color:'#d8a54f',transparent:true,opacity:.41,depthWrite:false})),
      point=keep(new T.MeshBasicMaterial({color:'#8a6224',transparent:true,opacity:.94,depthWrite:false}));
    const shaft=keep(new T.CylinderGeometry(.044,.044,1,10)),tip=keep(new T.ConeGeometry(.174,.68,15));
    // Direction symbols only: keep them outside the full lunar sweep.
    // Full length would put visible rays through the bodies, while stopping
    // them on a moving moon/earth would imply an eclipse shadow simulation.
    const guideStop=R+RADII.moon+.38;
    for(let i=0;i<5;i++){
      const z=(i-2)*3.29,g=group(rays,'sun-ray-'+i,0,.042,z);
      const rail=mesh(g,shaft,illumination,(beamStart+guideStop)*.5,0,0);rail.scale.y=beamStart-guideStop;rail.rotation.z=HALF;
      for(const x of [16.87,13.42]){
        const p=mesh(g,tip,point,x,0,0);p.rotation.z=HALF;p.name='ray-arrow-tip';
      }
      g.userData={direction:[-1,0,0],simulation:false};
    }
    // A dashed direction mark in the existing angular-guide layer, not
    // light or solid matter. Its endpoints clear the globe and zero mark,
    // and true celestial bodies paint over it even in foreshortened views.
    // Keep the shared donor unchanged unless its own host opts in.
    const sightMarks=[],sightAxis=new T.Vector3(),sightUp=new T.Vector3(0,1,0);
    if(observerGuide===true){
      const ink=keep(new T.MeshBasicMaterial({color:'#285da0',depthWrite:false})),
        dash=keep(new T.CylinderGeometry(.105,.105,.65,12)),head=keep(new T.ConeGeometry(.225,.66,16));
      function sightPart(name,geometry,r){
        const n=mesh(angleGuide,geometry,ink,0,0,0);
        n.name='earth-observer-direction-'+name;n.visible=false;
        n.userData={measurementGlyph:true,observerDirectionOnly:true,notLightRay:true};
        sightMarks.push({n,r});
      }
      for(let i=0;i<5;i++)sightPart('dash-'+i,dash,2.75+.98*i);
      sightPart('tip',head,7.72);
    }
    let last=null,dead=false;
    function update(q,o={}){
      const g=q?.geometry;
      if(dead||q?.ok!==true||g?.earthToMoon?.length!==3||g?.moonToSun?.length!==3)return false;
      if(last!==q){
        last=q;moon.position.fromArray(g.earthToMoon).multiplyScalar(R);
        updateSweep(q);
        if(sightMarks.length){
          sightAxis.fromArray(g.earthToMoon).normalize();
          for(const {n,r} of sightMarks){
            n.position.copy(sightAxis).multiplyScalar(r);
            n.quaternion.setFromUnitVectors(sightUp,sightAxis);
          }
        }
        // Ideal synchronous rotation, precisely the original +Z near side.
        moon.rotation.y=Math.atan2(-g.earthToMoon[0],-g.earthToMoon[2]);
      }
      // The illumination in the shader is a *world* direction. A shared
      // physical pedestal may rotate or scale the whole local model.
      rig.updateWorldMatrix(true,false);
      sunVector.fromArray(g.moonToSun).transformDirection(rig.matrixWorld);
      if(localSun)localSun.copy(sunVector).applyQuaternion(moonBody.getWorldQuaternion(new T.Quaternion()).invert()).normalize();
      raysVector.fromArray(g.rays??fixedLighting.map(x=>-x)).transformDirection(rig.matrixWorld);
      moonBody.userData={solarDirection:sunVector.toArray(),litSurfaceFraction:.5,observerIndependent:true};
      const qData={angle:q.params.angle,angleExact:q.angleExact,terrainIsIllustrative:true,distanceToScale:false,sizeToScale:false,
        ordinaryMoonPhases:true,noOcclusionSimulation:true,rayDirection:raysVector.toArray()};
      rig.userData=qData;
      earth.visible=o.showEarth!==false;
      angleGuide.visible=orbit.visible=o.showOrbit!==false;rays.visible=o.showRays!==false;
      for(const {n} of sightMarks)n.visible=earth.visible&&angleGuide.visible;
      return true;
    }
    function dispose(){
      if(dead)return;
      dead=true;rig.removeFromParent();assets.forEach(a=>a.dispose());assets.clear();rig.clear();
    }
    return Object.freeze({root:rig,update,dispose,actors:Object.freeze({earth,moon,sun:solar}),moonBody,sphere,rawMoon,
      moonIndex,moonPositions,moonIndexCount,moonPositionCount,angleGuide,orbit,rays,put,group,keep,tex});
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf1f4e9,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const saved=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 58% 36%,#fffaf0 1%,#f1f7ef 58%,#dfeeea 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.036,130);
    const omni=new T.DirectionalLight('#fff0cc',1.92);scene.add(omni);omni.position.set(42,0,0);omni.name='parallel-sunlight';
    omni.castShadow=false;scene.add(omni.target);
    scene.add(new T.HemisphereLight('#f3fff5','#c9dfdf',1.30));
    const apparatus=buildApparatus(T,scene,{makeCanvas:()=>root.document.createElement('canvas'),
      maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,lunarRelief:true,observerGuide:true});
    const {moonBody,sphere,rawMoon,moonIndex,moonPositions,moonIndexCount,moonPositionCount,
      angleGuide,orbit,rays,put,group,keep,tex}=apparatus,{earth,moon,sun:solar}=apparatus.actors;
    const badges=group(scene,'celestial-labels');
    const actors={earth,moon,sun:solar},labels={},maps={};
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    for(const id of Object.keys(actors)){
      const palette=tag[id];
      const map=tex(277,109,(c,w,h)=>{
        c.fillStyle=palette.ice;c.fillRect(1,1,w-2,h-2);
        c.strokeStyle=palette.tone;c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
        c.fillStyle=palette.tone;c.beginPath();c.arc(35,53,9,0,TAU);c.fill();
        c.font='700 67px '+font;c.textBaseline='middle';c.textAlign='center';c.fillText(palette.title,w*.56,h*.548,w*.71);
      });
      // Compact layout keeps both characters; remove only dot and padding.
      const compact=(text,w,h)=>tex(w,h,(c,w,h)=>{
        c.fillStyle=palette.ice;c.fillRect(1,1,w-2,h-2);
        c.strokeStyle=palette.tone;c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
        c.fillStyle=palette.tone;c.font='700 64px '+font;c.textBaseline='middle';c.textAlign='center';
        c.fillText(text,w*.5,h*.54,w*.84);
      });
      maps[id]={full:map,compact:compact(palette.title,192,104),
        mini:compact(id==='sun'?'日':palette.title[0],96,96)};
      const node=put(badges,new T.Sprite(keep(new T.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false}))));
      node.name='body-label-'+id;node.renderOrder=110;node.userData={id,title:palette.title};
      labels[id]=node;
    }
    let lastDock=null,width=1,height=1,dpr0=0,dead=false,last=null,lateral=['earth','moon','sun'];
    let freeFrame=null,panX=0,panY=0;
    const target=[5.45,0,0],reframe=new T.Vector3(),labelAt=new T.Vector3(),screen=new T.Vector3();
    function fit(o){
      // The fixed orbital view has no zoom controls. Fit it independently
      // and leave the teacher's free-camera pose intact for the return.
      const overview=o.view==='front'||o.view==='side',
        s=overview?defaults:(o.camera??{}),aspect=width/height,
        yaw=fin(s.azimuth,defaults.azimuth),pitch=fin(s.elevation,defaults.elevation);
      if(overview){
        // The reference view looks directly down onto the entire orbital
        // plane: a side-on view would completely hide a quarter moon.
        cam.position.set(target[0],52,0);cam.up.set(0,0,-1);
      }
      else{
        const p=O.pose({azimuth:yaw,elevation:pitch},target,52);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...target);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,
        bx=R*Math.hypot(m[0],m[8])+RADII.moon+.12,by=R*Math.hypot(m[1],m[9])+RADII.moon+.12,
        sunx=m[0]*SUN,suny=m[1]*SUN,orbitX=Math.max(bx,RADII.earth*1.035),orbitY=Math.max(by,RADII.earth*1.035);
      let L=Math.min(-orbitX,sunx-RADII.sun*1.037)+m[12],H=Math.max(orbitX,sunx+RADII.sun*1.037)+m[12],
        B=Math.min(-orbitY,suny-RADII.sun*1.037)+m[13],U=Math.max(orbitY,suny+RADII.sun*1.037)+m[13];
      // Keep the projection stable across phase changes and guide toggles.
      for(const x of [framingWest-.09,beamStart+.08])for(const y of [-.14,.22])for(const z of [-6.83,6.83]){
        const xx=m[0]*x+m[4]*y+m[8]*z+m[12],yy=m[1]*x+m[5]*y+m[9]*z+m[13];
        L=Math.min(L,xx);H=Math.max(H,xx);B=Math.min(B,yy);U=Math.max(U,yy);
      }
      const labelW=Math.min(width*.237,118),labelH=Math.min(height*.12,labelW*.391),
        top=width<500?14:22,bottom=labelH+23,
        h=Math.max(height*.62,height-top-bottom),w=Math.max(width*.88,width-(width<460?28:58)),
        zoom=clamp(fin(s.zoom,1),.75,2.6),
        required=Math.max((H-L)*height/(2*w),(U-B)*height/(2*h),5.6),
        safe=Math.max((H-L)*height/(2*Math.max(width*.93,width-10)),(U-B)*height/(2*(h+8)),5.3),
        D=s.allowCrop===true?required/zoom:Math.max(safe,required/zoom),
        reserveY=(bottom-top)/height;
      let x=(L+H)*.5,y=(B+U)*.5-(bottom-top)*D/height;
      if(!overview){
        if(s.allowCrop!==true||zoom<=1)panX=panY=0;
        else{
          const prev=freeFrame,anchor=o.zoomAnchor;
          if(prev&&prev.zoom!==zoom&&prev.width===width&&prev.height===height&&prev.yaw===yaw&&prev.pitch===pitch){
            // Orthographic scaling around the same visible ray. The fitted
            // scene center is above the viewport center to reserve the names.
            const ratio=prev.D/D,pointed=Array.isArray(anchor)&&anchor.length===2&&anchor.every(Number.isFinite);
            panX=ratio*panX+(1-ratio)*(pointed?anchor[0]:0);
            panY=ratio*panY+(1-ratio)*(pointed?anchor[1]-reserveY:0);
          }
          const reach=zoom-1;
          panX=clamp(panX,-reach,reach);panY=clamp(panY,-reach*(1-reserveY),reach*(1+reserveY));
          x-=panX*D*aspect;y-=panY*D;
        }
        freeFrame={width,height,yaw,pitch,zoom,D};
      }
      reframe.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);cam.position.add(reframe);
      cam.updateMatrixWorld(true);
      cam.top=D;cam.bottom=-D;cam.left=-D*aspect;cam.right=D*aspect;cam.updateProjectionMatrix();
      const scale=2*D/height,limit=width*.5-labelW*.5-9,space=labelW+7,
        bottomEdge=(D-(B-y))/scale,row=clamp(bottomEdge+labelH*.5+8,height*.55,height-labelH*.5-8);
      const visible=lateral.filter(id=>labels[id].visible).map(id=>{
        const shape=actors[id];screen.copy(shape.position).project(cam);
        return {id,x:screen.x*width*.5,y:(1-screen.y)*height*.5,moved:labels[id].userData.moved,
          r:RADII[id]*(id==='sun'?1.037:id==='earth'?1.032:1)/scale};
      });
      // Much like the object silhouette, caption assignment may change
      // order in a rear view. Hold identity through a genuine near-tie.
      // Three almost-aligned projections may cross the threshold one
      // frame apart. Reverse them together, without flashing the middle
      // name to one side and back as the outer pair changes order.
      const crop=s.allowCrop===true&&zoom>1;
      if(crop&&visible.length===3&&visible[0].x-visible[2].x>6.5&&
        visible[0].x>visible[1].x&&visible[1].x>visible[2].x)visible.reverse();
      for(let k=0;k<visible.length-1;k++)for(let j=0;j<visible.length-1;j++){
        if(visible[j].x>visible[j+1].x+6.5)
          [visible[j],visible[j+1]]=[visible[j+1],visible[j]];
      }
      lateral=visible.map(v=>v.id).concat(lateral.filter(id=>!labels[id].visible));
      const slots=visible.map(n=>clamp(n.x,-limit,limit));
      for(let i=1;i<slots.length;i++)slots[i]=Math.max(slots[i],slots[i-1]+space);
      if(slots.length&&slots.at(-1)>limit){
        slots[slots.length-1]=limit;
        for(let i=slots.length-2;i>=0;i--)slots[i]=Math.min(slots[i],slots[i+1]-space);
      }
      // Keep the default name rail until a zoomed-in sphere reaches it.
      // At a crop, place the same names in nearby clear space, never hide
      // a body or its name. A separate release margin damps tiny pinch jitter.
      const overlaps=(v,i)=>visible.some(b=>Math.hypot(
        Math.max(0,Math.abs(b.x-slots[i])-labelW/2),
        Math.max(0,Math.abs(b.y-row)-labelH/2))<b.r+(v.moved?6:2));
      for(let i=0;i<visible.length;i++)visible[i].moved=crop&&overlaps(visible[i],i);
      const rail=visible.map((v,i)=>({x:slots[i],y:row,w:labelW,h:labelH}));
      const needs=visible.some(b=>b.moved);
      const near=needs&&lastDock&&lastDock.width===width&&lastDock.height===height&&
        visible.length===lastDock.anchors.length&&visible.every((v,i)=>{
          const b=lastDock.anchors[i];
          return b.id===v.id&&b.moved===v.moved&&Math.hypot(b.x-v.x,b.y-v.y,b.r-v.r)<Math.min(width,height)*.12;
        });
      const still=near&&visible.every((v,i)=>{const b=lastDock.anchors[i];return b.x===v.x&&b.y===v.y&&b.r===v.r;});
      function place(compact,mini=24){
        const layouts=[];
        for(let i=0;i<visible.length;i++){
          const v=visible[i],prior=near&&lastDock.layout[i];
          const options=[],sizes=[[labelW,labelH,0],[Math.min(labelW,46),Math.min(labelH,25),1]];
          if(compact)sizes.push([mini,mini,2]);
          for(const [w,h,short] of sizes){
            const l=width/2-w/2-8,top=h/2+8,base=height-top;
            const xs=[slots[i],clamp(v.x,-l,l)];
            if(prior)xs.push(clamp(prior.x,-l,l));
            for(let j=0;j<=36;j++)xs.push(-l+2*l*j/36);
            for(const x of xs){
              const gaps=[];
              for(const body of visible){
                const d=Math.max(0,Math.abs(x-body.x)-w/2),r=body.r+4;
                if(d>=r)continue;
                const span=Math.sqrt(r*r-d*d)+h/2;
                gaps.push([body.y-span,body.y+span]);
              }
              const px=clamp(v.x,-l,l),py=clamp(v.y,top,base);
              const y0=v.moved?clamp((py+.15*row+(prior?2*prior.y:0))/(prior?3.15:1.15),top,base):row;
              let above=y0,below=y0;
              for(let j=0;j<gaps.length;j++)for(const [a,b] of gaps){
                if(above>a&&above<b)above=a;
                if(below>a&&below<b)below=b;
              }
              for(const y of above===below?[above]:[above,below]){
                if(y<top||y>base)continue;
                const shift=(x-slots[i])**2+(y-row)**2,dist=(x-px)**2+(y-py)**2;
                let cost=(v.moved ? .15*shift+dist : shift)+(short>1?width**2*3:short?labelW**2*.29:0);
                if(v.moved){
                  if(v.id==='moon')cost+=2*dist;
                  const edge=Math.hypot(x-v.x,y-v.y)-v.r;
                  for(const b of visible)if(b!==v)cost+=4*Math.max(0,edge+b.r-Math.hypot(x-b.x,y-b.y))**2;
                }
                if(prior)cost+=2*((x-prior.x)**2+(y-prior.y)**2)+(prior.short!==short?labelW**2*.3:0);
                options.push({x,y,w,h,short,cost});
              }
            }
          }
          // A left-to-right minimum-cost chain keeps the anchors ordered
          // and reserves a real gutter between neighboring names.
          const prev=layouts.at(-1);
          if(prev){
            options.sort((a,b)=>(a.x-a.w/2)-(b.x-b.w/2));
            let k=0,best=null;
            for(const p of options){
              while(k<prev.length&&prev[k].x+prev[k].w/2+5<=p.x-p.w/2){
                if(!best||prev[k].cost<best.cost)best=prev[k];
                k++;
              }
              p.back=best;p.cost+=best?best.cost:Infinity;
            }
          }
          const list=options.filter(p=>Number.isFinite(p.cost));
          if(!list.length)return null;
          layouts.push(list.sort((a,b)=>(a.x+a.w/2)-(b.x+b.w/2)));
        }
        const result=[];
        for(let p=layouts.at(-1).reduce((a,b)=>a.cost<b.cost?a:b);p;p=p.back)result.unshift(p);
        return result;
      }
      const chosen=!needs?rail:still?lastDock.layout:place(false)||place(true)||place(true,20)||rail;
      lastDock=needs?{width,height,anchors:visible,layout:chosen}:null;
      visible.forEach(({id,moved},i)=>{
        const n=labels[id],entry=chosen[i];
        n.userData.moved=moved;n.material.map=entry.short>1?maps[id].mini:entry.short?maps[id].compact:maps[id].full;
        labelAt.set(entry.x*scale,D-entry.y*scale,-9).applyMatrix4(cam.matrixWorld);
        n.position.copy(labelAt);n.scale.set(entry.w*scale,entry.h*scale,1);
      });
    }

    // Use the image the teacher has actually seen, not an overdue resize or
    // a restored context which has not drawn the lunar disk yet.
    let presented=null;
    function viewport(){
      const r=canvas.getBoundingClientRect?.();
      if(!r||![r.left,r.top,r.width,r.height].every(Number.isFinite)||r.width<=1||r.height<=1||
        !(canvas.clientWidth>1&&canvas.clientHeight>1&&Math.abs(r.width-width)<1&&Math.abs(r.height-height)<1))return null;
      const {left,top,width:w,height:h}=r;
      return {left,top,width:w,height:h,pageX:left+(root.scrollX??0),pageY:top+(root.scrollY??0)};
    }
    // Scrolling the document moves the same rendered canvas. A new grip
    // can start there, but a held grip must keep its original client box.
    const sameSurface=(a,b)=>a&&b&&a.pageX===b.pageX&&a.pageY===b.pageY&&a.width===b.width&&a.height===b.height;
    const sameBox=(a,b)=>sameSurface(a,b)&&a.left===b.left&&a.top===b.top;
    // The general scene counter can stay positive when only the Moon is
    // omitted. For a physical Moon grip, observe this exact mesh's one
    // normal submission in the bundled Three renderer, not a later frame.
    function watchMoon(gl,before){
      const info=renderer.info,index=moonIndex,pos=moonPositions,count=moonIndexCount,
        expected=moonBody.matrixWorld.clone(),eyeWorld=cam.matrixWorld.clone(),eyeProjection=cam.projectionMatrix.clone(),
        undo=[],direct=[];
      let good=true,sceneGood=true,submitted=null,sceneFrame=null,complete=false,world=null;
      function witness(o,key,observe,restores=undo){
        const old=Object.getOwnPropertyDescriptor(o,key),original=o[key];
        if(typeof original!=='function'||old&&!Object.hasOwn(old,'value'))return false;
        const wrap=function(...args){try{observe(this,args);}catch(_){good=false;}return original.apply(this,args);};
        const desc=old?{...old,value:wrap}:{value:wrap,writable:true,configurable:true,enumerable:false};
        try{Object.defineProperty(o,key,desc);}catch(_){return false;}
        restores.push(()=>{
          const now=Object.getOwnPropertyDescriptor(o,key);
          if(!now||now.value!==wrap||now.writable!==desc.writable||now.configurable!==desc.configurable||now.enumerable!==desc.enumerable)return false;
          try{if(old)Object.defineProperty(o,key,old);else delete o[key];}catch(_){return false;}
          return o[key]===original;
        });
        return o[key]===wrap;
      }
      const original=()=>moonBody.geometry===sphere&&sphere.index===index&&index.count===count&&sphere.attributes.position===pos&&pos.count===moonPositionCount&&
        moonBody.material===rawMoon&&rawMoon.visible&&rawMoon.colorWrite&&rawMoon.depthTest&&rawMoon.depthWrite&&
        !rawMoon.transparent&&!rawMoon.wireframe&&sphere.drawRange.start===0&&sphere.drawRange.count>=count&&
        moonBody.matrixWorld.equals(expected)&&scene.getObjectById(moonBody.id)===moonBody&&
        (()=>{for(let o=moonBody;o;o=o.parent)if(!o.visible)return false;return true;})();
      const matches=(self,args)=>self===moonBody&&args[0]===renderer&&args[1]===scene&&args[2]===cam&&
        args[3]===sphere&&args[4]===rawMoon&&(!args[5]||args[5].start===0&&args[5].count>=count)&&
        original()&&renderer.info===info&&renderer.getContext?.()===gl&&eyeWorld.equals(cam.matrixWorld)&&eyeProjection.equals(cam.projectionMatrix)&&renderer.getRenderTarget?.()===null;
      const surface=()=>{
        const mask=gl.getParameter(gl.COLOR_WRITEMASK),v=gl.getParameter(gl.VIEWPORT);
        return gl.canvas===canvas&&gl.isContextLost?.()===false&&mask?.length===4&&mask.every(Boolean)&&gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&
          gl.getParameter(gl.SCISSOR_TEST)===false&&v?.length===4&&v[0]===0&&v[1]===0&&
          v[2]===gl.drawingBufferWidth&&v[3]===gl.drawingBufferHeight;
      };
      try{
        good=good&&witness(scene,'onAfterRender',(self,args)=>{
          if(self!==scene||args[0]!==renderer||args[1]!==scene||args[2]!==cam||sceneFrame!==null){good=false;sceneGood=false;}
          else sceneFrame=info.render.frame;
        });
        good=good&&witness(moonBody,'onBeforeRender',(self,args)=>{
          if(!good||direct.length||submitted!==null||complete||!matches(self,args)){good=false;return;}
          world=moonBody.matrixWorld.clone();const frame=info.render.frame;
          good=witness(info,'update',(counter,[n,mode,instances])=>{
            if(counter!==info||submitted!==null||frame!==info.render.frame||mode!==gl.TRIANGLES||n!==count||
              instances!==1||!matches(self,args)||!world.equals(moonBody.matrixWorld)||!surface())good=false;
            else submitted=frame;
          },direct);
        });
        good=good&&witness(moonBody,'onAfterRender',(self,args)=>{
          const restore=direct.pop();
          if(complete||!restore?.()||submitted!==info.render.frame||!matches(self,args))good=false;
          else complete=true;
        });
      }catch(_){good=false;}
      return ()=>{
        if(direct.length)good=false;
        let restored=true;
        for(const restore of direct.reverse())if(!restore()){good=false;restored=false;}
        for(const restore of undo.reverse())if(!restore()){good=false;restored=false;}
        const moon=good&&complete&&submitted===sceneFrame&&sceneFrame===info?.render?.frame&&original()&&
          eyeWorld.equals(cam.matrixWorld)&&eyeProjection.equals(cam.projectionMatrix);
        // A whole-scene receipt is separate from the lunar grip. A cropped
        // Moon can be legitimately omitted by Three's real view frustum.
        let frame=false;
        try{frame=restored&&sceneGood&&Number.isFinite(before)&&sceneFrame===before+1&&
          sceneFrame===info?.render?.frame&&renderer.info===info&&renderer.domElement===canvas&&
          renderer.getContext?.()===gl&&renderer.getRenderTarget?.()===null&&surface()&&
          gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&
          canvas.width>1&&canvas.height>1&&eyeWorld.equals(cam.matrixWorld)&&eyeProjection.equals(cam.projectionMatrix)&&!!viewport();}catch(_){}
        return {frame,moon};
      };
    }
    function capture(q,view,prev,count,gl){
      const r=viewport(),n=renderer.info?.render;
      if(!r||!gl||gl!==renderer.getContext?.()||gl.canvas!==canvas||gl.isContextLost?.()!==false||
        !Number.isFinite(count)||!(n?.frame>count)||!(n.triangles>0))return;
      const s=prev&&prev.view===view&&prev.gl===gl&&sameSurface(prev.r,r)&&prev.pose.equals(cam.matrixWorld)&&prev.lens.equals(cam.projectionMatrix)?
        prev:{r,view,gl,pose:cam.matrixWorld.clone(),lens:cam.projectionMatrix.clone(),camera:cam.clone()};
      s.q=q;presented=s;
    }
    function grabMoon(q,x,y){
      const s=presented,down=viewport();
      if(!s||s.q!==q||!sameSurface(s.r,down))return null;
      const inBand=p=>{const r=Math.hypot(p.x,p.z);return r>=R*.40&&r<=R*1.78;};
      const heading=p=>Math.atan2(-p.z,p.x)*180/PI;
      let offset=null;
      const pick=new T.Raycaster(),point=new T.Vector3(),map=(x,y)=>{
        const r=viewport();
        if(dead||s!==presented||!sameBox(down,r)||s.gl!==renderer.getContext?.()||s.gl.isContextLost?.()!==false||
          !s.pose.equals(cam.matrixWorld)||!s.lens.equals(cam.projectionMatrix)||![x,y].every(Number.isFinite)||
          x<r.left||y<r.top||x>r.left+r.width||y>r.top+r.height)return null;
        pick.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},s.camera);
        const {origin,direction}=pick.ray;
        // Close to an edge-on orbit the inverse projection is not stable.
        // In that view the sky remains an orbit control, never a guessed phase.
        if(Math.abs(direction.y)<.26)return null;
        const t=-origin.y/direction.y;if(!(t>0))return null;
        pick.ray.at(t,point);
        if(!inBand(point))return null;
        if(offset){point.sub(offset);if(!inBand(point))return null;}
        return heading(point);
      };
      if(map(x,y)===null)return null;
      const painted=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;
        return o.parent!==angleGuide&&o.material?.visible!==false&&(o.isSprite&&o.material.depthTest===false||o.isMesh&&!o.material.transparent);};
      const hit=pick.intersectObject(scene,true).find(h=>painted(h.object));
      if(hit?.object!==moonBody)return null;
      // With a fixed orthographic camera the projection onto the orbit
      // plane is affine. Keep the grip displacement from the original
      // lunar centre, even as later previews move the sphere.
      const center=moonBody.getWorldPosition(new T.Vector3());
      offset=point.clone().sub(center);
      return {angle:heading(center),map};
    }
    const frameFrustum=new T.Frustum(),frameMatrix=new T.Matrix4();
    function render(o={}){
      const q=o.solution??o.snapshot,g=q?.geometry;
      const prior=presented;presented=null;
      if(dead||q?.ok!==true||g?.earthToMoon?.length!==3||g?.moonToSun?.length!==3)return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,dpr=Math.min(root.devicePixelRatio||1,w>=860?1.45:1.65);
      if(w!==width||h!==height||dpr!==dpr0){width=w;height=h;dpr0=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
      if(!apparatus.update(q,o))return false;
      if(last!==q){last=q;scene.userData={...apparatus.root.userData};}
      labels.earth.visible=o.showEarth!==false;
      fit(o);scene.updateMatrixWorld(true);
      frameFrustum.setFromProjectionMatrix(frameMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      const moonInFrame=!moonBody.frustumCulled||frameFrustum.intersectsObject(moonBody),
        before=renderer.info?.render?.frame,gl=renderer.getContext?.(),done=watchMoon(gl,before);
      let witnessed;
      try{renderer.render(scene,cam);}finally{witnessed=done();}
      if(witnessed.moon)capture(q,o.view,prior,before,gl);
      if(last!==q||scene.userData.angleExact!==q.angleExact||!witnessed.frame||moonInFrame&&!witnessed.moon)return false;
      if(Number.isFinite(renderer.info?.render?.triangles)&&renderer.info.render.triangles>0)return true;
      // Only a genuinely empty cropped view can have no triangle to submit.
      let expected=false;
      scene.traverseVisible(o=>{
        if(expected||o.material?.visible===false)return;
        if(o.isSprite&&(!o.frustumCulled||frameFrustum.intersectsSprite(o)))expected=true;
        else if(o.isMesh&&o.geometry?.drawRange?.count!==0&&
           (!o.frustumCulled||frameFrustum.intersectsObject(o)))expected=true;
      });
      return !expected;
    }
    function destroy(){
      if(dead)return;
      dead=true;apparatus.dispose();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=saved??'';
    }
    return Object.freeze({render,destroy,grabMoon});
  }
  return Object.freeze({create,buildApparatus,orbitRadius:R,radii:RADII,defaults,shadeValue});
});
