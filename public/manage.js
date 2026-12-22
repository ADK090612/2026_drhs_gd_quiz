import {floor,locations} from "./floor.js?v=4";
import {paint,visitURL,loadReader,readQR} from "./codes.js";
// Loaded only on the Sites management screen. Every operation checks the device role on the server.
export async function manage(ctx){
  const {staff,account,draw,main,submit,notice,modal,dialog,confirmAction,$,set,esc,icon,roles,home,station}=ctx;
  const master=account.role==="master";
  let dirty=false,seq=0,quiz,tab="quiz",page=0,filterRecords={};
  const date=ms=>new Date(ms).toLocaleString("ko-KR",{timeZone:"Asia/Seoul",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false});
  const tabs=[["quiz","edit","퀴즈 편집"],["stations","kiosk","기기 관리"],["records","list","참여 기록"],...(master?[["accounts","users","계정 관리"]]:[])];
  const button=(id,label,cls="")=>`<button type="button" class="${cls}" id="${id}">${label}</button>`;
  draw("admin",`<span class="accent">${esc(account.username)} · ${roles[account.role]}</span>
    <div class="bar"><h2>${master?"마스터":"관리자"} 기기</h2>${button("scan",icon("qr")+"QR 조회","primary")}</div>
    <nav class="tabs" aria-label="관리 메뉴">${tabs.map(([key,symbol,name])=>button("tab-"+key,icon(symbol)+name)).join("")}</nav><div id="content"></div>`);
  const content=$("#content");
  set("scan",()=>scanBadge(ctx,date));
  async function load(next=tab){
    const n=++seq;tab=next;dirty=false;
    tabs.forEach(([key])=>$("#tab-"+key)?.classList.toggle("selected",key===tab));
    content.innerHTML="<p>불러오는 중입니다.</p>";
    try{
      const data=await staff(next,next==="stations"?{deviceKey:ctx.deviceKey}:next==="records"?{page,filter:filterRecords}:{page});
      if(seq!==n||!content.isConnected)return;
      if(tab==="quiz"){quiz=data;editor()}
      else if(tab==="stations")devices(data);
      else if(tab==="accounts")accounts(data.rows);
      else records(data);
    }catch(e){
      if(!content.isConnected)return;
      content.innerHTML=`<p>${esc(e.message)}</p>${button("retry","다시 불러오기","add")}`;
      set("retry",()=>load());
    }
  }
  for(const [key] of tabs)set("tab-"+key,()=>{
    const go=()=>{page=0;filterRecords={};load(key)};
    if(dirty)confirmAction("편집을 취소할까요?","아직 적용하지 않은 변경 사항은 사라집니다.","편집 취소",go);
    else go();
  });
  function devices({rows,missions,modified,now,currentKind},filter="all"){
    const own=rows.find(r=>r.id===station);
    const initial=own?.index??(currentKind==="admin"?-2:-1);
    rows=rows.filter(r=>r.id!==station);
    const online=r=>r.seen&&now-r.seen<=65000;
    rows.sort((a,b)=>Number(!!online(b))-Number(!!online(a))||a.id.localeCompare(b.id));
    content.innerHTML=`<form id="devices" class="panel">
      <div class="bar"><h3>현재 기기 설정</h3>${button("refresh","새로고침")}</div>
      <div class="stationRow record"><div><strong>${esc(station)}</strong><small>이 브라우저</small></div>
      <select id="thisStation" aria-label="현재 기기 용도"><option value="-2">관리자용 · 목록에서 제외</option>
      <option value="-1">공용 키오스크 · 미배정</option>
      ${missions.map((m,i)=>`<option value="${i}">${i+1}. ${esc(m.title)} 키오스크</option>`).join("")}</select></div>
      <div class="bar"><p class="minor">관리 권한은 로그인한 계정에 따릅니다.</p>${button("switchScreen","저장 후 키오스크 열기")}</div>
      <div class="bar add"><h3>다른 키오스크 ${rows.length}대</h3>${master?button("clearList","목록 초기화","danger"):""}</div>
      <p class="minor">최근 65초 안에 응답한 기기를 연결됨으로 표시합니다.</p>
      <div class="tools" id="presence">${button("all","전체")}${button("on","연결됨")}${button("off","연결 끊김")}${button("deleteOffline","연결 끊긴 기기 일괄 삭제","danger")}</div>
      <p class="minor" id="checkedAt"></p>
      ${rows.length?"":'<p class="record">키오스크에서 첫 화면을 열고 새로고침하세요.</p>'}
      ${rows.map((r,i)=>`<div class="record stationRow" id="row-${i}">
        <div><strong>${esc(r.id)}</strong>${r.id===station?" · 이 기기":""}
        <small id="signal-${i}"></small>${button("forget-"+i,"삭제","danger")}</div>
        <select aria-label="${esc(r.id)} 미션" id="assign-${i}"><option value="-1">미배정</option>
        ${missions.map((m,n)=>`<option value="${n}" ${r.index===n?"selected":""}>${n+1}. ${esc(m.required?m.label:m.title+" · 전시")}</option>`).join("")}</select>
      </div>`).join("")}
      <div class="save bar"><p role="alert"></p><button type="submit" class="primary">설정 및 배정 저장</button></div>
    </form>`;
    const form=$("#devices");
    set("refresh",()=>$("#tab-stations").click());
    function paintStatus(){
      let count=0;
      rows.forEach((r,i)=>{
        const live=!!online(r),badge=$("#signal-"+i);
        if(live)count++;
        badge.className=live?"connected":"disconnected";
        badge.textContent=live?"연결됨":"연결 끊김 · "+(r.seen?"마지막 접속 "+date(r.seen):"최근 접속 없음");
        $("#forget-"+i).hidden=live;
        $("#row-"+i).hidden=filter!=="all"&&filter!==(live?"on":"off");
      });
      for(const [key,label,n] of [["all","전체",rows.length],["on","연결됨",count],["off","연결 끊김",rows.length-count]]){
        const btn=$("#"+key);btn.textContent=label+" "+n+"대";btn.setAttribute("aria-pressed",String(filter===key));
        btn.onclick=()=>{filter=key;paintStatus()};
      }
      $("#deleteOffline").disabled=count===rows.length;
      $("#checkedAt").textContent="마지막 확인 "+date(now)+" · 20초마다 갱신";
    }
    paintStatus();
    set("deleteOffline",()=>{
      if(dirty)return notice("편집 중인 배정을 먼저 저장하세요.");
      const targets=rows.filter(r=>!online(r));
      if(!targets.length)return;
      const assigned=targets.filter(r=>r.index>=0).length;
      confirmAction("연결 끊긴 기기 "+targets.length+"대를 삭제할까요?",
        "전시물이 배정된 "+assigned+"대의 배정도 해제됩니다. 다시 연결된 기기와 참가 기록은 유지됩니다.","일괄 삭제",async()=>{
          form.inert=true;
          try{
            const {removed}=await staff("deleteOffline",{ids:targets.map(r=>r.id),modified,deviceKey:ctx.deviceKey});
            if(form.isConnected){await load();notice(removed+"대 삭제 · "+(targets.length-removed)+"대 제외")}
          }finally{form.inert=false}
        });
    });
    rows.forEach((r,i)=>set("forget-"+i,()=>{
      if(dirty)return notice("편집 중인 배정을 먼저 저장하세요.");
      confirmAction("기기를 삭제할까요?",r.id+" 기기와 배정만 삭제됩니다. 재접속하면 미배정으로 표시됩니다.","삭제",async()=>{
        await staff("deleteStation",{id:r.id,modified,deviceKey:ctx.deviceKey});
        if(form.isConnected){await load();notice("기기를 삭제했습니다.")}
      });
    }));
    async function pollStations(){
      if(!form.isConnected)return;
      try{
        if(document.hidden||dialog.open||form.inert)return;
        const data=await staff("stations",{deviceKey:ctx.deviceKey});
        if(!form.isConnected||dialog.open||form.inert)return;
        const fresh=new Map(data.rows.filter(r=>r.id!==station).map(r=>[r.id,r]));
        const changed=data.modified!==modified||fresh.size!==rows.length||rows.some(r=>!fresh.has(r.id));
        if(changed&&!dirty&&!form.querySelector("select:focus"))return devices(data,filter);
        now=data.now;
        rows.forEach(r=>r.seen=fresh.get(r.id)?.seen??null);
        paintStatus();
        if(changed)$("#checkedAt").textContent+=" · 목록 변경됨";
      }catch{if(form.isConnected)$("#checkedAt").textContent="연결 확인 실패 · 이전 상태 표시 중"}
      finally{if(form.isConnected)setTimeout(pollStations,20000)}
    }
    setTimeout(pollStations,20000);
    const current=$("#thisStation");
    current.value=String(initial);
    current.onchange=()=>{$("#switchScreen").hidden=current.value==="-2"};
    current.onchange();
    set("clearList",()=>{
      if(dirty)return notice("변경 사항을 먼저 저장하거나 새로고침하세요.");
      modal("기기 목록 초기화",`<p>접속 중인 키오스크는 다시 표시됩니다. 관리자 계정과 전시물, QR, 참가 기록은 유지됩니다.</p>
        ${button("cleanUnused","미배정 기기만 정리","wide")}${button("cleanAll","모든 기기 배정 해제 및 목록 초기화","wide danger")}`);
      const clear=scope=>confirmAction(scope==="all"?"모든 키오스크 배정을 해제할까요?":"미배정 기기를 정리할까요?",
        scope==="all"?"현재 기기를 포함한 모든 키오스크를 다시 배정해야 합니다.":"전시물이 배정된 기기는 유지됩니다.","초기화",async()=>{
          await staff("resetStations",{scope,modified});
          if(form.isConnected){await load();notice("기기 목록을 초기화했습니다.")}
        });
      set("cleanUnused",()=>clear("unassigned"));set("cleanAll",()=>clear("all"));
    });
    form.onchange=()=>{dirty=true};
    set("switchScreen",()=>confirmAction("키오스크를 열까요?","변경 사항을 저장하고 이 기기의 관리자 계정에서 로그아웃합니다.","저장 후 열기",()=>save(true)));
    submit(form,()=>save(false));
    async function save(open){
      const changes=rows.map((r,i)=>({id:r.id,index:Number($("#assign-"+i).value)})).filter((x,i)=>x.index!==(rows[i].index??-1));
      if(Number(current.value)!==initial||(!own&&!currentKind))changes.push({id:station,index:Number(current.value)});
      if(!changes.length)return open?ctx.logout():notice("변경된 배정이 없습니다.");
      form.inert=true;
      try{
        await staff("assign",{changes,modified,deviceKey:ctx.deviceKey});
        if(open)return await ctx.logout();
        if(form.isConnected){dirty=false;notice("기기 배정을 저장했습니다.");await load()}
      }finally{form.inert=false}
    }
  }
  function editor(){
    const q=quiz;
    content.innerHTML=`<form id="editQuiz" autocomplete="off">
      <div class="panel"><div class="bar"><label>퀴즈 제목<input id="title" maxlength="36" required value="${esc(q.title)}"></label>
      <label class="check"><input id="enabled" type="checkbox" ${q.enabled?"checked":""}>새 참가자 받기</label></div>
      <p class="minor">마지막 적용 · ${date(q.modified)} · ${esc(q.editor)}</p>
      <p>적용 후 시작하는 참가자부터 반영됩니다.</p></div>
      ${master?`<section class="panel"><h3>종이비행기 이벤트</h3>
      <label>측정 기준<select id="flightMode"><option value="time">비행 시간 (초)</option><option value="distance">비행 거리 (m)</option><option value="off">운영 중지</option></select></label>
      ${button("setMode","측정 기준 저장","add")}</section>`:""}
      <section class="panel exhibitions"><div class="bar"><h3>전시물과 미션</h3>${button("newExhibit",icon("plus")+"전시물 추가")}</div>
      <p class="minor">이 기기 번호 · <b>${esc(station)}</b></p><div class="tools add"><button type="button" id="previewPlan">배치도 미리보기</button></div><div id="exhibits"></div></section>
      <h3>공통 퀴즈</h3><p class="minor">모든 미션을 완료한 뒤 출제합니다.</p><div id="items"></div><div class="actions">${button("newShort",icon("plus")+"단답형 추가") + button("newChoice",icon("plus")+"객관식 추가")}</div>
      <div class="bar save"><span id="counter"></span><p role="alert"></p><div class="tools">${button("reload","새로고침")}<button class="primary" type="submit">퀴즈 적용</button></div></div></form>`;
    const form=$("#editQuiz");
    if(master){
      $("#flightMode").value=q.flightMode;
      $("#flightMode").oninput=e=>e.stopPropagation();
      set("setMode",async()=>{
        try{const r=await staff("flightMode",{mode:$("#flightMode").value});q.flightMode=r.mode;notice("측정 기준을 저장했습니다.")}
        catch(e){notice(e.message)}
      });
    }
    const modified=()=>{dirty=true;$("#counter").textContent="총 "+q.questions.length+"문항 · 변경 사항 있음"};
    $("#counter").textContent="총 "+q.questions.length+"문항";
    form.oninput=modified;
    const entries=q.missions;
    function optionsFor(x){
      return `<option value="">공통 · 모든 미션 완료 후</option>`+entries.map((m,i)=>m.required?`<option value="${i}" ${x.mission===i?"selected":""}>${i+1}. ${esc(m.title||"새 전시물")} · QR 스캔 직후</option>`:"").join("");
    }
    function refreshOptions(){
      q.questions.forEach((x,i)=>{
        const field=$("#mission-"+i);
        if(field)field.innerHTML=optionsFor(x);
      });
    }
    function renderSlides(m,i){
      const slides=m.slides??=[],wrap=$("#slides-"+i);
      wrap.innerHTML=slides.map((s,j)=>`<div class="slideEdit">
        <div class="bar"><strong>슬라이드 ${j+1}</strong><div class="tools">
          ${j?button("prevSlide-"+i+"-"+j,"위로"):""}${j+1<slides.length?button("nextSlide-"+i+"-"+j,"아래로"):""}
          ${button("dropSlide-"+i+"-"+j,"삭제","danger")}
        </div></div>
        ${s.image?`<img src="${ctx.base||""}/api/photo/${esc(s.image)}" alt="슬라이드 ${j+1}">`:""}
        <textarea rows="2" aria-label="슬라이드 ${j+1} 내용" id="caption-${i}-${j}" maxlength="600" placeholder="${s.image?"이미지 설명 (선택)":"슬라이드 내용"}">${esc(s.body)}</textarea>
      </div>`).join("");
      slides.forEach((s,j)=>{
        const key=i+"-"+j;
        $("#caption-"+key).oninput=e=>s.body=e.target.value;
        const move=k=>{[slides[j],slides[k]]=[slides[k],slides[j]];modified();renderSlides(m,i)};
        set("prevSlide-"+key,()=>move(j-1));set("nextSlide-"+key,()=>move(j+1));
        set("dropSlide-"+key,()=>{slides.splice(j,1);modified();renderSlides(m,i)});
      });
    }
    function renderExhibits(){
      refreshOptions();
      $("#exhibits").innerHTML=entries.map((m,i)=>`<article class="exhibit">
        <div class="bar"><h3>전시물 ${i+1}</h3><div class="tools">
          ${m.tag?button("print-"+i,"전시 QR"):""}${button("deleteMission-"+i,"삭제","danger")}</div></div>
        <label>전시물 이름<input required id="ex-title-${i}" maxlength="64" value="${esc(m.title)}"></label>
        <label>전시물 소개<textarea rows="3" id="ex-intro-${i}" maxlength="800">${esc(m.intro)}</textarea></label>
        <div class="slideGroup"><div class="bar"><strong>설명 슬라이드</strong>
          <div class="tools">${button("slideText-"+i,"글 추가")}${button("slideFiles-"+i,"이미지 추가")}</div>
          <input type="file" multiple hidden accept="image/jpeg,image/png,image/webp" id="slideInput-${i}">
        </div><div id="slides-${i}"></div></div>
        <div class="pair"><label>배치도 위치<select id="ex-spot-${i}">${locations.map((v,n)=>`<option value="${n}" ${n===m.spot?"selected":""}>${v}</option>`).join("")}</select></label>
        <label>위치 설명<input id="ex-place-${i}" maxlength="70" placeholder="선택 사항" value="${esc(m.place)}"></label></div>
        <label>미션 상세 안내<textarea id="ex-details-${i}" rows="2" maxlength="600">${esc(m.details)}</textarea></label>
        <label>연결할 키오스크 번호<input id="ex-stations-${i}" placeholder="기기 번호 12자리 · 여러 대는 쉼표로 구분" value="${esc(m.stations.join(", "))}"></label>
        <div class="tools add">${button("pair-"+i,"이 기기 연결")}</div>
        <label class="check"><input type="checkbox" id="ex-required-${i}" ${m.required?"checked":""}>휴대폰 필수 미션</label>
        <label id="missionName-${i}" ${m.required?"":"hidden"}>미션 이름<input id="ex-label-${i}" maxlength="100" placeholder="예) 로봇팔 전시물 방문하기" value="${esc(m.label)}"></label>
        <section class="slideGroup" id="quizGroup-${i}">
          <div class="bar"><h3 id="groupTitle-${i}">전시 퀴즈</h3>
          <div class="tools">${button("shortHere-"+i,"단답형 추가")}${button("choiceHere-"+i,"객관식 추가")}${button("linkHere-"+i,"기존 문제 연결")}</div></div>
          <div id="linked-${i}" class="linkedQuestions add"></div>
        </section>
      </article>`).join("");
      entries.forEach((m,i)=>{
        const attach=fn=>{
          if(m.required)return fn();
          confirmAction("필수 미션으로 전환할까요?","휴대폰에서 QR을 스캔한 뒤 이 전시물의 문제를 풀게 됩니다.","전환하고 연결",()=>{
            m.required=true;$("#ex-required-"+i).checked=true;$("#missionName-"+i).hidden=false;
            modified();refreshOptions();fn();
          });
        };
        set("shortHere-"+i,()=>attach(()=>add("short",i)));
        set("choiceHere-"+i,()=>attach(()=>add("choice",i)));
        set("linkHere-"+i,()=>{
          const options=q.questions.map((x,j)=>x.mission===i?"":`<option value="${j}">${j+1}. [${esc(entries[x.mission]?.title||"공통")}] ${esc(x.prompt||"새 문항")}</option>`).join("");
          if(!options)return notice("연결할 다른 문제가 없습니다.");
          modal("기존 문제 연결",`<label>${esc(m.title||"새 전시물")}에 연결할 문제<select id="reuseQuestion">${options}</select></label>
          <p>선택한 문항이 기존 출제 위치에서 이 전시물로 이동합니다.</p>
          <button class="primary wide" id="connectQuestion">연결하기</button>`);
          set("connectQuestion",()=>{
            const j=Number($("#reuseQuestion").value);dialog.close();
            attach(()=>{q.questions[j].mission=i;modified();render(j)});
          });
        });
        m.slides??=[];
        renderSlides(m,i);
        const picker=$("#slideInput-"+i);
        set("slideText-"+i,()=>{
          if(m.slides.length>=20)return notice("슬라이드는 최대 20장입니다.");
          m.slides.push({body:""});modified();renderSlides(m,i);
          $("#caption-"+i+"-"+(m.slides.length-1)).focus();
        });
        set("slideFiles-"+i,()=>picker.click());
        picker.onchange=async()=>{
          const files=Array.from(picker.files);picker.value="";
          if(m.slides.length+files.length>20)return notice("전시물 하나에 슬라이드를 20장까지 넣을 수 있습니다.");
          const trigger=$("#slideFiles-"+i);
          form.inert=true;
          try{
            for(const file of files){
              trigger.textContent="업로드 중…";
              const saved=await staff("photo",{image:await prepareImage(file)});
              if(!form.isConnected)return;
              m.slides.push({image:saved.id,body:""});modified();renderSlides(m,i);
            }
          }catch(e){notice(e.message)}
          finally{form.inert=false;trigger.textContent="이미지 추가"}
        };
        for(const key of ["title","intro","label","stations","required","details","spot","place"]){
          $("#ex-"+key+"-"+i).oninput=e=>{
            if(key==="required"){
              if(!e.target.checked&&q.questions.some(x=>x.mission===i)){e.target.checked=true;notice("먼저 연결된 문항의 출제 시점을 바꿔 주세요.");return}
              m.required=e.target.checked;$("#missionName-"+i).hidden=!m.required;
            }else if(key==="stations")m.stations=e.target.value.toUpperCase().split(/[\s,]+/).filter(Boolean);
            else m[key]=key==="spot"?Number(e.target.value):e.target.value;
            if(key==="required"||key==="title")refreshOptions();
          };
        }
        set("pair-"+i,()=>{
          for(const row of entries)row.stations=row.stations.filter(id=>id!==station);
          m.stations.push(station);modified();renderExhibits()
        });
        set("deleteMission-"+i,()=>confirmAction("전시물을 삭제할까요?",m.title||"퀴즈를 적용하면 삭제됩니다.","삭제",()=>{if(q.questions.some(x=>x.mission===i))return notice("연결된 문항의 출제 시점을 먼저 바꿔 주세요.");for(const x of q.questions)if(x.mission>i)x.mission--;entries.splice(i,1);modified();renderExhibits()}));
        set("print-"+i,async()=>{
          modal(m.title,'<canvas class="qr" id="poster"></canvas><a class="button primary wide" id="dl" hidden>QR 저장</a>');
          try{
            const canvas=$("#poster"),link=$("#dl");
            await paint(canvas,visitURL(null,m.tag));link.href=canvas.toDataURL("image/png");link.download=m.title+"-QR.png";link.hidden=false;
          }catch(error){dialog.close();notice(error.message)}
        });
      });
      if($("#items").dataset.ready)render();
    }
    renderExhibits();
    set("previewPlan",()=>{
      if(!entries.length)return notice("전시물을 추가하세요.");
      modal("전시 배치도",'<div id="mapDialog"></div>');floor($("#mapDialog"),entries);
    });
    set("newExhibit",()=>{
      if(entries.length>=40)return notice("전시물은 최대 40개입니다.");
      entries.push({title:"",intro:"",label:"",required:true,stations:[],spot:entries.length%5,place:"",details:""});modified();renderExhibits();
      $("#ex-title-"+(entries.length-1)).focus();
    });
    const list=$("#items");
    function render(focus=-1){
      list.dataset.ready="true";
      for(const box of form.querySelectorAll(".linkedQuestions"))box.replaceChildren();
      list.innerHTML=q.questions.map((x,i)=>`<section class="panel" id="item-${i}">
        <div class="bar"><h3>${i+1}번 문항</h3><div class="tools">
          ${i?button("up-"+i,"위로"):""}${i<q.questions.length-1?button("down-"+i,"아래로"):""}
          ${q.questions.length>1?button("del-"+i,"삭제","danger"):""}</div></div>
        <label>출제 시점<select id="mission-${i}">${optionsFor(x)}</select></label>
        <div class="switch"><label><input type="radio" value="short" name="type-${i}" ${x.type==="short"?"checked":""}>단답형</label>
          <label><input type="radio" value="choice" name="type-${i}" ${x.type==="choice"?"checked":""}>객관식</label></div>
        <label>질문<input id="prompt-${i}" value="${esc(x.prompt)}" maxlength="300" placeholder="질문을 입력하세요" required></label>
        <div class="attach">
        ${x.image?`<img src="${ctx.base||""}/api/photo/${esc(x.image)}" alt="문제 이미지 미리보기"><label>이미지 설명<input id="alt-${i}" value="${esc(x.alt)}" maxlength="160" placeholder="선택 사항"></label>`:""}
        <div class="tools"><input type="file" id="file-${i}" hidden accept="image/jpeg,image/png,image/webp">
        ${button("pick-"+i,x.image?"이미지 교체":"이미지 첨부")}${x.image?button("clear-"+i,"이미지 삭제","danger"):""}</div></div>
        ${x.type==="short"?`<label>인정할 정답<textarea id="keys-${i}" rows="3" required placeholder="한 줄에 한 개씩 입력하세요">${esc(x.keys.join("\n"))}</textarea></label>
          <small>한 줄에 하나씩 최대 20개까지 입력하세요. 영문 대소문자, 앞뒤 공백, 연속 공백은 구분하지 않습니다.</small>`:
          `<fieldset><legend>${x.options.length}지선다 · 왼쪽 원을 눌러 정답을 선택하세요.</legend>
          ${x.options.map((v,j)=>`<div class="editrow"><input name="key-${i}" type="radio" aria-label="${j+1}번 보기를 정답으로 지정" value="${j}" ${x.key===j?"checked":""} required>
          <input id="opt-${i}-${j}" value="${esc(v)}" aria-label="${j+1}번 보기" maxlength="160" required placeholder="보기 ${j+1}">
          ${x.options.length>2?`<button type="button" id="drop-${i}-${j}" class="icon" aria-label="${j+1}번 보기 삭제">${icon("x")}</button>`:""}</div>`).join("")}</fieldset>
          ${x.options.length<20?button("more-"+i,icon("plus")+"보기 추가","add"):""}`}
      </section>`).join("");
      q.questions.forEach((x,i)=>{
        const item=$("#item-"+i),picker=$("#file-"+i);
        if(x.mission!=null)$("#linked-"+x.mission).append(item);
        $("#mission-"+i).onchange=e=>{
          x.mission=e.target.value===""?undefined:Number(e.target.value);modified();render(i)
        };
        set("pick-"+i,()=>picker.click());
        set("clear-"+i,()=>{delete x.image;delete x.alt;render();modified()});
        if(x.image)$("#alt-"+i).oninput=e=>{x.alt=e.target.value};
        picker.onchange=async()=>{
          if(!picker.files.length)return;
          const trigger=$("#pick-"+i);
          trigger.textContent="업로드 중…";form.inert=true;
          try{
            const image=await prepareImage(picker.files[0]);
            const saved=await staff("photo",{image});
            if(form.isConnected){x.image=saved.id;render();modified()}
          }catch(error){notice(error.message);picker.value="";trigger.textContent=x.image?"이미지 교체":"이미지 첨부"}
          finally{form.inert=false}
        };
        $("#prompt-"+i).oninput=e=>x.prompt=e.target.value;
        for(const r of item.querySelectorAll('[name="type-'+i+'"]'))r.onchange=()=>{
          x.type=r.value;x.keys??=[""];x.options??=["",""];x.key??=0;
          render();modified()
        };
        if(x.type==="short")$("#keys-"+i).oninput=e=>x.keys=e.target.value.split("\n");
        else{
          for(const r of item.querySelectorAll('[name="key-'+i+'"]'))r.onchange=()=>{x.key=Number(r.value)};
          x.options.forEach((v,j)=>{
            $("#opt-"+i+"-"+j).oninput=e=>x.options[j]=e.target.value;
            set("drop-"+i+"-"+j,()=>{
              x.options.splice(j,1);if(x.key===j)x.key=-1;else if(x.key>j)x.key--;
              render();modified()
            });
          });
          set("more-"+i,()=>{x.options.push("");render();modified();$("#opt-"+i+"-"+(x.options.length-1)).focus()});
        }
        const siblings=q.questions.map((other,j)=>other.mission===x.mission?j:-1).filter(j=>j>=0);
        const pos=siblings.indexOf(i);
        if($("#up-"+i))$("#up-"+i).hidden=pos===0;
        if($("#down-"+i))$("#down-"+i).hidden=pos===siblings.length-1;
        const move=target=>{const j=siblings[pos+target-i];[q.questions[i],q.questions[j]]=[q.questions[j],q.questions[i]];render(j);modified()};
        set("up-"+i,()=>move(i-1));set("down-"+i,()=>move(i+1));
        set("del-"+i,()=>confirmAction("문항을 삭제할까요?",(i+1)+"번 문항은 퀴즈 적용 후부터 제외됩니다.","문항 삭제",()=>{q.questions.splice(i,1);render();modified()}));
      });
      entries.forEach((_,n)=>$("#groupTitle-"+n).textContent="전시 퀴즈 · "+$("#linked-"+n).childElementCount+"문항");
      if(focus>=0)$("#item-"+focus).scrollIntoView({block:"center"});
    }
    function add(type,mission){
      if(q.questions.length>=40)return notice("문항은 최대 40개까지 추가할 수 있습니다.");
      q.questions.push(type==="short"?{type,prompt:"",keys:[""]}:{type,prompt:"",options:["","","",""],key:0});
      q.questions.at(-1).mission=mission;
      render(q.questions.length-1);modified();$("#prompt-"+(q.questions.length-1)).focus();
    }
    render();set("newShort",()=>add("short"));set("newChoice",()=>add("choice"));
    set("reload",()=>$("#tab-quiz").click());
    submit(form,async()=>{
      const questions=q.questions.map(({type,prompt,options,key,keys,image,alt,mission})=>type==="choice"?{type,prompt,options,key,image,alt,mission}:{type,prompt,image,alt,mission,keys:keys.map(x=>x.trim()).filter(Boolean)});
      const enabled=$("#enabled").checked, title=$("#title").value;
      form.inert=true;
      try{
        await staff("publish",{title,questions,missions:q.missions,enabled,revision:q.revision,modified:q.modified});
        if(!form.isConnected)return;
        dirty=false;notice(enabled?"퀴즈를 적용했습니다.":"새 참가 등록을 중지했습니다.");await load();window.scrollTo(0,0);
      }finally{form.inert=false}
    });
  }
  function records({rows,totals:t}){
    content.innerHTML=`<div class="bar"><h3>참여 기록</h3>${button("refresh","새로고침")}</div>
      <form id="visitorSearch" class="panel" autocomplete="off">
        <h3>방문자 검색</h3>
        <div class="pair"><label>학교<input name="school" maxlength="60" placeholder="학교명 일부"></label>
        <label>이름<input name="name" maxlength="32" placeholder="이름 일부"></label></div>
        <div class="pair classFields"><label>학년<input name="grade" inputmode="numeric" maxlength="2"></label>
        <label>반<input name="classroom" inputmode="numeric" maxlength="6"></label>
        <label>번호<input name="number" inputmode="numeric" maxlength="6"></label></div>
        <p role="alert"></p><div class="actions">${button("clearSearch","초기화")}<button class="primary" type="submit">검색</button></div>
      </form>
      <div class="stats"><span>${Object.keys(filterRecords).length?"검색 결과":"등록"}<b>${t.total}명</b></span><span>완료<b>${t.done}명</b></span>
      <span>문항 정답률<b>${t.answered?Math.round(t.hits*100/t.answered)+"%":"–"}</b></span></div>
      <p class="minor">최근 7일 · 한국 시간 · ${master?"참가자 정보는 운영 목적으로만 사용하세요.":"전체 이름은 마스터만 볼 수 있습니다."}</p>
      ${rows.length?"":'<p class="record">참여 기록이 없습니다.</p>'}
      ${rows.map((r,i)=>`<article class="record bar"><div class="meta"><strong>${esc(r.name)}</strong> <small>참가번호 ${esc(r.id)}</small>
       ${master?`<p>${esc(r.school)} · ${r.grade?esc(r.grade)+"학년 ":""}${esc(r.classroom)}반 · ${esc(r.number)}번</p>`:""}
       ${r.flightTime||r.flightDistance?`<small>종이비행기 ${r.flightTime?(r.flightTime/100).toFixed(2)+"초":""} ${r.flightDistance?(r.flightDistance/100).toFixed(2)+"m":""}</small>`:""}
       <small>${date(r.started)} · ${r.claimed?"키오스크 → 내 기기":r.source==="phone"?"내 기기":"키오스크"} ${r.station?"· "+esc(r.station):""} · ${esc(r.title)} (v${r.revision})</small></div>
       <div><strong class="accent">정답 ${r.score} / ${r.total}</strong><small>${r.completed?"완료":"미완료 · "+r.progress+"개 응답"}</small></div>
       <div class="tools">${button("score-"+i,"점수·순위")+button("view-"+i,"문항별 결과") + (master?button("erase-"+i,"삭제","danger"):"")}</div></article>`).join("")}
       <div class="bar">${page>0?button("prev","이전"):""}<span>${page+1} / ${Math.max(1,Math.ceil(t.total/25))}</span>${(page+1)*25<t.total?button("next","다음"):""}</div>`;
    const search=$("#visitorSearch");
    for(const input of search.querySelectorAll("input")){
      input.value=filterRecords[input.name]||"";
      if(input.inputMode==="numeric")input.oninput=()=>input.value=input.value.normalize("NFKC").replace(/\D/g,"");
    }
    submit(search,data=>{
      const selected={};
      for(const [key,v] of Object.entries(data)){
        if(!v.trim())continue;
        if(["grade","classroom","number"].includes(key)&&!Number(v))throw Error("학년, 반, 번호는 1 이상으로 입력하세요.");
        selected[key]=v.trim();
      }
      filterRecords=selected;page=0;return load();
    });
    set("clearSearch",()=>{filterRecords={};page=0;load()});
    set("refresh",()=>load());set("prev",()=>{page--;load()});set("next",()=>{page++;load()});
    rows.forEach((r,i)=>{
      set("score-"+i,()=>scanBadge(ctx,date,r.id));
      set("view-"+i,async()=>{
        try{
          const data=await staff("detail",{id:r.id});
          if(!content.isConnected||tab!=="records")return;
          modal("문항별 결과",data.items.map((a,j)=>`<div class="result"><strong>${j+1}. ${esc(a.prompt)}</strong><p class="${a.correct?"yes":"no"}">${a.correct?"정답":"오답"}${master?" · "+esc(a.value):""}</p></div>`).join("")||"<p>제출한 답안이 없습니다.</p>");
        }catch(e){notice(e.message)}
      });
      set("erase-"+i,()=>confirmAction("참여 기록을 삭제할까요?",r.name+" 님의 참가 정보와 응답을 모두 삭제합니다. 되돌릴 수 없습니다.","기록 삭제",async()=>{
        await staff("removeRecord",{id:r.id});if(page&&rows.length===1)page--;await load()
      }));
    });
  }
  function accounts(rows){
    content.innerHTML=`<div class="bar"><h3>등록 계정 ${rows.length}개</h3>${button("create",icon("plus")+"계정 추가","primary")}</div>
      <p class="record">같은 계정으로 다시 로그인하면 이전 기기의 권한이 해제됩니다.</p>
      ${rows.map((r,i)=>`<article class="record bar"><div class="meta"><strong>${esc(r.label)}</strong> · ${esc(r.username)}<p>${roles[r.role]} · ${r.expires>Date.now()?date(r.expires)+"까지 로그인":"로그아웃 상태"}</p></div>
      <div class="tools">${button("reset-"+i,"비밀번호 변경")}${r.role==="master"?"":(r.expires>Date.now()?button("end-"+i,"기기 로그아웃"):"")+button("remove-"+i,"삭제","danger")}</div></article>`).join("")}`;
    const pass=`<label>새 비밀번호<input type="password" name="password" minlength="10" maxlength="128" required autocomplete="new-password" placeholder="10자 이상"></label>`;
    set("create",()=>{
      modal("계정 추가",`<form id="newUser" autocomplete="off">
        <input name="role" type="hidden" value="admin">
        <label>관리자 이름<input name="label" placeholder="표시 이름" required maxlength="32"></label>
        <label>아이디<input name="username" placeholder="영문·숫자·밑줄·하이픈 3~32자" required maxlength="32" minlength="3"></label>${pass}
        <p role="alert"></p><button class="wide primary" type="submit">계정 만들기</button></form>`);
      submit($("#newUser"),async d=>{await staff("create",d);dialog.close();await load();notice("계정을 추가했습니다.")});
    });
    rows.forEach(({username,role},i)=>{
      set("reset-"+i,()=>{
        modal("비밀번호 변경",`<p>${esc(username)} 계정은 변경 후 로그아웃됩니다.</p><form id="resetPass" autocomplete="off">
          ${role==="master"?'<label>현재 비밀번호<input type="password" name="current" required autocomplete="off"></label>':""}${pass}
          <label>새 비밀번호 확인<input type="password" name="repeat" required autocomplete="new-password"></label>
          <p role="alert"></p><button type="submit" class="primary wide">변경하고 로그아웃</button></form>`);
        submit($("#resetPass"),async d=>{
          if(d.password!==d.repeat)throw Error("새 비밀번호가 일치하지 않습니다.");
          await staff("reset",{username,password:d.password,current:d.current});dialog.close();
          if(role==="master")await home();else await load();notice("비밀번호를 변경했습니다.")
        });
      });
      set("remove-"+i,()=>confirmAction("계정을 삭제할까요?",username+" 계정의 접속 권한도 해제됩니다. 기존 참가 기록은 유지됩니다.","계정 삭제",async()=>{await staff("remove",{username});await load()}));
      set("end-"+i,()=>confirmAction("기기를 로그아웃할까요?",username+" 계정의 진행 중인 작업은 중단됩니다.","기기 로그아웃",async()=>{await staff("revoke",{username});await load()}));
    });
  }
  await load();
}

