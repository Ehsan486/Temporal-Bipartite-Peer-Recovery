// Release 2. Reproduce with Node.js 22 or later. No external packages.
// node RecoveryStudy.cjs --audit
// node RecoveryStudy.cjs --fetch --refit
// node RecoveryStudy.cjs --offline movies --time
// See Section S8 in RecoverySupplement.tex for output fields and limitations.
"use strict";

const assert=(ok,s="invalid input")=>{if(!ok)throw Error(s)};
const range=n=>Array.from({length:n},(_,i)=>i), sum=a=>a.reduce((a,b)=>a+b,0), mean=a=>sum(a)/a.length;
function rng(seed){
 let s=seed|0;
 return function(){s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296};
}
function shuffle(a,r){for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
const ratios=[0,.25,.5,.75,.90,1], dates=range(12);
const loss=(y,z)=>Math.max(0,z)-y*z+Math.log1p(Math.exp(-Math.abs(z)));
function quant(v,p){let a=Array.from(v).sort((a,b)=>a-b),x=(a.length-1)*p,i=Math.floor(x);return a[i]+(x-i)*(a[Math.ceil(x)]-a[i])}
function ci(v){return [quant(v,.025),quant(v,.975)]}

const meta={"myket":[7,196,40342,14875,69935,69888,6696022],"mooc":[1,29,9281,2094,12449,12446,1474995],"math":[84,"2016-03-01",8930,2107,11625,10534,716915],"tafeng":[4,"2001-02-28",24655,5716,45844,45568,4428682],"retail":[14,"2011-11-30",3545,1130,7256,7251,13190552],"instruments":[56,"2014-07-01",746,247,2917,2708,18070],"last":[2,24134,1844,702,4483,3991,2534320],"movies":[8,"1998-04-21",613,165,888,888,4393549]},sources={"myket":["erfanloghmani/myket-android-application-market-dataset","data_int_index/myket.csv","9c7d236982e107b87ee252b13e4ecec61d7ed562","1d71af9b12da24e1444a9351153765533c2b65ed",694122],"tafeng":["alexeyromanov-hse/time_aware_item_weighting","notebooks/data/ta_feng.txt","23aa0b4aa1f92eccdf9144808aae68a7bcf1b9c1","99362862f82137edb30bf6ed4e46537bfb326f6b",817741],"mooc":["techristosP/neo4j-project","act-mooc/mooc_actions.tsv","357da3da8cab2fde4d035916febf73055225562a","4fc24043ba04e675c4b5f4875fadb66440063745",411750],"math":["SteveHuntsman/PathHomologyDataAndScripts","sx-mathoverflow-a2q.txt","fcd9027ba2a673ff1fecb0d80a858364b1b7e89d","c0ae4cf558952c08972282d4485982c502ad7019",107581],"last":["qcymkxyc/RecSys","data/lastfm-2k/user_taggedartists-timestamps.dat","cb313bf92f80d3cd7c7bde39b12ab4319ccf61a8","d35eea28213896178d1048f73d845c3f423cfbb7",186480],"movies":["XiuzeZhou/Recommender-Systems","datasets/ml-100k/u.data","70e8be7369976a21adb04cf835603a1c5573a0a8","16ef21ed827cae1a3f71e89e23cffb5a8f44baae",100000],"instruments":["laxmimerit/Amazon-Musical-Reviews-Rating-Dataset","Musical_instruments_reviews.csv","581a6a8e073f61eec7f3044dc0c6174005917a5f","6619ccb08c5fee03522c62078e83e9fc1fb684d5",10262],"retail":["lakshaykumar20054-debug/Power-BI-Ecommerce-Customer-Analytics","data/online_retail.csv","769a9891fe7aa4d2f943fe4f6a9c62976d4d38d8","b9f99e336690e75bacb5bc9321101bf9d83c4c56",541910]};

function loader(name){
 let [h,b]=meta[name];if(typeof b==='string')b=Date.parse(b)/86400000;
 let users=new Map(),items=new Map(),bins=range(25).map(()=>[]),count=0,used=0;
 function add(row){
   let a,time,user,item;
   if(name==='instruments'){
      if(row.startsWith('reviewerID,'))return;
      let m=row.match(/^([^,]+),([^,]+),.*?,(\d{9,10}),"\d+ \d+, \d{4}"$/);assert(!!m,'instruments field');
      user=m[1];item=m[2];time=Math.floor(+m[3]/86400);
   }else if(name==='retail'){
      if(row.startsWith('InvoiceNo,'))return;
      a=row.split(',');if(!a.at(-2)||a[0].toUpperCase().startsWith('C')||!(+a.at(-5)>0&&+a.at(-3)>0))return;
      time=Date.parse(a.at(-4).slice(0,10))/86400000;user=+a.at(-2);item=a[1];
   }else if(name==='myket'){
      if(row.startsWith('user_id_map'))return;
      a=row.split(',');user=a[0];item=a[1];time=+a[2]/86400
   }else{
      if(row.startsWith('ACTIONID')||row.startsWith('userID'))return;
      a=row.split(/\s+/);user=a[0];item=a[1];
      if(name==='last'){let d=new Date(+a[3]);time=12*d.getUTCFullYear()+d.getUTCMonth();if(time<2005*12+6||time>=b)return}
      if(name==='mooc'){user=a[1];item=a[2];time=+a[3]/86400}
      if(name==='movies')time=+a[3]/86400;
      if(name==='math'||name==='tafeng')time=+a[2]/86400;
   }
   assert(Number.isFinite(time)&&item!==undefined&&user!==undefined,'invalid event');
   count++;let j=Math.floor((time-b)/h)+25;
   if(j<0||j>=25)return;
   if(!users.has(user))users.set(user,users.size);
   if(!items.has(item))items.set(item,items.size);
   used++;bins[j].push([time-b,users.get(user),items.get(item)])
 }
 function done(){
   bins.forEach(bin=>bin.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]));
   return {name,count,used,users:users.size,items:items.size,h,bins}
 }
 return {add,done}
}
function graph(data,period,drop=false){
 const {h,bins,name}=data,t=-1-h*(23-period),users=new Map,items=new Map,next=new Set;
 function unit(){return {n:0,h:0,s:0,young:999,old:-1}}
 function add(m,a,short){m.n++;m.h+=+(a<h);m.s+=+(short);m.young=Math.min(m.young,a);m.old=Math.max(m.old,a)}
 for(let j=period-1;j<=period+2;j++)for(let [time,id,code] of bins[j]||[]){let day=Math.floor(time),short=(['myket','mooc','math','movies'].includes(name)?time>=t+1-h/4:t-day<h/4);
  let age=t-day;
  if(age>=3*h||(drop&&age===0))continue;
  if(age<0){if(age>=-h)next.add(id);else break;continue}
  if(!users.has(id))users.set(id,{idx:users.size,id,edges:new Map,days:new Set,...unit()});
  if(!items.has(code))items.set(code,{members:[],...unit(),kh:0});
  let u=users.get(id),it=items.get(code);
  if(!u.edges.has(code)){u.edges.set(code,{it,...unit()});it.members.push(u.idx)}
  let e=u.edges.get(code);
  if(age<h&&!e.h)it.kh++;
  u.days.add(day);add(u,age,short);add(it,age,short);add(e,age,short)
 }
 let us=Array.from(users.values()), targets=us.filter(u=>u.h>0);
 for(let u of us){
   u.d=u.edges.size;u.x=[u.young,u.old,u.d,u.n,u.days.size,u.h,u.s,u.n-u.d].map(Math.log1p);
   u.list=Array.from(u.edges.values());u.y=+!next.has(u.id);
   for(let e of u.list){
    let it=e.it,k=it.members.length-1,n=it.n-e.n,h=it.h-e.h,j=it.kh-(e.h>0?1:0),s=it.s-e.s;
    let m=Math.max(+(s>0),j-(h-s)),b=(v,k)=>k*Math.LN2+Math.log1p((v-k)/2);
    e.fixed=[e.young,e.old,e.n,e.h,e.s,n,h,s,k,j].map(Math.log1p);
    e.lo=[Math.log1p(n-k),b(h,j),Math.log1p(s),b(s,m),b(n,k)];
   }
 }
 const byD=us.map(u=>u.idx).sort((a,b)=>us[a].d-us[b].d);
 return {period,t,us,targets,byD};
}
function perm(g,j,kind){
 const n=g.us.length,base=range(n),p=kind===0?base:shuffle(base,rng(512000+g.period*100+j));
 if(kind===2){let copy=p.slice().sort((a,b)=>g.us[a].d-g.us[b].d);
 for(let k=0;k<n;k++)p[g.byD[k]]=copy[k];}
 let inv=new Int32Array(n);p.forEach((v,i)=>{inv[v]=i});
 for(let i=0;i<n;i++)assert(p[inv[i]]===i&&(kind!==2||g.us[p[i]].d===g.us[i].d));
 return {p,inv};
}

function census(data){
 let a=[0,0,0,0,0,0,0,0];
 for(let n=1;n<=22;n++){
   let g=graph(data,n);
   a[n<=8?0:n<=10?1:2]+=g.targets.length;
   if(n>10)for(let u of g.targets){
     let l=u.list.filter(e=>e.it.members.length>1).length;
     a[3]+=+(l>0);a[4]+=l*(l-1)/2;a[5]+=l;a[6]+=u.y;a[7]+=u.d
   }
 }
 assert(meta[data.name].slice(2).every((v,j)=>v===a[j]),'failed cohort counts '+a);
 return a
}


