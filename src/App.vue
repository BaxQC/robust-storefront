<template>
  <div class="store">
    <div class="announcement">COMPLIMENTARY SHIPPING ON ORDERS OVER $150 CAD</div>
    <header class="header">
      <button class="menu-trigger" @click="menuOpen = !menuOpen" aria-label="Toggle menu">{{ menuOpen ? 'CLOSE' : 'MENU' }}</button>
      <a class="wordmark" href="#top">ROBUSTE<span>®</span></a>
      <nav class="desktop-nav"><a href="#shop">SHOP ALL</a><a href="#story">OUR APPROACH</a><a href="#journal">JOURNAL</a></nav>
      <button ref="bagButton" class="bag" @click="openBag">BAG ({{ cart.length }})</button>
      <nav v-if="menuOpen" class="mobile-menu"><a href="#shop" @click="menuOpen=false">SHOP ALL</a><a href="#story" @click="menuOpen=false">OUR APPROACH</a><a href="#journal" @click="menuOpen=false">JOURNAL</a></nav>
    </header>
    <p v-if="orderMessage" class="order-message" role="status">{{ orderMessage }}</p>
    <main id="top">
      <section class="hero">
        <img src="/campaign/robuste-court-campaign.png" alt="Robuste matching graphic hoodie and track pant campaign" fetchpriority="high">
        <div class="hero-shade"></div>
        <TerrainField />
        <div class="hero-copy"><p>ROBUSTE / UNIFORM 01</p><h1>BUILT FOR<br>THE EVERYDAY.</h1><a class="light-cta" href="#shop">DISCOVER THE COLLECTION <span>↗</span></a></div>
        <div class="hero-index"><a href="#story">EXPLORE THE ARTWORK <span aria-hidden="true">↓</span></a><span>TORONTO, CANADA</span></div>
      </section>
      <section id="shop" class="collection">
        <div class="section-top">
          <div><p class="eyebrow">THE ROBUSTE UNIFORM</p><h2>Considered essentials.<br>Made to be lived in.</h2></div>
          <div class="controls" aria-label="Filter collection">
            <button v-for="filter in filters" :key="filter" :class="{ selected: activeFilter === filter }" :aria-pressed="activeFilter === filter" @click="activeFilter = filter">{{ filter }}</button>
          </div>
        </div>
        <div class="product-grid">
          <article v-for="product in visibleProducts" :key="product.sku" class="product">
            <button class="product-image product-open" :aria-label="'View ' + product.name" @click="$refs.productDetail.open(product)">
              <img :src="product.image" alt="" loading="lazy" width="1122" height="1402">
              <span class="detail-icon" aria-hidden="true">↗</span>
              <span class="detail-label">VIEW DETAILS <span aria-hidden="true">↗</span></span>
            </button>
            <div class="product-meta"><div><h3>{{ product.name }}</h3><p>{{ product.color }}</p></div><span>{{ product.price }}</span></div>
          </article>
        </div>
      </section>
      <section id="story" class="manifesto artwork-section" aria-labelledby="artwork-heading">
        <div class="artwork-media" :class="'artwork-media--' + featuredArtwork.sku">
          <img :key="featuredArtwork.sku" :src="featuredArtwork.image" :alt="featuredArtwork.description" loading="lazy">
        </div>
        <div class="manifesto-copy">
          <p class="eyebrow">DESIGN DETAILS</p>
          <h2 id="artwork-heading">A CLOSER LOOK.</h2>
          <div class="artwork-switch" aria-label="Select artwork">
            <button v-for="feature in artworkFeatures" :key="feature.sku" :aria-pressed="activeArtwork === feature.sku" @click="activeArtwork = feature.sku">
              {{ feature.label }}
            </button>
          </div>
          <div class="artwork-summary" aria-live="polite">
            <h3>{{ featuredArtwork.name }}</h3>
            <p>{{ featuredArtwork.description }}</p>
          </div>
          <button class="text-link" @click="$refs.productDetail.open(featuredArtwork)">VIEW GARMENT <span aria-hidden="true">↗</span></button>
        </div>
      </section>
      <section id="journal" class="newsletter"><p class="eyebrow">NOTES FROM ROBUSTE</p><h2>GOOD THINGS,<br>OCCASIONALLY.</h2><p>New releases, ideas and a little more about what we make.</p><form @submit.prevent="subscribed=true"><input v-model="email" type="email" required placeholder="YOUR EMAIL ADDRESS" aria-label="Email address"><button>{{ subscribed ? 'YOU’RE ON THE LIST ✓' : 'SIGN ME UP ↗' }}</button></form></section>
    </main>
    <footer class="footer"><a class="wordmark" href="#top">ROBUSTE<span>®</span></a><p>DESIGNED FOR THE DAILY. © 2026 ROBUSTE STUDIO.</p><div><a href="mailto:hello@robuste.shop">CONTACT</a><a href="#top">INSTAGRAM ↗</a></div></footer>
    <ProductDetail ref="productDetail" :sizes="sizes" @add="addToBag" />
    <div v-if="cartOpen" class="cart-backdrop" @click.self="closeBag">
      <aside class="cart" aria-label="Shopping bag" @keydown.esc="closeBag">
        <button ref="bagClose" class="close" @click="closeBag">CLOSE ×</button>
        <p class="eyebrow">YOUR BAG · {{ cart.length }} ITEMS</p>
        <h2>THE GOOD STUFF.</h2>
        <div v-if="cart.length" class="cart-items">
          <p v-for="(item, i) in cart" :key="i">
            <strong>{{ item.name }}</strong>
            <span>
              {{ item.price }}
              <select v-model="item.size" :aria-label="'Size for ' + item.name" :disabled="checkoutLoading">
                <option value="" disabled>Select size</option>
                <option v-for="size in sizes" :key="size">{{ size }}</option>
              </select>
              <button :disabled="checkoutLoading" @click="cart.splice(i, 1)">REMOVE</button>
            </span>
          </p>
          <div class="cart-total">SUBTOTAL <span>${{ subtotal.toFixed(2) }} CAD</span></div>
          <p v-if="checkoutMode === 'test'" class="checkout-note">Stripe test mode. No real charges.</p>
          <p v-else-if="checkoutMode === 'unavailable'" class="checkout-note">Checkout is currently unavailable.</p>
          <button class="checkout" :disabled="checkoutLoading || checkoutMode === 'unavailable'" @click="startCheckout">
            {{ checkoutLoading ? 'OPENING CHECKOUT…' : 'CONTINUE TO SECURE CHECKOUT ↗' }}
          </button>
          <p v-if="checkoutError" class="checkout-note" role="alert">{{ checkoutError }}</p>
        </div>
        <p v-else class="empty">Your bag is waiting to be filled.</p>
      </aside>
    </div>
  </div>
