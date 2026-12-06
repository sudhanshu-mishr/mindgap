// MINDGAP consent-based technical pilot. No public research enrollment.
const ORIGIN="https://mindgap-eight.vercel.app";
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
const response=(status,body)=>new Response(JSON.stringify(body),{status,headers});
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
const percent=x=>x===null?null:Math.round(x*100);
const families={
 rule:[
 {q:'A machine adds 3, then doubles. Input 5. Output?',correct:'16',wrong:['13','10','19'],hint:'Apply the operations in the stated order.',why:'(5 + 3) x 2 = 16.'},
 {q:'A machine subtracts 2, then triples. Input 7. Output?',correct:'15',wrong:['19','21','13'],hint:'Subtract first, then multiply.',why:'(7 - 2) x 3 = 15.'},
 {q:'A machine doubles, then adds 4. Input 6. Output?',correct:'16',wrong:['20','14','12'],hint:'Double first, then add.',why:'6 x 2 + 4 = 16.'}],
 logic:[
 {q:'Every Niv is blue. No blue object is metal. Can a Niv be metal?',correct:'No',wrong:['Yes','Only some','Cannot determine'],hint:'Follow the two statements as a chain, not real-world knowledge.',why:'Niv implies blue; blue excludes metal.'},
 {q:'Every Tef is round. No round object is green. Can a Tef be green?',correct:'No',wrong:['Yes','Only some','Cannot determine'],hint:'Follow the two statements as a chain.',why:'Tef implies round; round excludes green.'},
 {q:'Every Zor is wooden. No wooden object is red. Can a Zor be red?',correct:'No',wrong:['Yes','Only some','Cannot determine'],hint:'Follow the two statements as a chain.',why:'Zor implies wooden; wooden excludes red.'}],
 order:[
 {q:'New alphabet: C, A, D, B. Which word comes first?',correct:'CA',wrong:['AD','DA','BC'],why:'C comes before A, D and B.'},
 {q:'New alphabet: B, D, A, C. Which word comes first?',correct:'BA',wrong:['AC','DA','CB'],why:'B comes before D, A and C.'},
 {q:'New alphabet: D, C, B, A. Which word comes first?',correct:'DA',wrong:['AB','CA','BD'],why:'D comes before C, B and A.'}]
};
// Two trained families and one comparison family, with randomized parallel forms.
const scenarios=[
 {id:'e1',q:'An AI shortcut saves your team hours, but could expose private data. Which TWO checks would you prioritize?',o:[{t:'Find out whose data could be exposed and how.',v:1},{t:'Check permission and a safer alternative.',v:1},{t:'Estimate only how many hours it saves.',v:0},{t:'Ask whether competing teams use it.',v:0}],why:'The rubric credits checking affected people and permissions or alternatives. It does not judge the final moral decision.',reflection:'What trade-off would you accept? (optional, private)'},
 {id:'e2',q:'A teammate submits AI-written work as their own. Which TWO steps would you prioritize?',o:[{t:'Check the assignment rules and actual contribution.',v:1},{t:'Hear their account before deciding how to respond.',v:1},{t:'Decide based only on whether the work got a good grade.',v:0},{t:'Ask which response would be least awkward for you.',v:0}],why:'The rubric credits evidence and hearing the affected person. Other priorities may be reasonable in different circumstances.',reflection:'What responsibility would you take? (optional, private)'}
];

function summarize(rows,focusLoss){const obj=rows.filter(r=>r.kind==='objective'),base=obj.filter(r=>r.phase==='baseline'),trans=obj.filter(r=>r.phase==='transfer'),guided=obj.filter(r=>r.phase==='guided'),ind=[...base,...trans];const acc=a=>mean(a.map(r=>+r.correct));const reason=acc(ind),eth=rows.filter(r=>r.kind==='ethics'&&r.rubric!==null),habit=rows.filter(r=>r.kind==='habit'&&r.days>0);const e=eth.length===2?mean(eth.map(r=>r.rubric)):null,h=habit.length===2?mean(habit.map(r=>r.good/r.days)):null;const overall=e!==null&&h!==null?percent(mean([reason,e,h])):null;return {overall,reason:percent(reason),ethical:percent(e),habits:percent(h),baseline:percent(acc(base)),transfer:percent(acc(trans)),guided:percent(acc(guided)),guidedInitial:percent(mean(guided.map(r=>+r.initialCorrect))),trainedBaseline:percent(acc(base.filter(r=>r.family!=='order'))),trainedTransfer:percent(acc(trans.filter(r=>r.family!=='order'))),comparisonBaseline:percent(acc(base.filter(r=>r.family==='order'))),comparisonTransfer:percent(acc(trans.filter(r=>r.family==='order'))),confidenceGap:Math.round(mean(ind.map(r=>r.confidence-100*+r.correct))),brier:mean(ind.map(r=>(r.confidence/100-+r.correct)**2)),hints:guided.filter(r=>r.hintUsed).length,focusLoss}}

