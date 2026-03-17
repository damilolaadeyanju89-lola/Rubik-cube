const cubeEl = document.getElementById('cube');
const sceneEl = document.getElementById('scene');
const introTriggerEl = document.getElementById('intro-trigger');
const shuffleBtn = document.getElementById('shuffle');
const resetBtn = document.getElementById('reset');
const progressBars = document.querySelectorAll('.bg-progress-line');
const floatingTaglineEl = document.getElementById('floating-tagline');

const FACE_COLORS = {
  U: '#0b1f66',
  D: '#0b1f66',
  F: '#0b1f66',
  B: '#0b1f66',
  L: '#0b1f66',
  R: '#0b1f66'
};

const cubies = [];
const cubieSize = () => sceneEl.clientWidth / 3;
let isAnimating = false;
let introInProgress = true;
let introPlayed = false;
let cubieGap = 0;
let hasExploded = false;
let burstTimerId = null;
let logoTimerId = null;
let drag = { active: false, x: 0, y: 0, rx: -28, ry: 35 };

function triggerAftershock() {
  document.body.classList.remove('cube-aftershock');
  void document.body.offsetWidth;
  document.body.classList.add('cube-aftershock');

  setTimeout(() => {
    document.body.classList.remove('cube-aftershock');
  }, 950);
}

function activateBar(bar, durationMs) {
  bar.style.setProperty('--fill-duration', `${durationMs / 1000}s`);
  bar.classList.remove('completed');
  bar.classList.add('active');
}

function completeBar(bar) {
  bar.classList.remove('active');
  bar.classList.add('completed');
}

function roundCoord(value) {
  return Math.round(value);
}

function buildCube() {
  clearTimeout(burstTimerId);
  clearTimeout(logoTimerId);
  burstTimerId = null;
  logoTimerId = null;
  hasExploded = false;
  cubieGap = 0;
  introInProgress = !introPlayed;
  isAnimating = false;
  cubeEl.classList.remove('cube-burst-shake', 'cube-logo-formed');
  floatingTaglineEl?.classList.remove('is-visible');
  cubeEl.innerHTML = '';
  cubies.length = 0;

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const cubie = document.createElement('div');
        cubie.className = 'cubie';

        const state = { x, y, z };
        cubie.dataset.x = String(x);
        cubie.dataset.y = String(y);
        cubie.dataset.z = String(z);

        addStickers(cubie, state);
        cubeEl.appendChild(cubie);
        cubies.push(cubie);
      }
    }
  }

  updateCubieTransforms();
}

function addStickers(cubie, state) {
  const faces = [
    { key: 'F', show: state.z === 1, transform: 'translateZ(var(--d))' },
    { key: 'B', show: state.z === -1, transform: 'rotateY(180deg) translateZ(var(--d))' },
    { key: 'U', show: state.y === 1, transform: 'rotateX(90deg) translateZ(var(--d))' },
    { key: 'D', show: state.y === -1, transform: 'rotateX(-90deg) translateZ(var(--d))' },
    { key: 'R', show: state.x === 1, transform: 'rotateY(90deg) translateZ(var(--d))' },
    { key: 'L', show: state.x === -1, transform: 'rotateY(-90deg) translateZ(var(--d))' }
  ];

  faces.forEach(({ key, show, transform }) => {
    if (!show) {
      return;
    }
    const sticker = document.createElement('div');
    sticker.className = 'sticker';
    sticker.style.background = FACE_COLORS[key];
    sticker.style.transform = transform;
    cubie.appendChild(sticker);
  });
}

function updateCubieTransforms() {
  const size = cubieSize();
  const half = size / 2;
  const step = size + cubieGap;
  cubeEl.style.setProperty('--d', `${half}px`);

  cubies.forEach((cubie) => {
    const x = Number(cubie.dataset.x);
    const y = Number(cubie.dataset.y);
    const z = Number(cubie.dataset.z);

    cubie.style.transform = `translate3d(${x * step + step}px, ${-y * step + step}px, ${z * step}px)`;
  });
}

