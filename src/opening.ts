import { punchScreen, unlock } from './audio';

type Point = [number, number];
type Shard = { vertices: Point[]; x: number; y: number; spin: number; speed: number; shade: number };
const IMPACT = .72;
const LENGTH = 3.48;

function glassPieces() {
  const count = 17;
  const rings: Point[][] = [Array.from({ length: count }, (): Point => [0, 0])];
  for (const [j, radius] of [.13, .33, .71, 1.65].entries()) {
    rings.push(Array.from({ length: count }, (_, i): Point => {
      const angle = i * 2 * Math.PI / count + .105 * Math.sin(i * 2.71 + j);
      const distance = radius * (.86 + .24 * (.5 + .5 * Math.sin(i * 12.99 + j * 2.17)));
      return [Math.cos(angle) * distance, Math.sin(angle) * distance];
    }));
  }

  return rings.slice(1).flatMap((ring, radial) => ring.map((point, i): Shard => {
    const next = (i + 1) % count;
    const inner = rings[radial];
    const vertices = [inner[i], point, ring[next], inner[next]];
    const x = vertices.reduce((total, vertex) => total + vertex[0], 0) / 4;
    const y = vertices.reduce((total, vertex) => total + vertex[1], 0) / 4;
    return { vertices, x, y, spin: Math.sin(i * 6.7 + radial) * 1.75,
      speed: (.7 + (i % 5) * .17) * (1.2 - radial * .12), shade: (i * 13 + radial * 21) % 35 };
  }));
}

export function createOpening(disabled: boolean, reduced: boolean) {
  const intro = document.querySelector<HTMLElement>('#opening')!;
  const game = document.querySelector<HTMLElement>('#interface')!;
  const gate = document.querySelector<HTMLButtonElement>('#enter')!;
  const skip = document.querySelector<HTMLButtonElement>('#skip')!;
  const canvas = document.querySelector<HTMLCanvasElement>('#glass')!;
  const ctx = canvas.getContext('2d')!;
  intro.hidden = disabled;
  game.inert = !disabled;
  game.classList.toggle('intro-active', !disabled);
  const shards = glassPieces();
  let elapsed = -1;
  let loaded = false;
  let pending = false;
  let impacted = false;
  let closed = disabled;
  let interacted = false;
  let originX = .5, originY = .49;

  function close() {
    if (closed) return;
    closed = true;
    intro.hidden = true;
    game.inert = false;
    game.classList.remove('intro-active');
    removeEventListener('resize', resize);
    intro.dispatchEvent(new Event('introclosed'));
    document.querySelector<HTMLButtonElement>('#menu-nav [aria-current=page]')?.focus({ preventScroll: true });
  }
  function play() {
    if (closed || elapsed >= 0) return;
    elapsed = 0;
    intro.dataset.phase = 'windup';
    skip.focus({ preventScroll: true });
  }

  intro.addEventListener('pointerdown', () => { interacted = true; }, { capture: true });
  intro.addEventListener('keydown', () => { interacted = true; }, { capture: true });
  gate.onclick = () => {
    pending = true;
    void unlock();
    if (loaded) play();
    else {
      gate.disabled = true;
      gate.textContent = 'Cargando…';
    }
  };
  skip.onclick = close;
  intro.addEventListener('keydown', event => {
    if (event.key === 'Escape') close();
    if (event.key === 'Tab' && elapsed >= 0) {
      event.preventDefault();
      skip.focus();
    }
  });

  function resize() {
    const ratio = Math.min(1.7, devicePixelRatio);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  if (!disabled) {
    resize();
    addEventListener('resize', resize);
  }

  function draw(age: number) {
    const w = innerWidth, h = innerHeight;
    ctx.clearRect(0, 0, w, h);
    const scale = Math.hypot(w, h) * .55;
    const cx = w * originX, cy = h * originY;
    const motion = reduced ? 0 : Math.max(0, age - .045);
    const fade = Math.max(0, 1 - age / (reduced ? .38 : 1.02));
    if (fade > 0) {
      ctx.globalAlpha = fade;
      for (const piece of shards) {
        ctx.save();
        ctx.translate(cx + (piece.x + piece.x * motion * piece.speed * 1.8) * scale,
          cy + (piece.y + piece.y * motion * piece.speed * 1.8 + motion * motion * .30) * scale);
        ctx.rotate(motion * piece.spin);
        ctx.beginPath();
        for (const [i, [x, y]] of piece.vertices.entries()) {
          const localX = (x - piece.x) * scale, localY = (y - piece.y) * scale;
          if (i === 0) ctx.moveTo(localX, localY);
          else ctx.lineTo(localX, localY);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(${24 + piece.shade}, ${12 + piece.shade * .55}, ${12 + piece.shade * .50}, .80)`;
        ctx.strokeStyle = `rgba(255, 215, 183, ${.33 + piece.shade / 85})`;
        ctx.lineWidth = 1.35;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    const flash = Math.max(0, 1 - age / .135) * (reduced ? .09 : .70);
    if (flash > 0) {
      ctx.globalAlpha = flash;
      const light = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * .62);
      light.addColorStop(0, '#fff0d4');
      light.addColorStop(.24, '#f8ae69');
      light.addColorStop(1, '#f2782600');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;
  }

  return {
    ready() {
      if (closed) return;
      loaded = true;
      if (pending) play();
      else void unlock().then(allowed => { if (allowed && !interacted) play(); });
    },
    close,
    trackImpact(x: number, y: number) {
      if (impacted) return;
      originX = Math.min(.60, Math.max(.40, x));
      originY = Math.min(.58, Math.max(.40, y));
      intro.style.setProperty('--break-x', `${originX * 100}%`);
      intro.style.setProperty('--break-y', `${originY * 100}%`);
    },
    get showingFighter() { return !closed && elapsed >= 0 && elapsed < IMPACT + .23; },
    poseTime() { return Math.min(1, elapsed / (IMPACT / .44)); },
    update(dt: number) {
      if (closed || elapsed < 0) return;
      elapsed += dt;
      if (elapsed < IMPACT) return;
      if (!impacted) {
        impacted = true;
        punchScreen();
        intro.dataset.phase = 'broken';
      }
      const age = elapsed - IMPACT;
      const reveal = Math.min(1, Math.max(0, (age - .065) / .56));
      intro.style.setProperty('--reveal', `${(1 - (1 - reveal) ** 2) * 79}%`);
      draw(age);
      if (elapsed > LENGTH - .34) {
        game.classList.remove('intro-active');
        intro.style.opacity = String(Math.max(0, (LENGTH - elapsed) / .34));
      }
      if (elapsed > LENGTH) close();
    },
  };
}
