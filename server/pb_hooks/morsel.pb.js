/// <reference path="../pb_data/types.d.ts" />
// Custom routes. Note: handlers run in isolated scopes, so helpers live inside each handler.

routerAdd("GET", "/api/morsel/health", (e) => {
  const lib = require(`${__hooks}/lib.js`);
  return e.json(200, { ok: true, ai: lib.aiConfigured(), signup: !lib.signupDisabled() });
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
  const lib = require(`${__hooks}/lib.js`);
  if (!lib.aiConfigured()) return e.json(503, { error: "ai_not_configured" });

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

  let raw;
  try {
    raw = lib.aiChat(system, content);
  } catch (err) {
    return e.json(502, { error: "ai_upstream_failed" });
  }

  let items;
  try {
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

// Closing signup: only superusers (admin UI / API) can create users.
onRecordCreateRequest((e) => {
  const lib = require(`${__hooks}/lib.js`);
  if (lib.signupDisabled() && !e.hasSuperuserAuth()) throw new ForbiddenError("Signup is disabled on this server.");
  e.next();
}, "users");

routerAdd("POST", "/api/morsel/ai/insights", (e) => {
  const lib = require(`${__hooks}/lib.js`);
  const body = e.requestInfo().body || {};
  const from = String(body.from || ""), to = String(body.to || "");
  const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d + "T00:00:00Z")) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
  if (!okDate(from) || !okDate(to) || to < from) return e.json(400, { error: "invalid_range" });
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  if (days > 31) return e.json(400, { error: "range_too_long" });

  const u = e.auth, uid = u.id, p = { u: uid, f: from, t: to };
  const find = (col, extra, sort) => $app.findRecordsByFilter(col, "user = {:u} && date >= {:f} && date <= {:t}" + (extra || ""), sort || "date", 0, 0, p);
  const entries = find("diary_entries");
  const act = find("activity");
  const weights = find("weights");
  const fasts = $app.findRecordsByFilter("fasts", "user = {:u} && start >= {:f} && start <= {:t2}", "start", 0, 0, { u: uid, f: from, t2: to + " 23:59:59" });

  const perDay = {};
  for (const r of entries) {
    const d = (perDay[r.getString("date")] = perDay[r.getString("date")] || { kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0, fiber: 0, satfat: 0, salt: 0 });
    for (const k in d) d[k] += r.getFloat(k);
  }
  const logged = Object.keys(perDay).length;
  const r1 = (x) => Math.round(x * 10) / 10;
  const avg = (k) => logged ? r1(Object.keys(perDay).reduce((a, d) => a + perDay[d][k], 0) / logged) : 0;
  const steps = act.map((r) => r.getFloat("steps"));
  const wk = weights.map((r) => r.getFloat("kg")).filter((x) => x > 0);
  const stats = {
    days: days,
    avg_kcal: Math.round(avg("kcal")), avg_protein: avg("protein"), avg_carbs: avg("carbs"), avg_fat: avg("fat"),
    avg_steps: steps.length ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length) : 0,
    weight_change_kg: wk.length > 1 ? r1(wk[wk.length - 1] - wk[0]) : 0,
    fasts_completed: fasts.filter((r) => r.getString("end") !== "").length,
  };
  const out = { stats: stats, summary: null, tips: [], ai: false };
  if (!lib.aiConfigured()) return e.json(200, out);

  const micro = {};
  for (const d in perDay) micro[d] = Object.fromEntries(Object.entries(perDay[d]).map(([k, v]) => [k, r1(v)]));
  const summaryData = {
    range: [from, to], goals: { calories: u.getFloat("calorie_goal"), protein_pct: u.getFloat("protein_pct"), carbs_pct: u.getFloat("carbs_pct"), fat_pct: u.getFloat("fat_pct"), goal_type: u.getString("goal_type") },
    stats: stats, per_day_totals_g_except_kcal: micro,
  };
  const system = "You are a friendly, practical nutrition coach reviewing someone's recent food diary summary. Give non-medical, practical advice only. " +
    'Reply with ONLY strict JSON, no prose or code fences: {"summary":string (max 80 words),"tips":[string,string,string]}.';
  try {
    const raw = lib.aiChat(system, JSON.stringify(summaryData), 90);
    const m = raw.match(/\{[\s\S]*\}/);
    const j = JSON.parse(m ? m[0] : raw);
    if (typeof j.summary !== "string" || !Array.isArray(j.tips)) throw new Error("bad shape");
    out.summary = j.summary.slice(0, 800);
    out.tips = j.tips.filter((t) => typeof t === "string").slice(0, 3).map((t) => t.slice(0, 300));
    if (!out.tips.length) throw new Error("no tips");
  } catch (err) {
    return e.json(502, { error: "ai_upstream_failed", stats: stats });
  }
  out.ai = true;
  return e.json(200, out);
}, $apis.requireAuth());

