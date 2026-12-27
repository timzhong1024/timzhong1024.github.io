// Fit the composite transform, without using the original anchors as a starting guess.
function fitWorker(){
 const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
 function samples(n,start){
   function radical(i,b){
     let f=1,v=0;
     while(i){f/=b;v+=f*(i%b);i=Math.floor(i/b)}
     return v
   }
   const convert=transform(),tmp=[0,0,0],samples=[];
   for(let i=start;i<start+n;i++){
     const r=radical(i,2),g=radical(i,3),b=radical(i,5);
     convert(r,g,b,tmp);
     const [l,a,c]=lab(lin(r),lin(g),lin(b));
     const [L,A,C]=lab(lin(tmp[0]),lin(tmp[1]),lin(tmp[2]));
     samples.push([a/scale,c/scale,l,L,A,C])
   }
   return samples
 }
 const train=samples(480,1);
 // One point uses eight variables. Bounds match the editor.
 const bounds=[[-1,1],[-1,1],[0,1],[.05,.999],[.05,.999],[-Math.PI,Math.PI],[-1,1],[-1,1]];
 function normalize(v){
   for(let i=0;i<v.length;i++){
     const [lo,hi]=bounds[i%8];v[i]=Math.max(lo,Math.min(hi,v[i]))
   }
   for(let i=0;i<v.length;i+=8){
     const c=Math.hypot(v[i],v[i+1]);
     if(c>1){v[i]/=c;v[i+1]/=c}
     v[i+7]=clamp(v[i+2]+v[i+7])-v[i+2]
   }
   return v
 }
 function unpack(v){
   const result=[];
   for(let i=0;i<v.length;i+=8){
     const [x,y,l,r,lr,angle,delta,light]=v.slice(i,i+8);
     const h=Math.atan2(y,x)+angle,c=clamp(Math.hypot(x,y)+delta);
     result.push({x,y,l,r,lr,angle,delta,light,u:Math.cos(h)*c,v:Math.sin(h)*c,balance:.5,lock:false})
   }
   return result
 }
 function residual(params,data=train){
   const evaluate=field(unpack(params)),err=new Float64Array(data.length*3);
   let sum=0,j=0;
   for(const [x,y,l,L,A,B] of data){
     const [u,v,mix,light]=evaluate(x,y,l,-1);
     mapped(clamp(l+light),u*scale,v*scale,mix,null,0);
     const [dl,da,db]=lab(clamp(red),clamp(green),clamp(blue));
     err[j++]=dl-L;err[j++]=da-A;err[j++]=db-B;
     sum+=(dl-L)**2+(da-A)**2+(db-B)**2
   }
   return {err,sum}
 }
 // Damped Gauss-Newton on OKLab residuals. Reuse the Jacobian on rejected steps.
 function improve(params,steps){
   let state=residual(params),damping=.01;
   for(let pass=0;pass<steps;pass++){
     const n=params.length,J=[];
     for(let k=0;k<n;k++){
       const trial=params.slice(),h=.0002;
       trial[k]+=h;
       const e=residual(trial).err;
       for(let j=0;j<e.length;j++)e[j]=(e[j]-state.err[j])/h;
       J.push(e)
     }
     const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
     const mat=J.map((a,i)=>[...J.map((b,k)=>k<=i?dot(a,b):0),-dot(a,state.err)]);
     for(let i=0;i<n;i++)for(let k=0;k<i;k++)mat[k][i]=mat[i][k];
     let improved=false;
     for(let attempt=0;attempt<6;attempt++){
       const A=mat.map(row=>row.slice());
       for(let i=0;i<n;i++)A[i][i]+=damping*(.01+A[i][i]);
       for(let i=0;i<n;i++){
         for(let k=i+1;k<n;k++){
           const w=A[k][i]/A[i][i];
           for(let j=i;j<=n;j++)A[k][j]-=w*A[i][j]
         }
       }
       const trial=params.slice(),step=[];
       for(let i=n-1;i>=0;i--){
         let v=A[i][n];for(let j=i+1;j<n;j++)v-=A[i][j]*step[j];
         step[i]=v/A[i][i];trial[i]+=step[i]
       }
       const next=residual(normalize(trial));
       if(next.sum<state.sum){
         const gain=state.sum-next.sum;
         params=trial;state=next;damping=Math.max(.000001,damping*.35);
         if(gain<1e-9||gain<state.sum*.0001)return params;
         improved=true;break
       }
       damping*=6
     }
     if(!improved)break
   }
   return params
 }
 function addPoint(v){
   const {err}=residual(v);
   const order=train.map((_,i)=>[i,err[i*3]**2+err[i*3+1]**2+err[i*3+2]**2]).sort((a,b)=>b[1]-a[1]);
   let best=Infinity,guess;
   const seeds=[];
   for(const [i] of order){
     const [x,y,l,L,A,B]=train[i];
     if(seeds.some(s=>Math.hypot(x-s[0],y-s[1],l-s[2])<.13))continue;
     seeds.push([x,y,l]);
     const angle=Math.atan2(x*B-y*A,x*A+y*B),delta=Math.hypot(A,B)/scale-Math.hypot(x,y);
     for(const r of [.13,.3,.62]){
       const trial=v.concat(x,y,l,r,r,angle,delta,L-l),score=residual(trial).sum;
       if(score<best){best=score;guess=trial}
     }
     if(seeds.length===10)break
   }
   return guess
 }
 let best=[],score=residual([]).sum;
 for(let i=1;i<=10&&score/train.length>1e-6;i++){
   postMessage({progress:i});
   const trial=improve(addPoint(best),i<=3?15:6),next=residual(trial).sum;
   if(next>=score*.997)break;
   best=trial;score=next
 }
 // Independent, disjoint low-discrepancy RGB samples, never used by the solver.
 const test=samples(4096,8193);
 function stats(v){
   const e=residual(v,test).err;
   const distances=test.map((_,i)=>100*Math.hypot(e[i*3],e[i*3+1],e[i*3+2])).sort((a,b)=>a-b);
   return {mean:distances.reduce((a,b)=>a+b,0)/test.length,p95:distances[Math.ceil(.95*test.length)-1],max:distances.at(-1)}
 }
 postMessage({fitted:unpack(best),before:stats([]),after:stats(best)})
}
function fitter(){
 const code=[
   'const scale=.33,tau=2*Math.PI,HUES=720,clamp=v=>Math.min(1,Math.max(0,v)),precisionOf=v=>v>=1?0:1/(v*v);',
   'let red,green,blue,limits,peaks,points,cube,hover=-1;',
   ...[lab,linear,limit,mapped,field,lookup,transform,fitWorker].map(f=>f.toString()),
   'self.onmessage=({data})=>{({limits,peaks,points,cube}=data);fitWorker()}'
 ].join('\n');
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
}
const fitDialog=$('fitDialog');
let fitJob=null,candidate=null;
function drawFitPreview(canvas,convert){
 const ratio=Math.min(1,480/Math.max(photo.width,photo.height));
 canvas.width=Math.round(photo.width*ratio)||1;canvas.height=Math.round(photo.height*ratio)||1;
 const c=canvas.getContext('2d',{willReadFrequently:true});
 c.drawImage(sourceImage,0,0,canvas.width,canvas.height);
 const img=c.getImageData(0,0,canvas.width,canvas.height),a=img.data,rgb=[0,0,0];
 for(let i=0;i<a.length;i+=4){
   convert(a[i]/255,a[i+1]/255,a[i+2]/255,rgb);
   a[i]=rgb[0]*255;a[i+1]=rgb[1]*255;a[i+2]=rgb[2]*255
 }
 c.putImageData(img,0,0)
}
function stopFitting(){
 fitJob?.terminate();fitJob=null
}
fitDialog.onclose=()=>{stopFitting();candidate=null};
$('keepLut').onclick=()=>fitDialog.close();
$('fitCube').onclick=()=>{
 if(!cube||!sourceImage||fitDialog.open||pending||adjusting||drag||stroke)return;
 const target=cube,startPoints=JSON.stringify(points),source=sourceImage;
 $('notice').hidden=true;
 const summary=$('fitSummary'),detail=$('fitDetail'),apply=$('applyFit');
 apply.hidden=true;$('fitImages').hidden=true;$('keepLut').textContent=(isEnglish?'Cancel':'取消');
 summary.textContent=(isEnglish?'Analyzing the LUT and edits…':'正在分析 LUT 和当前调整…');
 detail.textContent=(isEnglish?'Trying up to ten points. Close to keep the current grade.':'最多尝试 10 个控制点。关闭后保留当前效果。');
 fitDialog.showModal();
 function failed(){
   stopFitting();summary.textContent=(isEnglish?'Fit failed. The LUT and edits are unchanged.':'这次拟合未完成，原来的 LUT 和调整已保留。');
   detail.textContent='';apply.hidden=true
 }
 try{
   const job=fitJob=fitter();
   job.onerror=failed;
   job.onmessage=({data})=>{
     if(job!==fitJob)return;
     if(data.progress){summary.textContent=(isEnglish?'Trying ':'正在尝试 ')+data.progress+(isEnglish?(data.progress===1?' point':' points')+'…':' 个控制点…');return}
     stopFitting();
     const {fitted,after,before}=data;
     if(!Number.isFinite(after.max)||sourceImage!==source||cube!==target||JSON.stringify(points)!==startPoints){failed();return}
     const useful=fitted.length>0&&after.mean<before.mean;
     summary.textContent=useful?(isEnglish?'Found ':'拟合得到 ')+fitted.length+(isEnglish?(fitted.length===1?' point':' points')+'. Applying this fit replaces the LUT and points. You can undo this.':' 个控制点。采用后会替换底层 LUT 和当前控制点，可撤销。'):
       fitted.length?(isEnglish?'The mean error did not improve. Keep the LUT.':'拟合没有降低平均误差，建议保留 LUT。'):(isEnglish?'Colors are close to the original. No points needed.':'采样结果接近原色，未生成控制点。');
     detail.textContent=(isEnglish?'Tested on 4,096 other sRGB colors. Lower is better. Mean ':'另测 4,096 种 sRGB 颜色，色差越小越接近。平均 ')+after.mean.toFixed(2)+(isEnglish?', 95% at or below ':'，95% 不超过 ')+after.p95.toFixed(2)+(isEnglish?', max ':'，最大 ')+after.max.toFixed(2)+(isEnglish?' (OKLab distance × 100).':'（OKLab 距离 × 100）。');
     drawFitPreview($('currentImage'),transform());
     drawFitPreview($('fitImage'),transform(null,fitted));
     $('fitImages').hidden=false;$('keepLut').textContent=(isEnglish?'Keep LUT':'保留原 LUT');
     if(useful){candidate={source,target,startPoints,fitted};apply.hidden=false}
   };
   job.postMessage({limits,peaks,points,cube})
 }catch(err){failed()}
};
$('applyFit').onclick=()=>{
 const data=candidate;
 fitDialog.close();
 if(!data||sourceImage!==data.source||cube!==data.target||JSON.stringify(points)!==data.startPoints)return;
 save();cube=null;points=data.fitted;sel=0;hover=-1;probe=null;applyBase();setMode(2);
 professionalMode(true,false);
 notice((isEnglish?'Converted to ':'已转换为 ')+points.length+(isEnglish?(points.length===1?' point':' points')+'. Undo to restore the LUT.':' 个控制点 · 可撤销恢复原 LUT'))
};
