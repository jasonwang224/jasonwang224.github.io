'use strict';

const page = document.documentElement;
const theme = document.querySelector('.theme');
const night = document.querySelector('.night');
const sound = document.querySelector('.sound');
const projects = document.querySelector('.projects');
const views = document.querySelector('.layouts');
const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const narrow = matchMedia('(max-width: 940px)');

document.querySelector('#year').textContent = new Date().getFullYear();

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ }
}

function setNight(isNight) {
  if (isNight) night.classList.add('ready');
  page.dataset.theme = isNight ? 'night' : 'day';
  document.querySelector('meta[name=theme-color]').content = isNight ? '#06163e' : '#a4d8ff';
  theme.setAttribute('aria-pressed', String(isNight));
  theme.title = isNight ? 'Switch to day' : 'Switch to night';
}
setNight(page.dataset.theme === 'night');
theme.hidden = false;
theme.addEventListener('pointerenter', () => night.classList.add('ready'), { once: true });
theme.addEventListener('click', () => {
  setNight(page.dataset.theme !== 'night');
  remember('jason-theme', page.dataset.theme);
  player?.switchTo(page.dataset.theme);
});

// Place each glint on the lake in the coordinates of the full panorama.
const glints = document.querySelector('.glints');
[[25,76],[31,83],[36,79],[17,90],[44,86],[52,82],[58,81],[21,78],[28,86]]
  .forEach(([x, y], i) => {
    const star = document.createElement('i');
    star.style.left = x + '%';
    star.style.top = y + '%';
    star.style.animationDelay = (-i * 2.2) + 's';
    glints.appendChild(star);
  });

function chooseLayout(view) {
  projects.classList.toggle('list', view === 'list');
  for (const button of views.children) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
}
try { if (localStorage.getItem('jason-layout') === 'list') chooseLayout('list'); } catch {}
views.hidden = false;
views.addEventListener('click', event => {
  const view = event.target.closest('button')?.dataset.view;
  if (!view) return;
  chooseLayout(view);
  remember('jason-layout', view);
});

function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.hidden = false;
menu.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  toggleMenu(open);
  if (open) nav.querySelector('a').focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('focusin', event => {
  if (!menu.contains(event.target) && !nav.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
narrow.addEventListener('change', () => toggleMenu(false));

// The Far Shore — two performances with a shared 96-second tempo map.
// Only a click on the speaker creates a context or requests audio.
let player;
function createPlayer() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = .56;
  master.connect(context.destination);
  let current, firstBeat, request;

  function visibility() {
    if (document.hidden) context.suspend();
    else context.resume().catch(failed);
  }

  function failed() {
    if (player?.stop !== stop) return;
    mute();
    sound.title = 'Music unavailable. Click to retry';
  }

  async function switchTo(scene) {
    request?.abort();
    sound.removeAttribute('aria-busy');
    sound.title = 'Mute The Far Shore';
    if (current?.scene === scene) return;
    const controller = new AbortController();
    const { signal } = controller;
    request = controller;
    sound.setAttribute('aria-busy', 'true');
    sound.title = 'Loading The Far Shore…';
    try {
      const response = await fetch('./assets/shore-' + scene + '.mp3', { signal });
      if (!response.ok) throw new Error('Music unavailable');
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (signal.aborted) return;

      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopEnd = Math.min(96, buffer.duration);
      source.connect(gain).connect(master);
      const start = context.currentTime + .03;
      firstBeat ??= start;
      // Enter the new performance at the same beat, even after a slow download.
      source.start(start, (start - firstBeat) % source.loopEnd);
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, start, current ? .36 : .09);
      if (current) {
        current.gain.gain.setTargetAtTime(0, start, .36);
        current.source.stop(start + 2.2);
      }
      current = { scene, source, gain };
      sound.title = 'Mute The Far Shore';
    } catch {
      if (signal.aborted) return;
      if (!current) failed();
      else sound.title = 'Mute The Far Shore';
    } finally {
      if (!signal.aborted) sound.removeAttribute('aria-busy');
    }
  }

  function stop() {
    request?.abort();
    document.removeEventListener('visibilitychange', visibility);
    master.gain.setTargetAtTime(0, context.currentTime, .045);
    setTimeout(() => context.close(), 290);
  }

  document.addEventListener('visibilitychange', visibility);
  context.resume().catch(failed);
  return { switchTo, stop };
}

function mute() {
  player?.stop();
  player = null;
  sound.removeAttribute('aria-busy');
  sound.setAttribute('aria-pressed', 'false');
  sound.title = 'Play The Far Shore';
}

if (window.AudioContext) {
  sound.hidden = false;
  sound.addEventListener('click', () => {
    if (player) return mute();
    try {
      player = createPlayer();
      sound.setAttribute('aria-pressed', 'true');
      player.switchTo(page.dataset.theme);
    } catch {
      mute();
      sound.title = 'Music unavailable. Click to retry';
    }
  });
  window.addEventListener('pagehide', mute);
}
