// Exercise the actual Worker handler against the migration, entirely in memory.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import {handleQuiz} from "../worker/quiz.mjs";
const mem=new DatabaseSync(":memory:");
for(const file of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort())
  mem.exec(readFileSync("drizzle/"+file,"utf8"));
const DB={
  prepare(sql){
    const st=mem.prepare(sql);
    return {bind(...args){return {first:()=>st.get(...args)??null,run:()=>st.run(...args),all:()=>({results:st.all(...args)})}}};
  },
  batch:arr=>arr.map(s=>s.all())
};
const blobs=new Map();
const env={DB,MASTER_PASSWORD:crypto.randomUUID(),BUCKET:{get:async k=>blobs.get(k),put:async(k,body)=>blobs.set(k,{body}),delete:async keys=>keys.forEach(k=>blobs.delete(k))}};
const host="https://drhs-gd-quiz-2026.giftedwolf16.chatgpt.site",mobile="https://adk090612.github.io";
async function send(path,action,data={},cookie="",status=200,origin=host) {
  const res=await handleQuiz(new Request(host+path,{method:"POST",headers:{origin,cookie,"content-type":"application/json"},body:JSON.stringify({action,...data})}),env);
  const body=await res.json();
  assert.equal(res.status,status,action+" "+res.status+" "+(body.error||""));
  if(path==="/api/play"&&origin===mobile)assert.equal(res.headers.get("access-control-allow-origin"),mobile);
  return {...body,cookie:res.headers.get("Set-Cookie")?.split(";")[0]};
}
const ops=(...args)=>send("/api/device",...args);
const play=(...args)=>send("/api/play",...args);
const login=async(username,password)=> (await ops("login",{username,password})).cookie;
const master=await login("ADK",env.MASTER_PASSWORD);
const password=crypto.randomUUID();
for(const role of ["operator","admin"])await ops("create",{username:role,role:"admin",label:role,password},master);
const old=await login("operator",password), kiosk=await login("operator",password), admin=await login("admin",password);
assert.equal((await ops("session",{},old)).account,null);
await ops("accounts",{},admin,403);
await ops("records",{},"",401);
await ops("login",{username:"ADK",password:"incorrect"},"",401);
await ops("accounts",{},master,403,mobile);
await ops("remove",{username:"ADK"},master,400);
await ops("create",{username:"admin",role:"admin",label:"name",password},master,409);
console.log("PASS device access, login replacement, permissions");
const quiz=await ops("quiz",{},admin);
const q={title:"QA",enabled:true,revision:quiz.revision,questions:[
  {type:"choice",prompt:"test",options:["one","two","three","four","five"],key:4},
  {type:"short",prompt:"short",keys:["a b","이진법"]}]};
