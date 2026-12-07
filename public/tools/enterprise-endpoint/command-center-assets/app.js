"use strict";
const repo = "https://github.com/NicholaiMadias/Code";
const root = repo + "/tree/main/enterprise-endpoint-toolkit";
const file = repo + "/blob/main/enterprise-endpoint-toolkit/";
const areas = ["PowerShell","Python","Workspace ONE","Microsoft Intune","Microsoft Graph","AI prompts","Reporting","GitHub Actions","Pester tests","Documentation"];
const statuses = ["Draft","Tested","Blocked","Published"];
const seed = [
 ["PowerShell","Script","Endpoint compliance audit","Run a sample object through the audit module.",file+"powershell/EndpointToolkit.psm1","Import-Module ./powershell/EndpointToolkit.psm1 -Force\n[pscustomobject]@{ deviceName='LAB-01'; complianceState='noncompliant'; lastSyncDateTime='2025-01-01T00:00:00Z' } | Get-EndpointComplianceAudit"],
 ["Python","Script","Run the sample audit","Generate a demo report using Python 3.11+ and sample inventory. Run from the toolkit folder.",root,"python -m pip install -e .\nendpoint-toolkit demo --out reports"],
 ["Workspace ONE","Script","Chrome version sensor","Windows-only sensor example. Tenant and live test result are Unknown.",file+"powershell/Sensors/Get-ChromeVersion.ps1","./powershell/Sensors/Get-ChromeVersion.ps1"],
 ["Microsoft Intune","Reference","Managed device inventory","Use the read-only Graph inventory command in a test tenant. Tenant access is Unknown.",file+"README.md#optional-live-read-only-inventory","endpoint-toolkit graph --out reports"],
 ["Microsoft Graph","Reference","Read-only inventory connector","Review paging and inventory permissions before a live run. Permission grant is Unknown.",file+"README.md#optional-live-read-only-inventory","DeviceManagementManagedDevices.Read.All"],
 ["AI prompts","Prompt","Review a compliance report","Use synthetic or redacted inventory for analysis.",file+"prompts/triage.md","Review this sanitized endpoint report. Summarize noncompliant and stale devices by platform. Keep missing compliance or check-in data Unknown. Cite the input fields behind each finding and propose read-only verification steps."],
 ["Reporting","Script","Generate JSON, CSV, and HTML","Inspect all outputs for consistent inventory counts and Unknown values.",file+"README.md#quick-start-python-311","endpoint-toolkit analyze --input examples/devices.json --out reports"],
 ["GitHub Actions","Reference","Toolkit CI runs","Open Actions and record a run URL, commit SHA, and result in Evidence & blockers.",repo+"/actions",""],
 ["Pester tests","Script","Run endpoint audit tests","Run from the toolkit directory with Pester 5 or later.",file+"tests/EndpointToolkit.Tests.ps1","Invoke-Pester ./tests/EndpointToolkit.Tests.ps1 -CI"],
 ["Documentation","Reference","Toolkit README and quick start","Review demo setup, read-only connector boundaries, and release instructions.",file+"README.md",""]
].map(([area,kind,title,summary,url,body],index)=>({id:"starter-"+index,area,kind,title,summary,url,body,status:"Draft"}));
const phases = [
 ["Implementation",["Code · Review the diff and confirm read-only behavior","Documentation · Update setup, examples, and known limits"]],
 ["Testing",["Code · Run Python unit tests and Pester","Evidence · Record results against the commit SHA"]],
 ["Publishing",["Secrets · Scan the diff, logs, and artifacts for credentials or device identifiers","Deployment · Link the release tag, artifact, and deployment target"]],
 ["Verification",["Deployment · Run the credential-free demo from the published revision","Evidence · Confirm output and log remaining blockers"]]
];
const initial = {records:seed,checks:{},evidence:[
 {id:"ci",title:"GitHub Actions run",kind:"Workflow run",result:"Unknown",url:repo+"/actions",revision:"",notes:"Record the exact toolkit run URL, commit SHA, and conclusion."},
 {id:"test",title:"Python and Pester test results",kind:"Test result",result:"Unknown",url:file+"README.md",revision:"",notes:"Attach a test log or workflow artifact and record pass/fail counts."},
 {id:"live",title:"Live connector readiness",kind:"Blocker",result:"Unknown",url:file+"README.md#optional-live-read-only-inventory",revision:"",notes:"Graph and Workspace ONE tenant access and permission grants are Unknown. The sample demo can run without live access."}
]};
const key = "endpoint-command-center-v1";
const fields = ["id","area","kind","title","summary","url","body","status","result","revision","notes"];
const credentialPattern = /AIza[\w-]{35}|gh[pousr]_[\w]{30,}|github_pat_[\w]{30,}|sk-(?:proj-)?[\w-]{24,}|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/;
const hasCredential = value => credentialPattern.test(value);
const displayValue = value => hasCredential(value) ? "" : value;

