'use strict';
// node CheckIdentity.cjs IdentityRecovery.cjs
// Direct enumeration independent of the service graph builder. No event files required.
const verify=(ok,s='identity check failed')=>{if(!ok)throw Error(s)};
function checkMOOC(fit){
 let smallest=Infinity,maxErr=0,histograms=0,collision=0,worst=null,minGap=Infinity;
 const avg=fit.avg[9],inv=fit.inv[9];
 for(let d=1;d<=97;d++){
  let v=[],lo=[],hi=[];
  let u=Math.log1p(1)/d,w=Math.log1p(2)/d;
  // Any nonzero last term is u or w. Binary64 addition is monotone.
  // Age zero contributes zero in any position. Standardization is monotone.
  for(let x=0;x<=d;x++){
   lo[x]=[];hi[x]=[];
   for(let y=0;y<=d-x;y++){
    let exact=(x*Math.log(2)+y*Math.log(3))/d;histograms++;
    lo[x][y]=x+y===0?0:Math.min(x?lo[x-1][y]+u:Infinity,y?lo[x][y-1]+w:Infinity);
    hi[x][y]=x+y===0?0:Math.max(x?hi[x-1][y]+u:-Infinity,y?hi[x][y-1]+w:-Infinity);
    const invert=z=>((z-avg)*inv)/inv+avg;
    const low=invert(lo[x][y]),high=invert(hi[x][y]);
    v.push({x,y,exact,low,high});
    maxErr=Math.max(maxErr,Math.abs(low-exact),Math.abs(high-exact))
   }
  }
  v.sort((a,b)=>a.exact-b.exact);
  for(let j=1;j<v.length;j++){
   let a=v[j-1],b=v[j],gap=b.exact-a.exact;
   if(b.low<=a.high)collision++;
   minGap=Math.min(minGap,b.low-a.high);
   if(gap<smallest){smallest=gap;worst={d,a,b}}
  }
 }
 if(collision||2*maxErr>=smallest)throw Error('unresolved case');
 return {degreeLimit:97,histograms,smallest,maxErr,collision,minGap,worst}
}

function candidates(o,r,d,w,a,M,h,b,s){
 const triples=[];
 for(let j=Math.max(1,b,d-r);j<=Math.min(o,b+s);j++)
  for(let t=Math.max(1,w-Math.min(r,h-a));t<=Math.min(o,w-1,M-h+1);t++)
   for(let Y=t===1?M:h;Y<=M-t+1;Y++)triples.push([j,Y,t].join(','));
 return triples
}
function enumerate(h,D,N){
 const groups=new Map();let histories=0,augmented=0;
 for(let d=1;d<=D;d++){
  const ages=[],items=[];
  function visit(lo){
   if(ages.length>=d&&ages[0]<h&&ages.at(-1)>=h&&new Set(items).size===d){
    histories++;
    const r=ages.findIndex(k=>k>=h),old=ages.slice(r),past=new Set(items.slice(r));
    const z=[past.size,old[0],new Set(old).size].join(',');
    for(let s=0;s<=d;s++){
     let b=0;for(let i=s;i<d;i++)if(past.has(i))b++;
     const key=[old.length,r,d,new Set(ages).size,ages[0],old.at(-1),h,b,s].join(',');
     if(!groups.has(key))groups.set(key,new Set());
     groups.get(key).add(z);augmented++
    }
   }
   if(ages.length<N)for(let j=lo;j<3*h*d;j++){
    ages.push(Math.floor(j/d));items.push(j%d);visit(j);ages.pop();items.pop()
   }
  }
  visit(0)
 }
 let profiles=0,unique=0,max=0;
 for(let [key,found] of groups){
  const predicted=candidates(...key.split(',').map(Number));
  verify(predicted.length===found.size&&predicted.every(x=>found.has(x)),key);
  profiles+=found.size;unique+=+(found.size===1);max=Math.max(max,found.size)
 }
 return {h,D,N,histories,augmented,groups:groups.size,profiles,unique,max}
}
function collisionChecks(H){
 // Compare transformed pooled features by integer products, using BigInt.
 const min=v=>Math.min(...v),max=v=>Math.max(...v);
 const count=(v,test)=>v.filter(test).length,logprod=v=>v.reduce((x,y)=>x*BigInt(1+y),1n).toString();
 const overlap=(v,h)=>v.map(e=>e.filter(x=>x>=h)).filter(e=>e.length);
 const profile=(v,h,short=x=>x<h/4)=>{let all=v.flat();return [min(all),max(all),v.length,all.length,new Set(all).size,count(all,x=>x<h),count(all,short),all.length-v.length]};
 function world(h,M,X,Y,short){
   const present=[[M],...X],old=overlap(present,h),hidden=overlap([[M],...Y],h);
   const here=profile(old,h),there=profile(hidden,h);
   const edge=[min,max,e=>e.length,e=>count(e,x=>x<h),e=>count(e,short)].map(f=>logprod(present.map(e=>f(e))));
   // Popularity entries are fixed. The sole shared item has two members with one old event each.
   const B=here.map((x,i)=>(1+x)*(1+there[i]));
   return {seen:JSON.stringify([profile(present,h,short),edge,B,Math.max(here[3],there[3])]),peer:there}
 }
 let positive=0,excluded=0,pairs=0;
 for(let h=1;h<=H;h++)for(let M=h;M<3*h;M++){
  let p=2,q;
  if(h===1){positive++;continue}
  const m=M===h?h+1:(h+1)%2===0?h+1:h+2;
  while(p*p<=m&&m%p)p++;
  if(p*p>m){verify(M===h);positive++;continue}
  q=m/p;const z=m-1;verify(p<=h&&q<=h&&h<=z&&z<=M);
  let X=[[q-1,z],[p-1,p-1,z],[0]],Y=[[q-1],[p-1,p-1],[0,z,z]];
  for(let short of [x=>x<h/4,x=>x+1<=h/4]){
   let a=world(h,M,X,Y,short),b=world(h,M,Y,X,short);
   verify(a.seen===b.seen&&a.peer[2]===2&&b.peer[2]===3);pairs++
  }
  excluded++
 }
 return {H,positive,excluded,pairs}
}
function runChecks(source){
 const w=JSON.parse(source.split('\n').find(x=>x.startsWith('const weights=')).slice(14).trim().replace(/;$/,''));
 const small=[[1,3,6],[2,3,6],[3,2,6],[4,2,5],[5,2,4]].map(z=>enumerate(...z));
 const totals=Object.fromEntries(['histories','augmented','groups','profiles','unique'].map(k=>[k,small.reduce((a,x)=>a+x[k],0)]));
 return {small,totals,collisions:collisionChecks(84),rounding:checkMOOC(w.find(x=>x.name==='mooc').fit)}
}
if(require.main===module)console.log(JSON.stringify(runChecks(require('node:fs').readFileSync(process.argv[2]||'IdentityRecovery.cjs','utf8')),null,2));