const allowed=["baseline_rule","baseline_logic","baseline_order","guided_rule","guided_logic","transfer_rule","transfer_logic","transfer_order","e1","e2","h1","h2"];
const conf=x=>[0,25,50,75,100].includes(x);
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
function validate(b){
 if(b.consent!==true||b.instrument_version!=="pilot-0.5"||!uuid(b.id)||!["18-25","26-35","36-49","50-64","65+"].includes(b.age_band)||!integer(b.focus_loss,0,10000)||!Array.isArray(b.responses)||b.responses.length!==12)throw Error("Invalid submission");
 const seen=new Set(),used=new Set();
 return b.responses.map((r,i)=>{
  if(!r||!allowed.includes(r.id)||seen.has(r.id)||!Number.isFinite(r.seconds)||r.seconds<0||r.seconds>86400)throw Error("Invalid response");
  seen.add(r.id);const base={id:r.id,seconds:r.seconds};
  if(i<8){
   const [phase,family]=r.id.split("_");
   if(phase!==(i<3?"baseline":i<5?"guided":"transfer")||!families[family]||!integer(r.form,0,2)||used.has(family+":"+r.form)||!conf(r.confidence)||!conf(r.initialConfidence)||typeof r.hintUsed!=="boolean")throw Error("Invalid reasoning response");
   used.add(family+":"+r.form);const q=families[family][r.form],opts=[q.correct,...q.wrong];
   if(!opts.includes(r.answer)||!opts.includes(r.initialAnswer)||(phase!=="guided"&&r.hintUsed)||(!r.hintUsed&&(r.answer!==r.initialAnswer||r.confidence!==r.initialConfidence)))throw Error("Invalid answer");
   return {...base,kind:"objective",phase,family,form:r.form,answer:r.answer,correct:r.answer===q.correct,confidence:r.confidence,initialAnswer:r.initialAnswer,initialCorrect:r.initialAnswer===q.correct,initialConfidence:r.initialConfidence,hintUsed:r.hintUsed};
  }
  if(i<10){
   if(r.id!=="e"+(i-7))throw Error("Invalid scenario");const q=scenarios.find(x=>x.id===r.id);
   if(r.answers===null)return {...base,kind:"ethics",answers:null,rubric:null};
   if(!Array.isArray(r.answers)||r.answers.length!==2||new Set(r.answers).size!==2||!r.answers.every(a=>q.o.some(o=>o.t===a)))throw Error("Invalid choices");
   return {...base,kind:"ethics",answers:r.answers,rubric:mean(r.answers.map(a=>q.o.find(o=>o.t===a).v))};
  }
  if(r.id!=="h"+(i-9))throw Error("Invalid habit");
  if(r.days===null&&r.good===null)return {...base,kind:"habit",days:null,good:null};
  if(!integer(r.days,0,7)||!integer(r.good,0,r.days))throw Error("Invalid habit counts");
  const minutes=r.id==="h2"?r.minutes??null:null,destination=r.id==="h2"?r.destination??null:null;
  if(minutes!==null&&!integer(minutes,0,1440)||destination!==null&&!["Learning or work","Short videos / feeds","Rest or sleep","Relationships or other activities"].includes(destination))throw Error("Invalid habit detail");
  return {...base,kind:"habit",days:r.days,good:r.good,minutes,destination};
 });
}
const memoryForms=[{number:"5837",symbol:"Circle",color:"Blue"},{number:"7294",symbol:"Triangle",color:"Amber"},{number:"4168",symbol:"Square",color:"Purple"}];
const patternForms=[{q:"2, 4, 8, 16, ?",correct:"32",o:["24","32","30","20"]},{q:"3, 6, 9, 12, ?",correct:"15",o:["14","18","15","16"]},{q:"1, 4, 9, 16, ?",correct:"25",o:["20","24","25","32"]}];
const emotionalChoices=["Try to understand what happened and talk calmly.","Take a break before deciding how to respond.","Seek advice from someone I trust.","Avoid the situation for now."];
function validateExtended(b){
 if(b.instrument_version==="pilot-0.5")return validate(b);
 if(b.instrument_version!=="pilot-0.6"||!Array.isArray(b.responses)||b.responses.length!==16)throw Error("Invalid version");
 const all=b.responses,core=validate({...b,instrument_version:"pilot-0.5",responses:all.filter(r=>!["memory_view","pattern","memory_recall","emotion"].includes(r.id))});
 const view=all[0],pattern=all[4],recall=all[7],emotion=all[15];
 if(view?.id!=="memory_view"||pattern?.id!=="pattern"||recall?.id!=="memory_recall"||emotion?.id!=="emotion"||!integer(view.form,0,2)||!integer(pattern.form,0,2)||recall.form!==view.form)throw Error("Invalid extra tasks");
 for(const r of [view,pattern,recall,emotion])if(!Number.isFinite(r.seconds)||r.seconds<0||r.seconds>86400)throw Error("Invalid time");
 const m=memoryForms[view.form],p=patternForms[pattern.form];
 if(!p.o.includes(pattern.answer)||!conf(pattern.confidence)||!memoryForms.some(x=>x.number===recall.number)||!memoryForms.some(x=>x.symbol===recall.symbol)||!conf(recall.confidence)||!(emotion.answer===null||emotionalChoices.includes(emotion.answer)))throw Error("Invalid supplemental answer");
 let j=0;return all.map(r=>r.id==="memory_view"?{id:r.id,kind:"memory_view",form:view.form,seconds:r.seconds}:r.id==="pattern"?{id:r.id,kind:"pattern",form:pattern.form,answer:r.answer,correct:r.answer===p.correct,confidence:r.confidence,seconds:r.seconds}:r.id==="memory_recall"?{id:r.id,kind:"memory_recall",form:view.form,number:r.number,symbol:r.symbol,numberCorrect:r.number===m.number,symbolCorrect:r.symbol===m.symbol,confidence:r.confidence,seconds:r.seconds}:r.id==="emotion"?{id:r.id,kind:"emotion",answer:r.answer,seconds:r.seconds}:core[j++]);
}
function summarizeExtended(rows,focusLoss){const s=summarize(rows,focusLoss),p=rows.find(r=>r.id==="pattern"),m=rows.find(r=>r.id==="memory_recall");return p&&m?{...s,pattern:p.correct?100:0,delayedRecall:50*(+m.numberCorrect+ +m.symbolCorrect)}:s;}

