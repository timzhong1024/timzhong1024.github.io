(()=>{
 const isEnglish=document.documentElement.lang==='en';
 const $=id=>document.getElementById(id);
 const photo=$('gradeView'),wheel=$('disc'),preview=$('selectionView');
 const paint=photo.getContext('2d'),screen=preview.getContext('2d'),g=wheel.getContext('2d');
 const [L,A,B]=lab(decode[94],decode[144],decode[207]);
 const h=Math.atan2(B,A),step=tau/360;
 let angle=0,direct=false,mode=0,drag,frame,base,colors;
 const result=paint.createImageData(300,400),overlay=screen.createImageData(300,400);
 const weights=new Float32Array(300*400);
 const grid=document.createElement('canvas');grid.width=grid.height=540;
 const c=grid.getContext('2d');
 function xy(a,r=160){return [270+r*Math.cos(a),270-r*Math.sin(a)]}
 function circle(ctx,pos,r,fill,stroke,width){
   ctx.beginPath();ctx.arc(...pos,r,0,tau);
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
 }
 function drawGrid(){
   const bitmap=c.createImageData(540,540);
   for(let y=0;y<540;y++)for(let x=0;x<540;x++){
     const a=x-270,b=270-y;
     if(Math.hypot(a,b)>254)continue;
     const k=(y*540+x)*4;
     mapped(L,a*Math.hypot(A,B)/160,b*Math.hypot(A,B)/160,.5,bitmap.data,k);
     bitmap.data[k+3]=255
   }
   c.putImageData(bitmap,0,0);
   c.strokeStyle='#14263266';c.lineWidth=2;
   for(let j=0;j<24;j++){
     c.beginPath();c.moveTo(270,270);c.lineTo(...xy(h+j*tau/24,254));c.stroke()
   }
   for(let r=40;r<=240;r+=40)circle(c,[270,270],r,null,'#16232e66',2);
   c.beginPath();c.arc(270,270,160,-h,-h+Math.PI/4);c.strokeStyle='white';c.lineWidth=5;c.stroke()
 }
 function draw(){
   frame=0;
   const rad=angle*step;
   (direct?photo:wheel).setAttribute("aria-valuenow",String(angle));
   g.clearRect(0,0,540,540);g.drawImage(grid,0,0);
   circle(g,xy(h-45*step),30,null,'#153744',11);
   circle(g,xy(h-45*step),30,null,'white',6);
   circle(g,xy(h+rad),17,'#14232a','white',6);
   $('turn').value=angle+'° / −45°'+(angle===-45?'　✓':'');
   if(!angle){paint.putImageData(base,0,0);return}
   for(let i=0;i<colors.length;i+=4){
     const theta=rad*colors[i+3],co=Math.cos(theta),si=Math.sin(theta);
     const a=colors[i+1],b=colors[i+2];
     mapped(colors[i],a*co-b*si,a*si+b*co,.5,result.data,i);
     result.data[i+3]=255
   }
   paint.putImageData(result,0,0)
 }
 function turn(value,snap=true){
   angle=Math.min(90,Math.max(-90,Math.round(value)));
   if(snap&&Math.abs(angle+45)<4)angle=-45;
   if(!frame)frame=requestAnimationFrame(draw)
 }
 function tabs(id,index){
   Array.from($(id).children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
 }
 function choose(isPhoto){
   direct=isPhoto;drag=null;tabs('where',+direct);
   for(const item of [wheel,photo]){
     if((item===photo)===direct){
       item.tabIndex=0;item.setAttribute('role','slider');item.setAttribute('aria-valuemin','-90');item.setAttribute('aria-valuemax','90')
     }else{
       item.removeAttribute('tabindex');item.setAttribute('role','img');
       for(const attr of ['aria-valuenow','aria-valuemin','aria-valuemax'])item.removeAttribute(attr)
     }
   }
   $('task').textContent=direct?(isEnglish?'Drag left on the photo to reach −45°. Watch when the sea starts to change.':'在照片上往左拖，让天空转到 −45°。留意海水什么时候开始变色。'):(isEnglish?'Follow the white arc. Drag the black dot into the ring, then tap Switch and try keeping your eyes on the photo.':'沿网格上的白弧，把黑点拖进空心圈。再点「换一种」，试试眼睛一直看着照片。');
   turn(0)
 }
 function pointer(e){
   const rect=wheel.getBoundingClientRect();
   return Math.atan2(rect.top+rect.height/2-e.clientY,e.clientX-rect.left-rect.width/2)
 }
 for(const el of [photo,wheel]){
   el.onpointerdown=e=>{
     if(!base||el.tabIndex!==0||!e.isPrimary||e.button!==0)return;
     drag={id:e.pointerId,x:e.clientX,a:angle,polar:pointer(e)};
     el.setPointerCapture(e.pointerId)
   };
   el.onpointermove=e=>{
     if(drag?.id!==e.pointerId)return;
     const delta=pointer(e)-drag.polar;
     turn(drag.a+(direct?(e.clientX-drag.x)*180/photo.clientWidth:Math.atan2(Math.sin(delta),Math.cos(delta))/step))
   };
   el.onlostpointercapture=()=>{drag=null};
   el.onkeydown=e=>{
     if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
     e.preventDefault();
     turn(e.key==='Home'?0:angle+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)*(e.shiftKey?5:1),false)
   }
 }
 function show(){
   tabs('displayMode',mode);
   const H=+$('selectWidth').value/100;
   $('spanValue').value=Math.round(H*100)+'%';
   $('explain').textContent=[(isEnglish?'More yellow means more influence. What shade of blue was the sky?':'黄色盖得越厚，选得越多。天空原来是什么蓝？'),(isEnglish?'The white line marks half strength. What happens outside it?':'白线画在效果减半的地方。线外的海水呢？'),(isEnglish?'White means full strength, black means none. Look at the grays in the water.':'白色代表全选，黑色代表不选。看看海面还剩多少灰。')][mode];
   const out=overlay.data;
   for(let i=0;i<colors.length;i+=4){
     const d=((colors[i+1]-A)**2+(colors[i+2]-B)**2)/(.3*scale)**2+((colors[i]-L)/H)**2;
     const w=weights[i/4]=2**(-d);
     const t=clamp((w-.12)/.62),focus=t*t*(3-2*t);
     for(let j=0;j<3;j++){
       const v=base.data[i+j];
       out[i+j]=mode===2?255*w:mode===1?62+focus*(v-62):v+((j===0?255:j===1?211:0)-v)*w*.83
     }
     out[i+3]=255
   }
   if(mode===1)for(let k=301;k<weights.length-301;k++){
     if(k%300===0||k%300===299)continue;
     const inside=weights[k]>=.5;
     if((weights[k-1]>=.5)!==inside||(weights[k+1]>=.5)!==inside||
        (weights[k-300]>=.5)!==inside||(weights[k+300]>=.5)!==inside)
       out.fill(inside?255:24,k*4,k*4+3)
   }
   screen.putImageData(overlay,0,0)
 }
 $('scene').decode().then(()=>{
   paint.drawImage($('scene'),0,0,300,400);base=paint.getImageData(0,0,300,400);
   colors=new Float32Array(base.data.length);
   for(let i=0;i<colors.length;i+=4){
     const [l,a,b]=lab(decode[base.data[i]],decode[base.data[i+1]],decode[base.data[i+2]]);
     colors[i]=l;colors[i+1]=a;colors[i+2]=b;
     colors[i+3]=2**(-(((a-A)**2+(b-B)**2)/(.3*scale)**2+((l-L)/.3)**2))
   }
   drawGrid();choose(false);show();
   $('again').onclick=()=>turn(0);$('swap').onclick=()=>choose(!direct);
   Array.from($('where').children).forEach((btn,i)=>btn.onclick=()=>choose(!!i));
   Array.from($('displayMode').children).forEach((btn,i)=>btn.onclick=()=>{mode=i;show()});
   $('selectWidth').oninput=show
 }).catch(()=>{$('gesture').hidden=true;$('selection-demo').hidden=true})
})();