await ops("publish",{...q,questions:[{...q.questions[0],key:5}]},admin,400);
await ops("publish",q,admin);
await ops("publish",q,master,409);
const pub=await play("info");
assert.equal(pub.total,2); assert.equal(pub.questions,undefined);
const ticket=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
const entry={consent:true,grade:"2",name:"시험참여",school:"예시",classroom:"1",number:"01",source:"phone",ticket:ticket(),revision:pub.revision};
const kentry={...entry,source:"kiosk",ticket:ticket()};
await play("start",kentry,"",403,mobile);
await play("start",{...entry,name:""},"",400,mobile);
await play("start",{...entry,number:"0"},"",400,mobile);
for(const invalid of ["문자","2반","2-1","0","-1","1.5","12a","2e4"]){
  for(const key of ["grade","classroom","number"])await play("start",{...entry,[key]:invalid},"",400,mobile);
}
const a=await play("start",entry,"",200,mobile);
assert.equal(a.question.options.length,5);assert.ok(!("key" in a.question));
await play("start",kentry,"",409);
const other={...entry,ticket:ticket()};await play("start",other,"",200,mobile);
await ops("publish",{...q,revision:pub.revision,enabled:false,questions:[{...q.questions[0],key:1}]},master);
await play("start",{...entry,ticket:ticket()},"",409,mobile);
console.log("PASS dynamic quiz, registration checks, CORS, stale edit, pause");
for(const [e,c,origin,ans] of [[entry,"",mobile,4],[other,kiosk,mobile,2]]){
  const p={source:e.source,ticket:e.ticket};
  await play("answer",{...p,index:0,answer:9},c,400,origin);
  const first=await play("answer",{...p,index:0,answer:ans},c,200,origin);
  assert.ok(!("keys" in first.question));
  const again=await play("answer",{...p,index:0,answer:0},c,200,origin);
  assert.deepEqual(first,again);
  const result=await play("answer",{...p,index:1,answer:c?"이진법":" A   b "},c,200,origin);
  assert.deepEqual(result.marks,[ans===4,true]);assert.equal(result.question,null);
}
const list=await ops("records",{},master);
assert.equal(list.totals.done,2);assert.equal(list.totals.hits,3);assert.equal(list.totals.answered,4);
assert.ok(list.rows.every(r=>!("contact" in r)));
const masked=await ops("records",{},admin);
assert.equal(list.rows[0].grade,"2");assert.ok(masked.rows.every(r=>!r.grade&&!r.contact&&!r.school&&r.name!==entry.name));
const rec={id:list.rows[0].id};
assert.ok(/^\d{9}$/.test(a.visitor));
assert.equal((await play("resume",entry,"",200,mobile)).score,2);
await ops("lookup",rec,"",401);
assert.equal((await ops("lookup",{id:"GDQ1-"+a.visitor},admin)).rank,1);
assert.equal((await ops("lookup",{id:a.visitor},master)).count,2);
assert.equal((await ops("lookup",{id:list.rows.find(r=>r.id!==a.visitor).id},master)).rank,2);
console.log("PASS resume, badge lookup, scoring and ranks");
assert.equal((await ops("detail",rec,admin)).items[0].value,undefined);
assert.ok((await ops("detail",rec,master)).items[0].value);
await ops("removeRecord",rec,admin,403);await ops("removeRecord",rec,master);
mem.exec("UPDATE attempts SET started=1");
assert.equal((await ops("records",{},master)).totals.total,0);
console.log("PASS grading, answer isolation, retries, snapshots, records, deletion and retention");
const deviceKey=ticket();
const station=(await play("info",{deviceKey})).station;
assert.equal((await play("info",{deviceKey})).station,station);
assert.notEqual(station,(await play("info",{deviceKey:ticket()})).station);
const testImg="UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
const {id:image}=await ops("photo",{image:testImg},admin);
await ops("photo",{image:testImg},"",401);
assert.equal((await handleQuiz(new Request(host+"/api/photo/"+image),env)).status,200);
const setup={...q,revision:(await ops("quiz",{},master)).revision,questions:[{...q.questions[0],image,alt:"테스트"}],
 missions:[{title:"제어",intro:"체험",stations:[station],required:true},{title:"제작",required:true},{title:"자율",required:false}]};
