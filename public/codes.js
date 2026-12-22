export const phoneURL="https://adk090612.github.io/Daeryunhs_GongDae/quiz/";
export function visitURL(station,tag){
  const url=new URL(phoneURL);
  if(station)url.searchParams.set("station",station);
  if(tag)url.hash="visit="+tag;
  return url.href;
}
export function visitTag(link){
  try{
    const u=new URL(link);
    if(u.origin+u.pathname!==phoneURL)return;
    const code=new URLSearchParams(u.hash.slice(1)).get("visit");
    if(/^[a-f0-9]{32}$/.test(code))return code;
  }catch{}
}
let drawing;
export async function paint(canvas,value){
  if(!drawing)drawing=new Promise((resolve,reject)=>{
    const s=document.createElement("script");s.src="./qrcode.js";s.onload=resolve;
    s.onerror=()=>{drawing=null;reject(Error("QR을 불러오지 못했습니다."))};
    document.head.appendChild(s);
  });
  await drawing;
  return window.GDQR.toCanvas(canvas,value,{width:720,margin:4,errorCorrectionLevel:"M"});
}
let decoder;
export function loadReader(){
  if(window.jsQR)return Promise.resolve(window.jsQR);
  if(!decoder)decoder=new Promise((resolve,reject)=>{
    const s=document.createElement("script");s.src="./jsQR.js";
    s.onload=()=>resolve(window.jsQR);s.onerror=()=>{decoder=null;reject(Error("QR 인식 기능을 불러오지 못했습니다."))};
    document.head.appendChild(s);
  });
  return decoder;
}
export function readQR(canvas,reader,image,w,h){
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  const k=Math.min(1,1250/Math.max(w,h));
  canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height);
  return reader(data.data,canvas.width,canvas.height,{inversionAttempts:"dontInvert"})?.data||"";
}
