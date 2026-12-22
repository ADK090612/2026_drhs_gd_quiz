// Adapted from drhs_kiosk, assets/touch.js. Delegated events support dynamically drawn forms.
const $=id=>document.getElementById(id),txt=(id,val)=>$(id).textContent=val;
document.body.insertAdjacentHTML("beforeend",`<dialog id="keyboard" aria-label="화면 키보드">
 <div class="bar"><h2 id="keyLabel">화면 키보드</h2><button type="button" data-close class="square" aria-label="키보드 닫기">×</button></div>
 <div id="keyRows"></div>
</dialog>`);

  const lead='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',vowel='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',tail=' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const pair={'ㅗㅏ':'ㅘ','ㅗㅐ':'ㅙ','ㅗㅣ':'ㅚ','ㅜㅓ':'ㅝ','ㅜㅔ':'ㅞ','ㅜㅣ':'ㅟ','ㅡㅣ':'ㅢ','ㄱㅅ':'ㄳ','ㄴㅈ':'ㄵ','ㄴㅎ':'ㄶ','ㄹㄱ':'ㄺ','ㄹㅁ':'ㄻ','ㄹㅂ':'ㄼ','ㄹㅅ':'ㄽ','ㄹㅌ':'ㄾ','ㄹㅍ':'ㄿ','ㄹㅎ':'ㅀ','ㅂㅅ':'ㅄ'};
  const split=Object.fromEntries(Object.entries(pair).map(([a,b])=>[b,a]));
  function compose(keys){
    let prefix='',l='',v='',t='';
    function flush(){
      prefix+=l&&v?String.fromCharCode(44032+(lead.indexOf(l)*21+vowel.indexOf(v))*28+tail.indexOf(t||' ')):l+v;
      l=v=t='';
    }
    for(const ch of keys){
      if(lead.includes(ch)){
        if(l&&v&&!t&&tail.includes(ch))t=ch;
        else if(t&&pair[t+ch])t=pair[t+ch];
        else{flush();l=ch}
      }else if(vowel.includes(ch)){
        if(t){
          const end=split[t]||t;t=end.length===2?end[0]:'';flush();l=end.at(-1);v=ch;
        }else if(!v)v=ch;
        else if(pair[v+ch])v=pair[v+ch];
        else{flush();v=ch}
      }else{flush();prefix+=ch}
    }
    flush();return prefix;
  }
  const dlg=$('keyboard');
  let field,keys,mode,shift,original;
  const layout={
    한글:['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ','ㅁㄴㅇㄹㅎㅗㅓㅏㅣ','ㅋㅌㅊㅍㅠㅜㅡ'],
    영어:['qwertyuiop','asdfghjkl','zxcvbnm'],
    기호:['1234567890','!@#$%^&*()','-_=+[]{};:',"',./?~|<>\\"],
    숫자:['123','456','789']
  };
  function update(){
    // Editing is visible in the original field. Notify listeners only at commit.
    field.value=compose(keys);
    field.scrollLeft=field.scrollWidth;
  }
  function finish(commit){
    if(!field)return;
    const el=field;
    el.value=commit?compose(keys):original;
    const changed=el.value!==original;
    el.classList.remove('typing');
    field=null;keys=[];original='';
    dlg.close();
    txt('keyLabel','화면 키보드');
    if(changed)el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function press(k){
    if(k==='입력 완료'){
      finish(true);return
    }
    if(layout[k]){mode=k;shift=false;draw();return}
    if(k==='⇧'){shift=!shift;draw();return}
    if(k==='지우기')keys.pop();
    else if(k==='전체 삭제')keys=[];
    else{
      const add=k==='공백'?' ':k;
      if(compose([...keys,...add]).length<=(field.maxLength>0?field.maxLength:160))keys.push(...add);
      if(shift){shift=false;draw()}
    }
    update();
  }
  function row(items){
    const div=document.createElement('div');
    for(const k of items){
      const b=document.createElement('button');b.type='button';b.textContent=k;
      if(k==='입력 완료')b.className='primary';
      if(k.length>1||k==='⇧')b.classList.add('function');
      b.onclick=()=>press(k);div.append(b);
    }
    $('keyRows').append(div);
  }
  function draw(){
    $('keyRows').replaceChildren();
    if(mode==='숫자'){
      for(const s of layout.숫자)row([...s]);
      row(['전체 삭제','0','지우기']);row(['입력 완료']);return;
    }
    if(mode!=='기호')row([...'1234567890']);
    for(const line of layout[mode]){
      let s=shift?(mode==='한글'?line.replace('ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ','ㅃㅉㄸㄲㅆㅛㅕㅑㅒㅖ'):line.toUpperCase()):line;
      row([...s]);
    }
    if(field.type==='email')row(['@','.','_','-','@gmail.com','@naver.com']);
    row([...(mode==='기호'?['한글','영어']:['⇧',mode==='영어'?'한글':'영어','기호']),'공백','지우기','입력 완료']);
  }
  // Position the keyboard relative to the field, including after screen rotation.
  function place(){
    if(!dlg.open||!field)return;
    const r=field.getBoundingClientRect(),v=window.visualViewport;
    const width=v?.width||innerWidth,height=v?.height||innerHeight;
    const gutter=Math.min(14,Math.floor(width*.023)),gap=10;
    const left=(v?.offsetLeft||0)+gutter,top=(v?.offsetTop||0)+gutter;
    const right=left+width-2*gutter,bottom=top+height-2*gutter;
    const fit=(n,min,max)=>Math.max(min,Math.min(n,max));
    const under=bottom-r.bottom-gap,over=r.top-top-gap;
    const before=r.left-left-gap,after=right-r.right-gap;
    const numeric=mode==='숫자';
    const targetWidth=Math.min(right-left,numeric?390:Math.min(790,Math.max(570,width*.76)));
    dlg.style.width=targetWidth+'px';
    dlg.style.maxHeight=(bottom-top)+'px';
    const h=dlg.scrollHeight+2;
    const horizontal=Math.max(before,after);
    let side=under>=h?'below':over>=h?'above':horizontal>=(numeric?300:520)?(before>=after?'left':'right'):(under>=over?'below':'above');
    const lateral=side==='left'||side==='right';
    if(lateral)dlg.style.width=Math.min(targetWidth,horizontal)+'px';
    const available=lateral?bottom-top:Math.max(under,over);
    dlg.style.maxHeight=Math.max(1,Math.min(bottom-top,available))+'px';
    const w=dlg.offsetWidth,k=dlg.offsetHeight;
    const x=lateral?(side==='left'?r.left-gap-w:r.right+gap):(r.left+r.right-w)/2;
    const y=lateral?(r.top+r.bottom-k)/2:side==='below'?r.bottom+gap:r.top-gap-k;
    dlg.style.left=Math.round(fit(x,left,right-w))+'px';
    dlg.style.top=Math.round(fit(y,top,bottom-k))+'px';
    dlg.dataset.side=side;
  }
  window.addEventListener('resize',place);
  window.visualViewport?.addEventListener('resize',place);
  window.visualViewport?.addEventListener('scroll',place);
  if(window.ResizeObserver)new ResizeObserver(place).observe($('keyRows'));
  dlg.addEventListener('pointerdown',event=>{
    if(event.target!==dlg)return;
    const r=dlg.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)finish(true);
  });
  function open(el){
    if(dlg.open||el.disabled||el.readOnly)return;
    field=el;original=field.value;keys=[...original];shift=false;
    field.classList.add('typing');
    field.blur();
    mode=el.inputMode==='numeric'?'숫자':el.type==='password'||el.name==='username'?'영어':'한글';
    txt('keyLabel',el.labels?.[0]?.innerText.split('\n')[0]||el.placeholder||'화면 키보드');
    draw();dlg.showModal();update();place();dlg.scrollTop=0;
    requestAnimationFrame(place);
  }
  const fullscreenMode=matchMedia('(display-mode: fullscreen)');

  const active=()=>document.documentElement.classList.contains("immersive")||!!document.fullscreenElement||fullscreenMode.matches;
  const editable=el=>el.matches?.('textarea,input:not([type]),input[type="text"],input[type="search"],input[type="password"]');
  document.addEventListener("pointerdown",e=>{if(active()&&editable(e.target))e.preventDefault()},true);
  document.addEventListener("click",e=>{if(active()&&editable(e.target)){e.preventDefault();open(e.target)}},true);
  dlg.querySelector("[data-close]").onclick=()=>finish(true);
  dlg.oncancel=e=>{e.preventDefault();finish(false)};
  new MutationObserver(()=>{if(field&&(!active()||!field.isConnected))finish(false)}).observe(document.documentElement,{attributes:true,attributeFilter:["class"],childList:true,subtree:true});
  dlg.onclose=()=>{if(field&&!dlg.open)finish(false)};