function readCollection(value, fallback) {
 if (!Array.isArray(value)) return structuredClone(fallback);
 return value.flatMap(item => {
  if (!item || typeof item.id !== "string" || typeof item.title !== "string") return [];
  return [Object.fromEntries(fields.map(field => [field, typeof item[field] === "string" ? item[field] : ""]))];
 });
}

function loadState() {
 try {
  const stored = JSON.parse(localStorage.getItem(key));
  if (!stored) return structuredClone(initial);
  return {
   records: readCollection(stored.records, initial.records),
   evidence: readCollection(stored.evidence, initial.evidence),
   checks: Object.fromEntries(phases.flatMap(([, items], phase) =>
    items.map((_, index) => {
     const id = phase + "-" + index;
     return [id, stored.checks?.[id] === true];
    })
   ))
  };
 } catch {
  return structuredClone(initial);
 }
}

const state = loadState();
let area = "", editing = null, collection = "records", toastTimer;
const byId = id => document.getElementById(id);
function element(tag, text, className) {
 const el = document.createElement(tag);
 if (text !== undefined) el.textContent = text;
 if (className) el.className = className;
 return el;
}
function button(label, action, className) {
 const el = element("button",label,className);
 el.type = "button";
 el.addEventListener("click",action);
 return el;
}
function link(url,label) {
 try {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
  const el = element("a",label+" ↗");
  el.href = parsed.href;
  el.target = "_blank";
  el.rel = "noopener noreferrer";
  return el;
 } catch { return null; }
}
function announce(message) {
 clearTimeout(toastTimer);
 byId("toast").textContent = message;
 toastTimer = setTimeout(()=>{byId("toast").textContent = "";},3500);
}
function save() {
 try { localStorage.setItem(key,JSON.stringify(state)); announce("Saved in this browser."); }
 catch { announce("Browser storage is unavailable. Changes last until this page closes."); }
}
function setFilters(nextArea = "", nextStatus = "", query = "") {
 area = nextArea;
 byId("status").value = nextStatus;
 byId("search").value = query;
 renderRecords();
}

const statControls = statuses.map(value => {
 const count = element("strong","0",value.toLowerCase());
 const control = button("", () => {
  setFilters("", byId("status").value === value ? "" : value);
  byId("records").scrollIntoView();
 }, "stat");
 control.append(count,element("span",value));
 byId("stats").append(control);
 return {value, control, count};
});
const areaControls = ["", ...areas].map(value => {
 const control = button(value || "All areas", () => {
  area = value;
  renderRecords();
 });
 byId("areas").append(control);
 return {value, control};
});

