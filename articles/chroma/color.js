const tau=2*Math.PI;
// D65 OKLab. The disc spans chroma 0..0.33.
const scale=.33,decode=Float64Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
const encode=Uint8ClampedArray.from({length:65536},(_,i)=>255*(i<=205?12.92*i/65535:1.055*(i/65535)**(1/2.4)-.055));
function lab(r,g,b){
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),
 m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),
 s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]
}
let red,green,blue;
function linear(L,a,b){
 let l=L+.3963377774*a+.2158037573*b,m=L-.1055613458*a-.0638541728*b,s=L-.0894841775*a-1.291485548*b;
 l*=l*l;m*=m*m;s*=s*s;
 red=4.0767416621*l-3.3077115913*m+.2309699292*s;
 green=-1.2684380046*l+2.6097574011*m-.3413193965*s;
 blue=-.0041960863*l-.7034186147*m+1.707614701*s;
 return Math.min(red,green,blue)>=-1e-7&&Math.max(red,green,blue)<=1.0000001
}
// Cache the sRGB boundary for each hue and lightness.
const HUES=720,levels=256,limits=new Float32Array(HUES*257),peaks=new Float32Array(HUES);
for(let h=0;h<HUES;h++){
 const a=Math.cos(tau*h/HUES),b=Math.sin(tau*h/HUES);
 let peak=0;
 for(let j=1;j<levels;j++){
   let lo=0,hi=scale;
   for(let k=0;k<14;k++){
    const c=(lo+hi)/2;
    if(linear(j/levels,a*c,b*c))lo=c;else hi=c
   }
   limits[h*257+j]=lo;
   if(lo>peak){peak=lo;peaks[h]=j/levels}
 }
}
function limit(h,l){
 const j=Math.min(255,l*256|0),t=l*256-j,k=h*257+j;
 return limits[k]+t*(limits[k+1]-limits[k])
}
const channel=v=>encode[Math.min(65535,Math.max(0,Math.round(v*65535)))];
function mapped(l,a,b,mix,out,i){
 if(!linear(l,a,b)){
   const c=Math.sqrt(a*a+b*b),angle=(Math.atan2(b,a)/tau+1)*HUES%HUES,h=angle|0,next=(h+1)%HUES,t=angle-h;
   const peak=peaks[h]*(1-t)+peaks[next]*t;
   if(mix>0){
    // Find the nearest feasible lightness, or the peak for impossible requests.
    let lo=l,hi=peak;
    if(c<limit(h,peak)*(1-t)+limit(next,peak)*t){
     for(let j=0;j<9;j++){
      const mid=(lo+hi)*.5;
      if(limit(h,mid)*(1-t)+limit(next,mid)*t<c)lo=mid;else hi=mid
     }
    }
    l+=(hi-l)*mix
   }
   const k=Math.min(1,(limit(h,l)*(1-t)+limit(next,l)*t)/Math.max(1e-8,c));
   linear(l,a*k,b*k)
 }
 if(!out)return;
 out[i]=channel(red);out[i+1]=channel(green);out[i+2]=channel(blue)
}

const clamp=v=>Math.min(1,Math.max(0,v));

function point(x,y,l=.60){return {x,y,l,u:x,v:y,r:.30,lr:.30,lock:false,balance:.50,light:0}}

const precisionOf=v=>v>=1?0:1/(v*v);
function field(ps=points){
 const n=ps.length,axes=new Float32Array(20),anchors=new Float32Array(40),coefs=new Float32Array(40);
 ps.forEach((p,i)=>{
   const group=(p.r>=1?1:0)+(p.lr>=1?2:0);
   axes.set([precisionOf(p.r),precisionOf(p.lr)],2*i);
   anchors.set([p.x,p.y,p.l,group],4*i);
   coefs.set([p.angle??Math.atan2(p.x*p.v-p.y*p.u,p.x*p.u+p.y*p.v),
     p.delta??(Math.hypot(p.u,p.v)-Math.hypot(p.x,p.y)),p.balance-.5,p.light],4*i)
 });
 const odds=new Float64Array(n),total=new Float64Array(4);
 function warp(x,y,l=points[sel]?.l??.6,target=hover){
   total.fill(1);
   for(let i=0;i<n;i++){
     const j=i*4;
     const d2=((x-anchors[j])**2+(y-anchors[j+1])**2)*axes[2*i]+(l-anchors[j+2])**2*axes[2*i+1];
     const v=2**(-d2);
     odds[i]=v/Math.max(1e-7,1-v);
     total[anchors[j+3]]+=odds[i]
   }
   let theta=0,delta=0,balance=.5,light=0,weight=0;
   for(let i=0;i<n;i++){
     const j=i*4,w=odds[i]/total[anchors[j+3]];
     if(i===target)weight=w;
     theta+=w*coefs[j];delta+=w*coefs[j+1];balance+=w*coefs[j+2];light+=w*coefs[j+3]
   }
   const r=Math.hypot(x,y),radius=clamp(r+delta*Math.min(1,r/.04)),angle=Math.atan2(y,x)+theta;
   return [radius*Math.cos(angle),radius*Math.sin(angle),clamp(balance),light,theta,weight]
 }
 warp.axes=axes;warp.anchors=anchors;warp.coefs=coefs;
 return warp
}
