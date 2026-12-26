'use strict';

const tau=2*Math.PI, sin=Math.sin,cos=Math.cos;
const palettes=['#ff743d','#44dccd','#9a86ff','#ffcf7e'];
function glowSprite(tint){
 const c=document.createElement('canvas');c.width=c.height=64;
 const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
 r.addColorStop(0,tint);r.addColorStop(.17,tint+'ba');r.addColorStop(.48,tint+'39');r.addColorStop(1,tint+'00');
 g.fillStyle=r;g.fillRect(0,0,64,64);return c
}
const glow=palettes.map(glowSprite);
// Each column is one forward pass. Only layer 2 can repeat.
const draft=['3','×','4','=','12','+','3','=','15','。','答','15'];
function renderNetwork(c,state,step){
 const {L,D}=state,depth=D+3;
 const dy=46,band=6*dy+(D>1?26:0)+12;
 const height=42+band;
 if(c.style.height!==height+'px')c.style.height=height+'px';
 const [g,w,h]=setup(c),left=w<430?47:74;
 const stride=Math.min((w-left-10)/L,L===1?300:100);
 const start=left+(w-left-10-stride*L)/2;
 const bw=Math.min(stride*.82,150),bh=dy*.54;
 const ink='#deebf6',muted='#869cb2',orange='#ffb275';
 function text(str,x,y,color,size=13){
   g.fillStyle=color;g.font='500 '+size+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(str,x,y)
 }
 function rect(x,y,width,height,color){
   g.fillStyle=color;g.fillRect(x-width/2,y-height/2,width,height)
 }
 function line(points,color){
   g.strokeStyle=color;g.lineWidth=1;g.beginPath();
   for(const [x,y] of points)g.lineTo(x,y);
   g.stroke()
 }
 g.fillStyle='#06101e';g.fillRect(0,0,w,h);
 const color='#70e0c4',top=42+dy/2;
 const y=r=>top+r*dy+(D>1&&r>2?26:0);
 const tokens=L===1?['15']:draft;
 ['输入','层 1','层 2','层 3','层 4','输出'].forEach((s,r)=>text(s,left/2,y(r),r===0||r===5?color:muted,12));
 const count=Math.floor(step/depth);
 for(let i=0;i<L;i++){
   const x=start+(i+.5)*stride,n=clamp(step-i*depth,0,depth);
   const ready=i<=count,done=n===depth;
   const input=i?tokens[i-1]:stride<34?'题':'题目';
   text(ready?input:'·',x,y(0),ready?ink:muted);
   if(ready&&i&&stride>25)text('→',x-stride/2,y(0),color,Math.min(12,stride*.34));
   for(let r=1;r<=4;r++){
     const target=r===1?1:r===2?2:r+D-1;
     const on=n>=target;
     const mid=y(r),round=clamp(n-1,0,D);
     rect(x,(y(r-1)+mid)/2,1,mid-y(r-1)-bh,on?'#537287':'#17263a');
     rect(x,mid,bw,bh,on?'#19394a':'#101e30');
     if(on){
       const seed=i*317+r*53+(r===2?round:0);
       const rand=random(seed),cols=Math.max(3,Math.floor(bw/5));
       for(let j=0;j<cols;j++){
         g.globalAlpha=.28+.72*rand();
         rect(x+((j+.5)/cols-.5)*bw,mid,bw/cols*.63,bh*.73,color)
       }
       g.globalAlpha=1
     }
     if(r===2&&D>1){
       const span=Math.min(stride*.9,174),yy=mid+bh/2+14;
       for(let k=0;k<D;k++){
         const xx=x+span*((k+.5)/D-.5);
         rect(xx,yy,span/D-1,span/D>=19?18:5,k<round?color:'#25394d');
         if(span/D>=19)text('h'+(k+1),xx,yy,k<round?'#091626':muted,11)
       }
       if(L===1){
         const edge=x+bw/2+3;
         line([[edge,mid+5],[edge+19,mid+5],[edge+19,mid-11],[edge,mid-11]],color);
         line([[edge+5,mid-15],[edge,mid-11],[edge+5,mid-7]],color)
       }
     }
   }
   rect(x,y(5),bw,bh+4,done?(i===count-1?orange:color):'#112136');
   text(done?tokens[i]:'·',x,y(5),done?'#06101e':muted)
 }
 c.setAttribute('aria-label','每列从上到下计算四层。已输出 '+tokens.slice(0,count).join(' '))
}
function stage(p,title){
 const s=el(p,'div','stage'),c=canvas(s,title);
 const tag=el(s,'div','tag',title),tools=el(s,'div','tools');
 return {s,c,tag,tools}
}
{
 const p=lab('network'),{c,tag,tools}=stage(p,'逐层推理');
 const state={L:9,D:1};
 let step=0,visible=false,timer,playing=false;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const total=()=>state.L*(state.D+3);
 const play=button(tools,'播放',()=>{if(step===total())step=0;playing=!playing;update()});
 const seek=el(tools,'input');seek.type='range';seek.min=0;seek.setAttribute('aria-label','计算进度');
 function jump(n){playing=false;step=clamp(n,0,total());update()}
 seek.oninput=()=>jump(+seek.value);
 button(tools,'下一层',()=>jump(step+1)).setAttribute('aria-label','单步计算');
 button(tools,'重来',()=>jump(0));
 function update(){
   clearTimeout(timer);
   const {L,D}=state,depth=D+3,n=step%depth;
   const layer=n===0?4:n===1?1:n<=D+1?2:3;
   const detail=layer===2&&D>1?' ×'+(n-1)+'/'+D:'';
   tag.textContent='3×4+3 · '+(step?'层 '+layer+detail:'题目')+' · '+Math.floor(step/depth)+'/'+L+' token';
   seek.max=total();seek.value=step;
   if(step===total())playing=false;
   play.textContent=playing?'暂停':step===total()?'重播':'播放';
   seek.nextElementSibling.disabled=step===total();
   renderNetwork(c,state,step);
   if(playing&&visible&&!document.hidden)timer=setTimeout(()=>{step++;update()},D>1&&layer===2?680:n===0?520:235)
 }
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(c);
 new ResizeObserver(()=>renderNetwork(c,state,step)).observe(c);
 document.addEventListener('visibilitychange',update);
 const presets=[[1,1],[9,1],[1,4],[6,3]],keys=['L','D'];
 const select=tabs(p,['单步','CoT','Loop','CoT + Loop'],i=>{keys.forEach((key,j)=>state[key]=presets[i][j]);lock.checked=false;refresh()},1);
 p.prepend(p.querySelector('.tabs'));
 const controls=el(p,'section','controls'), setters=keys.map((key,i)=>slider(controls,['长度','层 2 轮数'][i],1,i?4:12,state[key],v=>adjust(key,v)));
 const row=el(p,'div','end'),status=el(row,'strong'),label=el(row,'label'),lock=el(label,'input');lock.type='checkbox';label.append(' 锁定预算上限');
 let cap;lock.onchange=()=>{cap=cost();refresh()};
 const note=el(p,'div','note');
 function cost(){return state.L*(state.D+3)}
 function adjust(key,v){
   state[key]=v;
   if(lock.checked){
     if(key==='D'){
       state.D=Math.min(v,cap-3);
       state.L=Math.min(12,Math.floor(cap/(state.D+3)))
     }else{
       state.L=Math.min(v,Math.floor(cap/4));
       state.D=Math.min(4,Math.floor(cap/state.L)-3)
     }
   }
   refresh()
 }
 function refresh(){
   keys.forEach((k,i)=>setters[i](state[k]));
   const {L,D}=state;
   const mode=(D>1?2:0)+(L>1?1:0);
   select(mode);
   status.textContent=L+' × '+(D+3)+' = '+cost()+' 次层计算'+(lock.checked?' / 上限 '+cap:'');
   note.textContent=['四层跑完，直接输出答案。','一列算一个 token。把它接到题目后面，再从第一层算起。','第 2 层把隐状态传回自己，跑完 '+D+' 轮才交给第 3 层。','每写一个 token，第 2 层都要算 '+D+' 轮。'][mode];
   step=reduce.matches?total():0;playing=!reduce.matches;update()
 }refresh()
}
{
 const p=lab('decode'),{c,tag}=stage(p,'01   /   DECODE');
 const seq=[['15'],['3','×','4','=','12','+','3','=','15']];
 let mode=1,i=0,frame=0,timer=0,started=0;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 tabs(p,['直接交卷','先写草稿'],m=>{mode=m;reset()},mode);
 const row=el(p,'section','end'),stats=el(row,'strong'),buttons=el(row,'div','row');
 const next=button(buttons,'生成一步',()=>{stop();advance()},'action');
 const all=button(buttons,'算完',()=>{if(timer){stop();return}advance();if(i<seq[mode].length){all.textContent='暂停';timer=setInterval(advance,670)}});
 button(buttons,'重来',reset);
 function stop(){clearInterval(timer);timer=0;all.textContent='算完'}
 function reset(){stop();i=0;started=0;cancelAnimationFrame(frame);update();draw()}
 function advance(){if(i>=seq[mode].length)return;i++;started=performance.now();update();draw()}
 function update(){
   const done=i===seq[mode].length;
   if(done)stop();
   tag.textContent='(3 × 4) + 3    /    '+i+' OF '+seq[mode].length;
   stats.textContent=i+' 次输出 · 新增 '+Math.max(0,i-1)+' 个缓存位置'+(done?' · 已交卷':'');
   all.disabled=next.disabled=done;
   c.setAttribute('aria-label','写下的符号 '+(seq[mode].slice(0,i).join(' ')||'空白'))
 }
 function draw(){
   cancelAnimationFrame(frame);
   const [g,w,h]=setup(c),u=Math.min(w/465,1.22),b=Math.min((w-28)/9,45),n=seq[mode].length;
   const progress=!started||reduce.matches?1:Math.min(1,(performance.now()-started)/480);
   const x=k=>w/2+(k-(n-1)/2)*b,y=h-31,mid=h*.415;
   const input=i>1?seq[mode][i-2]:'题目',out=i?seq[mode][i-1]:'?';
   g.font='13px system-ui';g.textAlign='center';
   function line(x1,y1,x2,y2,col){g.strokeStyle=col;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()}
   function text(s,a,b,color){g.fillStyle=color;g.fillText(s,a,b)}
   const cyan='#72e1cd',orange='#ffb374',dim='#90a6bb';
   const left=w*.12,right=w*.88;
   for(let j=0;j<n;j++){
     const cached=j<i-1,written=j<i;
     if(cached){
       g.beginPath();g.moveTo(x(j),y-19);g.bezierCurveTo(x(j),y-45,w*.38,mid+53,w*.38,mid+10);
       g.strokeStyle=j===i-2?cyan:'#265465';g.stroke();
       text('KV',x(j),y-21,cyan)
     }
     g.fillStyle=cached?cyan:written?orange:'#24364c';g.fillRect(x(j)-b*.45,y-11,b*.9,26);
     if(written)text(seq[mode][j],x(j),y+7,'#091626')
   }
   const q=i?progress:0;
   for(let k=0;k<9;k++){
     const a=w*(.26+.06*k),t=(k+1)/10,pulse=Math.max(0,1-Math.abs(t-q)*5);
     const col=k%3===2?orange:cyan;
     g.globalAlpha=.22+.78*pulse;
     for(let m=-4;m<=4;m++)for(let l=-2;l<=2;l++){
       const xx=a+l*3*u,yy=mid+(m*6-l*2)*u;
       g.fillStyle=col;g.fillRect(xx,yy,2*u,2*u)
     }
     g.globalAlpha=1
   }
   line(left+22,mid,right-22,mid,'#75b4b9');
   text(input,left,mid+5,cyan);text(out,right,mid+5,orange);
   text('输入',left,mid-22,dim);text('输出',right,mid-22,dim);
   if(i){
     const xx=left+22+q*(right-left-44);
     g.drawImage(glow[0],xx-21,mid-21,42,42);
     g.fillStyle='#ffecd1';g.beginPath();g.arc(xx,mid,3,0,tau);g.fill();
     g.beginPath();g.moveTo(right,mid+13);g.bezierCurveTo(right,y-44,x(i-1),y-45,x(i-1),y-14);g.strokeStyle=orange;g.stroke()
   }
   if(progress<1)frame=requestAnimationFrame(draw)
 }
 reset();new ResizeObserver(draw).observe(c)
}
{
 const p=lab('worlds'),{c,tag}=stage(p,'07   /   EXPLORATION');
 const size=10,cells=size*size,corner=cells-1,side=size-1;
 let rng,goal=corner,batch=64,obstacles=22,limit=96,shaping=1,worlds,start=0,frame,visible=false;
 const walls=[3,13,23,33,43,60,61,62,63,65,66,67,68,28,29,27,35,85,86,87,88,95,41,15,16,38,48,81,71,75,93,31];
 let blocked,neighbors,steps;
 const row=el(p,'div','row');
 button(row,'再走一批',()=>run(batch),'action');
 button(row,'换个出口',()=>{
   const candidates=steps.flatMap((d,s)=>d>=14&&d<=limit&&distance(s)>=4?[s]:[]);
   goal=candidates[Math.floor(Math.random()*candidates.length)];
   run(batch)
 });
 button(row,'忘掉重来',reset);
 slider(p,'每趟上限',32,256,limit,v=>{limit=v;reset()},v=>v+' 步',16);
 slider(p,'墙的数量',0,walls.length,obstacles,v=>{obstacles=v;reset()});
 slider(p,'每批次数',4,256,batch,v=>{batch=v;reset()},v=>v+' 次',4);
 tabs(p,['只奖励到达','靠近也给分'],v=>{shaping=v;reset()},1);
 const history=el(p,'div');
 const showRun=slider(history,'本批回放',1,batch,batch,v=>replay(v-1),v=>v+' / '+batch);
 const info=el(p,'div','note');
 function replay(index){
   for(const world of worlds)world.path=world.paths[index];
   start=performance.now();cancelAnimationFrame(frame);draw()
 }
 function actions(s){return neighbors[s]}
 function distance(s){return Math.abs(s%size-goal%size)+Math.abs(Math.floor(s/size)-Math.floor(goal/size))}
 function episode(world){
   const {Q,learn}=world,path=[0];let s=0;
   const val=(s,m)=>Q[s*cells+m];
   for(let i=0;i<limit;i++){
     const opts=actions(s),max=Math.max(...opts.map(m=>val(s,m)));
     const pool=!learn||rng()<.18?opts:opts.filter(m=>val(s,m)===max);
     const m=pool[Math.floor(rng()*pool.length)];
     const reward=(m===goal?1:0)+shaping*.06*(distance(s)-distance(m))-.01;
     const next=m===goal?0:Math.max(...actions(m).map(q=>val(m,q)));
     if(learn)Q[s*cells+m]+=.6*(reward+.93*next-val(s,m));
     path.push(m);s=m;if(s===goal)break
   }
   world.paths.push(path);world.wins+=Number(s===goal)
 }
 function reset(){
   blocked=new Set(walls.slice(0,obstacles));
   neighbors=Array.from({length:cells},(_,s)=>[s-size,s+size,s-1,s+1].filter(m=>
     m>=0&&m<cells&&!blocked.has(m)&&(Math.abs(m-s)===size||Math.floor(s/size)===Math.floor(m/size))));
   // Shortest paths constrain exit placement only, not the learner's rewards.
   steps=Array(cells).fill(-1);
   steps[0]=0;
   const queue=[0];
   for(const s of queue)for(const m of actions(s)){
     if(steps[m]!==-1)continue;
     steps[m]=steps[s]+1;
     queue.push(m)
   }
   rng=random(14);goal=corner;worlds=[false,true].map(learn=>({Q:new Float64Array(cells*cells),learn,total:0}));run(batch)
 }
 function run(n){
   for(const world of worlds){world.paths=[];world.wins=0;world.total+=n;for(let i=0;i<n;i++)episode(world)}
   tag.textContent='10 × 10 · 最短 '+steps[goal]+' 步 · 累计 '+worlds[0].total+' 趟';
   const totals=worlds.map(world=>world.paths.reduce((sum,path)=>sum+path.length-1,0));
   info.innerHTML=worlds.map((world,i)=>'<div class="end"><b>'+(i?'学习':'随机')+'</b><span>到达 '+world.wins+' / '+n+' 次</span><strong>共 '+fmt(totals[i])+' 步</strong></div>').join('')+
     '橙色随机走，青色用 Q-learning，约 18% 的步子仍随机探索。换出口保留经验，改参数重新训练。';
   $('input',history).max=n;showRun(n);
   replay(n-1)
 }
 function draw(){
   const [g,w,h]=setup(c),stacked=w<540,band=(h-32)/(stacked?2:1);
   const tile=Math.min(w/(stacked?22:43),(band-38)/11.6),height=tile*.45;
   g.fillStyle='#091626';g.fillRect(0,0,w,h);
   let step=matchMedia('(prefers-reduced-motion: reduce)').matches?limit:(performance.now()-start)/Math.min(80,6000/limit);
   step=Math.max(0,step);
   function poly(coords,col){g.fillStyle=col;g.beginPath();for(const pt of coords)g.lineTo(...pt);g.closePath();g.fill()}
   for(let j=0;j<2;j++){
     const world=worlds[j],route=world.path,col=j?'#60eed2':'#ffad74';
     const cx=stacked?w/2:w*(j?.747:.253),bottom=32+band*(stacked?j+1:1),cy=bottom-band*.5-14;
     const locate=s=>{const x=s%size,y=Math.floor(s/size);return [cx+(x-y)*tile,cy+(x+y-side)*tile*.52]};
     const b=tile*.94;
     for(let s=0;s<cells;s++){
       const [x,y]=locate(s),wall=blocked.has(s);
       const top=y-(wall?tile*.85:0),dy=b*.52;
       poly([[x-b,top],[x,top+dy],[x,y+dy+height],[x-b,y+height]],wall?'#525673':'#122e43');
       poly([[x+b,top],[x,top+dy],[x,y+dy+height],[x+b,y+height]],wall?'#303e5b':'#102337');
       poly([[x-b,top],[x,top-dy],[x+b,top],[x,top+dy]],wall?'#818ca2':s===goal?'#e09852':s===0?'#48778c':'#20445b')
     }
     const last=Math.min(Math.floor(step),route.length-1);
     const [x,y]=locate(route[last]),[nx,ny]=locate(route[Math.min(last+1,route.length-1)]);
     const t=step-last,X=x+(nx-x)*t,Y=y+(ny-y)*t;
     g.lineWidth=Math.max(2,tile*.09);g.strokeStyle=col;g.beginPath();
     for(const s of route.slice(0,last+1))g.lineTo(...locate(s));g.lineTo(X,Y);g.stroke();
     g.drawImage(glow[j],X-b,Y-b,2*b,2*b);g.fillStyle='white';g.beginPath();g.arc(X,Y,Math.max(3,b*.18),0,tau);g.fill();
     const [gx,gy]=locate(goal);g.strokeStyle='#ffe3ab';g.beginPath();g.moveTo(gx,gy);g.lineTo(gx,gy-b);g.stroke();
     poly([[gx,gy-b],[gx+b*.67,gy-b*.72],[gx,gy-b*.48]],'#ffe3ab');
     g.font='13px system-ui';g.fillStyle=col;g.textAlign='center';g.fillText((j?'学习':'随机')+'  ·  '+last+' 步'+(last===route.length-1?(route[last]===goal?' · 到达':' · 未到'):''),cx,bottom-13)
   }
   cancelAnimationFrame(frame);
   if(visible&&worlds.some(world=>step<world.path.length-1))frame=requestAnimationFrame(draw)
 }
 reset();new ResizeObserver(draw).observe(c);
 new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting;
   if(visible)replay(+$('input',history).value-1);
   else cancelAnimationFrame(frame)
 }).observe(c)
}
