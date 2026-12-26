'use strict';
const $ = (selector, parent=document) => parent.querySelector(selector);
const lab = id => $('#'+id+' .lab');
const clamp = (x,a,b)=>Math.max(a,Math.min(x,b));
const random = seed => () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const fmt = n => n.toLocaleString('en-US',{maximumFractionDigits:1});
const el = (parent,tag='div',cls='',html='')=>{
  const e=document.createElement(tag);
  e.className=cls;e.innerHTML=html;parent.append(e);return e;
};
const button=(parent,text,fn,cls='')=>{
  const b=el(parent,'button',cls,text); b.onclick=fn;return b;
};
function tabs(parent,items,change,index=0,cls='tabs'){
  const group=el(parent,'div',cls);
  const select=i=>[...group.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  items.forEach((name,i)=>button(group,name,()=>{select(i);change(i)}));
  select(index);return select;
}
function slider(parent,name,min,max,start,update,format=String,step=1){
  const l=el(parent,'label','control',name), r=el(l,'input'),o=el(l,'output');
  r.type='range';Object.assign(r,{min,max,step});
  const set=n=>{r.value=n;o.textContent=format(+r.value);r.setAttribute('aria-valuetext',o.textContent)};
  r.oninput=()=>{set(r.value);update(+r.value)};
  set(start);return set;
}
const bar=(label,f,text,color='var(--accent)')=>'<div class="bar"><span>'+label+'</span><div class="track"><i style="background:'+color+';width:'+clamp(100*f,0,100)+'%"></i></div><b>'+text+'</b></div>';
const setup=(c)=>{
  const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio);
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=w*d;c.height=h*d}
  const ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
  return [ctx,w,h]
};
function canvas(parent,label){
  const c=el(parent,'canvas');c.setAttribute('role','img');c.setAttribute('aria-label',label);return c
}
const color=key=>getComputedStyle(document.body).getPropertyValue('--'+key).trim();
const dark=matchMedia('(prefers-color-scheme: dark)');
document.querySelectorAll('article > h2').forEach((h,i)=>{
  const a=el($('nav'),'a','',h.innerHTML);a.href='#'+h.id;
  h.insertAdjacentHTML('afterbegin','<small>0'+(i+1)+'</small>');a.innerHTML=h.innerHTML
});
{
  const p=lab('preset');
  const names=['ultrafast','superfast','veryfast','faster','fast','medium','slow','slower','veryslow','placebo'];
  const effort=['Low','Medium','High','XHigh','Max'];
  const ahead=[5,10,15,15,15,20,25,40,48,64],refs=[1,1,2,2,3,3,4,5,5,5];
  const top=el(p,'div','end','<b>x265</b>');
  const readout=el(top,'span');
  const rail=el(p,'div','rail');
  const track=el(rail,'div','line');
  el(track,'i');
  const bottom=el(p,'div','end','<b>Codex</b>');
  const selected=el(bottom,'span');
  const presets=[],levels=[];
  function choose(i){
    const level=Math.floor(i/2);
    r.value=level;r.setAttribute('aria-valuetext',effort[level]);
    rail.style.setProperty('--pct',level*25+'%');
    presets.forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
    levels.forEach((b,n)=>b.setAttribute('aria-pressed',n===level));
    readout.innerHTML='<strong>'+names[i]+'</strong> · 前瞻 '+ahead[i]+' 帧 · 参考帧上限 '+refs[i];
    selected.innerHTML='推理强度　<strong>'+effort[level]+'</strong>';
  }
  effort.forEach((name,j)=>{
    const col=el(rail,'div','stop');
    for(const i of [2*j,2*j+1])presets.push(button(col,names[i],()=>choose(i)));
    const b=button(col,'<span class="signal" aria-hidden="true">'+
      Array.from({length:5},(_,k)=>'<i style="height:'+(4+2*k)+'px;opacity:'+(k<=j?1:.18)+'"></i>').join('')+'</span>'+name,()=>choose(j*2+1));
    levels.push(b)
  });
  // Five snap points, with two x265 presets stacked at each point.
  const r=el(rail,'input','snap');
  r.type='range';r.min=0;r.max=4;r.step=1;r.value=4;
  r.setAttribute('aria-label','Codex 推理强度');
  r.oninput=()=>choose(+r.value*2+1);
  choose(9)
}
{
  const p=lab('train'),rng=random(133);
  let cost=3,diff=6,prob,round;
  const chart=el(p,'div','plot');
  slider(p,'百 token 价',0,16,cost,v=>{cost=v;render()},v=>(v/100).toFixed(2));
  slider(p,'题目难度',1,10,diff,v=>{diff=v;render()});
  const controls=el(p,'div','row');
  button(controls,'试做 200 题',()=>{for(let i=0;i<200;i++)trial();render()},'action');
  button(controls,'清空经验',reset);
  const out=el(p,'div','note'),size=[1,4,8];
  function rate(i){return clamp([1-.115*diff,1-.049*diff,.995-.017*diff][i],.03,.99)}
  function trial(){
    // Bandit with persistent exploration. Update only the chosen arm's estimated payoff.
    const x=rng(),a=x<prob[0]?0:x<1-prob[2]?1:2;
    const r=Number(rng()<rate(a))-cost*size[a]/100;
    gains[a]+=(r-gains[a])/(++counts[a]+2);round++;
    const w=gains.map(g=>Math.exp(12*g)),total=w.reduce((a,b)=>a+b);
    prob=w.map(n=>.03+.91*n/total);
  }
  let gains,counts;
  function reset(){gains=[.4,.4,.4];counts=[0,0,0];prob=size.map(()=>1/3);round=0;render()}
  function render(){
    chart.innerHTML='<div class="end"><b>下一题的选择概率</b><span>已做 '+fmt(round)+' 题</span></div>'+
      ['猜 · 100','写 · 400','验 · 800'].map((s,i)=>bar(s,prob[i],fmt(100*prob[i])+'%',['var(--blue)','var(--accent)','var(--hot)'][i])).join('');
    const extra=100*(rate(2)-rate(1)),price=cost*(size[2]-size[1]);
    out.innerHTML='每 100 题，验算预计多得 <strong>'+fmt(extra)+' 分</strong>，多花 <em>'+price+' 分</em>纸钱。'+
      (Math.abs(extra-price)<1e-8?'刚好抵消。':extra>price?'验算净赚 ':'验算净亏 ')+
      (Math.abs(extra-price)<1e-8?'':fmt(Math.abs(extra-price))+' 分。');

  }reset()
}
{
 // Token boundaries and fill colors from Figure 7, arXiv:2601.07372v1.
 // Preserve the source colors without treating them as measured FLOPs.
 const samples=[
   ['四大发明','中国 四大 发明 包括 ： 造纸 术','f7d3d3 fae6e6 e46161 f8dada fbebeb f8d9d9 de3f3f',2,{
     1:'「四大」后面还可以接「名著」。这里查到的向量只用了一点。',
     2:'读到「发明」，「四大」和「发明」合成了一个熟悉的说法。查表能直接提供这个组合的表示。至于有哪些发明，还得接着读。',
     5:'「造纸」已经是一个 token。再走一步，看「术」接上来会怎样。',
     6:'「术」接在「造纸」后面，门开得很大。网络可以直接借用「造纸术」的表示。'
   }],
   ['张仲景','东汉 末年 名 医 张 仲 景 ，','fcf0f0 f3baba fbebeb f9dddd fcf2f2 ea8888 df4646 fdf7f7',6,{
     4:'读到姓氏「张」，门还开得很小。接下来两步，留意底色。',
     5:'「张仲」只出现了名字的一部分，查回的向量已经有了分量。',
     6:'「张」「仲」「景」三个 token 刚好拼出一个人名。查表给了网络一个现成的整体表示，省去一部分逐层拼合的工作。'
   }],
   ['By the way','By the way , I am','fcf0f0 fae6e6 e25656 fcf1f1 fdf5f5 f4c2c2',2,{
     1:'只读到 By the，门开得很小。往前走一步。',
     2:'By the way 连起来是「顺便说一句」。网络可以直接借用这段固定搭配的表示。',
     3:'刚才的 way 很深，紧跟着的逗号却很浅。每到一个新位置，门都会重新调节。'
   }]
 ];
 const p=lab('engram');
 let sample=0,pos=2,timer;
 tabs(p,samples.map(s=>s[0]),i=>{sample=i;move(samples[i][3])});
 const strip=el(p,'div','gram-strip');
 const controls=el(p,'div','end');
 const prev=button(controls,'上一个',()=>move(pos-1));
 const play=button(controls,'逐词播放',()=>{
   if(timer){move(pos);return}
   pos=0;timer=setInterval(()=>{pos++;if(pos===words().length-1)move(pos);else draw()},1350);draw()
 });
 const next=button(controls,'下一个',()=>move(pos+1));
 const panel=el(p,'div','gram-info');
 panel.setAttribute('aria-live','polite');
 const lookup=el(panel,'div','gram-lookup');
 const gate=el(panel,'div','gram-gate');
 const note=el(panel,'div','note');
 function words(){return samples[sample][1].split(' ')}
 function move(i){clearInterval(timer);timer=null;pos=i;draw()}
 function draw(){
   const seq=words(),colors=samples[sample][2].split(' ');
   if(strip.dataset.sample!==String(sample)){
     strip.dataset.sample=sample;strip.replaceChildren();
     seq.forEach((word,i)=>{
       const b=button(strip,word,()=>move(i));
       b.style.backgroundColor='#'+colors[i];
       b.setAttribute('aria-label','第 '+(i+1)+' 个 token，'+word)
     })
   }
   Array.from(strip.children).forEach((b,i)=>{
     b.setAttribute('aria-pressed',i===pos);
     b.classList.toggle('pending',i>pos)
   });
   prev.disabled=pos===0;next.disabled=pos===seq.length-1;
   play.textContent=timer?'暂停':'从头播放';
   const suffix=['起始',...seq.slice(0,pos+1)].slice(-3);
   lookup.textContent='查表窗口';
   suffix.forEach(w=>el(lookup,'b','',w));
   const green=parseInt(colors[pos].slice(2,4),16);
   const level=green<110?'强':green<193?'中':'弱';
   gate.textContent='门控强度';
   const scale=el(gate,'i');scale.style.setProperty('--mark',clamp((250-green)/192*100,1,99)+'%');
   el(gate,'b','',level);
   note.textContent=samples[sample][4][pos]||'这里也查了表。颜色很浅，查回的向量对当前位置的影响较小。'
 }
 new IntersectionObserver(([e])=>{if(!e.isIntersecting&&timer)move(pos)}).observe(p);
 draw()
}
{
 const p=lab('budget');let N=12,D=3,Q=8,T=3,logp=-2;
 const plot=el(p,'div','plot');
 slider(p,'参数量',1,100,N,v=>{N=v;draw()},v=>v+'B');
 slider(p,'训练量',1,40,D,v=>{D=v;draw()},v=>v+'T');
 slider(p,'请求数',5,10,Q,v=>{Q=v;draw()},v=>v>=8?10**(v-8)+' 亿':fmt(10**(v-4))+' 万');
 slider(p,'每次尝试',2,5,T,v=>{T=v;draw()},v=>fmt(10**v));
 const k=el(p,'div','note');
 slider(p,'单次成功率',-5,-.5,logp,v=>{logp=v;draw()},v=>+(100*10**v).toPrecision(2)+'%',.5);
 const info=el(p,'div');
 function draw(){
   const f=.006*N*D,unit=2*N*10**(Q+T-15),tries=Math.max(0,Math.floor((1-f)/unit+1e-10));
   plot.innerHTML=bar('预训练',f,fmt(100*f)+'%')+bar('余下推理',1-f,fmt(Math.max(0,100*(1-f)))+'%','var(--blue)');
   k.innerHTML=f>1?'<em>训练已超支，试试缩小模型。</em>':(tries?'每个问题最多尝试 <strong>'+fmt(tries)+'</strong> 次。':'剩余预算不够每个问题各试一次。');
   const chance=-Math.expm1(tries*Math.log1p(-(10**logp)));
   info.innerHTML=bar('至少对一次',chance,chance>=.9995?'≈100%':fmt(chance*100)+'%','var(--hot)')+'每次独立尝试，答对就能验出来。试试把模型缩小十倍，单次成功率降到多少才会抵消这笔节省？'
 }draw()
}
{
 const p=lab('transfer');
 const plans=[
 ['散热','读平面图','写热流模拟','选测温点','去机房量一次进风温度。风道里可能多了一根图纸上没有的线槽。'],
 ['改网页','看截图','定位 DOM','读事件日志','真机试一下手势。模拟点击顺利，手指还是可能点偏。'],
 ['试新规','分析历史数据','提出因果假设','设计分组','留意组间影响。两组人私下交流，原本的对照就变了。']];
 tabs(p,plans.map(a=>a[0]),render);const path=el(p,'section','path'),out=el(p,'div','note');
 function render(i){path.innerHTML=plans[i].slice(1,4).map(x=>'<b>'+x+'</b>').join('');out.textContent=plans[i][4]}render(0)
}
{
 const p=lab('cup'),stats=el(p,'div','cup-stats');
 const model=el(stats),range=el(stats);
 const c=canvas(p,'水温随时间下降');
 let t=20,steps,initial,sample;
 slider(p,'看第几分钟',5,60,t,v=>{t=v;draw()},v=>v+' 分钟');
 const actions=el(p,'div','cup-actions');
 const compute=button(actions,'',()=>{steps*=4;draw()},'action');
 const measure=button(actions,'量一次',()=>{
   sample={at:t,read:Math.round(temp(initial,t)*10)/10};
   draw()
 });
 button(actions,'换一杯',reset);
 const cost=el(p,'div','cup-cost');
 const alarm=el(p,'div','cup-alarm');
 const note=el(p,'div','note');note.setAttribute('aria-live','polite');
 function reset(){initial=71+Math.random()*18;steps=1;sample=null;draw()}
 const temp=(a,m)=>20+(a-20)*Math.exp(-m/50);
 function draw(){
   const [g,w,h]=setup(c),x=m=>32+(w-48)*m/60,y=a=>14+(95-a)*(h-42)/75;
   // A single reading constrains the initial temperature, including when scrubbing back.
   const invert=error=>20+(sample.read+error-20)*Math.exp(sample.at/50);
   const lo=sample?Math.max(70,invert(-.5)):70,hi=sample?Math.min(90,invert(.5)):90;
   const low=temp(lo,t),high=temp(hi,t);
   const estimate=i=>20+60*(1-t/(50*steps))**i;
   const error=Math.abs(estimate(steps)-temp(80,t));
   const green=color('accent'),orange=color('hot'),ink=color('ink');
   const fmtError=error<.001?'&lt;0.001':error.toFixed(3);
   model.innerHTML='按初温 80 °C 计算<strong>'+estimate(steps).toFixed(3)+' °C</strong>数值误差 '+fmtError+' °C';
   const degrees=v=>Math.abs(v-60)<.05?v.toFixed(2):v.toFixed(1);
   range.innerHTML='可能的水温<strong>'+degrees(low)+' – '+degrees(high)+' °C</strong>范围宽度 '+(high-low).toFixed(1)+' °C';
   g.font='12px system-ui';g.textBaseline='middle';g.textAlign='right';
   for(let a=20;a<=90;a+=10){
     g.fillStyle=color('rule');g.fillRect(x(0),y(a),w-48,1);
     g.fillStyle=color('muted');g.fillText(a+'°',26,y(a))
   }
   g.textAlign='center';
   for(let m=0;m<=60;m+=15)g.fillText(m,x(m),h-10);
   function band(a,b,opacity){
     g.beginPath();
     for(let m=0;m<=60;m++)g.lineTo(x(m),y(temp(a,m)));
     for(let m=60;m>=0;m--)g.lineTo(x(m),y(temp(b,m)));
     g.closePath();g.fillStyle=orange;g.globalAlpha=opacity;g.fill();g.globalAlpha=1
   }
   band(70,90,sample?.09:.29);
   if(sample)band(lo,hi,.65);
   for(const a of [lo,hi]){
     g.beginPath();for(let m=0;m<=60;m++)g.lineTo(x(m),y(temp(a,m)));
     g.strokeStyle=orange;g.lineWidth=1;g.stroke()
   }
   g.strokeStyle=ink;g.lineWidth=1.4;g.setLineDash([6,4]);g.beginPath();
   g.moveTo(x(0),y(60));g.lineTo(x(60),y(60));g.stroke();
   g.beginPath();g.moveTo(x(t),y(93));g.lineTo(x(t),y(20));g.strokeStyle=color('muted');g.setLineDash([3,4]);g.stroke();g.setLineDash([]);
   g.fillStyle=orange;g.fillRect(x(t)-2,y(high),4,Math.max(2,y(low)-y(high)));
   function mark(a,b,r,col){
     g.beginPath();g.arc(a,b,r,0,Math.PI*2);g.fillStyle=col;g.fill()
   }
   g.beginPath();
   for(let i=0;i<=steps;i++)g.lineTo(x(t*i/steps),y(estimate(i)));
   g.strokeStyle=green;g.lineWidth=2;g.stroke();
   if(steps<=16)for(let i=0;i<steps;i++)mark(x(t*i/steps),y(estimate(i)),2.7,green);
   mark(x(t),y(estimate(steps)),4.5,green);
   if(sample){
     const a=x(sample.at),b=y(sample.read);
     g.beginPath();g.arc(a,b,7,0,Math.PI*2);g.strokeStyle=ink;g.stroke();
     g.fillStyle=ink;g.textAlign=sample.at>40?'right':'left';
     g.fillText('实测 '+sample.read.toFixed(1)+'°',a+(sample.at>40?-9:9),b-18);
   }
   cost.textContent='细算 1 点 / 次，测量 8 点 / 次。已花 '+(Math.log2(steps)/2+(sample?8:0))+' 点。';
   compute.disabled=steps>=4096;compute.textContent=compute.disabled?'已算 4096 步':'细算到 '+steps*4+' 步';
   measure.disabled=!!sample;measure.textContent=sample?'已测量':'量一次';
   // First whole minute strictly below the threshold, never before the observation.
   const firstMinute=a=>Math.floor(50*Math.log((a-20)/40))+1;
   const deadline=firstMinute(90);
   const notify=sample?Math.max(sample.at,firstMinute(hi)):deadline;
   const saved=Math.max(0,deadline-notify);
   alarm.innerHTML='不测量，等到<strong>第 '+deadline+' 分钟</strong>就能确定水温低于 60 °C。'+
     (sample?(saved?'量过之后，第 '+notify+' 分钟就能提醒，<strong>省了 '+saved+' 分钟</strong>。':'这次测量没有让提醒提前。'):'');
   const reading=sample?'第 '+sample.at+' 分钟读数 '+sample.read.toFixed(1)+' °C（±0.5 °C）。':'';
   if(high<60){
     note.textContent=reading+'橙色带已全部低于 60 °C。'+(!sample?'回到第 20 分钟量一次，能少等多久？':'');
   }else if(low>=60){
     note.textContent=reading+'即使按最低温算也还没凉到 60 °C。';
   }else if(sample){
     note.textContent=reading+'温度范围还跨着 60 °C。拖到第 '+firstMinute(hi)+' 分钟看看。';
   }else{
     note.textContent=steps===1?'先点几次「细算」。绿线低于 60 °C，就能发提醒吗？':
       '橙色带还跨着 60 °C。拖到第 28 分钟，或现在量一次。';
   }
   c.setAttribute('aria-label','第 '+t+' 分钟。'+model.innerText+'。'+range.innerText)
 }
 reset();new ResizeObserver(draw).observe(c);dark.addEventListener('change',draw)
}
{
 const p=lab('schedule');let workers=2,trials=4,hours=6;
 const plot=el(p,'div','plot');
 slider(p,'并行机器',1,4,workers,v=>{workers=v;draw()},v=>v+' 台');
 slider(p,'每组耗时',2,7,hours,v=>{hours=v;draw()},v=>v+' 小时');
 slider(p,'事前推演',1,6,trials,v=>{trials=v;draw()},v=>v+' 小时');
 const out=el(p,'div','note');
 function draw(){
   const end=trials+Math.ceil(4/workers)*hours,finish=end+2,price=trials*16+workers*60+hours*4*10+30;
   const segment=(label,start,len,col)=>'<div class="bar"><span>'+label+'</span><div class="track"><i style="left:'+100*start/40+'%;width:'+100*len/40+'%;background:var(--'+col+')"></i></div><b>'+start+'–'+(start+len)+' h</b></div>';
   plot.innerHTML='<div class="end"><b>4 组实验</b><span>虚线为第 24 小时</span></div>'+segment('推演',0,trials,'blue')+['A','B','C','D'].map((s,i)=>segment(s+' · 机'+(i%workers+1),trials+Math.floor(i/workers)*hours,hours,'accent')).join('')+segment('复核',end,2,'hot');
   out.innerHTML='<b>'+finish+' / 24 小时 · '+price+' / 500 点</b>　<em>'+(finish>24?'超时 ':'')+(price>500?'超支':'')+(price<=500&&finish<=24?'预算内完成':'')+'</em><br>推演每小时 16 点，每台机器启动 60 点，运行每小时 10 点，复核另收 30 点。'
 }draw()
}
