// Adapted from drhs_kiosk's schoolPicker. Only school name queries go to the existing NEIS service.
const targets=["https://drhs-gd-quiz-2026.giftedwolf16.chatgpt.site",location.origin];
const query=document.getElementById("schoolQuery"),rows=document.getElementById("schoolRows"),hint=document.getElementById("schoolHint");
let target,version=0,timer,controller;
const send=(type,name)=>{if(target)parent.postMessage({type,name},target)};
function pick(item){send("schoolPicked",item.name)}
async function search(){
  clearTimeout(timer);controller?.abort();
  const id=++version,word=query.value.trim();
  rows.replaceChildren();hint.textContent="";
  if(!word)return;
  if(word.length<2){hint.textContent="학교 이름을 두 글자 이상 입력하세요.";return}
  hint.textContent="검색 중…";
  controller=new AbortController();
  const abort=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch("https://drhs-adk-kiosk.giftedwolf16.chatgpt.site/schools",{
      method:"POST",credentials:"omit",redirect:"error",cache:"no-store",headers:{"Content-Type":"application/json"},
      signal:controller.signal,body:JSON.stringify({query:word})
    });
    const result=await response.json();
    if(id!==version)return;
    if(!response.ok||!Array.isArray(result.schools))throw Error();
    const schools=result.schools;
    hint.textContent=schools.length?(schools.length===50?"상위 50개 학교":schools.length+"개 학교"):"검색 결과가 없습니다. 직접 입력할 수 있습니다.";
    rows.replaceChildren(...schools.map(item=>{
      const button=document.createElement("button"),title=document.createElement("b"),sub=document.createElement("span");
      button.type="button";title.textContent=item.name;
      sub.textContent=[item.region,item.district].filter(Boolean).join(" · ");
      button.append(title,sub);button.onclick=()=>pick(item);return button;
    }));
    rows.scrollTop=0;
  }catch{if(id===version)hint.textContent="나이스에 연결하지 못했습니다. 창을 닫고 학교명을 직접 입력하세요."}
  finally{clearTimeout(abort)}
}
query.oninput=e=>{
  version++;clearTimeout(timer);rows.replaceChildren();hint.textContent="";
  if(!e.isComposing)timer=setTimeout(search,550);
};
query.oncompositionend=()=>{clearTimeout(timer);timer=setTimeout(search,550)};
document.getElementById("schoolForm").onsubmit=e=>{e.preventDefault();search()};
document.addEventListener("keydown",e=>{if(e.key==="Escape")send("schoolClose")});
for(const event of ["input","pointerdown"])document.addEventListener(event,()=>send("schoolActive"));
window.addEventListener("message",e=>{
  if(e.source!==parent||!targets.includes(e.origin)||e.data?.type!=="schoolStart")return;
  target=e.origin;
  const custom=e.data.keyboard&&target===targets[0];
  document.documentElement.classList.toggle("immersive",!!custom);
  if(custom)import("./keyboard.js");
  document.documentElement.dataset.theme=e.data.theme==="dark"?"dark":"light";
  query.value=String(e.data.query||"").slice(0,40);if(!custom)query.focus();search();
});
if(parent!==window)for(const origin of targets)parent.postMessage({type:"schoolReady"},origin);