// Decode and re-encode at upload to bound dimensions and strip camera metadata.
async function prepareImage(file){
  if(file.size>20*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("20MB 이하의 JPG, PNG, WebP 파일을 선택하세요.");
  const image=await createImageBitmap(file).catch(()=>{throw Error("이미지를 읽지 못했습니다.")});
  try{
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    for(const size of [1920,1440,1080,800]){
      const k=Math.min(size/Math.max(image.width,image.height),1);
      canvas.width=Math.max(1,Math.round(image.width*k));canvas.height=Math.max(1,Math.round(image.height*k));
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL("image/webp",.89);
      if(data.startsWith("data:image/webp;base64,") && data.length<=1100000)return data.split(",")[1];
    }
    throw Error("이 기기에서 이미지를 압축하지 못했습니다. 다른 파일을 선택하세요.");
  }finally{image.close()}
}

function scanBadge({modal,dialog,staff,esc,$,set,submit,icon},date,visitorId){
  modal("QR 조회",`<div id="scanner">
    <video playsinline muted hidden></video>
    <div class="actions"><button id="camera">카메라 열기</button><button id="photo">QR 사진</button></div>
    <input type="file" id="pickQR" accept="image/*" hidden>
    <p class="hint" role="status" id="scanStatus"></p>
    <form id="find"><label for="lookup">참가번호</label><div class="editrow"><input id="lookup" name="id" inputmode="numeric" autocomplete="off" maxlength="14" required placeholder="9자리"><button type="submit" class="primary">조회</button></div><p role="alert"></p></form>
    <div id="found" aria-live="polite"></div></div>`);
  const video=$("#scanner video"),status=$("#scanStatus"),found=$("#found"),num=$("#lookup");
  const canvas=document.createElement("canvas");
  let session=0,timer,stream;
  function stop(){
    session++;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());stream=null;
    video.pause();video.srcObject=null;video.hidden=true;
    if(video.isConnected)$("#camera").textContent="카메라 열기";
  }
  dialog.addEventListener("close",stop,{once:true});
  async function lookup(id){
    stop();const key=session;found.replaceChildren();status.textContent="조회 중…";
    try{
      const a=await staff("lookup",{id:id.trim().replaceAll(" ","")});
      if(!found.isConnected||key!==session)return;
      status.textContent="";num.value=a.id;
      const time=a.flightMode==="time",previous=time?a.flightTime:a.flightDistance,unit=time?"초":"m";
      found.innerHTML=`<div class="result">
        <strong>${esc(a.name)}</strong> · ${esc(a.id)}
        ${a.school?`<p>${esc(a.school)} · ${a.grade?esc(a.grade)+"학년 ":""}${esc(a.classroom)}반 · ${esc(a.number)}번</p>`:""}
        <p>${esc(a.title)} (v${a.revision}) · ${a.completed?date(a.completed):"응시 중"}</p>
        ${a.goal?`<p>미션 ${a.visits} / ${a.goal}개 완료</p>`:""}
        <div class="stats"><span>총점<b>${a.score} / ${a.total}</b></span><span>${a.tied>1&&a.completed?"공동 순위":"순위"}<b>${a.rank?a.rank+"위":"–"}</b></span><span>완료<b>${a.count}명</b></span></div>
        <div class="marks">${a.marks.map((m,i)=>`<span class="${m?"yes":"no"}">${i+1}번 ${m?"정답":"오답"}</span>`).join("")}</div>
      </div>`;
      if(a.flightMode!=="off"){
        const form=document.createElement("form");
        form.innerHTML=`<h3>종이비행기</h3><label>${time?"비행 시간":"비행 거리"} (${unit})
          <input name="value" inputmode="decimal" required maxlength="7" placeholder="0.00" value="${previous?(previous/100).toFixed(2):""}"></label>
          <p role="alert"></p><button type="submit" class="primary wide">${previous?"기록 수정":"기록 저장"}</button>`;
        found.prepend(form);
        submit(form,async d=>{
          if(!/^\d{1,4}([.]\d{1,2})?$/.test(d.value))throw Error("소수점 두 자리까지 입력하세요.");
          const value=Math.round(Number(d.value)*100);
          await staff("flight",{id:a.id,mode:a.flightMode,previous,value});
          if(form.isConnected){await lookup(a.id);status.textContent="저장 완료 · "+(value/100).toFixed(2)+unit}
        });
      }
    }catch(error){if(key===session)status.textContent=error.message}
  }
  submit($("#find"),d=>lookup(d.id));
  if(visitorId)lookup(visitorId);
  const decode=(...args)=>{
    const code=readQR(canvas,...args);
    return /^GDQ1-\d{9}$/.test(code)?code:"";
  };
  set("camera",async()=>{
    if(stream){stop();return}
    stop();const key=session;found.replaceChildren();status.textContent="카메라 연결 중…";
    try{
      const reader=await loadReader();
      if(key!==session)return;
      const feed=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
      if(key!==session||!dialog.open){feed.getTracks().forEach(track=>track.stop());return}
      stream=feed;video.srcObject=feed;video.hidden=false;await video.play();if(key!==session)return;
      $("#camera").textContent="카메라 닫기";status.textContent="";
      function tick(){
        if(key!==session)return;
        if(!dialog.open||document.hidden){stop();return}
        if(video.readyState>=2 && video.videoWidth){
          const id=decode(reader,video,video.videoWidth,video.videoHeight);
          if(id){lookup(id);return}
        }
        timer=setTimeout(tick,200);
      }
      tick();
    }catch{if(key===session){stop();status.textContent="카메라 권한을 확인하거나 QR 사진 또는 참가번호를 이용하세요."}}
  });
  const file=$("#pickQR");
  set("photo",()=>{stop();file.click()});
  file.onchange=async()=>{
    if(!file.files.length)return;
    const key=session;
    try{
      const reader=await loadReader(),image=await createImageBitmap(file.files[0]);
      const id=decode(reader,image,image.width,image.height);image.close();
      if(key!==session)return;
      if(id)await lookup(id);else status.textContent="참가자 QR을 찾지 못했습니다.";
    }catch{status.textContent="QR 사진을 확인하세요."}finally{file.value=""}
  };
}
