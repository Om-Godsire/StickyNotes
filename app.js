import { progress, setupScene } from './journey.js';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const still = reduce.matches || new URLSearchParams(location.search).has('still');

/* Android visitors get Android first, in reading and tab order too */
if (document.documentElement.classList.contains('is-android')) {
  const copySheet = document.querySelector('.sheet-copy');
  copySheet?.parentElement.prepend(copySheet);
  const andInst = document.querySelector('.inst-and');
  andInst?.parentElement.prepend(andInst);
}

/* Carbon demo: what you write on the original comes through on the copy */
const input = document.getElementById('carbon-input');
const output = document.getElementById('carbon-output');
if (input && output) {
  const copy = () => {
    const lines = input.value.split('\n').slice(0, 3);
    output.replaceChildren();
    lines.forEach((line, i) => {
      if (i) output.append(document.createElement('br'));
      output.append(document.createTextNode(line));
    });
  };
  input.addEventListener('input', copy);
  copy();
}

/* Sheets slide up like the next page of the pad */
const papers = document.querySelectorAll('.paper');
if ('IntersectionObserver' in window && !still) {
  document.documentElement.classList.add('reveal');
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -12% 0px' });
  papers.forEach(p => io.observe(p));
} else {
  papers.forEach(p => p.classList.add('in'));
}

/* Journey */
const journey = document.getElementById('journey');
const stageScene = journey?.querySelector('.stage .scene');
const steps = journey ? [...journey.querySelectorAll('.step-list li')] : [];

function setStep(n) {
  steps.forEach((li, i) => {
    li.classList.toggle('on', i < n);
    li.classList.toggle('last', i === n - 1);
  });
}

function buildFrames() {
  if (journey.querySelector('.frames')) return;
  document.documentElement.classList.add('reduce');
  const frames = document.createElement('div');
  frames.className = 'frames';
  const at = [0.16, 0.38, 0.62, 1];
  const captions = steps.map(li => li.textContent.trim());
  const renders = at.map((p, i) => {
    const fig = document.createElement('figure');
    fig.className = 'frame';
    const scene = stageScene.cloneNode(true);
    scene.querySelector('.dn')?.remove();
    fig.append(scene);
    const cap = document.createElement('figcaption');
    cap.textContent = captions[i] || '';
    fig.append(cap);
    frames.append(fig);
    return () => setupScene(scene)(p);
  });
  journey.querySelector('.steps').append(frames);
  steps.forEach(li => li.classList.add('on'));
  const draw = () => renders.forEach(r => r());
  requestAnimationFrame(draw);
  window.addEventListener('resize', () => requestAnimationFrame(draw));
}

if (journey && stageScene) {
  if (still) {
    buildFrames();
  } else {
    const render = setupScene(stageScene);
    let queued = false;
    const tick = () => {
      queued = false;
      setStep(render(progress(journey)));
    };
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    if (document.fonts) document.fonts.ready.then(request);
    request();
    reduce.addEventListener?.('change', e => { if (e.matches) location.reload(); });
  }
}