const revision=(await ops("publish",setup,admin)).revision;
const current=await ops("quiz",{},admin);
const [m1,m2]=current.missions;
assert.equal((await play("info",{deviceKey})).exhibit.tag,m1.tag);
assert.equal((await play("info",{deviceKey},"",200,mobile)).exhibit,undefined);
assert.ok(!JSON.stringify(await play("info")).includes(m1.tag));
const test={...entry,ticket:ticket(),revision,station};
const p=(action,data={},status=200)=>play(action,{...test,...data},"",status,mobile);
const locked=await p("start");assert.equal(locked.question,null);assert.equal(locked.missions.length,2);
assert.ok(!JSON.stringify(locked).includes(m1.tag));
await p("answer",{index:0,answer:4},403);
await p("visit",{tag:"1".repeat(32)},409);
assert.ok((await p("visit",{tag:m1.tag})).locked);
assert.ok((await p("visit",{tag:m1.tag})).already);
assert.equal((await p("resume")).missions[0].done,true);
const ready=await p("visit",{tag:m2.tag});assert.equal(ready.question.image,image);
assert.equal((await p("answer",{index:0,answer:4})).score,1);
const onsite={...kentry,deviceKey,ticket:ticket(),revision,modified:current.modified};
await play("start",onsite,"",409);
const score=await ops("lookup",{id:locked.visitor},admin);
assert.equal(score.rank,1);assert.equal(score.count,1);assert.equal(score.visits,2);
console.log("PASS photos, separate stations, hidden empty quiz, QR mission enforcement, duplicate scans");
const slide={image,body:"photo"};
const next={...current,missions:current.missions.map((m,i)=>({...m,slides:i===0?[slide,{body:"text"}]:[]})),questions:[...q.questions.map((x,i)=>({...x,mission:i})),{...q.questions[1],prompt:"공통"}]};
await ops("publish",next,admin);
const firstInfo=await play("info",{deviceKey});
assert.equal(firstInfo.exhibit.slides.length,2);
assert.equal(firstInfo.kioskTotal,1);
await ops("stations",{},"",401);
await ops("assign",{modified:firstInfo.modified,changes:[{id:station,index:1}]},"",401);
const devices=await ops("stations",{},admin);
assert.ok(devices.rows.some(d=>d.id===station&&d.index===0));
await ops("assign",{modified:firstInfo.modified,changes:[{id:station,index:1}]},admin);
const second=await play("info",{deviceKey});
assert.equal(second.revision,firstInfo.revision);assert.equal(second.exhibit.title,m2.title);
await ops("assign",{modified:firstInfo.modified,changes:[{id:station,index:0}]},master,409);
const local={...onsite,revision:second.revision,modified:second.modified,ticket:ticket()};
await play("start",{...local,modified:firstInfo.modified},"",409);
const opened=await play("start",local);
assert.equal(opened.total,1);assert.equal(opened.question.prompt,"short");
const ended=await play("answer",{...local,index:0,answer:"이진법"});
const move={...entry,visitor:opened.visitor,ticket:ticket(),school:undefined};
await play("claim",{...move,grade:"1"},"",404,mobile);
await play("claim",{...move,name:"다름"},"",404,mobile);
await play("claim",{...move,classroom:"3"},"",404,mobile);
assert.equal((await play("claim",move,"",200,mobile)).score,ended.score);
await play("claim",move,"",200,mobile);
await play("resume",local,"",404);
assert.equal((await play("resume",move,"",200,mobile)).visitor,opened.visitor);
await play("claim",{...move,ticket:ticket()},"",404,mobile);
console.log("PASS kiosk list, role-gated assignment, stable revision, kiosk subset, one-time mobile claim");
const path={...entry,ticket:ticket(),revision:second.revision};
const mobileStep=(action,data={},status=200)=>play(action,{...path,...data},"",status,mobile);
assert.ok((await mobileStep("start")).locked);
assert.equal((await mobileStep("visit",{tag:m2.tag})).question.prompt,"short");
assert.ok((await mobileStep("answer",{index:0,answer:"이진법"})).locked);
await mobileStep("answer",{index:1,answer:4},403);
assert.equal((await mobileStep("visit",{tag:m1.tag})).question.prompt,"test");
assert.equal((await mobileStep("answer",{index:1,answer:4})).question.prompt,"공통");
const end=await mobileStep("answer",{index:2,answer:"이진법"});
assert.equal(end.score,3);assert.equal(end.question,null);assert.ok(!end.locked);
assert.equal((await ops("lookup",{id:end.visitor},admin)).count,1);
assert.deepEqual((await ops("detail",{id:end.visitor},master)).items.map(x=>x.prompt),["short","test","공통"]);
const nowQuiz=await ops("quiz",{},master);
await ops("publish",{...nowQuiz,questions:[nowQuiz.questions[0]]},master);
path.revision=(await play("info")).revision;path.ticket=ticket();
await mobileStep("start");
await mobileStep("visit",{tag:m1.tag});
const wait=await mobileStep("answer",{index:0,answer:4});
assert.ok(wait.locked);assert.equal((await ops("lookup",{id:wait.visitor},admin)).rank,null);
assert.equal((await mobileStep("visit",{tag:m2.tag})).locked,false);
assert.equal((await ops("lookup",{id:wait.visitor},admin)).rank,1);
console.log("PASS slide retention, arbitrary scan order, exhibit quiz, common quiz, last scan, rank isolation");
await ops("flightMode",{mode:"distance"},admin,403);
const flight={id:wait.visitor,mode:"time",value:345};
await ops("flight",flight,"",401);
await ops("flight",flight,admin);
await ops("flight",flight,admin,409);
await ops("flightMode",{mode:"distance"},master);
await ops("flight",{...flight,previous:345},admin,409);
await ops("flight",{...flight,mode:"distance",value:650},admin);
const record=await ops("lookup",{id:wait.visitor},admin);
assert.equal(record.flightTime,345);assert.equal(record.flightDistance,650);
assert.equal((await mobileStep("resume")).flightDistance,650);
console.log("PASS flight roles, unit switching and persisted results");
await ops("revoke",{username:"operator"},master);assert.equal((await ops("session",{},kiosk)).account,null);
await ops("reset",{username:"admin",password:crypto.randomUUID()},master);
await ops("records",{},admin,401);
await ops("remove",{username:"admin"},master);
await ops("reset",{username:"ADK",current:env.MASTER_PASSWORD,password},master);
await ops("login",{username:"ADK",password:env.MASTER_PASSWORD},"",401);
assert.ok(await login("ADK",password));
console.log("PASS session revocation, password rotation, deletion");







