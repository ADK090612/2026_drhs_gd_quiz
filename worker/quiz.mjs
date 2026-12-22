// Public play and device operations share one D1 database.
const PHONE = "https://adk090612.github.io";
const SITE = "https://drhs-gd-quiz-2026.giftedwolf16.chatgpt.site";
const hour = 3600000, retention = 7 * 24 * hour;
const demo = [
  {type:"choice", prompt:"전기 회로에서 전류의 세기를 나타내는 단위는 무엇일까요?", options:["볼트(V)", "암페어(A)", "옴(Ω)", "와트(W)"], key:1},
  {type:"short", prompt:"컴퓨터가 0과 1로 정보를 표현하는 수의 체계는 무엇일까요?", keys:["이진법","2진법","이진수","2진수","binary"]},
  {type:"choice", prompt:"서로 맞물린 톱니바퀴 두 개 중 하나가 시계 방향으로 돌면 다른 하나는 어느 방향으로 돌까요?", options:["시계 방향","반시계 방향"], key:1}
];
const encoder = new TextEncoder();
const hex = buf => Array.from(new Uint8Array(buf), x => x.toString(16).padStart(2,"0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(value) {
  return hex(await crypto.subtle.digest("SHA-256",encoder.encode(value)));
}
async function derive(password, salt) {
  const k = await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", salt:encoder.encode(salt), iterations:100000}, k, 256));
}
function same(a,b) {
  if (!a || !b || a.length !== b.length) return false;
  let d=0;
  for(let i=0;i<a.length;i++) d |= a.charCodeAt(i)^b.charCodeAt(i);
  return d===0;
}
class Issue extends Error { constructor(message, status=400){super(message);this.status=status} }
function check(ok, message="입력한 내용을 확인해 주세요.", status=400) {
  if (!ok) throw new Issue(message,status);
}
function field(v, max, label) {
  check(typeof v==="string" && v.trim() && v.length<=max && !/[\x00-\x1f\x7f]/.test(v),label+" 항목을 확인해 주세요.");
  return v.trim();
}
function userId(x) {
  const id=field(x,32,"아이디").toUpperCase();
  check(/^[A-Z0-9_-]{3,32}$/.test(id),"아이디는 영문, 숫자, 밑줄, 하이픈으로 3~32자까지 입력하세요.");
  return id;
}
const norm = s => s.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu," ");
function validateQuestions(items) {
  check(Array.isArray(items) && items.length>=1 && items.length<=40,"문항은 1~40개로 구성해 주세요.");
  const questions=items.map((q,i)=>{
    const n=(i+1)+"번";
    const prompt=field(q?.prompt,300,n+" 질문");
    const media={};
    if(q.mission!=null){
      check(Number.isInteger(q.mission)&&q.mission>=0&&q.mission<40,n+" 연결 미션을 확인하세요.");
      media.mission=q.mission;
    }
    if(q.image){
      check(isPhoto(q.image),n+" 이미지를 확인해 주세요.");
      media.image=q.image;
      media.alt=typeof q.alt==="string"?q.alt.trim().slice(0,160):"";
    }
    if(q.type==="short"){
      check(Array.isArray(q.keys)&&q.keys.length>0&&q.keys.length<=20,n+" 인정 답안을 1~20개 입력하세요.");
      const keys=q.keys.map(s=>field(s,120,n+" 정답"));
      return {...media,type:q.type,prompt,keys};
    }
    check(q.type==="choice" && Array.isArray(q.options) && q.options.length>=2 && q.options.length<=20,n+" 보기는 2~20개까지 가능합니다.");
    const options=q.options.map(s=>field(s,160,n+" 보기"));
    check(new Set(options.map(norm)).size===options.length,n+"에 중복된 보기가 있습니다.");
    check(Number.isInteger(q.key) && q.key>=0 && q.key<options.length,n+" 정답을 한 개 선택하세요.");
    return {...media,type:q.type,prompt,options,key:q.key};
  });
  check(encoder.encode(JSON.stringify(questions)).length<85000,"전체 문항의 길이를 줄여 주세요.");
  return questions;
}
const identityKey=s=>norm(s).replace(/[\s\p{Cf}]/gu,"");
function visitorFilter(filter={}){
  check(filter&&typeof filter==="object"&&!Array.isArray(filter));
  const terms=[],args=[];
  for(const [key,max] of [["school",60],["name",32],["grade",2],["classroom",6],["number",6]]){
    if(filter[key]==null||filter[key]==="")continue;
    const v=field(filter[key],max,"검색");
    if(key==="school"||key==="name"){
      const value=identityKey(v);check(value,"검색어를 확인하세요.");
      terms.push("instr("+key+"Key,?)>0");args.push(value);
    }else{
      check(/^\d+$/.test(v)&&+v>0,"학년, 반, 번호는 1 이상의 숫자로 입력하세요.");
      terms.push("CAST("+key+" AS INTEGER)=?");args.push(+v);
    }
  }
  return {where:terms.length?" WHERE "+terms.join(" AND "):"",args};
}
function profile(b) {
  const school=field(b.school,60,"학교(소속)"), name=field(b.name,32,"이름");
  const grade=field(b.grade,2,"학년");
  check(/^\d{1,2}$/.test(grade)&&+grade>0,"학년은 1 이상의 숫자로 입력하세요.");
  const classroom=field(b.classroom,6,"반"), number=field(b.number,6,"번호");
  check(/^\d{1,6}$/.test(classroom)&&+classroom>0,"반은 1 이상의 숫자로 입력하세요.");
  check(/^\d{1,6}$/.test(number) && +number>0,"번호는 1 이상의 숫자로 입력하세요.");
  return [school,classroom,number,name,grade];
}
function validateMissions(list,previous){
  check(Array.isArray(list)&&list.length<=40,"전시물을 40개까지 등록할 수 있습니다.");
  const devices=new Set(),tags=new Set();
  return list.map((x,i)=>{
    const title=field(x?.title,64,(i+1)+"번 전시물 이름");
    const intro=typeof x.intro==="string"?x.intro.trim():"";
    check(intro.length<=800,"전시물 소개를 800자 이내로 입력하세요.");
    const label=x.label?.trim()?field(x.label,100,"미션"):title+" 방문하기";
    const stations=[...new Set(String(x.stations||"").toUpperCase().split(/[\s,]+/).filter(Boolean))];
    check(stations.length<=30,"전시물 하나에 기기 30대까지 연결됩니다.");
    for(const device of stations){
      check(/^[A-F0-9]{12}$/.test(device),title+"의 기기 번호는 12자리입니다.");
      check(!devices.has(device),"하나의 기기를 여러 전시물에 연결할 수 없습니다.");
      devices.add(device);
    }
    const tag=previous.some(m=>m.tag===x.tag)?x.tag:random().slice(0,32);
    check(!tags.has(tag),"중복된 전시물입니다.");tags.add(tag);
    const details=typeof x.details==="string"?x.details.trim():"";
    check(details.length<=600,"미션 상세 안내를 600자 이내로 입력하세요.");
    const place=typeof x.place==="string"?x.place.trim():"";
    check(place.length<=70,"위치는 70자 이내로 입력하세요.");
    const spot=Number.isInteger(x.spot)&&x.spot>=0&&x.spot<5?x.spot:i%5;
    check(Array.isArray(x.slides??[])&&(x.slides??[]).length<=20,"전시물마다 슬라이드를 20장까지 등록할 수 있습니다.");
    const slides=(x.slides??[]).map(item=>{
      const image=item?.image||"",body=typeof item?.body==="string"?item.body.trim():"";
      check((!image||isPhoto(image))&&(image||body)&&body.length<=600,title+"의 빈 슬라이드를 수정하거나 삭제하세요.");
      return {image,body};
    });
    return {title,intro,label,stations,required:!!x.required,tag,details,place,spot,slides};
  });
}
function publicExhibit({title,intro,label,details,spot,place,required,slides},index){
  return {title,intro,label,details,spot,place,required,index,slides};
}
function kioskSet(q,station){
  const list=JSON.parse(q.missions);
  const index=list.findIndex(m=>m.stations.includes(station));
  const questions=JSON.parse(q.questions).filter(x=>index===-1?x.mission==null:x.mission===index);
  return {index,display:list[index],questions};
}
function publicQuiz(q) {
  return {flightMode:q.flightMode,title:q.title,enabled:!!q.enabled,total:JSON.parse(q.questions).length,revision:q.revision,modified:q.modified};
}
// Keep the stored question order stable. A scan unlocks just its own set,
// then common questions become available when the visit list is complete.
function nextItem(a) {
  const quiz=JSON.parse(a.questions),answers=JSON.parse(a.answers),goals=JSON.parse(a.missions),done=JSON.parse(a.checked);
  const asked=new Set(answers.map((x,i)=>x.item??i));
  if(!goals.length)return a.progress;
  for(const pos of done){
    const index=quiz.findIndex((q,i)=>q.mission===(goals[pos].index??pos)&&!asked.has(i));
    if(index!==-1)return index;
  }
  return done.length===goals.length?quiz.findIndex((q,i)=>!asked.has(i)):-1;
}
function view(a) {
  const quiz=JSON.parse(a.questions),q=quiz[nextItem(a)],answers=JSON.parse(a.answers);
  const done=JSON.parse(a.checked);
  const missions=JSON.parse(a.missions).map((m,i)=>({...publicExhibit(m,m.index??i),done:done.includes(i)}));
  const locked=!q&&missions.some(m=>!m.done);
  const question=q?{type:q.type,prompt:q.prompt,options:q.options,image:q.image,alt:q.alt}:null;
  if(q?.mission!=null&&missions.length){
    const group=quiz.filter(x=>x.mission===q.mission);
    const owner=missions.find(x=>x.index===q.mission);
    if(owner)question.exhibit={title:owner.title,number:group.indexOf(q)+1,total:group.length};
  }
  return {flightTime:a.flightTime,flightDistance:a.flightDistance,locked,missions,visitor:a.id,expires:a.started+retention,title:a.title,revision:a.revision,total:quiz.length,index:a.progress,score:a.score,question,marks:answers.map(x=>x.correct)};
}

