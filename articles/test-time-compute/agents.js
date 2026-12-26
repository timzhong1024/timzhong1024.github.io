'use strict';
{
 const root=lab('agents');
 // Each sample records the copied multiplier, intermediate product and final sum.
 function draft(multiplier,product,sum){
   const checks=[
     node('核对题目',multiplier===4?'通过':'抄错了','原题是 3 × 4 + 3，草稿写的是 3 × '+multiplier+' + 3。'),
     node('验乘法',product===3*multiplier?'通过':'乘错了','按草稿上的数字，3 × '+multiplier+' = '+3*multiplier+'，草稿写了 '+product+'。'),
     node('验加法',sum===product+3?'通过':'加错了','按草稿的中间结果，'+product+' + 3 = '+(product+3)+'，草稿写了 '+sum+'。')
   ];
   const score=checks.filter(c=>c.value==='通过').length;
   const detail='3 × '+multiplier+' = '+product+'，'+product+' + 3 = '+sum+'。';
   return {sum,checks,score,detail,error:checks.find(c=>c.value!=='通过')}
 }
 const plans=[draft(4,11,14),draft(4,12,14),draft(4,12,15),draft(5,15,18)];
 let mode=0,draws=[0,1,2],rounds=[],at=0,chosen=null,timer;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 tabs(root,['并发评分','评审修订','分工验算'],i=>{mode=i;build()});
 const graph=el(root,'div','dispatch');
 const info=el(root,'div','dispatch-info');info.setAttribute('aria-live','polite');
 const controls=el(root,'div','end');
 button(controls,'再试一次',()=>{
   draws=draws.map(()=>Math.floor(Math.random()*plans.length));build()
 },'action');
 button(controls,'复原',()=>{draws=[0,1,2];build()});
 const actions=el(controls,'div','row');
 let running=false;
 const replay=button(actions,'重播',()=>{
   running=!running;
   if(at===rounds.length)at=0;
   chosen=null;render();if(running)advance()
 });
 const next=button(actions,'下一轮',()=>{running=false;chosen=null;at=at===rounds.length?1:at+1;render()});
 const stats=el(root,'div','stats');
 const note=el(root,'div','note');
 function node(title,value,detail){return {title,value,detail}}
 function build(){
   clearTimeout(timer);
   const picks=draws.map(i=>plans[i]),first=picks[0];
   let result=plans[2].sum;
   const correction='3 × 4 = 12，12 + 3 = 15。';
   if(mode===0){
     const winner=picks.find(p=>p.score===3);
     result=winner?winner.sum:'未通过';
     const count=picks.filter(p=>p.score===3).length;
     rounds=[picks.map((p,i)=>({...node('Agent '+'ABC'[i],String(p.sum),p.detail),score:p.score})),
       [node('汇总评分',winner?'选 '+'ABC'[picks.indexOf(winner)]:'退回',count?'有 '+count+' 份草稿通过全部检查。'+winner.detail:'三份草稿都有错。点开上面的答案，看看各自的算式。')]];
     note.textContent=count===0?'评分能筛掉错解。这一轮没有一份可以交卷。':
       count===1&&picks.filter(p=>p!==winner).every(p=>p.sum===picks.find(q=>q!==winner).sum)?
       '两份错稿得出了同一个答案。按票数选，反倒会淘汰唯一的正确答案。':'核对题目、乘法、加法，各占一分。只收满分卷。'
   }else{
     rounds=[[node('起草',String(first.sum),first.detail)]];
     if(mode===1){
       rounds.push([node('评审',first.error?first.error.value:'通过',first.error?first.error.detail:correction)]);
       if(first.error)rounds.push([node('修订','15',correction)]);
       note.textContent=first.error?'评审找到第一处错误，起草者从那里往下重算。':'第一稿通过了检查，省下一次修订。'
     }else{
       rounds.push(first.checks,[node(first.error?'汇总修订':'汇总','15',first.error?first.error.value+'。改完再算，'+correction:correction)]);
       note.textContent='三个 Agent 各查一处。每人只核对自己这一步，前一步算错了，后一步也可能通过。'
     }
   }
   stats.innerHTML='<span>调用 <strong>'+rounds.flat().length+' 次</strong></span><span>等待 <strong>'+rounds.length+' 轮</strong></span><span>答案 <strong>'+result+'</strong></span>';
   running=false;chosen=null;at=rounds.length;render()
 }
 function advance(){
   clearTimeout(timer);
   if(at<rounds.length)timer=setTimeout(()=>{at++;render();advance()},reduced.matches?1400:1100)
 }
 function render(){
   clearTimeout(timer);
   graph.replaceChildren();
   const done=at===rounds.length;
   const active=chosen||rounds[Math.max(0,at-1)][0];
   function row(items,level){
     const line=el(graph,'div','dispatch-row');
     for(const item of items){
       const b=button(line,'',()=>{
         running=false;chosen=item;render();graph.querySelector('[aria-pressed=true]').focus({preventScroll:true})
       });
       b.disabled=level>at;
       b.setAttribute('aria-pressed',item===active&&level<=at);
       el(b,'span','',item.title);el(b,'b','',b.disabled?'···':item.value)
       if(item.score)el(b,'span','',done?item.score+' / 3 分':'待评分')
     }
   }
   el(graph,'div','dispatch-task','3 × 4 + 3 = ?');
   rounds.forEach((items,i)=>{
     const from=i?rounds[i-1].length:1,to=items.length;
     const edges=el(graph,'div','dispatch-edges'+(i<at?' lit':''));
     const paths=Array.from({length:Math.max(from,to)},(_,k)=>{
       const x=from===1?150:50+100*k,y=to===1?150:50+100*k;
       return '<path d="M'+x+' 0 V14 H'+y+' V31 M'+(y-3)+' 26 l3 5 3 -5"/>'
     });
     edges.innerHTML='<svg aria-hidden="true" viewBox="0 0 300 34" preserveAspectRatio="none">'+paths.join('')+'</svg>';
     row(items,i+1)
   });
   info.textContent=at?active.title+' · '+active.detail:'每次调用占一轮，同一排可以同时开始。';
   if(done)running=false;
   next.textContent=done?'单步':'下一轮';
   stats.hidden=note.hidden=!done;
   replay.textContent=done?'重播':running?'暂停':'继续'
 }
 build()
}