</template>

<script>
import ProductDetail from './ProductDetail.vue';
import TerrainField from './TerrainField.vue';

const products = [
  { sku:'northstar-tee', name:'NORTHSTAR GRAPHIC TEE', color:'WASHED BLACK · MOUNTAIN PRINT', price:'$78 CAD', amount:78, category:'TOPS', image:'/products/robuste-mountain-tee.png', description:'An etched mountain ridge beneath a thorned compass star. Lime contour lines cut through the distressed silver print.' },
  { sku:'field-study-hoodie', name:'FIELD STUDY HOODIE', color:'WASHED BLACK · BOTANICAL CREST', price:'$168 CAD', amount:168, category:'TOPS', image:'/products/robuste-compass-hoodie.png', description:'Lime wildflowers wrap around a compass rose, with thin orbital lines running across the chest and pocket.' },
  { sku:'eclipse-tee', name:'ECLIPSE STUDIO TEE', color:'CHARCOAL · ECLIPSE PRINT', price:'$88 CAD', amount:88, category:'TOPS', image:'/products/robuste-eclipse-tee.png', description:'A concrete tower stands against an eclipse in cracked silver ink, crossed by a single lime orbit.' },
  { sku:'terrain-pant', name:'TERRAIN TRACK PANT', color:'WASHED BLACK · COMPASS EMBROIDERY', price:'$138 CAD', amount:138, category:'BOTTOMS', image:'/products/robuste-terrain-pant.png', description:'A lime compass sits on the thigh. Tonal contour stitching traces a path down both legs.' },
];
const artworkFeatures = [
  { sku: 'northstar-tee', label: 'Mountain print' },
  { sku: 'terrain-pant', label: 'Compass embroidery' },
];
const cartStorageKey = 'robuste-bag';

