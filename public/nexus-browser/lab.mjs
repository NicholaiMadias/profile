import {profiles} from "./profiles.mjs";
const $=id=>document.getElementById(id);
const manual=new URLSearchParams(location.search).get("mode");
$("mode").value=Object.hasOwn(profiles,manual) ? manual :
  (matchMedia("(max-width: 760px), (pointer: coarse)").matches ? "mobile" : "desktop");
let worker=null, timeout=null, running=false;
const show=text=>{ $("state").textContent=text; };
function updateMode(){
  const p=profiles[$("mode").value];
  $("model-note").textContent=p.label+" uses "+p.model.split("/")[1]+
    ". First use downloads about "+p.approx+" MB plus the browser runtime. Wi-Fi is recommended.";
  $("context").maxLength=p.context;
  $("context").setAttribute("placeholder", "Optional. Up to "+p.context+" characters in this mode.");
}
updateMode();
$("mode").addEventListener("change",updateMode);
function settle(restart=false){
  clearTimeout(timeout);
  running=false;
  $("run").disabled=false;
  $("mode").disabled=false;
  $("sample").disabled=false;
  $("cancel").hidden=true;
  $("task").readOnly=false;
  $("context").readOnly=false;
  if(restart && worker){worker.terminate();worker=null;}
}
$("sample").addEventListener("click",()=>{
  $("task").value="Summarize the rollout in two bullets. Include the next step.";
  $("context").value="A six-device pilot received the browser policy on Monday. Five devices checked in. The sixth is offline. The team will verify its policy before expanding the rollout.";
  $("task").focus();
});
$("cancel").addEventListener("click",()=>{
  settle(true); $("answer").textContent="No output was returned."; show("Run stopped.");
});
$("copy").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText($("answer").textContent);show("Copied.");}
  catch{show("Select and copy the output manually.");}
});
$("lab").addEventListener("submit",event=>{
  event.preventDefault();
  if(running)return;
  const mode=$("mode").value;
  const task=$("task").value.trim(), context=$("context").value.trim();
  if(!task||task.length>1000||context.length>profiles[mode].context){show("Check the task and reference text lengths.");return;}
  if(!("Worker" in window)||!("WebAssembly" in window)){
    show("This browser cannot run the local model. Try a current browser or the desktop ZIP.");return;
  }
  running=true; $("run").disabled=true; $("mode").disabled=true; $("sample").disabled=true;
  $("task").readOnly=true; $("context").readOnly=true; $("cancel").hidden=false; $("copy").hidden=true;
  $("answer").textContent="Waiting for model output…"; $("receipt").textContent="";
  show("Preparing the local model. Keep this tab open.");
  try{
    worker??=new Worker(new URL("./model-worker.mjs",import.meta.url), {type:"module"});
    worker.onmessage=({data})=>{
      if(!running)return;
      if(data.type==="status")show(data.message);
      if(data.type==="result"){
        $("answer").textContent=data.output;
        $("receipt").textContent=data.model.split("/")[1]+" · "+data.steps.map(s=>s.name).join(" → ")+
         " · "+(data.runMs/1000).toFixed(1)+" s inference"+
         (data.loadMs ? " · "+(data.loadMs/1000).toFixed(1)+" s loading" : "")+
         (data.trimmed ? " · reference shortened" : "");
        $("copy").hidden=false; show("Local run complete. Check the answer before using it."); settle();
      }
      if(data.type==="error"){$("answer").textContent="No output was returned.";show(data.message);settle(true);}
    };
    worker.onerror=()=>{if(running){$("answer").textContent="No output was returned.";show("Unable to start the model worker. Try another browser or the desktop ZIP.");settle(true);}};
    worker.postMessage({mode,task,context});
    timeout=setTimeout(()=>{if(running){$("answer").textContent="No output was returned.";show("The device did not finish in seven minutes. Try Mobile Lite, Wi-Fi, or the desktop ZIP.");settle(true);}},420000);
  }catch{
    $("answer").textContent="No output was returned.";
    show("The browser could not start the model. Use a current browser or desktop ZIP.");
    settle(true);
  }
});
