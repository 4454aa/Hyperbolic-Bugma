// Exact Z[phi] tile identities; lazy neighbour linking and reusable local sweep templates.
const sharedSweepTemplates=new Map();
function makeGeometry(radius=4){
 const Z=[0n,0n],O=[1n,0n],P=[0n,1n], neg=a=>[-a[0],-a[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,b)=>[a[0]*b[0]+a[1]*b[1],a[0]*b[1]+a[1]*b[0]+a[1]*b[1]],dot=(a,b)=>a.reduce((s,x,i)=>add(s,mul(x,b[i])),Z),mm=(a,b)=>a.map(row=>b[0].map((_,i)=>dot(row,b.map(r=>r[i])))),mv=(a,b)=>a.map(row=>dot(row,b));
 const I=[[O,Z,Z],[Z,O,Z],[Z,Z,O]],B=[[P,P,Z],[O,P,Z],[Z,Z,O]],R=[[O,Z,Z],[Z,Z,neg(O)],[Z,O,Z]],M=[[O,Z,Z],[Z,O,Z],[Z,Z,neg(O)]],rot=[I];for(let i=1;i<4;i++)rot.push(mm(rot[i-1],R));
 const mod=x=>(x%4+4)%4,Bs=rot.map((_,d)=>mm(mm(rot[mod(d-1)],B),rot[mod(1-d)])),center=F=>F.map(r=>r[0]),key=v=>v.flat().join(','),phi=(1+Math.sqrt(5))/2,sq=Math.sqrt(phi),t=Math.acosh(phi),kap=1/(phi+1),fl=x=>Number(x[0])+phi*Number(x[1]),nf=F=>F.map(r=>r.map(fl)),phys=v=>[v[0],v[1]*sq,v[2]*sq];
 let frames=[],cells=[],ids=new Map(),templates=sharedSweepTemplates,cache=new Map();
 function renderFrame(F){
  const f=nf(F),z=1/Math.sqrt(1-2*phi*kap*kap);
  const v=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>phys(f.map(r=>r[0]*z+r[1]*x*kap*z+r[2]*y*kap*z)));
  return {c:phys(f.map(r=>r[0])),v,axes:[1,2].map(j=>phys(f.map(r=>r[j]/sq)))};
 }
 function intern(F,dep){let k=key(center(F));if(ids.has(k))return ids.get(k);let i=cells.length;ids.set(k,i);frames.push(F);cache.clear();cells.push({n:[-1,-1,-1,-1],o:[0,0,0,0],d:dep,...renderFrame(F)});return i;}
 function neighbor(i,d,create=true){let c=cells[i];if(c.n[d]>=0)return c.n[d];let F=mm(frames[i],Bs[d]),k=key(center(F)),j=ids.get(k);if(j===undefined){if(!create)return -1;j=intern(F,c.d+1);}let back=Bs.findIndex(B=>key(center(mm(frames[j],B)))===key(center(frames[i])));if(back<0)throw Error('broken reverse');cache.clear();c.n[d]=j;c.o[d]=mod(back+2-d);cells[j].n[back]=i;cells[j].o[back]=mod(d+2-back);return j;}
 intern(I,0);let radiusBuilt=0;function expand(r){let before=cells.length;for(let i=0;i<cells.length;i++){if(cells[i].d>=r)continue;for(let d=0;d<4;d++)neighbor(i,d);}for(let i=0;i<cells.length;i++)for(let d=0;d<4;d++)neighbor(i,d,false);if(cells.length!==before)cache.clear();radiusBuilt=Math.max(radiusBuilt,r);return cells.length;}expand(radius);
 function ensureIds(maxId){while(cells.length<=maxId)expand(radiusBuilt+1);return cells.length;}
 // x=tanh(s/2)/sqrt(phi); each tile halfspace is quadratic over Z[phi].
 // Exact quadratic roots in Q(phi), expressed (n + sign*sqrt(D))/d, d>0.
 const sub=(a,b)=>add(a,neg(b)),scale=(a,n)=>[a[0]*BigInt(n),a[1]*BigInt(n)],sqf=a=>mul(a,a),sgnInt=x=>x>0n?1:x<0n?-1:0;
 const metric=[neg(O),P,P],invmetric=[neg(O),sub(P,O),sub(P,O)];
 const inverse=F=>F[0].map((_,i)=>F.map((r,j)=>mul(mul(r[i],metric[j]),invmetric[i])));
 const lorentzDistance=(a,b)=>sub(mul(a[0],b[0]),mul(P,add(mul(a[1],b[1]),mul(a[2],b[2]))));
 const renderDistance=(a,b)=>fl(lorentzDistance(center(frames[a]),center(frames[b])));
 let relativeAnchor=0,relativeInverse=I;
 function relativeCell(i,anchor){
  if(anchor===0)return cells[i];
  if(relativeAnchor!==anchor){relativeInverse=inverse(frames[anchor]);relativeAnchor=anchor;}
  return renderFrame(mm(relativeInverse,frames[i]));
 }
 function sign(a){let x=2n*a[0]+a[1],y=a[1],sx=sgnInt(x),sy=sgnInt(y);if(!sx)return sy;if(!sy||sx===sy)return sx;return sx*sgnInt(x*x-5n*y*y);}
 function radical(x,y,D){let a=sign(x),b=sign(D)?sign(y):0;if(!a)return b;if(!b||a===b)return a;return a*sign(sub(sqf(x),mul(sqf(y),D)));}
 function twoRad(x,y,D,z,E){let a=radical(x,y,D),b=sign(E)?sign(z):0;if(!a)return b;if(!b||a===b)return a;return a*radical(sub(add(sqf(x),mul(sqf(y),D)),mul(sqf(z),E)),scale(mul(x,y),2),D);}
 const rat=(n,d=O)=>sign(d)<0?{n:neg(n),d:neg(d),D:Z,s:0}:{n,d,D:Z,s:0};
 const cmp=(a,b)=>twoRad(sub(mul(a.n,b.d),mul(b.n,a.d)),scale(b.d,a.s),a.D,scale(a.d,-b.s),b.D);
 const zero=rat(Z),endRoot=rat(sub([2n,0n],P)),K=endRoot.n;
 function roots([a,b,c]){if(!sign(a))return sign(b)?[rat(neg(c),b)]:[];if(sign(a)<0){a=neg(a);b=neg(b);c=neg(c);}let D=sub(sqf(b),scale(mul(a,c),4)),v=sign(D);if(v<0)return [];if(!v)return [rat(neg(b),scale(a,2))];return [-1,1].map(s=>({n:neg(b),d:scale(a,2),D,s}));}
 function at([a,b,c],r){let {n,d,D,s}=r;return radical(add(add(mul(a,add(sqf(n),s?D:Z)),mul(b,mul(n,d))),mul(c,sqf(d))),scale(add(scale(mul(a,n),2),mul(b,d)),s),D);}
 function after(poly,r){let v=at(poly,r);if(v)return v;let [a,b]=poly;v=radical(add(scale(mul(a,r.n),2),mul(b,r.d)),scale(a,2*r.s),r.D);return v||sign(a);}
 function approx(r){if(r.val!==undefined)return r.val;if(cmp(r,zero)===0)return r.val=0;if(cmp(r,endRoot)===0)return r.val=1;
 // Certified dyadic bracket; floating number only for playback/rendering.
 let lo=0n,hi=1n<<40n,den=hi;while(hi-lo>1n){let m=(lo+hi)>>1n;if(cmp(r,rat([m,0n],[den,0n]))>0)lo=m;else hi=m;}let x=Number(lo+hi)/(2*Number(den));return r.val=2*Math.atanh(sq*x)/t;}
 const kin=new Map();function initial(k){if(!kin.has(k)){let F=I;for(let i=0;i<k;i++)F=mm(F,Bs[0]);kin.set(k,center(F));}return kin.get(k);}
 function exactContact(F,k){let [a,,b]=initial(k),X=[[mul(a,P),Z,a],[Z,scale(a,2),Z],[neg(mul(b,P)),Z,b]],Y=mm(inverse(F),X),coeff=[];for(let i of [1,2])for(let sg of [-1,1])coeff.push(Y[0].map((v,j)=>add(mul(K,v),scale(Y[i][j],sg))));
 let cuts=[zero,endRoot];for(let poly of coeff)for(let r of roots(poly))if(cmp(r,zero)>=0&&cmp(r,endRoot)<=0)cuts.push(r);cuts.sort(cmp);cuts=cuts.filter((r,i)=>!i||cmp(r,cuts[i-1])!==0);let intervals=[];for(let i=0;i<cuts.length;i++){let r=cuts[i];if(coeff.every(p=>at(p,r)>=0))intervals.push([r,r]);if(i+1<cuts.length&&coeff.every(p=>after(p,r)>=0))intervals.push([r,cuts[i+1]]);}let merged=[];for(let a of intervals){let b=merged.at(-1);if(b&&cmp(a[0],b[1])<=0){if(cmp(a[1],b[1])>0)b[1]=a[1];}else merged.push(a);}if(!merged.length)return null;
 return merged.map(([r,z])=>({r,z}));}
 function rankEvents(out){let cuts=out.flatMap(e=>[e.r,e.z]).sort(cmp);cuts=cuts.filter((r,i)=>!i||cmp(r,cuts[i-1])!==0);function rank(r){let l=0,h=cuts.length;while(l<h){let m=(l+h)>>1;if(cmp(cuts[m],r)<0)l=m+1;else h=m;}return l;}return out.map(e=>{let rankU=rank(e.r),rankEnd=rank(e.z);return {...e,u:approx(cuts[rankU]),end:approx(cuts[rankEnd]),rankU,rankEnd,start:cmp(e.r,zero)===0};}).sort((a,b)=>a.rankU-b.rankU);}
 function template(k){if(templates.has(k))return templates.get(k);let F=I;for(let i=0;i<k;i++)F=mm(F,Bs[0]);let queue=[F],seen=new Set(),out=[];for(let i=0;i<queue.length;i++){let F=queue[i],c=center(F),keyC=key(c);if(seen.has(keyC))continue;seen.add(keyC);let h=exactContact(F,k);if(!h)continue;for(let e of h)out.push({c,r:e.r,z:e.z});for(let b of Bs)queue.push(mm(F,b));}out=rankEvents(out).map(({r,z,...e})=>e);templates.set(k,out);return out;}
 function baseFrame(p,d,h){let base=mm(frames[p],rot[mod(d-1)]);return mod(h-d)===1?mm(base,M):base;}
 function sweep(p,d,h,k){let ck=[p,d,h,k].join(',');if(cache.has(ck))return cache.get(ck);let base=baseFrame(p,d,h);let list=template(k).map(x=>{let i=ids.get(key(mv(base,x.c)))??-1;return {i,u:x.u,end:x.end,rankU:x.rankU,rankEnd:x.rankEnd,start:x.start};});cache.set(ck,list);return list;}
 // Long sweeps are clipped to the finite playable region and its touching frontier.
 // Never enumerate an exponentially large off-map stencil just to find a wall.
 function finiteSweep(p,d,h,k,allowed){let base=baseFrame(p,d,h),F=I;for(let i=0;i<k;i++)F=mm(F,Bs[0]);let todo=[F],seen=new Set(),out=[];for(let i=0;i<todo.length;i++){let F=todo[i],c=center(F),code=key(c);if(seen.has(code))continue;seen.add(code);let hits=exactContact(F,k);if(!hits)continue;let id=ids.get(key(mv(base,c)))??-1;for(let e of hits){out.push({i:id,r:e.r,z:e.z});}if(id>=0&&allowed.has(id))for(let b of Bs)todo.push(mm(F,b));}return rankEvents(out).map(({r,z,...e})=>e);}

 // A portable address is the exact centre, not its allocation index. A canonical
 // local port is chosen by comparing the four exact neighbour addresses.
 const canonicalPorts=new Map();
 function address(i){if(!frames[i])throw Error('unknown cell');return key(center(frames[i]));}
 function canonicalPort(i){if(canonicalPorts.has(i))return canonicalPorts.get(i);let keys=Bs.map(b=>key(center(mm(frames[i],b)))),d=0;for(let j=1;j<4;j++)if(keys[j]<keys[d])d=j;canonicalPorts.set(i,d);return d;}
 function validPort(d){if(!Number.isInteger(d)||d<0||d>3)throw Error("invalid port");return d;}
 function encodePort(i,d){return mod(validPort(d)-canonicalPort(i));}
 function decodePort(i,d){return mod(validPort(d)+canonicalPort(i));}
 // Exact greedy navigation: a target outside the current tile lies beyond at
 // least one side bisector, so some adjacent centre is strictly closer.
 function resolveAddress(code){if(ids.has(code))return ids.get(code);if(typeof code!=='string'||!/^(-?\d+,){5}-?\d+$/.test(code))throw Error('invalid cell address');let a=code.split(',').map(BigInt),target=[a.slice(0,2),a.slice(2,4),a.slice(4,6)];if(key(target)!==code)throw Error('noncanonical address');
 const dist=c=>lorentzDistance(c,target);
 if(sign(target[0])<=0||sign(sub(dist(target),O))!==0)throw Error('address off hyperboloid');
 let i=0;while(address(i)!==code){let F=frames[i],best=dist(center(F)),dir=-1;for(let d=0;d<4;d++){let v=dist(center(mm(F,Bs[d])));if(sign(sub(v,best))<0){best=v;dir=d;}}if(dir<0)throw Error('address is not a tile centre');i=neighbor(i,dir);}return i;}
 function encodeLevel(L){return {...L,format:'phi-center',open:L.open.map(address),objects:L.objects.map(([i,id,d=0])=>[address(i),id,encodePort(i,d)]),floor:Object.fromEntries(Object.entries(L.floor||{}).map(([i,v])=>[address(+i),v]))};}
 function decodeLevel(L){if(L.format!=='phi-center')throw Error('unknown level format');let open=L.open.map(resolveAddress),objects=L.objects.map(([a,id,d=0])=>{let i=resolveAddress(a);return [i,id,decodePort(i,d)];}),floor=Object.fromEntries(Object.entries(L.floor||{}).map(([a,v])=>[resolveAddress(a),v]));for(let i of open)for(let d=0;d<4;d++)neighbor(i,d,false);return {...L,open,objects,floor,format:undefined};}
 return {cells,t,neighbor,expand,ensureIds,sweep,finiteSweep,address,resolveAddress,encodePort,decodePort,encodeLevel,decodeLevel,relativeCell,renderDistance,exactPredicates:{sign,cmp,rat,roots,at,after},stats:()=>({cells:cells.length,templates:templates.size,queries:cache.size})};
}
if(typeof module!=='undefined')module.exports={makeGeometry};
