// Every vertex keeps its identity through all three projections.
const panel = document.querySelector('#machine')
const canvas = panel.querySelector('canvas')
const gl = canvas.getContext('webgl2', {alpha:false, antialias:false})
const vertex = `#version 300 es
precision highp float;
uniform vec4 view; // aspect, camera yaw, camera pitch, height
uniform float t;
out vec3 light;
const float PI=3.14159265, TAU=6.2831853;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float hash(float n){
  vec3 p=fract(vec3(n)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
vec3 knot(float u,float s){
  float a=2.*u, b=3.*u+s;
  float r=1.28+.57*cos(b);
  return vec3(r*cos(a),r*sin(a),.83*sin(b));
}
void main(){
  float id=float(gl_VertexID), x=hash(id), y=hash(id+98765.), z=hash(id+251135.);
  float a=TAU*x, h=y*2.-1.;
  vec3 ray=vec3(cos(a)*sqrt(1.-h*h),h,sin(a)*sqrt(1.-h*h));
  float m=smoothstep(5.,8.,t), n=smoothstep(13.,16.,t), end=smoothstep(23.,26.,t);
  vec3 blue=vec3(.085,.54,1.),gold=vec3(1.,.36,.085);
  // A stack of ventilated drive bays with travelling read pulses.
  float loopTime=t-26.*step(21.,t);
  float bay=floor(y*8.), side=fract(y*8.);
  vec3 rack=vec3((x-.5)*2.3,(bay-3.5)*.32, .86);
  vec3 c1=blue*.36;
  if(z<.55){
    vec2 corners=vec2(1.15,.86);
    vec2 p=vec2(2.*x-1.,side<.5?1.:-1.);
    rack.xz=(z<.28?p:p.yx)*corners;
    rack.y+=mod(floor(side*4.),2.)*.22-.11;
    c1*=.48;
  }else if(z<.85){
    rack.x=-.97+floor(x*45.)*.035;
    rack.y+=(side-.5)*.11;
    c1*=.22+1.2*pow(max(0.,cos(rack.x*3.-loopTime*5.+bay)),12.);
  }else{
    rack.x=.76+.19*step(.5,x)+.032*cos(a*2.);
    rack.y+=.032*sin(a*2.);
    c1=vec3(.1,1.,.75)*(.08+.36*step(.5,sin(bay*15.+floor(loopTime*4.))));
  }
  if(id<13000.){
    float f=fract(y+loopTime*.34);
    rack=vec3((x<.5?-1.:1.)*(1.14+f*3.7),floor(z*8.)*.32-1.12-.68*smoothstep(0.,.4,f),sin(f*5.+z)*.55);
    c1=blue*(.05+1.6*pow(1.-fract(f*3.+loopTime*2.+floor(z*8.)*.41),18.));
  }
  rack.xz=rot(.52+.24*sin(loopTime*.85))*rack.xz;
  rack.yz=rot(.31)*rack.yz;
  // Three HTML documents, each with a frame, image, and lines of type.
  float sheet=floor(z*3.), q=fract(z*3.);
  vec2 uv=vec2(x,y);
  vec3 c2=gold*.27;
  if(q<.32){
    uv=vec2(x,step(.5,y)); if(q<.16)uv=uv.yx;
    c2*=.61;
  }else if(q<.62){
    float row=floor(y*12.);
    uv=vec2(.09+x*(.52+.30*hash(row+sheet*16.)),.08+row*.035+fract(y*12.)*.006);
    c2*=.83;
  }else if(q<.91){
    uv=vec2(.09+.82*x,.54+.28*y);
    uv.y+=.032*sin(x*8.+y*6.+t+sheet);
    c2=mix(gold,vec3(1.,.83,.47),y)*(.06+.27*pow(cos(y*48.),8.));
  }else{
    uv=vec2(.09+.62*x,.89+side*.025);
    c2=vec3(.48,.27,.11);
  }
  vec3 page=vec3((uv-.5)*vec2(1.88,2.55),0.);
  page.xy=rot((sheet-1.)*(-.21))*page.xy;
  page.x+=(sheet-1.)*.94;
  page.y+=.11*sin(t*1.7+sheet)-abs(sheet-1.)*.20;
  page.z=-abs(sheet-1.)*.85;
  page.xz=rot(.34*sin(t-7.))*page.xz;
  c2*=sheet==1.?1.:.47;
  // Parallel transport-like tube frame along a breathing trefoil.
  float u=a+t*.19, s=t*.46;
  vec3 ctr=knot(u,s), tangent=normalize(knot(u+.002,s)-ctr);
  vec3 b=normalize(cross(tangent,vec3(0.,0.,1.))), v=cross(b,tangent);
  float strand=floor(y*42.)/42.;
  float phi=TAU*strand+u*5.-t*1.8;
  float radius=.32+.13*sin(u*7.-t*2.+strand*4.)+.055*cos(phi*3.)+.009*z;
  vec3 bloom=ctr+radius*(b*cos(phi)+v*sin(phi));
  bloom.yz=rot(.54*sin(t*.62))*bloom.yz;
  bloom.xy=rot(t*.2)*bloom.xy;
  vec3 c3=.52+.48*cos(vec3(.1,2.25,4.2)+strand*5.+u*2.+t*.65);
  c3=(c3*c3+.028)*(.23+1.1*pow(max(0.,cos(u*9.-t*4.+strand*8.)),16.));
  float pulse=sin(PI*m)+sin(PI*n)+sin(PI*end);
  vec3 p=mix(mix(mix(rack,page,m),bloom,n),rack,end);
  vec3 col=mix(mix(mix(c1*1.6,c2*1.7,m),c3,n),c1,end);
  p+=ray*pulse*(.35+z*z*2.6);
  p.xz=rot(pulse*(1.+y*2.5))*p.xz;
  p.xy=rot(pulse*1.7)*p.xy;
  if(id<4100.){
    p=ray*(3.3+z*4.); p.xz=rot(.05*sin(TAU*t/26.))*p.xz;
    col=mix(blue,gold,z)*(.1+.35*pow(x,12.));
  }
  p.xz=rot(view.y)*p.xz;
  p.yz=rot(view.z)*p.yz;
  float d=6.4-p.z;
  float zoom=min(2.72,view.x*2.42)*(1.+pulse*.48);
  gl_Position=vec4(p.x*zoom/view.x,p.y*zoom,0.,d);
  gl_PointSize=clamp(view.w*.0075*6.4/max(.3,d),1.6,12.);
  light=col*clamp(1.+p.z*.23,.22,1.6)*(1.1+pulse*.3);
}`
const fragment = `#version 300 es
precision highp float;
in vec3 light;
out vec4 color;
void main(){
 vec2 xy=gl_PointCoord*2.-1.;
 float r=dot(xy,xy);
 color=vec4(light*(exp(-8.*r)+.13*max(0.,1.-r)),1.);
}`
function start(){
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,src);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(program,sh)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
  gl.clearColor(.018,.031,.068,1)
  const time=gl.getUniformLocation(program,'t'), view=gl.getUniformLocation(program,'view')
  const [play,...tabs]=panel.querySelectorAll('button')
  const seek=panel.querySelector('input')
  let t=0, yaw=0, pitch=0, visible=false, frame=0, last=0, pointer
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  function draw(){
    const scale=Math.min(2,devicePixelRatio,1600/canvas.clientWidth)
    const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale)
    if(!w||!h)return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.viewport(0,0,w,h)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(time,t);gl.uniform4f(view,w/h,yaw,pitch,h)
    gl.drawArrays(gl.POINTS,0,96000)
    seek.value=t
    const stage=t<6.5||t>=24.5?0:t<14.5?1:2
    tabs.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===stage)))
    panel.querySelector('small').textContent=['访问时生成','发布前构建','写作时编程'][stage]
  }
  function tick(now){
    if(last)t=(t+Math.min(.25,(now-last)/1000))%26
    last=now; draw();frame=requestAnimationFrame(tick)
  }
  function sync(){
    cancelAnimationFrame(frame);last=0
    play.textContent=playing?'暂停':'播放'
    if(visible){draw();if(playing)frame=requestAnimationFrame(tick)}
  }
  play.onclick=()=>{playing=!playing;sync()}
  tabs.forEach((btn,i)=>btn.onclick=()=>{t=[1,9,18][i];yaw=pitch=0;sync()})
  seek.oninput=()=>{playing=false;t=Number(seek.value);sync()}
  canvas.onpointerdown=e=>{pointer=e;canvas.setPointerCapture(e.pointerId)}
  canvas.onlostpointercapture=()=>pointer=null
  canvas.onpointermove=e=>{
    if(pointer?.pointerId!==e.pointerId)return
    yaw+=(e.clientX-pointer.clientX)*.009;pitch+=(e.clientY-pointer.clientY)*.009
    pointer=e;if(!playing)draw()
  }
  new ResizeObserver(()=>{if(visible)draw()}).observe(canvas)
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(panel)
  panel.hidden=false
}
try{if(gl)start()}catch(error){console.error(error)}
