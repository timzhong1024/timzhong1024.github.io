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
