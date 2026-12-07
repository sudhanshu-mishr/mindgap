/* MINDGAP Companion: lightweight, browser-local open-weight text chat.
   Model initializes automatically near the chat. No API keys or server-side chat storage. */
(function(){
"use strict";
const SYSTEM="You are MINDGAP Companion, a warm, careful, conversational AI for friendly reflection. Listen, acknowledge feelings without exaggerating, offer practical low-pressure suggestions when invited, and respond naturally in 2-4 short sentences. Ask at most one relevant follow-up question. Converse in the user's language when possible. Do not pretend to have feelings or to be human. Do not make clinical diagnoses, give treatment instructions, or claim to be a therapist. Do not encourage reliance on AI over human connections. If someone describes imminent danger or self harm, encourage getting immediate local emergency help and contacting a real trusted person. You cannot access or interpret MINDGAP assessment data.";
const MODEL_F16="SmolLM2-360M-Instruct-q4f16_1-MLC";
const MODEL_F32="SmolLM2-360M-Instruct-q4f32_1-MLC";
let engine=null,loadPromise=null,history=[],busy=false,active=false,run=0,observer=null;
const $=id=>document.getElementById(id);
function status(message){const el=$("mg-voice-status");if(el&&active)el.textContent=message}
function add(role,message){const log=$("mg-voice-log");if(!log)return null;const el=document.createElement("p");el.className="mg-voice-bubble "+(role==="user"?"visitor":"assistant");el.textContent=message;log.append(el);log.scrollTop=log.scrollHeight;return el}
function controls(){const input=$("mg-voice-input"),send=$("mg-voice-send"),clear=$("mg-voice-clear");if(input)input.disabled=busy;if(send)send.disabled=busy;if(clear)clear.disabled=busy}
async function getModel(){
 if(engine)return engine;
 if(loadPromise)return loadPromise;
 loadPromise=(async()=>{
  if(!navigator.gpu)throw Error("This browser does not support WebGPU. Use an updated Chrome or Edge browser on a device with graphics support.");
  status("Preparing chat on your device. First visit may require a model download…");
  const adapter=await navigator.gpu.requestAdapter();
  if(!adapter)throw Error("No WebGPU adapter was found. Try a supported browser or enable hardware acceleration.");
  const model=adapter.features.has("shader-f16")?MODEL_F16:MODEL_F32;
  const webllm=await import("https://esm.run/@mlc-ai/web-llm@0.2.89");
  const result=await webllm.CreateMLCEngine(model,{initProgressCallback:p=>{
    const progress=Number(p.progress);
    if(Number.isFinite(progress)&&progress>0)status("Preparing chat · "+Math.min(100,Math.round(progress*100))+"%");
    else status("Preparing chat on your device…");
  }});
  engine=result;status("Ready to chat.");return result;
 })();
 try{return await loadPromise}catch(e){loadPromise=null;throw e}
}
async function send(){
 const input=$("mg-voice-input");if(!active||busy||!input)return;
 const message=input.value.trim().slice(0,600);if(!message)return;
 input.value="";add("user",message);const response=add("assistant","Thinking…");
 const token=run;busy=true;controls();
 try{
  const local=await getModel();
  if(!active||run!==token)return;
  status("Thinking…");
  const emergency=/\b(suicid(?:e|al)|kill myself|end my life|self.harm|hurt myself)\b/i.test(message);
  if(emergency){const reply="I'm sorry you're dealing with this. If you might be in danger, please contact local emergency services or a crisis line now, and reach out to someone you trust who can stay with you.";if(response)response.textContent=reply;status("Here to listen.");return}
  const next=[...history,{role:"user",content:message}];
  const completion=await local.chat.completions.create({messages:[{role:"system",content:SYSTEM},...next.slice(-10)],temperature:.65,max_tokens:180});
  if(!active||run!==token)return;
  const reply=String(completion.choices?.[0]?.message?.content||"").trim()||"I'm listening. Would you like to tell me a bit more?";
  history=[...next,{role:"assistant",content:reply}].slice(-12);
  if(response)response.textContent=reply;
  status("Ready to chat.");
 }catch(e){
  if(active&&run===token){if(response)response.textContent="I couldn't respond just now. Please try sending your message again.";status(e instanceof Error?e.message:"Chat is temporarily unavailable.");console.error("MINDGAP companion:",e)}
 }finally{if(active&&run===token){busy=false;controls();input.focus()}}
}
function unmount(){active=false;run++;if(observer){observer.disconnect();observer=null}history=[];busy=false}
function mount(){
 unmount();const section=$("mg-voice-companion");if(!section)return;
 active=true;run++;controls();
 $("mg-voice-form").onsubmit=e=>{e.preventDefault();send()};
 $("mg-voice-clear").onclick=()=>{if(busy)return;history=[];const log=$("mg-voice-log");if(log)log.replaceChildren();add("assistant","New conversation. What's on your mind?");status(engine?"Ready to chat.":"Chat will be ready shortly.")};
 add("assistant","Hey. I'm here to listen. How has your day been?");
 if(engine){status("Ready to chat.");return}
 if(!("IntersectionObserver" in window)){getModel().catch(e=>status(e.message));return}
 observer=new IntersectionObserver(entries=>{if(!active||!entries.some(entry=>entry.isIntersecting))return;observer.disconnect();observer=null;getModel().catch(e=>status(e.message))},{rootMargin:"220px 0px",threshold:0});
 observer.observe(section);
}
window.mindgapCompanion={mount,unmount};
})();
