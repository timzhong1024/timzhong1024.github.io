(() => {
 const isEnglish=document.documentElement.lang==='en';
 const $=id=>document.getElementById(id);
 const img=$('scene'),canvas=$('result'),ctx=canvas.getContext('2d');
 const hue=$('hue'),range=$('range');
 const pixels=ctx.createImageData(canvas.width,canvas.height);
 const labData=new Float32Array(pixels.data.length);
 let sky,sea,frame,original,mask=false,probe=null;
 function report(warp,angle){
   let rgb=[51,70,86],p=sea;
   if(probe){
     const i=4*(probe.y*canvas.width+probe.x);
     rgb=original.subarray(i,i+3);
     p=point(labData[i],labData[i+1],labData[i+2])
   }
   const w=warp(p.x,p.y,p.l,0)[5];
   $('chip').style.background='rgb('+rgb.join(',')+')';
   $('probe').textContent=(probe?(isEnglish?'Sample':'取样点'):(isEnglish?'Sea':'海水'))+(isEnglish?' · weight ':' · 权重 ')+(100*w).toFixed(2)+(isEnglish?'% · ':'% · 转 ')+(angle*w).toFixed(2)+'°'
 }
 function pick(x,y){
   x=Math.max(0,Math.min(canvas.width-1,Math.floor(x)));
   y=Math.max(0,Math.min(canvas.height-1,Math.floor(y)));
   probe={x,y};
   const m=$('marker');
   m.hidden=false;m.style.left=100*(x+.5)/canvas.width+'%';m.style.top=100*(y+.5)/canvas.height+'%';
   report(field([sky]),+hue.value)
 }
 function setMask(on){
   mask=on;$('mask').setAttribute('aria-pressed',String(on));
   $('mask').textContent=on?(isEnglish?'Photo':'看照片'):(isEnglish?'Mask':'看遮罩')
 }
 function draw(){
   frame=0;
   const angle=+hue.value;
   sky.angle=angle*Math.PI/180;
   sky.lr=+range.value/100;
   const warp=field([sky]);
   const weight=warp(sea.x,sea.y,sea.l,0)[5];
   $('degrees').value=(angle>0?'+':'')+angle+'°';
   $('width').value=range.value==='100'?(isEnglish?'All':'不限'):range.value+'%';
   $('skyShift').textContent=angle+'°';
   $('seaShift').textContent=Math.round(angle*weight)+'°';
   report(warp,angle);
   if(mask){
     const r=precisionOf(sky.r),h=precisionOf(sky.lr);
     for(let i=0;i<labData.length;i+=4){
       const d2=((labData[i]-sky.x)**2+(labData[i+1]-sky.y)**2)*r+(labData[i+2]-sky.l)**2*h;
       pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255*2**(-d2);
       pixels.data[i+3]=255
     }
     ctx.putImageData(pixels,0,0);return
   }
   if(!angle){ctx.drawImage(img,0,0,canvas.width,canvas.height);return}
   for(let i=0;i<labData.length;i+=4){
     const l=labData[i+2];
     const [x,y,mix]=warp(labData[i],labData[i+1],l,0);
     mapped(l,x*scale,y*scale,mix,pixels.data,i);
     pixels.data[i+3]=255
   }
   ctx.putImageData(pixels,0,0)
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
 function init(){
   // Sampled from ../../assets/chroma/manarola.jpg on the original 1200 × 1600 canvas.
   // Keep the experiment independent of preview compression and browser resampling.
   function sample(r,g,b){
     const [l,a,c]=lab(decode[r],decode[g],decode[b]);
     return point(a/scale,c/scale,l)
   }
   sky=sample(94,144,207); // (56%, 14%)
   sea=sample(51,70,86);   // (63%, 84%)
   function calculate(){
     const H=+$('depth').value/100;
     const horizontal=((sea.x-sky.x)**2+(sea.y-sky.y)**2)/sky.r**2;
     const vertical=((sea.l-sky.l)/H)**2,w=2**(-horizontal-vertical);
     $('depthValue').value=H.toFixed(2);
     $('calc').textContent='d² ≈ '+horizontal.toFixed(2)+' + '+vertical.toFixed(2)+' ≈ '+(vertical+horizontal).toFixed(2);
     $('calc').append(document.createElement('br'),(isEnglish?'Sea weight ':'海水分到 ')+(100*w).toFixed(2)+(isEnglish?'%　turn ':'%　转 ')+(-45*w).toFixed(2)+'°');
     $('bar').style.width=100*w+'%';
   }
   $('depth').oninput=calculate;calculate();
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const a=original=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   for(let i=0;i<a.length;i+=4){
     const [l,x,y]=lab(decode[a[i]],decode[a[i+1]],decode[a[i+2]]);
     labData[i]=x/scale;labData[i+1]=y/scale;labData[i+2]=l
   }
   canvas.onclick=e=>{
     const rect=canvas.getBoundingClientRect();
     pick((e.clientX-rect.left)*canvas.width/rect.width,(e.clientY-rect.top)*canvas.height/rect.height)
   };
   canvas.onkeydown=e=>{
     const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
     if(!delta)return;
     e.preventDefault();
     const step=e.shiftKey?10:1;
     pick((probe?.x??canvas.width*.63)+delta[0]*step,(probe?.y??canvas.height*.84)+delta[1]*step)
   };
   $('mask').onclick=()=>{setMask(!mask);draw()};
   hue.oninput=range.oninput=schedule;
   $('isolate').onclick=()=>{range.value=10;draw()};
   $('reset').onclick=()=>{probe=null;$('marker').hidden=true;setMask(false);hue.value=-45;range.value=30;draw()};
   $('controls').disabled=false;draw()
 }
 img.decode().then(init).catch(()=>{
 $('fallback').hidden=false})
})();

(()=>{
 const isEnglish=document.documentElement.lang==='en';
 const plot=document.getElementById('gamutPlot'),ctx=plot.getContext('2d'),mix=document.getElementById('mix');
 const cos=Math.cos(250*tau/360),sin=Math.sin(250*tau/360);
 const X=c=>90+3100*c,Y=l=>410-376*l;
 const data=ctx.createImageData(960,480);
 for(let y=34;y<=410;y++){
   const l=(410-y)/376;
   for(let x=90;x<=X(limit(500,l));x++){
     const c=(x-90)/3100;
     linear(l,c*cos,c*sin);
     data.data.set([channel(red),channel(green),channel(blue),255],4*(960*y+x))
   }
 }
 function draw(){
   const t=+mix.value/100;
   mapped(.86,.20*cos,.20*sin,t);
   const [l,a,b]=lab(red,green,blue),c=Math.hypot(a,b);
   document.getElementById('mixValue').value=mix.value+'%';
   document.getElementById('mapped').textContent=(isEnglish?'L ':'明度 ')+l.toFixed(3)+(isEnglish?'　Chroma ':'　色度 ')+c.toFixed(3);
   const ink=getComputedStyle(plot).color;
   ctx.putImageData(data,0,0);
   ctx.strokeStyle=ctx.fillStyle=ink;ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(90,34);ctx.lineTo(90,410);ctx.lineTo(910,410);ctx.stroke();
   ctx.font='32px system-ui';ctx.fillText((isEnglish?'L+':'亮'),24,64);ctx.fillText((isEnglish?'L−':'暗'),24,410);
   ctx.fillText((isEnglish?'Gray':'灰'),90,462);ctx.fillText((isEnglish?'C →':'色度 →'),766,462);
   ctx.beginPath();ctx.setLineDash([9,8]);ctx.lineWidth=4;
   ctx.moveTo(X(.2),Y(.86));ctx.lineTo(X(c),Y(l));ctx.stroke();ctx.setLineDash([]);
   ctx.beginPath();ctx.arc(X(.2),Y(.86),13,0,tau);ctx.stroke();
   ctx.fillText((isEnglish?'Target':'目标'),X(.2)+26,Y(.86)+10);
   ctx.beginPath();ctx.arc(X(c),Y(l),14,0,tau);ctx.fillStyle='#17232f';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke()
 }
 mix.oninput=draw;matchMedia('(prefers-color-scheme: dark)').addEventListener('change',draw);draw()
})();
