(() => {
  const byId = id => document.getElementById(id);
  const triggers = ['places','light','graphics','more'].map(byId);
  function expand(button, open) {
    button.setAttribute('aria-expanded', String(open));
    const menu = byId(button.getAttribute('aria-controls'));
    if (button.id === 'more') menu.classList.toggle('open',open);
    else menu.hidden = !open;
  }
  function dismiss() { triggers.forEach(button => expand(button,false)); }
  document.addEventListener('click',event => {
    const button = event.target.closest('button');
    const open = triggers.includes(button) && button.getAttribute('aria-expanded') !== 'true';
    if (event.target.closest('#graphics-menu')) return;
    if ([byId('light'),byId('graphics')].includes(button) && byId('tools').classList.contains('open')) {
      expand(byId(button.id === 'light' ? 'graphics' : 'light'),false);
      expand(button,open);
      return;
    }
    dismiss();
    if (open) expand(button,true);
  });
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('header')) dismiss();
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('header')) dismiss();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const active = triggers.find(button => button.getAttribute('aria-expanded') === 'true');
    if (active) {
      event.preventDefault();
      dismiss();
      (['light','graphics'].includes(active.id) && byId('more').offsetWidth ? byId('more') : active).focus();
    }
  });
  matchMedia('(max-width: 760px)').addEventListener('change',dismiss);
})();