function pooledGraph(g){
 let products=new Map(),xs=g.targets.map(u=>{
   const x=new Float64Array(26);x.set(u.x,0);
   for(let [code,e] of u.edges){
     for(let j=0;j<10;j++)x[j+8]+=e.fixed[j]/u.d;
     if(e.it.members.length===1)continue;
     let p=products.get(code);
     if(!p){
       const members=e.it.members,S=new Float64Array(8);
       for(let id of members){let v=g.us[id].x;for(let j=0;j<8;j++)S[j]+=v[j]}
       p={members,S,rows:[],V:e.it.n,J:e.it.kh,H:e.it.h,L:e.it.s};products.set(code,p)
     }
     const clean=new Float64Array(8),k=p.members.length-1;
     for(let j=0;j<8;j++){clean[j]=(p.S[j]-u.x[j])/k;x[18+j]+=clean[j]/u.d}
     p.rows.push({u,e,code,clean});p.V-=e.n;p.J-=+(e.h>0);p.H-=e.h;p.L-=e.s;
   }
   return {x,y:u.y,d:u.d}
 });
 g.targets.forEach((u,i)=>u.tid=i);
 return {xs,pr:Array.from(products.values())}
}
function score(x,w,dx=null,inv=null,grad=null,y=0){
 let z=w[224],h=grad?new Float64Array(8):null;
 for(let a=0;a<8;a++){
   let b=27*a,v=w[b+26];
   for(let k=0;k<26;k++)v+=w[b+k]*x[k];
   if(dx)for(let k=0;k<8;k++)v+=w[b+18+k]*dx[k]*inv[18+k];
   if(v>0){z+=v*w[216+a];if(h)h[a]=v}
 }
 if(grad){
   let e=1/(1+Math.exp(-z))-y;grad[224]+=e;
   for(let a=0;a<8;a++)if(h[a]>0){
     grad[216+a]+=e*h[a];let b=27*a,c=e*w[216+a];grad[b+26]+=c;
     for(let k=0;k<26;k++)grad[b+k]+=c*x[k]
   }
 }
 return z
}
function scaleInput(rows,{avg,inv}){
 for(let r of rows)for(let j=0;j<26;j++)r.x[j]=(r.x[j]-avg[j])*inv[j]
}
function train(data){
 const rows=[],val=[];
 for(let i=1;i<=10;i++){
   let base=pooledGraph(graph(data,i)).xs;
   for(let row of base)(i<=8?rows:val).push(row)
 }
 let avg=range(26).map(j=>mean(rows.map(r=>r.x[j]))),inv=range(26).map(j=>1/Math.sqrt(Math.max(1e-12,mean(rows.map(r=>(r.x[j]-avg[j])**2)))));
 scaleInput(rows,{avg,inv});scaleInput(val,{avg,inv});
 let models=[11,23,37,41,53,67,79,83,97,101].map(seed=>{
   let rand=rng(seed),w=new Float64Array(225),m=new Float64Array(225),v=new Float64Array(225),grad=new Float64Array(225),order=range(rows.length),best=Infinity,saved,epoch=0,step=0,trace=[];
   for(let j=0;j<224;j++)if(j>=216||j%27!==26)w[j]=(2*rand()-1)*Math.sqrt(6/(j>=216?9:34));
   for(let ep=0;ep<=20;ep++){
     if(ep){
       shuffle(order,rand);
       for(let b=0;b<rows.length;b+=256){
         grad.fill(0);let end=Math.min(b+256,rows.length);
         for(let i=b;i<end;i++){let r=rows[order[i]];score(r.x,w,null,null,grad,r.y)}
         step++;let a=.005*Math.sqrt(1-.999**step)/(1-.9**step);
         for(let k=0;k<w.length;k++){
           let t=grad[k]/(end-b);m[k]=.9*m[k]+.1*t;v[k]=.999*v[k]+.001*t*t;
           w[k]-=a*m[k]/(Math.sqrt(v[k])+1e-8*Math.sqrt(1-.999**step))
         }
       }
     }
     let result=mean(val.map(r=>loss(r.y,score(r.x,w))));trace.push(result);
     if(result<best){best=result;saved=Array.from(w);epoch=ep}
     if(ep-epoch>=5)break
   }
   return {seed,epoch,trace,w:saved}
 });
 return {avg,inv,models}
}


const EPS=1e-8,ln=Math.log1p,clamp=(x,l,r)=>Math.max(l,Math.min(x,r)),zeros=()=>new Float64Array(8);
const methods=['observed','global','direct','pair','pairDirect','withoutV','individual','consensus','joint'];
function bounds(h,D,V,H,L,J,known,continuous=false){
 if(!D)return [zeros(),zeros()];
 const W=known<0?J:known,m=W-J,A=D-J,j=Math.max(+(L>0),J-H+L);
 const b=Math.max(+(H>L),J-L),u=+(A===0&&V>H),c=V-H-A,r=H-J;
 const s=Math.ceil(h/4),middle=continuous?Math.floor(h/4):s;
 const l2=Math.LN2,a=Math.log(1.5),base=D*l2+m*a;
 let low=[known<0?0:(D-W)*ln(h),(A+u)*ln(h)+Math.max(0,b-u)*ln(middle),base,
    base+ln(r/2)+ln(c/(2+Math.max(r,+(m>0)))),base,J*l2+ln(r/2)+m*l2,j*l2+ln((L-j)/2),ln(V-D)];
 let upper=[j*Math.log(s)+(W-j)*Math.log(h)+(D-W)*Math.log(3*h),D*Math.log(3*h),
  Infinity,Infinity,known<0?D*ln(3*h):(D-W)*ln(2*h)+W*ln(3*h),known===0?0:Infinity,known===0?0:Infinity,Infinity];
 return [low,upper]
}
function productView(p,h){
 const N=p.members.length,k=N-1,D=N-p.rows.length;
 const X=zeros();
 for(let r of p.rows)for(let j=0;j<8;j++)X[j]+=r.u.x[j];
 assert(!p.J&&!p.H&&!p.L&&p.V>=D&&(D||!p.V),'trusted counts');
 const [lo,hi]=bounds(h,D,p.V,0,0,0,0);
 let min=zeros(),max=zeros(),noV=zeros();
 for(let j=0;j<8;j++){
   min[j]=X[j]+lo[j];max[j]=X[j]+hi[j];noV[j]=X[j]+(j===3?D*Math.LN2:j===7?0:lo[j]);
   assert(min[j]<=p.S[j]+EPS&&max[j]>=p.S[j]-EPS,'intact out of range');
 }
 return {N,k,D,X,min,max,noV}
}
function makeMessages(p,g,src,pi,type){
 const k=p.members.length-1,all=zeros();
 function get(u){return type===2?g.us[pi.p[u.idx]].x:src[type].get(u.id)||u.x}
 for(let id of p.members){let x=get(g.us[id]);for(let j=0;j<8;j++)all[j]+=x[j]}
 let v=new Float64Array(p.rows.length*8),pos=0;
 for(let {u,code} of p.rows){
   let x=type===2&&pi.inv[u.idx]!==u.idx&&g.us[pi.inv[u.idx]].edges.has(code)?u.x:get(u);
   for(let j=0;j<8;j++)v[pos++]=(all[j]-x[j])/k;
 }
 return v
}

function prepare(n,raw){let o=loader(n);for(let l of raw.trimEnd().split('\n'))if(l.trim())o.add(l.trimEnd());return o.done()}

