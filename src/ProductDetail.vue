<template>
  <dialog ref="dialog" class="product-detail" aria-labelledby="product-detail-title" @click.self="dialog.close()">
    <div v-if="product" class="detail-layout">
      <button
        type="button"
        class="detail-image"
        :class="{ 'detail-image--zoomed': zoomed }"
        :aria-pressed="zoomed"
        aria-label="Zoom into garment artwork"
        @click="zoomed = !zoomed"
        @pointermove="moveZoom"
        @pointerleave="resetZoom"
      >
        <img :src="product.image" alt="">
        <span>{{ zoomed ? '−  RESET VIEW' : '+  ZOOM ARTWORK' }}</span>
      </button>
      <div class="detail-info">
        <button class="detail-close" type="button" autofocus @click="dialog.close()">Close ×</button>
        <p class="detail-color">{{ product.color }}</p>
        <h2 id="product-detail-title">{{ product.name }}</h2>
        <p class="detail-price">{{ product.price }}</p>
        <p class="detail-description">{{ product.description }}</p>

        <form @submit.prevent="addToBag">
          <fieldset class="detail-sizes">
            <legend>Select size</legend>
            <label v-for="option in sizes" :key="option">
              <input v-model="size" type="radio" name="detail-size" :value="option" required>
              <span>{{ option }}</span>
            </label>
          </fieldset>
          <button class="detail-add" type="submit">ADD TO BAG <span aria-hidden="true">↗</span></button>
        </form>
      </div>
    </div>
  </dialog>
</template>

<script setup>
import { nextTick, ref } from 'vue';

defineProps({ sizes: { type: Array, required: true } });
const emit = defineEmits(['add']);
const dialog = ref(null);
const product = ref(null);
const size = ref('');
const zoomed = ref(false);

async function open(item) {
  product.value = item;
  size.value = '';
  zoomed.value = false;
  await nextTick();
  if (!dialog.value.open) dialog.value.showModal();
}

function moveZoom(event) {
  if (event.pointerType === 'touch') return;
  const stage = event.currentTarget;
  const bounds = stage.getBoundingClientRect();
  stage.style.setProperty('--zoom-x', `${(event.clientX - bounds.left) / bounds.width * 100}%`);
  stage.style.setProperty('--zoom-y', `${(event.clientY - bounds.top) / bounds.height * 100}%`);
}

function resetZoom(event) {
  event.currentTarget.style.removeProperty('--zoom-x');
  event.currentTarget.style.removeProperty('--zoom-y');
}

function addToBag() {
  if (!size.value) return;
  dialog.value.close();
  emit('add', product.value, size.value);
}

defineExpose({ open });
</script>

<style scoped>
.product-detail {
  width: min(900px, calc(100% - 32px));
  max-height: calc(100dvh - 32px);
  padding: 0;
  border: 1px solid #4a4e40;
  background: #151613;
  color: #eeeae3;
  box-shadow: 0 24px 100px #0009;
}

.product-detail[open] {
  animation: detail-appear .25s ease-out both;
}

.product-detail::backdrop {
  background: #090a08cf;
  backdrop-filter: blur(8px);
}

.detail-layout {
  display: grid;
  grid-template-columns: 1.02fr .98fr;
}

.detail-image {
  display: grid;
  position: relative;
  align-self: stretch;
  min-width: 0;
  padding: 0;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border: 0;
  background: #242422;
  cursor: zoom-in;
}

.detail-image--zoomed { cursor: zoom-out; }

.detail-image img {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: contain;
  transform-origin: var(--zoom-x, 50%) var(--zoom-y, 49%);
  transition: transform .32s cubic-bezier(.2,.75,.25,1);
}

.detail-image--zoomed img { transform: scale(1.95); }

.detail-image span {
  position: absolute;
  bottom: 14px;
  left: 14px;
  padding: 8px 10px;
  border: 1px solid #ffffff33;
  background: #11120fdf;
  color: #e9ece0;
  font: 600 10px 'DM Sans', sans-serif;
  letter-spacing: .1em;
}

.detail-info {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 66px clamp(24px, 5vw, 48px) 36px;
}

.detail-close {
  position: absolute;
  top: 18px;
  right: 18px;
  padding: 6px 8px;
  border: 1px solid #53544c;
  background: #151613;
  color: #eeeae3;
  text-transform: uppercase;
  font-size: 10px;
  letter-spacing: .1em;
}

.detail-color { margin: 0 0 12px; color: #c4ff45; font-size: 10px; letter-spacing: .12em; }
.detail-info h2 { margin: 0; font: 700 clamp(28px, 4.5vw, 46px)/1.04 Manrope, sans-serif; letter-spacing: -.055em; }
.detail-price { margin: 15px 0 0; font-size: 14px; }
.detail-description { margin: 18px 0 25px; color: #bdc0b5; font-size: 14px; line-height: 1.6; }
.detail-sizes { margin: 0 0 16px; padding: 0; border: 0; display: flex; gap: 8px; }
.detail-sizes legend { padding: 0; margin-bottom: 8px; font-size: 12px; }
.detail-sizes label { position: relative; cursor: pointer; }
.detail-sizes input { position: absolute; opacity: 0; }
.detail-sizes label span { display: grid; place-items: center; min-width: 43px; min-height: 41px; border: 1px solid #53544c; font-size: 12px; }
.detail-sizes input:checked + span { background: #c4ff45; color: #151613; border-color: #c4ff45; }
.detail-sizes input:focus-visible + span, .detail-image:focus-visible { outline: 2px solid #c4ff45; outline-offset: 2px; }
.detail-add { display: flex; justify-content: space-between; width: 100%; padding: 14px; background: #c4ff45; color: #151613; border: 0; font-size: 11px; font-weight: 700; letter-spacing: .1em; }
.detail-close:hover, .detail-add:hover { filter: brightness(1.18); }

@keyframes detail-appear {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 640px) {
  .detail-layout { display: block; }
  .detail-image { width: 100%; aspect-ratio: 1; }
  .detail-info { position: static; padding: 25px; }
  .detail-close { z-index: 1; }
}
</style>
