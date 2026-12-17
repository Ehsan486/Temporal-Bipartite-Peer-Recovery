'use strict';
// node AnalyzeIdentity.cjs IdentityRecovery.cjs path_to_run [optional comparison directory]
// Excludes warmups. The date is the unit of paired timing comparisons.
function summarize(source,protocol,summary,raw,hash,offline=false) {
 const verify=(ok,s='validation failed')=>{if(!ok)throw Error(s)};
 const W=JSON.parse(source.split('\n').find(x=>x.startsWith('const weights=')).slice(14).trim().replace(/;$/,''));
 const sum=(v,f=x=>x)=>v.reduce((s,x)=>s+f(x),0),mean=(v,f=x=>x)=>sum(v,f)/v.length;
 const q=(v,f,p=.5)=>{let w=v.map(f).sort((a,b)=>a-b),i=(w.length-1)*p,k=Math.floor(i);return w[k]+(i-k)*(w[Math.ceil(i)]-w[k])};
 const p95=(v,f)=>v.map(f).sort((a,b)=>a-b)[Math.ceil(v.length*.95)-1];
 const idx=(n)=>Array.from({length:n},(_,i)=>i);
 if(!offline)verify(hash(source)===protocol.fileHash&&hash(raw)===summary.episodeHash,'file digest');
 if(!offline)verify(JSON.stringify(protocol)===JSON.stringify(summary.header)&&!protocol.smoke);
 const v=raw.trimEnd().split('\n').map(JSON.parse),d=v.filter(x=>x.profiles),l=v.filter(x=>x.resources);
 verify(d.length===96&&(offline?v.length===96:v.length===108&&l.length===12&&summary.timed===1920&&summary.n===1553970));
 verify(new Set(d.map(x=>x.network+':'+x.t)).size===96);
 const str=v=>/^[0-9a-f]{64}$/.test(v);
 let entries=[],measures=[],blocks=[],csv=['network,date,head,method,recipients,original,oneOnly,refined,rawRowsOneOnly,rawRowsRefined,solvedBeforeSubtraction,localOne,localRanges,localPooled,decisionSHA256'];
 for(let w of W) for(let t=11;t<=22;t++){
  const u=d.find(x=>x.network===w.name&&x.t===t),p=u.profiles;
  verify(u.n>0&&p.returning<=u.n&&p.one+p.range+p.pooled+p.unknown===p.returning&&str(p.profileDigest));
  verify(sum(Object.values(p.histogram))===p.returning&&sum(Object.entries(p.histogram),([k,n])=>+k*n)===p.bits);
  verify(p.range+p.one===+(p.histogram['0']||0)&&u.rows.length===20&&u.outcomes.length===10);
  if(w.name==='mooc')verify(p.unknown===0&&u.h===1);
  for(let a of idx(10)) for(let s of [0,1]){
   let x=u.rows.find(x=>x.s===s&&x.a===a),prior=w.expected[t-11][a][s],ref=w.extra[t-11][a];
   let y=ref[2*s],oldEvents=ref[2*s+1];
   verify(x.digest===u.outcomes[a]&&str(x.digest)&&x.wanted===prior[0]&&x.resolved===prior[2]);
   verify(y===x.wanted-x.one&&oldEvents===prior[1]-x.one&&y===x.reads+x.rangeHits+x.pooled&&x.events<=oldEvents);
   verify(x.events>=x.reads&&x.reads>=0&&x.one<=p.one&&x.rangeHits<=p.range&&x.pooled<=p.pooled);
   if(w.name==='mooc')verify(!x.reads&&!x.events);
   entries.push({...x,name:w.name,t,n:u.n,y,oldEvents});
   csv.push([w.name,t,a,s?'Selective':'Direct',u.n,x.wanted,y,x.reads,oldEvents,x.events,x.resolved,x.one,x.rangeHits,x.pooled,x.digest].join(','))
  }
 }
 const valid=entries.filter(x=>x.s===0);verify(sum(valid,x=>x.n)===1553970&&sum(valid,x=>x.wanted)===946100);
 verify(sum(entries.filter(x=>x.s),x=>x.wanted)===837053);
 function tally(v){
  const old=v.filter(x=>x.t>=17),caps={};
  for(let cap of [0,250,500])caps[cap]=['wanted','y','reads'].map(k=>{let fit=old.filter(x=>x[k]<=cap);return [fit.length,sum(fit,x=>x.n)]});
  return {batches:v.length,original:sum(v,x=>x.wanted),oneOnly:sum(v,x=>x.y),refined:sum(v,x=>x.reads),fromRanges:sum(v,x=>x.rangeHits),fromPooled:sum(v,x=>x.pooled),rawOneOnly:sum(v,x=>x.oldEvents),rawRefined:sum(v,x=>x.events),zero:['wanted','y','reads'].map(k=>sum(v,x=>+(x[k]===0))),caps}
 }
 let panels={};
 for(let network of [...W.map(x=>x.name),'all','exceptMOOC']){
  const test=n=>network==='all'||(network==='exceptMOOC'?n!=='mooc':n===network),e=entries.filter(x=>test(x.name)),z=d.filter(x=>test(x.network));
  const fields=['returning','one','range','pooled','unknown','oldBins','oldDegree','agePair','bits','compactBytes'];
  panels[network]={users:sum(z,x=>x.n),...Object.fromEntries(fields.map(k=>[k,sum(z,x=>x.profiles[k])])),maxSet:Math.max(...z.map(x=>x.profiles.largest)),D:tally(e.filter(x=>!x.s)),S:tally(e.filter(x=>x.s))}
 }
 if(offline)return {out:{program:hash(source),records:hash(raw),panels,replay:sum(entries,x=>x.n)},csv:csv.join('\n')+'\n'};
 const names=protocol.modes;verify(names.join(',')==='D1,DC,D2,S2'&&new Set(l.map(u=>u.t)).size===12);
 for(let u of l){
  let ref=d.find(x=>x.network==='mooc'&&x.t===u.t);
  verify(u.network==='mooc'&&u.n===ref.n&&u.rows.length===160&&u.resources.length===16&&u.warm.length===12&&u.fault.consumed===Math.floor(u.fault.size/2)&&u.errors.length===10);
  for(let b of u.resources){
   const rows=u.rows.filter(r=>r.position===b.position);
   verify(rows.length===10&&new Set(rows.map(x=>x.a)).size===10);
   let rev=u.resources.find(z=>z.position===15-b.position);
   verify(rev.pass!==b.pass&&rev.cell===b.cell&&rev.i===b.i);
   for(let x of rows){
    const r=ref.rows.find(y=>y.a===x.a&&y.s===+(b.i===3)),earlier=W.find(w=>w.name==='mooc').extra[u.t-11][x.a];
    verify(x.i===b.i&&x.pass===b.pass&&x.cell===b.cell&&x.delay===20*b.cell&&x.ms>0&&x.digest===r.digest&&x.reason==='ECONNREFUSED'&&!x.deferred);
    verify(x.calls===+(x.i<2)&&x.reads===(x.i<2?earlier[0]:0)&&x.events===(x.i<2?earlier[1]:0)&&x.wanted===r.wanted&&x.resolved===r.resolved&&(x.bytes>0)===(x.i<2));
    measures.push({...x,t:u.t,n:u.n})
   }
   const cpu=w=>sum(w,x=>x.user+x.system),rss=w=>sum(w,x=>x.rss)/1048576;
   verify(b.after[1].reads-b.before[1].reads===sum(rows,x=>x.reads)&&b.after[1].calls-b.before[1].calls===sum(rows,x=>x.calls));
   blocks.push({t:u.t,cell:b.cell,i:b.i,pass:b.pass,cpu:(cpu(b.after)-cpu(b.before))/10000,rss:(rss(b.before)+rss(b.after))/2,ms:mean(rows,x=>x.ms)})
  }
 }
 let results=[],paired=[];
 for(let cell of [0,1]){
  let dates={};
  for(let i of idx(4)){
   let v=measures.filter(x=>x.cell===cell&&x.i===i),u=blocks.filter(x=>x.cell===cell&&x.i===i);
   verify(v.length===240&&u.length===24);
   dates[i]=idx(12).map(j=>{let h=u.filter(x=>x.t===j+11);verify(h.length===2&&h[0].pass!==h[1].pass);return mean(h,x=>x.ms)});
   results.push({delay:cell*20,method:names[i],n:v.length,ms:mean(v,x=>x.ms),median:q(v,x=>x.ms),p95:p95(v,x=>x.ms),cpu:mean(u,x=>x.cpu),rss:mean(u,x=>x.rss),meanKiB:mean(v,x=>x.bytes/1024),calls:sum(v,x=>x.calls),timely:sum(v,x=>+(x.ms<=50)),wait:mean(v,x=>x.wait),passes:[0,1].map(k=>mean(u.filter(x=>x.pass===k),x=>x.ms))})
  }
  for(let i of [0,1,3]){
   let dif=dates[i].map((x,j)=>x-dates[2][j]);
   paired.push({delay:20*cell,reference:names[i],minus:'D2',mean:mean(dif),median:q(dif,z=>z),positive:dif.filter(x=>x>0).length,min:Math.min(...dif),max:Math.max(...dif),dateDif:dif})
  }
 }
 const fits=sum(l,x=>x.n)*10,errors=sum(l,x=>sum(x.errors));
 return {out:{program:protocol.fileHash,records:summary.episodeHash,panels,results,paired,mooc:{fits,errors,timed:measures.length,checks:sum(measures,x=>x.n),calls:sum(measures,x=>x.calls),restorationMedian:q(l,x=>x.readyMS),exitMedian:q(l,x=>x.exitMS)},replay:sum(entries,x=>x.n)},csv:csv.join('\n')+'\n'}
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const text=p=>fs.readFileSync(p,'utf8'),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
 function analyze(dir){let read=f=>text(path.join(dir,f));return summarize(text(process.argv[2]),JSON.parse(read('IdentityProtocol.json')),JSON.parse(read('IdentitySummary.json')),read('IdentityPanels.jsonl'),hash)}
 const r=process.argv[3].endsWith('.jsonl')?summarize(text(process.argv[2]),null,null,text(process.argv[3]),hash,true):analyze(process.argv[3]);
 if(process.argv[4]){
  let ref=analyze(process.argv[4]);
  if(ref.csv!==r.csv||JSON.stringify(ref.out.panels)!==JSON.stringify(r.out.panels))throw Error('deterministic replay differs');
  console.error('Deterministic results agree. Timings may differ.');
 }
 if(process.env.IDENTITY_CSV)fs.writeFileSync(process.env.IDENTITY_CSV,r.csv,{flag:'wx'});
 console.log(JSON.stringify(r.out,null,2))
}
