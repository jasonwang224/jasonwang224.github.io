import {filmPlayer} from '../film.js?v=2';
const sweep=document.getElementById('sweep');
let resume=false;
filmPlayer(()=>{
  resume=sweep.getAttribute('aria-pressed')==='true';
  if(resume)sweep.click();
},()=>{
  if(resume&&sweep.getAttribute('aria-pressed')!=='true')sweep.click();
},'before');
