<template>
  <section ref="hero" class="campaign-hero" :class="{ 'campaign-hero--paused': paused || reducedMotion }" aria-labelledby="campaign-heading">
    <div class="campaign-atmosphere" aria-hidden="true"></div>
    <img
      :class="['campaign-poster', { 'campaign-poster--hidden': ready }]"
      :src="product.image"
      :alt="ready ? '' : 'Northstar tee with a silver compass and lime orbital print'"
      fetchpriority="high"
      width="1122"
      height="1402"
      ref="poster"
    >
    <canvas ref="canvas" class="campaign-canvas" :class="{ 'campaign-canvas--ready': ready }" aria-hidden="true"></canvas>
    <div class="campaign-vignette" aria-hidden="true"></div>
    <div class="campaign-copy">
      <p>ROBUSTE / UNIFORM 01</p>
      <h1 id="campaign-heading">NORTHSTAR<br>GRAPHIC TEE</h1>
      <button type="button" @click="$emit('view')">SHOP THE TEE <span aria-hidden="true">↗</span></button>
    </div>
    <div
      v-if="ready"
      class="campaign-drag"
      :class="{ 'campaign-drag--active': dragging }"
      aria-hidden="true"
      @pointerdown="dragStart"
      @pointermove="dragMove"
      @pointerup="dragEnd"
      @pointercancel="dragEnd"
      @lostpointercapture="dragEnd"
    ></div>
    <div class="campaign-footer">
      <button v-if="!reducedMotion" class="motion-toggle" type="button" @click="paused = !paused">{{ paused ? 'Play motion' : 'Pause motion' }}</button>
      <div v-if="ready" class="model-controls" aria-label="3D shirt controls">
        <span class="model-hint">Drag to rotate</span>
        <button type="button" :aria-pressed="view === 'front'" @click="showView('front')">Front</button>
        <button type="button" :aria-pressed="view === 'back'" @click="showView('back')">Back</button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

defineProps({ product: { type: Object, required: true } });
defineEmits(['view']);

const hero = ref(null);
const canvas = ref(null);
const poster = ref(null);
const ready = ref(false);
const paused = ref(false);
const reducedMotion = ref(false);
const dragging = ref(false);
const view = ref('front');
let scene;
let frame = 0;
let lastTick = 0;
let time = 0;
let visible = true;
let mobileLayout = false;
let mounted = false;
let yaw = -0.19;
let pitch = 0;
let targetYaw = yaw;
let targetPitch = pitch;
let activePointer;
let pointerX = 0;
let pointerY = 0;
let resizeObserver;
let intersectionObserver;
let motionPreference;

function tick(timestamp) {
  frame = 0;
  const animate = !paused.value && !reducedMotion.value;
  const delta = lastTick ? Math.min(50, timestamp - lastTick) : 0;
  lastTick = timestamp;
  if (animate) time += delta / 1000;

  const follow = reducedMotion.value ? 1 : 0.2;
  yaw += (targetYaw - yaw) * follow;
  pitch += (targetPitch - pitch) * follow;
  const sway = view.value === 'front' ? Math.sin(time * 0.75) * 0.16 : 0;
  scene.draw(time, yaw + sway, pitch, mobileLayout);
  if (animate || Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > 0.001) schedule();
  else lastTick = 0;
}

function schedule() {
  if (scene && visible && !document.hidden && !frame) frame = requestAnimationFrame(tick);
}

function reschedule() {
  cancelAnimationFrame(frame);
  frame = 0;
  lastTick = 0;
  schedule();
}

function updatePreference() {
  reducedMotion.value = motionPreference.matches;
  reschedule();
}

function resize() {
  const { clientWidth: width, clientHeight: height } = hero.value;
  mobileLayout = window.matchMedia('(max-width: 800px)').matches;
  scene.resize(width, height, mobileLayout);
  schedule();
}

function showView(side) {
  view.value = side;
  const desired = side === 'front' ? -0.19 : Math.PI;
  const difference = desired - yaw;
  targetYaw = yaw + Math.atan2(Math.sin(difference), Math.cos(difference));
  targetPitch = 0;
  schedule();
}

function dragStart(event) {
  if (activePointer !== undefined || (event.pointerType === 'mouse' && event.button !== 0)) return;
  activePointer = event.pointerId;
  pointerX = event.clientX;
  pointerY = event.clientY;
  event.currentTarget.setPointerCapture(event.pointerId);
  dragging.value = true;
}

function dragMove(event) {
  if (event.pointerId !== activePointer) return;
  view.value = 'free';
  targetYaw += (event.clientX - pointerX) * 0.011;
  if (event.pointerType !== 'touch') {
    targetPitch = Math.max(-0.38, Math.min(0.38, targetPitch + (event.clientY - pointerY) * 0.006));
  }
  pointerX = event.clientX;
  pointerY = event.clientY;
  schedule();
}

function dragEnd(event) {
  if (event.pointerId !== activePointer) return;
  activePointer = undefined;
  dragging.value = false;
}

function usePoster() {
  cancelAnimationFrame(frame);
  frame = 0;
  resizeObserver?.disconnect();
  intersectionObserver?.disconnect();
  scene?.dispose();
  scene = undefined;
  ready.value = false;
}

