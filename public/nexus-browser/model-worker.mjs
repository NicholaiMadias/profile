import {profiles, workflow, makeMessages, readOutput} from "./profiles.mjs";

let model, active, busy = false;
self.onmessage = async ({data}) => {
  if (busy) return;
  if (!data || !Object.hasOwn(profiles,data.mode) || typeof data.task !== "string" ||
      !data.task.trim() || data.task.length > 1000 || typeof data.context !== "string" ||
      data.context.length > 1800) {
    self.postMessage({type:"error",message:"Enter a supported task and reference length."});
    return;
  }
  busy = true;
  let phase="load";
  let loadMs=0;
  try {
    const profile = profiles[data.mode];
    if (active !== data.mode || !model) {
      const start = performance.now();
      self.postMessage({type:"status",message:"Starting the local model runtime…"});
      if (model) { await model.dispose(); model=null; }
      const {env, pipeline} = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      model = await pipeline("text-generation", profile.model, {
        device:"wasm", dtype:"q8", revision:profile.revision,
        progress_callback: p => {
          if (p.status === "progress" && p.file?.endsWith(".onnx") && Number.isFinite(p.progress))
            self.postMessage({type:"status",message:"Loading model weights: " + Math.round(p.progress) + "%"});
        },
      });
      active = data.mode;
      loadMs=Math.round(performance.now()-start);
    }
    phase="run";
    const start=performance.now();
    const notes=[], steps=[];
    const reference=data.context.slice(0, profile.context);
    let output="";
    for (const [name, job] of workflow(data.mode)) {
      self.postMessage({type:"status", message:name + " is running on this device…"});
      const result = await model(makeMessages(data.task, reference, job, notes), {
        max_new_tokens:profile.tokens, do_sample:false, return_full_text:false,
      });
      output=readOutput(result);
      const tokenEstimate = model.tokenizer(output, {add_special_tokens:false}).input_ids?.size;
      notes.push({role:name, text:output.slice(0,400)});
      steps.push({name, outputTokens:Number.isFinite(tokenEstimate) ? tokenEstimate : null});
    }
    self.postMessage({type:"result", output, steps, loadMs, runMs:Math.round(performance.now()-start),
      model:profile.model, trimmed:reference.length < data.context.length});
  } catch {
    self.postMessage({type:"error",message:phase==="load"
      ? "The model could not load. Check Wi-Fi or try Mobile Lite in a current browser."
      : "The model did not finish. Try Mobile Lite with a shorter task, or use the desktop package."});
  } finally { busy=false; }
};
