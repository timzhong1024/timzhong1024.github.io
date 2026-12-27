(()=>{
 const isEnglish=document.documentElement.lang==='en';
 const $=id=>document.getElementById(id);
 function choices(id,initial,draw){
   const buttons=Array.from($(id).children);
   function select(n){
     buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
     draw(n)
   }
   buttons.forEach((b,i)=>b.onclick=()=>select(i));
   select(initial)
 }
 function tools(canvas){
   const ctx=canvas.getContext('2d'),ink=getComputedStyle(canvas).color;
   ctx.clearRect(0,0,canvas.width,canvas.height);
   function line(a,b,color=ink,width=3){
     ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
     ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
   }
   function dot([x,y],r,color){
     ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=color;ctx.fill();
     ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.stroke()
   }
   function text(str,x,y,align='left'){
     ctx.font='38px system-ui';ctx.fillStyle=ink;ctx.textAlign=align;ctx.fillText(str,x,y)
   }
   return {ctx,line,dot,text,ink}
 }
 function orb(){
   const {ctx,line,dot,text,ink}=tools($('orb'));
   const H=+$('depth').value/100;
   const [l,a,b]=lab(decode[94],decode[144],decode[207]);
   const [m,u,v]=lab(decode[51],decode[70],decode[86]);
   const k=420,ox=475,oy=320,tilt=.33,cy=Math.cos(tilt),sy=Math.sin(tilt);
   const project=(x,y,z)=>[ox+k*(x-y*.78),oy+k*((.78*x+y)*sy-z*cy*1.268)];
   const sky=project(0,0,0),D=Math.hypot(a-u,b-v)/scale;
   const sea=project(D*.9,-D*Math.sqrt(1-.9**2),m-l);
   line([ox,17],[ox,626],ink,2);
   text((isEnglish?'L':'明度'),ox-36,49,'right');
   const radius=k*.3*1.268,height=k*1.268*Math.hypot(.3*sy,H*cy);
   const glow=ctx.createRadialGradient(ox-42,oy-18,2,ox,oy,Math.max(height,radius));
   glow.addColorStop(0,'#64c9ff55');glow.addColorStop(1,'#3e80d326');
   ctx.beginPath();ctx.ellipse(ox,oy,radius,height,0,0,tau);ctx.fillStyle=glow;ctx.fill();
   ctx.strokeStyle='#498ec9';ctx.lineWidth=3;ctx.stroke();
   for(let i=-3;i<=3;i++){
     const t=i*Math.PI/8;
     ctx.beginPath();ctx.ellipse(ox,oy-k*1.268*H*cy*Math.sin(t),radius*Math.cos(t),radius*sy*Math.cos(t),0,0,tau);
     ctx.strokeStyle=i?'#438dbe6a':'#438dbe';ctx.stroke()
   }
   for(const t of [.3,1.2,2.1,3]){
     ctx.beginPath();
     for(let i=0;i<=100;i++){
       const q=i*tau/100;
       ctx.lineTo(...project(.3*Math.cos(q)*Math.cos(t),.3*Math.cos(q)*Math.sin(t),H*Math.sin(q)))
     }
     ctx.strokeStyle='#438dbe77';ctx.stroke()
   }
   ctx.setLineDash([9,9]);line(sky,sea);ctx.setLineDash([]);
   const top=oy-H*k*cy*1.268;
   line([228,top],[228,oy],'#468bc1',4);
   for(const y of [top,oy])line([213,y],[243,y],'#468bc1',4);
   text('H',192,(top+oy)/2+12,'right');
   dot(sky,17,'#5e90cf');text((isEnglish?'Sky':'天'),ox-32,oy-14,'right');
   dot(sea,17,'#334656');text((isEnglish?'Sea':'海'),sea[0]+32,sea[1]+14);
   text((isEnglish?'50% weight':'50% 等权面'),700,145);line([705,163],[ox+radius*.9,oy-height*.43],'#438dbe')
 }
 $('depth').addEventListener('input',orb);orb();
 choices('voteChoice',0,n=>{
   const q=[0,1,9][n],total=q+2;
   [1,q,1].forEach((v,i)=>$('votes').children[i].style.width=100*v/total+'%');
   $('voteBar').textContent='';
   [(isEnglish?'Sky 1':'天空 1 票'),(isEnglish?'Sea ':'海水 ')+q+(isEnglish?'':' 票'),(isEnglish?'Original 1':'原色 1 票')].forEach(label=>{
     const span=document.createElement('span');span.textContent=label;$('voteBar').append(span)
   });
   $('voteResult').textContent='−45° ÷ '+total+' = '+Number((-45/total).toFixed(2))+'°'
 });
 // Evaluate the two anchors once and reuse the same pixels for both paths.
 const steps=[(isEnglish?'Input':'原图'),(isEnglish?'Weight':'天空权重'),(isEnglish?'Rotation':'色相转角'),(isEnglish?'Output':'输出颜色')].map(label=>{
   const el=document.createElement('div'),c=document.createElement('canvas');
   c.width=180;c.height=240;el.append(c,label);$('pipeline').append(el);return c.getContext('2d')
 });
 choices('pathChoice',0,n=>{
   steps.forEach(({canvas},i)=>canvas.parentNode.className=n&&i>1?'skip':i===(n?1:3)?'stop':'');
   $('pathResult').textContent=n?(isEnglish?'Write the weights directly as shades of gray.':'算出权重，直接写成灰度。'):(isEnglish?'Compute the turn, then map the color to the screen.':'用权重算转角，再把颜色映射回屏幕。')
 });
 function pipeline(){
   steps[0].drawImage($('scene'),0,0,180,240);
   const [src,mask,angle,out]=steps.map(()=>steps[0].getImageData(0,0,180,240));
   function anchor(r,g,b,t){
     const [l,x,y]=lab(decode[r],decode[g],decode[b]);
     return {...point(x/scale,y/scale,l),angle:t}
   }
   const warp=field([anchor(94,144,207,-Math.PI/4),anchor(51,70,86,0)]);
   for(let i=0;i<src.data.length;i+=4){
     const [l,a,b]=lab(decode[src.data[i]],decode[src.data[i+1]],decode[src.data[i+2]]);
     const [x,y,mix,,theta,w]=warp(a/scale,b/scale,l,0);
     mask.data.fill(255*w,i,i+3);
     const t=-theta*4/Math.PI;
     angle.data.set([25+55*t,38+184*t,55+176*t],i);
     mapped(l,x*scale,y*scale,mix,out.data,i)
   }
   [mask,angle,out].forEach((pixels,i)=>steps[i+1].putImageData(pixels,0,0))
 }
 $('scene').decode().then(pipeline).catch(()=>$('steps').hidden=true);
 let stage=0;
 function cube(n){
   stage=n;
   const {line,dot,ink,ctx}=tools($('block'));
   const pos=([x,y,z])=>[180+396*x+204*y,420+98*x-104*y-264*z];
   const corners=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,i>>2]);
   const rgb=p=>'rgb('+p.map(v=>Math.round(v*255)).join(',')+')';
   ctx.globalAlpha=.24;
   corners.forEach((p,i)=>p.forEach((v,j)=>{if(!v)line(pos(p),pos(corners[i+(1<<j)]),ink,4)}));
   ctx.globalAlpha=1;
   let nodes=corners;
   for(let k=0;k<n;k++){
     const next=[];
     for(let i=0;i<nodes.length;i+=2){
       const a=nodes[i],b=nodes[i+1],p=a.slice();p[k]=[.25,.5,.75][k];next.push(p);
       ctx.globalAlpha=k===n-1?1:.38;
       line(pos(a),pos(b),['#cd6956','#239a73','#448ce0'][k],6);
       dot(pos(a),12,rgb(a));dot(pos(b),12,rgb(b));ctx.globalAlpha=1
     }
     nodes=next
   }
   for(const p of nodes)dot(pos(p),n===3?38:23,rgb(p));
   $('blockText').textContent=[(isEnglish?'Eight inputs, one at each corner.':'8 种输入色，分别落在立方体的八个角。'),(isEnglish?'8 → 4　Mix 75% left with 25% right.':'8 → 4　每对取左端 75%，右端 25%。'),(isEnglish?'4 → 2　Take equal parts along green.':'4 → 2　绿轴上两端各取一半。'),(isEnglish?'2 → 1　Result RGB(64, 128, 191).':'2 → 1　最终颜色 RGB(64, 128, 191)。')][n]
 }
 choices('axisChoice',0,cube);
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{orb();cube(stage)});
 // Replay of orange-teal.cube. Each row uses the same 4,096 validation inputs.
 const trace=[{"mean":3.796,"p95":12.174,"max":20.411,"worst":[[20.411,[0,150,177],[11,79,150]],[20.232,[0,139,169],[6,70,138]],[20.121,[0,128,173],[9,59,140]],[20.118,[0,120,166],[4,51,130]],[19.605,[0,142,180],[2,74,159]],[19.535,[0,131,176],[20,62,146]],[19.526,[0,147,182],[29,79,155]],[19.356,[0,167,179],[12,101,163]]]},{"mean":1.044,"p95":3.193,"max":5.504,"worst":[[5.504,[247,125,57],[230,140,17]],[5.347,[222,104,59],[207,119,22]],[5.328,[242,119,67],[226,133,33]],[5.274,[224,118,42],[205,133,8]],[5.272,[229,109,66],[214,123,33]],[5.265,[230,122,47],[211,137,17]],[5.261,[246,122,69],[231,136,36]],[5.256,[252,117,68],[239,131,24]]]},{"mean":0.078,"p95":0.254,"max":2.439,"worst":[[2.439,[1,33,245],[0,53,241]],[1.846,[1,39,167],[0,48,167]],[1.66,[0,55,211],[0,64,213]],[1.629,[5,25,101],[1,18,100]],[1.584,[2,14,37],[0,10,35]],[1.289,[6,46,202],[0,39,200]],[1.274,[8,44,222],[4,36,221]],[1.254,[8,66,205],[0,60,204]]]},{"mean":0.063,"p95":0.195,"max":3.75,"worst":[[3.75,[51,45,0],[57,55,21]],[3.44,[32,37,14],[39,45,27]],[2.487,[1,33,245],[0,54,241]],[2.231,[23,39,0],[27,45,9]],[1.721,[2,14,37],[0,10,34]],[1.653,[0,55,211],[0,64,213]],[1.626,[1,39,167],[0,47,167]],[1.618,[5,25,101],[2,18,100]]]},{"mean":0.056,"p95":0.191,"max":4.93,"worst":[[4.93,[23,39,0],[34,51,21]],[4.262,[32,37,14],[41,47,30]],[2.404,[1,33,245],[0,53,241]],[2.396,[51,45,0],[55,52,14]],[1.872,[18,29,14],[23,33,20]],[1.729,[2,14,37],[0,10,35]],[1.723,[38,41,21],[42,45,28]],[1.624,[5,25,101],[2,18,100]]]}];
 choices('fitChoice',2,n=>{
   const row=trace[n],pairs=$('pairs');pairs.replaceChildren();
   [(isEnglish?'Target':'目标'),(isEnglish?'Fit':'拟合')].forEach((label,j)=>{
     const span=document.createElement('span');span.textContent=label;pairs.append(span);
     for(const pair of row.worst){
       const cell=document.createElement('i');cell.style.background='rgb('+pair[j+1].join(',')+')';
       cell.title=(isEnglish?'Error ':'色差 ')+pair[0].toFixed(2);pairs.append(cell)
     }
   });
   $('errors').replaceChildren();
   for(const label of [(isEnglish?'Mean ':'平均 ')+row.mean.toFixed(3),'95% ≤ '+row.p95.toFixed(3),(isEnglish?'Max ':'最大 ')+row.max.toFixed(2)]){
     const span=document.createElement('span');span.textContent=label;$('errors').append(span)
   }
 })
})();
