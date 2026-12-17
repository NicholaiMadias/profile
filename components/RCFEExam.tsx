"use client";
import { useEffect, useState } from "react";
import ExamResultsHistory from "./ExamResultsHistory";
type Question = {id:string; topic:string; question:string; correct:string; wrong:string[]; explanation:string; reference:string; referenceUrl?:string};
type Item = Question & {options:string[]};
type Answers = Record<string,string>;
const TOTAL=100, DURATION=120*60*1000;
function shuffle<T>(items:T[]):T[] { const a=[...items]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a; }

function Flashcards({bank}:{bank:Question[]}){
 const [deck,setDeck]=useState<Question[]>([]);
 const [pos,setPos]=useState(0),[revealed,setRevealed]=useState(false);
 const [known,setKnown]=useState<string[]>([]),[missed,setMissed]=useState<string[]>([]);
 function begin(){
  const groups=new Map<string,Question[]>();
  const seen=new Set<string>();
  for(const q of bank){const key=q.question.trim().toLowerCase();if(seen.has(key))continue;seen.add(key);const group=groups.get(q.topic)??[];group.push(q);groups.set(q.topic,group);}
  const buckets=Array.from(groups.values()).map(g=>shuffle(g));
  const selected:Question[]=[];
  while(selected.length<75&&buckets.some(g=>g.length)){for(const g of buckets){if(selected.length===75)break;const card=g.pop();if(card)selected.push(card);}}
  setDeck(shuffle(selected));setPos(0);setRevealed(false);setKnown([]);setMissed([]);
 }
 const card=deck[pos];
 function move(delta:number){setPos(p=>Math.max(0,Math.min(deck.length-1,p+delta)));setRevealed(false);}
 function rate(ok:boolean){if(!card||!revealed)return;setKnown(old=>ok?[...old.filter(id=>id!==card.id),card.id]:old.filter(id=>id!==card.id));setMissed(old=>!ok?[...old.filter(id=>id!==card.id),card.id]:old.filter(id=>id!==card.id));if(pos<deck.length-1)move(1);}
 return <section aria-label="RCFE flashcard study" style={{border:"1px solid currentColor",borderRadius:"12px",padding:"1rem",marginBottom:"1rem"}}>
 <h2>RCFE study flashcards</h2><p>Study 75 cards drawn from the practice question bank. No timer; study ratings stay in this tab.</p>
 {!card?<button disabled={bank.length<75} onClick={begin}>Start 75 flashcards</button>:<>
 <p role="status">Card {pos+1} of {deck.length} · Known {known.length} · Review {missed.length}</p>
 <p>{card.topic}</p><p><strong>{card.question}</strong></p>
 <button aria-expanded={revealed} onClick={()=>setRevealed(v=>!v)}>{revealed?"Hide answer":"Reveal answer"}</button>
 {revealed&&<div><p><strong>{card.correct}</strong></p><p>{card.explanation}</p><p>Study reference: {card.referenceUrl && (card.referenceUrl.startsWith("https://www.cdss.ca.gov/")||card.referenceUrl.startsWith("https://govt.westlaw.com/calregs/"))?<a href={card.referenceUrl} target="_blank" rel="noopener noreferrer">{card.reference}</a>:card.reference}</p><button onClick={()=>rate(true)}>Know it</button>{" "}<button onClick={()=>rate(false)}>Review again</button></div>}
 <p><button disabled={pos===0} onClick={()=>move(-1)}>Previous card</button>{" "}<button disabled={pos===deck.length-1} onClick={()=>move(1)}>Next card</button>{" "}<button onClick={()=>{setDeck(shuffle(deck));setPos(0);setRevealed(false);}}>Shuffle cards</button></p>
 <p><button disabled={!missed.some(id=>deck.some(q=>q.id===id))} onClick={()=>{setDeck(deck.filter(q=>missed.includes(q.id)));setPos(0);setRevealed(false);}}>Review missed cards</button>{" "}<button onClick={begin}>New 75-card session</button></p>
 </>}
 </section>;
}

