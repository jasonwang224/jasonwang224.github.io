'use strict';
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();
const art = document.querySelector('#hero-art');
const frame = art?.querySelector('.art-frame');
if (art && frame && !matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(pointer: fine)').matches) {
  art.addEventListener('pointermove', event => {
    const bounds = art.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    frame.style.transform = `rotateX(${-y * 8}deg) rotateY(${x * 10}deg) rotateZ(-4deg)`;
  });
  art.addEventListener('pointerleave', () => { frame.style.transform = ''; });
}
