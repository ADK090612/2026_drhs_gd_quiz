export const locations=["실내 · 안쪽 왼편","실내 · 안쪽 오른편","실내 · 입구 쪽 왼편","실내 · 입구 쪽 오른편","실외 · 출구 오른편"];
const escape=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const checkBadge='<svg class="checkBadge" aria-hidden="true" viewBox="0 0 20 20"><path d="m5 10 3.2 3.2L15 6.4"/></svg>';
export function floor(root,items,{progress=false,focus=-1,scan=null}={}){
  if(!items?.length){root.replaceChildren();return}
  const word=(m)=>progress?m.label:m.title;
  const num=(m,i)=>Number.isInteger(m.index)?m.index+1:i+1;
  const pins=place=>items.map((m,i)=>m.spot===place?`<button type="button" data-pin="${i}" class="pin${m.done?" visited":""}" aria-haspopup="dialog" aria-label="${num(m,i)}번 ${escape(word(m))}${progress?(m.done?", 완료":", 미방문"):""}">${num(m,i)}${m.done?checkBadge:""}</button>`:"").join("");
  root.innerHTML=`<div class="plan" role="group" aria-label="전시 배치도">
    <div class="inroom"><b>내부</b>
      <div class="edge upper"><div>${pins(0)}</div><div>${pins(1)}</div></div>
      <span class="gift">선물 수령</span>
      <span class="exit">출구</span><span class="door">입구</span>
      <div class="edge lower"><div>${pins(2)}</div><div>${pins(3)}</div></div>
    </div>
    <div class="outroom"><b>외부</b><div>${pins(4)}</div></div>
  </div>`;
  for(const pin of root.querySelectorAll(".pin")){
    const i=Number(pin.dataset.pin),m=items[i];
    if(i===focus)pin.classList.add("highlight");
    pin.onclick=()=>showExhibit(pin,{...m,index:num(m,i)-1},progress,scan);
  }
}

export function showExhibit(pin,m,progress=false,scan=null){
  const popup=document.createElement("dialog"), slides=m.slides||[];
  const base=location.hostname==="127.0.0.1"||location.hostname==="localhost"?"":"https://drhs-gd-quiz-2026.giftedwolf16.chatgpt.site";
  popup.className="exhibitPopup";
  popup.setAttribute("aria-label",m.title);
  popup.innerHTML=`<div class="bar">
    <div class="spotLine"><b>${m.index+1}</b>${escape(m.place||locations[m.spot])}</div>
    <button type="button" class="icon" aria-label="상세 닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg></button>
    </div><h2>${escape(m.title)}</h2>
    <div class="deck" aria-live="polite"></div>
    ${slides.length?`<div class="pager bar"><button type="button" data-prev>이전</button><span></span><button type="button" data-next>다음</button></div>`:""}
    ${m.required&&!m.done&&scan?`<button type="button" data-scan class="wide primary">${progress?"전시물 QR 스캔":"미션 시작하기"}</button>`:""}`;
  const deck=popup.querySelector(".deck");
  let page=0,start;
  function update(n){
    if(n<0||n>slides.length)return;
    page=n;
    popup.classList.toggle("projector",page>0);
    if(!n){
      deck.innerHTML=`${m.intro?`<p>${escape(m.intro)}</p>`:""}
        ${m.required||m.details?`<section class="taskInfo">
          <div class="bar"><strong>${escape(m.required?m.label||m.title+" 방문하기":"관람 안내")}</strong>${progress?`<small>${m.done?"완료":"미방문"}</small>`:""}</div>
          ${m.details&&m.details!==m.intro?`<p>${escape(m.details)}</p>`:""}
          ${(progress||scan)&&m.required&&!m.done?'<p class="visitHint">전시물로 이동해 체험한 뒤, 그곳의 QR 코드를 스캔해 주세요.</p>':""}
        </section>`:""}`;
    }else{
      const s=slides[n-1];
      deck.innerHTML=`${s.image?`<img src="${base}/api/photo/${escape(s.image)}" alt="${escape(m.title)} 슬라이드 ${page}">`:""}${s.body?`<p>${escape(s.body)}</p>`:""}`;
    }
    if(slides.length){
      popup.querySelector(".pager span").textContent=n?n+" / "+slides.length:"소개";
      popup.querySelector("[data-prev]").disabled=!n;
      const next=popup.querySelector("[data-next]");
      next.textContent=n?"다음":"슬라이드 보기";next.disabled=n===slides.length;
    }
    popup.scrollTop=0;
  }
  if(slides.length){
    popup.querySelector("[data-prev]").onclick=()=>update(page-1);
    popup.querySelector("[data-next]").onclick=()=>update(page+1);
    popup.onkeydown=e=>{if(e.key==="ArrowRight")update(page+1);if(e.key==="ArrowLeft")update(page-1)};
    deck.ontouchstart=e=>start=e.touches[0];
    deck.ontouchend=e=>{
      if(!start)return;
      const to=e.changedTouches[0],d=to.clientX-start.clientX;
      if(Math.abs(d)>45&&Math.abs(d)>Math.abs(to.clientY-start.clientY))update(page+(d>0?-1:1));
    };
  }
  update(0);
  const launch=popup.querySelector("[data-scan]");
  if(launch)launch.onclick=()=>{popup.close();scan()};
  popup.querySelector(".icon").onclick=()=>popup.close();
  popup.onclick=e=>{
    if(e.target!==popup)return;
    const b=popup.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)popup.close();
  };
  popup.addEventListener("close",()=>{popup.remove();if(pin.isConnected&&!document.querySelector("dialog[open] video"))pin.focus({preventScroll:true})},{once:true});
  (pin.closest("dialog")||document.body).append(popup);
  popup.showModal();
  if(!pin.closest("dialog"))autoClose(popup);
}

// One timer per open viewer. Nested exhibit popups share its interaction window.
export function autoClose(panel){
  let timer;
  const events=["pointerdown","keydown","touchstart","touchmove","wheel","scroll","input","click"];
  const restart=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(!panel.open)return;
      for(const child of panel.querySelectorAll("dialog[open]"))child.close();
      panel.close();
    },10000);
  };
  for(const e of events)panel.addEventListener(e,restart,{passive:true,capture:true});
  panel.addEventListener("close",()=>{
    clearTimeout(timer);
    for(const e of events)panel.removeEventListener(e,restart,true);
  },{once:true});
  restart();
}