const sig=z=>1/(1+Math.exp(-z)), keys=['intact','stale','direct','clip','pool','box','caps','order','hybrid','active','midpoint','learned'];
// Each order block has a parent y and children x <= y. For fixed y,
// maximize by putting positive children at min(y,u), the rest at l.
function support(a,l,u){
 function block(p,kids){
   let bottom=l[p],top=u[p];for(let j of kids)bottom=Math.max(bottom,l[j]);
   assert(bottom<=top+EPS,'order');
   function f(y){let t=a[p]*y;for(let j of kids)t+=a[j]*(a[j]>0?Math.min(y,u[j]):l[j]);return t}
   let best=Math.max(f(bottom),f(top));for(let j of kids)if(u[j]>bottom&&u[j]<top)best=Math.max(best,f(u[j]));
   return best
 }
 return block(1,[0])+block(3,[2,4,7])+a[5]*l[5]+a[6]*l[6]
}
function head(fit,m){
 const w=m.w,W=range(8).map(a=>range(8).map(j=>w[27*a+18+j]*fit.inv[18+j]));
 const slopes=[];
 for(let side=0;side<2;side++){
   let values=[0,1];
   for(let a of W){let t=-(a[3]+a[side?7:2])/a[side?2:7];if(t>0&&t<1)values.push(t)}
   for(let t of values)slopes.push(sum(W.map((a,i)=>w[216+i]*Math.max(0,a[3]+a[side?7:2]+t*a[side?2:7]))))
 }
 return {w,W,rays:[Math.min(...slopes),Math.max(...slopes)]}
}
function cert(r,m,fit){
 const {w,W}=m,{lo,hi,cap,x}=r;
 let b=zeros(),L=zeros(),U=zeros(),z=w[224],A=z,B=z,C=z,D=z,E=z,F=z;
 for(let a=0;a<8;a++){
   let p=27*a,bias=w[p+26];for(let j=0;j<18;j++)bias+=w[p+j]*x[j];
   const v=w[216+a],q=W[a];
   for(let j=0;j<8;j++)bias-=q[j]*fit.avg[j+18];
   b[a]=bias;let l=bias,h=bias,c=bias,d=bias;
   for(let j=0;j<8;j++)if(q[j]!==0){
     let t=q[j];l+=t*(t>0?lo[j]:hi[j]);h+=t*(t>0?hi[j]:lo[j]);
     c+=t*(t>0?lo[j]:cap[j]);d+=t*(t>0?cap[j]:lo[j]);
   }
   if(v!==0){
    A+=v*Math.max(0,v>0?l:h);B+=v*Math.max(0,v>0?h:l);
    C+=v*Math.max(0,v>0?c:d);D+=v*Math.max(0,v>0?d:c);
   }
   L[a]=bias-support(q.map(y=>-y),lo,cap);U[a]=bias+support(q,lo,cap);
   E+=v*Math.max(0,v>0?L[a]:U[a]);F+=v*Math.max(0,v>0?U[a]:L[a]);
 }
 function upper(s){
   let c=s*z,q=zeros();
   for(let a=0;a<8;a++){
     let l=L[a],u=U[a],v=s*w[216+a];if(u<=0)continue;
     if(l<0){
       if(v>0){v*=u/(u-l);c-=v*l}
       else if(u<=-l)continue;
     }
     c+=v*b[a];for(let j=0;j<8;j++)q[j]+=v*W[a][j]
   }
   return c+support(q,lo,cap)
 }
 let low=Math.max(A,C,E,-upper(-1)),high=Math.min(B,D,F,upper(1));
 return [[A,B],[C,D],[low,high]].map(([l,h])=>[l-1e-9,h+1e-9])
}
function run(data,fit,B=20,from=-2,to=12,trained=null){
 const config=fit.models.map(m=>head(fit,m)),output=[],learn=range(8).map(()=>[0,0]);let theta=trained;
 for(let i=from;i<to;i++){
   if(i===0&&!theta)theta=learn.map(([a,b])=>b?clamp(a/b,0,1):0);
   const t=i+11,g=graph(data,t),{xs,pr}=pooledGraph(g),K=pr.length,count=Math.floor(.1*K);
   const src=[graph(data,t,true),graph(data,t-1)].map(q=>new Map(q.us.map(u=>[u.id,u.x])));
   const maxima=zeros();
   for(let u of g.us)if(!u.h)for(let j of [2,3,7])maxima[j]=Math.max(maxima[j],u.x[j]);
   for(let r of xs){r.lo=zeros();r.hi=zeros();r.cap=zeros();r.hidden=0;r.raw=r.x.slice(18)}
   for(let p of pr){
     const {min,max,k,X,D}=p.info=productView(p,data.h);
     p.cap=Array.from(max,(v,j)=>Number.isFinite(v)?v:X[j]+D*maxima[j]);
     for(let {u} of p.rows){
       let r=xs[u.tid];r.hidden+=D;
       for(let j=0;j<8;j++){
         r.lo[j]+=(min[j]-u.x[j])/k/r.d;r.hi[j]+=(max[j]-u.x[j])/k/r.d;
         r.cap[j]+=(p.cap[j]-u.x[j])/k/r.d
       }
     }
   }
   scaleInput(xs,fit);
   let stats=range(config.length).map(()=>keys.map(()=>[0,0,0,0,0,0,0])),width=config.map(()=>[0,0,0,0,0,0]);
   const faults=range(4).map(()=>({n:0,dirty:0,raw:zeros(),clip:zeros(),direct:zeros(),damage:range(5).map(()=>0),err:range(5).map(()=>0)}));
   let hidden=0;
   for(let r of xs)if(i>=0){
     hidden+=+(r.hidden>0);
     r.ref=config.map(({w},a)=>{
       let z=score(r.x,w),certs=cert(r,config[a],fit);
       certs.forEach(([l,h],b)=>{
         assert(l<=z+EPS&&h>=z-EPS,'outside');width[a][b]+=sig(h)-sig(l);
         width[a][b+3]+=+(l===-Infinity&&h===Infinity)
       });
       for(let s of stats[a])s[1]+=loss(r.y,z)*B;
       let base=[];for(let u=0;u<8;u++){let q=27*u,t=w[q+26];for(let j=0;j<26;j++)t+=w[q+j]*r.x[j];base.push(t)}
       return {z,p:sig(z),certs,base}
     })
   }
   for(let b=0;b<B;b++){
     const order=shuffle(range(K),rng(730001+100*i+b)),pi=perm(g,b,2),delta=new Map();
     for(let l=0;l<count;l++){
       let p=pr[order[l]],type=l%3,v=makeMessages(p,g,src,pi,type);
       const {min,max,k,D,X}=p.info;
       // A fourth challenge adds a fresh item event at the oldest bin for each hidden user.
       let extra=zeros();
       if(i>=0&&D)for(let id of p.members){let u=g.us[id];if(u.h)continue;
         let y=[u.young,3*data.h-1,u.d+1,u.n+1,u.days.size+Number(!u.days.has(g.t-3*data.h+1)),0,0,u.n-u.d];
         for(let j=0;j<8;j++)extra[j]+=(ln(y[j])-u.x[j])/k
       }
       for(let a=0;a<p.rows.length;a++){
         const {u,clean}=p.rows[a];let d=delta.get(u.tid);
         if(!d&&i>=0){d=range(6).map(zeros);delta.set(u.tid,d)}
         let f=faults[type],bad=false,dist=zeros();
         for(let j=0;j<8;j++){
           let raw=v[8*a+j],lo=(min[j]-u.x[j])/k,hi=(max[j]-u.x[j])/k,c=clean[j],clip=clamp(raw,lo,hi);
           let direct=!D||j===5||j===6?lo:raw,act=p.rows.length>1?(X[j]-u.x[j])/(p.rows.length-1):0;
           if(i<0){learn[j][0]+=(act-clip)*(c-clip);learn[j][1]+=(act-clip)**2;continue}
           let mid=(lo+(p.cap[j]-u.x[j])/k)/2;
           const val=[raw,direct,clip,act,mid,clip+theta[j]*(act-clip)];
           for(let m=0;m<6;m++){let e=val[m]-c;d[m][j]+=e/u.d;dist[m]=Math.max(dist[m],Math.abs(e));if(m)f.err[m-1]+=e*e}
           bad=bad||Math.abs(raw-c)>EPS;
           f.raw[j]+=(raw-c)**2;f.clip[j]+=(clip-c)**2;f.direct[j]+=(direct-c)**2;
           let test=c+extra[j];assert(test>=lo-EPS&&test<=hi+EPS,'feasible');
           faults[3].raw[j]+=extra[j]**2;faults[3].clip[j]+=(clamp(test,lo,hi)-c)**2
         }
         if(i>=0){
          f.n++;f.dirty+=+bad;for(let m=0;m<5;m++)f.damage[m]+=+(!bad&&dist[m+1]>EPS);
          faults[3].n++;faults[3].dirty+=+extra.some(v=>Math.abs(v)>EPS)
         }
       }
     }
     if(i<0)continue;
     for(let [id,d] of delta){
       let r=xs[id],pool=zeros();
       for(let j=0;j<8;j++)pool[j]=clamp(r.raw[j]+d[0][j],r.lo[j],r.hi[j])-r.raw[j];
       for(let a=0;a<config.length;a++){
         const {w}=config[a],{p,z,certs}=r.ref[a];
         let base=r.ref[a].base,W=config[a].W;
         const calc=v=>{let q=w[224];for(let u=0;u<8;u++){let h=W[u],t=base[u]+h[0]*v[0]+h[1]*v[1]+h[2]*v[2]+h[3]*v[3]+h[4]*v[4]+h[5]*v[5]+h[6]*v[6]+h[7]*v[7];if(t>0)q+=t*w[216+u]}return q},o=calc(d[0]),c=calc(d[2]);
         const y=[z,o,calc(d[1]),c,calc(pool),...certs.map(([l,h])=>clamp(o,l,h))];
         let [l,h]=certs[2];
         // Reflect in probability space; the feasible projection stops at the proposed probability.
         let p0=sig(o),pc=sig(c),p1=p0;
         if(o<l)p1=clamp(pc,p0,2*sig(l)-p0);
         if(o>h)p1=clamp(pc,2*sig(h)-p0,p0);
         let hybrid=p1===p0?o:p1===pc?c:Math.log(p1)-Math.log1p(-p1);
         y.push(hybrid,calc(d[3]),calc(d[4]),calc(d[5]));
         let old=Math.abs(sig(o)-p);
         for(let m=1;m<keys.length;m++){
           let q=y[m],e=Math.abs(sig(q)-p),s=stats[a][m];s[0]+=e;s[1]+=loss(r.y,q)-loss(r.y,z);
           s[2]+=+(e>old+EPS);s[3]+=+(e<old-EPS);s[4]+=+((q>=0)!==(z>=0));
           s[5]+=+(Math.abs(sig(q)-sig(o))>EPS);s[6]+=+(e>EPS);
           if(m>=5&&m<=8)assert(e<=old+EPS,'output guarantee')
         }
       }
     }
   }
   if(i>=0)output.push({i,n:xs.length,hidden,stats,width,faults:faults.map(f=>({...f,raw:[...f.raw],clip:[...f.clip],direct:[...f.direct]}))})
 }
 return {name:data.name,B,theta,rays:config.map(m=>m.rays),output}
}