watch(paused, reschedule);

onMounted(async () => {
  mounted = true;
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  updatePreference();
  motionPreference.addEventListener('change', updatePreference);
  document.addEventListener('visibilitychange', reschedule);
  canvas.value.addEventListener('webglcontextlost', usePoster);

  try {
    const [{ createCampaignScene }] = await Promise.all([
      import('./campaignScene.js'),
      poster.value.decode(),
    ]);
    if (!mounted) return;
    scene = createCampaignScene(canvas.value, poster.value);
    resize();
    scene.draw(0, yaw, pitch, mobileLayout);
    ready.value = true;
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(hero.value);
    intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      reschedule();
    });
    intersectionObserver.observe(hero.value);
  } catch {
    usePoster();
  }
});

onBeforeUnmount(() => {
  mounted = false;
  usePoster();
  canvas.value?.removeEventListener('webglcontextlost', usePoster);
  motionPreference?.removeEventListener('change', updatePreference);
  document.removeEventListener('visibilitychange', reschedule);
});
</script>

<style scoped>
.campaign-hero {
  min-height: 560px;
  height: clamp(610px, 78svh, 820px);
  position: relative;
  isolation: isolate;
  overflow: hidden;
  background: #111511;
  border-bottom: 1px solid #424b35;
}
.campaign-atmosphere {
  position: absolute;
  inset: -25%;
  background:
    radial-gradient(ellipse at 65% 42%, #485337 0%, transparent 34%),
    radial-gradient(ellipse at 33% 56%, #253338 0%, transparent 41%),
    linear-gradient(145deg,#141b16,#0e110e 72%);
  animation: atmosphere 18s ease-in-out infinite alternate;
}
.campaign-hero--paused .campaign-atmosphere { animation-play-state: paused; }
.campaign-canvas, .campaign-vignette { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.campaign-canvas { opacity: 0; transition: opacity .4s ease; }
.campaign-canvas--ready { opacity: 1; }
.campaign-poster {
  position: absolute;
  top: 3%;
  right: 7%;
  width: 50%;
  height: 91%;
  object-fit: contain;
  mix-blend-mode: lighten;
  mask-image: radial-gradient(ellipse 58% 53% at 50% 49%,#000 68%,transparent 100%);
  transition: opacity .4s ease;
}
.campaign-poster--hidden { opacity: 0; }
.campaign-vignette { background: linear-gradient(90deg,#111511c7,transparent 51%),linear-gradient(0deg,#101210bf,transparent 34%); }
.campaign-copy { position: absolute; top: 48%; left: 8%; transform: translateY(-50%); z-index: 1; }
.campaign-copy p { color: #c4ff45; margin: 0 0 18px; font-size: 11px; font-weight: 700; letter-spacing: .17em; }
.campaign-copy h1 {
  margin: 0 0 26px;
  color: #f4f1e9;
  font: 800 clamp(45px, 6.7vw, 118px)/.89 Manrope,sans-serif;
  letter-spacing: -.083em;
  text-shadow: 0 2px 25px #111511;
}
.campaign-copy button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  min-height: 46px;
  border: 0;
  padding: 0 16px;
  background: #c4ff45;
  color: #14170f;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .1em;
  transition: background .2s, transform .2s;
}
.campaign-copy button:hover { background: #e2ffad; transform: translateY(-2px); }
.campaign-drag { position: absolute; inset: 1% 2% 10% 45%; cursor: grab; touch-action: pan-y; }
.campaign-drag--active { cursor: grabbing; }
.campaign-footer { position: absolute; inset: auto 5.5% 26px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.model-controls { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.model-hint { margin-right: 7px; color: #e2e6d8; font-size: 11px; }
.campaign-footer button {
  min-height: 36px;
  padding: 0 10px;
  border: 1px solid #a3b99561;
  background: #161d16dd;
  color: #e7eddd;
  font-size: 11px;
}
.campaign-footer button:hover, .campaign-footer button[aria-pressed="true"] { border-color: #c4ff45; color: #c4ff45; }
.campaign-footer button:focus-visible, .campaign-copy button:focus-visible { outline: 2px solid #eeeae3; outline-offset: 3px; }

@keyframes atmosphere {
  from { transform: translate3d(-2%, 2%, 0) scale(1); }
  to { transform: translate3d(5%, -3%, 0) scale(1.14); }
}

@media (max-width: 800px) {
  .campaign-hero { min-height: 600px; height: clamp(600px, 84svh, 740px); }
  .campaign-copy { inset: auto 6% 82px; transform: none; }
  .campaign-copy h1 { font-size: clamp(45px, 10vw, 68px); margin-bottom: 17px; }
  .campaign-copy p { margin-bottom: 12px; }
  .campaign-poster { inset: 0 4% auto; width: 92%; height: 66%; }
  .campaign-vignette { background: linear-gradient(0deg,#101210 3%,#10121075 29%,transparent 54%); }
  .campaign-drag { inset: 0 0 43%; }
  .campaign-footer { bottom: 21px; }
}

@media (prefers-reduced-motion: reduce) {
  .campaign-atmosphere { animation: none; }
}
</style>
