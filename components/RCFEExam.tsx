"use client";
import { useEffect, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { auth } from "../lib/firebase";
import AdministratorStudyGuide from "./AdministratorStudyGuide";
type Question = {id:string; topic:string; question:string; correct:string; wrong:string[]; explanation:string; reference:string};
type Item = Question & {options:string[]};
type Answers = Record<string,string>;
const TOTAL=100, DURATION=120*60*1000;
function shuffle<T>(items:T[]):T[] { const a=[...items]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a; }
export default function RCFEExam(){
 const [bank,setBank]=useState<Question[]>([]), [items,setItems]=useState<Item[]>([]), [answers,setAnswers]=useState<Answers>({});
 const [deadline,setDeadline]=useState(0), [now,setNow]=useState(0), [finished,setFinished]=useState(false), [index,setIndex]=useState(0);
 const [error,setError]=useState(""), [user,setUser]=useState<User|null>(null), [authMessage,setAuthMessage]=useState("");
 useEffect(()=>{let active=true;fetch("/rcfe-question-bank.json").then(r=>{if(!r.ok)throw Error("Question bank unavailable");return r.json();}).then((data:Question[])=>{if(!Array.isArray(data)||data.length<TOTAL||new Set(data.map(q=>q.id)).size!==data.length||data.some(q=>typeof q.correct!=="string"||!Array.isArray(q.wrong)||q.wrong.length!==3||new Set([q.correct,...q.wrong]).size!==4))throw Error("Invalid question bank");if(active)setBank(data);}).catch(()=>{if(active)setError("Unable to load questions. Please refresh.");});return()=>{active=false};},[]);
 useEffect(()=>{if(auth)return onAuthStateChanged(auth,setUser,()=>setAuthMessage("Sign-in unavailable; guest access remains open."));},[]);
 useEffect(()=>{if(!deadline||finished)return;const tick=()=>{const t=Date.now();setNow(t);if(t>=deadline)setFinished(true);};tick();const timer=window.setInterval(tick,250);return()=>window.clearInterval(timer);},[deadline,finished]);
 const score=items.filter(q=>answers[q.id]===q.correct).length;
 const topics=Object.entries(items.reduce<Record<string,{correct:number;total:number}>>((acc,q)=>{const row=acc[q.topic]??{correct:0,total:0};row.total++;if(answers[q.id]===q.correct)row.correct++;acc[q.topic]=row;return acc;},{}));
 function start(adaptive=false){if(bank.length<TOTAL)return;const ranked=adaptive?[...topics].sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total).slice(0,3).map(x=>x[0]):[];const weak=shuffle(bank.filter(q=>ranked.includes(q.topic)));const priority=adaptive?weak.slice(0,30):[];const chosen=new Set(priority.map(q=>q.id));const selected=shuffle([...priority,...shuffle(bank.filter(q=>!chosen.has(q.id))).slice(0,TOTAL-priority.length)]);setItems(selected.map(q=>({...q,options:shuffle([q.correct,...q.wrong])})));setAnswers({});setIndex(0);setFinished(false);const t=Date.now();setNow(t);setDeadline(t+DURATION);}
 const remaining=Math.max(0,Math.ceil((deadline-now)/1000));
 const q=items[index];
 function choose(value:string){if(finished||Date.now()>=deadline){setFinished(true);return;}setAnswers(old=>({...old,[q.id]:value}));}
 async function login(){if(!auth){setAuthMessage("Student Google sign-in is not configured yet. You can take the full exam without an account.");return;}try{await signInWithPopup(auth,new GoogleAuthProvider());setAuthMessage("Signed in. Results remain in this tab.");}catch{setAuthMessage("Sign-in unavailable. Continue as a guest.");}}
 return <section aria-label="RCFE practice exam" className="feature-card">
 <p>{auth?user?<><span>Signed in (optional). </span><button onClick={()=>{if(auth)void signOut(auth).catch(()=>setAuthMessage("Sign-out failed."));}}>Sign out</button></>:<button type="button" onClick={()=>void login()}>Log in with Google (optional)</button>:<><button type="button" onClick={()=>void login()}>Log in with Google (optional)</button> <span>Guest access available · student login setup pending</span></>}</p><p role="status">{authMessage}</p>
 <p>Results stay in this tab. No results are uploaded. Refreshing or closing the page resets the attempt.</p>
 {error&&<p role="alert">{error}</p>}
 {(!items.length||finished)&&(user?<AdministratorStudyGuide bank={bank} topics={finished?topics:[]} missed={finished?items.filter(q=>answers[q.id]!==q.correct).map(q=>q.id):[]}/>:<div><button type="button" onClick={()=>void login()}>Log in to open study guide</button><p>Optional account study mode. Guest exam remains free.</p></div>)}
 {!items.length?<><p>{bank.length?bank.length+" questions available; each attempt randomly selects 100.":"Loading question bank…"}</p><button disabled={bank.length<TOTAL} onClick={()=>start()}>Start 120-minute exam</button></>:finished?<div>
 <h2>Results: {score} / {TOTAL} ({Math.round(score/TOTAL*100)}%)</h2><p role="status">{score>=70?"Practice pass":"More practice recommended"} · {Object.keys(answers).length} answered. Unanswered questions count as incorrect.</p>
 <h3>Topic performance</h3><ul>{topics.map(([topic,r])=><li key={topic}>{topic}: {r.correct}/{r.total}</li>)}</ul>
 <button onClick={()=>start(true)}>Practice weak topics (100 questions)</button>{" "}<button onClick={()=>start()}>New randomized exam</button>
 <details><summary>Review answers and explanations</summary><ol>{items.map(item=><li key={item.id}><p><strong>{item.question}</strong></p><p>Your answer: {answers[item.id]??"Unanswered"} · {answers[item.id]===item.correct?"Correct":"Incorrect"}</p><p>{item.explanation}</p><p>Study reference: {item.reference}</p></li>)}</ol></details>
 </div>:<div>
 <p><strong>Time remaining: {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")}</strong> · Answered {Object.keys(answers).length}/{TOTAL}</p>
 <progress max={TOTAL} value={Object.keys(answers).length} aria-label="Questions answered"/>
 <h2>Question {index+1} of {TOTAL}</h2><p>{q.question}</p>
 <fieldset><legend>Select one answer</legend>{q.options.map(option=><label key={option} style={{display:"block",padding:"0.65rem 0"}}><input type="radio" name={q.id} checked={answers[q.id]===option} onChange={()=>choose(option)}/> {option}</label>)}</fieldset>
 <p><button disabled={index===0} onClick={()=>setIndex(i=>i-1)}>Previous</button>{" "}<button disabled={index===TOTAL-1} onClick={()=>setIndex(i=>i+1)}>Next</button>{" "}<button onClick={()=>{if(window.confirm("Submit now? Unanswered questions count as incorrect."))setFinished(true);}}>Submit exam</button></p>
 <label>Jump to question <select value={index} onChange={e=>setIndex(Number(e.target.value))}>{items.map((item,i)=><option key={item.id} value={i}>{i+1}{answers[item.id]?" · answered":""}</option>)}</select></label>
 </div>}
 </section>;
}
