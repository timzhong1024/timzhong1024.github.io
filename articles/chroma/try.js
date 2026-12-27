(() => {
 const $=id=>document.getElementById(id);
 const img=$('scene'),canvas=$('result'),ctx=canvas.getContext('2d');
 const hue=$('hue'),range=$('range');
 const pixels=ctx.createImageData(canvas.width,canvas.height);
 const labData=new Float32Array(pixels.data.length);
 let sky,sea,frame;
 function draw(){
   frame=0;
   const angle=+hue.value;
   sky.angle=angle*Math.PI/180;
   sky.lr=+range.value/100;
   const warp=field([sky]);
   const weight=warp(sea.x,sea.y,sea.l,0)[5];
   $('degrees').value=(angle>0?'+':'')+angle+'°';
   $('width').value=range.value==='100'?'不限':range.value+'%';
   $('skyShift').textContent=angle+'°';
   $('seaShift').textContent=Math.round(angle*weight)+'°';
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
   const full=document.createElement('canvas');
   full.width=1200;full.height=1600;
   const source=full.getContext('2d',{willReadFrequently:true});
   source.drawImage(img,0,0,1200,1600);
   function sample(x,y){
     const [r,g,b]=source.getImageData(x*1200,y*1600,1,1).data;
     const [l,a,c]=lab(decode[r],decode[g],decode[b]);
     return point(a/scale,c/scale,l)
   }
   sky=sample(.56,.14);sea=sample(.63,.84);
   function calculate(){
     const H=+$('depth').value/100;
     const horizontal=((sea.x-sky.x)**2+(sea.y-sky.y)**2)/sky.r**2;
     const vertical=((sea.l-sky.l)/H)**2,w=2**(-horizontal-vertical);
     $('depthValue').value=H.toFixed(2);
     $('calc').textContent='d² ≈ '+horizontal.toFixed(2)+' + '+vertical.toFixed(2)+' ≈ '+(vertical+horizontal).toFixed(2);
     $('calc').append(document.createElement('br'),'海水分到 '+(100*w).toFixed(2)+'%　转 '+(-45*w).toFixed(2)+'°');
     $('bar').style.width=100*w+'%';
   }
   $('depth').oninput=calculate;calculate();
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const a=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   for(let i=0;i<a.length;i+=4){
     const [l,x,y]=lab(decode[a[i]],decode[a[i+1]],decode[a[i+2]]);
     labData[i]=x/scale;labData[i+1]=y/scale;labData[i+2]=l
   }
   hue.oninput=range.oninput=schedule;
   $('isolate').onclick=()=>{range.value=10;draw()};
   $('reset').onclick=()=>{hue.value=-45;range.value=30;draw()};
   $('controls').disabled=false;draw()
 }
 img.decode().then(init).catch(()=>{$('fallback').hidden=false})
})();

(()=>{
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
   document.getElementById('mapped').textContent='明度 '+l.toFixed(3)+'　色度 '+c.toFixed(3);
   const ink=getComputedStyle(plot).color;
   ctx.putImageData(data,0,0);
   ctx.strokeStyle=ctx.fillStyle=ink;ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(90,34);ctx.lineTo(90,410);ctx.lineTo(910,410);ctx.stroke();
   ctx.font='32px system-ui';ctx.fillText('亮',24,64);ctx.fillText('暗',24,410);
   ctx.fillText('灰',90,462);ctx.fillText('色度 →',766,462);
   ctx.beginPath();ctx.setLineDash([9,8]);ctx.lineWidth=4;
   ctx.moveTo(X(.2),Y(.86));ctx.lineTo(X(c),Y(l));ctx.stroke();ctx.setLineDash([]);
   ctx.beginPath();ctx.arc(X(.2),Y(.86),13,0,tau);ctx.stroke();
   ctx.fillText('目标',X(.2)+26,Y(.86)+10);
   ctx.beginPath();ctx.arc(X(c),Y(l),14,0,tau);ctx.fillStyle='#17232f';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke()
 }
 mix.oninput=draw;matchMedia('(prefers-color-scheme: dark)').addEventListener('change',draw);draw()
})();