export default function RCFEExam(){
 const [bank,setBank]=useState<Question[]>([]), [items,setItems]=useState<Item[]>([]), [answers,setAnswers]=useState<Answers>({});
 const [deadline,setDeadline]=useState(0), [now,setNow]=useState(0), [finished,setFinished]=useState(false), [index,setIndex]=useState(0);
 const [error,setError]=useState("");
 useEffect(()=>{let active=true;fetch("/rcfe-question-bank.json").then(r=>{if(!r.ok)throw Error("Question bank unavailable");return r.json();}).then((data:Question[])=>{if(!Array.isArray(data)||data.length<TOTAL||new Set(data.map(q=>q.id)).size!==data.length||data.some(q=>typeof q.correct!=="string"||!Array.isArray(q.wrong)||q.wrong.length!==3||new Set([q.correct,...q.wrong]).size!==4))throw Error("Invalid question bank");if(active)setBank(data);}).catch(()=>{if(active)setError("Unable to load questions. Please refresh.");});return()=>{active=false};},[]);
 useEffect(()=>{if(!deadline||finished)return;const tick=()=>{const t=Date.now();setNow(t);if(t>=deadline)setFinished(true);};tick();const timer=window.setInterval(tick,250);return()=>window.clearInterval(timer);},[deadline,finished]);
 const score=items.filter(q=>answers[q.id]===q.correct).length;
 const topics=Object.entries(items.reduce<Record<string,{correct:number;total:number}>>((acc,q)=>{const row=acc[q.topic]??{correct:0,total:0};row.total++;if(answers[q.id]===q.correct)row.correct++;acc[q.topic]=row;return acc;},{}));
 function start(adaptive=false){if(bank.length<TOTAL)return;const ranked=adaptive?[...topics].sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total).slice(0,3).map(x=>x[0]):[];const weak=shuffle(bank.filter(q=>ranked.includes(q.topic)));const priority=adaptive?weak.slice(0,30):[];const chosen=new Set(priority.map(q=>q.id));const selected=shuffle([...priority,...shuffle(bank.filter(q=>!chosen.has(q.id))).slice(0,TOTAL-priority.length)]);setItems(selected.map(q=>({...q,options:shuffle([q.correct,...q.wrong])})));setAnswers({});setIndex(0);setFinished(false);const t=Date.now();setNow(t);setDeadline(t+DURATION);}
 const remaining=Math.max(0,Math.ceil((deadline-now)/1000));
 const q=items[index];
 function choose(value:string){if(finished||Date.now()>=deadline){setFinished(true);return;}setAnswers(old=>({...old,[q.id]:value}));}
 return <section aria-label="RCFE practice exam" className="feature-card">
 {!finished && <p>Keep this tab open during your exam; refreshing or closing it resets your progress.</p>}
 {error&&<p role="alert">{error}</p>}
 {!items.length?<><Flashcards bank={bank}/><p>{bank.length?bank.length+" questions available; each attempt randomly selects 100.":"Loading question bank…"}</p><button disabled={bank.length<TOTAL} onClick={()=>start()}>Start 120-minute exam</button><ExamResultsHistory exam="rcfe" score={null}/></>:finished?<div>
 <h2>Results: {score} / {TOTAL} ({Math.round(score/TOTAL*100)}%)</h2><p role="status">{score>=70?"Practice pass":"More practice recommended"} · {Object.keys(answers).length} answered. Unanswered questions count as incorrect.</p>
 <ExamResultsHistory exam="rcfe" score={score} attemptId={deadline}/>
 <h3>Topic performance</h3><ul>{topics.map(([topic,r])=><li key={topic}>{topic}: {r.correct}/{r.total}</li>)}</ul>
 <button onClick={()=>start(true)}>Practice weak topics (100 questions)</button>{" "}<button onClick={()=>start()}>New randomized exam</button>
 <details><summary>Review answers and explanations</summary><ol>{items.map(item=><li key={item.id}><p><strong>{item.question}</strong></p><p>Your answer: {answers[item.id]??"Unanswered"} · {answers[item.id]===item.correct?"Correct":"Incorrect"}</p><p>Correct answer: {item.correct}</p><p>{item.explanation}</p><p>Study reference: {item.referenceUrl && (item.referenceUrl.startsWith("https://www.cdss.ca.gov/") || item.referenceUrl.startsWith("https://govt.westlaw.com/calregs/")) ? <a href={item.referenceUrl} target="_blank" rel="noopener noreferrer">{item.reference} ↗</a> : item.reference}</p></li>)}</ol></details>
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
