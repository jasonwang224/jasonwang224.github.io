const byId=id=>document.getElementById(id);
const overlay=byId('cinema');
overlay.innerHTML=`
  <video id="film" controls playsinline preload="none" aria-label="Gallery film"></video>
  <div class="filmBar">
    <div class="editions" role="group" aria-label="Compare films at the same time">
      <button type="button" data-film="before" title="Astra 6.2 at the current time (1)" aria-keyshortcuts="1"><small>Before</small><b>Astra 6.2</b></button>
      <button type="button" data-film="after" title="Astra 6.3 at the current time (2)" aria-keyshortcuts="2"><small>After</small><b>Astra 6.3</b></button>
    </div>
    <div class="filmActions">
      <button id="restartFilm" aria-label="Replay film" title="Replay film"><svg viewBox="0 0 24 24"><path d="M4 9a8.4 8.4 0 1 1 1 8M4 4v5h5"/></svg></button>
      <button id="cinemaClose" aria-label="Close film" title="Close film (Escape)" autofocus><svg viewBox="0 0 24 24"><path d="M5.5 5.5l13 13m0-13-13 13"/></svg></button>
    </div>
  </div>
  <div class="filmState">
    <span id="filmMessage" role="status" aria-live="polite"></span>
    <progress id="filmProgress" aria-label="Loading film" hidden></progress>
    <button id="replay" type="button" hidden>Play film</button>
  </div>`;
const player=byId('film'), replay=byId('replay'),close=byId('cinemaClose'),notice=byId('filmMessage');
const progress=byId('filmProgress'),restart=byId('restartFilm');
const switches=[...overlay.querySelectorAll('[data-film]')];
const root=new URL('./assets/film/',import.meta.url);

async function source(edition,signal) {
  const response=await fetch(new URL(edition==='before'?'before.json':'manifest.json',root),{signal,cache:'no-cache'});
  if(!response.ok)throw Error('Film unavailable');
  const {parts,sizes}=await response.json();
  if(parts.length===1)return new URL(parts[0],root).href;
  if(signal.aborted)return;
  const total=sizes?.reduce((sum,v)=>sum+v,0);
  let done=0;
  progress.hidden=!total;progress.max=total||1;progress.value=0;
  const buffers=await Promise.all(parts.map(async(file,index)=>{
    const response=await fetch(new URL(file,root),{signal});
    if(!response.ok)throw Error('Film download failed');
    if(!response.body||!sizes?.[index])return response.blob();
    const reader=response.body.getReader(),bytes=new Uint8Array(sizes[index]);
    let offset=0;
    for(;;) {
      const chunk=await reader.read();
      if(chunk.done)break;
      bytes.set(chunk.value,offset);offset+=chunk.value.length;
      done+=chunk.value.length;
      if(!signal.aborted)progress.value=done;
    }
    if(offset!==bytes.length)throw Error('Film download was interrupted');
    return bytes;
  }));
  if(!signal.aborted)return URL.createObjectURL(new Blob(buffers,{type:'video/mp4'}));
}


function waitForMedia(event,signal) {
  return new Promise((resolve,reject)=>{
    function finish(e) {
      player.removeEventListener(event,finish);
      player.removeEventListener('error',finish);
      signal.removeEventListener('abort',finish);
      if(e.type===event)resolve();else reject(player.error||signal.reason);
    }
    player.addEventListener(event,finish);
    player.addEventListener('error',finish);
    signal.addEventListener('abort',finish);
  });
}

