<template>
  <canvas ref="canvas" class="terrain-field" aria-hidden="true"></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const canvas = ref(null);
let cleanup;

onMounted(() => {
  const surface = canvas.value;
  const context = surface.getContext('2d');
  if (!context) return;

  const hero = surface.parentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const target = { x: 0, y: 0, strength: 0 };
  const pointer = { ...target };
  let frame = 0;
  let width = 0;
  let height = 0;
  let visible = false;

  function draw(time) {
    context.clearRect(0, 0, width, height);
    const unit = Math.min(width, height);
    const phase = motion.matches ? 0 : time * 0.00028;
    const originX = width * 0.27 + pointer.x * 20;
    const originY = height * 0.64 + pointer.y * 16;

    for (let ring = 0; ring < 24; ring++) {
      const radius = unit * (0.065 + ring * 0.027);
      context.beginPath();
      for (let step = 0; step < 96; step++) {
        const angle = step / 96 * Math.PI * 2;
        const distortion = 1 + Math.sin(angle * 3 + ring * 0.105 + phase) * 0.16
          + Math.cos(angle * 5 + ring * 0.08 - phase * 0.75) * 0.09;
        const x = originX + Math.cos(angle) * radius * distortion * 1.24;
        const y = originY + Math.sin(angle) * radius * distortion * 0.88;
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      const sweep = Math.max(0, 1 - Math.abs(ring / 24 - (phase * 0.16 % 1)) * 5);
      const accent = ring % 5 === 0;
      const alpha = (accent ? 0.19 : 0.105) + sweep * 0.11 + pointer.strength * 0.095;
      context.strokeStyle = accent ? `rgba(196,255,69,${alpha})` : `rgba(166,191,175,${alpha})`;
      context.lineWidth = accent ? 1 : 0.75;
      context.stroke();
    }
  }

  function tick(time) {
    frame = 0;
    pointer.x += (target.x - pointer.x) * 0.075;
    pointer.y += (target.y - pointer.y) * 0.075;
    pointer.strength += (target.strength - pointer.strength) * 0.08;
    draw(time);
    schedule();
  }

  function schedule() {
    if (visible && !motion.matches && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (motion.matches) Object.assign(pointer, { x: 0, y: 0, strength: 0 });
    if (visible) draw(performance.now());
    schedule();
  }

  function resize() {
    width = surface.clientWidth;
    height = surface.clientHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    surface.width = Math.round(width * pixelRatio);
    surface.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    draw(performance.now());
  }

  function move(event) {
    if (motion.matches || event.pointerType === 'touch') return;
    const bounds = hero.getBoundingClientRect();
    target.x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    target.y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    target.strength = 1;
  }

  function reset() {
    Object.assign(target, { x: 0, y: 0, strength: 0 });
  }

  const resizeObserver = new ResizeObserver(resize);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  resizeObserver.observe(surface);
  intersectionObserver.observe(hero);
  hero.addEventListener('pointermove', move, { passive: true });
  hero.addEventListener('pointerleave', reset);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);

  cleanup = () => {
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    hero.removeEventListener('pointermove', move);
    hero.removeEventListener('pointerleave', reset);
    motion.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
  };
});

onBeforeUnmount(() => cleanup?.());
</script>

<style scoped>
.terrain-field {
  position: absolute;
  inset: 0 auto 0 0;
  width: 72%;
  height: 100%;
  pointer-events: none;
  mask-image: linear-gradient(90deg, #000 42%, transparent 100%);
}

@media (max-width: 800px) {
  .terrain-field {
    width: 100%;
    opacity: .65;
    mask-image: linear-gradient(0deg, #000 24%, transparent 75%);
  }
}
</style>
