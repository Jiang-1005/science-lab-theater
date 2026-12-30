/* Ideal equinox day/night geometry, not a geographic boundary map.
 * The globe and true city pins depend on Core; the view and visibility
 * depend only on the camera. No renderer brightness supplies a clock. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.EarthRotationStage=api;
})(globalThis,(root)=>{
  'use strict';
  const R=4.38,SX=12.72,SR=1.95,PI=Math.PI,TAU=PI*2,HALF=PI*.5;
  const STUD_RADIUS=.219,STUD_SEAT=.005,STUD_DEPTH=.012,STUD_CLEARANCE=.88;
  const defaults=Object.freeze({azimuth:35,elevation:24,zoom:1});
  const fixed=Object.freeze({azimuth:58,elevation:26});
  const finite=(x,b)=>Number.isFinite(x)?x:b,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const palette={
    a:{label:'A',light:'#f9e9d1',accent:'#9b542e',body:'#c68a55'},
    b:{label:'B',light:'#ede9f4',accent:'#63527d',body:'#8f79a6'}
  };
  const frontText={front:'当前可见',nearby:'近邻测点',back:'位于背面',limb:'视角边缘',offscreen:'超出画面'};
  // A camera-side note and the signed solar altitude describe different things.
  // Keep the visible note concise; retain its full original meaning in the card data.
  const compactSide={front:'可见',nearby:'近邻',back:'背面',limb:'边缘',offscreen:'画外'};
  function solarInk(angle){
    if(!Number.isFinite(angle))return '—';
    if(Math.abs(angle)>0&&Math.abs(angle)<.05)return angle>0?'略高于0°':'略低于0°';
    return (angle>0?'+':'')+angle.toFixed(1)+'°';
  }
  function jitter(x,y,s){
    const v=Math.imul(x+s,0x45d9f3b)^Math.imul(y+s,0x7f4a7c15),z=Math.imul(v^(v>>>14),0x119de1f3);
    return ((z^(z>>>15))>>>0)/4294967296;
  }
  function noise(u,v,a,b,s){
    const U=u*a,V=v*b,x=Math.floor(U),y=Math.floor(V),l=(U-x)**2*(3-2*(U-x)),
      m=(V-y)**2*(3-2*(V-y)),i=((x%a)+a)%a,j=(i+1)%a;
    const p=jitter(i,y,s),q=jitter(j,y,s),r=jitter(i,y+1,s),z=jitter(j,y+1,s);
    return (p+(q-p)*l)*(1-m)+(r+(z-r)*l)*m;
  }
  // Natural Earth 1:110m physical land v4.1.0 minus lakes v5.0.0 (public domain).
  // https://www.naturalearthdata.com/downloads/110m-physical-vectors/
  // Offline WGS84 coverage of 4×4 subpixel samples per texel (no country boundaries).
  // Radius follows the original globe. -180° is its UV seam; 0° faces local +X, east faces -Z.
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
  function atlas(c,w,h,sun=false){
    const img=c.createImageData(w,h),d=img.data,coverage=sun?null:landCoverage();
    for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i+=4){
      const u=k/w,v=j/(h-1),n=noise(u,v,12,9,67),m=noise(u,v,27,17,81),z=noise(u,v,93,55,201);
      if(sun){
        const swirl=.50+.50*Math.sin(n*14+m*17+z*4+v*13);
        d[i]=245+z*10;d[i+1]=136+64*n+24*swirl+13*z;d[i+2]=54+55*n+28*swirl+14*z;
      }else{
        let relief=n,shade=m,grain=z,haze=noise(u+n*.034,v,31,73,575);
        if(v<.10){
          // The Arctic ocean's illustrative shading must not turn into
          // meridian-like spokes when the geographic grid is switched off.
          // Sample decorative noise on the spherical northern cap, then
          // smoothly join the original palette and texture. The real land/
          // lake coverage is not resampled, moved or otherwise altered.
          const r=Math.sin(PI*v),angle=TAU*u,pu=.13+r*Math.cos(angle)/TAU,pv=.49+r*Math.sin(angle)/PI,
            a=clamp((v-.04)/.06,0,1),mix=1-a*a*(3-2*a),
            rn=noise(pu,pv,12,9,67),rm=noise(pu,pv,27,17,81),rz=noise(pu,pv,93,55,201),
            rh=noise(pu+rn*.034,pv,31,73,575);
          relief+=(rn-relief)*mix;shade+=(rm-shade)*mix;grain+=(rz-grain)*mix;haze+=(rh-haze)*mix;
        }
        const shore=coverage[j*COAST_W+k]/16,
          // Decorative land relief colour only: no simulated weather, sea ice or dated snow cover.
          ice=shore*clamp((Math.abs(.5-v)-.400-.026*(relief-.5))*27,0,.88),
          clouds=clamp((haze-.725)*.60,0,.14),
          ocean=[50+29*relief+8*grain,118+33*relief+13*shade,141+36*relief+9*grain],
          green=[146+24*relief+12*grain,170+22*relief+13*shade,109+19*relief+8*grain];
        for(let ix=0;ix<3;ix++){
          const paint=ocean[ix]+(green[ix]-ocean[ix])*shore;
          d[i+ix]=(paint+([245,241,224][ix]-paint)*ice)*(1-clouds)+242*clouds;
        }
      }
      d[i+3]=255;
    }
    // Only the schematic solar texture needs a longitude-independent pole.
    // The 96×64 sphere's first fan spans two of this texture's rows:
    // identical points must not acquire different colours through their UVs.
    // Keep each row's original mean and fade back into the existing detail.
    if(sun){
      for(let j=0;j<h;j++){
        const edge=Math.min(j,h-1-j);
        if(edge>=6)continue;
        const amount=clamp((edge-2)/4,0,1),detail=amount*amount*(3-2*amount),mean=[0,0,0];
        for(let k=0;k<w;k++)for(let q=0;q<3;q++)mean[q]+=d[(j*w+k)*4+q]/w;
        for(let k=0;k<w;k++)for(let q=0;q<3;q++){
          const i=(j*w+k)*4+q;
          d[i]=mean[q]+detail*(d[i]-mean[q]);
        }
      }
    }
    c.putImageData(img,0,0);
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xeaf5ee,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const old=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 52% 36%,#fffdf1 0%,#eef7ed 62%,#dceeea 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.07,139),own=new Set();
    const keep=a=>{own.add(a);return a;};
    const add=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,n,x=0,y=0,z=0)=>{const o=add(p,new T.Group(),x,y,z);o.name=n;return o;};
    const mesh=(p,g,m,x,y,z)=>add(p,new T.Mesh(g,m),x,y,z);
    const flat=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const matte=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:28,specular:'#9cc1bc',...o}));
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function write(c,s,x,y,h,fill,max,face=font){
      c.font='700 '+h+'px '+face;c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;c.fillText(s,x,y,max);
    }
    function image(w,h,draw,isSurface=false){
      const a=root.document.createElement('canvas');a.width=w;a.height=h;
      if(draw)draw(a.getContext('2d'),w,h);
      const tex=keep(new T.CanvasTexture(a));
      tex.colorSpace=T.SRGBColorSpace;
      tex.generateMipmaps=isSurface;tex.minFilter=isSurface?T.LinearMipmapLinearFilter:T.LinearFilter;
      if(isSurface)tex.wrapS=T.RepeatWrapping;
      tex.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return tex;
    }
    function earthAtlas(){
      const t=image(COAST_W,COAST_H,(c,w,h)=>atlas(c,w,h),true);
      // r160 legacy WebGL1 repeats+mipmaps only power-of-two textures; do not
      // let its uploader silently shrink the shoreline back to 512 × 256.
      if(renderer.capabilities?.isWebGL2===false){
        const pot=root.document.createElement('canvas');pot.width=1024;pot.height=512;
        const ctx=pot.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.drawImage(t.image,0,0,pot.width,pot.height);
        t.image=pot;t.needsUpdate=true;
      }
      return t;
    }
    const worldMap=earthAtlas(),solarMap=image(256,128,(c,w,h)=>atlas(c,w,h,true),true),
      globeGeo=keep(new T.SphereGeometry(1,96,64)),layer=keep(new T.PlaneGeometry());
    const sunward=new T.Vector3(1,0,0),pole=new T.Vector3(0,1,0),
      east=new T.Vector3(),north=new T.Vector3(),radial=new T.Vector3(),siteBasis=new T.Matrix4();
    const earthMat=keep(new T.ShaderMaterial({
      uniforms:{sunDirection:{value:sunward},atlasMap:{value:worldMap}},
      vertexShader:`
        varying vec2 vAtlasUV;
        varying vec3 worldNormalFixed;
        void main(){
          vAtlasUV=uv;
          worldNormalFixed=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        uniform vec3 sunDirection;
        uniform sampler2D atlasMap;
        varying vec2 vAtlasUV;
        varying vec3 worldNormalFixed;
        void main(){
          float sunlight=dot(normalize(worldNormalFixed),normalize(sunDirection));
          float day=smoothstep(-0.004,0.004,sunlight);
          float strength=pow(max(0.0,sunlight),0.58);
          vec3 surfaceColor=texture2D(atlasMap,vAtlasUV).rgb;
          vec3 night=surfaceColor*vec3(0.29,0.38,0.51)+vec3(0.018,0.039,0.050);
          vec3 lit=surfaceColor*(0.95+0.19*strength)+vec3(0.035,0.054,0.043);
          gl_FragColor=vec4(mix(night,lit,day),1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    const air=keep(new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.FrontSide,
      vertexShader:`
        varying vec3 vn;
        void main(){
          vn=normalize(normalMatrix*normal);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
      fragmentShader:`
        varying vec3 vn;
        void main(){
          float limb=pow(clamp(1.0-max(normalize(vn).z,0.0),0.0,1.0),2.7);
          gl_FragColor=vec4(0.36,0.76,0.78,limb*0.23);
          #include <colorspace_fragment>
        }`
    }));
    const lamp=flat('#fffae3',{map:solarMap,transparent:true,depthWrite:false}),ringInk=flat('#d79d4a',{transparent:true,opacity:.22,depthWrite:false});
    const rayMat=flat('#d2a454',{transparent:true,opacity:.59,depthWrite:false}),
      arrowMat=flat('#bb8736',{transparent:true,opacity:.75,depthWrite:false});
    const ring=keep(new T.TorusGeometry(1,.016,8,80)),cyl=keep(new T.CylinderGeometry(.040,.040,1,12)),
      point=keep(new T.ConeGeometry(.158,.49,17));
    const stage=group(scene,'earth-rotation-instrument'),earth=group(stage,'earth-world'),spin=group(earth,'earth-globe-spin'),
      grid=group(spin,'earth-geographic-grid'),ends=group(earth,'axis-exterior'),rays=group(stage,'parallel-rays'),
      sun=group(stage,'sun-body',SX,0,0),places=group(earth,'earth-geo-pins'),captions=group(scene,'place-visibility-captions');
    const sphere=mesh(spin,globeGeo,earthMat);sphere.scale.setScalar(R);sphere.name='earth-surface';
    const earthIndex=globeGeo.index,earthPositions=globeGeo.getAttribute('position'),
      earthIndexCount=earthIndex.count,earthPositionCount=earthPositions.count,
      earthIndexVersion=earthIndex.version,earthPositionVersion=earthPositions.version,
      frameFrustum=new T.Frustum(),frameMatrix=new T.Matrix4();
    sphere.userData={radius:R,notARealBoundaryMap:true,measuredBrightness:false,sunlightInWorldSpace:true};
    const shell=mesh(earth,globeGeo,air);shell.name='atmosphere-rim';shell.scale.setScalar(R*1.012);shell.renderOrder=4;
    const emblem=mesh(sun,globeGeo,lamp);emblem.scale.setScalar(SR);emblem.name='sun-emitter';emblem.renderOrder=5;
    sun.userData={directionOnly:true,notAstronomicalScale:true};
    const collar=mesh(sun,ring,ringInk);collar.scale.setScalar(SR*1.12);collar.renderOrder=4;collar.name='sun-direction-halo';
    // The lesson's fixed axle is hardware, not latitude/longitude ink. The
    // globe-borne bushings turn around the stationary pins (not the reverse).
    const yLen=.72,axleIn=R-.045,axleOut=R+yLen+.02,
      crown=keep(new T.CylinderGeometry(.052,.052,1,22)),lineMat=flat('#648887'),
      finish=flat(0xffffff,{vertexColors:true});
    function turning(rows){
      const g=keep(new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),36));
      const ink=rows.map(([,,c])=>new T.Color(c)),col=[];
      for(let i=0;i<g.attributes.position.count;i++)ink[i%rows.length].toArray(col,i*3);
      g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
    }
    const bushing=turning([[.066,-.052,'#486964'],[.151,-.052,'#486964'],
      [.165,-.010,'#727f67'],[.227,-.008,'#8c7855'],[.227,.008,'#c8b083'],
      [.193,.027,'#e2c798'],[.081,.027,'#c8b18d'],[.066,.016,'#455d58'],[.066,-.052,'#486964']]),
      head=turning([[0,-.076,'#375c59'],[.085,-.076,'#375c59'],
        [.107,-.045,'#638882'],[.142,-.036,'#91aaa0'],[.142,.025,'#61837d'],
        [.117,.060,'#a8bfb1'],[.097,.064,'#607c76'],[0,.064,'#73938b']]);
    for(const sign of [-1,1]){
      const id=sign>0?'north':'south',gate=mesh(ends,crown,lineMat,0,sign*(axleIn+axleOut)*.5,0);
      gate.scale.y=axleOut-axleIn;gate.name='fixed-polar-shaft-'+id;
      const cap=mesh(ends,head,finish,0,sign*(R+yLen),0);cap.name='fixed-polar-head-'+id;
      const rim=mesh(spin,bushing,finish,0,sign*R,0);rim.name='globe-polar-bushing-'+id;
      if(sign<0){cap.rotation.x=PI;rim.rotation.x=PI;}
    }
    ends.userData.axis=[0,1,0];
    // A direction cue only in the north-polar hand-dial view. The Core
    // advances its positive Y-axis rotation by 15 degrees per reference
    // hour (eastward); the fixed cue is not a moving site or a light ray.
    // Keep it outside the globe itself, on the side away from the Sun.
    const spinCue=group(earth,'north-eastward-direction-cue'),spinCueRadius=4.64,
      spinCueStart=155*PI/180,spinCueEnd=202*PI/180,spinInk=flat('#286b91',{depthWrite:false});
    class SpinCuePath extends T.Curve{
      getPoint(t,out=new T.Vector3()){
        const a=spinCueStart+(spinCueEnd-spinCueStart)*t;
        return out.set(spinCueRadius*Math.cos(a),0,-spinCueRadius*Math.sin(a));
      }
    }
    const spinPath=new SpinCuePath(),spinStroke=mesh(spinCue,keep(new T.TubeGeometry(spinPath,32,.052,8,false)),spinInk,0,0,0),
      spinTip=mesh(spinCue,keep(new T.ConeGeometry(.105,.25,16)),spinInk,0,0,0),
      spinTangent=new T.Vector3(-Math.sin(spinCueEnd),0,-Math.cos(spinCueEnd));
    spinStroke.name='north-eastward-direction-arc';spinTip.name='north-eastward-direction-tip';
    spinTip.position.copy(spinPath.getPoint(1)).addScaledVector(spinTangent,.125);
    spinTip.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),spinTangent);
    spinCue.userData={annotationOnly:true,positiveRotationAxis:[0,1,0],northViewOnly:true,notTrajectory:true,notLightRay:true};
    spinCue.renderOrder=-2;spinCue.visible=false;
    const spinCueBounds=new T.Box3().setFromObject(spinCue,true),spinCuePoint=new T.Vector3();
    function curve(p,n,pts,c,o={}){
      const opacity=o.opacity??.30;
      // The optional graticule is a printed geographic reference, not a
      // second light sensor. Keep its original light ink at night and use
      // darker ink on the illuminated atlas, without moving any line.
      const mat=keep(o.dayColor?new T.ShaderMaterial({
        transparent:true,opacity,depthWrite:false,
        uniforms:{nightInk:{value:new T.Color(c)},dayInk:{value:new T.Color(o.dayColor)},
          nightOpacity:{value:opacity},sunDirection:{value:sunward}},
        vertexShader:`
          varying vec3 worldRadial;
          void main(){
            worldRadial=(modelMatrix*vec4(position,1.0)).xyz;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
          }`,
        fragmentShader:`
          uniform vec3 nightInk;
          uniform vec3 dayInk;
          uniform vec3 sunDirection;
          uniform float nightOpacity;
          varying vec3 worldRadial;
          void main(){
            float daylight=smoothstep(0.01,0.09,dot(normalize(worldRadial),normalize(sunDirection)));
            gl_FragColor=vec4(mix(nightInk,dayInk,daylight),mix(nightOpacity,0.44,daylight));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      }):new T.LineBasicMaterial({color:c,transparent:true,opacity,depthWrite:false}));
      const a=keep(new T.BufferGeometry().setFromPoints(pts.map(x=>new T.Vector3(...x))));
      const q=add(p,o.closed===false?new T.Line(a,mat):new T.LineLoop(a,mat));q.name=n;q.renderOrder=3;return q;
    }
    const rr=R+.011;
    for(const phi of [-60,-30,0,30,60]){
      const f=phi*PI/180,r=rr*Math.cos(f),y=rr*Math.sin(f);
      curve(grid,'parallel-'+phi,Array.from({length:120},(_,k)=>[r*Math.cos(k*TAU/120),y,r*Math.sin(k*TAU/120)]),
        phi===0?'#e0f1d3':'#bfd7c9',{opacity:phi===0?.50:.31,dayColor:phi===0?null:'#31565a'});
    }
    for(const theta of [0,30,60,90,120,150,180,-30,-60,-90,-120,-150]){
      const angle=theta*PI/180;
      const meridian=curve(grid,theta===0?'prime-meridian':'meridian-'+theta,Array.from({length:65},(_,j)=>{
        const f=j*PI/64-HALF;
        return [rr*Math.cos(f)*Math.cos(angle),rr*Math.sin(f),-rr*Math.cos(f)*Math.sin(angle)];
      }),theta===0?'#d6ede0':'#b8d6cb',{opacity:theta===0?.62:.28,closed:false,dayColor:theta===0?null:'#264a54'});
      if(theta===0)meridian.userData={longitude:0,rotatesWithGlobe:true};
    }
    const term=curve(earth,'terminator-curve',Array.from({length:160},(_,i)=>[0,(R+.017)*Math.cos(i*TAU/160),(R+.017)*Math.sin(i*TAU/160)]),
      '#366f7d',{opacity:.69});
    term.renderOrder=6;term.userData={plane:'x=0',radius:R+.017,notAPhysicalLongitude:true};
    for(let i=0;i<5;i++){
      const z=(i-2)*1.61,y=(i-2)*.79,x1=10.66,
        a=group(rays,'ray-arrow-'+i,0,y,z),g=keep(cyl.clone()),vertices=g.getAttribute('position');
      // In World space the shafts travel from +X to the first opaque
      // daylight surface. Trim the entire cap (not just its axis) and
      // leave a subpixel allowance for the tessellated round surface.
      for(let j=0;j<vertices.count;j++){
        const yy=y+vertices.getX(j),zz=z+vertices.getZ(j),
          contact=Math.sqrt(R*R-yy*yy-zz*zz)+.0015;
        vertices.setY(j,vertices.getY(j)>0?x1-contact:0);
      }
      vertices.needsUpdate=true;g.computeBoundingSphere();
      const line=mesh(a,g,rayMat,x1,0,0);line.name='incoming-solar-ray-shaft';line.rotation.z=HALF;
      for(const x of [8.22,5.87]){
        const q=mesh(a,point,arrowMat,x,0,0);q.rotation.z=HALF;q.name='ray-tip';
      }
      a.userData={direction:[-1,0,0],blockedBy:'earth-surface',sunwardSurfaceX:Math.sqrt(R*R-y*y-z*z)};
    }
    function psprite(parent,name,map,depth=false){
      const mat=keep(new T.SpriteMaterial({map,transparent:true,depthTest:depth,depthWrite:false}));
      const u=add(parent,new T.Sprite(mat));u.name=name;u.renderOrder=110;return u;
    }
    function mini(s,c,tone){
      return image(196,132,(q,w,h)=>{
        q.fillStyle=c;q.fillRect(1,1,w-2,h-2);q.strokeStyle=tone;q.lineWidth=5;q.strokeRect(3,3,w-6,h-6);
        write(q,s,w*.51,h*.54,s.length>1?83:101,tone,w*.90,mono);
      });
    }
    const both=psprite(captions,'overlapping-place-label',mini('A·B','#f5ede5','#63515c'));
    function pin(id,s){
      const pin=group(places,'site-'+id);
      // The geographic anchor stays at R. Seat a single closed stud into the
      // 96×64 globe: .004 covers the largest facet sag, not a screen offset.
      const round=id==='a',r=round ? STUD_RADIUS:.242/Math.SQRT2,top=round ? .18:.1775;
      const seat=Math.sqrt(R*R-r*r)-R-.004;
      const rows=[[0,-.004,s.accent],[r,seat,s.accent],
        ...(round?[[r,.025,s.accent],[.216,.0324,'#fff9de'],[.211,.029,'#fff9de'],
          [.173,.029,s.accent],[.173,.042,s.accent]]:[[r,.015,s.accent],[r,.029,s.body]]),
        [round ? .173:r,top-.016,s.body],[round ? .157:r-.021,top,s.light],
        [round ? .148:r-.031,top,s.body],[0,top,s.body]];
      // Identifier paint, not a second light source. Preserve both pigments
      // on the night side; the globe alone uses the solar illumination shader.
      const body=keep(new T.LatheGeometry(rows.map(([x,y])=>new T.Vector2(x,y)),round?64:4));
      const ink=rows.map(([,,c])=>new T.Color(c)),colors=[];
      for(let i=0;i<body.attributes.position.count;i++)ink[i%rows.length].toArray(colors,3*i);
      body.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const cap=mesh(pin,body,flat(0xffffff,{vertexColors:true}));
      cap.name='site-marker-'+id;cap.rotation.x=HALF;
      const letter=mini(s.label,s.light,s.accent), nearbyLetter=mini(s.label+' 近邻',s.light,s.accent);
      // Reverse the existing physical location label while the teacher is choosing
      // its new site; no extra permanent buttons or screen-space target.
      let pickedLetter;const pickedInk=()=>pickedLetter||(pickedLetter=mini(s.label,s.accent,s.light));
      const minicard=psprite(captions,'marker-label-'+id,letter);
      const plaque=image(505,183),card=psprite(captions,'place-caption-'+id,plaque);
      let clockKey=null,altitudeKey=null,plateKey=null;
      function renderLabel(clockText,altitudeText,status,placing){
        const base=status+'|'+(placing?'place':'clock');
        const whole=plateKey!==base,clockChanged=clockKey!==clockText,altitudeChanged=altitudeKey!==altitudeText;
        if(!whole&&!clockChanged&&!altitudeChanged)return;
        const pic=plaque.image,c=pic.getContext('2d'),w=pic.width,h=pic.height;
        if(whole){
          plateKey=base;
          c.fillStyle='#f8f9ed';c.fillRect(1,1,w-2,h-2);c.strokeStyle=s.accent;c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
          c.fillStyle=placing?s.accent:s.light;c.fillRect(9,9,124,h-18);
          const identity=placing?s.light:s.accent;
          write(c,s.label,71,placing?47:57,placing?70:82,identity,105,mono);
          // Two real, separately named channels in one original card: visibility
          // follows the eye, while solar altitude follows the solved Sun/site.
          if(placing){
            write(c,'布点中',71,107,30,identity,115);
            write(c,compactSide[status],71,149,38,identity,115);
          }else{
            write(c,compactSide[status],71,139,46,identity,115);
          }
          write(c,'太阳高度',218,139,36,'#526d6f',140);
        }
        if(whole||clockChanged){
          clockKey=clockText;
          // Subsecond updates cannot repaint the camera note or the solar ink.
          if(!whole){c.fillStyle='#f8f9ed';c.fillRect(139,10,350,101);}
          write(c,clockText,319,58,63,'#2d5158',307,mono);
        }
        if(whole||altitudeChanged){
          altitudeKey=altitudeText;
          // A change of latitude can change height without changing the clock.
          if(!whole){c.fillStyle='#f8f9ed';c.fillRect(296,113,193,55);}
          write(c,altitudeText,393,139,44,'#2d5158',187);
        }
        plaque.needsUpdate=true;
      }
      return {pin,cap,minicard,letter,nearbyLetter,pickedInk,card,renderLabel,normal:new T.Vector3(),side:'limb',inFrame:false};
    }
    const nodes=Object.fromEntries(Object.entries(palette).map(([id,p])=>[id,pin(id,p)]));
    // A compact astronomical construction, not a second source of sunlight:
    // the same geographic surface point is the origin of its tangent horizon
    // and the sunward half-line. The solar ray is drawn only on the sunlit
    // side (including the 0° tangent); no line pretends to penetrate Earth at night.
    // A true common site uses one construction, not two competing angles.
    const localAltitudes=group(earth,'site-local-solar-altitudes'),guideRod=keep(new T.CylinderGeometry(1,1,1,12)),
      guideBasis=new T.Matrix4(),guideTangent=new T.Vector3(),guideNormal=new T.Vector3(),guidePlane=new T.Vector3(),
      guideAxis=new T.Vector3(0,1,0),guideDir=new T.Vector3(),guidePoint=new T.Vector3(),
      guideDepth=.022,guideRadius=.85,guideSteps=24,guideSides=8;
    const guideInk=flat('#b88a35'),guideLineInk=keep(new T.LineBasicMaterial({color:'#b88a35',depthTest:true}));
    function angularGuide(id,s){
      const rig=group(localAltitudes,'local-solar-altitude-'+id),horizonInk=flat(s.accent),
        horizonLineInk=keep(new T.LineBasicMaterial({color:s.accent,depthTest:true}));
      const horizonLine=add(rig,new T.Line(keep(new T.BufferGeometry().setFromPoints([
        new T.Vector3(-1.26,0,0),new T.Vector3(1.26,0,0)])),horizonLineInk));
      horizonLine.name='local-tangent-horizon-'+id;
      const left=mesh(rig,guideRod,horizonInk,-.89,0,0),right=mesh(rig,guideRod,horizonInk,.89,0,0);
      for(const rod of [left,right]){
        rod.name='local-horizon-ink-'+id;rod.rotation.z=HALF;rod.scale.set(guideDepth,.72,guideDepth);
      }
      const rayLineGeo=keep(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(1.36,0,0)])),
        rayLine=add(rig,new T.Line(rayLineGeo,guideLineInk));
      rayLine.name='local-sunward-line-'+id;
      const sunRay=mesh(rig,guideRod,guideInk);sunRay.name='local-sunward-ray-'+id;
      const geom=keep(new T.BufferGeometry()),pts=new T.Float32BufferAttribute(new Float32Array((guideSteps+1)*guideSides*3),3),indices=[];
      for(let i=0;i<guideSteps;i++)for(let j=0;j<guideSides;j++){
        const a=i*guideSides+j,b=i*guideSides+(j+1)%guideSides,c=a+guideSides,d=b+guideSides;
        indices.push(a,c,b,b,c,d);
      }
      geom.setIndex(indices);geom.setAttribute('position',pts);geom.boundingSphere=new T.Sphere(new T.Vector3(),guideRadius+guideDepth);
      const arc=mesh(rig,geom,horizonInk);arc.name='local-solar-angle-arc-'+id;
      let last=null,alpha=0,reach=0,horizon=1.26,radius=guideRadius,rayMid=.94;
      // Shorten the ink along its real axis. At distance d from the anchor
      // a tangent cylinder of radius r clears the globe if d² > 2Rr.
      function ink(rod,start,end,width){
        const d=Math.min(start,.68*end),r=Math.min(width,.49*d*d/R);
        rod.scale.set(r,end-d,r);
        return (d+end)*.5;
      }
      function update(q,normal){
        // The Core supplies the same world normal as the geographic stud and
        // the exact signed altitude used in its adjacent readout. A sunward
        // tangent at a zenith is arbitrary, not a geographic displacement.
        guideNormal.copy(normal).normalize();const dot=clamp(guideNormal.dot(sunward),-1,1);
        guideTangent.copy(sunward).addScaledVector(guideNormal,-dot);
        if(guideTangent.lengthSq()<1e-20)guideTangent.crossVectors(pole,guideNormal);
        guideTangent.normalize();guidePlane.crossVectors(guideTangent,guideNormal).normalize();
        rig.position.copy(guideNormal).multiplyScalar(R);
        rig.quaternion.setFromRotationMatrix(guideBasis.makeBasis(guideTangent,guideNormal,guidePlane));
        // Use the solved signed angle, not the visible hemisphere or pigment.
        alpha=q.solarAltitude*PI/180;
        const daylight=q.light!=='night';
        rayLine.visible=sunRay.visible=daylight;
        arc.visible=daylight&&alpha>1e-10;
        // At exactly 0° the sunward and horizontal halves are collinear.
        // Avoid competing coincident solid strokes; retain the actual tangent.
        right.visible=!daylight||alpha>1e-10;
        rig.userData={place:id,source:'EarthRotationCore',signedAltitudeDeg:q.solarAltitude,
          tangentOrigin:rig.position.toArray(),illuminated:daylight,nightRayOmitted:!daylight,
          surfaceTangent:true,notAnExtraLightSource:true};
      }
      function extend(span){
        if(last===alpha&&reach===span)return;
        last=alpha;
        if(reach!==span){
          reach=span;
          horizon=Math.min(1.26,reach);
          horizonLine.scale.x=horizon/1.26;
          const end=horizon*(1.25/1.26);
          left.position.x=-ink(left,.53,end,guideDepth);
          right.position.x=ink(right,.53,end,guideDepth);
          rayMid=ink(sunRay,.54,reach*(1.34/1.36),.029);
          radius=Math.min(guideRadius,.81*reach);
        }
        if(sunRay.visible){
          guideDir.set(Math.cos(alpha),Math.sin(alpha),0);
          rayLineGeo.attributes.position.setXYZ(1,guideDir.x*reach,guideDir.y*reach,0);
          rayLineGeo.attributes.position.needsUpdate=true;rayLineGeo.computeBoundingSphere();
          sunRay.position.copy(guideDir).multiplyScalar(rayMid);
          sunRay.quaternion.setFromUnitVectors(guideAxis,guideDir);
          const depth=Math.min(guideDepth,.2*radius);
          for(let i=0;i<=guideSteps;i++)for(let j=0;j<guideSides;j++){
            const t=alpha*i/guideSteps,p=j*TAU/guideSides,r=radius+depth*Math.cos(p);
            pts.setXYZ(i*guideSides+j,r*Math.cos(t),r*Math.sin(t),depth*Math.sin(p));
          }
          pts.needsUpdate=true;
        }
      }
      function samples(fn){
        for(let i=0;i<=20;i++)fn(guidePoint.set(horizon*(i/10-1),0,0));
        if(rayLine.visible){
          for(let i=0;i<=12;i++)fn(guidePoint.set(reach*i/12*Math.cos(alpha),reach*i/12*Math.sin(alpha),0));
          for(let i=0;i<=12;i++)fn(guidePoint.set(radius*Math.cos(alpha*i/12),radius*Math.sin(alpha*i/12),0));
        }
      }
      return {rig,update,extend,samples};
    }
    const guides=Object.fromEntries(Object.entries(palette).map(([id,s])=>[id,angularGuide(id,s)]));
    let lastSites=null,studScale=1;
    function sizeStuds(q){
      const exactSite=id=>q.paramsExact?.[id]??[q.groups[id].longitude,q.groups[id].latitude];
      const key=JSON.stringify([exactSite('a'),exactSite('b')]);
      if(key===lastSites)return;
      lastSites=key;
      const {a,b}=nodes;
      const sinHalf=Math.min(1,a.normal.distanceTo(b.normal)*.5);
      const cosHalf=Math.sqrt(Math.max(0,1-sinHalf*sinHalf));
      // The great-circle bisector separates the closed bodies. Bound each
      // cap's tangent reach by the half-gap at its deepest buried section.
      // This is geographic, not a camera offset or the projected label gap.
      studScale=q.samePoint||cosHalf===0?1:
        Math.min(1,STUD_CLEARANCE*(R-STUD_DEPTH)*sinHalf/(STUD_RADIUS*cosHalf));
      for(const it of [a,b]){
        it.cap.scale.setScalar(studScale);
        // Keep even a miniature firmly seated in the same spherical surface.
        it.cap.position.z=-STUD_SEAT*(1-studScale);
        it.cap.visible=studScale>0;
      }
    }

    let w=1,h=1,dpr0=0,dead=false,current=null,drawn=false,presentedView='',presentedPlacement=null,submitted=null;
    const aim=[3.2,0,0],shift=new T.Vector3(),pos=new T.Vector3(),look=new T.Vector3(),
      projectedA=new T.Vector3(),projectedB=new T.Vector3();
    function fit(o){
      const view=o.view,aspect=w/h,locked=view==='top'||view==='sun'||view==='front';
      // A fixed guide has no zoom control. Use its complete apparatus
      // frame without changing the teacher's saved free camera.
      const camera=locked?{}:(o.camera??{});
      if(view==='top'){cam.position.set(aim[0],45,0);cam.up.set(0,0,-1);}
      else{
        const s=view==='sun'||view==='front'?fixed:camera,
          p=O.pose({azimuth:finite(s.azimuth,defaults.azimuth),elevation:finite(s.elevation,defaults.elevation)},aim,45);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,sx=SX*m[0],sy=SX*m[1],
        bx=Math.max(R*1.025,(R+yLen+.1)*Math.abs(m[4])+.18),by=Math.max(R*1.025,(R+yLen+.1)*Math.abs(m[5])+.18);
      let minx=Math.min(-bx,sx-SR*1.13)+m[12],maxx=Math.max(bx,sx+SR*1.13)+m[12],
        low=Math.min(-by,sy-SR*1.13)+m[13],high=Math.max(by,sy+SR*1.13)+m[13];
      for(const x of [-4.78,10.77])for(const y of [-1.69,1.69])for(const z of [-3.39,3.39]){
        const a=x*m[0]+y*m[4]+z*m[8]+m[12],b=x*m[1]+y*m[5]+z*m[9]+m[13];
        minx=Math.min(minx,a);maxx=Math.max(maxx,a);low=Math.min(low,b);high=Math.max(high,b);
      }
      const cardW=Math.min(w*.397,193),cardH=Math.min(h*.139,cardW*.348),
        top=w<470?13:20,bottom=cardH+21,visH=Math.max(h*.61,h-top-bottom),
        visW=Math.max(w*.90,w-(w<470?20:52)),
        z=clamp(finite(camera.zoom,1),.75,2.55),
        base=Math.max((maxx-minx)*h/(2*visW),(high-low)*h/(2*visH),4.5),
        safe=Math.max((maxx-minx)*h/(2*Math.max(w*.94,w-10)),(high-low)*h/(2*(visH+7)),4),
        F=camera.allowCrop===true?base/z:Math.max(safe,base/z),
        x=(minx+maxx)*.5,y=(low+high)*.5-(bottom-top)*F/h;
      shift.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);
      cam.position.add(shift);cam.updateMatrixWorld(true);
      cam.top=F;cam.bottom=-F;cam.left=-F*aspect;cam.right=F*aspect;cam.updateProjectionMatrix();
      cam.getWorldDirection(look).multiplyScalar(-1);
      const unit=2*F/h,bodyBottom=(F-(low-y))/unit,
        row=clamp(bodyBottom+cardH*.5+10,h*.58,h-cardH*.5-7),col=Math.min(w*.255,(w-cardW)*.5-10);
      const A=nodes.a,B=nodes.b,u=A.pin.getWorldPosition(projectedA).project(cam),v=B.pin.getWorldPosition(projectedB).project(cam);
      for(const [id,it] of Object.entries(nodes)){
        const k=it.normal.dot(look),p=id==='a'?u:v;
        it.side=k>1e-9?'front':k< -1e-9?'back':'limb';
        it.inFrame=Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1;
        // A near-side location can leave the frame at a cropped zoom.
        // Its clock still reads normally, but do not move its marker to another place.
        it.pin.visible=it.side==='front'&&it.inFrame;it.minicard.visible=it.pin.visible;
        it.pin.userData={place:id,normal:it.normal.toArray(),actualSurfaceRadius:R,viewSide:it.side,geographic:true};
      }
      const bothVisible=A.pin.visible&&B.pin.visible,same=bothVisible&&current.samePoint===true,
        gapPx=Math.hypot((u.x-v.x)*w*.5,(u.y-v.y)*h*.5),near=bothVisible&&gapPx<29;
      // Very close marks cannot be read as two full-size pins. The two tags
      // remain anchored and distinct, while their existing clock cards still
      // give each station's separate light state and exact solar time.
      const pair=bothVisible&&!same&&studScale<1&&(studScale<.34||gapPx<7);
      for(const [id,it] of Object.entries(nodes)){
        const notice=it.side==='front'&&!it.inFrame?'offscreen':pair?'nearby':it.side;
        it.minicard.material.map=o.movingSite===id?it.pickedInk():pair?it.nearbyLetter:it.letter;
        it.minicard.userData.nearbyPair=pair;
        const point=current.groups[id],clockText=root.EarthRotationEvidence?.localDisplay?.(point)?.text??point.localClock;
        const altitudeText=solarInk(point.solarAltitude);
        it.card.userData={place:id,viewSide:it.side,note:frontText[notice],localClock:point.localClock,displayLocalClock:clockText,
          solarAltitude:point.solarAltitude,displaySolarAltitude:altitudeText};
        it.renderLabel(clockText,altitudeText,notice,o.movingSite===id);
      }
      if(same){B.pin.visible=false;A.minicard.visible=false;B.minicard.visible=false;}
      both.visible=same;
      // Reserve the real studs first, then their letter tags, then the shared
      // clock row. All tests are in CSS pixels: +y is up, the origin is central.
      const reserved=[];
      // Do not confound two different nearby readings by drawing a merged
      // angle. Their separate existing clocks still tell the exact truth;
      // a change of camera/zoom separates two locally projected constructions.
      localAltitudes.visible=o.showRays!==false&&!o.movingSite;
      // In orthographic projection the projected gap in world units never
      // exceeds the actual chord. Telescoping the two rulers to 45% each
      // clears both their physical arms and their image, even obliquely.
      const span=bothVisible&&!same?Math.min(1.36,.45*gapPx*unit):1.36;
      for(const [id,g] of Object.entries(guides)){
        const show=localAltitudes.visible&&nodes[id].pin.visible&&(!same||id==='a')&&
          (!bothVisible||same||gapPx>=53);
        g.rig.visible=show;
        if(!show)continue;
        g.extend(span);
        if(same)g.rig.userData.place='a+b';else g.rig.userData.place=id;
        g.rig.updateWorldMatrix(true,false);
        // The origin and angles stay fixed in world space. Reserve the
        // current projected strokes so clock tags do not hide the angle.
        // Deliberate cropped zoom may crop the object, just like the globe.
        g.samples(p=>{
          g.rig.localToWorld(p).project(cam);
          if(Math.abs(p.x)<=1&&Math.abs(p.y)<=1)reserved.push({x:p.x*w/2,y:p.y*h/2,dx:Math.max(2.4,.030/unit+1.25),dy:Math.max(2.4,.030/unit+1.25)});
        });
      }
      for(const {pin,cap} of [A,B])if(pin.visible&&cap.visible){
        if(!cap.geometry.boundingSphere)cap.geometry.computeBoundingSphere();
        const {center,radius}=cap.geometry.boundingSphere,r=radius*cap.scale.x/unit+1.5;
        cap.localToWorld(pos.copy(center)).project(cam);
        reserved.push({x:pos.x*w/2,y:pos.y*h/2,dx:r,dy:r});
      }
      const freeY=(wanted,dy,across,preferTop=false)=>{
        const low=-h/2+dy+7,high=h/2-dy-7,home=clamp(wanted,low,high),
          busy=reserved.filter(across),free=y=>busy.every(b=>Math.abs(y-b.y)>=b.dy+dy+1);
        if(free(home))return home;
        if(preferTop&&free(high))return high;
        // Only an interval end can be the nearest allowed ordinate.
        let result=home,best=Infinity;
        for(const b of busy)for(const sign of [1,-1]){
          const y=b.y+sign*(b.dy+dy+1.5),d=Math.abs(y-home);
          if(y>=low&&y<=high&&d<best&&free(y)){result=y;best=d;}
        }
        return result;
      };
      const place=(sprite,p,offset)=>{
        const dx=same?18.5:pair?22:11.5,dy=same?12.5:9,
          x=clamp(p.x*w/2,-w/2+dx+5,w/2-dx-5),
          y=freeY(p.y*h/2+offset,dy,b=>Math.abs(x-b.x)<dx+b.dx+1);
        reserved.push({x,y,dx,dy});
        pos.set(x*unit,y*unit,-9).applyMatrix4(cam.matrixWorld);
        sprite.position.copy(pos);sprite.scale.set(dx*2*unit,dy*2*unit,1);
      };
      if(same)place(both,u,16);
      else{if(A.minicard.visible)place(A.minicard,u,14);if(B.minicard.visible)place(B.minicard,v,near?-15:14);}
      const dock=freeY(h/2-row,cardH/2,b=>Math.abs(Math.abs(b.x)-col)<cardW/2+b.dx+1,true);
      for(const {card} of [A,B]){
        pos.set((card===A.card?-col:col)*unit,dock*unit,-10).applyMatrix4(cam.matrixWorld);
        card.position.copy(pos);card.scale.set(cardW*unit,cardH*unit,1);
      }
      // Let every original measurement mark and both clock cards win.
      // Reuse their already placed screen reserves, not a new layout
      // constraint. Any ambiguity or crop hides the entire optional arrow.
      spinCue.visible=false;
      if(view==='top'&&!o.movingSite){
        let lx=Infinity,rx=-Infinity,by=Infinity,ty=-Infinity;
        for(const x of [spinCueBounds.min.x,spinCueBounds.max.x])
          for(const y of [spinCueBounds.min.y,spinCueBounds.max.y])
            for(const z of [spinCueBounds.min.z,spinCueBounds.max.z]){
              spinCuePoint.set(x,y,z).project(cam);
              lx=Math.min(lx,spinCuePoint.x*w/2);rx=Math.max(rx,spinCuePoint.x*w/2);
              by=Math.min(by,spinCuePoint.y*h/2);ty=Math.max(ty,spinCuePoint.y*h/2);
            }
        const ex=(rx+lx)/2,ey=(ty+by)/2,dx=(rx-lx)/2+2,dy=(ty-by)/2+2,
          clear=b=>Math.abs(b.x-ex)>b.dx+dx+1||Math.abs(b.y-ey)>b.dy+dy+1;
        spinCue.visible=[lx,rx,by,ty].every(Number.isFinite)&&ex-dx>=-w/2+2&&ex+dx<=w/2-2&&
          ey-dy>=-h/2+2&&ey+dy<=h/2-2&&reserved.every(clear)&&
          [-col,col].every(x=>clear({x,y:dock,dx:cardW/2,dy:cardH/2}));
      }
      collar.quaternion.copy(cam.quaternion);
      // The small sun is explicitly a direction marker. When the graphic
      // overlaps the globe from the +X view corridor, soften only the icon;
      // its true location and the physical shader vector remain unchanged.
      const visibleGap=Math.hypot(sx,sy),facesSun=look.x>0;
      const fade=facesSun?clamp((visibleGap-R-.36)/(SR*1.03),0,1):1;
      lamp.opacity=.17+.83*fade;ringInk.opacity=.12+.18*fade;
    }
    const buffer=gl=>[gl?.drawingBufferWidth,gl?.drawingBufferHeight];
    const targetShape=gl=>[canvas.width,canvas.height,...buffer(gl)];
    const sameShape=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
    const actualTriangles=()=>renderer.info?.render?.triangles;
    // Older hosts may not expose the counters. In the shipped renderer, a
    // frame counter advancing without any triangles is not an Earth image.
    const trianglesReady=()=>actualTriangles()===undefined||Number.isFinite(actualTriangles())&&actualTriangles()>0;
    const contextLive=gl=>(!renderer.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&!gl?.isContextLost?.();
    const contextReady=gl=>contextLive(gl)&&buffer(gl).every(v=>v===undefined||Number.isFinite(v)&&v>1);
    const surface=()=>canvas.getBoundingClientRect?canvas.getBoundingClientRect():{width:w,height:h};
    const invalidatePresentation=()=>{drawn=false;submitted=null;};
    const hasLostContext=()=>renderer.getContext?.()?.isContextLost?.()===true;
    // A scene counter can advance while the teaching globe is absent.
    // Observe one actual original complete Earth draw, in the current
    // ordinary scene and eye. Restore every borrowed callback exactly.
    function watchEarth(gl,before){
      const info=renderer.info,world=sphere.matrixWorld.clone(),
        eyeWorld=cam.matrixWorld.clone(),eyeProjection=cam.projectionMatrix.clone(),
        undo=[],drawUndo=[];
      let good=true,sceneGood=true,sceneFrame=null,bodyFrame=null,complete=false,calls=0,drawnCount=0,priorTriangles=null;
      function borrow(o,key,invoke,restores=undo){
        const old=Object.getOwnPropertyDescriptor(o,key),original=o[key];
        if(typeof original!=='function'||old&&!Object.hasOwn(old,'value'))return false;
        const wrap=function(...args){return invoke(original,this,args);};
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
      function witness(o,key,observe){
        return borrow(o,key,(original,self,args)=>{
          try{observe(self,args);}catch(_){good=false;}
          return Reflect.apply(original,self,args);
        });
      }
      const original=()=>sphere.geometry===globeGeo&&globeGeo.index===earthIndex&&earthIndex.count===earthIndexCount&&
        earthIndex.version===earthIndexVersion&&globeGeo.attributes.position===earthPositions&&
        earthPositions.count===earthPositionCount&&earthPositions.version===earthPositionVersion&&
        globeGeo.drawRange.start===0&&globeGeo.drawRange.count>=earthIndexCount&&
        sphere.material===earthMat&&earthMat.visible&&earthMat.colorWrite&&earthMat.depthWrite&&earthMat.depthTest&&
        !earthMat.transparent&&!earthMat.wireframe&&world.equals(sphere.matrixWorld)&&scene.getObjectById(sphere.id)===sphere&&
        (()=>{for(let o=sphere;o;o=o.parent)if(!o.visible)return false;return true;})();
      const matches=(self,args)=>self===sphere&&args[0]===renderer&&args[1]===scene&&args[2]===cam&&
        args[3]===globeGeo&&args[4]===earthMat&&args[5]==null&&original()&&
        renderer.info===info&&renderer.getContext?.()===gl&&eyeWorld.equals(cam.matrixWorld)&&eyeProjection.equals(cam.projectionMatrix)&&
        renderer.getRenderTarget?.()===null;
      const surface=()=>{
        const mask=gl.getParameter(gl.COLOR_WRITEMASK),v=gl.getParameter(gl.VIEWPORT);
        return gl.canvas===canvas&&gl.isContextLost?.()===false&&mask?.length===4&&Array.from(mask).every(x=>x===true)&&
          gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.getParameter(gl.SCISSOR_TEST)===false&&
          v?.length===4&&v[0]===0&&v[1]===0&&v[2]===gl.drawingBufferWidth&&v[3]===gl.drawingBufferHeight;
      };
      try{
        good=good&&witness(scene,'onAfterRender',(self,args)=>{
          if(self!==scene||args[0]!==renderer||args[1]!==scene||args[2]!==cam||sceneFrame!==null){good=false;sceneGood=false;}
          else sceneFrame=info.render.frame;
        });
        good=good&&witness(sphere,'onBeforeRender',(self,args)=>{
          if(!good||drawUndo.length||bodyFrame!==null||complete||!matches(self,args)){good=false;return;}
          bodyFrame=info.render.frame;priorTriangles=info.render.triangles;
          // Three's original indexed sphere uses one non-instanced native
          // drawElements. Check the actual call, not merely its after-render
          // callback or an unrelated object's triangle count.
          good=borrow(gl,'drawElements',(draw,owner,p)=>{
            calls++;
            try{
              const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[earthIndex.array.BYTES_PER_ELEMENT];
              if(calls!==1||owner!==gl||p.length!==4||p[0]!==gl.TRIANGLES||p[1]!==earthIndexCount||
                 type===undefined||p[2]!==type||p[3]!==0||bodyFrame!==info.render.frame||
                 !matches(self,args)||!surface())good=false;
            }catch(_){good=false;}
            const result=Reflect.apply(draw,owner,p);drawnCount++;return result;
          },drawUndo);
        });
        good=good&&witness(sphere,'onAfterRender',(self,args)=>{
          const restore=drawUndo.pop();
          if(complete||!restore?.()||calls!==1||drawnCount!==1||bodyFrame!==info.render.frame||
             !Number.isSafeInteger(priorTriangles)||info.render.triangles-priorTriangles!==earthIndexCount/3||
             !matches(self,args))good=false;
          else complete=true;
        });
      }catch(_){good=false;}
      return ()=>{
        if(drawUndo.length)good=false;
        let restored=true;
        for(const release of drawUndo.reverse())if(!release()){good=false;restored=false;}
        for(const release of undo.reverse())if(!release()){good=false;restored=false;}
        const earth=good&&complete&&bodyFrame===sceneFrame&&sceneFrame===info?.render?.frame&&original();
        // An actually cropped globe may legitimately not draw in this
        // view. Its absence never gives a physical surface or hand receipt.
        let frame=false;
        try{frame=restored&&sceneGood&&Number.isFinite(before)&&sceneFrame===before+1&&
          sceneFrame===info?.render?.frame&&renderer.info===info&&renderer.domElement===canvas&&
          renderer.getContext?.()===gl&&renderer.getRenderTarget?.()===null&&surface()&&
          gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&
          eyeWorld.equals(cam.matrixWorld)&&eyeProjection.equals(cam.projectionMatrix);}catch(_){}
        return {frame,earth};
      };
    }
    function hasPresented(){
      const gl=renderer.getContext?.(),box=surface();
      if(dead||!drawn||!submitted||canvas.hidden||gl!==submitted.gl||!contextReady(gl)||
        !box||box.width!==submitted.width||box.height!==submitted.height||
        !sameShape(targetShape(gl),submitted.shape)||!trianglesReady()||
        Number.isFinite(submitted.frame)&&renderer.info?.render?.frame!==submitted.frame){
        invalidatePresentation();return false;
      }
      return true;
    }
    function render(o={}){
      invalidatePresentation();
      const q=o.solution??o.snapshot,gl=renderer.getContext?.();
      if(dead||q?.ok!==true||!q.geometry||!q.groups?.a||!q.groups?.b)return false;
      if(!contextLive(gl)){dpr0=0;return false;}
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,dpr=Math.min(root.devicePixelRatio||1,W>=870?1.45:1.66);
      if(W!==w||H!==h||dpr!==dpr0){w=W;h=H;dpr0=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
      const initial=surface();
      if(!(initial?.width>1&&initial.height>1)||!contextReady(gl)||renderer.getContext?.()!==gl){dpr0=0;return false;}
      if(current!==q){
        current=q;spin.rotation.y=q.geometry.rotationRad;
        spin.userData={geometryRotationDeg:q.geometry.rotationDeg,worldPrimeNormal:q.geometry.primeMeridian};
        sunward.fromArray(q.geometry.sunward).normalize();
        for(const [id,node] of Object.entries(nodes)){
          node.normal.fromArray(q.groups[id].normal);
          node.pin.position.copy(node.normal).multiplyScalar(R);
          // The mounting is bolted to one patch of rotating ground. A
          // shortest arc aligns only the up axis and lets a square stud
          // spin about that axis near the opposite meridian. The allowed
          // latitudes (±60°) always have a well-defined geographic east.
          radial.copy(node.normal).normalize();
          east.crossVectors(pole,radial).normalize();
          north.crossVectors(radial,east);
          node.pin.quaternion.setFromRotationMatrix(siteBasis.makeBasis(east,north,radial));
          guides[id].update(q.groups[id],node.normal);
        }
        sizeStuds(q);
        scene.userData={referenceHour:q.referenceHour,parallelLight:true,notARealBoundaryMap:true,
          idealClockOnly:true,noDST:true,visualColorDoesNotMeasureTime:true};
      }
      grid.visible=o.showGrid!==false;rays.visible=o.showRays!==false;
      fit(o);scene.updateMatrixWorld(true);
      frameFrustum.setFromProjectionMatrix(frameMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      const earthInFrame=!sphere.frustumCulled||frameFrustum.intersectsObject(sphere);
      // A render invocation alone is not a new Earth frame. On an actual
      // lost/empty context or silent return neither rays nor pins are pickable.
      const before=renderer.info?.render?.frame,initialShape=targetShape(gl);
      const done=watchEarth(gl,before);
      let receipt;
      try{renderer.render(scene,cam);}finally{receipt=done();}
      const after=renderer.info?.render?.frame,box=surface(),finalShape=targetShape(gl);
      if(!receipt.frame||earthInFrame&&!receipt.earth||renderer.getContext?.()!==gl||!contextReady(gl)||!box||
        box.width!==initial.width||box.height!==initial.height||
        !sameShape(initialShape,finalShape)||!trianglesReady()||
        Number.isFinite(before)&&(!Number.isFinite(after)||after<=before)){dpr0=0;return false;}
      submitted={gl,frame:after,shape:finalShape,width:box.width,height:box.height,earth:receipt.earth};
      drawn=true;presentedView=o.view;presentedPlacement=o.movingSite==='a'||o.movingSite==='b'?o.movingSite:null;
      return true;
    }
    function project(id){
      if(!hasPresented()||!nodes[id])return null;
      const u=nodes[id],p=u.pin.getWorldPosition(pos).project(cam);
      return {x:(p.x+1)*w*.5,y:(1-p.y)*h*.5,visible:u.side==='front'&&u.inFrame,side:u.side};
    }
    // Polar time-setting and geographic placement share the presented
    // camera ray but never act on the same view or the same gesture.
    const dialRay=new T.Raycaster(),dialNdc=new T.Vector2(),equatorial=new T.Plane(pole,0);
    const pickPoint=new T.Vector3(),earthBall=new T.Sphere(new T.Vector3(),R);
    // Authoritative sun and clock directions remain in world space. Placing a
    // geographic stud instead uses the material coordinates of the rotating
    // globe. First require a real visible triangle, then use its precise round
    // surface rather than the tiny chord sag of the tessellated planet.
    function siteContact(clientX,clientY,expectedView,selectedSite=null){
      if(!hasPresented()||presentedView!==expectedView||
         !['orbit','sun'].includes(expectedView)||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const box=canvas.getBoundingClientRect?.();if(!box||box.width<2||box.height<2||
         Math.abs(box.width-w)>1.25||Math.abs(box.height-h)>1.25)return null;
      const x=2*(clientX-box.left)/box.width-1,y=1-2*(clientY-box.top)/box.height;
      if(Math.abs(x)>1||Math.abs(y)>1)return null;
      dialRay.setFromCamera(dialNdc.set(x,y),cam);
      // A labelled clock explicitly chooses one geographic site. Other
      // screen annotations block the underlying surface; never ray through them.
      const tag=dialRay.intersectObjects(captions.children.filter(o=>o.visible),false)[0];
      if(tag){for(const [id,n]of Object.entries(nodes)){
          if(tag.object===n.card)return {kind:'card',id}; // explicit A/B; also works at one shared site
          if(tag.object===n.minicard&&n.pin.visible&&n.cap.visible&&!current.samePoint)return {kind:'pin',id};
        }return null;}
      if(!submitted?.earth)return null;
      // During an explicitly selected placement, the fully softened Sun
      // is just the existing see-through direction cue, not a second solid
      // planet. A partly softened or opaque icon retains its normal block.
      // The real globe, labels, poles and studs still determine ownership.
      const candidates=[sphere,...(selectedSite!==null&&presentedPlacement===selectedSite&&lamp.opacity===.17?[]:[emblem]),...ends.children];
      for(const n of Object.values(nodes))if(n.pin.visible&&n.cap.visible)candidates.push(n.cap);
      const first=dialRay.intersectObjects(candidates,false)[0]?.object;
      for(const [id,n]of Object.entries(nodes))if(first===n.cap)return current.samePoint?null:{kind:'pin',id};
      if(first!==sphere||!dialRay.ray.intersectSphere(earthBall,pickPoint))return null;
      spin.worldToLocal(pickPoint).normalize();
      const deg=180/Math.PI,latitude=deg*Math.asin(Math.max(-1,Math.min(1,pickPoint.y)));
      if(Math.abs(latitude)>60+1e-7)return {kind:'outside'};
      const snap=v=>String(Math.round(v*10)/10||0);
      return {kind:'surface',longitude:snap(deg*Math.atan2(-pickPoint.z,pickPoint.x)),latitude:snap(latitude)};
    }
    function polarGrip(clientX,clientY,begin=false){
      if(!hasPresented()||!submitted?.earth||presentedView!=='top'||
        !Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const r=canvas.getBoundingClientRect?.();
      if(!r||r.width<1||r.height<1||Math.abs(w-r.width)>1.25||Math.abs(h-r.height)>1.25)return null;
      const x=(clientX-r.left)/r.width*2-1,y=1-(clientY-r.top)/r.height*2;
      if(Math.abs(x)>1||Math.abs(y)>1)return null;
      dialRay.setFromCamera(dialNdc.set(x,y),cam);
      if(begin&&(!dialRay.intersectObject(sphere,false).length||
        captions.children.some(c=>c.visible&&dialRay.intersectObject(c,false).length)))return null;
      // Project the north sight ray onto the equatorial plane. For this
      // orthographic view its x/z are exactly those of the touched vertex.
      if(!dialRay.ray.intersectPlane(equatorial,pos))return null;
      const d=Math.hypot(pos.x,pos.z),pixel=(cam.top-cam.bottom)/h;
      if(d<Math.max(.15*R,6*pixel)||d>R+pixel)return null;
      return {x:pos.x,z:pos.z};
    }
    function destroy(){
      if(dead)return;dead=true;invalidatePresentation();own.forEach(a=>a.dispose());own.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=old??'';
    }
    return Object.freeze({render,hasPresented,hasLostContext,invalidatePresentation,project,polarGrip,siteContact,destroy});
  }
  return Object.freeze({create,defaults,radius:R});
});