export default {
  components: { ProductDetail, TerrainField },
  data: () => ({
    products,
    artworkFeatures,
    activeArtwork: artworkFeatures[0].sku,
    sizes: ['S', 'M', 'L', 'XL'],
    filters: ['ALL', 'TOPS', 'BOTTOMS'],
    activeFilter: 'ALL',
    cart: [],
    cartOpen: false,
    menuOpen: false,
    email: '',
    subscribed: false,
    checkoutMode: '',
    checkoutLoading: false,
    checkoutError: '',
    orderMessage: '',
  }),
  computed: {
    featuredArtwork() {
      return this.products.find(product => product.sku === this.activeArtwork);
    },
    visibleProducts() {
      return this.activeFilter === 'ALL' ? this.products : this.products.filter(p => p.category === this.activeFilter);
    },
    subtotal() {
      return this.cart.reduce((sum, item) => sum + item.amount, 0);
    },
  },
  watch: {
    cart: {
      deep: true,
      handler(cart) {
        try {
          sessionStorage.setItem(cartStorageKey, JSON.stringify(cart.map(({ sku, size }) => ({ sku, size }))));
        } catch { /* Checkout still works when storage is unavailable. */ }
      },
    },
  },
  mounted() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(cartStorageKey) || '[]');
      if (Array.isArray(saved)) {
        this.cart = saved.slice(0, 20).flatMap(item => {
          const product = products.find(entry => entry.sku === item?.sku);
          return product ? [{ ...product, size: this.sizes.includes(item.size) ? item.size : '' }] : [];
        });
      }
    } catch { /* An unavailable or invalid saved bag starts empty. */ }

    fetch('/api/checkout')
      .then(response => response.ok ? response.json() : null)
      .then(config => { this.checkoutMode = config?.mode || ''; })
      .catch(() => {});

    this.handleCheckoutReturn();
  },
  methods: {
    openBag() {
      this.cartOpen = true;
      this.$nextTick(() => this.$refs.bagClose?.focus());
    },
    closeBag() {
      this.cartOpen = false;
      this.$refs.bagButton?.focus();
    },
    addToBag(product, size) {
      this.openBag();
      if (this.cart.length >= 20) {
        this.checkoutError = 'Your bag can hold up to 20 items.';
        return;
      }
      this.cart.push({ ...product, size });
      this.checkoutError = '';
    },
    async startCheckout() {
      if (this.checkoutLoading || !this.cart.length) return;
      if (this.cart.some(item => !item.size)) {
        this.checkoutError = 'Choose a size for each item in your bag.';
        return;
      }
      this.checkoutLoading = true;
      this.checkoutError = '';
      try {
        const response = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: this.cart.map(({ sku, size }) => ({ sku, size })) }),
        });
        const data = await response.json();
        if (!response.ok || !data.url) throw new Error(data.error || 'Checkout could not start. Please try again.');
        window.location.assign(data.url);
      } catch (error) {
        this.checkoutError = error instanceof TypeError ? 'Checkout could not start. Please try again.' : error.message;
        this.checkoutLoading = false;
      }
    },
    async handleCheckoutReturn() {
      const url = new URL(window.location.href);
      const outcome = url.searchParams.get('checkout');
      if (outcome !== 'cancelled' && outcome !== 'success') return;

      const sessionId = url.searchParams.get('session_id');
      url.searchParams.delete('checkout');
      url.searchParams.delete('session_id');
      window.history.replaceState(null, '', url);

      if (outcome === 'cancelled') {
        this.orderMessage = 'Checkout cancelled. Your bag is saved.';
        this.cartOpen = this.cart.length > 0;
        return;
      }

      try {
        const response = await fetch('/api/checkout/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        if (!response.ok) throw new Error();
        const { status, mode } = await response.json();
        if (status === 'paid') {
          this.cart = [];
          this.orderMessage = mode === 'test' ? 'Test payment confirmed.' : 'Payment confirmed. Thank you for your order.';
        } else {
          this.orderMessage = 'Stripe has not confirmed a payment for this checkout.';
        }
      } catch {
        this.orderMessage = 'Payment status could not be confirmed. Check your email before trying again.';
      }
    },
  },
};
</script>