export function filmPlayer(onOpen,onClose,home='after') {
  const urls=new Map();
  let active=false,current=null,pending=null,request=null,origin=null;
  function mark(edition) {
    for(const button of switches)button.setAttribute('aria-pressed',String(button.dataset.film===edition));
    const label=edition==='before'?'Astra 6.2':'Astra 6.3';
    overlay.setAttribute('aria-label','The Starry Night film · '+label);
    player.setAttribute('aria-label',label+' film');
    return label;
  }
  function revoke(edition) {
    const url=urls.get(edition);
    if(url?.startsWith('blob:'))URL.revokeObjectURL(url);
    urls.delete(edition);
  }
  function status(message='',action='') {
    notice.textContent=message;notice.hidden=!message;
    replay.textContent=action;replay.hidden=!action;
    progress.hidden=true;
    overlay.classList.toggle('has-status',!!(message||action));
    restart.disabled=!!pending;
  }
  function shut() {
    if(!active)return;
    active=false;request?.abort();pending=current=null;
    player.pause();player.removeAttribute('src');player.preload='none';player.load();
    for(const edition of urls.keys())revoke(edition);
    if(overlay.open)overlay.close();
    origin?.focus({preventScroll:true});onClose();
  }
  async function resume(signal) {
    try {await player.play();}
    catch(e){
      if(signal.aborted||e.name==='AbortError')return;
      if(e.name==='NotAllowedError')status('','Play film');
      else status('Playback stopped.','Play film');
    }
  }

  // Freeze the native clock before fetching. New requests inherit the original
  // time and play intent even if a second switch arrives during the download.
  async function change(edition,initial=false,retry=false) {
    if(!active||(!retry&&edition===(pending?.edition||current)))return;
    const next={edition,time:initial?0:pending?.time??player.currentTime,
      play:initial|| (pending?.play??!player.paused),speed:pending?.speed??player.playbackRate};
    request?.abort();request=new AbortController();const {signal}=request;
    pending=next;player.pause();
    const title=mark(edition),t=Math.floor(next.time);
    const where=t?(' · '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')):'';
    status('Loading '+title+where);
    try {
      if(!urls.has(edition)){
        const url=await source(edition,signal);
        if(signal.aborted){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
        urls.set(edition,url);
      }
      const url=urls.get(edition);
      if(player.getAttribute('src')!==url){
        player.preload='auto';player.src=url;
        await waitForMedia('loadedmetadata',signal);
      }else if(player.readyState<1)await waitForMedia('loadedmetadata',signal);
      if(signal.aborted)return;
      player.playbackRate=next.speed;
      if(next.time>0){
        player.currentTime=Math.min(next.time,Math.max(0,player.duration-.002));
        if(player.seeking)await waitForMedia('seeked',signal);
      }
      if(signal.aborted)return;
      pending=null;current=edition;player.dataset.edition=edition;
      status();
      if(next.play)await resume(signal);
    }catch(e){
      if(signal.aborted)return;
      request.abort();revoke(edition);
      status(title+' could not load.','Try again');
    }
  }
  function launch(e){
    if(active)return;
    origin=e.currentTarget;active=true;onOpen();overlay.showModal();
    change(home,true);
  }
  byId('playFilm').addEventListener('click',launch);
  byId('fallbackFilm')?.addEventListener('click',launch);
  for(const button of switches)button.addEventListener('click',()=>change(button.dataset.film));
  overlay.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const arrows=e.target.matches('[data-film]');
    let index=-1;
    if(e.key==='1'||(arrows&&e.key==='ArrowLeft'))index=0;
    if(e.key==='2'||(arrows&&e.key==='ArrowRight'))index=1;
    if(index===-1)return;
    e.stopPropagation();e.preventDefault();switches[index].focus();switches[index].click();
  });
  replay.addEventListener('click',()=>pending?change(pending.edition,false,true):resume(request.signal));
  restart.addEventListener('click',()=>{
    if(!active||pending||!current)return;
    player.currentTime=0;resume(request.signal);
  });
  close.addEventListener('click',shut);
  overlay.addEventListener('cancel',e=>{e.preventDefault();shut();});
  player.addEventListener('playing',()=>{if(active&&!pending)status();});
  player.addEventListener('ended',()=>{if(!pending)shut();});
  player.addEventListener('error',()=>{
    if(!active||!current||pending||!player.getAttribute('src'))return;
    pending={edition:current,time:player.currentTime,play:true,speed:player.playbackRate};
    revoke(current);status('Playback stopped.','Try again');
  });
  mark(home);return {shut,isOpen:()=>active};
}

