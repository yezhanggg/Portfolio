// The project cards on /professional: a vertical deck of thick cards. The card in front is large
// and close, tilting a little towards the pointer; the ones before and after it fold back over
// their top and bottom edges, so their backs (a blurred cover and the project's name) face you;
// further ones lie almost flat against the edge of the screen. Scroll, drag, swipe or the arrow
// keys turn it; it always comes to rest on a card. After a 3D card carousel by 21st.dev, made
// calmer: frame-rate-independent easing, a notch of a mouse wheel is one card, and nothing else on
// the page moves with it.
//
// pose() is shared with the page, which places the cards for the first paint before this runs.

export const PERSPECTIVE = 1350;
const NEAR = 400; // how far forward the card in front comes (px): it shows PERSPECTIVE/(PERSPECTIVE-NEAR) times its size

const sstep = (t) => t * t * (3 - 2 * t);

// Where a card is drawn, from its distance o to the front (in cards; + is below), the card's
// height and the height of the stage: y and z (px), and its turn round its own x axis (deg).
export function pose(o, cardH, h) {
  const a = Math.abs(o), s = Math.sign(o), gap = cardH * 0.17, D = PERSPECTIVE;
  let y, z, rot;
  if (a <= 1) {
    const e = sstep(a);
    [y, z, rot] = [e * (cardH + gap), NEAR + e * (220 - NEAR), e * 132];
  } else if (a <= 2) {
    const e = sstep(a - 1), sEnd = D / (D + 60), yEnd = (h / 2 + 55) / sEnd - cardH / 2;
    [y, z, rot] = [cardH + gap + e * (yEnd - cardH - gap), 220 + e * (-60 - 220), 132 + e * 43];
  } else {
    const e = sstep(Math.min(a - 2, 1)), s2 = D / (D + 60), s3 = D / (D + 250);
    const y2 = (h / 2 + 55) / s2 - cardH / 2, y3 = (h / 2 + 100) / s3 + cardH / 2;
    [y, z, rot] = [y2 + e * (y3 - y2), -60 + e * (-250 + 60), 175 + e * 20];
  }
  return { y: s * y, z, rot: s * rot, hidden: a > 3 };
}

export const transform = (p, tiltX = 0, tiltY = 0) =>
  `translate3d(0, ${p.y.toFixed(2)}px, ${p.z.toFixed(2)}px) rotateX(${(p.rot + tiltX).toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) rotateZ(-2.5deg)`;

/**
 * Brings the deck in `stage` to life. opts: start (the card in front first), still (reduced
 * motion), busy() (true while the page wants no input, e.g. the full-screen code), onActive(i),
 * onMeasure(seen) (the width of the card in front as it is seen, px, whenever the stage resizes).
 * Returns { go(i), by(n), active() }.
 */
