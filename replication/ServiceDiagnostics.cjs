'use strict';
// Node 22+. Usage: node ServiceDiagnostics.cjs RUN_DIRECTORY IdentityReplay.jsonl
// Secondary descriptive analysis. Run AnalyzeIdentity.cjs before using this script.
function diagnostic(raw,old) {
 const ok=(x,msg)=>{if(!x)throw Error(msg)};
 const lines=raw.trimEnd().split('\n'),replay=old.trimEnd().split('\n');
 ok(lines.length===108&&replay.length===96,'archive size');
 const rows=lines.slice(0,96).map(JSON.parse),live=lines.slice(96).map(JSON.parse);
 const matches=replay.filter((x,k)=>x.trimEnd()===lines[k].trimEnd()).length;
 const methods=['D1','DC','D2','S2'],avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
 const med=a=>{let v=a.slice().sort((a,b)=>a-b);return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2};
 const describe=v=>({mean:avg(v),median:med(v),min:Math.min(...v),max:Math.max(...v),positive:v.filter(x=>x>0).length});
 const warm=[],blocks=[],byDate=[];
 const keys=new Set();
 for(const x of live){
  let ref=rows.find(z=>z.t===x.t&&z.network==='mooc');
  ok(ref&&x.network==='mooc'&&x.n===ref.n&&x.t>=11&&x.t<=22,'snapshot');
  const same=y=>y.digest===ref.outcomes[y.a]&&y.reason==='ECONNREFUSED'&&!y.deferred&&y.cap===null&&y.page===null&&y.calls===+(y.i<2);
  ok(x.warm.length===12&&x.warm.every(y=>same(y)&&!y.delay),'warm response');
  ok(x.rows.length===160&&x.rows.every(same)&&x.resources.length===16,'timed response');
  const first=methods.map((name,i)=>x.warm.find(y=>y.i===i));
  ok(first.every(y=>y&&y.a===first[0].a),'first fit');
  warm.push({t:x.t,fit:first[0].a,ms:first.map(y=>y.ms)});
  for(const r of x.resources){
   let v=x.rows.filter(y=>y.position===r.position);
   let id=[x.t,r.i,r.cell,r.pass].join('/');
   ok(!keys.has(id)&&v.length===10&&new Set(v.map(z=>z.a)).size===10&&v.every(z=>z.i===r.i&&z.pass===r.pass&&z.delay===20*r.cell),'cell');
   keys.add(id);
   let reverse=x.resources.find(b=>b.position===15-r.position);
   ok(reverse.cell===r.cell&&reverse.i===r.i&&reverse.pass===1-r.pass,'order');
   for(let y of v)if(y.i===0){
    const pair=x.rows.find(b=>b.a===y.a&&b.pass===y.pass&&b.delay===y.delay&&b.i===1);
    ok(y.events===pair.events&&y.reads===pair.reads&&y.bytes>pair.bytes,'raw and triples')
   }
   const cpu=[0,1].map(j=>((r.after[j].user-r.before[j].user)+(r.after[j].system-r.before[j].system))/10000);
   const rss=[0,1].map(j=>(r.before[j].rss+r.after[j].rss)/2097152);
   ok(r.after[1].calls-r.before[1].calls===v.reduce((s,y)=>s+y.calls,0),'counter');
   blocks.push({t:x.t,pass:r.pass,delay:r.cell*20,method:methods[r.i],n:x.n,position:r.position,ms:avg(v.map(y=>y.ms)),cpuPredict:cpu[0],cpuHistory:cpu[1],rssPredict:rss[0],rssHistory:rss[1],cpu:cpu[0]+cpu[1],rss:rss[0]+rss[1],KiB:avg(v.map(y=>y.bytes/1024)),calls:v.reduce((s,y)=>s+y.calls,0),late:v.filter(y=>y.ms>50).length});
  }
  for(const delay of [0,20]){
   let entry={t:x.t,n:x.n,delay};
   for(const method of methods){
    const v=blocks.filter(y=>y.t===x.t&&y.method===method&&y.delay===delay);
    ok(v.length===2,'pass count');
    entry[method]=Object.fromEntries(['ms','cpu','rss'].map(k=>[k,avg(v.map(x=>x[k]))]))
   }
   byDate.push(entry)
  }
 }
 ok(keys.size===192,'missing blocks');
 const comparisons=[];
 for(const delay of [0,20])for(const ref of ['D1','DC','S2']){
  const v=byDate.filter(x=>x.delay===delay),diff=k=>v.map(x=>x[ref][k]-x.D2[k]);
  let omitted=Array.from({length:10},(_,i)=>avg(diff('ms').filter((_,j)=>j<i||j>=i+3)));
  comparisons.push({delay,reference:ref,minus:'D2',ms:describe(diff('ms')),cpu:describe(diff('cpu')),rss:describe(diff('rss')),meanWithout3:[Math.min(...omitted),Math.max(...omitted)],byPass:[0,1].map(pass=>{
   let subset=blocks.filter(x=>x.pass===pass&&x.delay===delay),mean=name=>avg(subset.filter(x=>x.method===name).map(x=>x.ms));return mean(ref)-mean('D2')
  })});
 }
 let first=methods.map((name,i)=>{let v=warm.map(x=>x.ms[i]);return {method:name,...describe(v),timely:v.filter(x=>x<=50).length}});
 const processTimes=Object.fromEntries(['exitMS','heldMS','readyMS','firstFreshMS'].map(k=>[k,describe(live.map(x=>x[k]))]));
 const incrementalWait=['D1','DC','S2'].map(ref=>({ref,differenceInDifferences:describe(live.map(x=>{
  const gap=delay=>{let a=byDate.find(z=>z.delay===delay&&z.t===x.t);return a[ref].ms-a.D2.ms};return gap(20)-gap(0)
 }))}));
 return {sameReplayLines:matches,first,processTimes,comparisons,incrementalWait,warm,byDate,blocks}
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 const out=diagnostic(fs.readFileSync(path.join(process.argv[2],'IdentityPanels.jsonl'),'utf8'),fs.readFileSync(process.argv[3],'utf8'));
 if(process.env.SERVICE_CSV){
  const keys=Object.keys(out.blocks[0]);
  fs.writeFileSync(process.env.SERVICE_CSV,[keys.join(','),...out.blocks.map(x=>keys.map(k=>x[k]).join(','))].join('\n')+'\n',{flag:'wx'})
 }
 console.log(JSON.stringify(out,null,2))
}