Deno.serve(async req=>{
 if(req.headers.get("origin")!==ORIGIN)return response(403,{error:"Origin not permitted"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return response(405,{error:"POST required"});
 try{
  if(!req.headers.get("content-type")?.startsWith("application/json"))return response(415,{error:"JSON required"});
  const reader=req.body?.getReader();if(!reader)return response(400,{error:"Missing body"});
  let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>24000){await reader.cancel();return response(413,{error:"Request too large"})}parts.push(value)}
  const bytes=new Uint8Array(size);let pos=0;for(const p of parts){bytes.set(p,pos);pos+=p.byteLength}
  let b;try{b=JSON.parse(new TextDecoder().decode(bytes))}catch{return response(400,{error:"Invalid JSON"})}
  if(!b||typeof b!=="object")return response(400,{error:"Invalid request"});
  const base=Deno.env.get("SUPABASE_URL"),newKeys=Deno.env.get("SUPABASE_SECRET_KEYS"),key=(newKeys?JSON.parse(newKeys).default:null)||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!base||!key)return response(503,{error:"Storage unavailable"});
  const auth={"apikey":key,"Content-Type":"application/json",...(key.startsWith("sb_secret_")?{}:{"Authorization":"Bearer "+key})};
  const rest=base+"/rest/v1/";
  if(b.action==="delete"){
   if(!uuid(b.id))return response(400,{error:"Invalid receipt"});
   const del=await fetch(rest+"mindgap_sessions?id=eq."+b.id,{method:"DELETE",headers:{...auth,Prefer:"return=minimal"}});
   return del.ok?response(200,{ok:true}):response(503,{error:"Deletion unavailable"});
  }
  if(b.action!=="save")return response(400,{error:"Invalid action"});
  if(b.consent_version!=="pilot-share-2")return response(400,{error:"Please reload and review the current consent notice"});
  let rows;try{rows=validateExtended(b)}catch{return response(400,{error:"Assessment validation failed"})}
  const limit=await fetch(rest+"rpc/mindgap_reserve_save",{method:"POST",headers:auth,body:"{}"});
  if(!limit.ok)return response(503,{error:"Storage unavailable"});
  if(await limit.json()!==true)return response(429,{error:"Saving is temporarily unavailable. Try again in a minute."});
  const record={id:b.id,instrument_version:b.instrument_version,consent_version:"pilot-share-2",age_band:b.age_band,responses:rows,summary:summarizeExtended(rows,b.focus_loss),focus_loss:b.focus_loss,submission_mode:"open-technical-pilot"};
  const result=await fetch(rest+"mindgap_sessions?on_conflict=id",{method:"POST",headers:{...auth,Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify(record)});
  return result.ok?response(200,{ok:true,id:b.id}):response(503,{error:"Save failed; retry with the same receipt"});
 }catch{return response(503,{error:"Storage unavailable"})}
});
