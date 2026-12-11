"use client";
import { useState } from "react";
type Question={id:string;topic:string;question:string;correct:string;explanation:string;reference:string};
type Topic=[string,{correct:number;total:number}];
const lessons:Record<string,string>={
"Licensing and certification":"Distinguish facility licensing from individual administrator certification. Review administrator qualifications, renewal, capacity changes, inspection procedures and corrective action.",
"Licensing and administration":"Review facility scope, administrator qualifications, substitute coverage, certification renewal and corrective action.",
"Admission and assessment":"Study preadmission appraisal, medical assessment, admission agreements, retention restrictions, changes in condition and lawful discharge.",
"Admission and planning":"Review admission criteria, individual service plans, functional capabilities and reassessment when needs change.",
"Resident rights and grievance handling":"Study dignity, privacy, autonomy, complaint channels, nonretaliation and eviction safeguards.",
"Resident rights":"Review privacy, dignity, communication, personal property, resident choice and complaint rights.",
"Dementia and cognitive support":"Review individualized routines, communication, distress triggers, wandering risks, staff training and applicable restrictions. Sudden changes warrant appropriate clinical assessment.",
"Medication assistance and health services":"Distinguish assistance from prescribing and clinical treatment. Study storage, records, authorized instructions, reporting errors and referral requirements.",
"Health and medication":"Review permitted medication assistance, storage, documentation, health changes, emergencies and referral to qualified professionals.",
"Hospice and restricted health conditions":"Review hospice waivers, retention requirements, restricted conditions, qualified care and coordination with authorized healthcare providers.",
"Personnel, training and supervision":"Study background clearance, qualifications, training records, shift coverage and supervision based on resident needs.",
"Staffing":"Review qualifications, clearance, training, personnel records and safe shift coverage.",
"Food service and daily living":"Review safe food storage, nutrition, individualized diets, allergies, activities and support for independence.",
"Food and daily living":"Review nutrition, dietary needs, food safety, hydration, meaningful activities and independence.",
"Emergency preparedness and physical environment":"Review emergency plans, evacuation assistance, drills, safe exits, equipment, hazards and continuity of care.",
"Safety and emergencies":"Review disaster plans, evacuation, hazards, fire safety, emergency contacts and continuity of services.",
"Reporting, records and financial accountability":"Study incident reporting, mandated reporting, resident records, confidentiality and safeguarding resident funds.",
"Records and reporting":"Review reportable incidents, mandated reporting, objective documentation, confidentiality and financial safeguards.",
"Operational ethics":"Apply resident safety, lawful care scope, confidentiality and corrective action to realistic management scenarios.",
"Applied administration":"Practice prioritizing safety, documenting decisions, respecting rights and checking current requirements."
};
export default function AdministratorStudyGuide({bank,topics,missed}:{bank:Question[];topics:Topic[];missed:string[]}){
 const [open,setOpen]=useState(false);
 const ordered=[...new Set(bank.map(q=>q.topic))].sort((a,b)=>{const rate=(t:string)=>{const r=topics.find(x=>x[0]===t)?.[1];return r?r.correct/r.total:1;};return rate(a)-rate(b);});
 return <section aria-label="Personalized study guide"><button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"Close study guide":"Open study guide"}</button>
 {open&&<div><h2>Administrator study guide</h2><p>{topics.length?"Your lowest-scoring topics appear first. Review missed concepts before retaking the exam.":"Study the topics below, then take the timed exam to personalize your review."}</p><p><a href="https://www.cdss.ca.gov/inforesources/community-care/administrator-certification">Official CDSS certification resources</a> · <a href="https://www.cdss.ca.gov/inforesources/letters-regulations/legislation-and-regulations/community-care-licensing-regulations">Current licensing regulations</a></p>{ordered.map(topic=>{const questions=bank.filter(q=>q.topic===topic);const result=topics.find(x=>x[0]===topic)?.[1];return <details key={topic}><summary>{topic}{result?" — "+result.correct+"/"+result.total:""}</summary><p>{lessons[topic]??"Review the cited official regulations and apply them to care scenarios."}</p><p>References: {[...new Set(questions.map(q=>q.reference))].join("; ")}</p><ul>{[...questions].sort((a,b)=>Number(missed.includes(b.id))-Number(missed.includes(a.id))).map(q=><li key={q.id}><strong>{q.question}</strong>{missed.includes(q.id)?" · Review priority":""}<p>{q.explanation}</p></li>)}</ul></details>})}<p>Study materials are unofficial; current regulations control. This guide does not confer certification.</p></div>}</section>;
}