<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap');
:root{font-family:'DM Sans',sans-serif;color:#181916;background:#faf9f6;font-synthesis:none;text-rendering:optimizeLegibility}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0}button,a{font:inherit}button{cursor:pointer}.store{min-height:100vh}.announcement{text-align:center;background:#1c1d1a;color:#fff;font-size:9px;letter-spacing:.15em;padding:10px}.header{height:76px;padding:0 5.5%;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;background:#faf9f6;position:sticky;top:0;z-index:5;border-bottom:1px solid #e7e5e0}.wordmark{font-family:Manrope,sans-serif;font-weight:800;letter-spacing:.13em;font-size:19px;color:#181916;text-decoration:none}.wordmark span{font-size:9px;vertical-align:top;margin-left:2px}.desktop-nav{display:flex;gap:32px;grid-column:1;grid-row:1}.desktop-nav a,.bag,.menu-trigger,.footer a{color:#242520;text-decoration:none;font-size:9px;letter-spacing:.12em}.bag{justify-self:end;border:0;background:none}.menu-trigger,.mobile-menu{display:none}.hero{height:min(690px,75vw);min-height:460px;position:relative;color:#fff;background:#65645e}.hero>img,.hero-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hero>img{object-position:center 38%}.hero-shade{background:linear-gradient(90deg,rgba(13,15,13,.5),transparent 78%),linear-gradient(0deg,rgba(0,0,0,.16),transparent 50%)}.hero-copy{position:absolute;left:9%;top:27%}.hero-copy p,.eyebrow{font-size:9px;letter-spacing:.19em}.hero h1,.manifesto h2,.newsletter h2{font:600 clamp(38px,6vw,76px)/.99 Manrope,sans-serif;letter-spacing:-.055em;margin:25px 0 34px}.light-cta,.outline-cta{display:inline-flex;gap:38px;align-items:center;padding:15px 18px;color:#191a17;background:#fff;text-decoration:none;font-size:9px;letter-spacing:.12em}.hero-index{position:absolute;bottom:25px;left:5.5%;right:5.5%;display:flex;justify-content:space-between;font-size:9px;letter-spacing:.1em}.collection{padding:105px 6% 100px}.section-top{display:flex;justify-content:space-between;align-items:end;margin-bottom:35px}.section-top h2{font:500 clamp(29px,3.4vw,43px)/1.12 Manrope,sans-serif;letter-spacing:-.045em;margin:14px 0 0}.controls{display:flex;gap:16px}.controls button{border:0;background:transparent;padding:8px 0;color:#888;font-size:9px;letter-spacing:.11em}.controls button.selected{color:#1b1c18;border-bottom:1px solid}.product-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}.product-image{position:relative;background:#ecebe7;aspect-ratio: .78;overflow:hidden}.product-image img{width:100%;height:100%;object-fit:cover;transition:transform .45s}.product:hover .product-image img{transform:scale(1.035)}.product-tag{position:absolute;top:14px;left:14px;font-size:8px;letter-spacing:.1em;background:#faf9f6;padding:7px 9px}.quick-add{position:absolute;bottom:0;left:0;right:0;width:100%;display:flex;justify-content:space-between;padding:15px;background:rgba(250,249,246,.96);border:0;font-size:9px;letter-spacing:.1em;transform:translateY(100%);transition:transform .2s}.product:hover .quick-add,.quick-add:focus{transform:translateY(0)}.product-meta{display:flex;justify-content:space-between;padding:13px 1px;font-size:10px}.product-meta h3{font-size:10px;font-weight:500;letter-spacing:.055em;margin:0 0 6px}.product-meta p{font-size:9px;color:#87877f;margin:0;letter-spacing:.08em}.center{text-align:center;margin-top:54px}.outline-cta{background:transparent;border:1px solid #bdbcb6}.manifesto{display:grid;grid-template-columns:1fr 1fr;background:#e9e8e2;min-height:590px}.manifesto-image img{width:100%;height:100%;object-fit:cover;display:block}.manifesto-copy{padding:10%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}.manifesto h2{font-size:clamp(31px,4.1vw,53px);margin:23px 0}.manifesto-copy>p:not(.eyebrow){font-size:12px;line-height:1.8;max-width:350px;color:#66665f}.text-link{margin-top:20px;color:#191a17;text-decoration:none;font-size:9px;letter-spacing:.1em;border-bottom:1px solid #888;padding-bottom:9px}.newsletter{text-align:center;padding:95px 20px 100px}.newsletter h2{font-size:clamp(38px,5vw,58px);margin:20px 0}.newsletter>p:not(.eyebrow){font-size:11px;color:#76766f}.newsletter form{margin:30px auto 0;max-width:430px;border-bottom:1px solid #8e8d86;display:flex}.newsletter input{background:transparent;border:0;outline:0;padding:14px 2px;flex:1;font-size:9px;letter-spacing:.1em}.newsletter form button{border:0;background:none;font-size:9px;letter-spacing:.1em}.footer{min-height:90px;border-top:1px solid #e5e3de;padding:28px 5.5%;display:flex;justify-content:space-between;align-items:center}.footer .wordmark{font-size:15px}.footer p{font-size:8px;letter-spacing:.11em;color:#777}.footer div{display:flex;gap:19px}.cart-backdrop{position:fixed;inset:0;background:#0007;z-index:10}.cart{position:absolute;right:0;top:0;height:100%;width:min(420px,100%);background:#faf9f6;padding:36px;overflow:auto}.close{float:right;border:0;background:none;font-size:10px;letter-spacing:.1em}.cart h2{font:500 30px Manrope;margin:28px 0}.empty{font-size:12px;color:#777;margin-top:45px}.cart-items>p{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:15px 0;font-size:10px}.cart-items span{display:grid;gap:10px;text-align:right}.cart-items span button{border:0;background:none;font-size:8px;text-align:right}.cart-total{display:flex;justify-content:space-between;font-size:10px;margin:25px 0}.checkout{width:100%;padding:17px;background:#1a1b18;color:white;border:0;font-size:9px;letter-spacing:.1em}.checkout-note{font-size:11px;line-height:1.6;color:#666}@media(max-width:800px){.header{height:65px;padding:0 5%;grid-template-columns:1fr auto 1fr}.desktop-nav{display:none}.menu-trigger{display:block;border:0;background:none;justify-self:start;font-size:9px;letter-spacing:.1em}.header>.wordmark{grid-column:2}.mobile-menu{display:flex;position:absolute;top:65px;left:0;right:0;background:#faf9f6;padding:25px 6%;gap:23px;flex-direction:column}.mobile-menu a{font-size:11px;text-decoration:none;color:#222;letter-spacing:.1em}.hero{min-height:540px;height:78vh}.hero>img{object-position:58% center}.hero-copy{left:7%;top:37%}.section-top{display:block}.controls{margin-top:25px;gap:15px;overflow:auto}.product-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 10px}.collection{padding:70px 5%}.quick-add{transform:none;padding:12px;font-size:8px}.manifesto{grid-template-columns:1fr}.manifesto-image{height:420px}.manifesto-copy{padding:65px 8%}.footer{flex-wrap:wrap;gap:18px}.footer p{order:3;width:100%}}@media(max-width:400px){.controls{gap:11px}.controls button{font-size:8px}.hero h1{font-size:41px}}
/* ROBUSTE after dark: ink, concrete and an electric ember accent. */
:root{color-scheme:dark;background:#10110f;color:#eeeae3}
body,.store{background:#10110f;color:#eeeae3}
.announcement{background:#c4ff45;color:#13150f;font-weight:700}
.header{background:rgba(16,17,15,.94);border-color:#2a2b27;backdrop-filter:blur(18px)}
.wordmark,.desktop-nav a,.bag,.menu-trigger,.footer a{color:#f0eee8}
.hero{background:#20211e}
.hero>img{animation:campaign-drift 24s ease-in-out infinite alternate;filter:brightness(.72) saturate(.72)}
.hero-shade{background:linear-gradient(90deg,rgba(5,6,5,.75),rgba(5,6,5,.06) 85%),linear-gradient(0deg,rgba(5,6,5,.35),transparent 45%)}
.hero-copy p{color:#c4ff45;animation:rise-in .8s both}
.hero h1{animation:rise-in .9s .12s both;text-shadow:0 4px 50px #0007}
.light-cta{background:#c4ff45;color:#14160f;transition:transform .25s,box-shadow .25s}
.light-cta:hover,.outline-cta:hover{transform:translateY(-3px);box-shadow:0 12px 40px #c4ff4540}
.hero-index{color:#d0d0c9}
.collection{background:#10110f}
.section-top h2,.product-meta,.product-meta h3,.product-meta>span{color:#eeeae3}
.eyebrow{color:#a5a69d}
.controls button{color:#777970}.controls button.selected{color:#c4ff45;border-color:#c4ff45}
.product-image{background:#232420;outline:1px solid #30312b;outline-offset:-1px}
.product-image img{filter:brightness(.94) saturate(.86);transition:transform .7s cubic-bezier(.2,.8,.2,1),filter .5s}
.product:hover .product-image img{transform:scale(1.035);filter:brightness(1) saturate(.96)}
.product-tag{background:#c4ff45;color:#171911}
.quick-add{background:#c4ff45;color:#171911;font-weight:700}
.outline-cta{color:#eeeae3;border-color:#55574e;transition:all .25s}
.manifesto{background:#191a17;color:#eeeae3}.manifesto-copy>p:not(.eyebrow){color:#b1b2a9}.text-link{color:#c4ff45;border-color:#c4ff45}
.newsletter{background:#c4ff45;color:#171911}.newsletter .eyebrow,.newsletter>p:not(.eyebrow){color:#424b32}.newsletter h2{color:#171911}.newsletter form{border-color:#596346}.newsletter input,.newsletter form button{color:#171911}.newsletter input::placeholder{color:#424b32}
.footer{background:#10110f;border-color:#2a2b27}.footer p{color:#8c8d84}
.cart{background:#171815;color:#eeeae3}.cart h2{color:#f0eee8}.close,.cart-items span button{color:#ddd}.cart-items>p{border-color:#34352f}.empty,.checkout-note{color:#b1b2a9}.cart-total{color:#eeeae3}.checkout{background:#c4ff45;color:#15170f;font-weight:700}
.mobile-menu{background:#171815}.mobile-menu a{color:#eeeae3}
.product,.manifesto-image,.newsletter,.section-top{animation:soft-arrive .8s both}
.product:nth-child(2){animation-delay:.1s}.product:nth-child(3){animation-delay:.2s}.product:nth-child(4){animation-delay:.3s}
@keyframes campaign-drift{from{transform:scale(1)}to{transform:scale(1.035)}}
@keyframes rise-in{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}}
@keyframes soft-arrive{from{opacity:.72;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}
.hero{
  --campaign-height:clamp(540px,52vw,690px);
  height:var(--campaign-height);
  overflow:hidden;
  background:radial-gradient(ellipse at 76% 25%,#24313e,#121518 62%);
}
.hero>img{
  left:auto;
  right:clamp(0px,(100% - 1200px) / 5,160px);
  width:min(68%,var(--campaign-height) * 1.05);
  object-position:center top;
  transform-origin:center top;
  filter:brightness(.94);
  mask-image:linear-gradient(90deg,transparent,#000 19%,#000 81%,transparent);
}
.hero-shade{
  background:linear-gradient(0deg,#10110fb3,transparent 24%),linear-gradient(90deg,#121518 12%,transparent 56%);
  pointer-events:none;
}
.cart-items select{padding:5px;background:#232420;color:#eeeae3;border:1px solid #53554e}
.checkout:disabled{opacity:.55;cursor:default}
.order-message{margin:0;padding:12px 5.5%;background:#232820;color:#eeeae3;font-size:13px}
@media(max-width:800px){
  .hero{height:clamp(580px,85svh,720px)}
  .hero>img{inset-inline:0;width:min(100%,560px);margin-inline:auto}
  .hero-shade{background:linear-gradient(0deg,#121518 4%,#121518cc 16%,transparent 55%)}
  .hero-copy{top:auto;bottom:65px}
}
@media(max-width:560px){
  .hero>img{mask-image:none}
}

:root:has(.product-detail[open]) { overflow: hidden; scrollbar-gutter: stable; }
#shop, #story, #journal { scroll-margin-top: 76px; }
.hero-copy { z-index: 1; }
.hero-copy h1 { text-wrap: balance; }
.hero-index { align-items: center; gap: 12px; }
.hero-index a {
  padding: 10px 0;
  color: #e5ebdd;
  text-decoration: none;
  border-bottom: 1px solid #899d62;
}
.hero-index a span { margin-left: 8px; color: #c4ff45; font-size: 13px; }
.hero-index a:hover { color: #c4ff45; }
.light-cta { position: relative; overflow: hidden; }
.light-cta::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg,transparent 30%,#fff9 50%,transparent 70%);
  transform: translateX(-110%);
  transition: transform .58s ease;
  pointer-events: none;
}
.light-cta:hover::after, .light-cta:focus-visible::after { transform: translateX(110%); }
.light-cta span { transition: transform .2s ease; }
.light-cta:hover span, .light-cta:focus-visible span { transform: translate(3px,-3px); }
.collection {
  padding-top: clamp(58px, 8vw, 116px);
  padding-bottom: clamp(54px, 7vw, 100px);
  background: radial-gradient(ellipse at 12% 0%,#24281b 0%,#10110f 54%);
}
.section-top { align-items: flex-end; }
.controls { display: flex; gap: 5px; }
.controls button {
  min-height: 36px;
  border: 1px solid #414438;
  padding: 8px 13px;
  color: #b7bbac;
  background: #161813;
  transition: background .2s ease, color .2s ease;
}
.controls button:hover { color: #c4ff45; }
.controls button.selected { color: #181b12; background: #c4ff45; border-color: #c4ff45; font-weight: 700; }
.product-open {
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid #363930;
  outline: 0;
  text-align: left;
  transition: border-color .25s ease;
}
.product-open img { display: block; }
.product-open:hover, .product-open:focus-visible { border-color: #c4ff45; }
.product-open:focus-visible { outline: 2px solid #c4ff45; outline-offset: 3px; }
.product-meta { gap: 6px; }
.product-meta > span { white-space: nowrap; }
.detail-icon {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 35px;
  height: 35px;
  border: 1px solid #ffffff36;
  background: #131512bd;
  color: #f0eee8;
  font-size: 15px;
  transition: background .25s ease, color .25s ease;
}
.product-open:hover .detail-icon, .product-open:focus-visible .detail-icon {
  color: #171911;
  background: #c4ff45;
}
.detail-label {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  justify-content: space-between;
  padding: 12px;
  background: #10120fe8;
  color: #e8e8de;
  font-size: 9px;
  letter-spacing: .1em;
  transform: translateY(100%);
  transition: transform .25s ease;
}
.product-open:hover .detail-label, .product-open:focus-visible .detail-label { transform: translateY(0); }
.artwork-section {
  position: relative;
  min-height: 485px;
  background: #151713;
  border-block: 1px solid #34382e;
}
.artwork-media { position: relative; min-height: 360px; overflow: hidden; background: #232622; }
.artwork-media img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 46%;
  animation: artwork-in .45s ease-out both;
}
.artwork-media--terrain-pant img { object-position: center 25%; }
.artwork-media::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg,transparent 76%,#15171380);
  pointer-events: none;
}
.artwork-section .manifesto-copy { padding: clamp(28px,6vw,96px); }
.artwork-section h2 { margin: 12px 0 24px; }
.artwork-switch { display: flex; flex-wrap: wrap; gap: 8px; }
.artwork-switch button {
  min-height: 40px;
  border: 1px solid #555a4c;
  padding: 8px 12px;
  background: transparent;
  color: #e2e3d8;
  font-size: 11px;
}
.artwork-switch button[aria-pressed="true"] { border-color: #c4ff45; color: #c4ff45; }
.artwork-summary { margin-top: 22px; }
.artwork-summary h3 { margin: 0 0 8px; font-size: 12px; letter-spacing: .08em; }
.artwork-summary p { max-width: 36ch; margin: 0; color: #b8beb0; font-size: 14px; line-height: 1.65; }
.artwork-section .text-link { border: 0; border-bottom: 1px solid currentColor; padding-inline: 0; background: none; }
.artwork-section .text-link span { margin-left: 6px; }
.cart { animation: bag-in .28s cubic-bezier(.2,.75,.25,1) both; }
@keyframes artwork-in {
  from { opacity: .2; transform: scale(1.04); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes bag-in {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}
@media (hover: none) {
  .detail-label { transform: none; }
}
@media (max-width: 800px) {
  #shop, #story, #journal { scroll-margin-top: 65px; }
  .hero-index a { padding: 5px 0; }
  .artwork-media { min-height: clamp(260px,65vw,460px); }
  .artwork-media::after { background: linear-gradient(0deg,#15171380,transparent 24%); }
}
</style>
