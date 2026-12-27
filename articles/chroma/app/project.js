// .chroma v1: ASCII signature, little-endian header size, UTF-8 JSON,
// deduplicated Float32 LUTs, then the unmodified source photo.
const signature='CHROMA01';
let sourceFile=null;
async function saveProject(){
 if(!sourceImage||pending||adjusting||stroke||drag)return;
 try{
   const tables=[],blocks=[],refs=new Map();
   function pack(state){
     const lut=state.cube;
     if(lut&&!refs.has(lut)){
       const {size,name,min,step,values}=lut;
       refs.set(lut,tables.length);
       tables.push({size,name,min,step});blocks.push(values)
     }
     return {points:state.points,sel:state.sel,table:lut?refs.get(lut):null}
   }
   const name=filename,src=sourceFile;
   const meta={name,demo:!$('look').hidden,file:src?.name||'manarola.jpg',mime:src?.type||'image/jpeg',
     current:pack(snapshot()),past:historyList.map(pack),future:future.map(pack),tables,mode,zoom,
     pan:[panX/viewport.clientWidth,panY/viewport.clientHeight]};
   const header=new TextEncoder().encode(JSON.stringify(meta)),length=new DataView(new ArrayBuffer(4));
   length.setUint32(0,header.length,true);
   const photoBlob=src||await (await fetch(sourceImage.src)).blob();
   download(new Blob([signature,length.buffer,header,...blocks,photoBlob],{type:'application/octet-stream'}),name+'.chroma');
   notice((isEnglish?'Project saved with the original photo and edit history':'工程已保存，内含原始照片和编辑历史'))
 }catch(err){console.warn(err);notice((isEnglish?'Could not save project':'工程保存失败'))}
}
async function readProject(file){
 function requireValid(ok){if(!ok)throw Error((isEnglish?'Invalid or unsupported project':'工程文件无效或版本不支持'))}
 const prefix=new DataView(await file.slice(0,12).arrayBuffer());
 requireValid(prefix.byteLength===12&&new TextDecoder().decode(prefix.buffer.slice(0,8))===signature);
 const length=prefix.getUint32(8,true);
 requireValid(length>0&&length<=4*1024*1024&&length+12<file.size);
 let offset=12+length;
 const m=JSON.parse(await file.slice(12,offset).text());
 const nums=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
 requireValid(m&&typeof m.file==='string'&&typeof m.name==='string'&&typeof m.mime==='string'&&typeof m.demo==='boolean');
 requireValid([0,2].includes(m.mode)&&nums(m.pan,2)&&Number.isFinite(m.zoom)&&m.zoom>0&&m.zoom<=100000);
 requireValid(Array.isArray(m.tables)&&m.tables.length<=61&&Array.isArray(m.past)&&Array.isArray(m.future)&&m.past.length+m.future.length<=60);
 const tables=[];
 for(const {size,name,min,step} of m.tables){
   requireValid(typeof name==='string'&&Number.isInteger(size)&&size>=2&&size<=128&&nums(min,3)&&nums(step,3)&&step.every(n=>n>0));
   const end=offset+size**3*12;
   requireValid(end<file.size);
   const values=new Float32Array(await file.slice(offset,end).arrayBuffer());
   requireValid(values.every(Number.isFinite));
   tables.push({size,name,min,step,values});offset=end
 }
 function unpack({points,sel,table}){
   requireValid(Array.isArray(points)&&points.length<=10&&Number.isInteger(sel)&&sel>=-1&&sel<points.length);
   requireValid(table===null||(Number.isInteger(table)&&table>=0&&table<tables.length));
   for(const p of points){
     requireValid(p&&typeof p.lock==='boolean'&&['x','y','l','u','v','light','r','lr','balance'].every(k=>Number.isFinite(p[k])&&Math.abs(p[k])<=2));
     requireValid(p.l>=0&&p.l<=1&&p.r>=.05&&p.r<=1&&p.lr>=.05&&p.lr<=1&&p.balance>=0&&p.balance<=1);
     requireValid(['delta','angle'].every(k=>!(k in p)||(Number.isFinite(p[k])&&Math.abs(p[k])<1e6)));
     requireValid(!('anchor' in p)||(nums(p.anchor,2)&&p.anchor.every(v=>v>=0&&v<=1)))
   }
   return {points,sel,cube:table===null?null:tables[table]}
 }
 const state=unpack(m.current),past=m.past.map(unpack),next=m.future.map(unpack);
 const src=new File([file.slice(offset)],m.file,{type:m.mime});
 const img=await readPhoto(src);
 return {m,src,img,state,past,next}
}
$('saveProject').onclick=saveProject;
$('openProject').onclick=()=>$('projectFile').click();
$('projectFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 notice((isEnglish?'Opening project…':'正在打开工程…'),true);
 const lock=$('projectBusy');lock.oncancel=e=>e.preventDefault();lock.showModal();
 try{
   const {m,src,img,state,past,next}=await readProject(file);
   cube=state.cube;sourceFile=src;hover=-1;probe=null;
   usePhoto(img,m.demo,m.name);
   points=state.points;sel=state.sel;historyList=past;future=next;
   setMode(points[sel]?m.mode:2);
   zoom=m.zoom;panX=m.pan[0]*viewport.clientWidth;panY=m.pan[1]*viewport.clientHeight;
   setView();refresh();notice((isEnglish?'Project restored · ':'已恢复工程 · ')+points.length+(isEnglish?(points.length===1?' point':' points'):' 个控制点'))
 }catch(err){console.warn(err);notice((isEnglish?'Could not open project. Check the file and version.':'无法打开工程，请检查文件和版本'))}
 finally{lock.close()}
};