function rotateCoords(x, y, z, axis, dir) {
  if (axis === 'x') {
    return dir === 1 ? [x, -z, y] : [x, z, -y];
  }
  if (axis === 'y') {
    return dir === 1 ? [z, y, -x] : [-z, y, x];
  }
  return dir === 1 ? [-y, x, z] : [y, -x, z];
}

function getLayerFilter(move) {
  const base = move[0];
  const prime = move.endsWith("'");

  switch (base) {
    case 'F':
      return { axis: 'z', layer: 1, dir: prime ? -1 : 1 };
    case 'B':
      return { axis: 'z', layer: -1, dir: prime ? 1 : -1 };
    case 'U':
      return { axis: 'y', layer: 1, dir: prime ? 1 : -1 };
    case 'D':
      return { axis: 'y', layer: -1, dir: prime ? -1 : 1 };
    case 'L':
      return { axis: 'x', layer: -1, dir: prime ? -1 : 1 };
    case 'R':
      return { axis: 'x', layer: 1, dir: prime ? 1 : -1 };
    default:
      return null;
  }
}

function rotate(move) {
  if (isAnimating || hasExploded) {
    return;
  }

  const config = getLayerFilter(move);
  if (!config) {
    return;
  }

  isAnimating = true;
  setControlsDisabled(true);

  const selection = cubies.filter((c) => Number(c.dataset[config.axis]) === config.layer);

  selection.forEach((cubie) => {
    const x = Number(cubie.dataset.x);
    const y = Number(cubie.dataset.y);
    const z = Number(cubie.dataset.z);
    const [nx, ny, nz] = rotateCoords(x, y, z, config.axis, config.dir);
    cubie.dataset.x = String(roundCoord(nx));
    cubie.dataset.y = String(roundCoord(ny));
    cubie.dataset.z = String(roundCoord(nz));
  });

  updateCubieTransforms();

  setTimeout(() => {
    isAnimating = false;
    setControlsDisabled(false);
  }, 150);
}

function setControlsDisabled(disabled) {
  document.querySelectorAll('button[data-move], #shuffle, #reset').forEach((btn) => {
    btn.disabled = disabled;
  });
}

function shuffleCube(count = 18) {
  const moves = ['F', "F'", 'B', "B'", 'U', "U'", 'D', "D'", 'L', "L'", 'R', "R'"];
  let index = 0;

  const timer = setInterval(() => {
    if (index >= count) {
      clearInterval(timer);
      return;
    }
    const move = moves[Math.floor(Math.random() * moves.length)];
    rotate(move);
    index += 1;
  }, 180);
}

function initControls() {
  document.querySelectorAll('button[data-move]').forEach((btn) => {
    btn.addEventListener('click', () => rotate(btn.dataset.move));
  });

  if (shuffleBtn) {
    shuffleBtn.addEventListener('click', () => {
      if (!isAnimating) {
        shuffleCube();
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!isAnimating) {
        buildCube();
      }
    });
  }
}

function initDrag() {
  sceneEl.addEventListener('pointerdown', (event) => {
    if (introInProgress) {
      return;
    }

    drag.active = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    sceneEl.setPointerCapture(event.pointerId);
  });

  sceneEl.addEventListener('pointermove', (event) => {
    if (!drag.active || hasExploded) {
      return;
    }

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;

    drag.ry += dx * 0.35;
    drag.rx -= dy * 0.35;

    drag.x = event.clientX;
    drag.y = event.clientY;

    cubeEl.style.transform = `rotateX(${drag.rx}deg) rotateY(${drag.ry}deg)`;
  });

  const stop = () => {
    drag.active = false;
  };

  sceneEl.addEventListener('pointerup', stop);
  sceneEl.addEventListener('pointercancel', stop);
  sceneEl.addEventListener('pointerleave', stop);
}