function renderRecords() {
 const status = byId("status").value;
 for (const {value, control, count} of statControls) {
  count.textContent = state.records.filter(record => record.status === value).length;
  control.setAttribute("aria-pressed", String(status === value));
 }
 for (const {value, control} of areaControls) {
  control.setAttribute("aria-pressed", String(area === value));
 }
 const query = byId("search").value.trim().toLowerCase();
 const records = state.records.filter(record =>
  (!area || record.area === area) &&
  (!status || record.status === status) &&
  [record.title,record.summary,record.area,record.kind,record.body]
   .map(displayValue).join(" ").toLowerCase().includes(query)
 );
 byId("recordCount").textContent = `${records.length} of ${state.records.length} records`;
 byId("clearFilters").disabled = !(area || status || query);
 byId("cards").replaceChildren(...(records.length ? records.map(record=>card(record,"records")) : [element("p","No records match these filters.","empty")]));
}
function card(record, type) {
 const isRecord = type==="records";
 const el = element("article",undefined,"card");
 const meta = element("div",undefined,"meta");
 const label = displayValue(isRecord ? record.status : record.result) || "Unknown";
 meta.append(element("span",isRecord ? displayValue(record.area)+" · "+displayValue(record.kind) : displayValue(record.kind)),element("span",label,"badge "+label.toLowerCase()));
 el.append(meta,element("h3",displayValue(record.title) || "Restricted entry"));
 if (Object.values(record).some(hasCredential)) {
  el.append(element("p","Credential-like content is hidden. Edit this entry to replace it with sanitized text.","evidence-detail"));
 }
 const description = displayValue(isRecord ? record.summary : record.notes);
 if (description) el.append(element("p",description,"evidence-detail"));
 if (!isRecord) el.append(element("p","Revision · "+(displayValue(record.revision)||"Unknown"),"evidence-detail"));
 const body = displayValue(record.body);
 if (isRecord && body) {
  const details = element("details");
  details.append(element("summary","View "+(record.kind==="Prompt"?"prompt":"snippet")),element("pre",body));
  details.append(button("Copy",async ()=>{
   try {await navigator.clipboard.writeText(body);announce("Copied.");}
   catch {announce("Clipboard unavailable. Select and copy the snippet.");}
  }));
  el.append(details);
 }
 const footer = element("div",undefined,"cardfoot");
 footer.append(link(displayValue(record.url),isRecord?"Source":"Evidence")||element("span","Link · Unknown","meta"),button("Edit",()=>openEditor(type,record)));
 el.append(footer);
 return el;
}
function renderEvidence() {
 byId("evidenceCards").replaceChildren(...(state.evidence.length?state.evidence.map(record=>card(record,"evidence")):[element("p","No evidence logged.","empty")]));
}
function updateProgress() {
 const total = phases.reduce((sum,[,items])=>sum+items.length,0);
 const completed = Object.values(state.checks).filter(Boolean).length;
 byId("progress").textContent = completed+" of "+total+" release checks complete";
}
function renderWorkflow() {
 byId("steps").replaceChildren(...phases.map(([title,items],index)=>{
  const section = element("article",undefined,"step");
  section.append(element("h3",title));
  items.forEach((item,itemIndex)=>{
   const label = element("label");
   const checkbox = element("input");
   const id = index+"-"+itemIndex;
   checkbox.type = "checkbox";
   checkbox.checked = Boolean(state.checks[id]);
   checkbox.addEventListener("change",()=>{state.checks[id]=checkbox.checked;save();updateProgress();});
   label.append(checkbox,element("span",item));
   section.append(label);
  });
  return section;
 }));
 updateProgress();
}
const recordFields = [
 ["title","Title","text"],["area","Section",areas],["kind","Type",["Script","Prompt","Reference"]],["status","Status",statuses],["summary","Notes or blocker","textarea"],["url","Source or supporting evidence URL","url"],["body","Script snippet or prompt","textarea"]
];
const evidenceFields = [
 ["title","Title","text"],["kind","Type",["Workflow run","Test result","Blocker","Deployment","Repository"]],["result","Result",["Unknown","Pass","Fail","Blocked","Resolved"]],["revision","Commit SHA, tag, or run ID","text"],["url","Evidence URL","url"],["notes","Result details, blocker, or next action","textarea"]
];
function openEditor(type, record) {
 collection = type;
 editing = record || null;
 byId("formTitle").textContent = record?"Edit "+(type==="records"?"record":"evidence"):type==="records"?"New record":"Log evidence";
 byId("remove").hidden = !record;
 byId("fields").replaceChildren(...(type==="records"?recordFields:evidenceFields).map(([name,label,spec])=>{
  const wrapper = element("label",label);
  const control = element(Array.isArray(spec)?"select":spec==="textarea"?"textarea":"input");
  control.name = name;
  if (Array.isArray(spec)) spec.forEach(value=>control.add(new Option(value,value)));
  else if (spec!=="textarea") control.type=spec;
  control.value = record ? displayValue(record[name]) : (name==="area"&&area?area:Array.isArray(spec)?spec[0]:"");
  if (name==="title") {control.required=true;control.maxLength=120;control.autofocus=true;}
  control.addEventListener("input",()=>control.setCustomValidity(""));
  if (name==="url") control.placeholder="https://…";
  wrapper.append(control);
  return wrapper;
 }));
 byId("editor").showModal();
}
function finishEdit() {
 save();
 byId("editor").close();
 renderRecords();
 renderEvidence();
 byId(collection === "records" ? "add" : "addEvidence").focus();
}
byId("editForm").addEventListener("submit",event=>{
 event.preventDefault();
 const record = Object.fromEntries([...new FormData(event.currentTarget)].map(([name,value])=>[name,value.trim()]));
 const title = event.currentTarget.elements.title;
 if (!record.title) {title.setCustomValidity("Enter a title.");title.reportValidity();return;}
 const flagged = Object.keys(record).find(name => hasCredential(record[name]));
 if (flagged) {
  const input = event.currentTarget.elements.namedItem(flagged);
  input.setCustomValidity("Remove credential-like text before saving.");
  input.reportValidity();
  return;
 }
 if (record.url&&!link(record.url,"Evidence")) {
  const input=event.currentTarget.elements.url;
  input.setCustomValidity("Enter an HTTPS link without embedded credentials.");
  input.reportValidity();
  return;
 }
 record.id = editing?.id || crypto.randomUUID();
 state[collection] = editing?state[collection].map(item=>item.id===record.id?record:item):[record,...state[collection]];
 if (!editing && collection === "records") {
  area = "";
  byId("status").value = "";
  byId("search").value = "";
 }
 finishEdit();
});
byId("remove").addEventListener("click",()=>{
 if (!editing||!confirm("Delete this entry?")) return;
 state[collection] = state[collection].filter(item=>item.id!==editing.id);
 finishEdit();
});
byId("close").addEventListener("click",()=>byId("editor").close());
byId("add").addEventListener("click",()=>openEditor("records"));
byId("addEvidence").addEventListener("click",()=>openEditor("evidence"));
statuses.forEach(value=>byId("status").add(new Option(value,value)));
byId("status").addEventListener("change",renderRecords);
byId("search").addEventListener("input",renderRecords);
byId("clearFilters").addEventListener("click",()=>{
 setFilters();
 byId("search").focus();
});
renderRecords();
renderEvidence();
renderWorkflow();
