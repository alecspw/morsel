// Shared helpers, loaded from handlers with require(`${__hooks}/lib.js`).
module.exports = {
  aiConfigured() { return !!($os.getenv("AI_BASE_URL") && $os.getenv("AI_MODEL")); },
  signupDisabled() { return $os.getenv("MORSEL_DISABLE_SIGNUP") === "true"; },
  // Calls the configured OpenAI-compatible chat endpoint; returns the message text or throws.
  aiChat(system, userContent, timeout) {
    const base = $os.getenv("AI_BASE_URL"), key = $os.getenv("AI_API_KEY"), model = $os.getenv("AI_MODEL");
    const res = $http.send({
      url: base.replace(/\/+$/, "") + "/chat/completions",
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, key ? { Authorization: "Bearer " + key } : {}),
      body: JSON.stringify({ model: model, temperature: 0.2, messages: [{ role: "system", content: system }, { role: "user", content: userContent }] }),
      timeout: timeout || Number($os.getenv("AI_TIMEOUT")) || 90,
    });
    if (res.statusCode < 200 || res.statusCode >= 300) throw new Error("upstream_status_" + res.statusCode);
    return String(res.json.choices[0].message.content || "");
  },
};

// Household invite codes avoid look-alike characters (0/O, 1/I/L).
module.exports.inviteCode = () => $security.randomStringWithAlphabet(8, "ABCDEFGHJKMNPQRSTUVWXYZ23456789");

// Minimal RFC4180 CSV parser (quotes, escaped quotes, CRLF). Returns array of string arrays.
module.exports.parseCsv = (text) => {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; rows.push(row); row = []; }
    else f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.length > 1 || (r[0] || "").trim() !== "");
};

// ---------- Round 4 helpers ----------
module.exports.sttConfigured = () => !!$os.getenv("STT_BASE_URL");
module.exports.friendCode = () => $security.randomStringWithAlphabet(8, "ABCDEFGHJKMNPQRSTUVWXYZ23456789");
module.exports.okDate = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
module.exports.today = () => new Date().toISOString().slice(0, 10);
module.exports.addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
module.exports.parseJson = (rec, field, dflt) => { try { const v = JSON.parse(rec.getString(field)); return v == null ? dflt : v; } catch (_) { return dflt; } };

// Forwards an uploaded audio file to an OpenAI-compatible /audio/transcriptions endpoint (multipart via FormData); returns text or throws.
module.exports.transcribe = (file) => {
  const key = $os.getenv("STT_API_KEY");
  const fd = new FormData();
  fd.append("model", $os.getenv("STT_MODEL") || "whisper-1");
  fd.append("file", file);
  const res = $http.send({
    url: $os.getenv("STT_BASE_URL").replace(/\/+$/, "") + "/audio/transcriptions",
    method: "POST", body: fd, headers: key ? { Authorization: "Bearer " + key } : {}, timeout: 120,
  });
  if (res.statusCode < 200 || res.statusCode >= 300) throw new Error("upstream_status_" + res.statusCode);
  return String((res.json && res.json.text) || "");
};

// Diet filter. Tags win; otherwise ingredient keywords. vegan => no meat/fish/animal products; vegetarian => no meat/fish;
// pescatarian => no meat; low_carb: carbs <= 25% of kcal; keto: <= 10%; high_protein: >= 25% of kcal from protein (or tag).
const MEAT = /chicken|beef|turkey|pork|bacon|ham\b|lamb|sausage|veal|duck|steak|mince/i;
const FISH = /salmon|tuna|shrimp|prawn|cod\b|fish|anchov|sardine|trout/i;
const ANIMAL = /\begg|milk|yogurt|yoghurt|cheese|parmesan|feta|butter\b|honey|cream|whey|gelatin/i;
module.exports.dietOk = (diet, tags, ingText, r) => {
  const has = (t) => tags.indexOf(t) >= 0;
  const kcal = r.kcal || 0;
  switch (diet) {
    case "vegan": return has("vegan") || !(MEAT.test(ingText) || FISH.test(ingText) || ANIMAL.test(ingText));
    case "vegetarian": return has("vegan") || has("vegetarian") || !(MEAT.test(ingText) || FISH.test(ingText));
    case "pescatarian": return has("vegan") || has("vegetarian") || has("pescatarian") || !MEAT.test(ingText);
    case "low_carb": return kcal > 0 && (r.carbs * 4) / kcal <= 0.25;
    case "keto": return kcal > 0 && (r.carbs * 4) / kcal <= 0.1;
    case "high_protein": return has("high-protein") || (kcal > 0 && (r.protein * 4) / kcal >= 0.25);
    default: return true;
  }
};

// Server-side challenge progress for one user from `started` (YYYY-MM-DD) on. Returns a number.
const VEG = /spinach|broccoli|zucchini|pepper|tomato|carrot|cucumber|salad|lettuce|kale|cabbage|cauliflower|mushroom|vegetable|veggie|green bean|asparagus|beet|celery|eggplant|aubergine/i;
module.exports.challengeProgress = (user, kind, target, started) => {
  const uid = user.id, p = { u: uid, s: started };
  const q = (col, extra) => $app.findRecordsByFilter(col, "user = {:u} && date >= {:s}" + (extra || ""), "", 0, 0, p);
  const group = (recs, key) => { const m = {}; for (const r of recs) { const d = r.getString("date"); (m[d] = m[d] || []).push(r); } return m; };
  if (kind === "log_days") return Object.keys(group(q("diary_entries"))).length;
  if (kind === "water_days") {
    const goal = user.getFloat("water_goal_ml") || 2000, m = group(q("water_logs"));
    return Object.keys(m).filter((d) => m[d].reduce((a, r) => a + r.getFloat("ml"), 0) >= goal).length;
  }
  if (kind === "steps_days") { const goal = user.getFloat("step_goal") || 10000; return q("activity").filter((r) => r.getFloat("steps") >= goal).length; }
  if (kind === "protein_days") {
    const goalG = (user.getFloat("calorie_goal") * user.getFloat("protein_pct")) / 400;
    if (!(goalG > 0)) return 0;
    const m = group(q("diary_entries"));
    return Object.keys(m).filter((d) => m[d].reduce((a, r) => a + r.getFloat("protein"), 0) >= goalG).length;
  }
  if (kind === "veggie_days") { const m = group(q("diary_entries")); return Object.keys(m).filter((d) => m[d].some((r) => VEG.test(r.getString("name")))).length; }
  if (kind === "fast_count") {
    return $app.findRecordsByFilter("fasts", "user = {:u} && start >= {:s} && end != ''", "", 0, 0, p).filter((r) => {
      const t = (x) => Date.parse(r.getString(x).replace(" ", "T"));
      const need = (r.getFloat("target_hours") || 16) * 3600000;
      return t("end") - t("start") >= need;
    }).length;
  }
  return 0;
};
