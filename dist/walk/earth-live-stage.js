/* Native equinox apparatus. Fixed physical solar hemisphere shells and
 * terminator persist; only geographic coordinates rotate with the Earth. */
(function(g){'use strict';
const R=.617,C=1.619,TAU=Math.PI*2;
// Natural Earth 1:110m physical land v4.1.0 minus lakes v5.0.0 (public domain).
// Existing local geography/earth-rotation-stage.js 768x384 coverage (4x4
// subsamples), resampled by exact area averaging to a 512x256 south-first
// 8-bit land mask. No added geography, national boundaries, time zones,
// physical relief, climate or dated ice cover. SHA-256 of decoded mask:
// 3c6d1828a959f1497a721c3a0179d6f24bace52de54a1447b36daa66fd89a658
// RLE: 0..127 water run; 128..254 land run; 255 followed by partial cover.
const COAST_PACK=
  '/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+rv/x/9//zf+//7//sf+q/6r/qv+u/7z/xv/V/8r/v/+//7//qv+q/4f/av9R/1H/cf+H/6r/uP/B/8//6v7+/s3/'+
  'xoH/8YL/6v/qh//q/7j/qv+A/3j/Vf9H/zX/I/8V/xX/BwL/BP8S/xz/K/8g/xX/Ff8VBP8c/yv/K/8r/zn/bP96/7H+/v7J//v/3/+4/5X/C/88/yD/BP8Z'+
  '/0r/Lv8E/wf/Of+A/4D/nP+q/5//bv8n/wQS/w7/Of9A/07/av/N//j+/v7G/+j/s/+q/5X/fP9RAP8H/yv/Of9H/yso/yP/3P/q//j+g//t/8r/+P7+vv/4'+
  '/9z/sf+V/0z/CTP/fP/7/oD/+v/o/83/o/8rAP8O/0D/av+c/7r/z//j//H+/rH//f/s/8j/qP9x/zn/BzX/B/9V/3j/w//7+//j/83/n/98/1D/Pv8j/wcF'+
  '/xD/Jf85/0f/XP94/67/yv/V/9X/1f+//6r/qv+O/3j/Vf+H//j+/qH/+P+I/0X/Hv8FNv8c/1X/jv+V/6r/rv+4/5z/Y/9x/5z/vP/V//Tq/+//1v+4/5z/'+
  'cf9V/0D/K/8n/yD/Lv8r/yv/K/8y/0D/Jwb/Av8T/zX/QP9A/0D/QP88/yv/IP8Q/wIF/wf/K/9V/1X/Vf9V/2r/gP+q/7X/w//R/9X/4//q//T+/pD/3/+R'+
  '/y4//wT/DgP/Ev8r/1H/quP/8f/V/7H/qv+D/2D/Rf8s/w4E/2f/mP+u/6r/h/+A/7//6v+1/xwF/xP/l//f/+r/6v/q/+r/5v/V/8r/uv+s/4P/YP8r/wcK'+
  '/wv/Gf8n/yv/Of9A/0r/Vf9q/5z/6v7+jP/f/zIy/wT/HP8+/0L/QP8ZCf8V/xX/Ff8c/zX/Tv+K/9jg//T/uv9ME/8V/4D/bv8SB/8O/zL/cf+1//uH//j/'+
  'Qwj/BP8g/yv/K/8p/xv/Ff8V/wv/Dv/N/v6O/8z/MDD/B/98/8b/6P/s/8b/NQP/K/94/4D/h/+q/6r/v/+//7//xv/f//jh/+b/av8i/wIi/xL/jv/0hv/4'+
  '/ycI/yD/rv/V/9X/0//F/7//v/+1/7j+/o///f/T/4f/gP+A/2r/Sv8u/xUo/wT/Uf+q/6r/eP9H/wcA/wT/Lv+D/7z/+Oz/9P+K/0f/QP9A/0D/J/8HIP8y'+
  '/7j/1f/o//r/6P/a/67/XAn/Ff+V/9j/5v7+mv/4/7//rv+f/zUv/xz/uIX/4//V/+Po//H/6v/q/9X/Y/8LIf8V/yv/Pv9Q/z7/MP8LC/8O/y7/PP9Z/3X/'+
  'o//c/v6V//v/kf8V/wQx/yP/av8n/yD/K/85/1X/RwL/B/81/2f/of/I/+r/6v/74P+//3j/XP8y/yv/K/8r/yv/K/8jN/8j/1z/uv/T/+r/+P7+j/+V/wdB'+
  '/wX/Hv9A/0D/5uD/8f/q/+b/2P/V/9X/1f/V/9X/zf+A/0f/HDb/EP8p/0D/Tv9c/3j/gP+A/6P/qv/c//j+/of/o/8HRP8j/8P/0f+1/6b/vf/P/+r/6v/v'+
  '//2r/+3/5v/q//GD/+r/3//Y//Ss//H/yv+u/4D/Vf8n/wQ7/zX/YP+V/7j/2v/2/v6B//T/g/8e/wJD/xn/J/8OAP8T/yX/QP9A/0X/U/9j/47/uP/qof/f'+
  '//v/4/+x/4D/av9D/zz/QP9H/1X/Vf9V/1X/QP81/zz/vLD/+P/R/24+/w7/MP9T/7H/8f7+gP/4/8X/YVH/HP9H/0f/K/8u/0r/QP8c/xX/K/8u/0r/Of8r'+
  '/yv/IP8Z/wQA/wf/Of9R/1X/Tv9o/4H/qv+c/3z/g/+z/9b/vf8+AP8VCv8g/2r/gP/VmP/0/9//6oT/9P/K/8H/z//q//uO/+r/gP8ZPf8T/17+/oP/v/+V'+
  '/0r/HP8Q/wJX/wT/Q/9q/0P/Gf8EAP8c/4P/gP9V/0f/Iv8JA/8J/yz/Hv8CC/8V/6aF/8P/YP9V/1X/gP+V/7j/1f/j/7j/qv+x//iB//iB/6r/gP94/1z/'+
  'Sv81/0f/uP+1/4P/gP+A/0r/IP8X/yX/QP9g/5z/uP/V/+qL//j/gz3/Hv+h/v6F/+3/xv+v/zd5/zL/h/+B/5f/tf+x/4P/Wf8r/yv/J/8LB/9M/4z/J/8E'+
  'Ef8V/xL/BP8r/z7/MP8Z/yf/Sv+O/+2G//P/Vz//Dv9A/3j/qv/c//vx//v/+P6N/+r/Of8Eef83/7b/vP+x/4f/gP9c/2r/Wf8LB/8C/wIS/2P/v/+8/67/'+
  'xv/o/9r/v/+x/0D/BP+fhv/B/xdC/wf/Mv+D7//m/4P/Uf9O/2f/yv6M/9j/QH4h/yP/gP+1/7//0YP/rv8r/+OG/4pG/07/nP+c/0cA/1n/3//R/3X/Wf94'+
  '/5X/rv+8/6r/Wf9g/5//vP/N/9z/6tn/9P+H/wcB/wf/o//t/ob/6v/c/7//pv9j/xV+I/8L/xX/LoP/fP+qhv/N/ydL/wT/Nf8nA/8E/xL/BAL/Ev8j/zL/'+
  'QP9j/5X/uP/qg//G/2P/fP/Ygv/4h//7/8P/iv+m/7H/zf/V/9X/1f/qt//G/3z/DgL/Dv9D/+r6//v/yv98/2D/Z/9g/1X/Vf9V/1X/QP8y/xX/BH4o//uA'+
  '//j/lf9uhv/P/ylh/0f/av9O/04C/w7/Wf98/27/Gf9R/3z/jv+q/6r/lf98/2D/PP8EB/8L/y7/eP+m/7//zf/4hf/4/8r/xv/tpv/q/4f/PP8LA/81/6P/'+
  'v/+//83/3P/07//7/+r/4/+8/2r/IP8EfjT/kf/x/67/Gf9D/+OD//v/0f9F/wJ+A/8E/xX/I/9x/+qB/8P/iv+V/2P/IP8c/2D/xqf/1f8yBP8E/xX/Ff8j'+
  '/zL/av/m6//7/8r/cf9R/0D/Of8Zfjz/Mv/7gP/t/5H/I34K/zL/fP9ZB/8Z/1n/jv+u/8X/4aH/kf8LCv85/73/3f/73f/0/9P/uv+f/4P/XP9A/xwA/xX/'+
  'XP8jfkL/Ff/7gP+8/xJ+Gf8E/xv/N/9u/6b/zf+/kP/4/5//YP9V/3H/1YD/0f+1/5X/gP9c/1X/FQz/E/8z/1z/tdr/6v94/0r/Kf8Qfkv/I//V//v/+/+u'+
  '/zD/BX4e/yD/bv+D/6b/7Yf/6v+x/2r/K/8OA/8H/wcX/yP/Tv9V/1X/av+A/4D/jv/c//v/tf+K/27/df+A/4D/fP98/4D/XP81/1H/Vf9q/4D/Y/+q//GF'+
  '/9r/wf+//7//w//R/+T/+oX/7f/q/9X/sf+H/2P/Vf9q/6b/34H/9P/q/+///YD/8f/k/+T/+4j/0//B/7//v/+//8r/1f/V/9X/1f/V/83/vf+FflD/K/+D'+
  '//iA/9r/k/91/yd+H/8H/2D/uP/4hP/0/27/Dij/Sv+A/w4O/w7/Tv/D//uB/+r/h/8w/xf/Ff8V/xn/J/86/17/yv/7gf/x/5X/Q/9A/yv/BwP/C/81/1z/'+
  'Y/9K/0D/Rf9T/1X/R/86/zr/Vf91/4D/lf+q/6r/uP/jgP+4/yn/F/8V/xX/Ff8g/yv/K/8r/yv/K/8j/xP/BX5S/xX/cf/cgP/f/zV+Iv8H/yP/Vf9V/1X/'+
  'Of8OPv8E/0r/pv9x/xUK/wv/PP8VG/8O/7X/K35i/zn/o//t/25+av8ELP8c/wR+ZP8O/yv/Zf9X/zX/Y/9a/yz/BH5+fnv/Av8Q/y7/Tv+z/8z/NX5+fn5+'+
  'fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+GP8C/xv/LP8ifn5+fP8g/1n/j//F/9b/zP9x/2r/bv8Zfn5+df8E/0D/nP/t//uD/9H/'+
  'mP9g/xl+fn50/wv/eP/D/8r/yv+8gv+q/yf/BH5+fnb/cf+1/+OA/+//d//Y//H/tf8gfn5+d/9H/8b/9IH//f/o/8r/qv9j/wcI/zL/B/8c/wd+fn5p/xz/'+
  'xob/+P8rCP8L/27/vf+9/9j/gH5+fmj/Ff+/hv/NC/8l/x7/Nf8jfn5+aP9R//uG//j/Y/8gfkH/BP8Ofn4y/3GI//j/tX5B/y7/uP+q/xx+fjD/eIr/bv8S'+
  'fj//Ff+R/1z/Dn5+MP9K/+2J/+3/tf8cfj//BH5+Mv8L/2r/6oj//f/h/2B+fn5z/y7/jv/qiP+s/zr/En5+TP8E/zz/Tv8VfiL/Ff+Yif8Sfn5M/yL/r//f'+
  '//uA/+P/XP8HfiH/IIn/n/8cfn5L/xD/pYP/3P8yfiL/0//Pif/V/yt+fkr/B/+M/++C/6P/BH4h/zD/Jf/4iP/t/0N+fkv/DP9F/7H/+ID/8f+Y/1x+IP9V'+
  '/y7/sYn/uP8s/wV+fin/DP+a//T/g/8gHf8y/73/+oD/4/8jfh//g/9x/5WK/73/bH5+Kf8+/+iA//j/fB7/Hv+vgf+4/yN+Hv9O//iK/47/BP8Efn4p/5iC'+
  '/9H/Jx7/HP/YgP/7/6r/Ev8y/wd+G/81/9+K/4f/R/94/1n/En5+Jv8c/+3/v/+Y/9H/w/8gH/9c//T/g/94/07/2P9u/wR+Gv8e/8iO/3V+fib/Byb/KwH/'+
  'Kf/T/+r/VX4a/wX/jI7/g35+T/8E/0P/r//2gP+qfhv/Q47/o/9V/1X/QP85/xJ+fh7/Bf8l/yL/Av8O/0P/Rf8JI/8E/1n/5oH/+P+m/0B+Gf91jv/4gf/q'+
  '/+P/uP9ufn4b/zz/df+o/8//wf8+/6P/5v/o/3r/ByT/mIP/n34Z/5WV/3j/B35+F/8M/4yF//iC//H/xv+V/yMh/46A/4r/J/8r/2N+Gf8r/+qU/+P/OX5+'+
  'F/8z/92M/1Ug/w7/vP/K/xV+Hf+KlP/D/yd+fhX/Av8Q/4qN/5Ef/xL/kf9nfh//Q//qk/+Hfn4U/wT/BP8+/7b/9I3/3/8VHv+K/+b/En4f/w7/rpH/7/+l'+
  '/zX/Wf+A/5z/av8gZf8O/0r/bP8s/wt+Bf8y/47/1f/V/3H/LhX/Of9R/xX/pv+A//SP/4j/Ahz/K/+D/w5+If9Zkf/a/7P/2P/0gf/4/7Vl/5z/7f/6/9b/'+
  'rv9q/yv/I/85/zn/J/8EfP85/9j/+4H/+P/Y/2r/QP8u/0r/QP8rD/+q/9//Mv9Z//SQ/8z/Ihz/Dv8LfiL/B//0mP+f/xli/xKJ//T/yv91/yt6/xX/sYr/'+
  'c/8FC/8M/2WB/+3/Z//4kf+K/wR+Qf+8mP/4/1xi/0OL//v/1f9K/wR5/2qK/+T/qP88/wQJ/0n/4YL/6pL/7f9x/wt+QP+1mf/q/07/C2D/C43/9P+A/wR4'+
  '/2CM//v/3//V/7H/Z/88/yD/Ff8Z/zz/gP+qmf/q/0d+QP/Rmv/q/25g/2eO//T/df8Hd/+ukP/7/+b/yv+//8P/5pz/jn5A/7ic/0pe/0P/5o//9P9udv81'+
  'tP+xfkD/h5z/vP8cXf+xkf/j/xV1/2e0/+N+QP+mnf+f/xVb/06T/83/Q3P/C/+Ytf85fj//cf/7nP/7/4P/BFn/I//GlP/f/w5y/0D/47X/VX4//yP/zZ3/'+
  'xv8cWP8H/82W/0py/7W1//H/K34//w7/uJ3/0f8nWP9Ol/+Dcf8c/+21/9V+Qf+qnf/G/xxX/wT/mJf/n/8Hb/8C/4H/47X/zX5B/5Wd/+3/WVf/HP/Gl/+K'+
  '/wcO/wf/Q/8SXf8C/zP/v7X/nH5B/2qe//j/Rf8JVf9C/+yY/9X/XP8nC/9g/9+A//H/jv8cXP9Htf+4/yN+Qf9Hn//o/4//FVT/Yf/9mf/4/9H/QAr/xoL/'+
  '+P9cXP+ctP/V/yN+Qv8cof/7/8r/Tv8n/wdQ/4Cc/3wJ/wf/44P/vFz/XLP/tf8VfkSj//H/0f+x/6r/R07/gJz/fAn/QIT/9P8HW/8rs/98fkX/0ab/1f9Z'+
  'TP8L/8qc/2cJ/26F/1Fb/w7/jv/cr//D/0oT/wL/Iv+D/0N+Lv+1p//fS/8E/3H/+5z/Jwn/Nf/qhP+RXP8L/zX/tf/7rf9qFP83/7r/df8Sfi7/saj/Rf8C'+
  'Sf86/+Gc/44L/2r/+IP/zf8jXf8H/07/nP+u/+P/+6j/qhT/Mv+6/0x+MP/NqP/F/yVJ/4H//Zz/cQv/I//Ng//0/1Fg/wv/PP+H/7H/46X/vP81FP8r/yn/'+
  'An4w/9+p/4NI/wv/6p3/+P9u/wsJ/yD/yoT/pmX/jv/4of/I/3B+Sf8H//up/59H/wf/fJ//7f+KCf9H//GE/+3/B2T/IP+1oP/x/yL/An5I/0f/zar/6v8Z'+
  'Rv9D/+2h/6//KQf/aob/R2X/HJf/5P/M//iF/9Er/57/3f8Hfhn/BP88/9Ws/0pG/1Wi//r/z/9x/xUF/1n/9IX/amb/6v+4//iT/+P/Ov8i/6qF/6Yr/yz/'+
  'Sf8VAP8VfhX/DP9J/8P/+4H/+/+8//io/4BG/2Ol//j/bv8LA/8Z/6b/7YT/v/8VZf8n/0f/3P/7j//9/9r/Uf8LAf9A/+qD/9b/LBz/C/8yDv96/4j/Dn4U'+
  '/xX/mv/sg/+//2r/+Kj/o0b/Sv/0pf/q/0cD/wT/IP9K/4D/+IL/w/9KZv8E/1n/6o7/+P+T/zcD/xn/w4P/tv8MG/8H/y7/FQ7/Av8efhP/BP9n/+aF//j/'+
  '+Kn/qkb/G//Fpv+/B/9J/8yC/5xn/wT/Z//4gv/V/7//6ob/0f8uBv+Vg/+RHP8l/3d+Jf88//Gy/6pG/wL/np3/+//m//GF/9UH/wL/Kf/xgf9caP8H/2r/'+
  '44D/zf8r/xX/zYb/yv8gBv+cgf+4/5z/IBz/Cf8TfiT/Av+Xs/+x/wdG/0ed/93/eob/qgn/fP/m/+3/Q2r/B/85/w4B/1X/6ob/fAb/qoH/OX5F/yL/xbP/'+
  '4/9cRv8H/7ic/73/mob/qgn/B/+V/8r/IG//C/+mhv/f/0AF/4CB/yN+Rf+ctf/4/0dG/xz/v5v/jv+chv+fCv9K/0Bx/xX/h/+V/9WA/9z/yv+x/8b/iv8E'+
  'BP9Z//3/pX5F/yv/8bb/vP8ZRv+Hm/+x/3iG/4MK/wR0/w7/qv+c/zL/IP8H/xz/FQX/Ev/o/1B+RP8L/6a3//v/nP8LRP8F/4+b/8r/yob/fH4B/wf/FQz/'+
  'XP8cB/8H/zL/Eg3/Gf8p/wJ+KP88/+a4//v/gP8LQ/8w/9ab/5j/w4X/2P85b/9H/1wC/zn/g/8gH/9j/5X/qv+c/yAN/yD/Kf8Cfij/sbr/+/+OQ/+AnP/R'+
  '//uF/3Fs/xL/B/8E/zz/lf8rAv8H/7z/qv86/xAT/xn/K/88/ysD/x7/qID/5v+H/xkL/xD/hf9g/0B+Kf8r//i7//T/HEL/cf/4lv/c/9yJ/+r/FWj/Sv9D'+
  'Af+D/7H/iv8n/0P/n/+Y/4P/OQD/Gf9V/73/tv9K/wQQ/xX/vP/V/+b/vwP/of/6//H/Z/8SDP8C/wz/Q/9Afij/Ff+xvf9gQv9nlv/z/3r/+In/1V//B/8g'+
  '/yP/K/9Z/5H/xv/V/83/zf/N/5X/HAH/Of8n/wv/C/81/wf/B/81/wQD/xz/Bwz/HP/m/9X/qv/jgv/x/1r/Kf85/3WA//T/fP8HC/8C/yL/aP8p/xL/BH4o'+
  '/2D/9L3/g0L/rpb/vf+Miv/q/wdc/wT/Wf+x/8r/zf/V//iC/5X/Of8j/wcf/1H/3IX/9v/T/+P/+//7/4f/Cwr/C/9D/wn/MP8e/wJ+KP8T/17/+L7/UUH/'+
  'Of/4lf/q/1H/zYn/+v+l/w5c/7H/9P/9/+T/gP9V/0r/h/+H/07/Bxz/Jf8zA/8s/9aJ//H/nP8VAP8V/yf/BAT/Pv9z/yP/HH4s/0z/7L//GUH/lZb/qv+D'+
  'iv/s/0Jb/xn/Uf94/5H/c/8+/wcB/wQf/zr/egP/Yf/2if/f/4r/Gf9g/7//0f+O/yAD/6H/On4u/3X/+7v/+v/W/67/gEH/J//Rlv+K/7GL/3VZ/wT/K//V'+
  'gP+AEf8Z/+//TP8E/w7/rv8uDf8E/wsB/yf/Y//qiP/9/5MB/wv/J/8n/2P/Xv+9/1UB/xn/K34v/5y8/5f/LP8EQv+O//iW/3z/zYv/2P8VWP9q/9GB/4AR'+
  '/wT/0/9F/yv/n/+x/ysO/wf/XP+H/9H/+In/yP8sBP8E/wX/ev+u/1EA/wR+MP81/8O5/+T/iEP/C/9umP+8jf+M/wVV/wn/eoP/r/8FBf8C/xMA/wv/N/+e'+
  '/3D/JQL/HP/j/0D/mP/4/0cD/yv/QP8H/xX/Ff8c/zIB/y7/mP9c/9X/+4j//f/s/8H/iP8HB/8L/2D/UX4z/yP/47T/9P/Y/9X/sf86/wlD/27/7Zj/+43/'+
  '1v8sVf9T/+iD/7r/EAP/C/9D/2H/rP+c/6b/2v/6//3/egH/Ff+j/+3/Q//7//j/BwL/BP9K/1z/B/+x/7//o/9qAP8H/47/+P/x/9z/fP/jhv/q/4H/Rf8X'+
  '/wIH/xL/XP9K/wt+Mv8Q/4H/rrD/xv9q/4D/R/8HRv8C/0yd/+3/bv98/7WH//j/qv8OU/8u//iC//H/sf85BP9Vh/+xAf8S/7GA//H/8/9lDP8H/4f/uP/Y'+
  '/zkA/1H/4f/9gP/0/7j/gP9D/wsL/yv/FX40/yX/z//7r//4/2f/BEn/Iv/Inf/x/0cA/2OJ/6r/MlH/Dv+mg/+x/w4F/4CH/80C/2eB/+//fv8HCv8V/3H/'+
  '6v/q/8b/IAD/BP86/3P/fP9V/xV+Rf8c/7yr/9j/tf/W/7b/YP8SS/9o//2d//3/UwH/qon/vP8LUP9c//GB//r/vf9ABP8C/2GJ/4//FwD/I//q/27/Y/+4'+
  '/3P/FwT/BP8gAf8V/7j/2P/9/+z/lf8Lfk3/YKn/4//N/4D/I/8s/wxN/0L/5J3//f+TAf+Hif/7/3j/BE7/K//cgv/6/2EF/xP/uon/6P8+Af+V/xkA/w7/'+
  'Jf8QBP9K/ycC/xX/Lv9h/0L/GX5P/9yo/zxS/wv/sZ//6v+q//iK//T/h/8LTP8g/8qD/8b/QwX/K//Vif/x/1z/EP8C/1H/iv+A/2r/Yf+T/3j/IAH/Av+X'+
  '/4f/HH5W/07/uKf/uP8ZUv+frv/7/47/GUv/Tv/xgv/4/zn/J/8HBP8j/82K/9z/hf8M/xL/df+j/2P/U/9T/3H/kQH/Cf+z/9X/K35X/yP/6qb/h/8VUv98'+
  'sP/j/07/C0j/HP/GgP/2/9r/w/9q/7X/+P8rBf9Z/5H/gP/th//Y/w4H/xwC/27/Nf8Eflj/n//0pP/q/wdT/zyx/+r/ikf/K/+4gf+s/zP/bv/GgP+1Bv8E'+
  '/wQA/66H/6YM/wt+W/9c//uj/45U/0Oz/5H/EkT/Ev+ugP/2/6z/B/8V/+qA/+T/Ogn/B/8r/3P/4YP/3f8zfmn/Ff/mov/x/05T/zX/xrP/9P91Q/8g/6P/'+
  '+4D/jP8X/wv/kYH/2v8wC/8F/1eD//b/aH5p/wui/+P/OTr/DP9J/7j/v/9l/yz/DgD/B/8V/zn/QP8VB/8g/+P/6v+j/3H/2Lb/U/8CQP8S/7iA//T/gwH/'+
  'Kf/Tgf/a/zAN/3z/6oP/jv8Lfmf/J6H/w/9KO/+M/+yB//r/1v+4/6r/sf+//+P/6v+4/1z/BwT/BP+Vg//7tv/T/yxA/0r/sf+c/2f/EgH/Yf/2gf+h/wwN'+
  '/wv/Tv/qgv/Y/0d+Z/8Omv/7/6b/YP9c/4D/XP8cO/88/7yN/+P/nP9Q/0L/QP9A/4D/9Lz/qir/BP9n/zz/BBj/cYD/9P+q/wcQ/yv/w//9/5r/Dgb/K/+j'+
  '/5X/B35d/zmZ/+r/iv8OPv8H/0f/3JD/+v/s/+r/6v/0vf/4/zkp/0r/+//m/yAX/xX/1f/c/3z/FRL/Q/+z/yUE/w4B/5WA/3z/WX5X/wT/Sv+A/wQA/zL/'+
  '2Jn/kf8LPv8Z/8P/+9X/tf8SKP+Hgf9AFv8L/5H/0/8pHP9x/5X/Sv+YgP/0/99+Vf8c/zn/bv/j/8P/CwD/bpj/+P+j/xU//4PX/+3/QyT/Ff9n/wsA/6OA'+
  '/+r/DhX/Of91/+3/qP8FHP8V/7H/5v/Ygf/NflT/Kf/T//j/xv+M/8j/s/9a/8//qP9o/8yE//v/343/rv8cQP8c/8bY/64j/yL/xf/x/3X/Ff9n//T/bhb/'+
  'Sv/9/+//TgT/B/9x/zL/BA3/E/9J/xIE/xX/Lv8E/3z/4/+fflL/Ev88/6//9v+u/yD/Av8i/3D/l/9J/xP/Av8s/8aD/8P/XP/ti//j/0pB/3X/9Nj/9P8H'+
  'Iv9e//qA//T/R/8n/4r/Ehb/Ev/d/2X/BwT/Dv+4/9j/Tg3/Av8p/2r/EgP/kf9xAP8H/3H/PH5S/9z/8f/7/5wJ/3P//YL/zf9u//iB//j/3P/W/+H/nP9n'+
  '/8P/6v/P/1P/jv85P/8J/4jR/9//xv/k//qF/04i/7WC/8P/Lhn/yP8+A/8C/xv/Uf/RgP/4/1n/Dg3/Jf9s/wsB/xn/ev/h/zL/Of8HflL/B//q//H/3P81'+
  'Cf8p/6z/8YH/+P94/+aB/8P/PP8s/zf/CwD/IP9A/zf/EP9D/yc//1f/5ND/+P88/xz/Ov9Q/3X/w//xgv+cIf8O//SD/4AZ/8//fgP/MP+6/+qC/+3/qv8c'+
  'DP8C/2X/GQH/bv+l/2j/Wf+R/xn/BH5Q/xn/n/9u/9//zf8jDP8H/47/0f9h/wL/pf9h/w5I/yf/nMn/7P/shf/v/2EF/w7/K/9q/6b/mCD/C/+RhP+DGf+4'+
  '/9z/BwL/sYb/4/85EP9c/3X/IP8X/5P/qv8Hfk//B/+j//H/6oD/5v88Df8H/1H/aP8C/yL/Akn/lf/7yf/s/+yF//r/ev8E/wQG/wv/JyD/PP/mhP+8Gf/4'+
  'gP85AP8S/3X/+If/VQ//Of8HAf8e/5r/VX5N/xP/MP9O/4OD/+3/Q13/39H/+/+H/3WA//j/d/8w/xz/BCX/nIb/HBf/Dv/xgP9x/5GK/4AN/wL/Zf+Y/wf/'+
  'K/+A/25+Tf8u/1n/vf/a//j/7YP/9P9KXf/m0P/7/5z/C/+Hgf/2/9r/xv+K/yf/CyP/xob/Ixf/aoH/4//miv9qDf8C/1f/pv+H/9X/3P8ufkv/Ov/Biv+f'+
  'W/8H/3XQ//T/iv8O/xv/xYb/1f85/xIg/xmG//QX/xL/vI3/6P8+Df8M/2X/5P9l/0f/Dn5L/yv/2v/9if/0/3hb/wf/Uc//5v9q/wsA/0L/7If/4/+8/3j/'+
  'Ix3/B/+Khv/fF/8n/9GN/8j/Hg3/TP/k/8X/G35F/wT/MP9X/5z/jv85/zL/bv/jhP/R/3H/fP94/5j/qv+c/zle/5zN/+P/KwL/QP/qi/81HP9V//GH/2f/'+
  'Nf8HEP9q/5H/M/8F/0D/6oz/6v9ADv9x//T/4f9QfkP/B/9K/47/2v/6gf/j/9z/+4X/7f9DAf8EYf+Azf+cA/9K//SL/7//Z/8cGv+ViP/7/9//g/8LD//Y'+
  'gP/d/3f/fP/7i//R/1EP/yv/yv/9/93/B35A/yD/h//jj/+ADv8HBv8LTP8+/+jL/+b/PAL/Dv/Kjv/0/9j/c/8CF//Niv/q/3j/Dg7/o4//7f8yEP8T/72A'+
  '//j/HH49/wT/Lv98/7+I//GH/5UM/xz/jv+j/zkB/yf/Nf8r/zn/iv8cA/9H/4D/QET/LP/Wy/+R/wsB/w7/jv/7kP/h/4z/IxX/B//4i//4/5X/FQ3/v47/'+
  '+/+AAv8HDf8F/5qA/+Nz/xn/BEX/Av8l/6OI//3/z/+H/yv/Ff9H/3j/qv/mgv/j/0cL/xn/Uf8g/wQB/2f/YP9+/+//+//0/+P/xv98/wT/Mv9V/xxE/zD/'+
  '2sn/9v9wA/9c//ST/7H/Of8HE/9Ajv/N/xUK/wL/UI//n/8OAf9n//T/mP8ZDP8c/0D/FXP/pv9uRf9M/8yJ/+H/QgT/B/9Z/+OC/4AS/w7/k//9gf/N/1X/'+
  'Dkj/Rf/vyf/T/ykD/7WU//v/3/8VE/9xj/+f/yAJ/xP/to//bgL/bv/7//T/dX4E/4P/R0T/Gf/4if/7/3j/BAX/B/+xgv+m/wQL/xX/n/+q/6r/n/8g/xX/'+
  'Sv8n/07/K0v/TP/vyf+1/wsB/yL/l5f/Ov8JEv+AkP/4/4//Igb/Ff/D//SP/8//MAH/B/85/67/bn4C/wT/Uf8ERf8S//iJ/8r/Cwf/joL/9P9RCv88/4r/'+
  '9ID/sf9n/xJP/xX/vf/9yf+u/wQB/7b/+pf/1v9eD/9Z/1n/B/+Hkf/9/54F/wf/jpH//f/I/yMC/9H/Q33/BP8E/xL/J/8V/wdG/wf/zYj/+P9qCf8y/3H/'+
  'gP+H/04B/xz/DgP/C/88/1H/3P/0/47/NVL/J8v/pv8HAP9Zmv/4/0n/Agv/Gf+Vgf/q/+qS/83/UP9C/yL/Cf8LAP83/+GT/+3/g/9F/2H/8f+//3H/Q/8V'+
  'ev8V/xX/BP8ESP9Hif/R/ycQ/zL/o/9HAP9H/4r/sf/j/+r/5v9x/wtT/wv/qsn/8f9DAf98m/+9/xsL/1X/7Zf/+v/s/8z/s/+D/wf/Zf/6lf/v//2C/+3/'+
  'vP9K/y7/BAb/Tn42/wT/Sv8ZAv8p/8+J/8r/IBH/Q/+Y/4X/uv+//7j/YP8LV/88/+bH/8r/MgH/C/+mmv/0/1n/Bwr/Dv+D//Sb/9z/o//xnv/4/7//nP9O'+
  '/wQC/yn/0/9jfjX/Of/V/ycB/wf/s//9if/V/ysT/xv/Jf8V/w4C/xVV/xn/vMf/igL/Q//mmP/4/8r/eP8ECv8r/5z/+MH/6v+H/xkB/zf/4f+u/wt+Mv8V'+
  '/2f/v/9AAf85/8OL/9z/Mhn/Of+AVv8r/9HF//j/YAD/DP9w//GQ//T/h/9O/1X/YP+8gf+//ysM/07G/+P/Sv8H/wT/g//o/z5+Mv9q//T/agH/Ff/RjP/4'+
  '/1UV/xz/KwH/R/9VV/9K/+rE/5z/BAD/N//hkP/4/9z/SgL/I//VgP9HA/8H/zL/Tv85/yv/K/8rAf8j/7/H/+P/QwD/Ff+o/0V+Mf8E/5//xgH/av/xjv+x'+
  'FP8c/8b/6v8EAv8SVv8g/8rD/8X/IgD/BP+fkf+A/5X/RwP/Gf+j/xz/Nf+A/5z/3//7hv/x/+rJ/+r/HH4z/xX/df/t/3EA/wf/o4//lRP/B/+Vgf8g/xz/'+
  'Tv8c/1lW/wT/Uf/jwv9e/wIA/0r/+5H/Vf8V/w4B/wv/PP8O/xn/K/+m1/+O/wd+MP8b/3r/6oD/g/8L/xv/r5D/hxP/Wf/x//H/4/8O/w7/K/8rWf9C/+TA'+
  '/80B/zP/1pD/+P98/w4B/xP/bP/xgP/q/5z/lf/q1//x/1x+MP86/8yA/7j/Dv8V/4X/9pD/zf8HEv+1gf+qXf8J/2z/8b7/+P94/1n/IP+v//2P//j/gP8L'+
  'AP8L/1n/vf/z3v/V/w5+L/8F/3P/3f8+/zD/yJP/1f9n/xUQ/6qA//j/Y2D/K//V//u7/8r/0f/Y/8OR/8j/HgH/Z//04f/m/0B+Lv9l/9r/UP8F/6X//ZT/'+
  '+/+j/xwD/1X/h/9Z/xIG/yv/6oD/xv8cYf8u/7G7/7//+P/4/8aR/4//AgD/Dv/j4/91fiz/B/+V/+j/UwD/Tpj/+P+//7H/5v/fgf+//yf/Ff8c/xX/IP+O'+
  '/5//XP/Rgf9uY/8H/82m//b/85H/45T/nP88/0n/l+P/6P9hfiz/Of/j/8H/F/8V/7if/+r/w/+//8b/v//K//uA//uC/zVk/8ak//j/zf9a/1D/6qf/3//z'+
  '//rj/6z/EH4r/wT/vID/qv81/3H/6qv/WWT/1aL/o/9j/xUC/6OF/+r/v//G/6b/bv8c/xX/jP+9/7P/Xv9A/xX/Wv/o+f/9/1MJ/wT/fP9n/wt+Hf88//uA'+
  '/+r/3//4rP/D/yNj/3ih/+P/DgT/lYL/+P/N/3j/R/8V/xz/BwL/Bf8T/xD/AgH/Cf+l+f/W/ywJ/wT/mP/f/zV+HP8J/6Wy/+r/Xv8QYf8s/8yb/9z/vP+u'+
  '/5X/Sv8LBf8H/1X/qv+V/1H/BA7/Svj/8f8yCv9u/+2A/3z/Nf8nfhn/B/9z/+yz//P/gWH/Av8w/67/9Jj/xv8y/xL/BB3/C//V9/+cC/9u/9j/4/9R/5z/'+
  'v/91/zX/IP8gfhL/Ev81/2f/yrf/0f9j/wth/yv/zZb/mv8FHf8F/wUB/1z/8fX/z/8zBv8L/yv/FQL/HP+x/83/pv+c/9X/gP/R//H/V/8bfhD/g//f//i5'+
  '/+3/sf9ZYf9O/+qV/93/QhH/C/9D/0f/Dgb/B/+o/5r/HAD/HP/G9P/G/zD/BQb/Lv/V/7j/Uf8gAf8c/3H/+P/t/9z/xv/0gP/s/8X/qv+q/1n/En4K/wX/'+
  'UP/4vf/4/ydg/wT/gP+6/2j/Vf85/wf/Vf+//9X/+4z/+v9wEP88/2P/Vf9D/wsH/xn/Uf8y/wf/E/+99P/x/0P/Cwb/HIL/6v8OAv88/4P/rv+4/6b/34T/'+
  '1f8Lfgn/N//dv/8uYP8L/4f/pf8bA/8V/yv/gP/Yi//h/zoO/w7/IP8HBv8y/4P/JwD/Mv+f/4r/Uf8E/x7/yPX/5v+YBv9Og/8rBP8E/w7/BP91hf8Lfgj/'+
  'B//Dv//D/wdd/0r/eP9g/4f/8YD/8f/V/9X/yv9gA/8c/zL/Vf9V/2D/Uf+a/73/qv+D/7j/1f+f/0oB/xP/Ov94/3UH/0P/3P+q/wsD/yX/s//c//iA/+r/'+
  '2P/0gf/4/83/7f/7kf/6/9b/cf9O/zn/Y/+x2v/9/+j/2v/9/9H/n/8OA/8u/+aB//T/Dgf/B/+v/5P/44L/VX4I/0f/+7//g/9AXf+DgP/7hv/q/4f/HAf/'+
  'Bf8T/wsA/w7/K/8VAf8r/73/5ID/tQf/poD/yv9c/w4C/4//+pz/6v9X/ywD/3Ha/+j/Yf8z/57/kf9Z/wcB/wf/PP9q//uB/5gJ/xD/Av9D/8OB/4B+B/9H'+
  '/9y///H/nP/Y/zVb/zL/vIn/+/+K/wQP/wf/K/8r/zL/Tv+A/04E/yP/8YD/+P+8/w4B/1We/44F/3jY//3/nv8HB/9cg/+u/xkM/wf/pf/9/67/En4G/9zA'+
  '//j/3P/N/2Nb/3yL/9X/BAr/df88B/9c/83/OQL/Gf+ugf/Y/zIC/zL/+J3/zf8OA/8c/6rY//3/nv8r/w4B/zL/VQL/B//jgP/7/67/Iw7/Ov/h//T/in4E'+
  '/wL/TMX/eFr/Kf/Tiv/j/wsKgP/VBv8Z/83/v/8O/yP/Ev8L/5iC/4f/Of8cAf9c/+qe/2r/DgH/Cf9o3P/V/y7/BP86/+H/xv+A/1P/j//qgf+O/yD/BA3/'+
  'G//FgP/RfgT/EP+vxf+u/y7/Dlj/Bf+hi/+A/wsI/xyA/9wF/zL/roD/4/+V/5X/Gf9g//SC/7z/2P8rAP8S/4r/h/+A/47/45v/qv8yAf8b/7r/4//42//V'+
  '/3H/EP+Mgf/6//2C//j/yv9uDf8l/8+A/59+Bf+qjv/Y/7yh//j/+4P/9P/V/9z/+4n/8f+1/3z/Nf8r/wtU/wT/kYv/+P+x/3D/LAb/Dv9g/0AC/xn/Uf+c'+
  'gf/v/7P/R/8HAP9xhf/x/9X/6oD/9P+8/3P/ev+H/4D/nP/chP/t/7z/h/9O/1z/cf9j/8P/9Ij/3P8VAv8T/xv/Ev+R3f/0//SJ/3gM/wf/eP+6/zd+Bf+q'+
  'jv/t//Sg//v/iv+A/+2C/7X/Tv85/27/sYr/+P/f/5z/PFT/Ev+8jf/9/9b/Mgb/iv9cAf88/7j/+4D/+//K/4j/GwH/C/+Div/j/yn/BQH/B/8y/4D/sf/V'+
  '/9X/lf9K/xIE/yD/w4f/3P9HA/9C/3P/df/06f+x/xUL/yD/n/+e/xv/BP8ZfgL/I//Nsf/o/z7/BP+ug//9/9P/YP9c/2D/zYr/WVX/I//Nj/9OBv+M/2X/'+
  'C/9u//iB//H/Y/8HAf8Z/1H/vP/7iv+HEP8E/0n/2ob/4/8rA/8S/2f/8ez/6v9n/xX/Ff88/xUG/zL/3P/4/5X/yv/7/1r/DH4A/xX/v7H/3f8z/w7/uIP/'+
  'xf+TgP/7/7H/bv+q/6r/kf/fhv+1/wdU/xz/nIP/8f/G/83/1f/V/+qF/8P/g/9V/2r/jv+A/wcA/wz/EP88/+aC/5UB/xL/Wf+8//SM/83/FQ7/IP+V/93/'+
  '/Yb/qgP/K/+u/+bu//T/uP+x/+b/vP9uBf8H/2r/tf/tgf/o/7b/eP8Vfv+Dsf/4/1n/I//Ngf/P/4H/Tv8n//iA//j/xv+O/3H/bP+Mh//N/4f/Qv8XAP8E'+
  'gP/G/zn/C03/HP8VBv8r//uK/+b/h/8s/0X/uIH/5v9g/wsA/xX/1ZD/qv8HBP8E/wsE/xv/Xv/qiP/h/1AC/xz/pvb/mv8eBf8L/7WA//j/yv+f/5f/EH7/'+
  'YLH/7f+c/wf/h//4gP/9/3cA/wT/mP9n/7+C//r/9on/7P/B/1H/B/+H/+r/4/+u/1H/GVX/34v/+//W/++C/5gA/w7/B/+Hkf/R/zwE/1n/rv9c/wcA/xL/'+
  'df/F//OJ/6H/CQL/K/9u/+P1//r/tv8VBf+O/+3/fP8g/wT/F/8Cfv9Hsv+//zL/C/9H/8b/rv85Af8Q/zf/6pD/4/+x/6r/uID/+P/f/+r/w/91/x7/AlH/'+
  'ypH/uP8y/5X/yv/0k/9e/wUB/07/w4D/9P+q/27/Sv/Di//0/4D/Jf8JAf8O/2P/fP+xm/+//6PX/83/QAT/Lv9HfgT/TrP/zf+1/5z/zf9g/0D/Vf9j/5f/'+
  '2pX/uP+V/7z/gP9u/+b/Wv8FUP8H/9GS/9z/6pX/4f9C/wT/IP9q/8qA/9H/BAH/I//ji//0/8//bAT/YJv/w/9Z/8aC//H/1dL/3P9AA/8E/zn/Dv8OfgL/'+
  'eID/+Kn/+//N/5//Y/+a/9P/3f+B/yv/Tv91/27/8ZD/+//V/+aF/+3/Wv9a/wcA/wT/YwX/HP8u/xP/fv9x/wdF/yL/r6z/4/+1/+2D/9X/qv98/1H/vP/f'+
  'jf/V/5z/R/9O/2P/o5z/4/+D/6b/kf+f/7H/sf+/0v/P/ykC/yP/4//G/xx+Af8S/7X/+P+Hqv/m/4P/HP8F/yn/N/8FAf8L/6aR//v/zf98/9yE/6b/Av8C'+
  'Av8EAP8c/1X/Vf9V/1X/gP/K/3P/z//R/ydD/w7/Tv/B//q1//v/5v/R/9+P//H/+Pn/+v+v/wcB/w7/6v9jfgL/Uf/V/2f/Tq3/o/85/wQA/wX/Xv/Y//ST'+
  '/9//bv+x/+OC/7H/GQX/K//qhf/x/5z/B0L/Y//4gf/4/sj/r/8bAP8V/9H/J34A/xX/h//N/8P/IP+qrf/7/9//iv+V/6//5Jb/6v9c/0D/jv/NgP/x/zwA'+
  '/wf/I/8HAf8H/5H/9IT/zf8jQ/8r/2r/gP9c/5X+yP/6/14A/yP/+P9c/xX/I3r/BP8u/27/4//q/4D/g//xzf/j/27/EgH/HP9u/5j/Wf8LAv8H/46A/+3/'+
  'zf9O/1z/MkP/E/8CAv9c/0r/df+9/+T+xf+mAf/j//j/7f9Kev9g/83/uP+8/7X/1f/7pf/t//un//T/pv+A/4D/lf+f/6P/qv+1/6r/df8ZAP8c/+r/0f85'+
  '/wdE/wf/iP+F/3j/K/8c/wcB/xP/Ov/4/sT/0QH/1YD/qv8Oev8c/2P/3Kj/8f81/9GU//j/0f/0mv/j/2f/QP9o/8//iv8LRf8S/4D/6P/9gf/V/9X/xv9u'+
  '/2f/rv/V//j+jv/x//Sw//j/C/8L/+P/+/8rEP8Z/zVp/+Oo/+r/cf9g//ST/+P/cf8n/4Ob//v/6v/I/6j/Wf8LPv8H/2D/fP9K/wsB/zn/pv/o//2E/7wA'+
  '/wf/K/+V/o3/v/9u/1X/vP/7r/9q/2OA/8oR/3z/3/9u/wtg/wv/V/8eAf8l/17/6qf/3P8r/xn/45P/5v8VAf8H/+2e/7j/Dj//jv/4gP/x/3X/C/8J/3CF'+
  '//r/6P85Af8H/9j+jv/q/3P/bP+P/8it/9H/vID/qhH/0YD/8f9KX/8O/4P/Xv8CAf+s//ql//j/v/+q/07/BP+Hk//4/3UC/w7/9J7/pv8EP/9H//GB/+3/'+
  'Q/8C/5qF/4//Pv8OAv9K/7j+jv/6/8H/Ov8e/7Gs/7//lYD/lRD/HP/7gf/K/3j/QF3/Wf/D/2cA/xz/cf/4pv/s/4H/7f9q/0D/2JP/0f8nAf8C/2Wd/9//'+
  'df8VQP+H//SB//j/XAL/VYL/3P8HBv8S/xL/YP9Z/9iB/9//1f/0/+//uv+j/9H/+P6B//T/lf8r/6ql/+3/tf+V/9z/4f+h/w4A/3j/QBD/Y4T/2DD/K/9u'+
  '/1H/Dij/Ev8Z/xkA/47/+Kf//f/ogP/t/9H/+JP/v/8VAf83/9Od/3z/BEH/Ff9g/+OB/6P/BP8g/1H/vIH/tf9KC//DgP+f/0D/K/9Z/0X/F/8H/yf/Wf+R'+
  '/9z/8f+m/2D/8fv/+/9j/zKj/+P/uP91/wv/B/8y/zf/DAH/HP8OEP+chP/7/5H/Uf8HLv8g/27/r/+e/1X/Lv8e/xMl/zP/hf/4vf/4/8X/rP+j/4f/av8V'+
  'Av8O/2P/v//7lv/P/4X/Sv8gRf8V/2r/XP8O/07/1YH//f+6/wcL/y7/+P/x/wv/IP+x/5//Nf9A/xIG/xn/Sv/t+v/s/0z/46L/3P9q/w4Y/xf/wYf/OTD/'+
  'E/9X/4P/h//I/73/Uf8EI//P//28/9X/df9R/xv/Agj/HP+c//uT/+r/jv8p/wJL/9X/6oD/6v96/zAM/3yA//j/bv81/47/n//R/+r/h/8n/xwG//T6//3/'+
  'z//xo//4/6P/Kxf/Cf+sh/9x/yMz/07/qv/j/6b/R/8VAf8y/zn/Cxr/J/+Kp//4/9j/2v/9i//6//qA//j/2v+9/1z/Dg3/Jf/Pk/9cTf9gg/9q/wcM/1n/'+
  '9ID/0/8w/wT/XIP/2v8zBf/xgP/6/+j/+P6g//j/gP8gFv9K//GINP8O/1n/zf/x/5z/FQD/uP/j/5//Mhj/Ff/R//uo/+b/Qv/Wi/+e/1D/av9V/zD/Ew//'+
  'Qv/kkv/4/0dN/3yB//GA/9X/Kwz/C/9K/3j/s/8e/zL/2IP//f9zBf9x/+P/r/9C/6r+of/4/8r/Q/8EFP8E/2r/6of/BzP/CwD/J//7gP/4/8b/Xv9Q/2D/'+
  'GRP/Iv86/0D/QP9V/6qr/7j/zYr/6v8HEv8F/zD/1Yr//f/d/9//+4P/4/9RTv8V/8qA/8j/MAv/F/9C/1D/Pv8OAv+x//j/+IP/uAb/B/8H/w7/fP6j//v/'+
  'tf8w/wUT/w7/R/94/67/+4L/n/8SMP8y/3X/Lv9j/5j/jv+D/9GC//P/lxP/Ff94/8z/5P/q/+qg//j/qv/NlP/j/7H/ahP/U//aiv/q/5f/Pv81/27/+IH/'+
  '+P9R/wdP/yf/Vf9T/yUK/wf/wf/s//r/6P+j/zIA/zn/+P/j/2r/qoL/6v9V/xwF/wT/g//m/qX/2v9+/wcK/wf/QP9V/zn/IP8EBP8S/4P/8YH/3P9VKf8H'+
  '/yP/CwD/C/8Z/wv/dYn/9P+D/xUA/7H/n/9R/y7/Ev8EB/8V/yv/R/+A//Gm//v/0f9x/2r/qv/GkP9VFf8V/5GJ//j/TgP/YP/t/+j/U2D/UYT/+P+q/+OB'+
  '/+3/yoT/3P8gBP8S/0D/eP+j/7H/rv+A/47/zf/4gf/z//3+nf/q/9X/uP+q/6r/qv/G/9X/v/9e/0L/Y//Vgv/V/xwF/zL/uP/0gf9Q/yX/I/8H/xP/BQP/'+
  'Bx7/Y/+j/0D/Lv+m/8P/tf/Yiv/4/7X/Nf/DgP/0/9j/vP9DAf8L/zz/g/+m/5z/nP+//9X/8b//cRb/NYn/3P8yA/8L/1n/bP8JGP8r/5z/h/85Q/+DkP/4'+
  '/1kD/xX/sf+1/5//df9D/w4B/2P/44D/+P9l/5r/4/6l//r/7IT/3P85Bv8V/2f/44D/3f/P/83/nP+9/6j/Wf8Z/xX/eP94/wcf/1P/75D/6v+R/8aB//v/'+
  'vP98/6b/+KX/+//d/8X/jv+A/6r/uP/R//iY/+P/IBT/BP+fh//j/8b/n/8gG/8n/27/gP+A/6r/+IH/w/8ZQf8E/66P/8//PgP/eP/0if/k/1MA/w7/g//7'+
  'gP/4/7//1f6o//T/mP8cAv8J/4H/iP9C/xX/XP/I//qF//GB/9z/df8uHP8O/9P//ZH/+P/YrP/t/8H/xf+O/0AA/w7/J/9q/+OY/6b/FRH/Of8H/xX/v4X/'+
  '+//D/0D/HP8S/wQa/yv/0f/7hf/0/2dB/xL/vI//k/8CA/91iv/d/2H/av+x//GA//v/n/8Z/5H+qv/D/4r/av9O/1r/6P/9/+j/o/8y/yz/z4n/+//Y/4r/'+
  'Q/8VGv9o/+HD//v/zf9O/1X/nP+V/2r/mP+4/8r/6P/9lP/G/zP/BQn/Iv+F/1H/FQD/Ff+R/yf/HP+f/8H/r/+O/4D/n/+f/zX/BAD/BP8j/0P/av+O/6X/'+
  'aP8E/wsT/yn/wYf/+/9uQf8E/2D/3//7jf/Y/y4D/7+Q/+P/fP9x/+b+s//j/0P/gI3/+//Y/4f/Vf88/0f/TP8TDP8O/0r/QwP/Bf9T/9X/zf/jwP/7/9X/'+
  '3P/4gf/4/8r/gP98/9P//ZX/3f+h/2f/EgX/I/8H/xP/Yf91/ysE/xL/F/8FAf8E/wQA/wf/Wf+j/83/7YD/1f9l/3D/pv+KEv8y/8z/+of/+/+1/ytC/zX/'+
  'Z/+8//SL//v/vP88/wQB/6qR/+3/7f61/+3/45D/+P/m//H/z/8sCv8r/3H/cf9A/xwH/xX/Tv9j/9zh/+b/Z/8g/xX/BwD/Sf9z//j/6v98/zL/YP+c/5j/'+
  'Zwj/BP8s/6WD/9z/xoL/vxH/eP/xi//4/5X/BBf/BP85/0r/XP94/5X/qv91/07/Kf8MIP8O/3D/xf/7i//V/1n/Gf8L/2r/3P/7j//9/+z/2v/9/sf/4/8c'+
  'B/8O/3j/o/9OB/8H/zX/Uf9A/zn/YP8Z/0r/3+L/8f/K/7//lf8j/xP/vYH/+//c/+3/xv8u/yAB/zz/mP+c/4D/gP9O/1H/nP/W//qH/9X/QBD/HP/xjf/4'+
  '/yAX/xL/lf/thP/0/9P/tv+A/yMf/wL/Hv+H/+2L//T/w/8r/wT/Mv98//GN/9z/aP9C/4H/+oD/8f/f//v+wv/c/3H/FQD/PAD/I/8Z/yD/YP/Y//uB/7P/'+
  'F/8S/wQB/wL/F/9x/+qF/9//9LP/8/+h/7P/qP+Y/8qs/+r/MP+B//T/0f+m/2D/DgT/N/+v/7//v//V/9X/44f/6v+f/1H/C/8n/2D/Vf8HDP8J/3eP/47/'+
  'I/8HFP9H/5H/2In/5v8yIf8r/8X/+ov/av8LAf8V/2f/+4v/owH/av+A/zn/B/8g/8P+xP/4/8b/mP9A/83/w//K/+2D/+z/wf+8/4r/DgD/Cf9Q/9W6//H/'+
  '1f/I/3D/Cf8i/wT/Lv+A/4D/3Kr/yP9a/2D/J/8HBv8C/xD/Ff8V/yv/K/+Vhv/x/2r/BwD/df/R//v/8f+K/xkK/wf/j//oj//4/83/sf+O/2D/Nf8VD/8r'+
  '/7//yv/t//H/o/+4gf/0//uB//H/df8OIv8l/5qL/+r/n/9Z/zX/Uf+c//uK//v/fAP/Ev8E/xn/g//x/sv/+P+mgf/q/+b/qv9HBP8c/1n/iv+c/y7/K/+H'+
  's//j/7//nP9x/1D/Pv8r/0f/bv9V/5yr/+P/fP+u/6b/g/9A/xUJ/yP/qv/7hP/7/8P/qv/Vgv/4/+r/rgr/IP/4lv/4/8b/cP8wDf85/1X/Y/8VAf8g/yAA'+
  '/yP/fP+f/3z/JyX/cf/mmf/9/+H/YP9O/3H/nP/G//GB/83/h/8r/1z/gP9V/z7/4f/7/9j/xv/Y//uf/9z/Sv98/8P/8f6c/8r/Of9V/1X/QP88/w4I/yv/'+
  'mP/V//i3//r/6P/R/9H/+4z/+P/4kP/4iv/N//GE/+r/v/8yBP9O/4D/Tv8HAP8V/6aK/+P/cf9A/zwK/2f/+Jj//f/a/0r/BD//B/9K/+qY//3/7//f//iH'+
  '/2MC/2z/7P/R/zz/HP8u/8Og/7j/Mv8Z/47+mP/2/9P/kf9AC/8F/x7/Rf+I//HE/8b/h/9V/1X/Vf9V/4P/mP8y/yv/0YL/9P/G/7//uP98/0P/Tv9j/3j/'+
  'Z4H/7/9w/7z/44f/mP8L/y7/vIT/3/8jBP+F/9b/wf8w/xP/Ov/Vhf/7/93/wf+m/4P/FQ3/Ff/P//2Z//T/pv9K/0D/Of8r/xX/Czv/J/+Y/+T//Z3//f/o'+
  '/8H/ev8HAv98//v/4/+8/zUA/w7/QP+D/67/0f/tgf/f/8P/6oT/+//4if/k/9aE//j/RwD/pv6V/+P/o/9T/yn/BAz/EP+T/+z//cP/+//7/8b/Tv9A/4D/'+
  'eP9c/1X/Tv8r/0D/pv+q/83/uP9Z/xz/IP81/xUD/wv/av9x/1r/Iv8S/2OD//H/uP/4gP+K/wQA/yP/44P/5v9ABP8T/1D/gf+F/73/5IX/w/9j/zP/FxH/'+
  'LP9o/7X/9Jn/9P/q/+P/1f+//7X/mP9Z/w45/wf/Pv+P//Ga//j/xv9w/z7/F/8CA/9O/1X/Q/85/wQD/wf/J/9D/3j/sf+u/y7/QP9V/1X/Y/+m/9j/fP9V'+
  '/9WG/7z/fP86/zP/6oP/8f9OAP/K/oX/6v/NjRX/J/98//ic//j/6v/V/8b/pv9n/yD/BP9V/5//zf/V/8X/1v/4hv/m/9j/+P/G/8b/8YD/7f/I/6//eP9c'+
  '/zL/HP9q/4f/jv+///iG/+r/uP+q/6r/zf/xgf+m/zX/DgD/N/+o/9z/3P/h/4H/Kf+Bgf/2/9r/uv8w/zL/QAP/qoD/+P/q/9b/uv9F/wUC/wf/Ov/Iiv/m'+
  '/0MQ/zD/V/9j/0P/IP+fof/4/8b/d/8+/xI4/xX/eP/N//iO//j/3f/6/+P/uP+A/3H/Vf9H/w4f/yD/v//q/+P/1f/D/6b/Y/8cAP8y/2r/1YP/+P9O/zL/'+
  'v//q9v/9/+T/w/+//9X/1f/V/9X/0f/D/7//v//N/5X/HP8E/5X/+4X/+P/j/83/uP+H/0cX/3j/3JL/8f/V/9X/uP+c/6P/sf+c/2r/Tv9A/yv/HP8HA/8E'+
  '/yP/K/8b/yz/Wf+D/7X/tf9j/7H/+P+x/zz/Lv9u/y7/HP9H/1X/Q/8e/wUB/wT/PP+q/83/1f/V/9z/+I3/5v+1/ysA/xv/TP+j/3j/UP+M/9P/+oH/8/+B'+
  '/x7/BQP/I/9A/5z/1f/c/+r/1v/B/73/r/+j/2P/jv+x/9r//Yn/+P+Y/wsQ/73/+oD/7f/G/82h//H/1f/T/73/jv9ROf8j/1X/jv+//9z/1f/f//uH/+3/'+
  'df8z/1D/Of8OJP8Z/1H/Q/85/yv/Gf8EAv+Hhv9q/yP/zff/8/9o/xn/Ff8r/yv/K/8r/yf/Gf8V/xX/I/8HAP8E/5H/nP+A/3H/Vf9V/1X/Vf9O/zn/I/8O'+
  'Af9D/0D/K/8LFf8j/0f/iv+x/7z/w//tgP/7/+P/sf+8/73/hf9K/y7/QP9A/xUb/w7/IP8EA/8X/zD/F/8FAv8H/3z/lf+q/6r/qv+q/7j/1Yr/3P+f/1z/'+
  'FQb/QP/qg//D/zUB/xL/fP/mlv/Y/7X/lf9q/ysS/2P/qv+1/7//5v/7of/4/67/Gf9K/67/rv9x/w49/wT/PP+4/9X/1f/V/9z/6v/j/8r/o/91/w4e/0r/'+
  'XP+A/4D/Z/8yC/8n/9GF//P/V/8T/4GB//vK//P/1v+//+2a//v/3P/D/7//v//D/9H/1f/V/8r/v/+K/xwZ/zX/Vf+8/6r/YP8VGP8L/xL/Gf9H/27/Uf85'+
  '/wf/Ev8T/wUl/yv/XP+6/9r/wf+v/1UA/zn/cf/D/+qP/+3/Wf8EBP9c/5X/h/9O/y7/kYH/8f+j/yMC/6b/0f/7kv+//47/rv+R/y7/CxP/Ev9Z/1X/Y/+4'+
  '/9+k//T/w//tgf+A/wc//xX/K/8r/yv/Mv9A/zn/IP8EHf9A/4f/o//0gP/0/5//PP8OC/8O/1X/1YT/j/8Q/4H/7//4/4f/ysn/3P9Q/yz/Ff+K//j/xv+V'+
  '/7H/1f/N/5//iv/G/9X/w//7jP/x/6P/YP8y/xn/Ff8V/xn/J/8r/yv/IP8V/wQa/zn/g0v/C/+Khf/j/3X/Sf+6//uH//T/8YD/+v+a/3H/+IH/lf8HAf8l'+
  '/0n/nP/jg/+K/wf/nP+u/07/BwL/J//7g//7//uE//r/rP+u/7z/6P/9/+3/0f+u/2r/Dhj/Ff+R//uo//j/zf+m/2P/HGb/B/9c/8aC/9H/Jw//B/9n//uC'+
  '/+r/R/8E/y7/wf9s/2D/kf+8/7//v/+4/4f/v8H/3f86A/8OCP+jhP/6/+z/5v/Y/9X/xv+//7j/lf8rdv8V/9WF//v/wf+s/6b/sf/jgP/0/5//iv+m/5X/'+
  'Uf9R/5j/c/8i/8aA/+b/2P9cAv9J/3P/uP/4gf/q/5X/Nf9V//uA/+P/lf9O/xUA/wv/poL/+P+Y/5z/+4P/2v8+/2f/kf+X/7P/mP9Z/wsa/wT/XP/7qP/4'+
  '/83/zf+m/xxo/zn/3IH/8f+j/xwP/wT/kf/N/8r/rv+V/zIB/2z/MwH/Ev8V/xX/Dv9R//S2/+r/1f/V/9j/9IX/5P9CDf9D/4P/h/+A/2r/Vf9Q/0L/PP8u'+
  '/yv/HP8V/w55/xn/sYj/6v+O/0P/Lv8LB/8O/xX/df+m/5X/IwL/Ff+u/83/uv+6/7j/YwD/Uf/o//2C/+r/UP8J/wf/R/+c/67/tf9K/wf/QP+H/6P/vf+M'+
  '/yf/kf+//7//vP+Y/zn/Bxr/C/+V//Sr/9//rv+q/6P/Rf8CZ/91/+qB/+b/df8SHv9g/7//1f/V/9X/1f/V/9X/4//4oP/4/+P/1f/Y/4f/r/+9/7//v/+9'+
  '/6//lf8jA/8E/4P/uP+q/6r/qv+Y/1H/Dg7/B/9K/6P/qv+e/3f/Dn4B/yf/h//G/9X/1f/V/6r/jv+A/4D/fP9Z/yP/BAH/I/8r/yD/BA3/C/8j/xD/EP8V'+
  '/w4A/wT/Pv9o/3X/Wf9V/07/M/8J/wT/IP8r/y7/QP9A/yf/CwH/G/8b/wT/Ev8V/xX/Ev8EG/8V/4r/+6//8f+F/1f/Dmb/HP9g/8r/+4D/+P+q/0Md/wv/'+
  'Ff8r/yv/K/8r/yv/K/98/+2e//j/h/9O/zn/K/8y/wv/Bf8T/xX/Ff8T/wUG/w7/DhX/BP8j/yv/Hv8Ffgz/DP83/07/R/9A/0D/nP/V//j/+P/K/6b/gP+A'+
  '/3X/Wf9O/xkF/yv/Y/94/1z/M/8C/zr/of/V/9X/Y/8E/2f/qv/N/+qL//T/xv8uHP8b/3D/zbL/7/9+/wRo/wX/hf/k//qB/+P/nP9T/yz/Ev8EH/8Z/4f/'+
  'v//D/+H/+pz/6v+q/4D/Sf8sH/8L/zz/iv/K/7//nP+A/4D/gP+A/5H/Y/8E/wT/Sv9q/47/iv+P/1D/B34B/xD/gf/4//H/6v/q/+r/6v/x/8b/fP9g/7z/'+
  '+//7//v/+P91A/9q/4D/v4L/vf8b/xf/TP98/27/IP8H/+2C/7j/h/+A/4D/Vf9j/4r/pv+q/7//zf+x/5//Y/8SGv8g/1H/qP/9s//2/9P/BGj/Av8X/zr/'+
  'V/+V/8b/8YD/9v/W/7z/rv94/1z/Mv8OHP8E/xX/Gf83/17/lf+q/6r/sf/xmv/z/9b/Ix7/Ev+uhv/j/7j/iv8S/wT/Sv9O/0D/Nf8p/xv/B3n/K/+x/+3/'+
  '8f/N/5X/Y/9A/zn/Wf+j/6r/lf91/1n/FQD/C/+A/+r/0f8c/wf/FQT/av+A/7H/zf/V/9j/mP8Z/yz/TP9V/1z/h//G/+r/6v+e/xP/F/9Q/1X/Vf9j/4D/'+
  'df9Z/1X/Vf9Z/3X/jv+j/2j/Rf8i/wUH/wL/F/9H/4P/xv/V/83/sf+q/6r/qv+q/6r/qv/G/+q2/+r/nP9KMf8O/xX/Bzr/BP8g/2D/fP+A/5X/qv+u/8b/'+
  '3//j/8b/of9FIf8V/yv/K/9H/zn/B/85/3H/o/+q/6r/1Yf/3P/Y/+r/6v/q/+r/z/+6/4r/QyH/Lv9K/1X/QP8r/yv/B34H/xX/Q/+c/9yB/+r/4/9x/wQF'+
  '/wT/I/9A/ycJ/wf/I/8r/y7/DgD/bP+h/6r/lf9V/0D/QP9A/xv/Av8s/4j/uP/xif/a/3f/Sf8QB/8X/2X/tf/jwv/q/7X/lf94/yst/zz/fP+4/7//akH/'+
  'BP8c/zX/Tv9V/1f/Myz/K/+x//iB//v/3/+c/4D/Of8u/0D/QP9A/0D/Jf8Qfjb/I/8r/zL/Tv85Av8V/2f/r/+v/3j/Jwn/C/8j/zX/PP8EAP8j/0P/R/9q'+
  '/2P/gP8yAv8F/wUB/zn/tf+x/67/1f/7hv/4/6z/TP8l/wwC/wf/Pv9Q/4f/o/+q/7j/1f/V/+rC/yss/yP/Tv/Ngv/m/4r/KwH/Ff+j/8r/tv9w/yD/BGj/'+
  'Dv86/yz/K/8c/0f/Y/91/1H/HH5H/wT/HP+T/73/n/9HBf8L/1H/gP+O/7X/zf/R/3X/BP8V/83/7f/c/4cB/xX/Y/+q/6r/r/+v/6r/lf88/3H/tf/N//uI'+
  '//3/7P/P/7b/QAH/Dv+M/7r/3//7xyv/HP94/83/6oX/v/9A/wf/B/9V/3z/aP8w/xL/BGj/Dv+B/8//1f/G/7//uP+q/3F+Sv8E/yD/Bwb/lf+m/5//g/9V'+
  '/zn/FQH/Dv8r/yMA/wf/Kf8+/6X/+oX/+//R/3j/XP+h//qK/9z/Vf81/yv/GQP/I/9A/2P/gP+q/7j/1v/9v/+O/xwn/wv/bv/4iP/v/9b/w/+H/0D/K/8r'+
  '/yv/K/8r/yP/B13/Hv9F/3X/n/+4/9X/8YD/4//V/zn/Uf+1/7//qv+A/0D/Dn5U/wsK/yf/mP/T/+j/7P/6hv/V/4D/xv/d//2K//H/6v/f/9X/w/+q/6P/'+
  'eP8yAv8V/zn/Y/+z//a///j/v/85Jv8L/0r/g/+f/7X/bv9V/2r/1f/V/7z/mP+9/6z/tf+//9X/1f/V/9X/1f/V/83/qv9AGv8E/yD/FT3/Ff/B/++G/9z/'+
  'PAD/C/8V/wd+Y/8c/5X/2P/xgv/q/73/rP+c/6P/pv+O/5z/qv+q/4D/YP98/7X/5o//o/9V/zn/Of+D/67/yv/j//u+/+r/1f/V/7//g/9R/zn/I/8LKv8S'+
  '/0r/YP98/47/jv9j/2P/o/+j/4D/cf9K/yAZ/wL/EP+A/7//tv9+/3z/Y/86/wk2/wf/Wf+q/9b/84L/+P/Y/7H/R/8Hfmn/B/8u/2P/gP+A/3j/R/83/17/'+
  'v//j//uZ//j/4//G/3z/Z/9H/zz/Wf94/5j/5rb/1f+j/8b/6oX/+P/j/83/tf+V/zJQ/wL/EP8V/xX/EP8J/yf/K/8b/wU4/wv/LP9J/1n/df94/1X/Lv8O'+
  'fnH/Dv+O/6r/vP+//8P/0f/h//qB//v/7ZX/6v+4/6r/jv91/1X/Q/9n/4D/lf+q/67/v/+//7//v/+//7//v/+1/4r/n//G/9//6v/c/8r/tf+q/83/2P/t'+
  '//iQ//r/3f/V/9X/3//q/+T/1v+4/6P/gP+R/7H/vP85Av8c/yv/QP9V/2r/gP91/1n/Vf85fn5+FP8S/xX/Gf8n/zf/V/+A/4D/YP9D/6P/8Zf/+//c/6P/'+
  'YwL/BP8V/xX/Ff8V/xX/Ff8V/wsB/xz/Nf9A/zL/IP8LAP9H/7X/35H/+v/d/9X/1f/f/+r/5P/W/9X/1f/V/8r/v//D/5H/UX5+fiz/C/8n/yv/K/85/1X/'+
  'Vf9H/yv/K/9H/1X/Vf9V/1X/Vf9H/yv/K/8r/yv/K/8OHP8O/zn/Vf9V/1X/Vf9V/2P/qP+9/7//v//K/9X/1f/V/9H/w/+//7//v/+//7//v/+//7j/o/+H'+
  '/2P/R/8j/wd+fn5q/wX/E/8V/xX/IP8r/yv/K/8n/xn/Ff8V/xX/Ff8V/xX/Ff8Ofn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fn5+fkc=';
let geographicPixels=null,geographicNightPixels=null;
function geographicAtlas(){
 if(geographicPixels)return geographicPixels;
 const W=512,H=256,alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',lookup=new Uint8Array(128);
 for(let i=0;i<64;i++)lookup[alphabet.charCodeAt(i)]=i;
 const pad=COAST_PACK.endsWith('==')?2:COAST_PACK.endsWith('=')?1:0,packed=new Uint8Array(COAST_PACK.length/4*3-pad);
 for(let i=0,j=0;i<COAST_PACK.length;i+=4){const a=lookup[COAST_PACK.charCodeAt(i)],b=lookup[COAST_PACK.charCodeAt(i+1)],c=lookup[COAST_PACK.charCodeAt(i+2)],d=lookup[COAST_PACK.charCodeAt(i+3)];
   packed[j++]=a<<2|b>>4;if(j<packed.length)packed[j++]=b<<4|c>>2;if(j<packed.length)packed[j++]=c<<6|d;}
 const cover=new Uint8Array(W*H);let at=0;
 for(let i=0;i<packed.length;i++){const op=packed[i];if(op<128)at+=op+1;else if(op===255)cover[at++]=packed[++i];else{const end=at+op-128+1;cover.fill(255,at,end);at=end;}}
 if(at!==cover.length)throw new Error('Invalid geographic land atlas');
 // A restrained illustrative glaze, not a terrain/elevation/weather model.
 // Periodic longitude and declining polar variation avoid bright radial seams.
 const {sin,cos,round}=Math,lonA=Float64Array.from({length:W},(_,i)=>sin((i+.5)*TAU/W*3)),
   lonB=Float64Array.from({length:W},(_,i)=>cos((i+.5)*TAU/W*7)),latA=Float64Array.from({length:H},(_,j)=>cos((j+.5)*Math.PI/H*5)),
   latWeight=Float64Array.from({length:H},(_,j)=>sin((j+.5)*Math.PI/H)**2);
 const pixels=new Uint8Array(W*H*4),nightPixels=new Uint8Array(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*W+i,p=k*4,land=cover[k]/255,
   glaze=latWeight[j]*(lonA[i]*latA[j]+.38*lonB[i]);
   pixels[p]=round(122+(171-122)*land+7*glaze);
   pixels[p+1]=round(178+(174-178)*land+6*glaze);
   pixels[p+2]=round(189+(121-189)*land+6*glaze);
   pixels[p+3]=255;
   // Night uses the same physical coast coverage and the same restrained
   // glaze. Only land has a quieter, slightly brighter ceramic tint so
   // it remains distinguishable from blue water on classroom projectors.
   // This is an illustrative instrument finish, not artificial city light.
   nightPixels[p]=round(122+(205-122)*land+7*glaze);
   nightPixels[p+1]=round(178+(212-178)*land+6*glaze);
   nightPixels[p+2]=round(189+(153-189)*land+6*glaze);
   nightPixels[p+3]=255;
 }
 geographicNightPixels=nightPixels;return geographicPixels=pixels;
}
function build(T,display,{core,makeCanvas}={}){
 const root=display?.root??display,clockWheel=display?.clockWheel;
 const day=root?.getObjectByName('finished hemisphere facing fixed sunlight'),
 night=root?.getObjectByName('finished hemisphere away from fixed sunlight'),
 term=root?.getObjectByName('centered equinox terminator seam');
 if(!day||!night||!term||!core?.solve)return null;
 const frame=new T.Group(),spin=new T.Group(),marks=new T.Group();
 frame.name='native current Earth coordinates';spin.name='rotating Earth geographic grid';marks.name='sites at original solved world normals';
 frame.position.y=C;frame.add(spin,marks);root.add(frame);
 const oldGrid=root.children.filter(o=>/^embedded (?:day|night) latitude/.test(o.name));
 const retained=new Map([...oldGrid,day,night,term].map(o=>[o,{visible:o.visible,castShadow:o.castShadow,flag:o.userData.keepInstanceTransform}]));
 for(const o of retained.keys()){o.userData.keepInstanceTransform=true;if(oldGrid.includes(o))o.castShadow=false;}
 const anchor=new T.Object3D();anchor.name='Earth instrument physical approach center';anchor.position.y=C;root.add(anchor);
 const owned=new Set(),own=x=>(owned.add(x),x);
 // Preserve the static apparatus, its meshes, exact original half-sphere
 // coordinates/normal/UV attributes and its opaque pickable surfaces. This
 // is a live material only: both transforms share the same decoded land
 // coverage; night uses a separate restrained land tint, not a new map.
 const originalSurface={day:day.material,night:night.material};let geographicPaint=null;
 function activeSurface(){
  if(geographicPaint)return geographicPaint;
  const d=own(new T.DataTexture(geographicAtlas(),512,256,T.RGBAFormat,T.UnsignedByteType));
  d.name='illustrative Natural Earth physical land and lakes';d.colorSpace=T.SRGBColorSpace;d.wrapS=T.RepeatWrapping;d.wrapT=T.ClampToEdgeWrapping;
  d.magFilter=T.LinearFilter;d.minFilter=T.LinearMipmapLinearFilter;d.generateMipmaps=true;d.repeat.set(.5,1);d.offset.x=.25;d.needsUpdate=true;
  const n=own(new T.DataTexture(geographicNightPixels,512,256,T.RGBAFormat,T.UnsignedByteType));
  n.name='same illustrative physical land and lakes | night tint';n.colorSpace=d.colorSpace;n.wrapS=d.wrapS;n.wrapT=d.wrapT;
  n.magFilter=d.magFilter;n.minFilter=d.minFilter;n.generateMipmaps=d.generateMipmaps;n.repeat.copy(d.repeat);n.offset.x=.75;n.needsUpdate=true;
  const dayPaint=own(originalSurface.day.clone()),nightPaint=own(originalSurface.night.clone());
  dayPaint.color.setRGB(1,1,1);dayPaint.map=d;
  // Equal ocean albedo would retain the original dark hemisphere colour:
  // this purely illustrative tint preserves the actual day/night division.
  const D=originalSurface.day.color,N=originalSurface.night.color;
  nightPaint.color.setRGB(N.r/D.r,N.g/D.g,N.b/D.b);nightPaint.map=n;
  return geographicPaint={dayPaint,nightPaint,d,n};
 }
 const quiet=own(new T.MeshBasicMaterial({color:'#d2e1d7',opacity:.37,transparent:true,depthWrite:false}));
 const equator=own(new T.MeshBasicMaterial({color:'#dce9cd',opacity:.55,transparent:true,depthWrite:false}));
 const prime=own(new T.MeshBasicMaterial({color:'#ebe4bc',opacity:.66,transparent:true,depthWrite:false}));
 function curve(name,points,closed,radius,m){
  const path=new T.CatmullRomCurve3(points,closed);const o=new T.Mesh(own(new T.TubeGeometry(path,closed?72:48,radius,4,closed)),m);
  o.name=name;o.renderOrder=2;o.userData.keepInstanceTransform=true;spin.add(o);return o;
 }
 const radius=R-.00035;
 for(const latitude of [-60,-30,0,30,60]){
  const f=latitude*Math.PI/180,r=Math.cos(f)*radius;
  curve('rotating original parallel '+latitude,Array.from({length:72},(_,i)=>new T.Vector3(r*Math.cos(i*TAU/72),Math.sin(f)*radius,r*Math.sin(i*TAU/72))),true,latitude===0?.0027:.0017,latitude===0?equator:quiet);
 }
 for(const longitude of [0,30,60,90,120,150,180,-30,-60,-90,-120,-150]){
  const l=longitude*Math.PI/180;
  const o=curve('rotating original meridian '+longitude,Array.from({length:49},(_,i)=>{
   // Stop ink 0.6° before each pole to leave the actual bearing readable.
   const f=(i/48-.5)*(Math.PI-Math.PI/150);
   return new T.Vector3(radius*Math.cos(f)*Math.cos(l),radius*Math.sin(f),-radius*Math.cos(f)*Math.sin(l));
  }),false,longitude===0?.003:.00155,longitude===0?prime:quiet);
  o.userData.longitude=longitude;
 }
 const normalY=new T.Vector3(0,1,0), worldCenter=new T.Vector3(),rel=new T.Vector3(),normal=new T.Vector3(),
  radial=new T.Vector3(),east=new T.Vector3(),south=new T.Vector3(),placeBasis=new T.Matrix4();
 const pinMaterials={
  a:[0xcd955c,0x855632],b:[0xb3a2c7,0x675978],both:[0xd6cdac,0x68583f]
 };
 const capRadius=.053;
 function pin(id){
  const p=new T.Group();p.name='original site marker '+id;marks.add(p);
  const circ=id!=='b',foot=.024,r=capRadius,top=.031,seat=Math.sqrt(R*R-foot*foot)-R-.0014;
  // A planted narrow foot marks the original site; the enlarged bevel is
  // above the shell and belongs to that same pin, not a foreground label.
  const shape=new T.LatheGeometry([[0,seat],[foot,seat],[foot,.010],[r*.83,.019],[r,.024],[r*.91,top],[0,top]].map(([u,y])=>new T.Vector2(u,y)),circ?36:4);
  const body=new T.Mesh(own(shape),own(new T.MeshBasicMaterial({color:pinMaterials[id][1]})));
  body.name='solid geographical pin '+id;body.userData.keepInstanceTransform=true;p.add(body);
  const cap=new T.Mesh(own(new T.CircleGeometry(r*.882,circ?36:4)),own(new T.MeshBasicMaterial({color:pinMaterials[id][0]})));
  cap.rotation.x=-Math.PI/2;cap.position.y=top+.0003;cap.userData.keepInstanceTransform=true;p.add(cap);
  const canvas=makeCanvas?.();
  if(canvas){
   canvas.width=canvas.height=96;const a=canvas.getContext('2d');
   if(a){
    a.clearRect(0,0,96,96);a.fillStyle='#273333';a.font=(id==='both'?'700 50px ':'700 76px ')+'system-ui,sans-serif';
    a.textAlign='center';a.textBaseline='middle';a.fillText(id==='both'?'AB':id.toUpperCase(),48,51);
    const map=own(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;
    const ins=new T.Mesh(own(new T.PlaneGeometry(r*1.32,r*1.32)),own(new T.MeshBasicMaterial({map,alphaTest:.38,transparent:true,depthWrite:false})));
    ins.name='inscribed site '+id;ins.rotation.x=-Math.PI/2;ins.position.y=top+.0006;ins.userData.keepInstanceTransform=true;
    ins.renderOrder=4;p.add(ins);
   }
  }
  return p;
 }
 const pins={a:pin('a'),b:pin('b'),both:pin('both')};
 const labels=Object.fromEntries(Object.entries(pins).map(([id,pin])=>[id,pin.children.find(o=>o.name==='inscribed site '+id)]));
 let state=null,active=false;
 function reveal(on){
  for(const o of oldGrid)o.visible=on?false:retained.get(o).visible;
  if(on){const a=activeSurface();day.material=a.dayPaint;night.material=a.nightPaint;}
  else{day.material=originalSurface.day;night.material=originalSurface.night;}
  frame.visible=on;active=on;
 }
 function update(value){
  const q=value?.solution??value;
  if(q?.ok!==true||!q.groups?.a||!q.groups?.b||!q.geometry||!Number.isFinite(q.geometry.rotationRad))return false;
  if(!active)reveal(true);
  if(state===q)return true;
  state=q;spin.rotation.y=q.geometry.rotationRad;
  // The genuine original half-sphere UV u spans its own meridian arc.
  // World longitude is phi-π/2; inverse-rotate by the same Core angle as
  // the geographic grid. Repeat wraps exactly at the shared ±180° seam.
  const shift=q.geometry.rotationRad/TAU;
  geographicPaint.d.offset.x=.25-shift;geographicPaint.n.offset.x=.75-shift;
  if(clockWheel?.rotor&&Number.isFinite(q.referenceHour))clockWheel.rotor.rotation.z=(6-q.referenceHour)*TAU/24;
  const qv=id=>new T.Vector3().fromArray(q.groups[id].normal);
  const A=qv('a'),B=qv('b'),gap=A.distanceTo(B)*R;
  const slim=Math.min(1,gap/(2.1*capRadius));
  for(const [id,n] of [['a',A],['b',B],['both',A]]){
   const p=pins[id];p.position.copy(n).multiplyScalar(R);
   // The site marker is fixed to rotating ground, not free to twist about
   // its radial stem. The physical letter's local top is -Z (north).
   radial.copy(n).normalize();east.crossVectors(normalY,radial).normalize();south.crossVectors(east,radial);
   p.quaternion.setFromRotationMatrix(placeBasis.makeBasis(east,radial,south));
   p.scale.set(id==='both'?1:slim,1,id==='both'?1:slim);
   p.visible=q.samePoint===true?id==='both':id!=='both';
   p.userData={geographicNormal:n.toArray(),site:id,markerNotSolarSource:true};
  }
  return true;
 }
 // Optional per-camera call removes grazing raised caps when their actual
 // sphere surface anchor is on the far side (perspective-aware). No sprite
 // is ever moved to the near side; foreground physical geometry depth-tests.
 function updateVisibility(camera){
  if(!active||!camera||!state)return;
  frame.getWorldPosition(worldCenter);
  const up=frame.localToWorld(new T.Vector3(0,R,0)).distanceTo(worldCenter);
  camera.getWorldPosition(rel).sub(worldCenter);
  for(const [id,node] of Object.entries(pins)){
   const enable=state.samePoint===true?id==='both':id!=='both';
   normal.fromArray(node.userData.geographicNormal).transformDirection(frame.matrixWorld);
   node.visible=enable&&rel.dot(normal)>up+1e-5;
  }
 }
 // An explicit reading camera in the same pavilion and on the same sphere.
 // Center both actual locations where geometry allows; a hidden back location
 // in ordinary Walk never gets moved to the front or reproduced in a HUD.
 let reading=null,blockers=null;
 const finished=(mat)=>(Array.isArray(mat)?mat:[mat]).some(m=>m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.opacity>0);
 const isShown=o=>{for(;o;o=o.parent)if(o.visible===false)return false;return true;};
 function fixedSolids(){
  if(blockers)return blockers;
  const all=new Set(root.children.filter(o=>o!==frame&&o!==day&&o!==night&&o.isMesh)),hall=root.parent?.parent;
  hall?.traverse(o=>{
   if(!o.isMesh||!finished(o.material)||o.isInstancedMesh)return;
   for(let p=o;p&&p!==hall;p=p.parent)if(p===root)return;
   all.add(o);
  });
  blockers=[];
  for(const o of all){
   if(o.isInstancedMesh)o.computeBoundingBox();else if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const box=(o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox)?.clone().applyMatrix4(o.matrixWorld);
   if(box&&box.distanceToPoint(worldCenter)<2.15){
    // An interval against the true torus slab can rule out the open
    // center before running the exact bronze/ceramic triangle test.
    const raw=o.geometry.type==='TorusGeometry'?o.geometry.parameters:null;
    const bound=raw?{inv:o.matrixWorld.clone().invert(),r:raw.radius,t:raw.tube}:null;
    blockers.push({o,box,bound});
   }
  }
  return blockers;
 }
 function readingView(value,{w,h,area,inside}={}){
  const q=value?.solution??value;
  if(!active||q!==state||!area||typeof inside!=='function'||![w,h,...area].every(Number.isFinite)||
     !(w>=320&&h>=380))return null;
  const [x0,x1,y0,y1]=area;if(!(x1-x0>=168&&y1-y0>=172))return null;
  const key=[w,h,...area,q.referenceHour,...q.groups.a.normal,...q.groups.b.normal].join('|');
  if(reading?.key===key)return reading.view;
  const keep=view=>{reading={key,view};return view;};
  const ids=q.samePoint?['both']:['a','b'];
  if(!ids.every(id=>labels[id]?.material?.map))return keep(null);
  frame.updateWorldMatrix(true,true);frame.getWorldPosition(worldCenter);
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),can=new T.PerspectiveCamera(60,w/h,.055,120),
   nA=V().fromArray(q.groups.a.normal).transformDirection(frame.matrixWorld),
   nB=V().fromArray(q.groups.b.normal).transformDirection(frame.matrixWorld),bis=nA.clone().add(nB);
  if(bis.lengthSq()<1e-4||Math.abs(bis.normalize().y)>.25)return keep(null);
  const azimuth=Math.atan2(bis.x,bis.z),rocks=fixedSolids(),ray=new T.Raycaster(),boxHit=V();
  const samples=ids.map(id=>{
   const label=labels[id],pin=pins[id],p=label.geometry.parameters;
   return {pin,label,n:V().fromArray(pin.userData.geographicNormal).transformDirection(frame.matrixWorld),
    anchor:pin.getWorldPosition(V()),shape:[[-.25,-.34],[-.25,.34],[.25,-.34],[.25,.34]].map(([x,y])=>label.localToWorld(V(p.width*x,p.height*y,0))),
    rays:[[-.16,-.23],[.16,-.23],[-.16,.23],[.16,.23],[0,0]].map(([x,y])=>label.localToWorld(V(p.width*x,p.height*y,0)))};
  });
  const fixedScale=frame.localToWorld(V(0,R,0)).distanceTo(worldCenter)/R;
  const safeRadius=.654*fixedScale,shell=new T.Sphere(worldCenter,R*fixedScale),
   torusStart=V(),torusEnd=V();
  function mayMeetTorus(bound,target){
   const a=torusStart.copy(can.position).applyMatrix4(bound.inv),b=torusEnd.copy(target).applyMatrix4(bound.inv),
    dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,t=bound.t+1e-5;
   let lower=0,upper=1;
   if(Math.abs(dz)<1e-9){if(Math.abs(a.z)>t)return false;}
   else{
    const l=(-t-a.z)/dz,h=(t-a.z)/dz;
    lower=Math.max(0,Math.min(l,h));upper=Math.min(1,Math.max(l,h));
    if(upper<lower)return false;
   }
   const r=u=>Math.hypot(a.x+dx*u,a.y+dy*u),min=Math.max(lower,Math.min(upper,-(a.x*dx+a.y*dy)/(dx*dx+dy*dy||1)));
   return Math.max(r(lower),r(upper))>=bound.r-t&&r(min)<=bound.r+t;
  }
  const clear=(target,ob)=>{
   const d=target.clone().sub(can.position),len=d.length();ray.set(can.position,d.normalize());ray.near=can.near;ray.far=len+.00016;
   const hit=ray.intersectObject(ob,false)[0];if(!hit)return false;ray.far=hit.distance-.0001;
   // The exact faceted half-spheres lie within this analytic enclosure.
   // It is allowed to reject an uncertain grazing ray, never to certify
   // that a physical shell triangle is absent by dropping it outright.
   const coreHit=ray.ray.intersectSphere(shell,boxHit);
   if(coreHit&&coreHit.distanceToSquared(can.position)<ray.far*ray.far)return false;
   return !rocks.some(({o,box,bound})=>isShown(o)&&ray.ray.intersectBox(box,boxHit)&&
    boxHit.distanceToSquared(can.position)<hit.distance*hit.distance&&(!bound||mayMeetTorus(bound,target))&&ray.intersectObject(o,false).length);
  };
  // At a narrow reading area, a slightly farther real eye can reduce the
  // perspective squeeze of upright geographic letters. The last eye is
  // still within the existing 2.15m solid collection minus .075m clearance.
  for(const step of [0,.075,-.075,.15,-.15,.23,-.23])for(const depth of [1.46,1.55,1.66,1.76,1.86,1.98,2.05]){
   const a=azimuth+step;can.position.copy(worldCenter).add(V(Math.sin(a)*depth,.025,Math.cos(a)*depth));
   if(!inside(can.position)||rocks.some(({box})=>box.distanceToPoint(can.position)<.075))continue;
   const distance=can.position.distanceTo(worldCenter);
   const scale=(Math.min(x1-x0,y1-y0)-14)/2*Math.sqrt(distance*distance-safeRadius*safeRadius)/safeRadius;
   const fov=Math.atan(h*.5/scale)*360/Math.PI;if(!(fov>=28&&fov<=95))continue;
   can.fov=fov;can.up.set(0,1,0);can.lookAt(worldCenter);can.updateMatrixWorld(true);
   can.setViewOffset(w,h,(w-x0-x1)*.5,(h-y0-y1)*.5,w,h);
   const project=p=>{const c=p.clone().project(can);return [(c.x+1)*w*.5,(1-c.y)*h*.5,c.z];};
   const fit=([x,y,z])=>x>=x0&&x<=x1&&y>=y0&&y<=y1&&Math.abs(z)<1;
   if(!samples.every(({label,n,anchor,shape,rays})=>{
    if(can.position.clone().sub(anchor).normalize().dot(n)<.31)return false;
    const corners=shape.map(project),ext=i=>Math.max(...corners.map(s=>s[i]))-Math.min(...corners.map(s=>s[i]));
    return corners.every(fit)&&ext(0)>=3.7&&ext(1)>=7.2&&rays.every(r=>clear(r,label));
   }))continue;
   // Inspect the original globe surfaces with exactly the same unchanged
   // equinox law; true fixed terminator/yoke mesh remains in depth testing.
   return keep(can);
  }
  return keep(null);
 }
 function deactivate(){reveal(false);reading=null;}
 function destroy(){deactivate();for(const [o,q] of retained){o.castShadow=q.castShadow;if(q.flag===undefined)delete o.userData.keepInstanceTransform;else o.userData.keepInstanceTransform=q.flag;}
  frame.removeFromParent();anchor.removeFromParent();for(const x of owned)x.dispose();}
 deactivate();
 return {root,frame,spin,pins,anchor,clockWheel,pickables:[day,night],update,updateVisibility,readingView,deactivate,destroy,
  getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),view:()=>({state,active,frame,spin,pins,day,night,term,oldGrid,R})};
}
g.ScienceLiveEarthStage=Object.freeze({build});
})(globalThis);
