const SAVE_ID='HyperbolicBugma';
const SAVE_KEY='hyperbolic-bugma:save';
const REPLAY_KEYS='URDL';

function createSaves(storage, levels){
 const names=new Map(levels.filter(level=>!level.practice).map(level=>[level.name,level]));
 const records=new Map();
 function validSteps(value){return Number.isSafeInteger(value)&&value>0;}
 function validRecord(record){
  return record?.cleared===true&&validSteps(record.bestSteps)&&
   typeof record.replay==='string'&&(!record.replay||
    record.bestSteps===record.replay.length&&/^[URDL]+$/.test(record.replay));
 }
 function parse(file, verify){
  if(file?.game!==SAVE_ID)throw Error('请选择 HyperbolicBugma 存档，平面版存档不兼容。');
  const entries=file.content?.levels;
  if(!entries||typeof entries!=='object'||Array.isArray(entries))throw Error('存档格式不正确。');
  const result=new Map();
  for(const [name,record] of Object.entries(entries)){
   if(!names.has(name)||!validRecord(record))throw Error('存档包含未知关卡或无效记录。');
   if(verify&&record.replay&&!verify(names.get(name),record.replay))throw Error('录像未能重新通关：'+name);
   result.set(name,{cleared:true,bestSteps:record.bestSteps,replay:record.replay});
  }
  return result;
 }
 try{
  const raw=storage.getItem(SAVE_KEY);
  if(raw)for(const [name,record] of parse(JSON.parse(raw)))records.set(name,record);
 }catch{}
 function best(level){
  return records.get(level.name)??null;
 }
 function choose(old,next){
  return !old||next.bestSteps<old.bestSteps||
   (next.bestSteps===old.bestSteps&&!old.replay&&next.replay)?next:old;
 }
 function envelope(){
  const levels=Object.fromEntries([...names].flatMap(([name,level])=>{
   const record=best(level);
   return record?[[name,record]]:[];
  }));
  return {game:SAVE_ID,timestamp:Date.now(),content:{levels}};
 }
 function flush(){
  try{storage.setItem(SAVE_KEY,JSON.stringify(envelope()));return true;}catch{return false;}
 }
 return {
  best,envelope,
  record(level,moves){
   const replay=moves.map(d=>REPLAY_KEYS[d]).join('');
   const next={cleared:true,bestSteps:moves.length,replay},old=best(level);
   if(!replay||!names.has(level.name)||!validRecord(next))return false;
   const winner=choose(old,next);
   if(winner===old)return true;
   records.set(level.name,winner);
   return flush();
  },
  merge(file,verify){
   const incoming=parse(file,verify);
   for(const [name,record] of incoming)records.set(name,choose(best(names.get(name)),record));
   return {count:incoming.size,saved:flush()};
  }
 };
}
if(typeof module!=='undefined')module.exports={createSaves,SAVE_ID};
