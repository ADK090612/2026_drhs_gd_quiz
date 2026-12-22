import {floor,showExhibit,autoClose,checkBadge} from "./floor.js?v=4";
import {phoneURL,visitURL,visitTag,paint,loadReader,readQR} from "./codes.js";
import {theme} from "./theme.js";
const app=document.querySelector("#app");
const phone=document.body.dataset.mode==="phone";
const pagesKiosk=!phone&&location.origin===new URL(phoneURL).origin;
const base=phone||pagesKiosk?"https://drhs-gd-quiz-2026.giftedwolf16.chatgpt.site":"";
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
const deviceKey=(()=>{
  if(phone)return;
  let key=randomKey();
  try{
    const saved=localStorage.getItem("gd-kiosk-key");
    if(/^[a-f0-9]{64}$/.test(saved))key=saved;else localStorage.setItem("gd-kiosk-key",key);
  }catch{}
  return key;
})();
const originStation=phone?new URL(location.href).searchParams.get("station"):undefined;
let pendingTag=phone?visitTag(location.href):null;
window.addEventListener("hashchange",()=>{
  const tag=phone&&visitTag(location.href);
  if(!tag)return;
  history.replaceState(null,"",location.pathname+location.search);
  if(screen==="missions"&&state?.locked){dialog.close();visit(tag)}
  else if(["form","home","loading"].includes(screen))pendingTag=tag;
});
if(pendingTag)history.replaceState(null,"",location.pathname+location.search);
const source=phone?"phone":"kiosk";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icons={
  kiosk:'<rect x="3" y="3" width="18" height="14" rx="3"/><path d="M12 17v4M7 21h10M7 7h10"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  full:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5"/>',
  logout:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
  plus:'<path d="M12 5v14m-7-7h14"/>', x:'<path d="M6 6l12 12M6 18 18 6"/>',
  check:'<path d="m4 12 5 5 11-11"/>',
  edit:'<path d="m15 5 4 4M4 20l5-1L21 7l-4-4L5 15z"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 1 1 14 0v2M16 4a4 4 0 0 1 0 8m2 2q4 1 4 7"/>',
  list:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9 8h6m-6 4h6m-6 4h3"/>',
  qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zm11 0h3v3h4v4m-7-1v1m7-7v1"/>'
};
const icon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24">${icons[id]}</svg>`;
let account=null, info, state, ticket, screen="", activity=Date.now(), version=0, toastId;
const roles={master:"마스터",admin:"관리자",kiosk:"키오스크"};
const set=(id,fn)=>{const b=$("#"+id);if(b)b.onclick=fn};
function notice(msg){
  const n=$("#toast"); n.textContent=msg;n.hidden=false;clearTimeout(toastId);
  toastId=setTimeout(()=>{n.hidden=true},4200);
}
async function api(action,data={},device=false){
  let res,json;
  try{
    res=await fetch(base+(device?"/api/device":"/api/play"),{method:"POST",credentials:pagesKiosk?"include":phone?"omit":"same-origin",
      headers:{"Content-Type":"application/json",...(pagesKiosk?{"X-GD-Kiosk":"1"}:{})},body:JSON.stringify({...data,action}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
    json=await res.json();
  }catch{throw Error("서버에 연결할 수 없습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.")}
  if(!res.ok){
    if(res.status===401 && action!=="login" && account){account=null;home()}
    throw Object.assign(Error(json.error||"처리할 수 없습니다. 다시 시도해 주세요."),{status:res.status});
  }
  return json;
}
const staff=(action,data)=>api(action,data,true);
function submit(form,fn){
  form.onsubmit=async e=>{
    e.preventDefault(); if(form.getAttribute("aria-busy")==="true")return;
    const btn=form.querySelector('button[type="submit"]'),problem=form.querySelector('[role="alert"]');
    form.setAttribute("aria-busy","true");if(btn)btn.disabled=true;if(problem)problem.textContent="";
    try{await fn(Object.fromEntries(new FormData(form)),form)}
    catch(err){if(problem&&form.isConnected)problem.textContent=err.message;else notice(err.message)}
    finally{form.removeAttribute("aria-busy");if(btn)btn.disabled=false}
  };
}
app.innerHTML=`<header></header><main tabindex="-1"></main><div id="toast" hidden role="status"></div><dialog></dialog>`;
const main=$("main"), dialog=$("dialog");
if(!phone)import("./keyboard.js");
function modal(title,body){
  dialog.innerHTML=`<div class="bar"><h2>${esc(title)}</h2><button class="icon" aria-label="닫기" id="close">${icon("x")}</button></div>${body}`;
  set("close",()=>dialog.close());dialog.showModal();
}
dialog.addEventListener("close",()=>{if(!dialog.open)dialog.replaceChildren()});
function confirmAction(title,msg,label,fn){
  modal(title,`<p>${esc(msg)}</p><div class="actions"><button id="cancel">취소</button><button id="proceed" class="danger">${esc(label)}</button></div>`);
  set("cancel",()=>dialog.close());
  set("proceed",async e=>{e.currentTarget.disabled=true;dialog.close();try{await fn()}catch(err){notice(err.message)}});
}
async function logout(){
  await staff("logout"); account=null; home();
}
// Match drhs_kiosk: five logo taps to sign in, seven title taps to leave full screen.
const root=document.documentElement;
const fullElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
let resetQrTaps=()=>{};
function fullLayout(active){
  if(active!==root.classList.contains("immersive"))resetQrTaps();
  root.classList.toggle("immersive",active);
  if(active)window.scrollTo(0,0);
}
async function expand(){
  try{
    if(root.requestFullscreen)await root.requestFullscreen({navigationUI:"hide"});
    else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen();
  }catch{}
  fullLayout(true);
}
async function leave(){
  fullLayout(false);
  if(fullElement())try{await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch{}
}
for(const event of ["fullscreenchange","webkitfullscreenchange"])document.addEventListener(event,()=>fullLayout(!!fullElement()));
document.addEventListener("keydown",e=>{if(e.key==="Escape" && !document.querySelector("dialog[open]") && root.classList.contains("immersive"))leave()});
function multiTap(n,gap,callback){
  let taps=0,last=0;
  return ()=>{const time=Date.now();taps=time-last>gap?1:taps+1;last=time;if(taps===n){taps=0;callback()}};
}
function openMap(){
  modal("전시 배치도",'<div id="mapDialog"></div>');
  floor($("#mapDialog"),info.exhibits,{focus:info.exhibit?.index??-1});
  autoClose(dialog);
}
function header(){
  const admin=screen==="admin", kiosk=!phone && screen==="home";
  const wordmark="<b>0:</b> 공대";
  $("header").innerHTML=`<div class="mast"><div class="brand">${phone?`<a href="../" aria-label="공대 홈">${wordmark}</a>`:kiosk?`<button id="brand" aria-label="공대" type="button">${wordmark}</button>`:`<strong>${wordmark}</strong>`}<span>대륜고등학교</span></div>
    <div class="tools">${!phone&&screen==="home"&&info?.exhibits?.length?'<button class="quiet" id="showMap">배치도</button>':""}<button class="quiet" id="theme"></button>
    ${kiosk?`<button id="full" class="icon" title="전체 화면" aria-label="전체 화면">${icon("full")}</button>`:""}
    ${admin?`<button id="exit" class="quiet" aria-label="로그아웃">${icon("logout")}<span>로그아웃</span></button>`:""}</div></div>`;
  theme();set("full",expand);
  set("showMap",openMap);
  set("brand",multiTap(5,1600,login));
  set("exit",()=>confirmAction("로그아웃할까요?","이 기기의 관리자 세션을 종료합니다.","로그아웃",logout));
}
function draw(next,html){
  version++; screen=next; activity=Date.now();dialog.close();header();
  main.className=next;main.innerHTML=html;window.scrollTo(0,0);main.focus({preventScroll:true});
}
function login(){
  modal("관리자 로그인",`
    <p class="minor">기기 번호 ${esc(info.station)}</p><form autocomplete="off" id="auth"><label>아이디<input name="username" autocapitalize="off" maxlength="32" required autofocus></label>
    <label>비밀번호<input type="password" name="password" maxlength="128" autocomplete="off" required></label><p role="alert"></p>
    <button type="submit" class="primary wide">로그인</button></form>`);
  submit($("#auth"),async d=>{const data=await staff("login",d);if(pagesKiosk&&!(await staff("session")).account)throw Error("로그인을 유지할 수 없습니다. 브라우저의 사이트 데이터 설정을 확인해 주세요.");account=data.account;home()});
}
function bindKioskQR(){
  const tile=$("#enlargeStation");
  let count=0,timer;
  resetQrTaps=()=>{clearTimeout(timer);count=0};
  tile.onclick=async()=>{
    if(!root.classList.contains("immersive"))return qr();
    clearTimeout(timer);
    if(++count===5){
      resetQrTaps();
      await leave();
      if(tile.isConnected&&!dialog.open)login();
      return;
    }
    // Keep the QR still throughout a multi-tap gesture.
    timer=setTimeout(()=>{
      const single=count===1;
      resetQrTaps();
      if(single&&tile.isConnected&&!dialog.open)qr();
    },count===1?550:1000);
  };
}
function qr(){
  resetQrTaps();
  modal("미션 및 선물 받기",'<canvas class="qr" id="largeCode" aria-label="참여 QR 코드"></canvas>');
  autoClose(dialog);
  const code=$("#largeCode");
  if(!phone&&root.classList.contains("immersive")){
    code.style.touchAction="manipulation";
    code.onclick=multiTap(5,1000,async()=>{
      dialog.close();
      await leave();
      if(screen==="home"&&!dialog.open)login();
    });
  }
  paint(code,visitURL(info.station,info.exhibit?.tag)).catch(e=>{if(code.isConnected){dialog.close();notice(e.message)}});
}
const passKey="gd-quiz-mobile-v2";
function remember(value){
  if(!phone)return;
  try{
    if(!value)localStorage.removeItem(passKey);
    else localStorage.setItem(passKey,JSON.stringify({ticket,expires:value.expires}));
  }catch{if(value)notice("이 브라우저에서는 자동 저장을 사용할 수 없습니다.")}
}
function savedTicket(){
  if(!phone)return;
  try{
    const saved=JSON.parse(localStorage.getItem(passKey));
    if(saved?.expires>Date.now()&&/^[a-f0-9]{64}$/.test(saved.ticket))return saved.ticket;
    remember(null);
  }catch{}
}
function reset(){state=ticket=undefined}
async function home(){
  reset();draw("loading","퀴즈를 준비하고 있습니다.");
  const id=version;
  try{
    const [quiz,session]=await Promise.all([api("info",{deviceKey}),phone?null:staff("session")]);
    if(id!==version)return;
    info=quiz;account=session?.account||null;
    const saved=savedTicket();
    if(saved){
      try{
        const restored=await api("resume",{source,ticket:saved});
        if(id!==version)return;
        ticket=saved;state=restored;return enter();
      }catch(error){
        if(![404,410].includes(error.status))throw error;
        remember(null);
      }
    }
    if(account&&account.role!=="kiosk"){
      const {manage}=await import("./manage.js?v=14");
      if(id!==version)return;
      return await manage({base,staff,account,draw,main,submit,notice,modal,dialog,confirmAction,$,set,esc,icon,roles,home,deviceKey,logout,station:info.station});
    }
    const disabled=quiz.enabled?"":"disabled";
    const exhibit=info.exhibit,canPlay=info.kioskTotal>0;
    draw("home",`<section class="hero">
      <div class="copy">
        ${exhibit?`<div class="eyebrow">${esc(info.title)} ${canPlay?`· ${info.kioskTotal}문항`:""}</div>`:""}
        <h1 id="heading" class="${(exhibit?.title||quiz.title).length>8?"long":""}">${esc(exhibit?.title||info.title)}</h1>
        ${exhibit?`<button id="description" class="explain">설명 보기 <span aria-hidden="true">↗</span></button>`:`<p class="count">${phone&&quiz.exhibits?.length?`전시 ${quiz.exhibits.length}곳 · `:""}${phone?`총 ${quiz.total}문항`:`공통 ${info.kioskTotal}문항`}</p>`}
        ${!phone&&quiz.exhibits?.length?`<button id="fullMap" type="button" class="explain" aria-haspopup="dialog"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/></svg>전시 배치도</button>`:""}
        ${info.enabled?"":'<p>참여 마감</p>'}
      </div>
      ${phone?'<div id="visitorPlan"></div>':`<div class="station"><button class="qrTile" id="enlargeStation" aria-label="참여 QR 확대"><canvas id="stationCode"></canvas></button>
        </div>`}
    </section><div class="choices">
      ${phone?`<button class="primary" id="begin" ${disabled}>미션 시작하기</button>`:
      `<button class="primary" id="mobile" ${disabled}>${icon("phone")}미션 및 선물 받기</button>
      ${canPlay?`<button class="secondary" id="begin" ${disabled}>${icon("kiosk")}키오스크에서 풀기</button>`:""}`}
    </div>`);
    if(phone)floor($("#visitorPlan"),quiz.exhibits,{scan:register});
    if(!phone){
      set("fullMap",openMap);
      set("description",e=>showExhibit(e.currentTarget,exhibit));
      bindKioskQR();paint($("#stationCode"),visitURL(quiz.station,exhibit?.tag)).catch(e=>notice(e.message));
    }
    set("begin",register);set("mobile",qr);
    const back=multiTap(7,1350,leave),auth=multiTap(5,1600,login);
    if(!phone)set("heading",()=>root.classList.contains("immersive")?back():auth());
  }catch(e){
    if(id===version||screen==="admin"){
      draw("loading",`<div><p>${esc(e.message)}</p><button id="retry">다시 연결</button></div>`);
      set("retry",home);
    }
  }
}
function searchSchools(){
  const field=$("#school");
  modal("학교 찾기",`<iframe title="나이스 학교 검색" id="schoolPicker" referrerpolicy="no-referrer"></iframe><p class="hint" id="schoolError" hidden>검색할 수 없으면 창을 닫고 학교명을 직접 입력하세요.</p>`);
  const frame=$("#schoolPicker"),origin=new URL(phoneURL).origin;
  const timeout=setTimeout(()=>{if($("#schoolError"))$("#schoolError").hidden=false},6000);
  function receive(e){
    if(e.source!==frame.contentWindow||e.origin!==origin||!dialog.open)return;
    const msg=e.data;
    if(msg?.type==="schoolReady"){
      clearTimeout(timeout);$("#schoolError").hidden=true;
      frame.contentWindow.postMessage({type:"schoolStart",keyboard:!phone&&root.classList.contains("immersive"),query:field.value.trim().slice(0,40),theme:root.dataset.theme},origin);
    }
    if(msg?.type==="schoolActive")activity=Date.now();
    if(msg?.type==="schoolClose")dialog.close();
    if(msg?.type==="schoolPicked" && typeof msg.name==="string" && msg.name.length<=60){
      field.value=msg.name;dialog.close();if(!root.classList.contains("immersive"))$("#grade").focus();
    }
  }
  window.addEventListener("message",receive);
  dialog.addEventListener("close",()=>{clearTimeout(timeout);window.removeEventListener("message",receive)},{once:true});
  frame.src=phoneURL+"schools.html";
}
function register(){
  ticket=randomKey();
  draw("form",`<form autocomplete="off" id="register" class="panel">
    <div class="bar"><h2>참가자 정보</h2><button class="icon" id="back" type="button" aria-label="처음으로">${icon("x")}</button></div>
    ${phone?`<div id="importToggle" class="tools">
      <button type="button" class="selected" aria-pressed="true" id="newVisit">처음 참여</button>
      <button type="button" aria-pressed="false" id="importVisit" aria-label="기록 불러오기">기록 불러오기</button>
    </div>`:""}
    <div id="schoolBlock"><label for="school">학교</label><div id="groupRow"><input name="school" id="school" maxlength="60" placeholder="학교 이름" required><button type="button" id="schoolOpen">학교 검색</button></div></div>
    <div class="pair classFields"><label>학년<input id="grade" name="grade" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" placeholder="예) 2" required></label>
    <label>반<input id="classroom" name="classroom" inputmode="numeric" pattern="[0-9]{1,6}" placeholder="예) 3" maxlength="6" required></label>
    <label>번호<input name="number" inputmode="numeric" pattern="[0-9]{1,6}" maxlength="6" placeholder="예) 15" required></label></div>
    <label>이름<input name="name" maxlength="32" placeholder="이름" required></label>
    ${phone?`<div id="claimBlock" hidden>
      <p id="recordHint" role="status">키오스크 결과 QR 또는 기존 기기의 ‘기록 옮기기’ QR을 확인하세요.</p>
      <div class="actions"><button type="button" id="readVisitor">QR 스캔</button><button type="button" id="photoVisitor">QR 사진</button></div>
      <input type="file" id="recordImage" accept="image/*" hidden>
      <p class="minor">기록을 옮기면 이전 기기에서는 참여가 종료됩니다.</p>
    </div>`:""}
    <details><summary>개인정보 수집 및 이용 안내</summary><p>공대 부스는 참가자 확인과 채점, 순위 조회를 위해 학교, 학년, 반, 번호, 이름, 참가번호, 답안과 정오, 전시물 방문 기록, 종이비행기 이벤트 기록, 참여 시각과 경로를 저장합니다. 등록 7일 후 첫 서버 요청 시 삭제합니다. 학교 검색 시 학교명만 나이스 조회에 사용합니다. 휴대폰에는 복원용 임의 키가 저장됩니다. 등록을 원하지 않거나 조기 삭제가 필요하면 부스에 문의하세요. 만 14세 미만은 보호자와 부스에 문의하세요.</p></details>
    <p role="alert"></p><button class="primary wide" type="submit">동의하고 시작하기</button></form>`);
  for(const input of main.querySelectorAll('input[inputmode="numeric"]')){
    const clean=()=>{input.value=input.value.normalize("NFKC").replace(/\D/g,"").slice(0,input.maxLength)};
    input.oninput=e=>{if(!e.isComposing)clean()};
    input.oncompositionend=clean;
    input.onpaste=e=>{
      if(!e.clipboardData)return;
      const digits=e.clipboardData.getData("text").normalize("NFKC").replace(/\D/g,"");
      e.preventDefault();
      input.setRangeText(digits,input.selectionStart,input.selectionEnd,"end");clean();
    };
  }
  let importing=false,record;
  function acceptRecord(code){
    if(id!==version)return false;
    const badge=/^GDQ1-(\d{9})$/.exec(code);
    const move=/^GDM1-(\d{9})-([a-f0-9]{64})$/.exec(code);
    if(!badge&&!move)return false;
    record=move?{visitor:move[1],move:move[2]}:{visitor:badge[1]};
    $("#recordHint").textContent=move?"기기 이전 QR 인식 완료":"결과 QR 인식 완료";
    $("#register [role=alert]").textContent="";
    return true;
  }
  function mode(claim){
    importing=claim;
    $("#schoolBlock").hidden=$("#school").disabled=claim;
    $("#claimBlock").hidden=!claim;
    for(const id of ["newVisit","importVisit"]){
      const on=(id==="importVisit")===claim;
      $("#"+id).classList.toggle("selected",on);$("#"+id).setAttribute("aria-pressed",String(on));
    }
    $("#register [role='alert']").textContent="";
    $("#register [type='submit']").textContent=claim?"동의하고 기록 불러오기":"동의하고 시작하기";
  }
  set("newVisit",()=>mode(false));set("importVisit",()=>mode(true));
  set("readVisitor",()=>scanMission(acceptRecord));
  if(phone){
    const picker=$("#recordImage");
    set("photoVisitor",()=>picker.click());
    picker.onchange=async()=>{
      const file=picker.files[0];if(!file)return;
      let image;
      try{
        const reader=await loadReader();
        image=await createImageBitmap(file);
        if(!acceptRecord(readQR(document.createElement("canvas"),reader,image,image.width,image.height)))notice("기록을 옮길 QR 사진을 확인하세요.");
      }catch{notice("사진을 읽지 못했습니다. QR 스캔을 이용하세요.")}
      finally{image?.close();picker.value=""}
    };
  }
  set("back",home);set("schoolOpen",searchSchools);
  $("#school").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();searchSchools()}};
  const id=version;
  submit($("#register"),async d=>{
    if(importing&&!record)throw Error("결과 QR 또는 기기 이전 QR을 스캔하거나 사진에서 선택하세요.");
    const a=await api(importing?"claim":"start",{...d,...(importing?record:{}),consent:true,revision:info.revision,modified:info.modified,ticket,source,deviceKey,station:originStation});
    if(version===id){state=a;remember(a);enter()}
  });
}
async function enter(){
  if(!state.locked&&(!state.question||!state.missions.some(m=>!m.done))){pendingTag=null;return question()}
  if(pendingTag){const tag=pendingTag;pendingTag=null;return visit(tag)}
  if(state.locked)missions();else question();
}
async function visit(tag){
  const id=version;
  try{
    const updated=await api("visit",{source,ticket,tag});
    if(id!==version)return;
    state=updated;
    if(state.already)notice("이미 확인한 전시물입니다.");
    if(!state.locked)return question();
  }catch(e){if(id!==version)return;notice(e.message)}
  if(state.locked)missions();else question();
}
function flightButton(){
  if(!phone||info.flightMode==="off")return "";
  const time=info.flightMode==="time",value=time?state.flightTime:state.flightDistance;
  return `<button type="button" id="plane" class="flight wide"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 12 30 3 20 29 14 19 2 12ZM14 19 30 3 10 16 9 24 14 19"/></svg>
    <span>실외 · 종이비행기<small>${value?"내 기록 "+(value/100).toFixed(2)+(time?"초":"m"):"관리자에게 내 QR 보여주기"}</small></span><b>›</b></button>`;
}
function bindFlight(){
  const visitor=state.visitor;
  set("plane",async()=>{
    modal("종이비행기 이벤트",`<section class="flightCard center"><div class="demo" aria-hidden="true"><span>▦</span><b>▣</b></div>
      <h3>관리자에게 아래 QR을 보여 주세요.</h3>
      <p>실외에서 종이비행기를 접어 날리고 ${info.flightMode==="time"?"비행 시간을":"비행 거리를"} 기록하세요.</p>
      <canvas class="qr" id="flightQR" aria-label="종이비행기 참가 QR"></canvas><p>참가번호 ${esc(visitor)}</p>
      <p id="flightValue" role="status"></p></section>`);
    const box=$("#flightValue");
    let busy=false;
    async function refresh(){
      if(!box.isConnected||busy)return;
      busy=true;
      try{
        const [current,result]=await Promise.all([api("info"),api("resume",{ticket:savedTicket()||ticket,source})]);
        if(!box.isConnected)return;
        if(current.flightMode!==info.flightMode){dialog.close();return home()}
        const time=current.flightMode==="time",value=time?result.flightTime:result.flightDistance;
        if(value){
          box.textContent="내 기록 · "+(value/100).toFixed(2)+(time?"초":"m");
          if($("#plane small"))$("#plane small").textContent=box.textContent;
        }
      }catch{box.textContent="기록을 확인할 수 없습니다."}finally{busy=false}
    }
    const timer=setInterval(refresh,5000);
    dialog.addEventListener("close",()=>clearInterval(timer),{once:true});
    refresh();
    try{await paint($("#flightQR"),"GDQ1-"+visitor)}catch{box.textContent="참가번호로 조회하세요."}
  });
}
function bindTransfer(){
  if(!phone)return;
  const current=ticket||savedTicket();
  const button=document.createElement("button");
  button.type="button";button.className="quiet wide add";button.textContent="기록 옮기기";
  main.firstElementChild.append(button);
  button.onclick=async()=>{
    const id=version;
    button.disabled=true;
    try{
      const data=await api("transfer",{source,ticket:current});
      if(id!==version)return;
      modal("기록 옮기기",`<p>새 기기에서 ‘기록 불러오기’를 누르고 아래 QR을 스캔하세요.</p>
        <canvas id="moveQR" class="qr" aria-label="기기 이전 QR"></canvas>
        <p class="minor" id="moveTime">5분간 한 번만 사용할 수 있습니다. 다른 사람에게 공유하지 마세요.</p>`);
      const canvas=$("#moveQR");
      const expiry=setTimeout(()=>{if(canvas.isConnected){canvas.hidden=true;$("#moveTime").textContent="시간이 만료됐습니다. 다시 발급하세요."}},Math.min(300000,Math.max(0,data.until-Date.now())));
      dialog.addEventListener("close",()=>clearTimeout(expiry),{once:true});
      await paint(canvas,"GDM1-"+data.id+"-"+data.move);
    }catch(e){if(id===version){dialog.close();notice(e.message);if(e.status===404)home()}}
    finally{button.disabled=false}
  };
}
function missions(){
  const done=state.missions.filter(m=>m.done).length;
  draw("missions",`<section class="panel">
    <div class="bar"><h2>전시 미션</h2><b>${done} / ${state.missions.length}</b></div>
    <progress value="${done}" max="${state.missions.length}"></progress>
    <div id="missionPlan"></div>
    <button id="visit" class="wide primary">${icon("qr")}전시물 QR 스캔</button>
    ${flightButton()}
    <div class="bar add"><small>참가번호 ${esc(state.visitor)}</small><button id="signout" class="quiet">로그아웃</button></div></section>`);
  bindFlight();bindTransfer();
  floor($("#missionPlan"),state.missions,{progress:true,scan:()=>scanMission()});
  set("signout",()=>confirmAction("로그아웃할까요?","이 기기에서 이어서 참여할 수 없게 됩니다.","로그아웃",()=>{remember(null);home()}));
  set("visit",()=>scanMission());
}
async function scanMission(badge=null){
  modal(badge?"기록 불러오기":"전시물 QR 스캔",'<video id="lens" playsinline muted></video><p id="scanHint" role="status">카메라 연결 중…</p>');
  const video=$("#lens"),hint=$("#scanHint"),canvas=document.createElement("canvas");
  let timer,stream,closed=false;
  const stop=()=>{closed=true;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null};
  dialog.addEventListener("close",stop,{once:true});
  try{
    const reader=await loadReader();if(closed)return;
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
    if(closed||!dialog.open)return stop();
    video.srcObject=stream;await video.play();hint.textContent="";
    function check(){
      if(closed||!dialog.open||document.hidden){stop();if(dialog.open&&video.isConnected)dialog.close();return}
      if(video.readyState>=2&&video.videoWidth){
        const code=readQR(canvas,reader,video,video.videoWidth,video.videoHeight);
        if(code){
          if(badge){
            if(badge(code)){stop();dialog.close();return}
            hint.textContent="결과 QR 또는 기기 이전 QR을 스캔하세요.";
          }else{
          const tag=visitTag(code);
          if(tag){stop();dialog.close();visit(tag);return}
          hint.textContent="공대 전시물 QR을 스캔하세요.";
          }
        }
      }
      timer=setTimeout(check,220);
    }
    check();
  }catch{stop();video.hidden=true;hint.textContent=badge?"창을 닫고 QR 사진을 선택하세요.":"카메라 권한을 허용하거나 휴대폰 카메라로 QR을 스캔하세요."}
}
function question(){
  if(state.locked)return missions();
  const q=state.question;
  if(!q)return finish();
  const n=state.index+1;
  draw("question",`<form class="panel" autocomplete="off" id="respond">
    ${q.exhibit?`<h3>${esc(q.exhibit.title)} · 전시 퀴즈 ${q.exhibit.number} / ${q.exhibit.total}</h3>`:""}
    <div class="bar"><b class="accent">문제 ${n} / ${state.total}</b><button class="quiet" type="button" id="quit">그만 풀기</button></div>
    ${phone?"":`<small>참가번호 ${esc(state.visitor)}</small>`}
    <progress max="${state.total}" value="${n}"></progress><h2>${esc(q.prompt)}</h2>
    ${q.image?`<button type="button" class="questionPhoto" id="enlarge" aria-label="문제 이미지 확대"><img src="${base}/api/photo/${esc(q.image)}" alt="${esc(q.alt||"문제 이미지")}"></button>`:""}
    ${q.type==="short"?`<label>단답형<input name="answer" required maxlength="120" placeholder="답을 입력하세요" autocapitalize="off"></label>`:
    `<fieldset class="answers"><legend></legend>${q.options.map((v,i)=>`<label><input type="radio" name="answer" value="${i}" required><b>${i+1}</b><span>${esc(v)}</span></label>`).join("")}</fieldset>`}
    <p role="alert"></p><button class="primary wide" type="submit">${q.exhibit?"답안 제출":n===state.total?"제출하고 결과 보기":"제출하고 다음 문제"}</button></form>`);
  bindTransfer();
  if(q.image){
    set("enlarge",()=>modal("문제 이미지",`<img class="zoom" src="${base}/api/photo/${esc(q.image)}" alt="${esc(q.alt||"문제 이미지")}">`));
    $("#enlarge img").onerror=()=>{$("#enlarge").textContent="이미지 다시 불러오기";set("enlarge",question)};
  }
  set("quit",()=>confirmAction("여기서 그만 풀까요?","제출한 답은 서버에 남고 이 기기에서는 이어서 풀 수 없습니다.","그만 풀기",()=>{remember(null);home()}));
  const id=version;
  submit($("#respond"),async d=>{
    let a;
    try{a=await api("answer",{source,ticket,index:state.index,answer:q.type==="short"?d.answer:Number(d.answer)})}
    catch(e){if(!phone&&e.status===404&&version===id){await home();notice("이 기기에서의 참여가 종료되었습니다.");return}throw e}
    if(version===id){state=a;question()}
  });
}
function finish(){
  const visitor=state.visitor,thank=phone&&state.missions.length>0&&state.missions.every(m=>m.done);
  draw("finish",`<section class="panel center">
    ${thank?`<div class="thanks"><b>미션 모두 완료</b><h2>관람해 주셔서 감사합니다!</h2>
    <div class="visitMarks" aria-label="완료한 전시 미션">${state.missions.map(m=>`<span aria-label="${esc(m.title)} 완료">${m.index+1}${checkBadge}</span>`).join("")}</div>
    <p>선물 수령대에서 관리자에게 아래 QR 코드를 보여 주고 선물을 받으세요.</p></div>`:"<h2>퀴즈 결과</h2>"}
    <strong class="score">${state.score} / ${state.total}점</strong>
    <div class="marks">${state.marks.map((x,i)=>`<span class="${x?"yes":"no"}">${i+1}번 ${x?"정답":"오답"}</span>`).join("")}</div>
    <canvas id="badge" aria-label="결과 조회용 QR 코드"></canvas>
    <p class="serial">참가번호 <b>${esc(visitor)}</b></p>
    ${flightButton()}
    <button class="primary wide" id="done">${phone?"로그아웃":"처음으로"}</button>
    ${phone?"":'<p class="minor" id="countdown">30초 후 자동 종료</p>'}</section>`);
  bindFlight();bindTransfer();
  const canvas=$("#badge");
  paint(canvas,"GDQ1-"+visitor).catch(()=>{canvas.hidden=true});
  reset();set("done",()=>phone?confirmAction("로그아웃할까요?","이 기기에서 참가번호와 결과를 다시 열 수 없게 됩니다.","로그아웃",()=>{remember(null);home()}):home());
}
for(const e of ["keydown","pointerdown","input","touchstart"])document.addEventListener(e,()=>activity=Date.now(),{passive:true});
let polling=false;
setInterval(async()=>{
  const idle=Date.now()-activity;
  if(!phone && screen==="finish" && $("#countdown"))$("#countdown").textContent=Math.max(0,Math.ceil((30000-idle)/1000))+"초 후 자동 종료";
  if(!phone&&((["form","question"].includes(screen)&&idle>180000)||(screen==="finish"&&idle>30000)))return home();
  if(!phone && screen==="home" && idle>60000)for(const open of document.querySelectorAll("dialog[open]"))open.close();
  if(phone && state?.expires && Date.now()>state.expires){remember(null);return home()}
  if(account&&Date.now()>account.expires&&screen!=="loading")return home();
},1000);
setInterval(async()=>{
  if(polling||screen==="loading"||document.hidden)return;
  const id=version;polling=true;
  try{
    if(phone&&["missions","question","finish"].includes(screen)){
      const active=ticket||savedTicket();
      if(active)try{await api("resume",{source,ticket:active})}catch(e){
        if(e.status===404&&version===id){if(savedTicket()===active)remember(null);await home();notice("기록이 이전되었거나 만료되었습니다.")}
      }
    }
    if(account){
      const result=await staff("session");
      if(id!==version)return;
      if(result.account?.username!==account.username || result.account?.expires!==account.expires)return home();
    }
    if(!account&&!phone&&screen!=="home"){await api("info",{deviceKey})}
    if(screen==="home"){
      const fresh=await api("info",{deviceKey});
      if(id===version && !dialog.open && fresh.modified!==info.modified)return home();
    }
  }catch{if(screen==="admin"&&id===version)home()}
  finally{polling=false}
},20000);
document.addEventListener("visibilitychange",async()=>{
  if(document.hidden||!phone||screen!=="missions"||dialog.open)return;
  const id=version;
  if(savedTicket()!==ticket)return home();
  try{
    const fresh=await api("resume",{source,ticket});
    if(id===version&&!dialog.open&&JSON.stringify(fresh)!==JSON.stringify(state)){state=fresh;enter()}
  }catch(e){if(id===version)notice(e.message)}
});
window.addEventListener("pageshow",e=>{if(e.persisted)home()});
home();
