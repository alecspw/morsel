/// <reference path="../pb_data/types.d.ts" />
// Round 2: profile extras, micronutrients on diary entries, meals, meal plan, activity, more recipes.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(
    new NumberField({ name: "step_goal" }),
    new SelectField({ name: "language", values: ["en", "de", "es"], maxSelect: 1 }),
    new JSONField({ name: "meal_reminders", maxSize: 2000 }),
  );
  app.save(users);

  const diary = app.findCollectionByNameOrId("diary_entries");
  diary.fields.add(...["sugar", "fiber", "satfat", "salt"].map((n) => new NumberField({ name: n })));
  app.save(diary);

  const uid = users.id;
  const own = "user = @request.auth.id";
  const stamps = () => [new AutodateField({ name: "created", onCreate: true }), new AutodateField({ name: "updated", onCreate: true, onUpdate: true })];
  const owned = (name, fields, indexes) => {
    const c = new Collection({
      type: "base", name,
      listRule: own, viewRule: own,
      createRule: "@request.auth.id != '' && @request.body.user = @request.auth.id",
      updateRule: own, deleteRule: own,
      indexes: indexes,
    });
    c.fields.add(new RelationField({ name: "user", collectionId: uid, required: true, maxSelect: 1, cascadeDelete: true }), ...fields, ...stamps());
    app.save(c);
  };
  const recipes = app.findCollectionByNameOrId("recipes");

  owned("meals", [new TextField({ name: "name", required: true }), new JSONField({ name: "items", maxSize: 200000 })],
    ["CREATE INDEX idx_meals_user ON meals (user)"]);
  owned("meal_plan", [
    new TextField({ name: "date", required: true }),
    new SelectField({ name: "meal", values: ["breakfast", "lunch", "dinner", "snack"], maxSelect: 1 }),
    new RelationField({ name: "recipe", collectionId: recipes.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new NumberField({ name: "servings" }), new BoolField({ name: "done" }),
  ], ["CREATE INDEX idx_meal_plan_user_date ON meal_plan (user, date)"]);
  owned("activity", [
    new TextField({ name: "date", required: true }), new NumberField({ name: "steps" }), new NumberField({ name: "kcal" }),
    new SelectField({ name: "source", values: ["manual", "device"], maxSelect: 1 }),
  ], ["CREATE UNIQUE INDEX idx_activity_user_date ON activity (user, date)"]);

  // Original recipes. Ingredient rows: [name, grams, kcal, protein, carbs, fat] (totals for that amount).
  const R = [
    ["Lemon Herb Chicken with Couscous", "Pan-seared chicken over fluffy couscous with herbs and lemon.", 2, 25, ["dinner", "high-protein"],
      [["Chicken breast", 300, 495, 93, 0, 11], ["Dry couscous", 120, 432, 15, 88, 1.8], ["Olive oil", 15, 133, 0, 0, 15], ["Lemon juice", 30, 8, 0.2, 2.4, 0], ["Fresh parsley", 10, 4, 0.3, 0.6, 0.1]],
      ["Season and sear chicken 6 minutes per side, then rest and slice.", "Pour boiling water over couscous, cover 5 minutes and fluff with lemon juice and herbs.", "Serve chicken over couscous."]],
    ["Chickpea Coconut Curry", "Mild creamy curry with chickpeas, spinach and tomatoes.", 3, 30, ["dinner", "vegan", "lunch"],
      [["Canned chickpeas", 400, 656, 35, 98, 11], ["Light coconut milk", 250, 150, 1.5, 5, 15], ["Baby spinach", 120, 28, 3.5, 4.4, 0.5], ["Canned tomatoes", 400, 80, 4, 16, 0.8], ["Onion", 120, 48, 1.3, 11, 0.1], ["Curry powder", 8, 28, 1.3, 4.5, 1.3]],
      ["Soften onion with curry powder in a pot.", "Add tomatoes, chickpeas and coconut milk; simmer 15 minutes.", "Stir in spinach until wilted and serve."]],
    ["Shrimp Garlic Zucchini Noodles", "Quick garlicky shrimp tossed with spiralized zucchini.", 2, 20, ["dinner", "high-protein", "low-carb"],
      [["Shrimp", 300, 255, 54, 1.5, 3], ["Zucchini", 500, 85, 6, 15.5, 1.7], ["Olive oil", 15, 133, 0, 0, 15], ["Garlic", 10, 15, 0.6, 3.3, 0.1], ["Cherry tomatoes", 100, 18, 0.9, 3.9, 0.2]],
      ["Saute garlic in oil, add shrimp and cook 3 minutes.", "Add tomatoes and zucchini noodles; toss 2 minutes.", "Serve right away."]],
    ["Smoky Lentil Chili", "Hearty vegan chili with lentils, beans and peppers.", 4, 40, ["dinner", "vegan", "meal-prep"],
      [["Brown lentils (dry)", 200, 680, 50, 116, 3], ["Kidney beans (cooked)", 250, 318, 22, 57, 1.3], ["Canned tomatoes", 400, 80, 4, 16, 0.8], ["Bell pepper", 200, 62, 2, 12, 0.6], ["Onion", 150, 60, 1.6, 14, 0.2], ["Smoked paprika", 6, 18, 0.9, 3.3, 0.8]],
      ["Saute onion and pepper with paprika.", "Add lentils, beans, tomatoes and 600 ml water.", "Simmer 30 minutes until lentils are tender."]],
    ["Tuna Avocado Lunch Salad", "Protein-packed tuna salad with avocado and crisp greens.", 2, 10, ["lunch", "high-protein", "low-carb"],
      [["Canned tuna in water", 250, 290, 65, 0, 2.5], ["Avocado", 150, 240, 3, 13, 22], ["Mixed salad leaves", 100, 17, 1.5, 2.5, 0.3], ["Cucumber", 100, 15, 0.7, 3.6, 0.1], ["Lemon juice", 20, 5, 0.1, 1.6, 0], ["Olive oil", 10, 88, 0, 0, 10]],
      ["Drain tuna and flake into a bowl.", "Add cubed avocado, cucumber and leaves.", "Dress with lemon juice and oil."]],
    ["Pesto Whole Wheat Pasta with Peas", "Easy pasta with basil pesto and sweet peas.", 3, 20, ["dinner", "vegetarian", "lunch"],
      [["Whole wheat pasta (dry)", 240, 840, 33, 164, 6], ["Basil pesto", 90, 400, 7, 4, 40], ["Frozen peas", 200, 160, 11, 28, 1], ["Parmesan", 30, 118, 10.7, 1, 8]],
      ["Boil pasta; add peas for the last 2 minutes.", "Drain, keeping a cup of cooking water.", "Toss with pesto and parmesan, loosening with water."]],
    ["Stuffed Bell Peppers with Rice and Beans", "Roasted peppers filled with seasoned rice and black beans.", 4, 45, ["dinner", "vegan"],
      [["Bell pepper", 600, 186, 6, 36, 1.8], ["Cooked brown rice", 300, 333, 7, 69, 2.7], ["Black beans (cooked)", 250, 330, 22, 60, 1.3], ["Canned tomatoes", 200, 40, 2, 8, 0.4], ["Cumin", 4, 15, 0.8, 1.8, 0.9], ["Olive oil", 15, 133, 0, 0, 15]],
      ["Halve and seed peppers.", "Mix rice, beans, tomatoes, cumin and oil; fill the peppers.", "Bake covered at 190C for 30 minutes."]],
    ["Beef and Broccoli Stir-Fry", "Lean beef strips with broccoli in a garlic-soy glaze.", 2, 25, ["dinner", "high-protein"],
      [["Lean beef strips", 300, 450, 66, 0, 19], ["Broccoli", 300, 102, 8.4, 20, 1.2], ["Soy sauce", 30, 16, 2.5, 1.6, 0], ["Garlic", 10, 15, 0.6, 3.3, 0.1], ["Sesame oil", 10, 88, 0, 0, 10], ["Cooked jasmine rice", 250, 325, 6.5, 71, 0.8]],
      ["Sear beef strips in sesame oil on high heat; set aside.", "Stir-fry broccoli and garlic 4 minutes.", "Return beef, add soy sauce and serve over rice."]],
    ["Cottage Cheese Protein Pancakes", "Fluffy blender pancakes made with cottage cheese and oats.", 2, 15, ["breakfast", "vegetarian", "high-protein"],
      [["Cottage cheese", 250, 245, 28, 8.5, 10], ["Eggs", 150, 215, 19, 1.2, 15], ["Rolled oats", 80, 304, 10.4, 53, 5.6], ["Blueberries", 80, 46, 0.6, 11.6, 0.3]],
      ["Blend cottage cheese, eggs and oats until smooth.", "Cook small pancakes on a non-stick pan, 2 minutes per side.", "Serve with blueberries."]],
    ["Tofu Veggie Scramble", "Turmeric-spiced crumbled tofu with peppers and spinach.", 2, 15, ["breakfast", "vegan", "high-protein"],
      [["Firm tofu", 300, 228, 24, 6, 14], ["Bell pepper", 120, 37, 1.2, 7.2, 0.4], ["Baby spinach", 80, 18, 2.3, 2.9, 0.3], ["Olive oil", 10, 88, 0, 0, 10], ["Turmeric", 2, 6, 0.2, 1.3, 0.2], ["Nutritional yeast", 10, 36, 5, 3, 0.4]],
      ["Crumble tofu into hot oil with turmeric.", "Add diced pepper and cook 4 minutes.", "Fold in spinach and nutritional yeast."]],
  ];
  const r1 = (x) => Math.round(x * 10) / 10;
  for (const [name, description, servings, prep_min, tags, ing, steps] of R) {
    const sum = (i) => ing.reduce((a, r) => a + r[i], 0) / servings;
    const rec = new Record(recipes);
    rec.set("name", name);
    rec.set("description", description);
    rec.set("servings", servings);
    rec.set("prep_min", prep_min);
    rec.set("tags", tags);
    rec.set("ingredients", ing.map((r) => ({ name: r[0], amount_g: r[1], kcal: r[2], protein: r[3], carbs: r[4], fat: r[5] })));
    rec.set("steps", steps);
    rec.set("kcal_serving", Math.round(sum(2)));
    rec.set("protein_serving", r1(sum(3)));
    rec.set("carbs_serving", r1(sum(4)));
    rec.set("fat_serving", r1(sum(5)));
    app.save(rec);
  }
}, (app) => {
  const names = ["Lemon Herb Chicken with Couscous", "Chickpea Coconut Curry", "Shrimp Garlic Zucchini Noodles", "Smoky Lentil Chili", "Tuna Avocado Lunch Salad",
    "Pesto Whole Wheat Pasta with Peas", "Stuffed Bell Peppers with Rice and Beans", "Beef and Broccoli Stir-Fry", "Cottage Cheese Protein Pancakes", "Tofu Veggie Scramble"];
  for (const n of names) app.db().newQuery("DELETE FROM recipes WHERE name = {:n} AND (owner = '' OR owner IS NULL)").bind({ n: n }).execute();
  for (const n of ["activity", "meal_plan", "meals"]) { try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {} }
  const diary = app.findCollectionByNameOrId("diary_entries");
  for (const n of ["sugar", "fiber", "satfat", "salt"]) diary.fields.removeByName(n);
  app.save(diary);
  const users = app.findCollectionByNameOrId("users");
  for (const n of ["step_goal", "language", "meal_reminders"]) users.fields.removeByName(n);
  app.save(users);
});
