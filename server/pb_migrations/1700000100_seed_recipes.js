/// <reference path="../pb_data/types.d.ts" />
// Original starter recipes. Ingredient rows: [name, grams, kcal, protein, carbs, fat] (totals for that amount).
migrate((app) => {
  const R = [
    ["Overnight Oats with Berries", "Creamy oats soaked in yogurt and milk, topped with mixed berries.", 1, 5, ["breakfast", "vegetarian", "meal-prep"],
      [["Rolled oats", 50, 190, 6.5, 33, 3.5], ["Low-fat milk", 120, 55, 4, 5.8, 1.9], ["Plain yogurt", 80, 50, 4.4, 3.6, 2], ["Mixed berries", 80, 35, 0.5, 8, 0.3], ["Chia seeds", 8, 39, 1.4, 3.4, 2.5]],
      ["Stir oats, milk, yogurt and chia in a jar.", "Refrigerate overnight.", "Top with berries and serve cold."]],
    ["Veggie Scramble Wrap", "Soft eggs with peppers and spinach folded into a wholegrain wrap.", 2, 12, ["breakfast", "vegetarian", "high-protein"],
      [["Eggs", 200, 286, 25, 1.6, 20], ["Bell pepper", 100, 31, 1, 6, 0.3], ["Baby spinach", 60, 14, 1.7, 2.2, 0.2], ["Wholegrain wraps", 130, 340, 10, 58, 7], ["Olive oil", 10, 88, 0, 0, 10]],
      ["Dice the pepper and saute in oil for 3 minutes.", "Add spinach, then beaten eggs; stir gently until just set.", "Divide between wraps and roll."]],
    ["Banana Peanut Pancakes", "Two-ingredient-style pancakes made fluffy with oat flour.", 2, 15, ["breakfast", "vegetarian"],
      [["Ripe banana", 200, 178, 2.2, 45, 0.7], ["Eggs", 100, 143, 12.5, 0.8, 10], ["Oat flour", 60, 232, 8.2, 39, 4.2], ["Peanut butter", 30, 188, 7.5, 6, 16], ["Butter", 8, 57, 0, 0, 6.5]],
      ["Mash banana, whisk in eggs and oat flour.", "Cook small rounds in butter, 2 minutes per side.", "Serve with peanut butter."]],
    ["Chicken Quinoa Power Bowl", "Grilled chicken over quinoa with cucumber, tomato and lemon dressing.", 2, 25, ["bowl", "high-protein", "lunch"],
      [["Chicken breast", 250, 412, 77, 0, 9], ["Cooked quinoa", 300, 360, 13, 63, 5.7], ["Cucumber", 120, 18, 0.8, 4.3, 0.2], ["Cherry tomatoes", 120, 22, 1.1, 4.7, 0.2], ["Olive oil", 15, 133, 0, 0, 15], ["Lemon juice", 20, 5, 0.1, 1.6, 0]],
      ["Season and grill chicken until cooked through; slice.", "Arrange quinoa and chopped vegetables in bowls.", "Top with chicken, drizzle oil and lemon juice."]],
    ["Teriyaki-Style Tofu Rice Bowl", "Crisp tofu glazed with a ginger-soy sauce over brown rice and broccoli.", 2, 30, ["bowl", "vegan", "dinner"],
      [["Firm tofu", 300, 228, 24, 6, 14], ["Cooked brown rice", 300, 333, 7, 69, 2.7], ["Broccoli", 200, 68, 5.6, 13, 0.8], ["Soy sauce", 30, 16, 2.5, 1.6, 0], ["Maple syrup", 20, 52, 0, 13, 0], ["Sesame oil", 10, 88, 0, 0, 10]],
      ["Cube and pan-fry tofu in sesame oil until golden.", "Add soy sauce, maple syrup and a splash of water; reduce to a glaze.", "Steam broccoli and serve everything over rice."]],
    ["Mediterranean Chickpea Salad Bowl", "Chickpeas, feta and crunchy vegetables with a herby dressing.", 2, 15, ["bowl", "vegetarian", "lunch"],
      [["Canned chickpeas", 240, 394, 21, 59, 6.5], ["Feta cheese", 60, 159, 8.5, 2.3, 13], ["Cucumber", 150, 23, 1, 5.4, 0.2], ["Red onion", 40, 16, 0.4, 3.7, 0], ["Olive oil", 20, 177, 0, 0, 20], ["Fresh parsley", 10, 4, 0.3, 0.6, 0.1]],
      ["Drain and rinse chickpeas.", "Chop vegetables and parsley and combine.", "Crumble feta on top and dress with oil."]],
    ["Roasted Tomato Basil Soup", "Silky soup of oven-roasted tomatoes, garlic and basil.", 4, 45, ["soup", "vegan", "dinner"],
      [["Ripe tomatoes", 1000, 180, 9, 39, 2], ["Onion", 150, 60, 1.6, 14, 0.2], ["Garlic", 15, 22, 1, 5, 0.1], ["Olive oil", 30, 265, 0, 0, 30], ["Vegetable stock", 500, 10, 0.5, 2, 0], ["Fresh basil", 15, 4, 0.5, 0.4, 0.1]],
      ["Roast tomatoes, onion and garlic with oil at 200C for 30 minutes.", "Simmer with stock for 10 minutes.", "Add basil and blend until smooth."]],
    ["Lentil and Carrot Soup", "Warming red lentil soup with cumin and a squeeze of lime.", 4, 35, ["soup", "vegan", "meal-prep"],
      [["Red lentils", 200, 706, 50, 120, 2.4], ["Carrots", 300, 123, 2.8, 29, 0.7], ["Onion", 120, 48, 1.3, 11, 0.1], ["Olive oil", 20, 177, 0, 0, 20], ["Cumin", 4, 15, 0.8, 1.8, 0.9], ["Vegetable stock", 1000, 20, 1, 4, 0]],
      ["Soften onion and carrots in oil with cumin.", "Add lentils and stock; simmer 20 minutes.", "Blend partly and finish with lime."]],
    ["Salmon with Roasted Vegetables", "Sheet-pan salmon with sweet potato and green beans.", 2, 35, ["dinner", "high-protein", "omega-3"],
      [["Salmon fillet", 300, 624, 60, 0, 40], ["Sweet potato", 300, 258, 4.8, 60, 0.3], ["Green beans", 200, 62, 3.6, 14, 0.4], ["Olive oil", 15, 133, 0, 0, 15], ["Lemon", 40, 12, 0.4, 3.7, 0.1]],
      ["Cube sweet potato and roast with oil for 15 minutes.", "Add beans and salmon; roast 12 minutes more.", "Finish with lemon."]],
    ["Turkey Zucchini Meatballs", "Tender baked meatballs with grated zucchini and herbs.", 4, 30, ["dinner", "high-protein", "meal-prep"],
      [["Ground turkey", 500, 700, 100, 0, 32], ["Zucchini", 200, 34, 2.4, 6.2, 0.7], ["Breadcrumbs", 40, 143, 5, 27, 1.8], ["Egg", 50, 72, 6.3, 0.4, 5], ["Garlic", 8, 12, 0.5, 2.6, 0], ["Tomato passata", 300, 66, 3, 12, 0.3]],
      ["Squeeze grated zucchini dry and mix with turkey, crumbs, egg and garlic.", "Shape balls and bake at 200C for 18 minutes.", "Warm in passata and serve."]],
    ["Greek Yogurt Berry Parfait", "Layers of thick yogurt, berries and toasted nuts.", 1, 5, ["snack", "vegetarian", "high-protein"],
      [["Greek yogurt", 200, 118, 20, 7.2, 0.8], ["Mixed berries", 100, 43, 0.6, 10, 0.4], ["Almonds", 15, 87, 3.2, 3.2, 7.5], ["Honey", 8, 24, 0, 6.5, 0]],
      ["Layer yogurt and berries in a glass.", "Top with chopped almonds and honey."]],
    ["Hummus and Veggie Sticks", "Quick homemade hummus served with crunchy raw vegetables.", 4, 10, ["snack", "vegan"],
      [["Canned chickpeas", 240, 394, 21, 59, 6.5], ["Tahini", 40, 238, 7, 8, 21], ["Lemon juice", 30, 8, 0.2, 2.4, 0], ["Garlic", 5, 7, 0.3, 1.6, 0], ["Carrots", 200, 82, 1.9, 19, 0.5], ["Cucumber", 200, 30, 1.3, 7.2, 0.2]],
      ["Blend chickpeas, tahini, lemon, garlic and a little water until smooth.", "Cut vegetables into sticks and serve."]],
    ["Apple Cinnamon Energy Bites", "No-bake date and oat bites with a hint of cinnamon.", 8, 15, ["snack", "vegan", "meal-prep"],
      [["Pitted dates", 120, 332, 2.2, 89, 0.2], ["Rolled oats", 80, 304, 10.4, 53, 5.6], ["Dried apple", 40, 97, 0.4, 26, 0.1], ["Almond butter", 40, 245, 8.4, 6.4, 22], ["Cinnamon", 3, 7, 0.1, 2.4, 0]],
      ["Pulse all ingredients in a food processor until sticky.", "Roll into 16 balls and chill for 30 minutes."]],
    ["Black Bean Sweet Potato Tacos", "Smoky black beans and roasted sweet potato in corn tortillas.", 3, 30, ["dinner", "vegan", "lunch"],
      [["Black beans (cooked)", 300, 396, 26, 72, 1.5], ["Sweet potato", 300, 258, 4.8, 60, 0.3], ["Corn tortillas", 180, 400, 10, 84, 5], ["Avocado", 100, 160, 2, 8.5, 15], ["Smoked paprika", 4, 12, 0.6, 2.2, 0.5], ["Lime juice", 20, 5, 0.1, 1.7, 0]],
      ["Roast diced sweet potato with paprika for 25 minutes.", "Warm the beans and tortillas.", "Fill tortillas and top with avocado and lime."]],
    ["Spinach Mushroom Frittata", "Oven-finished egg bake with mushrooms and spinach.", 4, 25, ["breakfast", "vegetarian", "high-protein"],
      [["Eggs", 400, 572, 50, 3, 40], ["Mushrooms", 200, 44, 6.2, 6.6, 0.6], ["Baby spinach", 100, 23, 2.9, 3.6, 0.4], ["Parmesan", 30, 118, 10.7, 1, 8], ["Olive oil", 10, 88, 0, 0, 10]],
      ["Saute mushrooms in oil, add spinach until wilted.", "Pour over beaten eggs in a pan and sprinkle parmesan.", "Bake at 190C for 15 minutes."]],
  ];
  const col = app.findCollectionByNameOrId("recipes");
  const r1 = (x) => Math.round(x * 10) / 10;
  for (const [name, description, servings, prep_min, tags, ing, steps] of R) {
    const sum = (i) => ing.reduce((a, r) => a + r[i], 0) / servings;
    const rec = new Record(col);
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
  app.db().newQuery("DELETE FROM recipes WHERE owner = '' OR owner IS NULL").execute();
});
