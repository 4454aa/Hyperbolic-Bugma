function combatEffects(trace, old, final, directDead) {
 const events=new Map();
 if(trace.hit>=0)for(const cell of [trace.hit,old.p])events.set(cell,{kind:'hit',cell,id:old.b[cell],h:old.o[cell],theme:old.theme,crushed:false});
 for(const [cell,id,h] of trace.dead){const crushed=!directDead.has(cell);events.set(cell,{kind:'die',cell,id,h,theme:crushed?final.theme:old.theme,crushed});}
 return [...events.values()];
}
// Snow/Shirley: discrete, deterministic port-graph rules. IDs follow 4454aa/Bugma.
function createEngine(G,L,options={}){
 if(!Array.isArray(L.open)||!L.open.length||L.open.some(i=>!Number.isSafeInteger(i)||i<0)||new Set(L.open).size!==L.open.length)throw Error("invalid playable cells");
 if(!Array.isArray(L.objects)||L.objects.some(x=>!Array.isArray(x)||x.length<2||!Number.isSafeInteger(x[0])))throw Error("invalid level object list");
 if(![0,1,2,3,4,5,6].includes(L.theme??0))throw Error("invalid theme");
 const maxId=L.open.reduce((m,i)=>Math.max(m,i),0);G.ensureIds(maxId);
 const C=G.cells, allowed=new Set(L.open), positions=[...allowed].sort((a,b)=>a-b), N=maxId+1, floor=L.floor||{};
 // Link all already existing neighbours, irrespective of creation order.
 for(const q of positions)for(let d=0;d<4;d++)G.neighbor(q,d,false);
 for(const [q,v] of Object.entries(floor))if(!allowed.has(+q)||![0,1,2,3,4,5,6].includes(v))throw Error("invalid floor "+q);
 const rayCache=new Map();
 const longSweepCache=new Map();
 function sweepFor(p,d,h,k){let key=[p,d,h,k].join(',');if(!longSweepCache.has(key)){
  let events=k<=5?G.sweep(p,d,h,k):G.finiteSweep(p,d,h,k,allowed);
  // A genuine entry must have a unique preceding interior interval sharing an edge.
  // Vertex-only contacts and ambiguous entries cannot exert a push.
  const endings=new Map();for(let e of events)if(e.i>=0&&e.rankEnd>e.rankU){if(!endings.has(e.rankEnd))endings.set(e.rankEnd,[]);endings.get(e.rankEnd).push(e);}
  let result=events.map(e=>{let entry=-1;if(e.i>=0&&!e.start&&e.rankEnd>e.rankU){let candidates=(endings.get(e.rankU)||[]).filter(v=>v.i!==e.i);if(candidates.length===1)entry=C[e.i].n.indexOf(candidates[0].i);}return {...e,port:entry<0?-1:(entry+2)%4};});
  longSweepCache.set(key,result);
 }return longSweepCache.get(key);}
 const mod=x=>(x+4)%4, heart=x=>x===131||x>=101&&x<=103||x>=111&&x<=113||x>=121&&x<=123, enemy=x=>x>=11&&x<=14||x===16||x===17||x===18||x>=21&&x<=26, push=x=>heart(x);
 const oriented=x=>x===1||heart(x)||enemy(x);
 const step=(p,d)=>p<0||!C[p]?[-1,d]:[C[p].n[d],mod(d+C[p].o[d])];
 function ray(p,h){let key=p*4+h;if(rayCache.has(key))return rayCache.get(key);let a=[];while(true){[p,h]=step(p,h);if(p<0||!allowed.has(p))break;a.push([p,h]);}rayCache.set(key,a);return a;}
 function start(){let b=Array(N).fill(-1),o=Array(N).fill(0);for(let i of allowed)b[i]=0;for(let [p,id,h=0] of L.objects){if(b[p]!==0||!(id===1||push(id)||enemy(id))||!Number.isInteger(h)||h<0||h>3)throw Error('invalid level object '+p+':'+id);b[p]=id;o[p]=oriented(id)?h:0;}if(L.objects.filter(x=>x[1]===1).length!==1)throw Error('expected exactly one Shirley');let state={b,o,p:L.objects.find(x=>x[1]===1)[0],inv:false,status:0,theme:L.theme??0};finish(state);return state;}
 function scan(s,p){const a=[];if(s.b[p]!==1&&!enemy(s.b[p]))return a;let type=-1;for(let [q,h] of ray(p,s.o[p])){let id=s.b[q];if(!heart(id)||s.o[q]!==h||type>=0&&type!==Math.floor(id/10))break;type=Math.floor(id/10);a.push([q,h,id]);if(id!==131&&id%10!==3)break;}return a;}
 function write(s,q,id,h=0){s.b[q]=id;s.o[q]=oriented(id)?h:0;}
 function clear(s,q){write(s,q,0);}
 function hp(s,p){return scan(s,p).reduce((sum,x)=>sum+(x[2]===131?1:x[2]%10),0);}
 function damage(s,p,purple=false){let a=scan(s,p);if(!a.length||a[0][2]===131)return;let [q,h,id]=a.at(-1);if(id%10>1)write(s,q,id-1,h);else {clear(s,q);if(a.length===1){if(purple){if(p===s.p)s.inv=true;else write(s,p,s.b[p]===16?17:18,s.o[p]);}else if(p===s.p){if(!s.inv){clear(s,p);s.status=2;}}else clear(s,p);}}}
 function heal(s,p){let a=scan(s,p);let id=a.at(-1)?.[2]||101;if(a.length&&id!==131&&id%10<3){let [q,h]=a.at(-1);write(s,q,id+1,h);return;}let r=ray(p,s.o[p])[a.length];if(r&&s.b[r[0]]===0)write(s,r[0],id===131?131:Math.floor(id/10)*10+1,r[1]);}
 const swapColor=id=>id>=121&&id<=123?id-10:id>=111&&id<=113?id+10:id;
 function put(s,p,ids,skip=false){let r=ray(p,s.o[p]);for(let i=0;i<ids.length&&i<r.length;i++){let [q,h]=r[i];if(s.b[q]===0)write(s,q,ids[i],h);else if(!skip)break;}}
 function stackIds(n,type){let a=[];while(n>0){let z=type===13?1:Math.min(n,3);a.push(type===13?131:type*10+z);n-=z;}return a;}
 function combat(s,e,d){let id=s.b[e],p=s.p;let k=id===16?({1:21,2:22,3:23,4:24,6:25}[s.theme]||11):id;
  if(k===17||k===18)return;
  if(k===11){damage(s,e);damage(s,p);}
  else if(k===12){damage(s,e);damage(s,p);damage(s,p);}
  else if(k===13||k===14){heal(s,e);if(k===14)heal(s,e);damage(s,p);}
  else if(k===21||k===26)damage(s,e);
  else if(k===25){damage(s,e,true);damage(s,p,true);}
  else if(k===22||k===23){let a=scan(s,p),b=scan(s,e);let x=a.map(v=>v[2]),y=b.map(v=>v[2]);let h=Math.floor((hp(s,p)+hp(s,e))/2);for(let [q] of [...a,...b])clear(s,q);if(k===22){put(s,e,x.map(swapColor),true);put(s,p,y.map(swapColor));}else{put(s,e,stackIds(h,Math.floor((y[0]||101)/10)));put(s,p,stackIds(h,Math.floor((x[0]||101)/10)));}}
  else if(k===24){damage(s,e);let right=d===0||d===1;for(let [q,h,id] of scan(s,p)){if(id===131)break;let z=id;if(id<110)z+=right?20:10;else if(id<120&&right)z-=10;else if(id>=120&&!right)z-=20;write(s,q,z,h);}}
 }
 function finish(s){let live=0;for(let q of allowed){let id=s.b[q];if(!enemy(id))continue;let a=scan(s,q);if(id===17||id===18){if(a.length)write(s,q,id===17?16:25,s.o[q]);live++;}else if(a.length)live++;else clear(s,q);}
  if(s.b[s.p]!==1){s.status=2;return;}if(scan(s,s.p).length){s.inv=false;}else if(!s.inv){clear(s,s.p);s.status=2;return;}if(!live)s.status=1;}
 // Plan a whole straight push before writing, so a wall or enemy cannot leave a half-pushed row.
 function pushLine(s,q,d,trace,protectedCell=-1){if(d<0)return false;let row=[],v=q,dd=d;while(v>=0&&push(s.b[v])){if(v===protectedCell)return false;row.push([v,dd]);[v,dd]=step(v,dd);}if(v<0||s.b[v]!==0)return false;for(let i=row.length-1;i>=0;i--){let [a,ad]=row[i],[b]=step(a,ad),id=s.b[a],ori=mod(s.o[a]+C[a].o[ad]);write(s,b,id,ori);clear(s,a);trace.push([a,b,id]);}return true;}
 function snapshot(s){return {...s,b:s.b.slice(),o:s.o.slice()};}
 function stage(out,s,label,motions=[],focus=null){if(out)out.push({state:snapshot(s),label,motions,focus});}
 function pushMotions(before,moves){return moves.map(([a,b,id])=>({a,b,id,h:before.o[a],kind:'edge'}));}
 function transition(old,d,detail=false){const record=detail===true;if(old.status||!Number.isInteger(d)||d<0||d>3)return null;let s={...old,b:old.b.slice(),o:old.o.slice()};let p=s.p,h=s.o[p],port=mod(h+d),[q,transported]=step(p,port);if(q<0||!allowed.has(q))return null;let trace={move:[],sweeps:[],hit:-1,blocked:null,detached:0,dead:[],stages:record?[]:null};let stack=scan(old,p),dir=port;
  if(push(s.b[q])){let before=record?snapshot(s):null;if(!pushLine(s,q,transported,trace.move))return null;if(record)stage(trace.stages,s,'雪莉推动',pushMotions(before,trace.move),q);}
  if(enemy(s.b[q])){trace.hit=q;combat(s,q,d);}
  else if(s.b[q]===0){let nh=mod(h+C[p].o[port]);clear(s,p);write(s,q,1,nh);s.p=q;trace.move.push([p,q,1]);if(record)stage(trace.stages,s,'雪莉移动',[{a:p,b:q,id:1,h,kind:'edge'}],q);
   if(d!==0){let targets=ray(q,nh),displaced=new Set(),pushedBefore=new Set();for(let k=0;k<stack.length;k++){let [a,ah,id]=stack[k],r=targets[k];if(!r||displaced.has(a)||s.b[a]!==id||s.o[a]!==ah){trace.detached=stack.length-k;break;}let [b,bh]=r;let events=d===2?[{i:a,port:-1,u:0,end:0,rankU:0,rankEnd:0},{i:b,port:mod(ah+2+C[a].o[mod(ah+2)]),u:1,end:1,rankU:1,rankEnd:1}]:sweepFor(p,port,h,k+1);let sweep=events.map(x=>x.i),block=null;
    // A heart's individual translation is atomic; earlier hearts remain committed.
    // Pushes in this heart's sweep are tested in chronological order on a private board.
    let trial={...s,b:s.b.slice(),o:s.o.slice()},pushes=[],activeEvents=[],trialStages=record?[]:null,lastU=0,pushedTrial=new Set(pushedBefore);
    const pose=(u0,u1)=>({a,b:a,id,h:ah,kind:'rigid',p,port,u0,u1,k:k+1,axial:d===2});
    for(let j=0;j<events.length&&block===null;){let u=events[j].u,rank=events[j].rankU,last=j+1;while(last<events.length&&events[last].rankU===rank)last++;
     // Resolve a simultaneous contact group before pushing. A wall/monster at the
     // same instant blocks regardless of template traversal order.
     let group=events.slice(j,last).filter(ev=>ev.i!==a);
     if(record&&u>lastU+1e-10)stage(trialStages,trial,`第 ${k+1} 心：跨边至 ${group.map(e=>e.i).join('/')}`, [pose(lastU,u)],group[0]?.i??a);
     lastU=u;
     for(let ev of group){let v=ev.i,id=trial.b[v];if(v<0||id===undefined||id<0||id!==0&&(options.noSweepPush||!push(id)||ev.port<0)){block=v;break;}}
     if(block===null){
      // Independently plan same-time pushes; reject any overlap rather than use cell IDs.
      let occupied=group.filter(ev=>trial.b[ev.i]!==0), plans=[], touched=new Set(),before=record?snapshot(trial):null;
      for(let ev of occupied){let t=snapshot(trial),moves=[];if(!pushLine(t,ev.i,ev.port,moves,a)){block=ev.i;break;}if(options.noSweepEnemyHeartPush){let claimed=new Set();for(let q of positions)if(enemy(trial.b[q]))for(let [v] of scan(trial,q))claimed.add(v);if(moves.some(m=>claimed.has(m[0]))){block=ev.i;break;}}if(options.noRepeatSweepPush&&moves.some(m=>pushedTrial.has(m[0]))){block=ev.i;break;}let cells=new Set(moves.flatMap(m=>m.slice(0,2)));if([...cells].some(q=>touched.has(q))){block=ev.i;break;}for(let q of cells)touched.add(q);plans.push({t,moves,cells});}
      if(block===null&&plans.length){let batch=[];for(let plan of plans){for(let q of plan.cells){trial.b[q]=plan.t.b[q];trial.o[q]=plan.t.o[q];}batch.push(...plan.moves);}for(let [a,b] of batch){pushedTrial.delete(a);pushedTrial.add(b);}pushes.push(...batch);if(record)stage(trialStages,trial,`第 ${k+1} 心：推动 ${batch.map(m=>m[0]+"→"+m[1]).join("，")}`,[pose(u,u),...pushMotions(before,batch)],occupied[0].i);}
     }
     // No pushed object may be left in another cell still touched at this instant.
     if(block===null){activeEvents=activeEvents.filter(ev=>ev.rankEnd>=rank);activeEvents.push(...events.slice(j,last));let active=activeEvents.find(ev=>ev.i!==a&&ev.i>=0&&trial.b[ev.i]!==0);if(active)block=active.i;}j=last;
    }
    if(block===null&&trial.b[b]!==0)block=b;
    trace.sweeps.push({a,b,cells:sweep,block,pushes:block===null?pushes:[]});if(block!==null){trace.blocked=block;trace.detached=stack.length-k;if(record)stage(trace.stages,s,`第 ${k+1} 心受阻：本心及试算推动未提交`,[],block);break;}
    if(record){if(lastU<1-1e-10)stage(trialStages,trial,`第 ${k+1} 心：抵达目标`,[pose(lastU,1)],b);trace.stages.push(...trialStages);}
    pushedBefore=pushedTrial;for(let m of pushes){displaced.add(m[0]);trace.move.push(m);}s.b=trial.b;s.o=trial.o;write(s,b,id,bh);clear(s,a);trace.move.push([a,b,id]);if(record)stage(trace.stages,s,`第 ${k+1} 心：完成跟随`,[],b);
    // A secondary push may have broken the already transported prefix. Do not move an isolated suffix.
    if(k+1<stack.length&&scan(s,s.p).length<k+1){trace.detached=stack.length-k-1;break;}
   }}
  }else return null;
  const directDead=record&&trace.hit>=0?new Set(positions.filter(q=>(old.b[q]===1||enemy(old.b[q]))&&s.b[q]===0)):null;
  if(floor[s.p]!==undefined)s.theme=floor[s.p];finish(s);if(record)stage(trace.stages,s,trace.hit>=0?'战斗与生命结算':'回合结束：生命检查',[],trace.hit>=0?trace.hit:s.p);
  if(record)for(let q of positions)if((old.b[q]===1||enemy(old.b[q]))&&s.b[q]!==old.b[q]&&!(old.b[q]===1&&s.b[s.p]===1)&&!(enemy(old.b[q])&&enemy(s.b[q])))trace.dead.push(old.b[q]===1?[s.p,1,s.p===q?old.o[q]:mod(old.o[q]+C[q].o[port])]:[q,old.b[q],old.o[q]]);
  if(record)trace.effects=combatEffects(trace,old,s,directDead||new Set());
  return detail?{s,trace}:s;
 }
 function key(s){let a=[s.p,s.status,s.inv?1:0,s.theme];for(let q of positions)if(s.b[q]>0)a.push(q,s.b[q],oriented(s.b[q])?s.o[q]:0);return a.join(',');}
 // The search frontier stores only occupied cells, not a full disk per node.
 function pack(s){let a=[s.p,s.status,s.inv?1:0,s.theme];for(let q of positions)if(s.b[q]>0)a.push(q,s.b[q],s.o[q]);return a;}
 function unpack(a){let b=Array(N).fill(-1),o=Array(N).fill(0);for(let q of positions)b[q]=0;for(let i=4;i<a.length;i+=3){b[a[i]]=a[i+1];o[a[i]]=a[i+2];}return {p:a[0],status:a[1],inv:!!a[2],theme:a[3],b,o};}
 function solve(initial=start(),limit=180000){if(!Number.isSafeInteger(limit)||limit<1)throw Error("invalid search limit");let a=pack(initial),queue=[{a,parent:-1,d:-1}],seen=new Set([key(initial)]),capped=false;for(let i=0;i<queue.length;i++){let s=unpack(queue[i].a);queue[i].a=null;if(s.status===1){let ds=[];for(let j=i;queue[j].parent>=0;j=queue[j].parent)ds.push(queue[j].d);return {path:ds.reverse(),states:seen.size};}if(s.status===2)continue;for(let d=0;d<4;d++){let n=transition(s,d);if(!n||n.status===2)continue;let k=key(n);if(seen.has(k))continue;if(queue.length>=limit){capped=true;continue;}seen.add(k);queue.push({a:pack(n),parent:i,d});}}return {path:null,states:seen.size,capped};}
 return {start,transition,scan,hp,solve,key,step,ray,allowed,heart,enemy,sweepFor};
}
if(typeof module!=='undefined')module.exports={createEngine};
