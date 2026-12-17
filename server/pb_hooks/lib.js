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
