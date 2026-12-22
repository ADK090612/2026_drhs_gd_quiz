const root=document.documentElement,system=matchMedia("(prefers-color-scheme:dark)");
const key="gongdae-theme-v2";
function preference(){
  try{const value=localStorage.getItem(key);if(["light","dark"].includes(value))return value}catch{}
  return system.matches?"dark":"light";
}
export function theme(){renderTheme(preference())}
function renderTheme(next){
  root.dataset.theme=next;
  const button=document.getElementById("theme");
  if(button){button.textContent=next==="dark"?"라이트 모드":"다크 모드";button.onclick=toggle}
  const meta=document.querySelector('[name="theme-color"]');if(meta)meta.content=next==="dark"?"#101011":"#ffffff";
}
function toggle(){
  const next=root.dataset.theme==="dark"?"light":"dark";
  try{localStorage.setItem(key,next)}catch{}
  renderTheme(next);
}
system.addEventListener("change",theme);
window.addEventListener("storage",e=>{if(e.key===key)theme()});
theme();
