/// <reference path="../pb_data/types.d.ts" />
// Round 4: diet/meal split/friend code/program on users, mood + body values, challenges, friendships, diet tags on seeded recipes.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const uid = users.id;
  const stamps = () => [new AutodateField({ name: "created", onCreate: true }), new AutodateField({ name: "updated", onCreate: true, onUpdate: true })];
  const own = "user = @request.auth.id";
  const userRel = () => new RelationField({ name: "user", collectionId: uid, required: true, maxSelect: 1, cascadeDelete: true });
  const owned = (name, fields, indexes) => {
    const c = new Collection({
      type: "base", name, listRule: own, viewRule: own,
      createRule: "@request.auth.id != '' && @request.body.user = @request.auth.id",
      updateRule: own, deleteRule: own, indexes: indexes,
    });
    c.fields.add(userRel(), ...fields, ...stamps());
    app.save(c);
    return c;
  };

  // 1. users
  users.fields.add(
    new SelectField({ name: "diet_type", values: ["balanced", "vegetarian", "pescatarian", "vegan", "low_carb", "keto", "high_protein"], maxSelect: 1 }),
    new JSONField({ name: "meal_split", maxSize: 2000 }),
    new TextField({ name: "friend_code" }),
    new JSONField({ name: "program", maxSize: 2000 }),
  );
  app.save(users);
  const alpha = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (const u of app.findRecordsByFilter("users", "1=1", "", 0, 0)) {
    u.set("friend_code", $security.randomStringWithAlphabet(8, alpha));
    app.save(u);
  }
  const u2 = app.findCollectionByNameOrId("users");
  u2.addIndex("idx_users_friend_code", true, "friend_code", "friend_code != ''");
  app.save(u2);

  // 2-3. mood + body values
  owned("mood_logs", [
    new TextField({ name: "date", required: true }),
    new NumberField({ name: "mood", min: 1, max: 5, onlyInt: true }), new NumberField({ name: "energy", min: 1, max: 5, onlyInt: true }), new NumberField({ name: "hunger", min: 1, max: 5, onlyInt: true }),
    new JSONField({ name: "tags", maxSize: 5000 }), new TextField({ name: "note", max: 2000 }),
  ], ["CREATE UNIQUE INDEX idx_mood_user_date ON mood_logs (user, date)"]);
  owned("body_values", [
    new TextField({ name: "date", required: true }),
    new SelectField({ name: "kind", values: ["blood_pressure", "blood_glucose", "resting_hr"], maxSelect: 1, required: true }),
    new NumberField({ name: "systolic" }), new NumberField({ name: "diastolic" }), new NumberField({ name: "value" }),
    new TextField({ name: "unit", max: 20 }), new TextField({ name: "note", max: 500 }),
  ], ["CREATE INDEX idx_body_values_kind_date ON body_values (user, kind, date)"]);

  // 4. challenges (read-only for clients; titles live in the app's i18n by key)
  const ch = new Collection({
    type: "base", name: "challenges", listRule: "@request.auth.id != ''", viewRule: "@request.auth.id != ''",
    createRule: null, updateRule: null, deleteRule: null,
    indexes: ["CREATE UNIQUE INDEX idx_challenges_key ON challenges (key)"],
  });
  ch.fields.add(
    new TextField({ name: "key", required: true }),
    new SelectField({ name: "kind", values: ["log_days", "water_days", "fast_count", "steps_days", "protein_days", "veggie_days"], maxSelect: 1, required: true }),
    new NumberField({ name: "target" }), new NumberField({ name: "duration_days" }), new NumberField({ name: "points" }), ...stamps(),
  );
  app.save(ch);
  const seeds = [
    ["log_3_days", "log_days", 3, 7, 30], ["log_7_days", "log_days", 7, 14, 70], ["log_21_days", "log_days", 21, 30, 200],
    ["water_5_days", "water_days", 5, 7, 50], ["water_14_days", "water_days", 14, 21, 120],
    ["fast_3", "fast_count", 3, 14, 60], ["fast_10", "fast_count", 10, 30, 180],
    ["steps_5_days", "steps_days", 5, 7, 60], ["protein_7_days", "protein_days", 7, 14, 90], ["veggie_7_days", "veggie_days", 7, 14, 80],
  ];
  const chc = app.findCollectionByNameOrId("challenges");
  for (const [key, kind, target, dur, pts] of seeds) {
    const r = new Record(chc);
    r.set("key", key); r.set("kind", kind); r.set("target", target); r.set("duration_days", dur); r.set("points", pts);
    app.save(r);
  }

  // 5. user_challenges
  owned("user_challenges", [
    new RelationField({ name: "challenge", collectionId: chc.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new TextField({ name: "started" }), new TextField({ name: "completed_at" }), new BoolField({ name: "claimed" }),
  ], ["CREATE UNIQUE INDEX idx_user_challenges ON user_challenges (user, challenge)"]);
  // clients may start a challenge but never self-complete/claim
  const uc = app.findCollectionByNameOrId("user_challenges");
  uc.createRule = "@request.auth.id != '' && @request.body.user = @request.auth.id && @request.body.completed_at:isset = false && @request.body.claimed:isset = false";
  uc.updateRule = null;
  app.save(uc);

  // 6. friendships (writes via hooks only)
  const fr = new Collection({
    type: "base", name: "friendships",
    listRule: "requester = @request.auth.id || addressee = @request.auth.id", viewRule: "requester = @request.auth.id || addressee = @request.auth.id",
    createRule: null, updateRule: null, deleteRule: null,
    indexes: ["CREATE UNIQUE INDEX idx_friendships_pair ON friendships (requester, addressee)"],
  });
  fr.fields.add(
    new RelationField({ name: "requester", collectionId: uid, required: true, maxSelect: 1, cascadeDelete: true }),
    new RelationField({ name: "addressee", collectionId: uid, required: true, maxSelect: 1, cascadeDelete: true }),
    new SelectField({ name: "status", values: ["pending", "accepted"], maxSelect: 1, required: true }),
    new JSONField({ name: "share_requester", maxSize: 1000 }), new JSONField({ name: "share_addressee", maxSize: 1000 }), ...stamps(),
  );
  app.save(fr);

  // Diet tags on seeded recipes (vegan implies vegetarian and pescatarian).
  for (const rec of app.findRecordsByFilter("recipes", "owner = ''", "", 0, 0)) {
    let tags = []; try { tags = JSON.parse(rec.getString("tags") || "[]") || []; } catch (_) {}
    const add = (t) => { if (tags.indexOf(t) < 0) tags.push(t); };
    if (tags.indexOf("vegan") >= 0) { add("vegetarian"); add("pescatarian"); }
    else if (tags.indexOf("vegetarian") >= 0) add("pescatarian");
    else if (/salmon|tuna|shrimp/i.test(rec.getString("ingredients"))) add("pescatarian");
    rec.set("tags", tags);
    app.save(rec);
  }
}, (app) => {
  for (const n of ["user_challenges", "challenges", "friendships", "body_values", "mood_logs"]) { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} }
  const users = app.findCollectionByNameOrId("users");
  users.removeIndex("idx_users_friend_code"); app.save(users);
  for (const n of ["diet_type", "meal_split", "friend_code", "program"]) users.fields.removeByName(n);
  app.save(users);
});
