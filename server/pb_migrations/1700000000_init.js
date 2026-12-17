/// <reference path="../pb_data/types.d.ts" />
// Creates all Morsel collections and extends the users auth collection.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(
    new TextField({ name: "name" }),
    new SelectField({ name: "sex", values: ["male", "female"], maxSelect: 1 }),
    new DateField({ name: "birthdate" }),
    new NumberField({ name: "height_cm" }),
    new SelectField({ name: "activity_level", values: ["sedentary", "light", "moderate", "active", "very_active"], maxSelect: 1 }),
    new SelectField({ name: "goal_type", values: ["lose", "maintain", "gain"], maxSelect: 1 }),
    new NumberField({ name: "start_weight_kg" }),
    new NumberField({ name: "goal_weight_kg" }),
    new NumberField({ name: "weekly_rate_kg" }),
    new SelectField({ name: "units", values: ["metric", "imperial"], maxSelect: 1 }),
    new NumberField({ name: "calorie_goal" }),
    new NumberField({ name: "protein_pct" }),
    new NumberField({ name: "carbs_pct" }),
    new NumberField({ name: "fat_pct" }),
    new NumberField({ name: "water_goal_ml" }),
    new TextField({ name: "fasting_plan" }),
    new BoolField({ name: "onboarded" }),
  );
  app.save(users);

  const uid = users.id;
  const own = "user = @request.auth.id";
  const userRel = () => new RelationField({ name: "user", collectionId: uid, required: true, maxSelect: 1, cascadeDelete: true });
  const num = (n) => new NumberField({ name: n });
  // base collections have no timestamps by default since PB 0.23; the app sorts by created
  const stamps = () => [new AutodateField({ name: "created", onCreate: true }), new AutodateField({ name: "updated", onCreate: true, onUpdate: true })];
  const owned = (name, fields, indexes) => {
    const c = new Collection({
      type: "base", name,
      listRule: own, viewRule: own,
      createRule: "@request.auth.id != '' && @request.body.user = @request.auth.id",
      updateRule: own, deleteRule: own,
      indexes: indexes || [`CREATE INDEX idx_${name}_user ON ${name} (user)`],
    });
    c.fields.add(userRel(), ...fields, ...stamps());
    app.save(c);
    return c;
  };
  const pubRules = {
    listRule: "owner = '' || owner = @request.auth.id",
    viewRule: "owner = '' || owner = @request.auth.id",
    createRule: "@request.auth.id != '' && @request.body.owner = @request.auth.id",
    updateRule: "owner = @request.auth.id",
    deleteRule: "owner = @request.auth.id",
  };
  const ownerRel = () => new RelationField({ name: "owner", collectionId: uid, maxSelect: 1, cascadeDelete: true });

  const foods = new Collection({
    type: "base", name: "foods",
    indexes: ["CREATE INDEX idx_foods_barcode ON foods (barcode)", "CREATE INDEX idx_foods_name ON foods (name)"],
  });
  foods.fields.add(ownerRel(), new TextField({ name: "name", required: true }), new TextField({ name: "brand" }),
      new TextField({ name: "barcode" }), num("serving_g"), new TextField({ name: "serving_label" }),
      num("kcal_100g"), num("protein_100g"), num("carbs_100g"), num("fat_100g"),
      num("sugar_100g"), num("fiber_100g"), num("satfat_100g"), num("salt_100g"),
      new SelectField({ name: "source", values: ["off", "custom", "ai"], maxSelect: 1 }),
      ...stamps(),
  );
  app.save(foods);
  Object.assign(foods, pubRules);
  app.save(foods);

  const recipes = new Collection({
    type: "base", name: "recipes",
  });
  recipes.fields.add(ownerRel(), new TextField({ name: "name", required: true }), new TextField({ name: "description" }),
      num("servings"), num("prep_min"),
      new FileField({ name: "image", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp"] }),
      new JSONField({ name: "tags", maxSize: 20000 }), new JSONField({ name: "ingredients", maxSize: 200000 }),
      new JSONField({ name: "steps", maxSize: 100000 }),
      num("kcal_serving"), num("protein_serving"), num("carbs_serving"), num("fat_serving"),
      ...stamps(),
  );
  app.save(recipes);
  Object.assign(recipes, pubRules);
  app.save(recipes);

  const rel = (name, col) => new RelationField({ name, collectionId: col.id, maxSelect: 1 });

  owned("diary_entries", [
    new TextField({ name: "date", required: true }),
    new SelectField({ name: "meal", values: ["breakfast", "lunch", "dinner", "snack"], maxSelect: 1, required: true }),
    rel("food", foods), rel("recipe", recipes), new TextField({ name: "name" }),
    num("amount_g"), num("kcal"), num("protein"), num("carbs"), num("fat"),
  ], ["CREATE INDEX idx_diary_user_date ON diary_entries (user, date)"]);
  owned("weights", [new TextField({ name: "date", required: true }), num("kg")],
    ["CREATE INDEX idx_weights_user_date ON weights (user, date)"]);
  owned("body_measurements", [new TextField({ name: "date", required: true }), num("waist_cm"), num("hip_cm"), num("chest_cm"), num("arm_cm"), num("thigh_cm"), num("body_fat_pct")],
    ["CREATE INDEX idx_body_user_date ON body_measurements (user, date)"]);
  owned("water_logs", [new TextField({ name: "date", required: true }), num("ml")],
    ["CREATE INDEX idx_water_user_date ON water_logs (user, date)"]);
  owned("fasts", [new DateField({ name: "start", required: true }), new DateField({ name: "end" }), num("target_hours"), new TextField({ name: "plan" })]);
  owned("exercises", [new TextField({ name: "date", required: true }), new TextField({ name: "name" }), num("minutes"), num("kcal")],
    ["CREATE INDEX idx_exercises_user_date ON exercises (user, date)"]);
  owned("grocery_items", [new TextField({ name: "name", required: true }), new TextField({ name: "quantity" }), new BoolField({ name: "checked" }), rel("recipe", recipes)]);
  owned("favorites", [rel("food", foods), rel("recipe", recipes)]);
}, (app) => {
  for (const n of ["favorites", "grocery_items", "exercises", "fasts", "water_logs", "body_measurements", "weights", "diary_entries", "recipes", "foods"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
});
