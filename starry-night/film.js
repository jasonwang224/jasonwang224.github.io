const byId=id=>document.getElementById(id);
const overlay=byId('cinema'), player=byId('film'), replay=byId('replay'),close=byId('cinemaClose'), notice=byId('filmMessage');
const progress=byId('filmProgress');
let videoURL=null, request=null, active=false;
const root=new URL('./assets/film/',import.meta.url);

async function source(signal) {
  const response=await fetch(new URL('manifest.json',root),{signal,cache:'no-cache'});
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

export function filmPlayer(onOpen,onClose) {
  function release() {
    request?.abort();player.pause();
    player.removeAttribute('src');player.load();
    if(videoURL?.startsWith('blob:'))URL.revokeObjectURL(videoURL);
    videoURL=null;
  }
  function shut() {
    if(!active)return;
    active=false;release();
    if(overlay.open)overlay.close();
    byId(byId('fallbackFilm').hidden?'playFilm':'fallbackFilm').focus({preventScroll:true});onClose();
  }
  function unavailable() {
    release();
    progress.hidden=true;notice.hidden=false;
    notice.textContent='The film could not load.';replay.textContent='Try again';replay.hidden=false;
  }
  async function launch() {
    if(!active){active=true;onOpen();overlay.showModal();}
    request?.abort();request=new AbortController();const {signal}=request;
    replay.hidden=true;notice.hidden=false;notice.textContent='Preparing the film';progress.hidden=true;
    try {
      if(!videoURL) {
        const url=await source(signal);
        if(signal.aborted){if(url?.startsWith('blob:'))URL.revokeObjectURL(url);return;}
        videoURL=url;
      }
      if(!player.getAttribute('src'))player.src=videoURL;
      player.currentTime=0;
      try { await player.play(); }
      catch(error) {
        if(signal.aborted)return;
        if(error.name==='NotAllowedError'){
          notice.hidden=true;progress.hidden=true;replay.hidden=false;replay.textContent='Play film';return;
        }
        throw error;
      }
    }catch(error) {
      if(!signal.aborted)unavailable();
    }
  }
  byId('playFilm').addEventListener('click',launch);
  byId('fallbackFilm').addEventListener('click',launch);
  replay.addEventListener('click',launch);
  byId('restartFilm').addEventListener('click',()=>{if(active&&videoURL){player.currentTime=0;player.play().catch(()=>{});}});
  close.addEventListener('click',shut);overlay.addEventListener('cancel',e=>{e.preventDefault();shut();});
  player.addEventListener('playing',()=>{notice.hidden=true;progress.hidden=true;replay.hidden=true;});
  player.addEventListener('ended',shut);
  player.addEventListener('error',()=>{if(active&&player.getAttribute('src'))unavailable();});
  return {shut,isOpen:()=>active};
}
