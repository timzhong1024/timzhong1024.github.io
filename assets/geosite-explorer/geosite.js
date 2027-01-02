// UI-independent browser API. Keep database.js beside this module.
// const geo = new GeoSite(); await geo.load(file); await geo.lookup('apps.apple.com');
export const kinds = ['DOMAIN-KEYWORD','DOMAIN-REGEX','DOMAIN-SUFFIX','DOMAIN'];

export function hostname(input) {
  const raw=input.trim();
  try {
    const url=new URL(/^[a-z]+:\/\//i.test(raw)?raw:'https://'+raw);
    const host=url.hostname.toLowerCase().replace(/\.$/,'');
    if (!host || host.length>253 || host.includes(':') || /^\d+(\.\d+){3}$/.test(host) ||
        host.split('.').some(x=>!x || x.length>63)) throw Error();
    return host;
  } catch { throw Error('请输入有效的域名或网址。'); }
}

// Atoms have a one-character type prefix, followed by the original expression.
// Partition a single suffix level so large groups can be expanded lazily.
export function suffixLevel(atoms,suffix='') {
  const groups=new Map(), own=[];
  for (const atom of atoms) {
    const v=atom.slice(1);
    if (v===suffix && atom[0]>='2') { own.push(atom); continue; }
    const end=suffix?v.length-suffix.length-1:v.length;
    const name=atom[0]<'2'?kinds[atom[0]]:v.slice(v.lastIndexOf('.',end-1)+1);
    if (!groups.has(name)) groups.set(name,[]);
    groups.get(name).push(atom);
  }
  const entries=[...groups].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
  return {own,entries};
}

export class GeoSite {
  #worker=new Worker(new URL('./database.js',import.meta.url));
  #tasks=new Map();
  #id=0;
  #loading=null;
  #closed=false;
  metadata=null;
  constructor() {
    this.#worker.onmessage=({data:{id,error,result}})=>{
      const task=this.#tasks.get(id);
      this.#tasks.delete(id);
      if (error) task.reject(Error(error));
      else task.resolve(result);
    };
    this.#worker.onerror=()=>this.close();
  }
  #send(action,args) {
    if (this.#closed) return Promise.reject(Error('数据库已关闭，请重新加载页面。'));
    const id=++this.#id;
    return new Promise((resolve,reject)=>{
      this.#tasks.set(id,{resolve,reject});
      this.#worker.postMessage({action,id,...args});
    });
  }
  // Pass a local File or URL string. Omit both to fetch MetaCubeX.
  load(source) {
    if (this.#loading) return this.#loading;
    this.#loading=this.#send('load',{source})
      .then(data=>this.metadata=data)
      .finally(()=>{this.#loading=null;});
    return this.#loading;
  }
  async #query(action,args) {
    if (this.#loading) await this.#loading;
    if (!this.metadata) throw Error('请先加载 GeoSite 数据库。');
    return this.#send(action,args);
  }
  lookup(input) { return this.#query('domain',{host:hostname(input)}); }
  expand(name,term='') {
    return this.#query('tree',{name:name.trim().toLowerCase(),term:term.trim().toLowerCase()});
  }
  parents(keys,min=100,mode='semantic') {
    if (!['semantic','exact'].includes(mode)) throw Error('未知的覆盖模式');
    const unique=[...new Set(keys.map(k=>k.trim().toLowerCase()).filter(Boolean))];
    if (!unique.length || !(min>0 && min<=100)) throw Error('请选择分类，并设置 0 至 100 之间的覆盖率。');
    return this.#query('parents',{keys:unique,min:Number(min),mode});
  }
  close() {
    this.#closed=true;
    this.#worker.terminate();
    for (const task of this.#tasks.values()) task.reject(Error('数据库已关闭。'));
    this.#tasks.clear();
  }
}
