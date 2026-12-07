import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {profiles,workflow,makeMessages,readOutput} from "../public/nexus-browser/profiles.mjs";
test("mobile is a smaller one-pass model; desktop has four handoffs",()=>{
  assert.equal(workflow("mobile").length,1);
  assert.deepEqual(workflow("desktop").map(s=>s[0]),["Scout","Builder","Reviewer","Synthesizer"]);
  assert.ok(profiles.mobile.approx<profiles.desktop.approx);
  assert.throws(()=>workflow("__proto__"));
});
test("reference is not a system instruction; result accepts documented shapes only",()=>{
  const m=makeMessages("Task","untrusted string","Summarize",[]);
  assert.equal(m[0].role,"system");
  assert.ok(!m[0].content.includes("untrusted string"));
  assert.equal(JSON.parse(m[1].content).reference,"untrusted string");
  assert.equal(readOutput([{generated_text:" result "}]),"result");
  assert.equal(readOutput([{generated_text:[{role:"assistant",content:"result"}]}]),"result");
  assert.throws(()=>readOutput([{generated_text:[{role:"user",content:"not a result"}]}]));
});
test("lab assets are referenced and desktop ZIP is a valid archive header",()=>{
  const read=p=>readFileSync(new URL("../public/nexus-browser/"+p,import.meta.url));
  const html=read("index.html").toString();
  for(const name of ["lab.css","lab.mjs","Nexus-Browser-Team-v0.2-source.zip"]){
    assert.ok(html.includes("/nexus-browser/"+name));
    assert.ok(read(name).length>0);
  }
  assert.equal(read("Nexus-Browser-Team-v0.2-source.zip").subarray(0,4).toString("hex"),"504b0304");
});
