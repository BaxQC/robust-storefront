const catalog = {
  "northstar-tee": { name: "Northstar Graphic Tee", amount: 7800, image: "/products/robuste-mountain-tee.png" },
  "field-study-hoodie": { name: "Field Study Hoodie", amount: 16800, image: "/products/robuste-compass-hoodie.png" },
  "eclipse-tee": { name: "Eclipse Studio Tee", amount: 8800, image: "/products/robuste-eclipse-tee.png" },
  "terrain-pant": { name: "Terrain Track Pant", amount: 13800, image: "/products/robuste-terrain-pant.png" },
};

async function createCheckout(request, env) {
  if (!env.STRIPE_SECRET_KEY) {
    return Response.json({ error: "Secure checkout is not connected yet. Please try again soon." }, { status: 503 });
  }
  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid checkout request." }, { status: 400 }); }
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 20) {
    return Response.json({ error: "Your bag is empty or contains too many items." }, { status: 400 });
  }

  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", "https://robuste.shop/?checkout=success&session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", "https://robuste.shop/?checkout=cancelled");
  form.set("shipping_address_collection[allowed_countries][0]", "CA");
  form.set("shipping_address_collection[allowed_countries][1]", "US");
  let subtotal = 0;
  let line = 0;
  for (const item of body.items) {
    const product = catalog[item?.sku];
    const quantity = Number(item?.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return Response.json({ error: "One of the items in your bag is invalid." }, { status: 400 });
    }
    subtotal += product.amount * quantity;
    form.set(`line_items[${line}][price_data][currency]`, "cad");
    form.set(`line_items[${line}][price_data][unit_amount]`, String(product.amount));
    form.set(`line_items[${line}][price_data][product_data][name]`, product.name);
    form.set(`line_items[${line}][price_data][product_data][images][0]`, `https://robuste.shop${product.image}`);
    form.set(`line_items[${line}][quantity]`, String(quantity));
    line += 1;
  }
  const shippingAmount = subtotal >= 15000 ? 0 : 1200;
  form.set("shipping_options[0][shipping_rate_data][type]", "fixed_amount");
  form.set("shipping_options[0][shipping_rate_data][display_name]", shippingAmount ? "Standard shipping" : "Complimentary shipping");
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][amount]", String(shippingAmount));
  form.set("shipping_options[0][shipping_rate_data][fixed_amount][currency]", "cad");
  form.set("shipping_options[0][shipping_rate_data][delivery_estimate][minimum][unit]", "business_day");
  form.set("shipping_options[0][shipping_rate_data][delivery_estimate][minimum][value]", "3");
  form.set("shipping_options[0][shipping_rate_data][delivery_estimate][maximum][unit]", "business_day");
  form.set("shipping_options[0][shipping_rate_data][delivery_estimate][maximum][value]", "7");

  const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const session = await stripeResponse.json();
  if (!stripeResponse.ok || !session.url) {
    return Response.json({ error: "Stripe could not create checkout. Please try again." }, { status: 502 });
  }
  return Response.json({ url: session.url });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/checkout" && request.method === "POST") return createCheckout(request, env);
    if (url.pathname.startsWith("/api/")) return Response.json({ error: "Not found." }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