function isPhoto(id){return typeof id==="string" && /^[a-f0-9]{64}$/.test(id)}
const photoPath=id=>"questions/"+id+".webp";
async function imageResponse(id,env){
  if(!isPhoto(id)||!env.BUCKET)return new Response(null,{status:404});
  const object=await env.BUCKET.get(photoPath(id));
  if(!object)return new Response(null,{status:404});
  return new Response(object.body,{headers:{
    "Content-Type":"image/webp","X-Content-Type-Options":"nosniff",
    "Cache-Control":"public, max-age=3600, immutable","Content-Security-Policy":"default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy":"cross-origin","Access-Control-Allow-Origin":PHONE
  }});
}
export async function handleQuiz(request,env) {
  const url=new URL(request.url), play=url.pathname==="/api/play";
  if(request.method==="GET" && url.pathname.startsWith("/api/photo/"))
    return imageResponse(url.pathname.slice("/api/photo/".length),env);
  const origin=request.headers.get("Origin"), local=url.hostname==="127.0.0.1"||url.hostname==="localhost";
  const headers=new Headers({"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff"});
  const reply=(data,status=200)=>Response.json(data,{headers,status});
  try {
    check(play || url.pathname==="/api/device","주소를 확인해 주세요.",404);
    const pages=origin===PHONE;
    const remoteKiosk=pages && request.headers.get("X-GD-Kiosk")==="1";
    const phone=pages&&!remoteKiosk;
    check((pages && (play || remoteKiosk || request.method==="OPTIONS")) || origin===SITE || origin===url.origin || (!origin && play),"허용되지 않은 요청입니다.",403);
    if(pages){
      headers.set("Access-Control-Allow-Credentials","true");
      headers.set("Access-Control-Allow-Origin",PHONE);
      headers.set("Access-Control-Allow-Methods","POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers","Content-Type, X-GD-Kiosk");
      headers.set("Access-Control-Max-Age","600");
    }
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
    check(request.method==="POST" && request.headers.get("content-type")?.split(";")[0]==="application/json","지원하지 않는 요청입니다.",405);
    const cap=play?4096:1200000;
    check(+request.headers.get("content-length")<=cap,"내용이 너무 깁니다.",413);
    const raw=await request.text();
    check(encoder.encode(raw).length<=cap,"내용이 너무 깁니다.",413);
    let b; try{b=JSON.parse(raw)}catch{throw new Issue("요청 형식을 확인하세요.")}
    check(b && typeof b.action==="string");
    const db=env.DB, now=Date.now(), action=b.action;
    check(db,"데이터베이스에 연결할 수 없습니다.",503);
    const sql=(s,...params)=>db.prepare(s).bind(...params);
    const one=(s,...params)=>sql(s,...params).first();
    const run=(s,...params)=>sql(s,...params).run();
    const many=async(s,...params)=>(await sql(s,...params).all()).results;
    const limit=async(kind,count,period)=>{
      const ip=request.headers.get("CF-Connecting-IP") || "shared";
      const bucket=await digest(kind+"/"+ip+"/"+Math.floor(now/period));
      const row=await one("INSERT INTO limits (bucket,hits,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",bucket,now+period);
      check(row.hits<=count,"요청이 많습니다. 잠시 후 다시 시도해 주세요.",429);
    };
    await db.batch([sql("DELETE FROM attempts WHERE started<=?",now-retention),sql("DELETE FROM limits WHERE expires<=?",now)]);
    async function current(){
      let row=await one("SELECT * FROM quiz WHERE id=1");
      if(!row) {
        await run("INSERT OR IGNORE INTO quiz (id,revision,title,enabled,questions,editor,modified) VALUES(1,1,?,1,?,'ADK',?)","공대 퀴즈",JSON.stringify(demo),now);
        row=await one("SELECT * FROM quiz WHERE id=1");
      }
      return row;
    }
    const cookieName=remoteKiosk?"__Host-gd_pages":local?"gd_test":"__Host-gd_device";
    const cookie=(request.headers.get("cookie")||"").split(/;\s*/).find(x=>x.startsWith(cookieName+"="))?.slice(cookieName.length+1);
    const setCookie=(v,seconds)=>headers.set("Set-Cookie",cookieName+"="+v+"; Path=/; HttpOnly; "+(remoteKiosk?"SameSite=None; Partitioned":"SameSite=Strict")+"; Max-Age="+seconds+(local?"":"; Secure"));
    const token=!phone && cookie && /^[a-f0-9]{64}$/.test(cookie)?await digest(cookie):"";
    const account=token?await one("SELECT username,label,role,expires FROM accounts WHERE token=? AND expires>?",token,now):null;
    const requireRole=(...roles)=>{
      check(account,"기기 로그인이 필요합니다. 다시 로그인해 주세요.",401);
      check(roles.includes(account.role),"이 기기에 권한이 없습니다.",403);
    };
    if(play){
      if(action==="info"){
        const q=await current(),info=publicQuiz(q);
        info.exhibits=JSON.parse(q.missions).map(publicExhibit);
        if(!phone && isPhoto(b.deviceKey)){
          const station=(await digest(b.deviceKey)).slice(0,12).toUpperCase();
          const {display,index,questions}=kioskSet(q,station);
          info.kioskTotal=questions.length;
          info.station=station;
          if(origin && !account){
            const known=await one("SELECT seen,kind FROM stations WHERE id=?",station);
            if(!known)await limit("stations",100,60000);
            if(!known||(known.kind!=="admin"&&now-known.seen>=14000)){
              await run("INSERT INTO stations(id,seen) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET seen=excluded.seen",station,now);
              if(!known)await run("DELETE FROM stations WHERE kind='kiosk' AND seen<?",now-24*hour);
            }
          }
          if(display)info.exhibit={...publicExhibit(display,index),tag:display.required?display.tag:undefined};
        }
        return reply(info);
      }
      check(action==="transfer" || action==="claim" || action==="start" || action==="answer" || action==="resume" || action==="visit");
      const kiosk=b.source==="kiosk";
      if(kiosk)check(!phone && !!origin,"키오스크에서 참여해 주세요.",403);
      else check(b.source==="phone" && phone,"공대 홈페이지에서 참여해 주세요.",403);
      check(typeof b.ticket==="string" && /^[a-f0-9]{64}$/.test(b.ticket));
      const ticket=await digest(b.ticket);
      const get=()=>one("SELECT * FROM attempts WHERE ticket=?",ticket);
      let a=await get();
      const goals=quiz=>JSON.parse(quiz.missions).map((m,i)=>({...publicExhibit(m,i),tag:m.tag})).filter(m=>m.required);
      if(action==="claim"){
        check(!kiosk && b.consent===true,"휴대폰에서 참가 정보를 확인해 주세요.",403);
        const [,room,no,name,grade]=profile({...b,school:"-"});
        const badge=field(b.visitor,9,"QR");
        const moving=b.move!=null;
        if(moving)check(isPhoto(b.move),"기기 이전 QR을 확인하세요.");
        const msg="학년, 반, 번호, 이름과 QR을 확인하세요. 만료되거나 사용한 QR은 다시 발급하세요.";
        check(/^\d{9}$/.test(badge),msg);
        if(!a){
          await limit("claim",60,60000);
          await limit("claim-"+badge,8,300000);
          const hash=moving?await digest(b.move):null;
          const prior=moving?await one("SELECT * FROM attempts WHERE id=? AND moveHash=? AND moveUntil>?",badge,hash,now)
            :await one("SELECT * FROM attempts WHERE id=? AND source='kiosk' AND claimed=0",badge);
          const clean=identityKey;
          check(prior&&(!prior.grade||Number(prior.grade)===Number(grade))&&Number(prior.classroom)===Number(room)&&Number(no)===Number(prior.number)&&clean(prior.name)===clean(name),msg,404);
          if(moving){
            a=await one("UPDATE attempts SET ticket=?,moveHash=NULL,moveUntil=NULL WHERE id=? AND ticket=? AND moveHash=? AND moveUntil>? RETURNING *",ticket,badge,prior.ticket,hash,now);
          }else{
            const missions=prior.completed?[]:goals(await current());
            // Move the original attempt once. This invalidates the kiosk's ability to answer.
            a=await one("UPDATE attempts SET ticket=?,claimed=1,missions=? WHERE id=? AND ticket=? AND claimed=0 AND progress=? RETURNING *",ticket,JSON.stringify(missions),badge,prior.ticket,prior.progress);
          }
        }
        check((a?.claimed||a?.source==="phone") && a.id===badge,msg,404);
        return reply(view(a));
      }
      if(action==="start" && !a){
        const values=profile(b), quiz=await current();
        check(b.consent===true,"참가 정보 수집 안내를 확인하세요.");
        const missions=kiosk?[]:goals(quiz);
        const station=kiosk&&isPhoto(b.deviceKey)?(await digest(b.deviceKey)).slice(0,12).toUpperCase():
          !kiosk && typeof b.station==="string" && /^[A-F0-9]{12}$/.test(b.station)?b.station:null;
        check(quiz.enabled,"지금은 참여가 중지되었습니다.",409);
        check(quiz.revision===b.revision,"퀴즈가 변경되었습니다. 처음 화면에서 다시 시작하세요.",409);
        const localSet=kiosk?kioskSet(quiz,station):null;
        if(kiosk){
          check(station && localSet.questions.length>0,"이 전시물에는 등록된 문제가 없습니다.",409);
          check(b.modified===quiz.modified,"전시 설정이 바뀌었습니다. 처음 화면에서 다시 시작하세요.",409);
        }
        const prompts=kiosk?JSON.stringify(localSet.questions):quiz.questions;
        const quizTitle=localSet?.display?.title??quiz.title;
        await limit("join",240,60000);
        const [school,room,no,name,grade]=values;
        const schoolKey=identityKey(school),nameKey=identityKey(name);
        check(schoolKey&&nameKey,"학교와 이름을 확인하세요.");
        const scope=kiosk?(localSet.display?.tag??"common"):"all";
        // Registration and exclusion share one SQLite statement to serialize simultaneous devices.
        const match="schoolKey=? AND nameKey=? AND CAST(grade AS INTEGER)=? AND CAST(classroom AS INTEGER)=? AND CAST(number AS INTEGER)=? AND (quizScope='all' OR ?='all' OR quizScope=?)";
        const matchArgs=[schoolKey,nameKey,+grade,+room,+no,scope,scope];
        for(let retry=0;!a&&retry<5;retry++){
          // Public badge numbers and private resume tickets are independent.
          const badge=String(100000000+crypto.getRandomValues(new Uint32Array(1))[0]%900000000);
          await run("INSERT OR IGNORE INTO attempts (ticket,id,source,device,school,classroom,number,name,grade,contact,consent,started,title,revision,questions,answers,progress,score,station,missions,schoolKey,nameKey,quizScope) SELECT ?,?,?,?,?,?,?,?,?,'',1,?,?,?,?,'[]',0,0,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM attempts WHERE "+match+")",
          ticket,badge,b.source,kiosk && account?.role==="kiosk"?account.username:null,...values,now,quizTitle,quiz.revision,prompts,station,JSON.stringify(missions),schoolKey,nameKey,scope,...matchArgs);
          a=await get();
          if(!a&&await one("SELECT 1 FROM attempts WHERE "+match+" LIMIT 1",...matchArgs))
            throw new Issue(kiosk?"이미 참여한 퀴즈입니다. 도움이 필요하면 관리자에게 문의하세요.":"이미 참여한 정보입니다. 기존 휴대폰에서 이어가거나 ‘기록 불러오기’를 이용하세요.",409);
        }
        check(a,"등록에 실패했습니다. 다시 시도해 주세요.",503);
      }
      check(a && (a.claimed?"phone":a.source)===b.source && (!kiosk || !a.device || a.device===account?.username),"참여 기록을 찾을 수 없습니다.",404);
      check(!kiosk||now-a.started<2*hour,"참여 시간이 만료되었습니다. 다시 시작해 주세요.",410);
      if(action==="transfer"){
        check(!kiosk,"방문자 기기에서만 이전할 수 있습니다.",403);
        const move=random(),until=Math.min(a.started+retention,now+300000);
        const row=await one("UPDATE attempts SET moveHash=?,moveUntil=? WHERE ticket=? RETURNING id",await digest(move),until,ticket);
        check(row,"이미 이전된 기록입니다.",404);
        return reply({move,id:row.id,until});
      }
      if(action==="start"||action==="resume")return reply(view(a));
      if(action==="visit"){
        check(!kiosk && typeof b.tag==="string" && /^[a-f0-9]{32}$/.test(b.tag),"공대 전시물 QR을 스캔하세요.");
        const idx=JSON.parse(a.missions).findIndex(m=>same(m.tag,b.tag));
        check(idx>=0,"이번 미션에 포함된 전시물이 아닙니다.",409);
        const updated=await one("UPDATE attempts SET checked=json_insert(checked,'$[#]',?),completed=CASE WHEN progress=json_array_length(questions) AND json_array_length(checked)+1=json_array_length(missions) THEN ? ELSE completed END WHERE ticket=? AND NOT EXISTS(SELECT 1 FROM json_each(checked) WHERE value=?) RETURNING *",idx,now,ticket,idx);
        const row=updated||await get();
        check(row,"참가 기록을 찾을 수 없습니다.",404);
        return reply({...view(row),already:!updated});
      }
      check(!view(a).locked,"모든 전시물의 QR을 스캔해 주세요.",403);
      check(Number.isInteger(b.index)&&b.index>=0&&b.index<=a.progress);
      if(b.index<a.progress)return reply(view(a)); // safe retry after a network failure
      const item=nextItem(a),q=JSON.parse(a.questions)[item];
      check(q,"이미 제출을 완료했습니다.",409);
      let correct,value;
      if(q.type==="choice"){
        check(Number.isInteger(b.answer)&&b.answer>=0&&b.answer<q.options.length,"보기를 선택하세요.");
        correct=q.key===b.answer; value=q.options[b.answer];
      }else{
        value=field(b.answer,120,"답안");
        correct=q.keys.some(k=>norm(k)===norm(value));
      }
      const answers=[...JSON.parse(a.answers),{value,correct,time:now,item}];
      const done=answers.length===JSON.parse(a.questions).length&&JSON.parse(a.checked).length===JSON.parse(a.missions).length;
      const updated=await one("UPDATE attempts SET progress=progress+1,score=score+?,answers=?,completed=? WHERE ticket=? AND progress=? RETURNING *",Number(correct),JSON.stringify(answers),done?now:null,ticket,b.index);
      const result=updated||await get();
      check(result,"참여가 종료되었습니다.",410);
      return reply(view(result));
    }
    if(action==="session")return reply({account});
    if(action==="login"){
      await limit("login",30,5*60000);
      const id=userId(b.username);
      check(typeof b.password==="string"&&b.password.length<=128 && b.password.length>0);
      let row=await one("SELECT * FROM accounts WHERE username=?",id);
      // The initial master secret is consumed only when the master row is absent.
      if(!row && id==="ADK" && env.MASTER_PASSWORD){
        const salt=random(), verifier=await derive(env.MASTER_PASSWORD,salt);
        await run("INSERT OR IGNORE INTO accounts (username,label,role,salt,verifier) VALUES ('ADK','마스터 기기','master',?,?)",salt,verifier);
        row=await one("SELECT * FROM accounts WHERE username=?",id);
      }
      const verifier=await derive(b.password,row?.salt||random());
      check(row && same(row.verifier,verifier),"아이디 또는 비밀번호를 확인해 주세요.",401);
      const rawToken=random(), duration=retention;
      const saved=await one("UPDATE accounts SET token=?,expires=? WHERE username=? AND verifier=? RETURNING username,label,role,expires",await digest(rawToken),now+duration,id,row.verifier);
      check(saved,"다시 로그인해 주세요.",409);
      if(account && account.username!==id)await run("UPDATE accounts SET token=NULL,expires=0 WHERE token=?",token);
      setCookie(rawToken,duration/1000);
      return reply({account:saved});
    }
    if(action==="logout"){
      if(token)await run("UPDATE accounts SET token=NULL,expires=0 WHERE token=?",token);
      setCookie("",0);return reply({ok:true});
    }
    requireRole("master","admin");
    if(action==="flightMode"){
      requireRole("master");
      check(["time","distance","off"].includes(b.mode));
      await run("UPDATE quiz SET flightMode=? WHERE id=1",b.mode);
      return reply({mode:b.mode});
    }
    if(action==="flight"){
      check(typeof b.id==="string"&&/^\d{9}$/.test(b.id));
      check(Number.isSafeInteger(b.value)&&b.value>=1&&b.value<=999999,"0.01부터 9999.99까지 입력하세요.");
      check(["time","distance"].includes(b.mode));
      const col=b.mode==="time"?"flightTime":"flightDistance";
      const row=await one("UPDATE attempts SET "+col+"=? WHERE id=? AND (SELECT flightMode FROM quiz WHERE id=1)=? AND "+col+" IS ? RETURNING id",b.value,b.id,b.mode,b.previous??null);
      check(row,"참가번호 또는 측정 기준과 기록이 바뀌었습니다. 다시 조회하세요.",409);
      return reply({ok:true});
    }
    const self=isPhoto(b.deviceKey)?(await digest(b.deviceKey)).slice(0,12).toUpperCase():null;
    if(action==="stations"){
      const q=await current(),missions=JSON.parse(q.missions);
      const rows=await many("SELECT id,seen FROM stations WHERE kind='kiosk' AND seen>=? ORDER BY seen DESC LIMIT 300",now-24*hour);
      const all=new Map(rows.map(r=>[r.id,r]));
      missions.forEach((m,index)=>{
        for(const id of m.stations)all.set(id,{id,seen:all.get(id)?.seen??null,index});
      });
      const currentKind=self?(await one("SELECT kind FROM stations WHERE id=?",self))?.kind:null;
      return reply({currentKind,modified:q.modified,now,rows:[...all.values()],missions:missions.map(publicExhibit)});
    }
    if(action==="deleteStation"||action==="deleteOffline"){
      const bulk=action==="deleteOffline",ids=bulk?b.ids:[b.id];
      check(self&&Array.isArray(ids)&&ids.length>0&&ids.length<=3000&&ids.every(id=>typeof id==="string"&&/^[A-F0-9]{12}$/.test(id)&&id!==self),"다른 키오스크를 선택하세요.");
      const q=await current(),missions=JSON.parse(q.missions);
      check(q.modified===b.modified,"목록이 변경되었습니다. 새로고침하세요.",409);
      const prior=await many("SELECT id,seen,kind FROM stations WHERE id IN (SELECT value FROM json_each(?))",JSON.stringify(ids));
      const known=new Map(prior.map(r=>[r.id,r])),assigned=new Set(missions.flatMap(m=>m.stations));
      const cutoff=now-65000;
      const remove=new Set(ids.filter(id=>{
        const row=known.get(id);
        return row?row.kind==="kiosk"&&row.seen<cutoff:assigned.has(id);
      }));
      if(!remove.size){
        if(bulk)return reply({removed:0});
        check(false,"이미 삭제되었거나 다시 연결된 기기입니다.",409);
      }
      for(const m of missions)m.stations=m.stations.filter(x=>!remove.has(x));
      const targets=JSON.stringify([...remove]),when=Math.max(now,q.modified+1);
      // Both writes share a transaction. Never remove an assignment if a heartbeat raced the read.
      const [,saved]=await db.batch([
        sql("DELETE FROM stations WHERE id IN (SELECT value FROM json_each(?)) AND kind='kiosk' AND seen<? AND (SELECT modified FROM quiz WHERE id=1)=? AND NOT EXISTS (SELECT 1 FROM stations WHERE id IN (SELECT value FROM json_each(?)) AND (kind!='kiosk' OR seen>=?))",targets,cutoff,b.modified,targets,cutoff),
        sql("UPDATE quiz SET missions=?,modified=?,editor=? WHERE id=1 AND modified=? AND NOT EXISTS (SELECT 1 FROM stations WHERE id IN (SELECT value FROM json_each(?))) RETURNING modified",JSON.stringify(missions),when,account.username,b.modified,targets)
      ]);
      check(saved.results[0],"다시 연결되었거나 목록이 바뀌었습니다. 새로고침하세요.",409);
      return reply({ok:true,removed:remove.size});
    }
    if(action==="resetStations"){
      requireRole("master");
      const q=await current(),missions=JSON.parse(q.missions);
      check(b.scope==="all"||b.scope==="unassigned");
      check(b.modified===q.modified,"기기 배정이 바뀌었습니다. 새로고침하세요.",409);
      if(b.scope==="all")for(const m of missions)m.stations=[];
      const keep=JSON.stringify(missions.flatMap(m=>m.stations));
      const [,result]=await db.batch([
        sql("DELETE FROM stations WHERE kind='kiosk' AND id NOT IN (SELECT value FROM json_each(?)) AND (SELECT modified FROM quiz WHERE id=1)=?",keep,b.modified),
        sql("UPDATE quiz SET missions=?,modified=?,editor=? WHERE id=1 AND modified=? RETURNING modified",JSON.stringify(missions),Math.max(q.modified+1,now),account.username,b.modified)
      ]);
      check(result.results[0],"기기 배정이 바뀌었습니다. 새로고침하세요.",409);
      return reply({ok:true});
    }
    if(action==="assign"){
      const q=await current(),missions=JSON.parse(q.missions);
      const conflict="기기 배정이나 미션이 변경되었습니다. 새로고침 후 다시 선택하세요.";
      check(b.modified===q.modified,conflict,409);
      check(Array.isArray(b.changes)&&b.changes.length>0&&b.changes.length<=300);
      const seen=new Set();
      for(const {id,index} of b.changes){
        check(typeof id==="string"&&/^[A-F0-9]{12}$/.test(id)&&!seen.has(id),"기기 번호를 확인하세요.");
        check(Number.isInteger(index)&&index>=(id===self?-2:-1)&&index<missions.length);
        seen.add(id);
        for(const m of missions)m.stations=m.stations.filter(x=>x!==id);
        if(index>=0)missions[index].stations.push(id);
      }
      const valid=validateMissions(missions,missions);
      const statements=[];
      const own=b.changes.find(x=>x.id===self);
      if(own)statements.push(sql("INSERT INTO stations(id,seen,kind) SELECT ?,?,? WHERE (SELECT modified FROM quiz WHERE id=1)=? ON CONFLICT(id) DO UPDATE SET seen=excluded.seen,kind=excluded.kind",self,now,own.index===-2?"admin":"kiosk",b.modified));
      statements.push(sql("UPDATE quiz SET missions=?,editor=?,modified=? WHERE id=1 AND modified=? RETURNING modified",JSON.stringify(valid),account.username,Math.max(q.modified+1,now),q.modified));
      const saved=(await db.batch(statements)).at(-1).results[0];
      check(saved,conflict,409);
      return reply(saved);
    }
    if(action==="photo"){
      check(env.BUCKET,"이미지 저장소에 연결할 수 없습니다.",503);
      await limit("upload/"+account.username,90,60000);
      check(typeof b.image==="string" && b.image.length<=1100000 && /^[a-zA-Z0-9+/]+={0,2}$/.test(b.image),"이미지 용량을 줄여 주세요.");
      let data;
      try{data=atob(b.image)}catch{throw new Issue("이미지 파일을 확인하세요.")}
      check(data.length>=30 && data.startsWith("RIFF") && data.slice(8,15)==="WEBPVP8","올바른 WebP 이미지가 아닙니다.");
      const id=random();
      await env.BUCKET.put(photoPath(id),Uint8Array.from(data,c=>c.charCodeAt(0)),{httpMetadata:{contentType:"image/webp"}});
      await run("INSERT INTO photos(id,expires) VALUES(?,?)",id,now+24*hour);
      return reply({id});
    }
    if(action==="quiz"){
      // Remove uncommitted or retired images only after all matching attempts have expired.
      if(env.BUCKET){
        const stale=await many("SELECT id FROM photos WHERE expires>0 AND expires<=? AND instr((SELECT questions || missions FROM quiz WHERE id=1),photos.id)=0 LIMIT 50",now);
        if(stale.length){
          await env.BUCKET.delete(stale.map(x=>photoPath(x.id)));
          await run("DELETE FROM photos WHERE id IN (SELECT value FROM json_each(?)) AND expires>0 AND expires<=?",JSON.stringify(stale.map(x=>x.id)),now);
        }
      }
      const q=await current();
      return reply({...publicQuiz(q),missions:JSON.parse(q.missions),questions:JSON.parse(q.questions),editor:q.editor,modified:q.modified});
    }
    if(action==="publish"){
      const title=field(b.title,36,"퀴즈 제목"), questions=validateQuestions(b.questions);
      check(typeof b.enabled==="boolean" && Number.isInteger(b.revision));
      const prior=await current();
      const missions=validateMissions(b.missions??JSON.parse(prior.missions),JSON.parse(prior.missions));
      check(b.modified===undefined||b.modified===prior.modified,"다른 기기에서 수정했습니다. 새로고침 후 다시 편집하세요.",409);
      const required=items=>JSON.stringify(items.filter(m=>m.required).map(m=>m.tag));
      const bump=Number(title!==prior.title||JSON.stringify(questions)!==prior.questions||required(missions)!==required(JSON.parse(prior.missions)));
      check(questions.every(q=>q.mission==null||missions[q.mission]?.required),"QR 퀴즈는 필수 미션에만 연결할 수 있습니다.");
      check(encoder.encode(JSON.stringify(missions)).length<=350000,"전시물 설명이나 슬라이드 분량을 줄여 주세요.");
      const ids=JSON.stringify([...new Set([...questions,...missions.flatMap(m=>m.slides)].map(q=>q.image).filter(Boolean))]);
      const media=await one("SELECT count(*) AS found FROM photos WHERE id IN (SELECT value FROM json_each(?)) AND (expires=0 OR expires>?)",ids,now);
      check(media.found===JSON.parse(ids).length,"첨부한 이미지가 만료되었습니다. 다시 첨부해 주세요.");
      const [saved]=await db.batch([
        sql("UPDATE quiz SET title=?,questions=?,missions=?,enabled=?,revision=revision+?,editor=?,modified=? WHERE id=1 AND revision=? AND modified=? RETURNING revision",
          title,JSON.stringify(questions),JSON.stringify(missions),Number(b.enabled),bump,account.username,Math.max(now,prior.modified+1),b.revision,prior.modified),
        sql("UPDATE photos SET expires=? WHERE expires=0 AND instr((SELECT questions || missions FROM quiz WHERE id=1),photos.id)=0",now+retention),
        sql("UPDATE photos SET expires=0 WHERE expires>0 AND instr((SELECT questions || missions FROM quiz WHERE id=1),photos.id)>0")
      ]);
      const updated=saved.results[0];
      check(updated,"다른 기기에서 퀴즈를 변경했습니다. 새로고침 후 다시 편집하세요.",409);
      return reply(updated);
    }
    if(action==="lookup"){
      const id=field(b.id,40,"참가번호").replace(/^GDQ1-/,"");
      check(/^\d{9}$/.test(id),"공대 퀴즈 QR이나 참가번호 9자리를 확인하세요.");
      const a=await one("SELECT id,source,flightTime,flightDistance,station,json_array_length(checked) AS visits,json_array_length(missions) AS goal,started,completed,title,revision,progress,score,json_array_length(questions) AS total,name,school,grade,classroom,number,answers FROM attempts WHERE id=?",id);
      check(a,"해당 번호의 참여 기록이 없습니다.",404);
      const stats=await one("SELECT count(*) AS count, count(CASE WHEN score>? THEN 1 END)+1 AS rank,count(CASE WHEN score=? THEN 1 END) AS tied FROM attempts WHERE revision=? AND questions=(SELECT questions FROM attempts WHERE id=?) AND completed IS NOT NULL",a.score,a.score,a.revision,id);
      const {answers,name,school,grade,classroom,number,...result}=a;
      return reply({...result,flightMode:(await current()).flightMode,...(account.role==="master"?{name,school,grade,classroom,number}:{name:name.slice(0,1)+"**"}),
        ...stats,rank:a.completed?stats.rank:null,marks:JSON.parse(answers).map(x=>x.correct)});
    }
    if(action==="records"){
      const page=Number.isInteger(b.page)&&b.page>=0&&b.page<100000?b.page:0;
      const {where,args}=visitorFilter(b.filter);
      const totals=await one("SELECT count(*) AS total,count(completed) AS done,coalesce(sum(score),0) AS hits,coalesce(sum(progress),0) AS answered FROM attempts"+where,...args);
      const rows=await many("SELECT id,source,flightTime,flightDistance,claimed,device,station,started,completed,title,revision,progress,score,json_array_length(questions) AS total,name,school,grade,classroom,number FROM attempts"+where+" ORDER BY started DESC,id DESC LIMIT 25 OFFSET ?",...args,page*25);
      return reply({totals,rows:account.role==="master"?rows:rows.map(({name,school,grade,classroom,number,...row})=>({...row,name:name.slice(0,1)+"**"}))});
    }
    if(action==="detail"){
      const a=await one("SELECT questions,answers FROM attempts WHERE id=?",field(b.id,40,"참여 번호"));
      check(a,"기록을 찾을 수 없습니다.",404);
      const questions=JSON.parse(a.questions);
      return reply({items:JSON.parse(a.answers).map((x,i)=>({prompt:questions[x.item??i].prompt,correct:x.correct,...(account.role==="master"?{value:x.value}:{})}))});
    }
    requireRole("master");
    if(action==="removeRecord"){
      await run("DELETE FROM attempts WHERE id=?",field(b.id,40,"참여 번호"));
      return reply({ok:true});
    }
    if(action==="accounts"){
      return reply({rows:await many("SELECT username,label,role,expires FROM accounts ORDER BY role='master' DESC,role,username")});
    }
    const id=userId(b.username);
    check(id!=="ADK" || action==="reset","마스터 계정은 삭제하거나 권한을 변경할 수 없습니다.");
    if(action==="create"||action==="reset"){
      check(typeof b.password==="string" && b.password.length>=10 && b.password.length<=128,"비밀번호는 10~128자로 설정하세요.");
      const salt=random(), verifier=await derive(b.password,salt);
      if(action==="create"){
        check(b.role==="admin");
        const label=field(b.label,32,"기기 이름");
        const created=await one("INSERT OR IGNORE INTO accounts (username,label,role,salt,verifier) VALUES (?,?,?,?,?) RETURNING username",id,label,b.role,salt,verifier);
        check(created,"이미 사용 중인 아이디입니다.",409);
      }else{
        if(id==="ADK"){
          await limit("reset",8,5*60000);
          const master=await one("SELECT salt,verifier FROM accounts WHERE username='ADK'");
          check(typeof b.current==="string" && b.current.length<=128 && same(master.verifier,await derive(b.current,master.salt)),"현재 비밀번호를 확인하세요.");
          setCookie("",0);
        }
        await run("UPDATE accounts SET salt=?,verifier=?,token=NULL,expires=0 WHERE username=?",salt,verifier,id);
      }
    }else if(action==="revoke")await run("UPDATE accounts SET token=NULL,expires=0 WHERE username=?",id);
    else if(action==="remove")await run("DELETE FROM accounts WHERE username=?",id);
    else throw new Issue("알 수 없는 작업입니다.");
    return reply({ok:true});
  }catch(e){
    if(e instanceof Issue)return reply({error:e.message},e.status);
    return reply({error:"서버 처리 중 오류가 발생했습니다. 다시 시도해 주세요."},500);
  }
}
