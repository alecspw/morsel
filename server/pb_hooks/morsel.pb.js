/// <reference path="../pb_data/types.d.ts" />
// Custom routes. Note: handlers run in isolated scopes, so helpers live inside each handler.

routerAdd("GET", "/api/morsel/health", (e) => {
  return e.json(200, { ok: true, ai: !!($os.getenv("AI_BASE_URL") && $os.getenv("AI_MODEL")) });
});

routerAdd("GET", "/api/morsel/off/{barcode}", (e) => {
  const code = e.request.pathValue("barcode");
  if (!/^\d{4,20}$/.test(code)) return e.json(400, { error: "invalid_barcode" });

  const found = $app.findRecordsByFilter("foods", "barcode = {:b} && owner = ''", "", 1, 0, { b: code });
  if (found.length) return e.json(200, found[0]);

  let res;
  try {
    res = $http.send({
      url: "https://world.openfoodfacts.org/api/v2/product/" + code + ".json",
      method: "GET",
      headers: { "User-Agent": "Morsel/1.0 (self-hosted)" },
      timeout: 15,
    });
  } catch (err) {
    return e.json(502, { error: "upstream_failed" });
  }
  if (res.statusCode === 404 || !res.json || res.json.status !== 1 || !res.json.product) return e.json(404, { error: "not_found" });
  if (res.statusCode !== 200) return e.json(502, { error: "upstream_failed" });

  const p = res.json.product;
  const n = p.nutriments || {};
  const num = (k) => { const v = Number(n[k]); return isFinite(v) ? v : 0; };
  let kcal = num("energy-kcal_100g");
  if (!kcal && num("energy_100g")) kcal = num("energy_100g") / 4.184;
  const name = p.product_name || p.generic_name;
  if (!name) return e.json(404, { error: "not_found" });

  const rec = new Record($app.findCollectionByNameOrId("foods"));
  rec.set("name", String(name).slice(0, 200));
  rec.set("brand", String(p.brands || "").split(",")[0].slice(0, 100));
  rec.set("barcode", code);
  rec.set("serving_g", Number(p.serving_quantity) || 100);
  rec.set("serving_label", String(p.serving_size || "100 g").slice(0, 60));
  rec.set("kcal_100g", Math.round(kcal * 10) / 10);
  rec.set("protein_100g", num("proteins_100g"));
  rec.set("carbs_100g", num("carbohydrates_100g"));
  rec.set("fat_100g", num("fat_100g"));
  rec.set("sugar_100g", num("sugars_100g"));
  rec.set("fiber_100g", num("fiber_100g"));
  rec.set("satfat_100g", num("saturated-fat_100g"));
  rec.set("salt_100g", num("salt_100g"));
  rec.set("source", "off");
  $app.save(rec);
  return e.json(200, rec);
}, $apis.requireAuth());

routerAdd("POST", "/api/morsel/ai/estimate", (e) => {
  const base = $os.getenv("AI_BASE_URL"), key = $os.getenv("AI_API_KEY"), model = $os.getenv("AI_MODEL");
  if (!base || !model) return e.json(503, { error: "ai_not_configured" });

  const body = e.requestInfo().body || {};
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const img = typeof body.image_base64 === "string" ? body.image_base64 : "";
  const mime = /^image\/(jpeg|png|webp)$/.test(body.mime || "") ? body.mime : "image/jpeg";
  if (!text && !img) return e.json(400, { error: "text_or_image_required" });
  if (text.length > 2000) return e.json(400, { error: "text_too_long" });

  const content = [{ type: "text", text: text || "Estimate the nutrition of the meal in this photo." }];
  if (img) content.push({ type: "image_url", image_url: { url: "data:" + mime + ";base64," + img } });

  const system = "You are a nutrition estimator. Identify each food item in the user's meal description or photo and estimate its portion in grams and its nutrition for that portion. " +
    "Reply with ONLY strict JSON, no prose or code fences, in the form " +
    '{"items":[{"name":string,"amount_g":number,"kcal":number,"protein":number,"carbs":number,"fat":number}]}. Protein, carbs and fat are grams.';

  let res;
  try {
    res = $http.send({
      url: base.replace(/\/+$/, "") + "/chat/completions",
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, key ? { Authorization: "Bearer " + key } : {}),
      body: JSON.stringify({ model: model, temperature: 0.2, messages: [{ role: "system", content: system }, { role: "user", content: content }] }),
      timeout: 90,
    });
  } catch (err) {
    return e.json(502, { error: "ai_upstream_failed" });
  }
  if (res.statusCode < 200 || res.statusCode >= 300) return e.json(502, { error: "ai_upstream_failed" });

  let items;
  try {
    let raw = String(res.json.choices[0].message.content || "");
    const m = raw.match(/\{[\s\S]*\}/);
    items = JSON.parse(m ? m[0] : raw).items;
    if (!Array.isArray(items)) throw new Error("no items");
  } catch (err) {
    return e.json(502, { error: "ai_bad_response" });
  }
  const n = (v) => { v = Number(v); return isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : 0; };
  items = items.slice(0, 30).filter((i) => i && typeof i.name === "string").map((i) => ({
    name: i.name.slice(0, 120), amount_g: n(i.amount_g), kcal: n(i.kcal), protein: n(i.protein), carbs: n(i.carbs), fat: n(i.fat),
  }));
  return e.json(200, { items: items });
}, $apis.requireAuth(), $apis.bodyLimit(8 * 1024 * 1024));
