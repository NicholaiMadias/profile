"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { reportArcadePoints } from "../../components/ArcadePoints";

const levels = [
 { title:"Pattern Planet", prompt:"What comes next? 2, 4, 8, 16, …", options:["24","32","34"], answer:1, fact:"Each number doubles." },
 { title:"Logic Lagoon", prompt:"Every glimmer is blue. This star is a glimmer. What follows?", options:["The star is blue","Every blue thing is a star","The star is red"], answer:0, fact:"The conclusion follows from the first two statements." },
 { title:"Word Forest", prompt:"Which word is an anagram of LISTEN?", options:["SILENT","LITTLE","LESSON"], answer:0, fact:"LISTEN and SILENT use the same letters." },
 { title:"Number Nebula", prompt:"A ship travels 12 light-minutes in 3 minutes. How far in 5 minutes at the same speed?", options:["15","20","24"], answer:1, fact:"At 4 units per minute, 5 minutes gives 20." },
 { title:"Science Station", prompt:"Which planet is known for its prominent rings?", options:["Mars","Saturn","Mercury"], answer:1, fact:"Saturn has a spectacular system of icy rings." },
 { title:"Code Canyon", prompt:"In a Bash pipeline, what does the | character do?", options:["Connects one command's output to another","Deletes a file","Starts a comment"], answer:0, fact:"A pipe connects standard output to standard input." },
 { title:"Strategy Summit", prompt:"A challenge costs 3 credits to enter and awards 8 credits. What is the net gain?", options:["3","5","11"], answer:1, fact:"Subtract the 3-credit entry cost from the 8-credit reward." }
];
const prizes = [{id:"badge",name:"Star Explorer badge",cost:100,icon:"✦"},{id:"ship",name:"Aurora starship",cost:200,icon:"🚀"},{id:"crown",name:"Seven-star crown",cost:350,icon:"👑"}];
type Save = {points:number; completed:number[]; inventory:string[]};
const blank:Save={points:0,completed:[],inventory:[]};
export default function SevenStars() {
 const [save,setSave]=useState<Save>(blank);
 const [ready,setReady]=useState(false);
 const [level,setLevel]=useState<number|null>(null);
 const [message,setMessage]=useState("");
 const [attempts,setAttempts]=useState(0);
 useEffect(()=>{try {const raw=localStorage.getItem("nexus-seven-stars-v1"); if(raw){const data=JSON.parse(raw); if(Number.isSafeInteger(data.points)&&data.points>=0&&Array.isArray(data.completed)&&Array.isArray(data.inventory)) setSave(data);}} catch {} setReady(true);},[]);
 useEffect(()=>{if(ready) localStorage.setItem("nexus-seven-stars-v1",JSON.stringify(save));},[save,ready]);
 function choose(i:number){setLevel(i);setMessage("");setAttempts(0);}
 function answer(i:number){if(level===null)return; const question=levels[level];if(i!==question.answer){setAttempts(a=>a+1);setMessage("Try again. Each star has a bonus for a first-try answer.");return;}
 const completed=save.completed.includes(level);
 if(!completed){const earned=50+(attempts===0?25:0);setSave(s=>({...s,points:s.points+earned,completed:[...s.completed,level]}));setMessage("Correct! You earned "+earned+" points. "+question.fact); reportArcadePoints("seven-stars", save.completed.length+1, 4000);} else setMessage("Correct! "+question.fact+" This star was already collected.");}
 function buy(id:string,cost:number){setSave(s=>s.inventory.includes(id)||s.points<cost?s:{...s,points:s.points-cost,inventory:[...s.inventory,id]});}
 return <main className="stars"><header><div><p className="eyebrow">NEXUS TOOLBOX / ARCADE</p><h1>Seven Stars</h1><p>Explore seven worlds, solve challenges, and spend your points in the star shop.</p></div><div className="balance"><strong>{save.points}</strong><span>points</span><small>{save.completed.length} / 7 stars collected</small></div></header><nav><Link href="/tools">Nexus Toolbox</Link><Link href="/arcade">Arcade</Link><a href="/model-lab">Model Lab</a></nav><section><h2>Your star map</h2><p>Choose any star. Earn 50 points for completing it and 25 bonus points for a first-try answer.</p><div className="map">{levels.map((x,i)=><button type="button" className={level===i?"star selected":"star"} key={x.title} onClick={()=>choose(i)}><span>{save.completed.includes(i)?"★":"☆"}</span><strong>{x.title}</strong><small>{save.completed.includes(i)?"Collected":"Explore"}</small></button>)}</div></section>{level!==null&&<section className="challenge"><p className="eyebrow">STAR CHALLENGE</p><h2>{levels[level].title}</h2><p>{levels[level].prompt}</p><div className="choices">{levels[level].options.map((option,i)=><button type="button" onClick={()=>answer(i)} key={option}>{option}</button>)}</div><p role="status">{message}</p></section>}<section><h2>Star shop</h2><p>Unlock collectibles with points earned in this browser.</p><div className="shop">{prizes.map(x=><article key={x.id}><span>{x.icon}</span><h3>{x.name}</h3><p>{x.cost} points</p><button type="button" disabled={!ready||save.points<x.cost||save.inventory.includes(x.id)} onClick={()=>buy(x.id,x.cost)}>{save.inventory.includes(x.id)?"Unlocked":"Unlock"}</button></article>)}</div></section><p className="note">Progress and collectibles are stored in this browser. Points are game rewards and do not purchase real goods or hosting.</p><style>{`
.stars{max-width:1100px;margin:auto;padding:clamp(24px,5vw,64px) 20px 80px;color:#eaf7f2}.stars header{display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap}.stars h1{font-size:clamp(3rem,8vw,6rem);line-height:1;margin:.2em 0}.stars h2{font-size:1.8rem}.stars p{max-width:65ch;line-height:1.6}.stars .eyebrow{color:#72e5b2;letter-spacing:.12em;font-weight:700}.balance{border:1px solid #41665c;background:#142b26;border-radius:18px;padding:20px;display:grid;min-width:170px}.balance strong{font-size:2.5rem;color:#b9ffb3}.balance small{margin-top:8px}.stars nav{display:flex;gap:24px;flex-wrap:wrap;margin:30px 0}.stars a{color:#9ef0ce}.stars section{margin:44px 0}.map,.shop{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}.star,.shop article,.challenge{background:#142720;border:1px solid #375c4c;border-radius:16px;padding:20px;color:inherit}.star{display:grid;gap:8px;text-align:left;cursor:pointer;min-height:150px}.star span{font-size:2.4rem;color:#f6d977}.star small{color:#c3d6cb}.star.selected{outline:2px solid #9ff2b3}.challenge{padding:25px}.choices{display:flex;gap:10px;flex-wrap:wrap}.choices button,.shop button{background:#b7edac;color:#10251a;border:0;border-radius:8px;padding:12px 16px;font-weight:700;cursor:pointer}.shop button:disabled{opacity:.55;cursor:default}.shop article>span{font-size:2rem}.note{color:#b9ccc2;font-size:.9rem}
`}</style></main>;
}
