const game={"record":["R16","Q4","C17","C4","O17","F4","R3","Q3","R4","R6","R5","Q5","S6","R2","S2","S7","Q2","P2","Q6","R7","R1","P6","D10","O9","Q12","C12","C14","E12","C11","D15","D14","D17","C16","D16","E14","D11","E11","D12","C10","C15","B15","B14","B13","B16","A14","B17","F11","C7","H3","E9","F12","G3","H4","E10","E3","G2","C3","D4","D3","E4","B4"],"choices":{"E3":[[13.1,["H2","C3","B3"],17,[["H2",7],["G2",4],["B12",4],["D9",1]]],[10.3,["B12","A12","H2","C3","B3","D4"],131,[["B12",51],["H2",48],["G2",26],["D9",2],["F13",1],["E4",1],["F2",1]]],[12,["G2","Q9","N7","D5","D4","E4"],515,[["G2",204],["H2",158],["B12",138],["D9",6],["F13",3],["F2",3],["E4",1],["B11",1]]]],"G9":[[20.8,["B12","D8","E8"],17,[["B12",7],["G10",3],["F13",2],["G8",1],["E7",1],["D9",1],["Q14",1]]],[22.6,["E7","B8","B7","C3","B12","A12"],131,[["E7",34],["B12",22],["G8",17],["D9",16],["G10",12],["F13",9],["Q14",5],["F6",2],["G6",2],["F7",2],["K3",2],["B11",2],["Q16",2],["G7",2],["R14",1]]],[22,["E7","B8","B7","O10","B12","A12"],515,[["E7",157],["F13",93],["G8",61],["B12",52],["D9",42],["G10",37],["Q16",10],["R14",8],["P17",8],["Q14",7],["F6",7],["G6",6],["P16",5],["H2",4],["F7",3],["K3",2],["B11",2],["G7",2],["H13",2],["H11",2],["M17",2],["B9",1],["F8",1]]]],"Q9":[[20.5,["B12","B11","A12"],17,[["B12",6],["P8",5],["N7",2],["Q7",2],["P9",1]]],[18.5,["B12","B8","C8","B9","B7","Q7"],131,[["B12",38],["P8",35],["N7",32],["Q7",10],["P9",2],["Q8",2],["M4",2],["R10",2],["M3",2],["L4",2],["D9",1],["F13",1],["Q10",1]]],[20,["P8","G9","E7","O7","N6","O4"],515,[["B12",213],["P8",101],["N7",92],["Q7",39],["Q8",24],["P9",16],["D9",5],["R10",5],["M3",4],["M4",3],["Q10",2],["F13",2],["L4",2],["O8",2],["K3",2],["G10",2]]]],"C8":[[16,["D8","B8","B7","D7","E7","D6"],17,[["D8",13],["D7",2],["F13",1]]],[10.7,["D8","B8","B7","D7","E7","D6"],131,[["D8",123],["D7",4],["F13",1],["Q16",1],["P16",1]]],[9.7,["D8","Q9","N7","B8","B7","D7"],515,[["D8",504],["D7",7],["F13",1],["Q16",1],["P16",1]]]]}};
{
 const en=document.documentElement.lang==='en';
 const root=lab('stones'),letters='ABCDEFGHJKLMNOPQRST',points=Object.keys(game.choices);
 let choice=0,budget=1,ply=1,actual=false;
 const grid=el(root,'div','go-grid'),left=el(grid),c=canvas(left,(en?'Wuzhen, game one. Candidates for move 55':'乌镇第一局，第 55 手候选点'));
 const nav=el(left,'div','end'),back=button(nav,(en?'Back':'上一步'),()=>{ply--;draw()}),caption=el(nav,'b'),next=button(nav,(en?'Next':'下一步'),()=>{ply++;draw()});
 const panel=el(grid,'div','go-panel');
 el(panel,'b','',(en?'Move 55 · Black win probability':'第 55 手 · 黑棋胜率'));
 const rows=points.map((pt,i)=>button(panel,'',()=>choose(i),'go-choice'));
 el(panel,'div','go-label',(en?'Visit budget per candidate':'每个黑棋落点的搜索预算（次）'));
 tabs(panel,['16','128','512'],i=>{budget=i;actual=false;ply=1;draw()},budget);
 const distribution=el(panel,'div','distribution');
 const explain=el(panel,'details');
 const summary=el(explain,'summary'),account=el(explain,'p');
 const line=el(panel,'div','go-line');
 line.setAttribute('aria-live','polite');
 const compare=button(panel,'',()=>{choice=0;actual=!actual;ply=3;draw()},'go-compare');
 function choose(i){choice=i;actual=false;ply=1;draw()}
 function index(pt){return letters.indexOf(pt[0])+19*(19-Number(pt.slice(1)))}
 function neighbors(k){
   return [k-19,k+19,k%19?k-1:-1,k%19<18?k+1:-1].filter(j=>j>=0&&j<361)
 }
 function position(moves){
   const board=Array(361).fill(0);
   moves.forEach((pt,i)=>{
     const k=index(pt),side=i%2;
     board[k]=i+1;
     for(const j of neighbors(k)){
       if(!board[j]||board[j]%2!==side)continue;
       const group=new Set([j]);let free=false;
       for(const a of group)for(const b of neighbors(a)){
         if(!board[b])free=true;
         else if(board[b]%2===side)group.add(b)
       }
       if(!free)for(const a of group)board[a]=0
     }
   });
   return board
 }
 function draw(){
   const pt=points[choice],data=game.choices[pt][budget];
   const branch=actual?game.record.slice(54):[pt,...data[1]];
   ply=clamp(ply,0,branch.length);
   const moves=game.record.slice(0,54).concat(branch.slice(0,ply));
   const board=position(moves),[g,w]=setup(c),u=w/20.5;
   const x=k=>(1.53+k%19)*u,y=k=>(.98+Math.floor(k/19))*u;
   function circle(a,b,r,fill){
     g.fillStyle=fill;g.beginPath();g.arc(a,b,r,0,Math.PI*2);g.fill()
   }
   function label(a,b,txt,col,size){
     g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.font='600 '+size+'px system-ui';g.fillText(txt,a,b)
   }
   g.fillStyle='#e5bc80';g.fillRect(0,0,w,w);
   g.strokeStyle='#795631';g.lineWidth=.8;g.beginPath();
   for(let i=0;i<19;i++){
     g.moveTo(x(i),y(0));g.lineTo(x(i),y(360));
     g.moveTo(x(0),y(19*i));g.lineTo(x(18),y(19*i));
     label(x(i),w-.65*u,letters[i],'#684829',u*.5);
     label(.55*u,y(i*19),19-i,'#684829',u*.5)
   }g.stroke();
   for(const a of [3,9,15])for(const b of [3,9,15])circle(x(a),y(b*19),u*.105,'#57361b');
   board.forEach((n,k)=>{
     if(!n)return;
     circle(x(k),y(k),u*.48,n%2?'#191b1d':'#fffaf0');
     if(n===moves.length)circle(x(k),y(k),u*.14,'#e45b35');
     else if(n>54)label(x(k),y(k),n-54,n%2?'white':'#222',u*.59)
   });
   if(ply<=1)points.forEach((p,i)=>{
     const k=index(p),selected=i===choice&&ply;
     circle(x(k),y(k),u*.55,selected?'#ac3817':'#096859');
     if(selected)circle(x(k),y(k),u*.45,'#161819');
     label(x(k),y(k),'ABCD'[i],'white',u*.69)
   });
   const visits=data[3],total=data[2]-1,groups=visits.slice(0,3);
   const rest=total-groups.reduce((sum,x)=>sum+x[1],0);
   if(rest)groups.push([(en?'Other':'其他'),rest]);
   distribution.replaceChildren();
   const limit=[16,128,512][budget];
   el(distribution,'div','go-count',en?`After ${pt}, White’s replies got <b>${total}</b> visits. One dot per visit.`:'黑棋下在 '+pt+'，白棋的应手共搜了 <b>'+total+'</b> 次。每个点代表一次。');
   summary.textContent=en?`Why ${total} dots for a budget of ${limit}?`:'预算 '+limit+' 次，怎么数出 '+total+' 个点？';
   account.textContent=en?`Four threads finish work already in progress. Of ${data[2]} visits, one evaluated the root and ${total} reached a reply.`:'四个线程一起搜，达到预算时，已经开始的推演还会跑完。这次共访问了 '+data[2]+' 次，其中一次只评估了黑棋落子后的盘面，余下 '+total+' 次走到了白棋的应手。';
   const dots=el(distribution,'div','visit-dots'),key=el(distribution,'div','visit-key');
   dots.setAttribute('aria-hidden','true');
   groups.forEach(([move,num],i)=>{
     const tint=['var(--accent)','var(--hot)','var(--blue)','var(--muted)'][i];
     for(let k=0;k<num;k++)el(dots,'i').style.background=tint;
     const item=el(key,'span','',move+' '+num);
     item.style.color=tint;
     if(ply===1&&i<3){
       const k=index(move);
       const col=['#096859','#ac3817','#4d5b9d'][i];
       circle(x(k),y(k),u*.43,'#fff4db');
       g.strokeStyle=col;g.lineWidth=1.4;g.setLineDash([3,2]);g.stroke();g.setLineDash([]);
       label(x(k),y(k),i+1,['#096859','#ac3817','#4d5b9d'][i],u*.63);
       item.prepend(['① ','② ','③ '][i])
     }
   });
   c.style.cursor=ply<=1?'pointer':'default';
   rows.forEach((r,i)=>{
     const v=game.choices[points[i]][budget][0];
     r.setAttribute('aria-pressed',i===choice&&ply>0);
     r.innerHTML='<b>'+('ABCD'[i])+'</b><span>'+points[i]+(i?'':(en?' played':' 实战'))+'</span><i><i style="width:'+v+'%"></i></i><b>'+v.toFixed(1)+'%</b>'
   });
   back.disabled=ply===0;next.disabled=ply===branch.length;
   caption.textContent=en?`${moves.length} · ${moves.length%2?'Black':'White'} ${moves.at(-1)}`:'第 '+moves.length+' 手 · '+(moves.length%2?'黑':'白')+' '+moves.at(-1);
   const mode=actual?(en?'Game':'实战'):(en?'Search':'推演');
   const movesShown=ply?branch.slice(0,ply).join(' → '):(en?'Black to play':'轮到黑棋');
   const upcoming=ply<branch.length?(en?' · Next ':'　下一手 ')+branch[ply]:'';
   line.textContent=mode+'　'+movesShown+upcoming;
   compare.textContent=actual?(en?'Analyze E3':'看 E3 的引擎推演'):(en?'Replay the game':'回看柯洁的实战');
   c.setAttribute('aria-label',caption.textContent+(en?', ':'，')+line.textContent);
 }
 c.onclick=e=>{
   if(ply>1)return;
   const r=c.getBoundingClientRect(),a=(e.clientX-r.left)*20.5/r.width-1.53,b=(e.clientY-r.top)*20.5/r.height-.98;
   const i=points.findIndex(p=>Math.hypot(index(p)%19-a,Math.floor(index(p)/19)-b)<.88);
   if(i>=0)choose(i)
 };
 new ResizeObserver(draw).observe(c);draw()
}
