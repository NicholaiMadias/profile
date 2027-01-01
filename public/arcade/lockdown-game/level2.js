(function(root){
"use strict";
const initial=()=>({tick:0,items:{key:"you",fuse:"terra",antenna:"luna",cell:"nexus"},proposal:false,repair:false,powered:false,transmitted:false,evacuated:false,log:["SYSTEM: The shelter opens into a damaged relay chamber. A rescue beacon can guide everyone out."]});
function step(s,kind,value){
 const n=JSON.parse(JSON.stringify(s)),log=(t)=>n.log.push(t),has=x=>n.items[x]==="bench";
 if(n.evacuated)return n;
 if(kind==="tick"){
  n.tick++;
  if(n.tick===1){n.proposal=true;log("Luna: I propose we repair the relay, power it, then send a rescue signal. Terra, can you install the fuse?");}
  if(n.tick===2&&n.items.fuse==="terra"){n.items.fuse="nexus";log("Terra → Nexus: Take my fuse; test it with your power cell.");}
  if(n.tick===3&&n.items.fuse==="nexus"){n.items.fuse="bench";n.items.cell="bench";log("Nexus → Terra: Fuse tested. I shared the fuse and power cell at the relay bench.");}
  if(n.tick===4&&n.items.antenna==="luna"){n.items.antenna="bench";log("Luna → Terra: My antenna is on the bench. Please connect it after the fuse.");}
  if(n.tick>=5&&!n.repair&&has("fuse")&&has("antenna")){n.repair=true;log("Terra: The fuse and antenna are installed. Nexus, route the power cell through the relay.");}
  if(n.tick>=6&&n.repair&&!n.powered&&has("cell")){n.powered=true;log("Nexus: Relay powered. We still need your access key to authorize transmission.");}
 }else if(kind==="share"){
  if(n.items.key==="you"){n.items.key="bench";log("You: I shared the access key with the team.");}
 }else if(kind==="transmit"){
  if(!n.powered||!has("key"))log("SYSTEM: The relay needs power and your shared access key.");
  else if(value!=="314")log("SYSTEM: Signal code rejected. Inspect the monitor for the sequence.");
  else{n.transmitted=true;log("Luna: Rescue signal sent. Everyone, move to the exit together.");}
 }else if(kind==="escape"){
  if(n.transmitted&&["key","fuse","antenna","cell"].every(has)&&n.repair&&n.powered){n.evacuated=true;log("SYSTEM: Rescue confirmed. You, Terra, Luna, and Nexus escape together.");}
  else log("SYSTEM: The whole team must repair, power, authorize and transmit before leaving.");
 }
 return n;
}
const api={initial,step};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.Level2=api;
})(globalThis);
