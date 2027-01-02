import {GeoSite,kinds,suffixLevel,hostname} from './geosite.js';
const $=id=>document.getElementById(id);
const num=n=>n.toLocaleString('en-US');
const geo=new GeoSite();
const versions={domain:0,tree:0,parents:0};
let names=[], loading, treeName='', timer;
const selected=new Set(['google@cn','microsoft@cn']);
function el(tag,text,cls) {
  const node=document.createElement(tag);
  if (text!==undefined) node.textContent=text;
  if (cls) node.className=cls;
  return node;
}
function button(text,action,cls='link') {
  const b=el('button',text,cls);
  b.type='button';
  b.onclick=action;
  return b;
}
function page() {
  const id=location.hash.slice(1);
  return Object.hasOwn(versions,id)?id:'domain';
}
function show() {
  for (const link of document.querySelectorAll('nav a')) {
    const id=link.hash.slice(1);
    $(id).hidden=id!==page();
    if (id===page()) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
}
function go(id) {
  if (page()!==id) history.pushState(null,'','#'+id);
  show();
  if (document.querySelector('nav').getBoundingClientRect().top<0) window.scrollTo(0,0);
}
for (const link of document.querySelectorAll('nav a')) link.onclick=e=>{
  if (e.metaKey||e.ctrlKey||e.shiftKey) return;
  e.preventDefault();
  go(link.hash.slice(1));
};
window.onhashchange=show;
show();
function reset(id) {
  versions[id]++;
  $(id).querySelector('.results').replaceChildren();
  $(id).querySelector('.note').textContent='';
  if (id==='tree' && document.activeElement!==$('find')) $('treeTools').hidden=true;
}
function load(file) {
  const remote=typeof file==="string";
  if (loading) return loading;
  const previous=[...$('status').childNodes];
  $('choose').disabled=$('remote').disabled=true;
  const source=remote?'远程规则':file?'本地规则':'meta-rules-dat';
  $('status').textContent='正在加载'+(file?'':' ')+source+'…';
  loading=geo.load(file).then(data=>{
    names=data.names;
    if (file) $('status').textContent='已加载'+source;
    else {
      const link=el('a','meta-rules-dat');
      link.href='https://github.com/MetaCubeX/meta-rules-dat';
      $('status').replaceChildren('已加载 ',link);
    }
    for (const key of selected) if (!names.includes(key)) selected.delete(key);
    updateSelection();
    if (treeName && !names.includes(treeName)) {
      treeName='';
      $('category').textContent='搜索并选择分类';
      $('category').classList.remove('active');
    }
    if ($('categoryPicker').open) filterTree();
    if ($('picker').open) filter();
    return true;
  }).catch(err=>{
    if (remote) {
      $('status').replaceChildren(...previous);
      $('urlError').textContent=err.message+'。'+(names.length?'仍使用之前的规则。':'');
    } else $('status').textContent='加载失败，'+err.message+'。可选择本地 GeoSite.dat。'+(names.length?'仍使用之前的数据库。':'');
    return false;
  }).finally(()=>{
    $('choose').disabled=$('remote').disabled=false;
    loading=null;
  });
  return loading;
}
async function replace(file) {
  clearTimeout(timer);
  if (await load(file)) {
    for (const id in versions) reset(id);
    if (page()==='domain') lookup();
    if (page()==='tree' && treeName) browse();
    return true;
  }
  return false;
}
const dialog=$('urlDialog');
$('remote').onclick=()=>{
  $('urlError').textContent='';
  dialog.showModal();
};
$('cancelUrl').onclick=()=>dialog.close();
dialog.oncancel=e=>{ if (loading) e.preventDefault(); };
dialog.onclose=()=>{ $('urlInput').value=''; };
$('urlForm').onsubmit=async e=>{
  e.preventDefault();
  if (loading) return;
  $('urlError').textContent='';
  const url=$('urlInput').value.trim();
  $('urlInput').disabled=$('submitUrl').disabled=$('cancelUrl').disabled=true;
  $('submitUrl').textContent='导入中…';
  const ok=await replace(url);
  $('submitUrl').textContent='导入';
  $('urlInput').disabled=$('submitUrl').disabled=$('cancelUrl').disabled=false;
  if (ok) dialog.close();
  else $('urlInput').focus();
};
$('choose').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const f=$('file').files[0];
  if (f) replace(f);
  $('file').value='';
};
async function run(id,request,render) {
  reset(id);
  const version=versions[id], note=$(id).querySelector('.note'), out=$(id).querySelector('.results');
  note.textContent='查询中…';
  if ((loading || !names.length) && !await load()) { note.textContent=''; return; }
  if (version!==versions[id]) return;
  try {
    const data=await request();
    if (version===versions[id]) render(data,note,out);
  } catch (err) { if (version===versions[id]) note.textContent=err.message; }
}
function paginate(container,items,render) {
  let index=0;
  const more=button('展开更多',next);
  function next(){
    more.remove();
    const end=Math.min(index+40,items.length);
    while(index<end) container.append(render(items[index++]));
    if (index<items.length) {
      more.textContent='展开更多 · 还剩 '+num(items.length-index)+' 项';
      container.append(more);
    }
  }
  next();
}
function categoryLink(name) {
  return button(name,()=>{ go('tree'); selectTree(name); });
}
function lookup() {
  let host;
  try {
    host=hostname($('host').value);
  } catch {
    reset('domain');
    $('domain').querySelector('.note').textContent='请输入有效的域名或网址。';
    return;
  }
  run('domain',()=>geo.lookup(host),({hits,skipped},note,out)=>{
    note.textContent=host+' · 命中 '+hits.length+' 个分类'+(hits.length?'，点击分类展开':'')+
      (skipped?'。跳过 '+skipped+' 条浏览器不支持的正则':'');
    paginate(out,hits,({name,size,atoms})=>{
      const row=el('div',undefined,'item'), info=el('div');
      info.append(categoryLink(name));
      for(const a of atoms) info.append(leaf(a));
      row.append(info,el('span',num(size)+' 条','count'));
      return row;
    });
  });
}
$('lookup').onsubmit=e=>{e.preventDefault();lookup();};
function selectTree(name) {
  treeName=name;
  $('category').textContent=name;
  $('category').classList.add('active');
  $('categoryPicker').open=false;
  $('categoryFilter').value='';
  browse();
}
function leaf(atom) {
  const row=el('div',undefined,'atom');
  row.append(el('span',kinds[atom[0]],'rule-type'),el('span',atom.slice(1)));
  return row;
}
// Only partition the current level. Long lists stay collapsed until requested.
function branches(out,atoms,suffix='',expandAll=false) {
  const {own,entries}=suffixLevel(atoms,suffix);
  for (const atom of own) out.append(leaf(atom));
  paginate(out,entries,([name,items])=>{
    const special=items[0][0]<'2';
    if (!special && items.length===1 && items[0].slice(1)===name) return leaf(items[0]);
    const d=el('details',undefined,'branch'), title=el('summary',name), body=el('div');
    title.append(el('span',num(items.length)+' 条','count'));
    d.append(title,body);
    d.ontoggle=()=>{
      if (!d.open || body.childElementCount) return;
      if (special) paginate(body,items,leaf);
      else branches(body,items,name,expandAll);
    };
    if (expandAll) d.open=true;
    return d;
  });
}
function browse(search=false) {
  clearTimeout(timer);
  if (!search) {
    $('find').value='';
  }
  const term=$('find').value.trim().toLowerCase();
  run('tree',()=>geo.expand(treeName,term),({name,atoms,total},note,out)=>{
    note.textContent=name+' · '+(term?num(atoms.length)+' / ':'')+num(total)+' 条';
    $('treeTools').hidden=false;
    if (atoms.length) branches(out,atoms,'',!!term && atoms.length<=12);
    else out.textContent='没有匹配的条目。';
  });
}
$('find').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>browse(true),180);};
let example=true;
function updateSelection() {
  $('picked').textContent=selected.size?'已选 '+selected.size+' 项':'可多选';
  $('selection').replaceChildren();
  if (!selected.size) $('selection').textContent='搜索并添加分类';
  for (const name of selected) {
    const chip=el('span',undefined,'chip');
    const remove=button('×',e=>{
      e.preventDefault();
      e.stopPropagation();
      example=false;
      selected.delete(name);
      reset('parents');
      updateSelection();
      if ($('picker').open) filter();
      $('picker').querySelector('summary').focus({preventScroll:true});
    },'remove');
    remove.setAttribute('aria-label','移除 '+name);
    chip.append(el('span',name),remove);
    $('selection').append(chip);
  }
  $('clear').disabled=!selected.size;
  $('compare').querySelector('.primary').disabled=!selected.size;
}
function setupPicker(id,single) {
  const picker=$(id), input=picker.querySelector('input[type=search]');
  const choices=picker.querySelector('.choices'), summary=picker.querySelector('summary');
  const checked=name=>single ? treeName===name : selected.has(name);
  function render() {
    const term=input.value.toLowerCase().trim();
    const matches=names.filter(n=>n.includes(term)).sort((a,b)=>
      Number(b===term)-Number(a===term)||Number(b.startsWith(term))-Number(a.startsWith(term))||
      Number(checked(b))-Number(checked(a)));
    choices.replaceChildren();
    if (!matches.length) choices.textContent=names.length?'没有匹配的分类':'请先加载数据库。';
    paginate(choices,matches,name=>{
      const label=el('label'), check=el('input');
      check.type=single?'radio':'checkbox';
      if (single) check.name='treeCategory';
      check.value=name;
      check.checked=checked(name);
      label.append(check,name);
      return label;
    });
    choices.scrollTop=0;
  }
  picker.ontoggle=async ()=>{
    if (!picker.open) return;
    input.focus({preventScroll:true});
    if (!names.length) {
      choices.textContent='正在加载…';
      await load();
    }
    if (picker.open) render();
  };
  input.oninput=render;
  picker.onkeydown=e=>{
    if (e.key==='Escape') {
      e.preventDefault();
      picker.open=false;
      summary.focus({preventScroll:true});
    }
    if (e.target!==input || e.isComposing || e.key!=='Enter') return;
    e.preventDefault();
    const first=choices.querySelector('input');
    if (!first) return;
    if (single || !first.checked) first.click();
    input.value='';
    if (!single) render();
  };
  if (single) choices.onclick=e=>{
    if (e.target.type!=='radio') return;
    selectTree(e.target.value);
    summary.focus({preventScroll:true});
  };
  return render;
}
const filterTree=setupPicker('categoryPicker',true);
const filter=setupPicker('picker',false);
$('choices').onchange=e=>{
  example=false;
  if (e.target.checked) selected.add(e.target.value);
  else selected.delete(e.target.value);
  reset('parents');
  updateSelection();
};
$('clear').onclick=()=>{
  example=false;
  selected.clear();
  $('filter').value='';
  reset('parents');
  updateSelection();
  filter();
};
$('done').onclick=()=>{ $('picker').open=false; };
$('add').onclick=()=>{
  if (example) selected.clear();
  example=false;
  selected.add(treeName);
  updateSelection();
  reset('parents');
  go('parents');
  $('filter').value='';
  $('picker').open=true;
  filter();
};
function compare() {
  if (!selected.size) return;
  example=false;
  $('picker').open=false;
  run('parents',()=>geo.parents([...selected],$('min').value,$('compare').elements.mode.value),({size,rows},note,out)=>{
    note.textContent='合并去重后 '+num(size)+' 条 · '+(rows.length?rows.length+' 个候选，按覆盖率和多出条目排序':'没有共同上级，可调低覆盖率');
    paginate(out,rows,r=>{
      const row=el('div',undefined,'result'), line=el('div',undefined,'line');
      const pct=r.count===size?'100':Math.min(99.99,100*r.count/size).toFixed(2);
      line.append(categoryLink(r.name),el('span',pct+'%','count'));
      const meter=el('meter');
      meter.max=size; meter.value=r.count;
      meter.setAttribute('aria-label','覆盖率 '+pct+'%');
      const counts=(r.indirect.count?'后缀覆盖 '+num(r.indirect.count)+' 条 · ':'')+'多出 '+num(r.extra.count)+' 条 · 漏掉 '+num(r.missing.count)+' 条';
      row.append(line,meter);
      if (!r.indirect.count && !r.extra.count && !r.missing.count) row.append(el('span','覆盖范围相同','kind'));
      else {
        const d=el('details');
        d.append(el('summary',counts));
        if (r.indirect.count) {
          d.append(el('div','后缀覆盖示例（起点 → 候选）'));
          for (const [from,to] of r.indirect.samples) d.append(el('div',from+' → '+to));
        }
        for (const [title,gap] of [['漏掉',r.missing],['多出',r.extra]]) {
          if (gap.count) d.append(el('div',title+'示例 · '+gap.samples.join('、')));
        }
        row.append(d);
      }
      return row;
    });
  });
}
$('compare').onsubmit=e=>{e.preventDefault();compare();};
$('min').oninput=()=>{ $('percent').textContent=$('min').value+'%'; };
$('min').onchange=compare;
for (const radio of $('compare').elements.mode) radio.onchange=()=>{
  $('modeHint').textContent=radio.value==='semantic'
    ? '后缀可覆盖同名域名和子域名，关键词与正则仅按相同表达式比较。'
    : '仅统计匹配类型和内容都相同的条目。';
  compare();
};
for (const b of document.querySelectorAll('.examples button')) b.onclick=()=>{
  if (page()==='domain') { $('host').value=b.textContent; lookup(); }
  if (page()==='tree') { selectTree(b.textContent); }
};
$('presets').onchange=e=>{
  const min=e.target.selectedOptions[0].dataset.min;
  if (min) { $('min').value=min; $('percent').textContent=min+'%'; }
  selected.clear();
  for (const name of e.target.value.split(' ')) selected.add(name);
  e.target.value='';
  $('filter').value='';
  updateSelection();
  compare();
};
updateSelection();
