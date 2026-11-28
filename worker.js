const catalog = {
  "northstar-tee": { name: "Northstar Graphic Tee", amount: 7800, image: "/products/robuste-northstar-tee.webp" },
  "field-study-hoodie": { name: "Field Study Hoodie", amount: 16800, image: "/products/robuste-compass-hoodie.png" },
  "eclipse-tee": { name: "Eclipse Studio Tee", amount: 8800, image: "/products/robuste-eclipse-tee.png" },
  "terrain-pant": { name: "Terrain Track Pant", amount: 13800, image: "/products/robuste-terrain-pant.png" },
};

const storeOrigin = "https://robuste.shop";
const sizes = new Set(["S", "M", "L", "XL"]);
const stripeSessions = "https://api.stripe.com/v1/checkout/sessions";

function checkoutMode(env) {
  if (/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY)) return "test";
  if (/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY)) return "live";
  return "unavailable";
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function stripeRequest(env, path = "", options = {}) {
  const response = await fetch(stripeSessions + path, {
    ...options,
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...options.headers },
    signal: AbortSignal.timeout(10000),
  });
  return { ok: response.ok, data: await response.json() };
}

async function createCheckout(request, env) {
  const body = await request.json().catch(() => null);
  if (!Array.isArray(body?.items) || !body.items.length || body.items.length > 20) {
    return json({ error: "Your bag is empty or contains too many items." }, 400);
  }

  const requestOrigin = new URL(request.url).origin;
  const returnOrigin = requestOrigin === "https://www.robuste.shop" ? requestOrigin : storeOrigin;
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", `${returnOrigin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
  form.set("cancel_url", `${returnOrigin}/?checkout=cancelled`);
  form.set("metadata[storefront]", "robuste");
  form.set("shipping_address_collection[allowed_countries][0]", "CA");
  form.set("shipping_address_collection[allowed_countries][1]", "US");
  let subtotal = 0;
  let line = 0;
  for (const item of body.items) {
    const { sku, size } = item ?? {};
    if (typeof sku !== "string" || !Object.hasOwn(catalog, sku) || !sizes.has(size)) {
      return json({ error: "Choose a valid size for each item in your bag." }, 400);
    }
    const product = catalog[sku];
    subtotal += product.amount;
    form.set(`line_items[${line}][price_data][currency]`, "cad");
    form.set(`line_items[${line}][price_data][unit_amount]`, String(product.amount));
    form.set(`line_items[${line}][price_data][product_data][name]`, `${product.name} · ${size}`);
    form.set(`line_items[${line}][price_data][product_data][images][0]`, storeOrigin + product.image);
    form.set(`line_items[${line}][price_data][product_data][metadata][sku]`, sku);
    form.set(`line_items[${line}][price_data][product_data][metadata][size]`, size);
    form.set(`line_items[${line}][quantity]`, "1");
    line += 1;
  }
  const shippingAmount = subtotal >= 15000 ? 0 : 1200;
  form.set("shipping_options[0][shipping_rate_data][type]", "fixed_amount");
  form.set("shipping_options[0][shipping_rate_data][display_name]", shippingAmount ? "Standard shipping" : "Complimentary shipping");
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][amount]", String(shippingAmount));
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][currency]", "cad");

  const { ok, data: session } = await stripeRequest(env, "", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  if (!ok || !session.url?.startsWith("https://checkout.stripe.com/")) {
    return json({ error: "Stripe could not create checkout. Please try again." }, 502);
  }
  return json({ url: session.url });
}

async function getCheckoutStatus(request, env) {
  const body = await request.json().catch(() => null);
  if (typeof body?.sessionId !== "string" || !/^cs_(test|live)_[a-zA-Z0-9]{1,150}$/.test(body.sessionId)) {
    return json({ error: "Invalid checkout session." }, 400);
  }
  const { ok, data: session } = await stripeRequest(env, "/" + body.sessionId);
  if (!ok || session.metadata?.storefront !== "robuste") {
    return json({ error: "Checkout session could not be found." }, 404);
  }
  return json({ status: session.payment_status, mode: session.livemode ? "live" : "test" });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (url.pathname === "/api/checkout" && request.method === "GET") {
      return json({ mode: checkoutMode(env) });
    }
    if (!["/api/checkout", "/api/checkout/status"].includes(url.pathname)) return json({ error: "Not found." }, 404);
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return json({ error: "Invalid checkout origin." }, 403);
    if (checkoutMode(env) === "unavailable") return json({ error: "Secure checkout is currently unavailable." }, 503);

    try {
      return await (url.pathname === "/api/checkout" ? createCheckout(request, env) : getCheckoutStatus(request, env));
    } catch {
      return json({ error: "Stripe is currently unavailable. Please try again." }, 502);
    }
  },
};