// ---------- Households ----------
routerAdd("POST", "/api/morsel/household", (e) => {
  const lib = require(`${__hooks}/lib.js`);
  const name = String((e.requestInfo().body || {}).name || "").trim().slice(0, 80);
  if (!name) return e.json(400, { error: "name_required" });
  const rec = new Record($app.findCollectionByNameOrId("households"));
  rec.set("name", name); rec.set("owner", e.auth.id); rec.set("members", [e.auth.id]); rec.set("invite_code", lib.inviteCode());
  $app.save(rec);
  return e.json(200, rec);
}, $apis.requireAuth());

routerAdd("POST", "/api/morsel/household/join", (e) => {
  const code = String((e.requestInfo().body || {}).code || "").trim().toUpperCase();
  let rec;
  try { rec = code ? $app.findFirstRecordByData("households", "invite_code", code) : null; } catch (_) { rec = null; }
  if (!rec) return e.json(404, { error: "invalid_code" });
  const m = rec.getStringSlice("members");
  if (m.indexOf(e.auth.id) < 0) { rec.set("members", m.concat([e.auth.id])); $app.save(rec); }
  return e.json(200, rec);
}, $apis.requireAuth());

routerAdd("POST", "/api/morsel/household/{id}/leave", (e) => {
  let rec;
  try { rec = $app.findRecordById("households", e.request.pathValue("id")); } catch (_) { return e.json(404, { error: "not_found" }); }
  const uid = e.auth.id, m = rec.getStringSlice("members");
  if (m.indexOf(uid) < 0) return e.json(404, { error: "not_found" });
  const rest = m.filter((x) => x !== uid);
  if (!rest.length) { $app.delete(rec); return e.json(200, { left: true, deleted: true }); }
  rec.set("members", rest);
  if (rec.getString("owner") === uid) rec.set("owner", rest[0]);
  $app.save(rec);
  return e.json(200, { left: true, deleted: false });
}, $apis.requireAuth());

routerAdd("POST", "/api/morsel/household/{id}/rotate-code", (e) => {
  const lib = require(`${__hooks}/lib.js`);
  let rec;
  try { rec = $app.findRecordById("households", e.request.pathValue("id")); } catch (_) { return e.json(404, { error: "not_found" }); }
  if (rec.getString("owner") !== e.auth.id) return e.json(403, { error: "owner_only" });
  rec.set("invite_code", lib.inviteCode());
  $app.save(rec);
  return e.json(200, rec);
}, $apis.requireAuth());

