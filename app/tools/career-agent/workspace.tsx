"use client";

import { useEffect, useState } from "react";

type Job = { id:string; employer:string; title:string; url:string; location:string; mode:string; pay:string; active:boolean; status:string; receipt:string };
const storageKey = "nexus-career-queue-v1";
const empty = { employer:"", title:"", url:"", location:"", mode:"remote", pay:"", active:false };
const cities = ["tampa","palm harbor","oldsmar","clearwater"];
function policy(job:Job) {
  if (!job.active) return "Verify vacancy and eligibility";
  if (job.mode === "remote") return "Eligible if US remote and Florida accepted";
  if (!cities.includes(job.location.trim().toLowerCase())) return "Location review";
  if (!job.pay.trim()) return "Verify compensation";
  const p=Number(job.pay);
  if (!Number.isFinite(p)||p<0) return "Verify compensation";
  if(p>25) return "Eligible";
  if(job.mode==="hybrid"&&p>=20) return "Manual review";
  return "Excluded";
}
function validUrl(value:string) {try {const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}}
export default function CareerWorkspace(){
 const [jobs,setJobs]=useState<Job[]>([]);
 const [ready,setReady]=useState(false);
 const [draft,setDraft]=useState(empty);
 const [error,setError]=useState("");
 useEffect(()=>{try{const raw=JSON.parse(localStorage.getItem(storageKey)||"[]");if(Array.isArray(raw))setJobs(raw.filter((j:Job)=>typeof j.id==="string"&&typeof j.url==="string"&&validUrl(j.url)&&typeof j.employer==="string"&&typeof j.title==="string"&&typeof j.location==="string"&&typeof j.pay==="string"&&typeof j.status==="string"&&typeof j.receipt==="string"));}catch{}setReady(true);},[]);
 useEffect(()=>{if(ready)try{localStorage.setItem(storageKey,JSON.stringify(jobs));}catch{setError("Browser storage unavailable; export your queue before leaving.");}},[jobs,ready]);
 function add(){if(!draft.employer.trim()||!draft.title.trim()||!validUrl(draft.url)){setError("Enter employer, title and a valid HTTPS application link.");return;}if(jobs.some(j=>j.url===draft.url||(j.employer.toLowerCase()===draft.employer.toLowerCase()&&j.title.toLowerCase()===draft.title.toLowerCase()))){setError("Possible duplicate. Review the existing record.");return;}setJobs(old=>[...old,{...draft,id:crypto.randomUUID(),status:"pending",receipt:""}]);setDraft(empty);setError("");}
 function change(id:string,patch:Partial<Job>){setJobs(old=>old.map(j=>j.id===id?{...j,...patch}:j));}
 function exportQueue(){const u=URL.createObjectURL(new Blob([JSON.stringify(jobs,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="nexus-career-queue.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 return <section className="tools-section career-workspace">
 <p className="eyebrow">BROWSER-LOCAL / MANUAL EXECUTION</p>
 <div className="card-grid three"><article className="feature-card"><h2>{jobs.length}</h2><p>Queue records</p></article><article className="feature-card"><h2>{jobs.filter(j=>j.status==="reviewed").length}</h2><p>Human-reviewed receipts</p></article><article className="feature-card"><h2>{jobs.filter(j=>j.status==="blocked").length}</h2><p>Blocked records</p></article></div>
 <h2>New opportunity</h2>
 <form onSubmit={e=>{e.preventDefault();add();}} className="feature-card">
 <label>Employer <input required value={draft.employer} onChange={e=>setDraft({...draft,employer:e.target.value})}/></label>
 <label>Role <input required value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
 <label>Application URL <input required type="url" value={draft.url} onChange={e=>setDraft({...draft,url:e.target.value})}/></label>
 <label>Work arrangement <select value={draft.mode} onChange={e=>setDraft({...draft,mode:e.target.value})}><option value="remote">US remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label>
 <label>City (local roles) <input value={draft.location} onChange={e=>setDraft({...draft,location:e.target.value})}/></label>
 <label>Verified minimum hourly pay (USD; annual salary divided by 2080) <input type="number" min="0" step="0.01" value={draft.pay} onChange={e=>setDraft({...draft,pay:e.target.value})}/></label>
 <label><input type="checkbox" checked={draft.active} onChange={e=>setDraft({...draft,active:e.target.checked})}/> I verified the active opening, location and candidate eligibility.</label>
 <button className="tools-button" type="submit">Add to queue</button><p role="status">{error}</p>
 </form>
 <h2>Application queue</h2><button className="tools-button secondary" onClick={exportQueue}>Export local queue</button>
 {jobs.map(j=><article className="feature-card" key={j.id}><h3>{j.employer} — {j.title}</h3><p>{policy(j)} · {j.status}</p><a href={j.url} target="_blank" rel="noopener noreferrer">Open employer form ↗</a>
 <label>Execution status <select value={j.status} onChange={e=>change(j.id,{status:e.target.value})}><option value="pending">Pending</option><option value="blocked">Blocked / manual step</option><option value="sent">Reported sent; unverified</option>{j.status==="reviewed"&&<option value="reviewed">Human-reviewed receipt</option>}</select></label>
 <label>Receipt reference (non-sensitive) <input value={j.receipt} onChange={e=>change(j.id,{receipt:e.target.value,status:j.status==="reviewed"?"sent":j.status})}/></label>
 <button disabled={!j.receipt.trim()||j.status!=="sent"} onClick={()=>{if(window.confirm("Have you independently checked the employer confirmation against this exact role?"))change(j.id,{status:"reviewed"});}}>Mark receipt reviewed</button>
 <button onClick={()=>{if(window.confirm("Remove this queue record?"))setJobs(old=>old.filter(x=>x.id!==j.id));}}>Remove</button></article>)}
 <p className="tools-fineprint">Queue data remains in this browser profile. Receipt review is a human attestation, not independent automated proof. No automated submissions are enabled.</p>
 </section>;
}