const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=__dirname, argv=process.argv.slice(2);
const report=(()=>{

const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>sum(a)/a.length,range=n=>Array.from({length:n},(_,i)=>i);
const names=["myket","mooc","math","tafeng","retail","instruments","last","movies"];
const keys=['intact','stale','direct','clip','pool','box','caps','order','hybrid','active','midpoint','learned'];
function panel(r,nseed=10){
 let O=r.output,B=r.B,N=sum(O.map(x=>x.n)),H=sum(O.map(x=>x.hidden)),S=range(nseed),R=r.rays.slice(0,nseed).filter(([a,b])=>a< -1e-9&&b>1e-9).length;
 const stat=(m,j)=>mean(O.map(o=>mean(S.map(a=>o.stats[a][m][j]))/o.n/B));
 const total=(m,j)=>sum(O.map(o=>sum(S.map(a=>o.stats[a][m][j]))));
 const W=range(6).map(j=>mean(O.map(o=>mean(S.map(a=>o.width[a][j]))/o.n)));
 let base=stat(1,0);
 const measures=keys.map((key,m)=>({key,drift:stat(m,0)*1e6,red:100*(1-stat(m,0)/base),loss:stat(m,1),diff:(stat(m,1)-stat(1,1))*1e6,harm:total(m,2),gain:total(m,3),flip:total(m,4),changed:total(m,5),dirty:total(m,6),win:sum(S.map(a=>+(sum(O.map(o=>(o.stats[a][m][1]-o.stats[a][1][1])/o.n))<0)))}));
 const faults=range(4).map(b=>{
   let X=O.map(o=>o.faults[b]),f={};for(let k of ['n','dirty'])f[k]=sum(X.map(x=>x[k]));
   for(let k of ['raw','direct','clip','damage','err'])f[k]=X[0][k].map((v,j)=>sum(X.map(x=>x[k][j])));
   return f
 });
 let msg=range(5).map(m=>({dam:sum(faults.slice(0,3).map(x=>x.damage[m])),red:100*(1-sum(faults.slice(0,3).map(f=>f.err[m]))/sum(faults.slice(0,3).map(f=>sum(f.raw))))}));
 return {name:r.name,N,H,R,W,measures,faults,msg}
}
function aggregate(p){
 const M=keys.map((key,m)=>{
  let r={key};for(let k of ['drift','red','loss','diff','harm','gain','flip','changed','dirty','win'])r[k]=(['drift','red','loss','diff'].includes(k)?mean:sum)(p.map(x=>x.measures[m][k]));return r
 });
 const F=range(4).map(j=>{let f=p.map(x=>x.faults[j]);return [sum(f.map(x=>x.n)),sum(f.map(x=>x.dirty)),...['direct','clip'].map(k=>mean(f.filter(x=>sum(x.raw)>0).map(x=>100*(1-sum(x[k])/sum(x.raw))))) ]});
 let coord=range(8).map(j=>{let f=p.map(x=>x.faults.slice(0,3));let e=(g,k)=>sum(g.map(x=>x[k][j]));return [mean(f.map(g=>100*e(g,'raw')/sum(g.map(x=>sum(x.raw))))),...['direct','clip'].map(k=>mean(f.filter(g=>e(g,'raw')>1e-16).map(g=>100*(1-e(g,k)/e(g,'raw'))))),f.filter(g=>e(g,'raw')>1e-16).length]});
 const msg=range(5).map(m=>[mean(p.map(x=>x.msg[m].red)),sum(p.map(x=>x.msg[m].dam))]);
 return {M,F,coord,msg,N:sum(p.map(x=>x.N)),H:sum(p.map(x=>x.H)),R:sum(p.map(x=>x.R)),blocked:sum(p.map(x=>x.R*x.H)),W:range(6).map(j=>mean(p.map(x=>x.W[j])))}
}
function sensitivity(rr,L,K=5000){
 let s=728371+L;function next(n){s=(Math.imul(1664525,s)+1013904223)>>>0;return Math.floor(s*n/4294967296)}
 const ids=[3,4,5,7,8,11],out=ids.map(()=>[[],[]]);
 const cube=rr.map(r=>r.output.map(o=>o.stats.map(x=>[x[1][0]/o.n,...ids.flatMap(i=>[x[i][0]/o.n,(x[i][1]-x[1][1])/o.n/r.B])])));
 for(let t=0;t<K;t++){
   let result=new Float64Array(12);
   for(let p of cube){
      let seeds=range(10).map(()=>next(10)),A=new Float64Array(13);
      for(let i=0;i<12;i+=L){let start=next(12);for(let j=0;j<L;j++){
        let date=p[(start+j)%12];
        for(let a of seeds){let v=date[a];for(let k=0;k<13;k++)A[k]+=v[k]}
      }}
      for(let i=0;i<6;i++){result[2*i]+=100*(1-A[1+2*i]/A[0])/cube.length;result[2*i+1]+=1e6*A[2+2*i]/(120*cube.length)}
   }
   for(let i=0;i<12;i++)out[i>>1][i%2].push(result[i])
 }
 return out.map(p=>p.map(v=>{v.sort((a,b)=>a-b);return [.025,.975].map(q=>{let x=q*(K-1),j=Math.floor(x);return v[j]+(x-j)*(v[j+1]-v[j])})}))
}

return {panel,aggregate,sensitivity,names}
})();
async function dataFor(n){
 let [repo,p,ref,sha]=sources[n];let f=path.join(root,'raw',sha),bytes;
 if(fs.existsSync(f)) bytes=fs.readFileSync(f);
 else {
  if(!argv.includes('--fetch'))throw Error('Supply raw/'+sha+' or use --fetch');
  let response=await fetch('https://raw.githubusercontent.com/'+repo+'/'+ref+'/'+p,{redirect:'error'});
  if(!response.ok)throw Error('HTTP '+response.status);
  bytes=Buffer.from(await response.arrayBuffer());
 }
 assert(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===sha,'Git blob differs for '+n);
 if(!fs.existsSync(f)){fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,bytes,{flag:'wx'})}
 const raw=bytes.toString('utf8');assert(raw.trimEnd().split('\n').length===sources[n][4],n+' unexpected line count');return prepare(n,raw)
}
function summarize(rr){
 for(let r of rr){
  assert(r.output.length===12&&r.B===20&&r.rays.length===10);
  for(let o of r.output){
    assert(o.stats.length===10);
    for(let a of o.stats)for(let m of [5,6,7,8])assert(a[m][2]===0,'observed drift failure');
    assert(Math.abs(sum(o.faults[3].clip)-sum(o.faults[3].raw))<1e-6,'feasible');
  }
 }
 let p=rr.map(r=>report.panel(r)),a=report.aggregate(p);
 let result={panels:p,aggregate:a,original:report.aggregate(rr.map(r=>report.panel(r,2))),L3:report.sensitivity(rr,3),L6:report.sensitivity(rr,6)};
 return result;
}

function directions(fit,model){
 const {w,W,rays}=head(fit,model);
 const lines=[[1,0,-1],[0,1,-1],[1,1,-1],...W.map(q=>[q[2],q[7],q[3]])];
 const values=[];
 for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++){
  let [a,b,c]=lines[i],[d,e,f]=lines[j],det=a*e-b*d;if(!det)continue;
  let x=(b*f-c*e)/det,y=(c*d-a*f)/det;
  if(x< -1e-11||y< -1e-11||x>1+1e-11||y>1+1e-11||x+y<1-1e-11)continue;
  values.push(sum(W.map((q,r)=>w[216+r]*Math.max(0,q[2]*x+q[7]*y+q[3]))))
 }
 let triangle=[Math.min(...values),Math.max(...values)];
 assert(triangle[0]<=rays[0]+1e-8&&triangle[1]>=rays[1]-1e-8);
 return {segments:rays,triangle}
}
function slopeReport(records){
 return records.map(r=>({name:r.name,rows:r.fit.models.map(m=>directions(r.fit,m))}))
}


function safe(p,q,[l,h]){l=sig(l);h=sig(h);return p<l?clamp(q,p,2*l-p):p>h?clamp(q,2*h-p,p):p}
function fastScore(r,e,m){
 let z=m.w[224];for(let u=0;u<8;u++){let j=m.W[u],t=r.bias[u]+j[0]*e[0]+j[1]*e[1]+j[2]*e[2]+j[3]*e[3]+j[4]*e[4]+j[5]*e[5]+j[6]*e[6]+j[7]*e[7];if(t>0)z+=t*m.w[216+u]}return z
}
function encoded(r,m,fit){
 const z=score(r.x,m.w),bands=cert(r,m,fit),bias=zeros();
 for(let a=0;a<8;a++){let v=m.w[27*a+26];for(let j=0;j<26;j++)v+=r.x[j]*m.w[27*a+j];bias[a]=v}
 for(let [l,h] of bands)assert(l<=z+EPS&&h>=z-EPS,'containment');
 return {z,p:sig(z),bands,bias}
}
const Dnames=['old','clip','complete','basic','basicProposal','oracle','ordered','safe'];
function empty(){return {rows:0,affected:0,mae:Dnames.map(()=>0),gain:Dnames.map(()=>0),introduced:Dnames.map(()=>0),resolved:Dnames.map(()=>0),harm:Dnames.map(()=>0)}}
function diag(data,record){
 let fit=record.fit,heads=fit.models.map(m=>head(fit,m)),signs=fit.models.map(m=>directions(fit,m)),dates=[];
 for(let i=0;i<12;i++){
  let t=i+11,g=graph(data,t),{xs,pr}=pooledGraph(g),K=pr.length;
  let src=[graph(data,t,true),graph(data,t-1)].map(q=>new Map(q.us.map(u=>[u.id,u.x])));
  let maxima=zeros();
  for(let u of g.us)if(!u.h)for(let j of [2,3,7])maxima[j]=Math.max(maxima[j],u.x[j]);
  for(let r of xs){r.lo=zeros();r.hi=zeros();r.cap=zeros();r.hidden=0}
  for(let p of pr){
   const {min,max,k,X,D}=p.info=productView(p,data.h);
   for(let {u} of p.rows){
    let r=xs[u.tid];r.hidden+=D;
    for(let j=0;j<8;j++){
     r.lo[j]+=(min[j]-u.x[j])/k/r.d;r.hi[j]+=(max[j]-u.x[j])/k/r.d;
     r.cap[j]+=((isFinite(max[j])?max[j]:X[j]+D*maxima[j])-u.x[j])/k/r.d
    }
   }
  }
  scaleInput(xs,fit);
  let groups=range(3).map(empty),two=0,one=0;
  for(let r of xs){
    if(r.hidden===1)one++;else if(r.hidden>1)two++;
    r.models=heads.map((m,a)=>{
     let [l,h]=r.hidden>1?signs[a].triangle:signs[a].segments;
     let group=groups[!r.hidden?0:l< -1e-9&&h>1e-9?1:2];
     group.rows+=20;
     return {...encoded(r,m,fit),group}
    })
  }
  for(let b=0;b<20;b++){
   const order=shuffle(range(K),rng(730001+100*i+b)),pi=perm(g,b,2),delta=new Map();
   for(let l=0;l<Math.floor(K*.1);l++){
     let p=pr[order[l]],v=makeMessages(p,g,src,pi,l%3),{min,max,k}=p.info;
     for(let a=0;a<p.rows.length;a++){
      let {u,clean}=p.rows[a],d=delta.get(u.tid);
      if(!d){d=[zeros(),zeros()];delta.set(u.tid,d)}
      for(let j=0;j<8;j++){
       let m=v[8*a+j],c=clamp(m,(min[j]-u.x[j])/k,(max[j]-u.x[j])/k);
       d[0][j]+=(m-clean[j])/u.d;d[1][j]+=(c-clean[j])/u.d
      }
     }
   }
   for(let [id,d] of delta){
     let r=xs[id];for(let a=0;a<10;a++){
       let m=heads[a],ref=r.models[a],p=ref.p,band=ref.bands,G=ref.group;
       let z=fastScore(ref,d[0],m),O=sig(z),C=sig(fastScore(ref,d[1],m));
       let v=[O,C,r.hidden?O:p,sig(clamp(z,...band[0])),safe(O,C,band[0]),sig(clamp(z,...band[1])),sig(clamp(z,...band[2])),safe(O,C,band[2])];
       let old=Math.abs(O-p);G.affected+=+(old>EPS);
       for(let k=0;k<v.length;k++){let e=Math.abs(v[k]-p);let A=(O>=.5)!==(p>=.5),B=(v[k]>=.5)!==(p>=.5);G.introduced[k]+=+(!A&&B);G.resolved[k]+=+(A&&!B);G.mae[k]+=e;G.harm[k]+=+(e>old+EPS);G.gain[k]+=+(e<old-EPS);if(k>1)assert(e<=old+EPS,'harm')}
     }
   }
  }
  const prior=record.output[i];
  for(let [j,k] of [[0,1],[1,3],[3,5],[5,6],[6,7],[7,8]]){
    let ref=sum(prior.stats.map(s=>s[k][0]));
    assert(Math.abs(ref-sum(groups.map(g=>g.mae[j])))<1e-6,'replay '+record.name+' '+t+' '+k);
  }
  dates.push({n:xs.length,one,two,groups})
 }
 return {name:data.name,dates}
}