// ---------- Import ----------
routerAdd("POST", "/api/morsel/import", (e) => {
  const lib = require(`${__hooks}/lib.js`);
  const body = e.requestInfo().body || {};
  const uid = e.auth.id;
  const MAX_ROWS = 20000, MAX_ERR = 50;
  const imported = {}; let skipped = 0; const errors = [];
  const err = (row, message) => { if (errors.length < MAX_ERR) errors.push({ row: row, message: message }); };
  const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
  const raw = body.data;
  if (typeof raw !== "string" || !raw.length) return e.json(400, { error: "data_required" });
  if (raw.length > 5 * 1024 * 1024) return e.json(413, { error: "too_large" });
  const format = body.format;
  if (format !== "csv" && format !== "morsel-json") return e.json(400, { error: "invalid_format" });

  // jobs: [collectionName, fields-object, rowLabel]
  const jobs = [];
  if (format === "csv") {
    const rows = lib.parseCsv(raw.replace(/^\uFEFF/, ""));
    if (!rows.length) return e.json(400, { error: "empty" });
    const head = rows[0].map((h) => h.trim().toLowerCase());
    for (const h of ["date", "meal", "name", "amount_g", "kcal", "protein", "carbs", "fat"]) if (head.indexOf(h) < 0) return e.json(400, { error: "missing_column", column: h });
    if (rows.length - 1 > MAX_ROWS) return e.json(413, { error: "too_many_rows" });
    const nums = ["amount_g", "kcal", "protein", "carbs", "fat", "sugar", "fiber", "satfat", "salt"];
    for (let i = 1; i < rows.length; i++) {
      const o = {}; head.forEach((h, k) => (o[h] = (rows[i][k] || "").trim()));
      const line = i + 1;
      if (!okDate(o.date)) { err(line, "invalid date (YYYY-MM-DD)"); skipped++; continue; }
      if (["breakfast", "lunch", "dinner", "snack"].indexOf(o.meal) < 0) { err(line, "invalid meal"); skipped++; continue; }
      if (!o.name) { err(line, "name required"); skipped++; continue; }
      const rec = { date: o.date, meal: o.meal, name: o.name.slice(0, 200) };
      let bad = null;
      for (const k of nums) {
        if (o[k] === undefined || o[k] === "") { if (head.indexOf(k) >= 0 && k !== "sugar" && k !== "fiber" && k !== "satfat" && k !== "salt") bad = k + " required"; rec[k] = 0; continue; }
        const v = Number(o[k]);
        if (!isFinite(v) || v < 0) { bad = k + " must be a number >= 0"; break; }
        rec[k] = v;
      }
      if (bad) { err(line, bad); skipped++; continue; }
      jobs.push(["diary_entries", rec, line]);
    }
  } else {
    let doc;
    try { doc = JSON.parse(raw); } catch (_) { return e.json(400, { error: "invalid_json" }); }
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) return e.json(400, { error: "invalid_json" });
    const order = ["foods", "recipes", "meals", "diary_entries", "weights", "body_measurements", "water_logs", "fasts", "exercises", "activity", "meal_plan", "grocery_items"];
    let total = 0;
    for (const c of order) { if (Array.isArray(doc[c])) total += doc[c].length; }
    if (total > MAX_ROWS) return e.json(413, { error: "too_many_rows" });
    for (const c of order) {
      if (!Array.isArray(doc[c])) continue;
      doc[c].forEach((r, i) => { if (r && typeof r === "object") jobs.push([c, r, c + "[" + i + "]"]); else { err(c + "[" + i + "]", "not an object"); skipped++; } });
    }
  }

  const ownerCols = { foods: 1, recipes: 1 };
  const strip = ["id", "user", "owner", "collectionId", "collectionName", "created", "updated", "expand"];
  const ocheck = (o, u) => (o === "" && u === "") || ((o === "" || o === uid) && u === uid);
  $app.runInTransaction((tx) => {
    const seen = {};
    for (const [cname, src, label] of jobs) {
      try {
        const col = tx.findCollectionByNameOrId(cname);
        const rec = new Record(col);
        for (const f of col.fields) {
          const n = f.name;
          if (strip.indexOf(n) >= 0 || f.type() === "file" || f.type() === "autodate" || !(n in src)) continue;
          let v = src[n];
          if (f.type() === "relation") {
            let ok = false;
            if (n === "user" || n === "owner") continue;
            try {
              if (v) {
                const target = tx.findRecordById(f.collectionId, String(v));
                const o = target.collection().fields.getByName("owner") ? target.getString("owner") : "";
                const u = target.collection().fields.getByName("user") ? target.getString("user") : uid;
                if (n === "household") ok = target.getStringSlice("members").indexOf(uid) >= 0;
                else ok = ocheck(o, u);
              }
            } catch (_) {}
            v = ok ? v : "";
          }
          rec.set(n, v);
        }
        rec.set(ownerCols[cname] ? "owner" : "user", uid);
        if (cname === "meal_plan" && !rec.getString("recipe")) { err(label, "recipe not found"); skipped++; continue; }
        if (cname === "activity") {
          const d = rec.getString("date");
          let exists = seen[d];
          if (!exists) { try { tx.findFirstRecordByFilter("activity", "user = {:u} && date = {:d}", { u: uid, d: d }); exists = true; } catch (_) {} }
          if (exists) { skipped++; continue; }
          seen[d] = true;
        }
        tx.save(rec);
        imported[cname] = (imported[cname] || 0) + 1;
      } catch (ex) { err(label, String(ex.message || ex).slice(0, 200)); skipped++; }
    }
  });
  return e.json(200, { imported: imported, skipped: skipped, errors: errors });
}, $apis.requireAuth(), $apis.bodyLimit(6 * 1024 * 1024));
