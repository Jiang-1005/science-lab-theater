(function(g){
'use strict';
// Deterministic pre-baked mineral texture authored by the physical face
// sampler retained below, in lossless predictor/nibble/RLE format.
// Set the maintenance-only constant true to regenerate the exact linear
// RGBA (SHA-256 d3034daa8591c6bdcd82c150f208b6421d173325512a8471451e53e542bc6001).
// Production loads no external asset and never executes the spatial bake.
const BAKE_MINERAL_ATLAS=false, MINERAL_PACK=
  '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'+
  'CJSzz7tldkh/s/sOAo4COPxvyPxNRmj6765WZ3WGaD/DFiZPyPxUhn1GZB/xd/4P2leILfyGpZ4CjgJDVfw/zPxv0G/C/Q/S/UZGyfyvz5x/wUdv3fz/yvwk'+
  'WoYS3X/LMfvw37b8P6z6VLv7Ab4C/i4C0f4v4SI/yk/VW6/Y/c/g/ksPyWxURvyP1f3P3f0UafyVj7n76fyVGJ/E/O/P/e/f/RgPzP0RjgL+LgLGIPtfvbjX'+
  'oXf979v9n9ccP8b9PYq0ZP2/1P1l/So/wPv8/I/H/DJfvXlYD6f69zIuAvy+AlX8f7d2V1MWdfo/r0+nXZdntvxfyfwfsvwV++uH+9++jCX7P7T7WfsfuEFf'+
  'u/uTSOA/xeAvq4IoT8zKjP1f1f3/5y/QZdSAaP3TS/2n/YNf1TP7b7iPpPso+s/DM/t/z4/GP8n9vPzK4C/Q4C+9H8yPu2n7gvmvulVUb7dvsIQpho+2+t/L'+
  'P8qlVkvF/KlVp3+8/i/Sl5M9OeAk4Cz+/98Yfa/w/LRfoPk/s5oPsd/Et1/oH/z/D/Wf9jJhVjiPvfxY+qr7Vvt2anOJXgP8/gL71eAlVYX536vgJ1ZfvYxv'+
  'yc+3Zk+8i2dsFmf9T/GGXgJ/3QM1/U/LjgL7DgIPoyFvoKz778t3/Sj8qpH8wYInRF+/xc+7/Dn8P8CJhzJxCBr6P6H6YWVDzgLOAv3v1SNX++z879U7tg/Y'+
  '/Q/F/Ds1eVWPutLc/Fev04b8T7b8e/1X/dX8b9z9v9Okh/w6/K4CngKKqPzfzL/fi/3v0P3iCpBFa5WG/l/2Y4U0oF+0j8RAmNdof7B0+6l3+w4C/K4C+9+q'+
  '+p+lqZtqUnf6z6x9T6r6b6OFEl37P6/6t4f7CGeDxXV5+7+6+yioVIXgfAn8T808/h/s/a/W/Hz8/P3Cr81Cc3/ob979v9jP4UVV/RxBr7L66PwPyfvx/G/K'+
  'K0r80/yj4CfgL8j8b8BPvIgsJkH7X7KFD7P7X6yGpnn8z9b885ZWWPxPxJV3h3/I/hGNI2PI4CDgLf6P4D/bGf2P1vyif6j6n7GIH7v738aFY6/2/0gMVFNV'+
  'qR/J/Gj8NPvD+0dalDWX4CLgKGTgJXVPovpmH65mVbYH/As3j7GPuVdm/Gw1f+j+5bpFSP17dF/E/G4D3gL6mk+q+oy9L8P9v8v9Kv1s/Sb6n8T6376frlO/'+
  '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'+
  '3m/T/b/Y/ai/1G+1z9D8YWZ7JvwK/D/COPxF39n8lvuvyIH57eAvvuA/w+A9T6+/pPpr+yqzb9L7RldmX8Qv6v5f5p/NNjv8bY+t+9er/K0qZGkPv2fgIOA6'+
  'NMv+G3eXVDF2Evy4V0Y2/f/hV4X8/8L8LVZYz8n79GdXovzBJV4CngJ0+w+/VVaYdjdm+5b7dXLE+r+mb8wvuxZ5/M+/VlQ1V3KWT+n9eGWojgL9LgL9P9MM'+
  '/PEvv5+y+9+2+8+/D8D91H/dtQ/Zz9AGL6j75vvIBo++/L/MT8O/zfy6z8r8r9ufxTHKDgL9vgJTH8IXj7v6/Mz6Z7a/r1H8FQVT+4+i+w+0/G+8+wr7y/0/'+
  '0P1WT8O/xv0Y/R/D/R1v4v1E/q/s/c4C3gLJYghVef0ZqNMfr/w/zIVTFX+1Qov7mvzPyfxwkmP8gPzY/Cf7n8Kfqvx/3H/g/S4C/c4CEAz8D63621nJSYb7'+
  'D7+qSVVGVWv8H7H8Lf1vx/xVL7yx+r+o+q+0/X/PP87CYPwPt54C/N4C/FRoWGww/ccp/Jj75v3jv9XdEqFz+5/AdjVvx4V0Ymc3H8s8BM+p+p4C+54CdYh3'+
  '+7/BoFQ5E6b8H7ZThHj9Nf5XXDdEc438T71T/Ac8iNU8+6OuAj4CqXVEpHuyJWhF+1P8krVnh0S/3LmINEVk+5H7i5VWVfwc2l4CjgJW++/FQkichEZT+1TD'+
  'j7ROAk+1v7vYWAV2cTN3aRRAuMdY+74C/Y4C/Ldfv/wfxvyfzz37D8Nd/a/f/m/m/N/Y/Sd5/Bp8v677D7hqmxgT/Lj8A1b739T838Avumv7kvweAv3+AiH7'+
  '8s+nv637H8H6z6+ZI4/C+xAXSK+s+v+z+0X777776DH8Mvsfzv0kMvxPyL/O+7/Y/T/P/Kb8ovxOAv3+AhKnpj/YT9P8ypEvy/1fyfzPzT++/FT7+G+sdzX7'+
  'xz/Uv8AHLPsi+of6uftvtH/A/D/ICv2OAvxOAvv6/A+x+p+vb6L7UhNVavufsV+n+zljeIh/tvvvy/zPyfyv0L/Sj7/7WfsY0PwPxPz/w3xqvPweAvzuAi/I'+
  '/Ch3b+f97/X9Fl+1r778Wf2X/f/Ul3evuPtTBMUvqvtvyk/P/EdDOzh2ZWf7v777DgL7jgI2+xL8B1z8b6P641IzaPqfuy+X+wZa/f/aJ3eXQbj7r+T8g1UR'+
  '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'+
  'vgJOAsZQl1f8v7tDYN+/JvvftFVcc5f7T7kYU1r7z7n8GjUzL737v71PvvwcaJteAh4CJaJsVv1qYg/MV/x/0Dn8v8t1b8j8r8j8czJXh2f7b7X7H6hk+d+k'+
  'Dfpvp1+2/BZV4DfgL8c1RV+2+0aGZIp2ZH+h+iZXVj+i+vVfyruGdm/Y/H/IX9L8P778KPyfzGZ3b7fgJOAtX5r7BfsIiLcjEt/RZlZpd3/q/U/JL854Zyj7'+
  'F8y/tvsJiH+u+miVhUTgL8DgL9W336/724T6n629iY+z/IUfv/wV+9z8z776n7T5b6j6a/q/ubb9T8X9GYR2r9Gfuvy/vFBbf7zgL+TgL+Qvzft/sPsvwvw/'+
  'rvvh/GpPuln9P8X9n+D+cv5f4/3Q/G/XD9b+A8/Z/Xq/4f0vxPvv1dZj/R/af+JCUF/A4C/k4C/X/KhrT6n6/7Nvxv0P4cpf4/1M/t/W/Jx/ziX7J/vfyBuP'+
  '8G/x/U/A/OEWL7L9T+/+NWYmn+D9P8DgL8DgLN/WcPt3ZXL7b7n9D9rC/QI5QP0LP8X7xvxPzMFfvPwPyTT8HSaBTIgGWEmk4C/K4C/e/kF2lPxc/V+t+imv'+
  'vPz/yE/b/BD75siHf7fPv4JXlodGVBT8Yt+/V4dDTOAj4DljcxgcGzsL2/1Pyq+9n82Vc2T8KK+f+mZjaJxlf6L5v6H5X47653SoDgLOAi/CnD+a37IPz/xX'+
  'OKvDP6L5H6RUlmP5f7cEGIpVRF/PFfy8tXasNt/QDgL53gID+ZVI+uXai/x7D80VVliohf3f19v9CHd6H8D7EPsvs/soK2n6mWa3Y04C+z4C+sH6X6n6/6/7'+
  'xfvPvfuqF6/s/p/dT8qB+8+wT6gvrvqvqfpU+xP6367A/ID8n7+Pw0QP2D/Dz738CA+1LgL8vgL8Svyo+4j7r8X8f+D9z8ophUhvzPyvx3n767+2+3+7+8/Y'+
  '/kv+4v2fzdr+AP0PySyY/C+8/S/FuPyL/H4C/L4Cn7z7D7St+2P7D6+XL8z8kN+++8++/C/E+/Bs+4+7b8/7MBMH/W/Q/M/H+8WvvPvPvvwvx9tfv2gPt/s+'+
  'Avx+AjX8Rs+/XDO/0C/M/G/Y/e/m/ref/P6f40/YmGKJvf6D/n/Z/Dz8AoqfxVr8v9IPy2T7n6z7bgI+AsW0/Fj7X8L9H7367637R6/MtPzfz/xvu5qHf7ho'+
  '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'+
  'P8K/vvzf2/ynav3w/Md/5P26WDljejd1SOA/2uAvzmX8sfzYWPz3+++w11aDOGZXZgmXZ4aj4DeTVmVlVXRn4D+34D+r+++/UXh/u/uvutVTx/wPw1s/0baf'+
  'xvvj+1+2NqqftqKDh2+3+5X8P7b7VFbZPgL5DgL6z7XEioUlDWaE/1AGh1BHu/3/ywUqqfzPzc/dwniUK4bDB1+7+74C/I4C/DIBL7/N/QxmVA/GEkON1vuv'+
  'tid3epVPmAv6L6iVZ7+ni5qYJmVeAvu+Ar/N/bbHYwB2Z2VnmBPI/e/tb94jJ8/k/n/psP2vy6X8n7khqZb8X8nBBPvOAvu+A1R539NURX/Sj9h/xw37H7h8'+
  '/j/YJPyw/K/K/MnJ/dhkX9aKFGH7LM+/Fl/LqOAvvOAn/F3SllT8L737c1Zlu7VkZkZV+l+n+qV3ibqoVVW8pvs6/B+3MzXgKOAnj+YQQoQ4lsRYU/2f2VRp'+
  'Io+8/A/CmF/U3Pya/S/Vj9r9t3ZbgjJqV+Ag4CxT38r8hcgV/C+8+7NVZoN2dVbBJ7/h/kVVZUaXhYdURUN3Z+Al4Ch/ubZlgfx/t6dkZXVWZ3WEd4+v+4Rn'+
  '4C/Z/SdndkZ/utd2dV4HpHdSZJl0Vlf+j+6XYkmE39NnRmVnd1OHZ1d1VWaWkX4C+24Cu8deAjanZy/Pf8CZb7/7c2V7Bol2+b+XVCMEdC+epvqlvPsGZ14C'+
  '+54CRbFUd5hABIl2Zz392R/bn9qN/dRWZ2mP1fz3/E+++6+2+0n7f7tlWYvOAvueA6uU/H/Cf9L8P75Pw/y/v3+//J+0oWQf16X9b979NENB/PVod/y/0LcX'+
  'r7n7CHT7Z4jgL8LgJSVp/G+7Vs/Ej7dlU/sfq/p3jM+1++KVplNFU2RZfgIvqAbT+u+vna4D/Y4Cq4ZWVDKaT+V1cxFv3L/Ne3T7j7DZpvy8H7mZ+6/N2G/l'+
  '/cS4IjZz3gI+AqMlz8A/xqiEozL7P8Rs/LZ+A/4f2P1nunVXNa/SqmhYVEU0VofgL6ngLfswO1eg+++/OESH++kWdneCrM0fuFf7sv1PzMiXp1MfrPr4n8T8'+
  'Ax4D+c4C+qxMP9xIj9XAFj/G/d/rxX/KH8FitP1f3fy/vlommq/UjHT8c3D838FY/Dn9X8TgP7DgIgJ6ukRGdYSo/IJGZGml+qstiYdlMjh/ltQzKVd3eHTg'+
  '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'+
  '4C/Iqikl/ZR5h2JVT9XPw9QiaLGhVpp2RUC1f7DKj7j7yn++PP3f3uAk4CT7b7D7H7n8Kvrfw/zvvftsPP0aQGFxdHbYhllPvfuvtXq9/L/P/Sp3U/v/svqQ'+
  'ZPrR4C/V4C/FnHSjdG/A39v9P8yC38v8+fyvuPwURMQ7ZT+o3R+4ZpmQ+r+jeHKvu/tEp+Av1eAv1fwalh+m++j7n8L7X6z6v6r6r625/WlftFr637X7ufzf'+
  '0/xvw/wPpvxfzfzvz4/O/OxP0E/RLfxf1Xc/tw/E4C+v4C+9/Btl+5+yjgJ1VVn8I5b7mUdF/FOP0v1/2PzPyDgzZnWIQSVk+x+wQ/sZ4C/K4CerT9XFVYWP'+
  'rPyP19D9ppNf0P6FVmh4iFg0wj/O/FCf0vxGnX/MX7xi/ATgJ+Ay+x/BWlVlVmc4dlL7ywVPrfofovqFVqghTYo6lQyL+weBBpjgP+/gL8oodUVvwfv/1/vD'+
  'f739P9p2/T/M+7WCpowWNGX7X8OX+vb85X/TX7r5z7Vqiyd14CLgKrhGJwompfx8ZFz+T8aPwJNYj8z91FaZ/E+6dENmcD+z38r7b8FQT9dj4C+14Cn7n6ly'+
  '/B3879H9P9S6L838v8uf2f7v3jz9UxVG/VTMk/vFghL7cvws21P7PPq5T5/6tOAvt+At+403emFPwq/A/T/U2hEbz9r9gfwhL8nE/O2v0fv0j78TP7Ad+qu0'+
  'KB/DtfsY4C+34C+t/C/V/KWfyPxzT7W7Z2H6H6P6WPpvortvovlfh1r6bfsfsvq/pfvPxvzrb9M/zTEp/E/HZ/wnj7XgL7LgL7H676on+v+e+4khFnayHHf8'+
  'YVaHRfyfxfwT/AuRMlVTQU+82PwqxS+zBeCYz9ZXZWf64LKXg5X+n+teAnZnaP4P4EKs/Lw4OXVYRkZ2fgJ+A738M1pUZVZ2Z4ivuytVfY+mV1V3+a+Yl6N3'+
  'iSY5VVV3SeAv0eAvznVUNI+138T7qG/JL9py/ZCGVXVjk3cm/C+/pFWVT8h/uU+9+3JouP1v3+AvxOAvzVdxx1VVN/z/yjVlT88Pzv0lYz/S/Yp3eFhpJEZn'+
  '+wD7aftvundvyqXgL6HgL6/6j6M/nshqn93+P9y/6PzC+//T/Z/ZP8dDiIj7f8ZnjLo4krj8dEFpiN/C+t+Y+s4D/L4CD738CERzyDL8r8s2Rlg2aN/Hz9z8'+
  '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';
let cachedMineralRGBA=null;
function decodedMineralRGBA(){
 if(cachedMineralRGBA)return cachedMineralRGBA;
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',lookup=new Uint8Array(128);
 for(let i=0;i<64;i++)lookup[alphabet.charCodeAt(i)]=i;
 const packed=new Uint8Array(MINERAL_PACK.length/4*3);
 for(let i=0,j=0;i<MINERAL_PACK.length;i+=4){const a=lookup[MINERAL_PACK.charCodeAt(i)],b=lookup[MINERAL_PACK.charCodeAt(i+1)],c=lookup[MINERAL_PACK.charCodeAt(i+2)],d=lookup[MINERAL_PACK.charCodeAt(i+3)];packed[j++]=a<<2|b>>4;packed[j++]=b<<4|c>>2;packed[j++]=c<<6|d;}
 const pixels=new Uint8Array(512*256*4),N=pixels.length/4;let nibble=0,p=0;
 const next=()=>{const a=packed[nibble>>1];return nibble++&1?a&15:a>>4;};
 function predict(i){const x=i&511,k=i*4;
   if(x&&i>=512){const n=pixels[k-4]+pixels[k-2048]-pixels[k-2052];return n<0?0:n>255?255:n;}
   return x?pixels[k-4]:i>=512?pixels[k-2048]:194;
 }
 function assign(v){const i=p++*4;pixels[i]=pixels[i+1]=pixels[i+2]=v;pixels[i+3]=255;}
 while(p<N){const code=next();
   if(code===14){const n=(next()<<4|next())+1;if(p+n>N)throw new Error('Invalid mineral tile run');for(let i=0;i<n;i++)assign(predict(p));}
   else assign(code===15?next()<<4|next():predict(p)+code-6);
 }
 if(nibble!==packed.length*2)throw new Error('Invalid mineral atlas length');
 cachedMineralRGBA=pixels;return pixels;
}

function build(T,parent,{w=9,d=6.2}={}){
 const root=new T.Group();root.name='Geography left aperture | sectional rock specimens';
 const openingLeft=Math.max(-4.12,-w/2+.31),openingRight=-1.64;
 root.position.set((openingLeft+openingRight)/2,0,d/2-1.68);parent.add(root);
 const material=(color,roughness=.89)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 // Keep the frame and the rock physically separate even where the original
 // dark bed and steel shared one colour. The specimens remain illustrative.
 const dark=material('#51483e',.78), charcoal=material('#51483e',.94),umber=material('#86604b',.92),sand=material('#b09470',.92);
 // Bake one finite, shared atlas directly from the model's three-dimensional
 // surface coordinates. The texture is illustrative mineral mottling, not a
 // sampled geological formation. Six vertical/cut-plane directions and the
 // original bedding boundaries use the same continuous spatial noise field.
 const TW=512,TH=256,tile=64,pad=3,inner=tile-2*pad,pixels=BAKE_MINERAL_ATLAS?new Uint8Array(TW*TH*4):decodedMineralRGBA();
 if(BAKE_MINERAL_ATLAS)for(let i=0;i<pixels.length;i+=4){pixels[i]=pixels[i+1]=pixels[i+2]=194;pixels[i+3]=255;}
 const atlas=new T.DataTexture(pixels,TW,TH,T.RGBAFormat,T.UnsignedByteType);
 atlas.name='illustrative shared stratified mineral surface atlas';atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;atlas.generateMipmaps=true;atlas.needsUpdate=true;
 for(const m of [charcoal,umber,sand]){m.map=atlas;m.color.multiplyScalar(1/.76);}
 let nextTile=0;
 const {floor,imul,pow,sin,max,min,round}=Math,mix=(u,v,t)=>u+(v-u)*t;
 function hash(x,y,z){let n=(imul(x,0x159a55e5)^imul(y,0x1b873593)^imul(z,0x85ebca6b))|0;n=imul(n^(n>>>16),0x7feb352d);n=imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967295;}
 function noise(x,y,z){
   let a=floor(x),b=floor(y),c=floor(z),f=x-a,g=y-b,h=z-c;f=f*f*(3-2*f);g=g*g*(3-2*g);h=h*h*(3-2*h);
   return mix(mix(mix(hash(a,b,c),hash(a+1,b,c),f),mix(hash(a,b+1,c),hash(a+1,b+1,c),f),g),
     mix(mix(hash(a,b,c+1),hash(a+1,b,c+1),f),mix(hash(a,b+1,c+1),hash(a+1,b+1,c+1),f),g),h);
 }
 function mineral(x,y,z,slope){
   const q=y-slope*x;
   const broad=noise(x*6.3,q*9.1,z*7.5),medium=noise(x*18.2,q*31.4,z*20.8);
   const grains=noise(x*91.1,y*97.3,z*89.7),fine=noise(x*45.3,y*68.1,z*47.7);
   const lamina=sin(q*111+3.4*noise(x*10,q*19,z*14));
   const wisps=(.2+.8*noise(x*17,q*28,z*16))*lamina;
   const fleck=pow(max(0,(grains-.65)/.35),2)-pow(max(0,(.33-grains)/.33),2);
   return round(255*max(.40,min(.99,.76+.27*(broad-.5)+.19*(medium-.5)+.12*(fine-.5)+.055*wisps+.13*fleck)));
 }
 const grid=Float64Array.from({length:inner},(_,i)=>i/(inner-1));
 function paintTile(xs,ys,zs,mode,slope){
   const slot=nextTile++,tx=slot%8*tile,ty=floor(slot/8)*tile;
   if(!BAKE_MINERAL_ATLAS)return {tx,ty};
   // Padding duplicates exact physical edge samples; neither UVs nor mip
   // filtering spill straight into the next specimen's unpadded face.
   // Evaluate only distinct interior texels; pad texels copy their exact
   // nearest previously evaluated edge. Repeated noise math cannot change
   // the material's authored RGBA values.
   // Each true physical face has separable coordinates: x(column) and
   // y(row) for both cut faces, z(column)/y(row) on sides, and the
   // exact bedding y(column) with z(row) on horizontal seams.
   for(let j=0;j<inner;j++)for(let i=0;i<inner;i++){
     const x=mode===1?xs:xs[i],y=mode===2?ys[i]:ys[j],z=mode===0?zs:mode===1?zs[i]:zs[j];
     const shade=mineral(x,y,z,slope),k=((ty+j+pad)*TW+tx+i+pad)*4;
     pixels[k]=pixels[k+1]=pixels[k+2]=shade;
   }
   for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
     if(i>=pad&&i<tile-pad&&j>=pad&&j<tile-pad)continue;
     const src=((ty+max(pad,min(tile-pad-1,j)))*TW+tx+max(pad,min(tile-pad-1,i)))*4,k=((ty+j)*TW+tx+i)*4;
     pixels[k]=pixels[k+1]=pixels[k+2]=pixels[src];
   }
   return {tx,ty};
 }
 function atlasUV(face,u,v){
   return [(face.tx+pad+.5+Math.max(0,Math.min(1,u))*(inner-1))/TW,
           (face.ty+pad+.5+Math.max(0,Math.min(1,v))*(inner-1))/TH];
 }
 const bins=new Map(),v=new T.Vector3();
 function put(label,g,m,x=0,y=0,z=0,stoneFace=null){
  let k=bins.get(m);if(!k){k={p:[],n:[],uv:[],f:[]};bins.set(m,k);}
  const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,offset=k.p.length/3;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);k.p.push(v.x+x,v.y+y,v.z+z);const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);k.n.push(nx,ny,nz);
    if(stoneFace){const {width,depth,maxY,front,back,left,right,bottom,top}=stoneFace;let f,a,b;
      if(Math.abs(nz)>.5){f=nz>0?front:back;a=v.x/width+.5;b=v.y/maxY;}
      else if(Math.abs(nx)>Math.abs(ny)){f=nx>0?right:left;a=v.z/depth;b=v.y/maxY;}
      else{f=ny>0?top:bottom;a=v.x/width+.5;b=v.z/depth;}
      k.uv.push(...atlasUV(f,a,b));
    }else k.uv.push(u?u.getX(i):0,u?u.getY(i):0);
  }
  if(g.index){for(let i=0;i<g.index.count;i++)k.f.push(offset+g.index.getX(i));}else for(let i=0;i<p.count;i++)k.f.push(offset+i);
  g.dispose();return label;
 }
 const box=(label,m,x,y,z,a,b,c)=>put(label,new T.BoxGeometry(a,b,c),m,x,y,z);
 const top=.895;
 for(const x of [-.80,.80])for(const z of [-.192,.192]){
   box('recessed steel foot',dark,x,.025,z,.130,.050,.124);
   box('structural upright',dark,x,.431,z,.056,.774,.063);
 }
 for(const z of [-.192,.192]){
   box('lower stretcher',dark,0,.251,z,1.66,.047,.053);
   box('slab bearing',dark,0,.817,z,1.70,.059,.057);
 }
 box('structural specimen slab',dark,0,.866,0,1.84,.058,.58);
 const stoneTop=(x,high,k)=>high+.036*Math.cos(x*8+1.5*k)+.015*Math.sin(x*24-2*k);
 // These are uncalibrated blocks with physical interlocked layers on the cut face,
 // not a labelled formation, data contour or simulated geological chronology.
 function block(center,width,depth,high,k){
   const knots=Array.from({length:9},(_,i)=>-width/2+i*width/8), fractions=[0,.23,.49,.65,1],slope=k===1?-.25:k===2?.14:.20,maxY=high+.052;
   const seam=(i,x)=>i===0?0:i===4?stoneTop(x,high,k):
       high*fractions[i]+x*slope+.020*Math.sin(x*17+1.58*k+i*.86);
   // Interpolate the exact original tessellated bedding line, not its curved
   // analytical generator, so material coordinates lie on the actual faces.
   const physicalSeam=(level,x)=>{const a=Math.min(7,Math.max(0,Math.floor((x/width+.5)*8))),t=(x-knots[a])/(knots[a+1]-knots[a]);return seam(level,knots[a])*(1-t)+seam(level,knots[a+1])*t;};
   // Precalculate the literal original arithmetic along each true column
   // and row; repeated inner noise still observes the exact same doubles.
   const localX=grid.map(u=>(u-.5)*width),xs=localX.map(x=>center+x),
         ys=grid.map(v=>v*maxY),zs=grid.map(v=>(v-.5)*depth);
   const front=paintTile(xs,ys,depth/2,0,slope),
         back=paintTile(xs,ys,-depth/2,0,slope),
         left=paintTile(center-width/2,ys,zs,1,slope),
         right=paintTile(center+width/2,ys,zs,1,slope);
   const layers=Array.from({length:5},(_,level)=>paintTile(xs,localX.map(x=>physicalSeam(level,x)),zs,2,slope));
   for(let i=0;i<4;i++){
     const shape=new T.Shape();
     knots.forEach((x,j)=>j?shape.lineTo(x,seam(i,x)):shape.moveTo(x,seam(i,x)));
     for(const x of [...knots].reverse())shape.lineTo(x,seam(i+1,x));
     shape.closePath();
     put('full-depth, interlocking stone bed',new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1}),[sand,umber,charcoal,umber][i],center,top,-depth/2,{width,depth,maxY,front,back,left,right,bottom:layers[i],top:layers[i+1]});
   }
 }
 block(-.581,.397,.31,.426,0);block(-.005,.561,.376,.700,1);block(.606,.377,.298,.510,2);
 for(const [m,b] of bins){
   const h=new T.BufferGeometry();
   h.setAttribute('position',new T.Float32BufferAttribute(b.p,3));h.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));h.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));h.setIndex(b.f);h.computeBoundingSphere();
   const mesh=new T.Mesh(h,m);mesh.name=m===dark?'opaque three-dimensional specimen steel frame':'opaque three-dimensional interlocking rock beds';mesh.receiveShadow=true;root.add(mesh);
 }
 return {root,apertureCenter:root.position.x};
}
g.ScienceGeographyStrataSpecimens=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