const policies=['stale','hitClip','allClip','priorMean','basicOutput','priorOutput','priorSafe','cancel','badSnapshot','intact'];
function overlap(data,t,remove=false){
 // Only the part of the next history already visible at the preceding cutoff.
 let cutoff=-data.h*(23-t),bins=data.bins.map(bin=>bin.filter(([time])=>time<cutoff-data.h&&(!remove||Math.floor(time)!==cutoff-3*data.h)));
 const past=graph({...data,bins},t);let items=new Map(),max=0,count=0;
 for(let u of past.us){
  assert(!u.h);max=Math.max(max,u.x[3]);
  for(let code of u.edges.keys()){
   if(!items.has(code))items.set(code,{n:0,s:zeros()});
   let a=items.get(code);a.n++;count++;
   for(let j=0;j<8;j++)a.s[j]+=u.x[j]
  }
 }
 return {items,max,count}
}
// Independent reconstruction of an active user's overlap-only profile from
// the current recipient path. This does not look up hidden identities.
function activePast(data,t,g){
 let m=new Map(g.targets.map(u=>[u.id,{edges:new Set(),days:new Set(),n:0,b:0,a:Infinity}]));
 for(let j=t-1;j<=t+2;j++)for(let [time,id,code] of data.bins[j]||[]){
  let u=m.get(id),age=g.t-Math.floor(time);if(!u||age<data.h||age>=3*data.h)continue;
  u.edges.add(code);u.days.add(age);u.n++;u.a=Math.min(u.a,age);u.b=Math.max(u.b,age)
 }
 for(let u of m.values())if(u.n)u.x=[u.a,u.b,u.edges.size,u.n,u.days.size,0,0,u.n-u.edges.size].map(ln);
 return m
}
function ledger(data,record){
 const fit=record.fit,heads=fit.models.map(m=>head(fit,m)),dates=[];
 for(let i=0;i<12;i++){
   let t=11+i,h=data.h,old=overlap(data,t),bad=overlap(data,t,true),previous=new Map();
   for(let p of pooledGraph(graph(data,t-1)).pr)for(let {u,code,clean} of p.rows){
    if(!previous.has(code))previous.set(code,new Map());previous.get(code).set(u.id,clean)
   }
   let g=graph(data,t),{xs,pr}=pooledGraph(g),act=activePast(data,t,g);
   let cost={items:old.items.size,oldContributions:old.count,now:pr.length,members:0,active:0,hits:0,overlapActive:0,priorExact:0,violations:0,silent:0,wrong:0},maxDiff=0;
   for(let r of xs){r.lo=zeros();r.hi=zeros();r.cap=zeros();r.tight=zeros();r.pred=range(6).map(zeros)}
   for(let p of pr){
    let code=p.rows[0].code,prior=old.items.get(code)||{s:zeros(),n:0};
    const {min,max,k,X,D}=productView(p,h);
    let C=prior.n,S=prior.s,missing=bad.items.get(code)||{n:0,s:zeros()},remove=zeros(),a=0;
    for(let {u} of p.rows){let v=act.get(u.id);if(v.edges.has(code)){a++;for(let j=0;j<8;j++)remove[j]+=v.x[j]}}
    assert(C-a===D,'ageing count');
    let low=zeros(),high=zeros(),avg=zeros(),exact=zeros(),wrong=zeros(),flag=missing.n-a!==D,err=false;
    for(let j=0;j<8;j++){
      let L=[ln(h),ln(h),ln(1),ln(1),ln(1),0,0,0][j];
      let U=[Math.log(3*h),Math.log(3*h),old.max,old.max,ln(2*h),0,0,old.max][j];
      low[j]=Math.max(min[j],X[j]+S[j]-a*U);
      high[j]=Math.min(max[j],X[j]+S[j]-a*L,X[j]+D*U);
      assert(low[j]<=p.S[j]+EPS&&high[j]>=p.S[j]-EPS,'complement');
      high[j]=Math.max(high[j],low[j]);
      avg[j]=X[j]+(C?D*S[j]/C:0);
      exact[j]=X[j]+S[j]-remove[j];wrong[j]=X[j]+missing.s[j]-remove[j];
      maxDiff=Math.max(maxDiff,Math.abs(p.S[j]-exact[j]));
      if(wrong[j]<min[j]-EPS||wrong[j]>max[j]+EPS)flag=true;
      if(Math.abs(wrong[j]-p.S[j])>EPS)err=true
    }
    cost.violations+=+flag;cost.wrong+=+err;cost.silent+=+(err&&!flag);
    cost.members+=k+1;cost.active+=p.rows.length;cost.overlapActive+=a;
    cost.priorExact+=+(D===0||C===D);
    for(let {u,clean} of p.rows){
     let r=xs[u.tid],hit=previous.get(code)?.get(u.id);cost.hits+=+!!hit;
     for(let j=0;j<8;j++){
       let x=u.x[j],lo=(min[j]-x)/k,hi=(max[j]-x)/k,raw=hit?hit[j]:p.rows.length>1?(X[j]-x)/(p.rows.length-1):0;
       let c=clamp(raw,lo,hi),vec=[raw,hit?c:raw,c,(avg[j]-x)/k,(exact[j]-x)/k,(wrong[j]-x)/k];
       for(let b=0;b<6;b++)r.pred[b][j]+=(vec[b]-clean[j])/u.d;
       r.lo[j]+=lo/u.d;r.hi[j]+=hi/u.d;r.tight[j]+=(low[j]-x)/k/u.d;r.cap[j]+=(high[j]-x)/k/u.d
     }
    }
   }
   assert(maxDiff<EPS,'exact total');
   scaleInput(xs,fit);
   let stats=heads.map(()=>policies.map(()=>[0,0,0,0,0,0,0,0])),maxZ=0;
   for(let r of xs)for(let a=0;a<heads.length;a++){
    let m=heads[a],z=score(r.x,m.w),intact=sig(z);
    let [basic]=cert({...r,cap:r.cap.map((v,j)=>Math.max(v,r.lo[j]))},m,fit);
    let ordered=cert({...r,lo:r.tight,hi:r.cap},m,fit)[2];
    for(let [l,h] of [basic,ordered])assert(l<=z+EPS&&h>=z-EPS,'ledger enclosure');
    let [o,hit,c,avg,exact,wrong]=r.pred.map(d=>score(r.x,m.w,d,fit.inv)),p=sig(o),q=safe(p,sig(avg),ordered);
    let zz=[o,hit,c,avg,clamp(o,...basic),clamp(o,...ordered),q===p?o:q===sig(avg)?avg:Math.log(q)-Math.log1p(-q),exact,wrong,z];
    maxZ=Math.max(maxZ,Math.abs(exact-z));
    let base=Math.abs(intact-p),flip=(o>=0)!==(z>=0);
    for(let j=0;j<zz.length;j++){
      let pred=sig(zz[j]),e=Math.abs(pred-intact),s=stats[a][j],changed=(zz[j]>=0)!==(z>=0);
      s[0]+=e;s[1]+=loss(r.y,zz[j]);s[2]+=+(e>base+EPS);s[3]+=+(e<base-EPS);
      s[4]+=+changed;s[5]+=+(changed&&!flip);s[6]+=+(flip&&!changed);s[7]+=+(e>EPS);
      if(j>=4&&j<=7)assert(e<=base+EPS,'unsafe');
      if(j===4||j===5)assert(!changed||flip,'decision')
    }
   }
   assert(maxZ<EPS);
   dates.push({t,n:xs.length,cost,maxDiff,maxZ,stats})
 }
 return {name:data.name,dates}
}


