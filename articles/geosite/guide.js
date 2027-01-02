import {GeoSite, kinds, suffixLevel, hostname} from '../../assets/geosite-explorer/geosite.js';

const db=new GeoSite();
const $=id=>document.getElementById(id);
const num=n=>n.toLocaleString('en-US');
const forms=document.querySelectorAll('.experiment');
let loading;
function make(tag,text,cls) {
  const el=document.createElement(tag);
  if (text!==undefined) el.textContent=text;
  if (cls) el.className=cls;
  return el;
}
function action(text,fn) {
  const b=make('button',text);
  b.type='button';
  b.onclick=fn;
  return b;
}
function load(file) {
  if (loading) return loading;
  $('choose').disabled=true;
  $('status').textContent='正在读取数据库…';
  loading=db.load(file).then(({names,hash})=>{
    $('status').textContent=(file?.name||'MetaCubeX')+' · '+num(names.length)+' 个分类及属性组合'+(hash?' · '+hash.slice(0,12):'');
    $('names').replaceChildren(...names.map(name=>new Option(name,name)));
    return true;
  }).catch(()=>{
    $('status').textContent='读取失败，请选择本地 GeoSite.dat。'+(db.metadata?'仍使用上一次加载的库。':'');
    return false;
  }).finally(()=>{ loading=null; $('choose').disabled=false; });
  return loading;
}
$('choose').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const file=$('file').files[0];
  if (!file) return;
  for (const form of forms) {
    form.ticket=null;
    form.querySelector('.answer').replaceChildren();
  }
  load(file);
  $('file').value='';
};
function experiment(id,fn) {
  const form=$(id), out=form.querySelector('.answer');
  form.onsubmit=async e=>{
    e.preventDefault();
    const ticket=form.ticket=Symbol();
    out.textContent='查询中…';
    try {
      if ((loading || !db.metadata) && !await load()) throw Error('请在文章开头选择本地数据库后重试。');
      if (form.ticket!==ticket) return;
      const result=await fn();
      if (form.ticket===ticket) out.replaceChildren(result);
    } catch(err) { if (form.ticket===ticket) out.textContent=err.message; }
  };
}
function batch(out,items,render) {
  let i=0;
  const more=action('继续展开',next);
  function next() {
    const parent=more.parentNode || out;
    more.remove();
    const end=Math.min(items.length,i+20);
    while(i<end) parent.append(render(items[i++]));
    if (i<items.length) parent.append(more);
  }
  next();
}
function expression(atom) {
  const line=make('span',undefined,'match');
  line.append(make('small',kinds[atom[0]]),' ',atom.slice(1));
  return line;
}
experiment('reverse',async ()=>{
  const {host,hits,skipped}=await db.lookup(hostname($('host').value));
  const out=document.createDocumentFragment();
  out.append(make('div',host+' · 命中 '+hits.length+' 个分类'+(skipped?'，跳过 '+skipped+' 条不支持的正则':'')));
  batch(out,hits,({name,atoms})=>{
    const row=make('div',undefined,'pair');
    row.append(action(name,()=>{
      $('category').value=name;
      $('expand').requestSubmit();
      $('tree').scrollIntoView();
    }));
    for (const atom of atoms) row.append(expression(atom));
    return row;
  });
  return out;
});
function tree(out,atoms,suffix,open) {
  const {own,entries}=suffixLevel(atoms,suffix);
  function leaf(atom) {
    const line=make('div');
    line.append(expression(atom));
    return line;
  }
  for (const atom of own) out.append(leaf(atom));
  batch(out,entries,([name,items])=>{
    if (items.length===1 && items[0].slice(1)===name) return leaf(items[0]);
    const d=make('details'), body=make('div');
    d.append(make('summary',name+' · '+num(items.length)+' 条'),body);
    d.ontoggle=()=>{
      if (!d.open || body.childElementCount) return;
      if (items[0][0]<'2') batch(body,items,leaf);
      else tree(body,items,name,open);
    };
    d.open=open;
    return d;
  });
}
experiment('expand',async ()=>{
  const {name,total,atoms}=await db.expand($('category').value);
  const out=document.createDocumentFragment(), input=make('input'), body=make('div');
  input.type='search';
  input.placeholder='在 '+name+' 里搜索，共 '+num(total)+' 条';
  input.setAttribute('aria-label','筛选分类内的条目');
  input.onkeydown=e=>{ if (e.key==='Enter') e.preventDefault(); };
  input.oninput=()=>{
    const term=input.value.trim().toLowerCase();
    const list=term?atoms.filter(a=>a.slice(1).toLowerCase().includes(term)):atoms;
    body.replaceChildren();
    if (!list.length) body.textContent='没有匹配的条目。';
    else tree(body,list,'',!!term && list.length<=12);
  };
  input.oninput();
  out.append(input,body);
  return out;
});
$('min').oninput=()=>{ $('percent').textContent=$('min').value+'%'; };
$('min').onchange=()=>{ if (db.metadata) $('compare').requestSubmit(); };
for (const radio of $('compare').elements.mode) radio.onchange=()=>$('compare').requestSubmit();
for (const [id,key,min] of [['apple','apple-cn',98],['google','google@cn',75]]) $(id).onclick=()=>{
  $('keys').value=key;
  $('min').value=min;
  $('min').oninput();
  $('compare').requestSubmit();
};
experiment('compare',async ()=>{
  const {rows,size}=await db.parents($('keys').value.split(/[\s,，]+/),$('min').value,$('compare').elements.mode.value);
  const out=document.createDocumentFragment();
  out.append(make('div','去重后 '+num(size)+' 条，找到 '+rows.length+' 个候选。'));
  batch(out,rows,r=>{
    const d=make('details'), pct=r.count===size?'100':Math.min(99.99,r.count*100/size).toFixed(2);
    const summary=make('summary',r.name+' · '+pct+'%');
    summary.append(make('span','多出 '+num(r.extra.count)+' 条 · 漏掉 '+num(r.missing.count)+' 条','diff'));
    d.append(summary);
    if (r.indirect.count) {
      d.append(make('div','后缀覆盖 '+num(r.indirect.count)+' 条，示例（起点 → 候选）'));
      for (const [from,to] of r.indirect.samples) d.append(make('div',from+' → '+to));
    }
    for (const [label,gap] of [['漏掉',r.missing],['多出',r.extra]]) {
      if (gap.count) d.append(make('div',label+'示例 · '+gap.samples.join('、')));
    }
    if (!r.extra.count && !r.missing.count) d.append(make('div','两边覆盖范围相同。'));
    return d;
  });
  return out;
});
