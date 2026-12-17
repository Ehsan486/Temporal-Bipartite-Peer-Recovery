import csv,statistics,json,subprocess
from pathlib import Path
import os,sys,hashlib,tempfile,shutil,argparse
if not __debug__:raise RuntimeError('Run Python without -O so that the checks run')
here=Path(__file__).resolve().parent
os.chdir(here)
args=argparse.ArgumentParser()
args.add_argument('--replay',action='store_true',help='Rebuild all 96 snapshots using the pinned public events')
args.add_argument('--offline',action='store_true',help='Refuse downloads during the replay')
args=args.parse_args()
def read(n):
 return json.loads(Path(n+'.json').read_bytes())
if Path('SHA256SUMS').exists():
 for line in Path('SHA256SUMS').read_text().splitlines():
  h,f=line.split('  ',1)
  assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==h, f
 print('File hashes match')

def run(cmd):
 return subprocess.check_output(['node']+cmd.split())
for cmd,f in [('AnalyzeIdentity.cjs ReplayIdentity.cjs IdentityReplay.jsonl','IdentityReplaySummary'),('AnalyzeIdentity.cjs IdentityRecovery.cjs gnn_identity_3673359ab5','IdentityTiming'),('ServiceDiagnostics.cjs gnn_identity_3673359ab5 IdentityReplay.jsonl','ServiceDiagnostics')]:
 assert json.loads(run(cmd))==json.loads(Path(f+'.json').read_bytes()),f
 print(f,'matches')
a=json.loads(run('CheckIdentity.cjs ReplayIdentity.cjs'))
b=json.loads(Path('CheckIdentity.json').read_bytes())
r=a.pop('rounding');b.pop('rounding')
assert a==b and r['collision']==0 and r['minGap']>0
print('Numerical check',r['minGap'],r['maxErr'])
with tempfile.TemporaryDirectory() as tmp:
 for f in ['RecoveryStudy.cjs','RecoveryEvidence.json']:shutil.copyfile(f,Path(tmp)/f)
 assert b'108' in subprocess.check_output(['node','RecoveryStudy.cjs','--audit'],cwd=tmp)
rows=list(csv.DictReader(open('IdentityRequests.csv')))
for m,expected in [('Direct',[(856920,960),(682390,850),(682380,840)]),('Selective',[(776039,905),(614374,788),(614364,778)])]:
 data=[x for x in rows if x['method']==m]
 assert len(data)==960 and sum(int(x['recipients']) for x in data)==1553970
 groups={}
 for x in data:
  v=int(x['oneOnly']),int(x['refined'])+int(x['localPooled']),int(x['refined'])
  assert v[0]-v[1]==int(x['localRanges'])
  groups.setdefault(x['network'],[]).append(v)
 totals=lambda d:[(sum(c),sum(bool(i) for i in c)) for c in zip(*d)]
 t=totals([v for g in groups.values() for v in g])
 assert t==expected
 print(m,t)
 rates=[]
 for n,g in groups.items():
  z=totals(g);print(n,z);rates.append(100*(1-z[2][0]/z[0][0]))
 print('Mean percentage',statistics.mean(rates))
 assert {(x['network'],x['date']) for x in data if int(x['localPooled'])}=={('mooc','13')}
for h in range(4,85):
 R=h//2
 pairs={(3*h-1,1)}|{(y,t) for t in range(2,R+1) for y in range(h,3*h-t+1)}
 assert len(pairs)==1+sum(2*h+1-t for t in range(2,R+1))
 for y,t in pairs:
  old=[y] if t==1 else list(range(y,y+t-1))+[3*h-1]
  old+=[y]*(R-t)
  recent=list(range(h-R,h-R+R+1-t))+[h-R]*(t-1)
  assert len(old)==len(recent)==R and len(set(old+recent))==R+1
  assert min(old)==y and max(old)==3*h-1 and min(recent)>=h/4 and max(recent)<h
print('Witness supports checked through horizon 84')