function reportDiagnostics(rr){
 let all=rr.flatMap(r=>r.dates),sum=v=>v.reduce((a,b)=>a+b,0),mean=v=>sum(v)/v.length;
 function overview(rows,k){
   let gs=rows.flatMap(o=>k<0?o.groups:[o.groups[k]]);
   let v={rows:sum(gs.map(x=>x.rows)),affected:sum(gs.map(x=>x.affected))};
   for(let a of ['mae','gain','harm','introduced','resolved'])v[a]=gs[0][a].map((_,j)=>sum(gs.map(x=>x[a][j])));
   v.drop=v.mae.map(x=>100*(1-x/v.mae[0]));return v
 }
 let by=rr.map(x=>{let drift=Dnames.map((_,j)=>mean(x.dates.map(o=>sum(o.groups.map(g=>g.mae[j]))/(o.n*200))));
 return {name:x.name,one:sum(x.dates.map(d=>d.one)),two:sum(x.dates.map(d=>d.two)),drift,red:drift.map(y=>100*(1-y/drift[0])),hidden:overview(x.dates.map(o=>({groups:o.groups.slice(1)})),-1)}});
 return {by,macro:Dnames.map((_,j)=>mean(by.map(x=>x.red[j]))),groups:[0,1,2,-1].map(k=>overview(all,k)),hidden:overview(all.map(o=>({groups:o.groups.slice(1)})),-1)}
}


function summarizeLedger(rr){
 return rr.map(x=>{
 const O=x.dates,totals={};for(let k in O[0].cost)totals[k]=sum(O.map(o=>o.cost[k]));
 function measure(method,n=10){
 let at=(o,k)=>sum(o.stats.slice(0,n).map(a=>a[method][k]));
 let a=range(8).map(k=>k<2?mean(O.map(o=>at(o,k)/n/o.n)):sum(O.map(o=>at(o,k))));
 let wins=O.filter(o=>at(o,1)<sum(o.stats.slice(0,n).map(a=>a[0][1]))).length;
 return {drift:a[0],loss:a[1],worse:a[2],better:a[3],flips:a[4],newFlips:a[5],resolved:a[6],diff:a[7],wins}
 }
 return {name:x.name,totals,methods:policies.map((_,j)=>measure(j)),pair:policies.map((_,j)=>measure(j,2)),maxZ:Math.max(...O.map(o=>o.maxZ)),maxDiff:Math.max(...O.map(o=>o.maxDiff))}
 })
}


function vertices(r,m,fit){
 // Enumerate all intersections of six independent active hyperplanes.
 const idx=[0,1,2,3,4,7],lo=idx.map(j=>r.lo[j]),hi=idx.map(j=>r.cap[j]);
 let forms=[],cells=[],constant=m.w[224];
 for(let i=0;i<6;i++){let a=range(6).map(j=>+(j===i));forms.push([...a,-lo[i]],[...a,-hi[i]])}
 for(let [i,j] of [[0,1],[2,3],[4,3],[5,3]])forms.push([...range(6).map(k=>+(k===i)- +(k===j)),0]);
 for(let i=0;i<8;i++){
   let off=m.w[27*i+26];for(let j=0;j<18;j++)off+=m.w[27*i+j]*r.x[j];
   for(let j=0;j<8;j++)off+=m.W[i][j]*((j===5||j===6?r.lo[j]:0)-fit.avg[j+18]);
   let a=[...idx.map(j=>m.W[i][j]),off];cells.push(a);forms.push(a)
 }
 forms.push([0,0,-1,1,0,-1,0]);
 let basis=range(6).map(()=>new Float64Array(7)),piv=new Int8Array(6),x=new Float64Array(6),bounds=[[Infinity,-Infinity],[Infinity,-Infinity]],count=[0,0];
 function solve(k,start,cut){
  if(k<6){
   for(let n=start;n<=forms.length-6+k;n++){
    if(n<12&&n%2&&start===n)continue;
    let a=basis[k];a.set(forms[n]);
    for(let i=0;i<k;i++){let b=basis[i],v=a[piv[i]];if(v!==0)for(let j=0;j<7;j++)a[j]-=v*b[j]}
    let p=0;for(let j=1;j<6;j++)if(Math.abs(a[j])>Math.abs(a[p]))p=j;
    let val=a[p];if(Math.abs(val)<1e-11)continue;
    for(let j=0;j<7;j++)a[j]/=val;piv[k]=p;
    solve(k+1,n+1,cut||n===24)
   }return
  }
  x.fill(0);
  for(let i=5;i>=0;i--){let a=basis[i],p=piv[i],v=-a[6];for(let j=0;j<6;j++)v-=a[j]*x[j];if(v<lo[p]-1e-8||v>hi[p]+1e-8)return;x[p]=v}
  if(x[0]>x[1]+1e-8||Math.max(x[2],x[4],x[5])>x[3]+1e-8)return;
  let z=constant;for(let i=0;i<8;i++){let a=cells[i],v=a[6];for(let j=0;j<6;j++)v+=a[j]*x[j];z+=Math.max(v,0)*m.w[216+i]}
  for(let i=0;i<2;i++){
    if(i===0&&cut||i===1&&x[3]>x[2]+x[5]+1e-8)continue;
    count[i]++;bounds[i][0]=Math.min(z,bounds[i][0]);bounds[i][1]=Math.max(z,bounds[i][1])
  }
 }
 solve(0,0,false);let z=score(r.x,m.w),affine=cert(r,m,fit)[2];assert(count[0]&&count[1]);
 for(let [l,u] of bounds)assert(affine[0]<=l+1e-7&&l<=z+1e-7&&z<=u+1e-7&&u<=affine[1]+1e-7,'vertex bounds');
 return {z,affine,bounds,count,widths:[affine,...bounds].map(([l,u])=>sig(u)-sig(l))}
}
function checkVertex(data,record){
 let g=graph(data,11),{xs,pr}=pooledGraph(g),maxima=zeros();
 for(let u of g.us)if(!u.h)for(let j of [2,3,7])maxima[j]=Math.max(maxima[j],u.x[j]);
 for(let r of xs){r.lo=zeros();r.hi=zeros();r.cap=zeros();r.hidden=0}
 for(let p of pr){
   const {min,max,k,X,D}=productView(p,data.h);
   for(let {u} of p.rows){
    let r=xs[u.tid];r.hidden+=D;
    for(let j=0;j<8;j++){
     r.lo[j]+=(min[j]-u.x[j])/k/r.d;r.hi[j]+=(max[j]-u.x[j])/k/r.d;
     r.cap[j]+=((isFinite(max[j])?max[j]:X[j]+D*maxima[j])-u.x[j])/k/r.d
    }
   }
 }
 let fit=record.fit;scaleInput(xs,fit);let index=xs.findIndex(r=>r.hidden>0);
 return {name:data.name,index,...vertices(xs[index],head(fit,fit.models[0]),fit)}
}


function compare(a,b,key='result'){
 if(typeof a==='number'){
   if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>1e-7+1e-9*Math.abs(b))throw Error(key+' '+a+' != '+b)
 }else if(a&&typeof a==='object'){
   assert(b&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length,key+' shape');
   for(let k of Object.keys(a))compare(a[k],b[k],key+'.'+k)
 }else assert(a===b,key+' value')
}
function windowSensitivity(rr,L,K=5000){
 let s=728371+L;function next(n){s=(Math.imul(1664525,s)+1013904223)>>>0;return Math.floor(s*n/4294967296)}
 const ids=[1,2,3,4,5,6],out=ids.map(()=>[[],[]]);
 const cube=rr.map(r=>r.dates.map(o=>o.stats.map(x=>[x[0][0]/o.n,...ids.flatMap(i=>[x[i][0]/o.n,(x[i][1]-x[0][1])/o.n])])));
 for(let t=0;t<K;t++){
   let result=new Float64Array(12);
   for(let p of cube){
      let seeds=range(10).map(()=>next(10)),A=new Float64Array(13);
      for(let i=0;i<12;i+=L){let start=next(12);for(let j=0;j<L;j++){
        let date=p[(start+j)%12];
        for(let a of seeds){let v=date[a];for(let k=0;k<13;k++)A[k]+=v[k]}
      }}
      for(let i=0;i<6;i++){result[2*i]+=100*(1-A[1+2*i]/A[0])/cube.length;result[2*i+1]+=1000*A[2+2*i]/(120*cube.length)}
   }
   for(let i=0;i<12;i++)out[i>>1][i%2].push(result[i])
 }
 return out.map(p=>p.map(v=>{v.sort((a,b)=>a-b);return [.025,.975].map(q=>{let x=q*(K-1),j=Math.floor(x);return v[j]+(x-j)*(v[j+1]-v[j])})}))
}