function explodeWholeCube() {
  if (hasExploded) {
    return;
  }

  hasExploded = true;
  isAnimating = true;
  introInProgress = true;
  setControlsDisabled(true);
  floatingTaglineEl?.classList.add('is-visible');

  const size = cubieSize();
  const step = size + cubieGap;

  cubies.forEach((cubie) => {
    const x = Number(cubie.dataset.x);
    const y = Number(cubie.dataset.y);
    const z = Number(cubie.dataset.z);

    const baseX = x * step + step;
    const baseY = -y * step + step;
    const baseZ = z * step;

    const dirX = Math.random() * 2 - 1;
    const dirY = Math.random() * 2 - 1;
    const dirZ = Math.random() * 2 - 1;
    const length = Math.hypot(dirX, dirY, dirZ) || 1;
    const distance = 650 + Math.random() * 1050;

    const scatterX = (dirX / length) * distance;
    const scatterY = (dirY / length) * distance;
    const scatterZ = (dirZ / length) * distance;

    const rotateX = (Math.random() - 0.5) * 520;
    const rotateY = (Math.random() - 0.5) * 520;
    const rotateZ = (Math.random() - 0.5) * 520;

    const duration = 3800 + Math.random() * 1800;
    const delay = Math.random() * 320;

    cubie.style.transition = `transform ${duration}ms cubic-bezier(0.16, 0.7, 0.22, 1), opacity ${duration}ms linear, filter ${duration}ms linear`;
    cubie.style.transitionDelay = `${delay}ms`;

    cubie.style.transform = `translate3d(${baseX + scatterX}px, ${baseY + scatterY}px, ${baseZ + scatterZ}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`;
    cubie.style.opacity = '1';
    cubie.style.filter = 'none';
  });
}

function runBurstScatterSequence() {
  if (hasExploded) {
    return;
  }

  cubeEl.classList.remove('cube-burst-shake');
  void cubeEl.offsetWidth;
  cubeEl.classList.add('cube-burst-shake');

  setTimeout(() => {
    cubeEl.classList.remove('cube-burst-shake');
    explodeWholeCube();
  }, 780);
}

function floatCubies() {
  cubies.forEach((cubie) => {
    const base = cubie.style.transform;
    cubie.style.transition = 'none';
    cubie.style.transitionDelay = '0ms';

    const driftX = (Math.random() - 0.5) * 100;
    const driftY = (Math.random() - 0.5) * 100;
    const driftZ = (Math.random() - 0.5) * 70;
    const spinX  = (Math.random() - 0.5) * 150;
    const spinY  = (Math.random() - 0.5) * 150;
    const spinZ  = (Math.random() - 0.5) * 110;
    const duration = 8000 + Math.random() * 8000;

    cubie.animate(
      [
        { transform: base },
        { transform: `${base} translate3d(${driftX}px,${driftY}px,${driftZ}px) rotateX(${spinX}deg) rotateY(${spinY}deg) rotateZ(${spinZ}deg)` },
        { transform: base }
      ],
      {
        duration,
        iterations: Infinity,
        easing: 'ease-in-out',
        delay: Math.random() * 3000,
        fill: 'both'
      }
    );
  });
}

function runIntroAnimation() {
  if (introPlayed || isAnimating) {
    return;
  }

  introPlayed = true;
  isAnimating = true;
  setControlsDisabled(true);

  activateBar(progressBars[0], 3900);

  cubeEl.classList.add('intro-roll');

  setTimeout(() => {
    cubeEl.classList.remove('intro-roll');

    completeBar(progressBars[0]);
    activateBar(progressBars[1], 980);

    introInProgress = false;
    isAnimating = false;
    setControlsDisabled(false);

    cubeEl.style.transform = `rotateX(${drag.rx}deg) rotateY(${drag.ry}deg)`;
    cubieGap = 0;
    updateCubieTransforms();
    triggerAftershock();
    burstTimerId = setTimeout(() => {
      completeBar(progressBars[1]);
      activateBar(progressBars[2], 6700);
      runBurstScatterSequence();
    }, 980);
    logoTimerId = setTimeout(floatCubies, 7500);

    if (introTriggerEl) {
      introTriggerEl.style.opacity = '0.45';
      introTriggerEl.style.pointerEvents = 'none';
    }
  }, 3900);
}

if (introTriggerEl) {
  introTriggerEl.addEventListener('click', runIntroAnimation);
}

window.addEventListener('resize', updateCubieTransforms);

buildCube();
initControls();
initDrag();
runIntroAnimation();