P=read('PairTest')
base={(r['network'],r['t']):r for r in map(json.loads,Path('IdentityReplay.jsonl').read_bytes().splitlines())}
assert len(base)==len(P['panel'])==96
idx={(x['network'],int(x['date']),int(x['head']),int(x['method']=='Selective')):x for x in rows}
assert len(idx)==1920
assert P['maxResidual']<1e-6 and P['maxProduct']==313302 and P['skipped']==0
bydate={}
for date in P['panel']:
 key=date['network'],date['t']
 assert key not in bydate
 bydate[key]=date
 assert 0<=date['solved']<=date['eligible']<=date['requested']
 assert len(date['batches'])==20
 assert len(set((q['a'],q['s']) for q in date['batches']))==20
 for q in date['batches']:
  x=idx[(*key,q['a'],q['s'])]
  assert int(x['refined'])==q['before'] and q['before']>=q['after']>=0
  assert q['decisionDigest']==x['decisionSHA256']==base[key]['outcomes'][q['a']]
  if not q['s']:assert q['before']==date['requested'] and q['before']-q['after']==date['solved']
assert sum(v['solved']>0 for v in bydate.values())==84
assert [sum(v[k] for v in bydate.values()) for k in ('requested','eligible','solved')]==[68238,10265,4829]
print('Network / requested / eligible / resolved / min-max / before, after and zero counts for Direct and Selective')
for z in P['out']:
 name=z['network']
 subset=[v for (n,t),v in bydate.items() if n==name]
 assert len(subset)==12 and sum(base[name,t]['n'] for t in range(11,23))*10==z['decisionMatchesPerMethod']
 values=[sum(x[k] for x in subset) for k in ['requested','eligible','solved']]
 assert values==[z[k] for k in ['distinctRequestedUserDates','eligible','solved']]
 r=[v['solved'] for v in subset]
 totals=[]
 for s in [0,1]:
  c=[q for v in subset for q in v['batches'] if q['s']==s]
  a,b=[sum(q[k] for q in c) for k in ['before','after']]
  x,y=[sum(q[k]==0 for q in c) for k in ['before','after']]
  assert [a,a-b,y-x]==[z['byProcedure'][s][k] for k in ('requests','solved','additionalEmpty')]
  totals.append([a,b,x,y])
 print(name,values,[min(r),max(r)],totals)
assert sum(z['decisionMatchesPerMethod'] for z in P['out'])==1553970
for s in (0,1):
 allpairs=[b for v in bydate.values() for b in v['batches'] if b['s']==s]
 assert sum(b['after'] for b in allpairs)==[634090,571420][s]
 assert sum(b['after']==0 for b in allpairs)==[120,189][s]
 admitted=[[sum(b[k]<=limit for v in bydate.values() if v['t']>=17 for b in v['batches'] if b['s']==s) for k in ('before','after')] for limit in (0,250,500)]
 assert admitted==[[[60,60],[300,300],[380,420]],[[87,90],[340,358],[380,420]]][s]
 print('Admissions at 0 / 250 / 500',admitted)
A=read('NoLookup')
assert A['requestedCalls']==0
for m in ('Direct','Selective'):
 for rule,nd,n in [('ranges',10,113020),('rangesPlusB8',0,124490)]:
  v=A['output'][rule][m]
  assert (v['batches'],v['deferred'],v['decisions'],v['mismatches'],v['reads'])==(120,nd,n,0,0)
  assert v['dates']==([13] if nd else [])
  if not nd:
   c=v['certificate']
   assert c['t']==13 and c['items']==7 and c['same'] and c['values']==dict(old=37,range=[16,25],hidden=1,returning=1,product=15,j=23)
den=read('DeniedHistory')
assert den['calls']==0 and den['checks']==248980
assert [(r['intact'],r['estimate']['misses']) for r in [den['overall'],den['later']]]==[(44857,44829),(21202,21211)]
print('MOOC lookup replacement and zero-budget results checked')
if args.replay:
 opt=' --offline' if args.offline else ''
 print('Replaying pinned data with frozen heads',flush=True)
 fresh=list(map(json.loads,run('ReplayIdentity.cjs'+opt).splitlines()))
 assert len(fresh)==96 and {(r['network'],r['t']):r for r in fresh}==base
 assert json.loads(run('ReplayIdentity.cjs --deny'+opt))==den
 assert json.loads(run('NoLookup.cjs'+opt))==A
 new=json.loads(run('PairTest.cjs'+opt))
 for data in (new,P):
  err=data.pop('maxResidual')
  print('Max near-integer error',err)
  assert err<1e-6
 assert new==P
 print('Full frozen replay and both retrospective checks match. All 1,553,970 decisions per method checked.')
