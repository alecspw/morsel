/// <reference path="../pb_data/types.d.ts" />
// Round 3: households (shared grocery list + recipes), micronutrients on recipes.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const stamps = () => [new AutodateField({ name: "created", onCreate: true }), new AutodateField({ name: "updated", onCreate: true, onUpdate: true })];
  const mem = "members.id ?= @request.auth.id";

  const hh = new Collection({
    type: "base", name: "households",
    listRule: mem, viewRule: mem, createRule: null,
    updateRule: "owner = @request.auth.id", deleteRule: "owner = @request.auth.id",
    indexes: ["CREATE UNIQUE INDEX idx_households_code ON households (invite_code)"],
  });
  hh.fields.add(
    new TextField({ name: "name", required: true }),
    new RelationField({ name: "owner", collectionId: users.id, required: true, maxSelect: 1 }),
    new RelationField({ name: "members", collectionId: users.id, maxSelect: 100 }),
    new TextField({ name: "invite_code" }),
    ...stamps(),
  );
  app.save(hh);

  const hrel = () => new RelationField({ name: "household", collectionId: hh.id, maxSelect: 1, cascadeDelete: false });
  const shared = "household.members.id ?= @request.auth.id";

  const gi = app.findCollectionByNameOrId("grocery_items");
  gi.fields.add(hrel());
  const own = "user = @request.auth.id || " + shared;
  gi.listRule = own; gi.viewRule = own; gi.updateRule = own; gi.deleteRule = own;
  gi.createRule = "@request.auth.id != '' && @request.body.user = @request.auth.id && (@request.body.household = '' || @request.body.household.members.id ?= @request.auth.id)";
  app.save(gi);

  const recipes = app.findCollectionByNameOrId("recipes");
  recipes.fields.add(hrel(), ...["sugar", "fiber", "satfat", "salt"].map((n) => new NumberField({ name: n + "_serving" })));
  const img = recipes.fields.getByName("image");
  img.thumbs = ["600x400", "200x200"]; img.maxSize = 8388608; img.mimeTypes = ["image/jpeg", "image/png", "image/webp", "image/heic"];
  const vis = "owner = '' || owner = @request.auth.id || " + shared;
  recipes.listRule = vis; recipes.viewRule = vis;
  app.save(recipes);

  const vrec = "recipe.owner = '' || recipe.owner = @request.auth.id || recipe.household.members.id ?= @request.auth.id";
  const rp = new Collection({
    type: "base", name: "recipe_photos",
    listRule: "@request.auth.id != '' && (" + vrec + ")", viewRule: "@request.auth.id != '' && (" + vrec + ")",
    createRule: "@request.auth.id != '' && @request.body.user = @request.auth.id",
    updateRule: null, deleteRule: "user = @request.auth.id",
    indexes: ["CREATE INDEX idx_recipe_photos_recipe ON recipe_photos (recipe)"],
  });
  rp.fields.add(
    new RelationField({ name: "user", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new RelationField({ name: "recipe", collectionId: recipes.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new FileField({ name: "image", required: true, maxSelect: 1, maxSize: 8388608, mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/heic"], thumbs: ["600x400", "200x200"] }),
    ...stamps(),
  );
  app.save(rp);

  // Backfill: heuristic per 100 g by ingredient-name keyword, [sugar, fiber, satfat, salt]. First match wins; default is a generic whole-food guess.
  const T = [
    [/oil|butter/i, [0, 0, 14, 0]], [/pesto/i, [2, 2, 6, 1.5]], [/soy sauce/i, [1, 0.5, 0, 14]], [/parmesan|feta|cheese/i, [1, 0, 12, 1.5]],
    [/yogurt/i, [4, 0, 1, 0.1]], [/milk/i, [5, 0, 1, 0.1]], [/honey|maple|dates/i, [65, 2, 0, 0]], [/chicken|beef|turkey|salmon|shrimp|tuna/i, [0, 0, 1.5, 0.3]],
    [/egg/i, [0.4, 0, 3, 0.4]], [/lentil|chickpea|bean|pea/i, [2, 8, 0.2, 0.05]], [/oat|quinoa|rice|couscous|pasta|wrap|tortilla|bread/i, [1, 3, 0.4, 0.05]],
    [/tofu/i, [0.5, 1, 1.2, 0.02]], [/tahini|almond|peanut|chia/i, [3, 9, 4, 0.05]], [/banana|berr|apple|blueberr|lemon|lime/i, [10, 2.5, 0, 0]],
    [/spinach|broccoli|zucchini|pepper|tomato|carrot|onion|cucumber|mushroom|potato|salad|bean|garlic|parsley|basil/i, [3, 2.5, 0, 0.02]],
    [/paprika|cumin|curry|cinnamon|turmeric|powder|yeast/i, [2, 20, 1, 0.1]], [/coconut/i, [3, 0, 12, 0.05]], [/stock/i, [0.5, 0, 0, 0.6]],
  ];
  const r1 = (x) => Math.round(x * 10) / 10;
  for (const rec of app.findRecordsByFilter("recipes", "owner = ''", "", 0, 0)) {
    // JSON fields come back as raw bytes in the JSVM; parse the string form.
    let ing = []; try { ing = JSON.parse(rec.getString("ingredients") || "[]") || []; } catch (_) {}
    const sv = rec.getFloat("servings") || 1;
    const tot = [0, 0, 0, 0];
    for (const i of ing) {
      const t = (T.find((x) => x[0].test(i.name)) || [0, [2, 2, 0.5, 0.05]])[1];
      for (let k = 0; k < 4; k++) tot[k] += (t[k] * (Number(i.amount_g) || 0)) / 100;
    }
    ["sugar", "fiber", "satfat", "salt"].forEach((n, k) => rec.set(n + "_serving", r1(tot[k] / sv)));
    app.save(rec);
  }
}, (app) => {
  const own = "user = @request.auth.id";
  const gi = app.findCollectionByNameOrId("grocery_items");
  gi.listRule = own; gi.viewRule = own; gi.updateRule = own; gi.deleteRule = own;
  gi.createRule = "@request.auth.id != '' && @request.body.user = @request.auth.id";
  app.save(gi);
  gi.fields.removeByName("household"); app.save(gi);
  const recipes = app.findCollectionByNameOrId("recipes");
  recipes.listRule = "owner = '' || owner = @request.auth.id"; recipes.viewRule = recipes.listRule;
  app.save(recipes);
  for (const n of ["household", "sugar_serving", "fiber_serving", "satfat_serving", "salt_serving"]) recipes.fields.removeByName(n);
  app.save(recipes);
  app.delete(app.findCollectionByNameOrId("recipe_photos"));
  app.delete(app.findCollectionByNameOrId("households"));
});
