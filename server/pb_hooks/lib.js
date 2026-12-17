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
      timeout: timeout || 90,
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