export function mount(stage, opts = {}) {
  const rig = stage.querySelector("[data-rig]");
  const cards = [...rig.querySelectorAll("[data-card]")];
  const N = cards.length;
  const still = !!opts.still, busy = opts.busy || (() => false);
  const mod = (v) => ((v % N) + N) % N;
  const wrap = (v) => mod(v + N / 2) - N / 2; // the shorter way round, in [-N/2, N/2)

  let p = opts.start || 0, t = p, snapTo = null, lean = 0, lastInput = -1e9;
  let cardH = 200, h = 900, active = -1, raf = 0, last = 0, touching = false;
  const m = { x: 0, y: 0, tx: 0, ty: 0 };

  function measure() {
    const r = stage.getBoundingClientRect(), uz = Math.max(1, Math.min(innerWidth / 1440, innerHeight / 900));
    h = r.height;
    // the card in front, as seen: no wider than the column, and short enough for its neighbours
    const seen = Math.max(160, Math.min(r.width - 24, 600 * uz, 0.62 * h));
    const cardW = (seen * (PERSPECTIVE - NEAR)) / PERSPECTIVE;
    cardH = cardW / 1.6;
    rig.style.setProperty("--cw", `${cardW.toFixed(1)}px`);
    rig.style.setProperty("--ch", `${cardH.toFixed(1)}px`);
    opts.onMeasure?.(seen); // (the page sets the name of the project in front beside it)
  }

  function render() {
    const now = mod(Math.round(p));
    cards.forEach((c, i) => {
      const o = wrap(p - i), q = pose(-o, cardH, h); // (-: the next card waits below)
      if (q.hidden) return void (c.style.visibility = "hidden");
      const f = Math.max(0, 1 - Math.abs(o)); // only the card in front follows the pointer
      c.style.visibility = "";
      c.style.transform = transform(q, still ? 0 : -m.y * 8 * f, still ? 0 : m.x * 10 * f);
      c.classList.toggle("front", i === now);
    });
    if (now !== active) {
      active = now;
      opts.onActive?.(now);
    }
  }

  function frame(time) {
    raf = 0;
    const dt = Math.min(0.05, last ? (time - last) / 1000 : 1 / 60);
    last = time;
    const k = (rate) => 1 - Math.exp(-rate * dt);
    if (!touching && performance.now() - lastInput > 150) {
      if (snapTo === null) snapTo = Math.round(t + 0.35 * lean);
      t += (snapTo - t) * k(9);
    }
    p = still ? t : p + (t - p) * k(8);
    m.x += (m.tx - m.x) * k(5);
    m.y += (m.ty - m.y) * k(5);
    render();
    const settled = snapTo !== null && Math.abs(snapTo - t) < 1e-4 && Math.abs(t - p) < 1e-4 && Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) < 1e-3;
    if (settled) {
      [t, p, m.x, m.y] = [snapTo, snapTo, m.tx, m.ty];
      render();
      last = 0;
    } else raf = requestAnimationFrame(frame);
  }
  const play = () => raf || (raf = requestAnimationFrame(frame));
  const nudge = () => ((lastInput = performance.now()), (snapTo = null), play());

  // Scroll: anywhere on the page (it never scrolls itself). A wheel's notch is a card; a trackpad
  // turns it smoothly and it rests on the next card the way it was going.
  addEventListener(
    "wheel",
    (e) => {
      if (busy() || e.ctrlKey) return;
      e.preventDefault();
      let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      d *= e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1;
      if (!d) return;
      t += Math.max(-0.6, Math.min(0.6, d * 0.0024));
      lean = Math.sign(d);
      nudge();
    },
    { passive: false },
  );

  // Drag (a mouse) or swipe (a finger) on the deck: it follows, and a flick carries on.
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.button || busy()) return;
    drag = { id: e.pointerId, y: e.clientY, from: t, moved: false, ly: e.clientY, lt: e.timeStamp, v: 0 };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dy) < 6) return;
      drag.moved = touching = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add("dragging");
    }
    const dt = e.timeStamp - drag.lt;
    if (dt > 0) drag.v = 0.75 * ((e.clientY - drag.ly) / dt) + 0.25 * drag.v;
    [drag.ly, drag.lt] = [e.clientY, e.timeStamp];
    t = drag.from - dy / (cardH * 1.17);
    nudge();
  });
  let dragged = false;
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { moved, v } = drag;
    drag = null;
    touching = false;
    stage.classList.remove("dragging");
    if (!moved) return;
    dragged = true;
    setTimeout(() => (dragged = false), 0);
    t -= Math.max(-1.5, Math.min(1.5, (v * 180) / (cardH * 1.17))); // (the flick)
    lean = 0;
    nudge();
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("click", (e) => dragged && (e.preventDefault(), e.stopPropagation()), true);

  // The card in front tilts towards the pointer.
  if (!still) {
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = stage.getBoundingClientRect();
      m.tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
      m.ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
      play();
    });
    document.addEventListener("pointerleave", () => ((m.tx = m.ty = 0), play()));
  }

  // A click on the card in front opens it (the browser follows its link); on any other, brings it round.
  cards.forEach((c, i) =>
    c.addEventListener("click", (e) => {
      if (i === active && Math.abs(t - p) < 0.05) return opts.onOpen?.(i);
      e.preventDefault();
      go(i);
    }),
  );

  const go = (i) => {
    const at = snapTo ?? Math.round(t);
    snapTo = at + wrap(i - at);
    lastInput = -1e9;
    play();
  };
  const by = (n) => {
    snapTo = (snapTo ?? Math.round(t)) + n;
    lastInput = -1e9;
    play();
  };

  new ResizeObserver(() => (measure(), render())).observe(stage);
  measure();
  render();
  return { go, by, active: () => active };
}
