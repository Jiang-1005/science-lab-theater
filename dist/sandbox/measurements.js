'use strict';
(function(global){
const BOUNCE={gate:2.30,low:.05,high:.85,ball:2,plate:1,autoStop:2.20};
const METRICS={v:{name:'速度大小',unit:'m/s'},y:{name:'质心高度',unit:'m'},e:{name:'平动动能',unit:'J'}};
function newProbe(){return {fell:false,contactAt:null,max:null,peakAt:null,peakX:0,peakZ:0,vel:0,rising:false,done:false,cleared:false}}
function observeProbe(p,t,y,velocity,hasContact,x=0,z=0){
  if(p.done)return p;
  if(velocity<-.06)p.fell=true;
  if(p.fell&&hasContact&&p.contactAt===null)p.contactAt=t;
  if(p.contactAt!==null){
    if(velocity>.06)p.rising=true;
    if(p.max===null||y>p.max){p.max=y;p.peakAt=t;p.peakX=x;p.peakZ=z}
    if(p.rising&&p.vel>0&&velocity<=0||!p.rising&&t-p.contactAt>.30&&Math.abs(velocity)<.06)p.done=true;
    if(p.max>BOUNCE.gate&&p.rising)p.cleared=true;
  }
  p.vel=velocity;return p
}
function chooseSeries(A,B,id){return {a:A?.id===id?A.trace:[],b:B.filter(x=>x.id===id)}}
function seriesBounds(series,metric,gate=null){
  let min=0,max=.05,end=2;
  if(gate!==null){min=Math.min(min,gate);max=Math.max(max,gate)}
  for(const set of series)for(const s of set){
    const v=s[metric];end=Math.max(end,s.t);min=Math.min(min,v);max=Math.max(max,v)
  }
  const step0=(max-min)/4,power=Math.pow(10,Math.floor(Math.log10(step0))),n=step0/power;
  const step=(n>5?10:n>2?5:n>1?2:1)*power;
  min=Math.floor(min/step)*step;max=Math.ceil(max/step)*step;
  return {min,max,end,step}
}
function samplesForPlot(series,k,limit=360){
  if(series.length<=limit)return series;
  const result=[series[0]],stride=Math.ceil((series.length-2)/(Math.floor((limit-2)/2)));
  for(let i=1;i<series.length-1;i+=stride){
    let lo=i,hi=i;for(let j=i+1;j<Math.min(series.length-1,i+stride);j++){if(series[j][k]<series[lo][k])lo=j;if(series[j][k]>series[hi][k])hi=j}
    for(const index of (lo===hi?[lo]:lo<hi?[lo,hi]:[hi,lo]))result.push(series[index])
  }
  result.push(series.at(-1));return result
}
const api={BOUNCE,METRICS,newProbe,observeProbe,chooseSeries,seriesBounds,samplesForPlot};
if(typeof module==='object'&&module.exports)module.exports=api;else global.BenchMeasures=api
})(globalThis);