function processCheck(logged,ledgers){
 let matched=0;
 for(let {network,t,reference} of logged){
  const L=ledgers.find(l=>l.name===network);if(!L)continue;
  const row=L.dates[t-11];assert(row.t===t);
  for(let [k,j] of [['stale',0],['clip',1],['fresh',9]]){
    let metrics=row.stats.slice(0,2).map(a=>a[j]),a=reference[k];
    let mae=sum(metrics.map(s=>s[0]))/2/row.n,loss=sum(metrics.map(s=>s[1]))/2/row.n;
    assert(Math.abs(mae-a[0])<1e-9&&Math.abs(loss-a[1])<1e-9&&sum(metrics.map(s=>s[4]))===a[2],'process baseline');matched++
  }
 }
 return matched
}
function review(E){
 const {records,diagnostics,ledgers,vertices:checks,processReference}=E;
 assert(E.version===2&&records.length===8&&diagnostics.length===8&&ledgers.length===8&&checks.length===8);
 const slopes=slopeReport(records);
 for(let [i,r] of records.entries()){
  let d=diagnostics[i],y=ledgers[i];assert(d.name===r.name&&y.name===r.name&&checks[i].name===r.name&&d.dates.length===12&&y.dates.length===12);
  for(let [j,o] of d.dates.entries()){
   let q=y.dates[j];assert(q.n===o.n&&q.n===r.output[j].n&&q.maxZ<EPS&&q.maxDiff<EPS);
   assert(sum(o.groups.map(g=>g.rows))===200*o.n);
   for(let a of o.groups)for(let k of [2,3,4,5,6,7])assert(a.harm[k]===0);
   for(let [k,m] of [[0,1],[1,3],[3,5],[5,6],[6,7],[7,8]])assert(Math.abs(sum(r.output[j].stats.map(s=>s[m][0]))-sum(o.groups.map(g=>g.mae[k])))<1e-6);
   for(let b of q.stats){for(let k of [4,5,6,7])assert(b[k][2]===0);assert(!b[4][5]&&!b[5][5])}
  }
 }
 const paired=processCheck(processReference,ledgers);assert(paired===108);
 assert(E.alternatives.length===8);
 for(let [i,p] of E.alternatives.entries()){
   assert(p.name===ledgers[i].name&&p.dates.length===12);
   for(let [j,o] of p.dates.entries()){
     const y=ledgers[i].dates[j],a=o.compare[0];
     assert(y.t===o.t&&o.compare.length===3);
     for(let k of [0,1])assert(Math.abs(mean(y.stats.map(b=>b[3][k]))/y.n-a[k])<1e-9,'mean replay');
     assert(sum(y.stats.map(b=>b[3][4]))===a[2],'mean decisions');
     for(let blocks of o.times)for(let [ms,n] of blocks)assert(ms>=15&&n>0);
   }
 }
 assert(E.routing.length===8);
 for(let [i,p] of E.routing.entries()){
   assert(p.name===records[i].name&&p.dates.length===12);
   for(let [j,o] of p.dates.entries()){
    assert(o.n===ledgers[i].dates[j].n&&o.t===j+11&&o.stats.length===10);
    for(let [a,b] of o.stats){
     assert(o.simple<=a[0]&&a[0]<=b[0]&&b[0]<=o.n);
     for(let k=1;k<4;k++)assert(b[k]>=0&&b[k]<=a[k]&&a[k]<=o.base[k-1])
    }
   }
 }
 assert(E.retrieval.length===8);
 for(let [i,p] of E.retrieval.entries()){
  assert(p.name===records[i].name&&p.dates.length===12);
  for(let [j,d] of p.dates.entries()){
   const ref=E.routing[i].dates[j];
   assert(d.t===ref.t&&d.counts.length===10&&d.ms.length===10);
   for(let [a,[x,y]] of d.counts.entries()){
    assert(x[0]===ref.base[1]&&y[0]===ref.stats[a][1][2]&&x[1]>=y[1]);
    assert(x[2]===ref.simple&&y[2]===ref.stats[a][1][0]);
    assert(d.ms[a].every(v=>Number.isFinite(v)&&v>=0))
   }
  }
 }
 return {retrieval:requestSummary(E.retrieval),routing:routeSummary(E.routing),alternatives:comparisonSummary(E.alternatives),paired,slopes,diagnostics:reportDiagnostics(diagnostics),ledger:summarizeLedger(ledgers),checks}
}

function alternative(data,record,timing=true){
 let name=data.name,out=[],fit=record.fit;
 for(let t=11;t<=22;t++){
  const h=data.h,old=overlap(data,t),g=graph(data,t),{xs,pr}=pooledGraph(g);
  // Endpoint uses only the active paths and prepared historical arrays.
  const byId=new Map(g.targets.map((u,i)=>[u.id,i])),events=xs.map(()=>[]);
  for(let b=t-1;b<=t+2;b++)for(let [time,id,code] of data.bins[b]||[]){
    let age=g.t-Math.floor(time),i=byId.get(id);
    if(i!==undefined&&age>=0&&age<3*h)events[i].push([age,code])
  }
  const ready=pr.map(p=>{
   let code=p.rows[0].code,prior=old.items.get(code)||{n:0,s:zeros()};
   let {D,k}=productView(p,h);return {D,k,V:p.V,code,B:prior.s,C:prior.n,ids:p.rows.map(r=>r.u.tid)}
  });
  let clean=pr.map(p=>p.S),S=ready.map(()=>zeros()),L=[ln(h),ln(h),ln(1),ln(1),ln(1),0,0,0],U=[ln(3*h-1),ln(3*h-1),old.max,old.max,ln(2*h),0,0,old.max];
  const X=g.targets.map(u=>u.x),rows=ready.length;
  // Stage clock includes old profile construction, active sums and optional subtraction.
  function calc(mode){
   if(mode===4){
    for(let i=0;i<rows;i++){let y=S[i];y.fill(0);for(let k of pr[i].members){let x=g.us[k].x;for(let j=0;j<8;j++)y[j]+=x[j]}}
    return S[0][0]
   }
   let counter=null;
   if(mode===3)counter=events.map(list=>{
     let d=new Set(),age=new Set(),a=Infinity,b=-1,n=0;
     for(let [v,k] of list)if(v>=h){n++;age.add(v);d.add(k);a=Math.min(a,v);b=Math.max(b,v)}
     return {d,x:n?[a,b,d.size,n,age.size,0,0,n-d.size].map(ln):null}
   });
   for(let i=0;i<rows;i++){
    let {V,D,B,C,code,ids}=ready[i],y=S[i];y.fill(0);
    for(let k of ids){
     let x=X[k];for(let j=0;j<8;j++)y[j]+=x[j];
     if(mode===3&&counter[k].d.has(code)){let z=counter[k].x;for(let j=0;j<8;j++)y[j]-=z[j]}
    }
    if(mode===3){for(let j=0;j<8;j++)y[j]+=B[j];continue}
    if(!D)continue;
    for(let j=0;j<8;j++){
     let v=B[j]*D/C;
     if(mode!==0){
       let lo=Math.max(D*L[j],B[j]-(C-D)*U[j],j===3?D*Math.LN2+ln((V-D)/2):j===7?ln(V-D):0);
       let hi=Math.min(D*U[j],B[j]-(C-D)*L[j]);
       v=mode===1?clamp(v,lo,hi):(lo+hi)/2;
     }
     y[j]+=v
    }
   }
   return S[0][0]
  }
  scaleInput(xs,fit);
  let compare=[],times=range(5).map(()=>[]),checks=0;
  for(let mode=0;mode<5;mode++){
   calc(mode);let delta=xs.map(zeros),sse=0,err=0;
   for(let j=0;j<rows;j++){
     let r=ready[j];
     for(let z=0;z<8;z++){
      let e=(S[j][z]-clean[j][z])/r.k;err=Math.max(err,Math.abs(e));sse+=r.ids.length*e*e;
      for(let id of r.ids)delta[id][z]+=e/xs[id].d
     }
   }
   if(mode>=3){assert(err<1e-8);continue}
   let mae=0,log=0,diff=0;
   for(let [i,r] of xs.entries())for(let m of fit.models){
    let z=score(r.x,m.w),v=score(r.x,m.w,delta[i],fit.inv);mae+=Math.abs(sig(z)-sig(v));log+=loss(r.y,v);diff+=+((v>=0)!==(z>=0))
   }
   compare.push([mae/10/xs.length,log/10/xs.length,diff,sse])
  }
  if(timing&&['math','movies','mooc'].includes(name))for(let b=0;b<5;b++)for(let j=0;j<5;j++){
    let mode=(b+j)%5,start=Date.now(),n=0;
    do{checks+=calc(mode);n++}while(Date.now()-start<15);
    times[mode].push([(Date.now()-start),n])
  }
  assert(isFinite(checks));
  out.push({t,compare,times,events:sum(events.map(x=>x.length))})
 }
 return {name,dates:out}
}

