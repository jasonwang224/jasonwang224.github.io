// The two editions use the same navigation component, with independent assets
// and WebGL contexts. Only the selected edition is loaded by the browser.
(() => {
  const link=document.querySelector('.editions a');
  const destination=link.getAttribute('href');
  const older=!!document.getElementById('gallery');
  const allowed=['gallery','canvas','angle','detail'];
  const initial=new URLSearchParams(location.search).get('view');
  const updateDestination=()=>{
    const chosen=document.querySelector('[data-view][aria-pressed=true]')?.dataset.view;
    const name=chosen==='front'?'canvas':chosen;
    const gallery=document.querySelector('[data-mode="gallery"][aria-pressed=true]');
    // Keep the most recent named preset after free orbit or panning.
    if(name==='gallery'||gallery)link.setAttribute('href',destination);
    else if(allowed.includes(name))link.setAttribute('href',destination+'?view='+name);
  };
  function ready(){
    const app=window.paintingViewer;
    if(!app)return;
    wait.disconnect();
    if(initial&&initial!=='gallery'&&allowed.includes(initial)){
      app.setView(older&&initial==='canvas'?'front':initial,false);
    }
    updateDestination();
    const sync=new MutationObserver(updateDestination);
    document.querySelectorAll('[data-view],[data-mode]').forEach(button=>
      sync.observe(button,{attributes:true,attributeFilter:['aria-pressed']}));
  }
  const wait=new MutationObserver(ready);
  wait.observe(document.getElementById(older?'loading':'museum'),{attributes:true,attributeFilter:['class','hidden']});
  ready();
})();
