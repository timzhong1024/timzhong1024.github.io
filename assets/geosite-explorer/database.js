// GeoSiteList -> GeoSite -> Domain -> Attribute. Keep matching types distinct.
const decoder = new TextDecoder('utf-8', {fatal:true});
function fields(bytes, visit) {
  let pos = 0;
  function integer() {
    let n = 0;
    for (let scale=1; scale<2**70 && pos<bytes.length; scale*=128) {
      const b=bytes[pos++];
      n += (b&127)*scale;
      if (b<128) return n;
    }
    throw Error('无效的 Protobuf 整数');
  }
  while (pos<bytes.length) {
    const tag=integer(), wire=tag&7, id=tag>>>3;
    if (!id) throw Error('无效的字段');
    if (!wire) { visit(id,integer()); continue; }
    const size = wire===2 ? integer() : wire===1 ? 8 : wire===5 ? 4 : -1;
    if (size<0 || pos+size>bytes.length) throw Error('文件格式错误或内容不完整');
    if (wire===2) visit(id, bytes.subarray(pos,pos+size));
    pos+=size;
  }
}
function parse(bytes) {
  const groups=new Map();
  function group(name) {
    if (!groups.has(name)) groups.set(name,new Set());
    return groups.get(name);
  }
  fields(bytes,(tag,entry)=>{
    if (tag!==1) return;
    let name;
    const domains=[];
    fields(entry,(id,v)=>{
      if (id===1) name=decoder.decode(v).toLowerCase();
      if (id===2) domains.push(v);
    });
    if (!name) throw Error('缺少分类名');
    const base=group(name);
    for (const raw of domains) {
      let type=0, value;
      const attrs=[];
      fields(raw,(id,v)=>{
        if (id===1) type=v;
        if (id===2) value=decoder.decode(v);
        if (id===3) fields(v,(k,a)=>{ if (k===1) attrs.push(decoder.decode(a).toLowerCase()); });
      });
      if (!value || ![0,1,2,3].includes(type)) throw Error('不支持的匹配条目');
      const atom=type+(type===1 ? value : value.toLowerCase());
      base.add(atom);
      for (const attr of attrs) group(name+'@'+attr).add(atom);
    }
  });
  const index=new Map();
  for (const [name,items] of groups) for (const atom of items) {
    if (!index.has(atom)) index.set(atom,[]);
    index.get(atom).push(name);
  }
  if (!index.size) throw Error('没有找到 GeoSite 分类');
  return {groups,index};
}
function* parents(atom,mode="semantic") {
  yield atom;
  if (mode==='exact' || (atom[0]!=='2' && atom[0]!=='3')) return;
  let v=atom.slice(1);
  if (atom[0]==='3') yield '2'+v;
  while (v.includes('.')) {
    v=v.slice(v.indexOf('.')+1);
    yield '2'+v;
  }
}
function label(atom) {
  return ['关键词 ','正则 ','+.','='][atom[0]]+atom.slice(1);
}
function gap(source,dest,mode,limit=5) {
  let count=0;
  const samples=[];
  outer: for (const atom of source) {
    for (const key of parents(atom,mode)) if (dest.has(key)) continue outer;
    count++;
    if (samples.length<limit) samples.push(label(atom));
  }
  return {count,samples};
}
let db;
function search(keys,min,mode) {
  const target=new Set(), counts=new Map();
  for (const k of keys) {
    if (!db.groups.has(k)) throw Error('找不到分类 '+k);
    for (const atom of db.groups.get(k)) target.add(atom);
  }
  if (!target.size) throw Error('请填写有效的分类名');
  for (const atom of target) {
    // Exact entries precede suffixes, nearest first. Count each candidate once per atom.
    const seen=new Set();
    for (const parent of parents(atom,mode)) {
      for (const name of db.index.get(parent)||[]) {
        if (seen.has(name)) continue;
        seen.add(name);
        if (!counts.has(name)) counts.set(name,{count:0,indirect:{count:0,samples:[]}});
        const hit=counts.get(name);
        hit.count++;
        if (parent!==atom) {
          hit.indirect.count++;
          if (hit.indirect.samples.length<5) hit.indirect.samples.push([label(atom),label(parent)]);
        }
      }
    }
  }
  const rows=[];
  for (const [name,{count,indirect}] of counts) {
    if (keys.includes(name) || 100*count<min*target.size) continue;
    const group=db.groups.get(name);
    const extra=gap(group,target,mode);
    const missing=count===target.size ? {count:0,samples:[]} : gap(target,group,mode);
    rows.push({name,count,indirect,extra,missing});
  }
  rows.sort((a,b)=>b.count-a.count || a.extra.count-b.extra.count || a.name.localeCompare(b.name));
  return {rows,size:target.size,keys};
}
// A domain query keeps all matching expressions, including overlapping suffixes.
function reverse(host) {
  const hits=new Map();
  function record(atom) {
    for (const name of db.index.get(atom)||[]) {
      if (!hits.has(name)) hits.set(name,[]);
      hits.get(name).push(atom);
    }
  }
  for (const key of parents('3'+host)) record(key);
  let skipped=0;
  for (const atom of db.index.keys()) {
    if (atom[0]==='0' && host.includes(atom.slice(1))) record(atom);
    if (atom[0]==='1') {
      const rx=atom.slice(1);
      try {
        const ignoreCase=rx.startsWith('(?i)');
        if (new RegExp(ignoreCase?rx.slice(4):rx,ignoreCase?'i':'').test(host)) record(atom);
      } catch { skipped++; }
    }
  }
  return {host,skipped,hits:[...hits].map(([name,atoms])=>({name,atoms,size:db.groups.get(name).size}))
    .sort((a,b)=>a.size-b.size||a.name.localeCompare(b.name))};
}
function expand(name,term) {
  const items=db.groups.get(name);
  if (!items) throw Error('找不到分类 '+name);
  const atoms=[];
  for (const atom of items) if (!term || atom.slice(1).toLowerCase().includes(term)) atoms.push(atom);
  return {name,total:items.size,atoms};
}
async function load(source) {
  let buffer;
  if (source instanceof Blob) buffer=await source.arrayBuffer();
  else {
    const url=new URL(source ?? 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/release/geosite.dat');
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password)
      throw Error('请使用不含用户名和密码的 HTTP 或 HTTPS 地址');
    const response=await fetch(url,
      {credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)}).catch(err=>{
        throw Error(err.name==='TimeoutError'?'下载超时':'无法读取，请检查网络、链接及跨域权限');
      });
    if (!response.ok) throw Error('HTTP '+response.status);
    buffer=await response.arrayBuffer();
  }
  let next;
  try { next=parse(new Uint8Array(buffer)); }
  catch { throw Error('无法解析，请确认文件是有效的 GeoSite.dat'); }
  const hash=self.crypto.subtle ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('') : '';
  db=next;
  return {names:[...db.groups.keys()].sort(),hash};
}
onmessage=async ({data})=>{
  const {id,action}=data;
  try {
    let result;
    if (action==='load') result=await load(data.source);
    if (action==='domain') result=reverse(data.host);
    if (action==='tree') result=expand(data.name,data.term);
    if (action==='parents') result=search(data.keys,data.min,data.mode);
    postMessage({id,result});
  } catch (err) { postMessage({id,error:err.message}); }
};