function comparisonSummary(A){
 return A.map(panel=>{
 let z=panel.dates;let speed=z[0].times[0].length?range(5).map(j=>quant(z.map(o=>quant(o.times[j].map(([a,b])=>a/b),.5)),.5)):null;
 let score=range(3).map(j=>({mae:mean(z.map(o=>o.compare[j][0])),log:mean(z.map(o=>o.compare[j][1])),flips:sum(z.map(o=>o.compare[j][2])),sse:sum(z.map(o=>o.compare[j][3]))}));
 return {name:panel.name,speed,score,events:sum(z.map(o=>o.events))}
 })
}
function routing(data,record){
 const fit=record.fit,heads=fit.models.map(m=>head(fit,m)),dates=[];
 for(let t=11;t<=22;t++){
  const old=overlap(data,t),g=graph(data,t),{xs,pr}=pooledGraph(g),amb=[];
  for(let r of xs){r.lo=zeros();r.cap=zeros();r.needs=[]}
  let h=data.h,L=[ln(h),ln(h),ln(1),ln(1),ln(1),0,0,0],U=[ln(3*h-1),ln(3*h-1),old.max,old.max,ln(2*h),0,0,old.max];
  for(let p of pr){
   let code=p.rows[0].code,{min,max,k,X,D}=productView(p,h),{n:C,s:B}=old.items.get(code)||{n:0,s:zeros()};
   const mixed=D>0&&C>D;
   if(mixed){
    const ids=p.rows.filter(r=>r.e.n>r.e.h).map(r=>r.u.tid);
    assert(ids.length===C-D);amb.push(ids)
   }
   for(let {u} of p.rows){
    let r=xs[u.tid];if(mixed)r.needs.push(amb.length-1);
    for(let j=0;j<8;j++){
      let l=Math.max(min[j],X[j]+B[j]-(C-D)*U[j]),b=Math.min(max[j],X[j]+D*U[j],X[j]+B[j]-(C-D)*L[j]);
      assert(l<=p.S[j]+EPS&&p.S[j]<=b+EPS);
      r.lo[j]+=(l-u.x[j])/k/u.d;r.cap[j]+=(Math.max(l,b)-u.x[j])/k/u.d
    }
   }
  }
  scaleInput(xs,fit);
  function work(items){
   let profiles=new Set(),terms=0;
   for(let id of items)for(let u of amb[id]){profiles.add(u);terms++}
   return [items.size,profiles.size,terms]
  }
  const base=work(new Set(range(amb.length))),simple=xs.filter(r=>!r.needs.length).length;
  const stats=heads.map(m=>{
    let needs=[new Set(),new Set()],count=[0,0];
    for(let r of xs){
      let z=score(r.x,m.w);
      if(!r.needs.length){count[0]++;count[1]++;continue}
      const [,box,ordered]=cert({...r,hi:r.cap},m,fit);
      for(let [a,[l,b]] of [box,ordered].entries()){
       assert(l<=z+EPS&&b>=z-EPS);
       if(l>=0||b<0){assert((l>=0)===(z>=0));count[a]++}
       else for(let id of r.needs)needs[a].add(id)
      }
    }
    return needs.map((set,j)=>[count[j],...work(set)])
  });
  dates.push({t,n:xs.length,base,simple,stats})
 }
 return {name:data.name,dates}
}
function routeSummary(panels){
 return panels.map(p=>{
   let total=[0,0,0,0],x=[0,0,0,0],y=[0,0,0,0],simple=0;
   for(let o of p.dates){
    simple+=o.simple*o.stats.length;
    for(let [a,b] of o.stats)for(let j=0;j<4;j++){
     total[j]+=[o.n,...o.base][j];x[j]+=a[j];y[j]+=b[j]
    }
   }
   return {name:p.name,total,simple,box:x,ordered:y}
 })
}
// A prepared batch contains no intact peer blocks or old individual profiles.
function recoverBatch(input,m,fit,getHistory,selective){
 const {users,items,h,ceiling}=input,cache=new Map(),totals=new Map(),decisions=new Uint8Array(users.length);
 let L=[ln(h),ln(h),ln(1),ln(1),ln(1),0,0,0],U=[ln(3*h-1),ln(3*h-1),ceiling,ceiling,ln(2*h),0,0,ceiling];
 let reads=0,events=0,resolved=0;
 function read(id){
   if(cache.has(id))return cache.get(id);
   const rows=getHistory(id),days=new Set(),codes=new Set();reads++;events+=rows.length;
   let a=Infinity,b=-1;
   for(let [age,c] of rows){days.add(age);codes.add(c);a=Math.min(a,age);b=Math.max(b,age)}
   assert(rows.length>0);
   let v=[a,b,codes.size,rows.length,days.size,0,0,rows.length-codes.size].map(ln);
   cache.set(id,v);return v
 }
 const active=items.map(p=>{
   const a=zeros();for(let id of p.ids){let v=users[id].own;for(let j=0;j<8;j++)a[j]+=v[j]}
   return a
 });
 function exact(i){
   if(totals.has(i))return totals.get(i);
   const {B,D,back}=items[i],x=active[i].slice();
   if(D){
    for(let j=0;j<8;j++)x[j]+=B[j];
    for(let id of back){let v=read(id);for(let j=0;j<8;j++)x[j]-=v[j]}
   }
   totals.set(i,x);return x
 }
 const spans=selective?items.map(({D,B,back,V},i)=>{
   if(!D||!back.length){let x=exact(i);return [x,x]}
   let a=active[i],l=zeros(),b=zeros();
   for(let j=0;j<8;j++){
     l[j]=a[j]+Math.max(D*L[j],B[j]-back.length*U[j],j===3?D*Math.LN2+ln((V-D)/2):j===7?ln(V-D):0);
     b[j]=Math.max(l[j],a[j]+Math.min(D*U[j],B[j]-back.length*L[j]))
   }
   return [l,b]
 }):null;
 for(let i=0;i<users.length;i++){
   let {own,x,edges,d,mixed}=users[i];
   if(selective&&mixed){
    let lo=zeros(),cap=zeros();
    for(let k of edges){
     let [l,u]=spans[k];for(let j=0;j<8;j++){
      lo[j]+=(l[j]-own[j])/items[k].k/d;cap[j]+=(u[j]-own[j])/items[k].k/d
     }
    }
    let [a,b]=cert({x,lo,hi:cap,cap},m,fit)[2];
    if(a>=0||b<0){decisions[i]=+(a>=0);resolved++;continue}
   }
   if(!mixed)resolved++;
   const y=x.slice();
   for(let k of edges){let s=exact(k);for(let j=0;j<8;j++)y[j+18]+=(s[j]-own[j])/items[k].k/d}
   for(let j=18;j<26;j++)y[j]=(y[j]-fit.avg[j])*fit.inv[j];
   decisions[i]=+(score(y,m.w)>=0)
 }
 return {decisions,reads,events,resolved}
}
function replayRequests(data,r,routes){
 const fit=r.fit,heads=fit.models.map(m=>head(fit,m)),dates=[];
 for(let t=11;t<=22;t++){
  let g=graph(data,t),old=overlap(data,t),h=data.h,{xs,pr}=pooledGraph(g);scaleInput(xs,fit);
  let users=xs.map((z,i)=>{
    let x=z.x.slice();x.fill(0,18);return {x,own:g.targets[i].x,d:z.d,edges:[],mixed:false}
  });
  let items=pr.map((p,i)=>{
    let o=old.items.get(p.rows[0].code)||{n:0,s:zeros()},D=p.members.length-p.rows.length;
    let ids=[],back=[];
    for(let {u,e} of p.rows){
     ids.push(u.tid);if(e.n>e.h)back.push(u.tid);
     let q=users[u.tid];q.edges.push(i);if(D>0&&o.n>D)q.mixed=true
    }
    assert(o.n-D===back.length);
    return {ids,back,B:o.s,D,V:p.V,k:p.members.length-1}
  });
  const ages=new Map(g.targets.map((u,i)=>[u.id,i])),lists=users.map(()=>[]);
  for(let b=t-1;b<=t+2;b++)for(let [time,id,code] of data.bins[b]||[]){
    let i=ages.get(id),v=g.t-Math.floor(time);
    if(i!==undefined&&v>=h&&v<3*h)lists[i].push([v,code])
  }
  const input={users,items,h,ceiling:old.max},counts=[],ms=[];
  for(let [a,m] of heads.entries()){
   const ref=routes.dates[t-11],order=(t+a)%2?[0,1]:[1,0],pair=[],elapsed=[];
   for(let j of order){
    const start=Date.now(),out=recoverBatch(input,m,fit,i=>lists[i],j);elapsed[j]=Date.now()-start;
    assert(out.reads===(j?ref.stats[a][1][2]:ref.base[1]),'read count');
    assert(out.resolved===(j?ref.stats[a][1][0]:ref.simple),'early count');
    for(let [i,z] of xs.entries())assert(out.decisions[i]===+(score(z.x,m.w)>=0),'wrong decision');
    pair[j]=[out.reads,out.events,out.resolved]
   }
   counts.push(pair);ms.push(elapsed)
  }
  dates.push({t,counts,ms})
 }
 return {name:data.name,dates}
}
function requestSummary(runs){
 return runs.map(p=>{
   let totals=[0,1].map(j=>[0,1,2].map(k=>sum(p.dates.flatMap(d=>d.counts.map(a=>a[j][k])))));
   let pairs=p.dates.map(d=>[0,1].map(j=>sum(d.ms.map(a=>a[j]))/10));
   return {name:p.name,totals,median:[0,1].map(j=>quant(pairs.map(a=>a[j]),.5)),faster:pairs.filter(a=>a[1]<a[0]).length,ms:sum(pairs.map(a=>(a[1]-a[0])*10))}
 })
}
async function entry(){
 const E=JSON.parse(fs.readFileSync(path.join(root,'RecoveryEvidence.json'),'utf8'));
 const reportOut=review(E);
 console.log('Archive consistency checks passed, service comparisons:',reportOut.paired);
 console.table(reportOut.ledger.map(x=>({network:x.name,stale:x.methods[0].drift,prior:x.methods[3].drift,projected:x.methods[5].drift,maxExactError:x.maxZ})));
 if(argv.includes('--audit')){
   const o=summarize(E.records);
   fs.writeFileSync(path.join(root,'RecoveryAudit.json'),JSON.stringify({reportOut,originalAnalysis:o,windows:[windowSensitivity(E.ledgers,3),windowSensitivity(E.ledgers,6)]},null,2));return
 }
 if(!argv.includes('--fetch')&&!argv.includes('--offline'))throw Error('Use --audit, --fetch, or --offline with optional --refit and panel names');
 const selected=argv.filter(x=>!x.startsWith('--'));assert(selected.every(n=>report.names.includes(n)),'network name');
 for(let [i,r] of E.records.entries()){
   if(selected.length&&!selected.includes(r.name))continue;
   const data=await dataFor(r.name);census(data);
   let current=r;
   if(argv.includes('--refit')){
    const fit=train(data);compare(fit,r.fit,r.name+'.fit');current=run(data,fit);current.fit=fit;compare(current,r,r.name+'.original')
   }
   compare(diag(data,current),E.diagnostics[i],r.name+'.diag');
   compare(ledger(data,current),E.ledgers[i],r.name+'.ledger');
   const extra=alternative(data,current,argv.includes('--time'));
   compare(extra.dates.map(x=>x.compare),E.alternatives[i].dates.map(x=>x.compare),r.name+'.baselines');
   if(argv.includes('--time'))console.log(comparisonSummary([extra]));
   compare(routing(data,current),E.routing[i],r.name+'.routing');
   const served=replayRequests(data,current,E.routing[i]);
   compare(served.dates.map(x=>x.counts),E.retrieval[i].dates.map(x=>x.counts),r.name+'.retrieval');
   if(argv.includes('--time'))console.log(requestSummary([served]));
   compare(checkVertex(data,current),E.vertices[i],r.name+'.vertices');
   console.log(r.name+' passed '+(argv.includes('--refit')?'with refit':'with frozen weights'))
 }
}
entry().catch(e=>{console.error(e);process.exitCode=1});
