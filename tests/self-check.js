'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const nodeApi = require('../src');
const {
  BMR_METADATA,
  NUTRIENTS,
  MIN_SAFE_TARGET_KCAL,
  RECIPE_CATALOG_ID,
  INGREDIENT_CATALOG_ID,
  INGREDIENTS,
  RECIPES,
  PORTION_TEMPLATES,
  calculateBmr,
  calculateEnergyBudget,
  calculateRecipeNutrition,
  recipeBlockedForMember,
  createPortionTemplate,
  resolvePortionGrams,
  calculateMemberServing,
  generatePlan,
  lockPlanMeal,
  replacePlanMeal,
  aggregateShoppingList,
  createCookingRecord,
  createRecommendationAdjustmentProposal,
  serializeVersioned,
  deserializeVersioned,
  saveHouseholdPortionTemplate,
  loadHouseholdPortionTemplates,
} = nodeApi;

// BMR and all three editable energy overrides.
assert.equal(calculateBmr({ sex: 'female', ageYears: 30, heightCm: 165, weightKg: 60 }).bmrKcal, 1320.25);
assert.equal(calculateBmr({ sex: 'female', ageYears: 30, heightCm: 165, weightKg: 60 }).metadata.method, BMR_METADATA.method);
const budget = calculateEnergyBudget({ sex: 'male', ageYears: 40, heightCm: 175, weightKg: 80 }, {
  bmrKcal: 1800,
  activityExpenditureKcal: 500,
  calorieDeficitKcal: 300,
});
assert.deepEqual([budget.bmrKcal, budget.activityExpenditureKcal, budget.calorieDeficitKcal, budget.targetKcal], [1800, 500, 300, 2000]);
assert.ok(budget.targetKcal >= MIN_SAFE_TARGET_KCAL);
assert.throws(() => calculateBmr({ sex: 'female', ageYears: 17, heightCm: 165, weightKg: 60 }), /adult|minor/);
assert.throws(() => calculateEnergyBudget({ sex: 'female', ageYears: 30, heightCm: 165, weightKg: 60 }, { calorieDeficitKcal: 99999 }), /1200|target/);
assert.throws(() => calculateEnergyBudget({ sex: 'female', ageYears: 30, heightCm: 165, weightKg: 60 }, {
  bmrKcal: MIN_SAFE_TARGET_KCAL,
  activityExpenditureKcal: 0,
  calorieDeficitKcal: 1,
}), /1200/);

// Nutrition is ingredient-derived and responds to cooking yield changes.
const tomatoEgg = RECIPES.find((recipe) => recipe.id === 'tomato-egg-stir-fry');
const nutrition = calculateRecipeNutrition(tomatoEgg, INGREDIENTS);
const lowerYield = calculateRecipeNutrition({ ...tomatoEgg, cooking: { ...tomatoEgg.cooking, yieldGrams: 160 } }, INGREDIENTS);
assert.equal(nutrition.perServing.caloriesKcal, Math.round(nutrition.total.caloriesKcal / 2 * 100) / 100);
assert.equal(lowerYield.total.caloriesKcal, nutrition.total.caloriesKcal);
assert.ok(lowerYield.per100g.caloriesKcal > nutrition.per100g.caloriesKcal);

// Custom visual grams and member-specific portions.
const adult = { id: 'adult', sex: 'male', ageYears: 35, heightCm: 175, weightKg: 75, portionTemplateId: 'adult-balanced' };
const minor = { id: 'minor', sex: 'female', ageYears: 10, heightCm: 140, weightKg: 35, portionTemplateId: 'child-balanced' };
const adultServing = calculateMemberServing(adult, tomatoEgg, nutrition, { portionTemplates: PORTION_TEMPLATES });
const minorServing = calculateMemberServing(minor, tomatoEgg, nutrition, { portionTemplates: PORTION_TEMPLATES });
assert.ok(adultServing.consumptionGrams > minorServing.consumptionGrams);
assert.equal(minorServing.dailyTargetKcal, null);
assert.deepEqual(Object.keys(adultServing.nutrition).sort(), [...NUTRIENTS].sort());
assert.equal(adultServing.nutrition.proteinG, Math.round(nutrition.perServing.proteinG * adultServing.servings * 100) / 100);
const custom = createPortionTemplate({ id: 'custom', gramsByRole: { protein: 77 } });
assert.equal(resolvePortionGrams(custom, 'protein'), 77);
assert.equal(resolvePortionGrams(custom, 'protein', { protein: 63 }), 63);

// Allergy hard block and preference-aware plan generation.
const eggAvoider = { ...minor, id: 'egg-avoider', allergies: ['鸡蛋'] };
assert.equal(recipeBlockedForMember(tomatoEgg, eggAvoider, INGREDIENTS), true);
assert.throws(() => recipeBlockedForMember(tomatoEgg, { ...adult, allergies: ['未知过敏原'] }, INGREDIENTS), /Unknown allergen/);
const plan = generatePlan({
  id: 'self-check-plan',
  startDate: '2026-08-20',
  days: 1,
  mealsPerDay: 3,
  members: [adult, eggAvoider],
  recipes: RECIPES,
  ingredients: INGREDIENTS,
  portionTemplates: PORTION_TEMPLATES,
});
assert.equal(plan.days[0].meals.length, 3);
assert.equal(plan.recipeCatalogId, RECIPE_CATALOG_ID);
assert.equal(plan.ingredientCatalogId, INGREDIENT_CATALOG_ID);
assert.ok(plan.days[0].meals.every((meal) => meal.recipeId !== 'tomato-egg-stir-fry'));
assert.ok(plan.days[0].meals.every((meal) => Object.keys(meal.servingsByMember).length === 2));
assert.ok(plan.days[0].meals.every((meal) => meal.servingsByMember['egg-avoider'].dailyTargetKcal === null));
assert.throws(() => generatePlan({ members: [{ ...adult, id: 'duplicate' }, { ...eggAvoider, id: 'duplicate' }], days: 1 }), /unique/);
assert.throws(() => calculateEnergyBudget(minor, { bmrKcal: 1800 }), /adult/);

// Replacement and locks preserve the same allergy hard block.
const unlockedReplacement = replacePlanMeal(plan, 0, 0, 'tofu-cabbage-bowl');
assert.equal(unlockedReplacement.days[0].meals[0].recipeId, 'tofu-cabbage-bowl');
assert.throws(() => replacePlanMeal(plan, 0, 0, tomatoEgg.id), /blocked/);
assert.throws(() => replacePlanMeal(plan, 0, 0, 'tofu-cabbage-bowl', {
  members: [{ ...adult, id: 'duplicate' }, { ...eggAvoider, id: 'duplicate' }],
}), /unique/);
const lockedPlan = lockPlanMeal(unlockedReplacement, 0, 0);
assert.throws(() => replacePlanMeal(lockedPlan, 0, 0, 'potato-chicken-stew'), /locked/);
assert.throws(() => replacePlanMeal({ ...plan, ingredientCatalogId: undefined }, 0, 0, 'tofu-cabbage-bowl'), /catalog identities/);
assert.throws(() => replacePlanMeal({ ...plan, recipeCatalogId: 'custom:recipes' }, 0, 0, 'tofu-cabbage-bowl'), /catalog identities/);
assert.throws(() => lockPlanMeal({ ...plan, recipeCatalogId: 'custom:recipes' }, 0, 0), /catalog identities/);

// Shopping quantities use consumption grams, package rounding, and source data.
const shopping = aggregateShoppingList(unlockedReplacement, { ingredients: INGREDIENTS, recipes: RECIPES });
const tofu = shopping.items.find((item) => item.ingredientId === 'tofu');
assert.ok(tofu && tofu.consumptionGrams > 0 && tofu.packageCount >= 1 && tofu.referencePriceRmb > 0);
assert.equal(tofu.sourceMetadata.dataVersion, 'cookbook-seed-1');
assert.throws(() => aggregateShoppingList({ ...unlockedReplacement, recipeCatalogId: 'custom:recipes' }), /catalog identities/);
assert.throws(() => aggregateShoppingList({ ...unlockedReplacement, ingredientCatalogId: undefined }), /catalog identities/);
assert.throws(() => aggregateShoppingList({
  recipeCatalogId: RECIPE_CATALOG_ID,
  ingredientCatalogId: INGREDIENT_CATALOG_ID,
  days: [{ meals: [{ recipeId: 'missing-recipe' }] }],
}), /Unknown recipe/);

// Versioned cooking/feedback records and pending proposals reject future versions.
const record = createCookingRecord({ recipeId: tomatoEgg.id, actualPortionGrams: 210, feedback: { taste: 4, notes: '少放油' } });
const proposal = createRecommendationAdjustmentProposal({ memberId: minor.id, recipeId: tomatoEgg.id, proposedChanges: { portionGrams: 70 }, evidenceRecordIds: [record.id] });
assert.equal(proposal.status, 'pending');
assert.equal(record.actualPortionGrams, 210);
const serialized = serializeVersioned(record);
assert.equal(deserializeVersioned(serialized, 'cooking-record').id, record.id);
assert.equal(deserializeVersioned(JSON.stringify({ ...record, schemaVersion: 2 }), 'cooking-record'), null);

// Safe, injectable localStorage persistence for household templates.
const memoryStorage = {
  values: new Map(),
  setItem(key, value) { this.values.set(key, value); },
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; },
};
assert.equal(saveHouseholdPortionTemplate(memoryStorage, custom), true);
assert.equal(loadHouseholdPortionTemplates(memoryStorage)[0].id, 'custom');
memoryStorage.setItem('future-templates', JSON.stringify({
  schemaVersion: 1,
  type: 'portion-template-collection',
  templates: [{ ...custom, schemaVersion: 2 }],
}));
assert.equal(loadHouseholdPortionTemplates(memoryStorage, 'future-templates'), null);
assert.equal(saveHouseholdPortionTemplate(memoryStorage, custom, 'future-templates'), false);

// Direct browser-script loading exposes the same API without CommonJS.
const source = fs.readFileSync(path.join(__dirname, '../src/index.js'), 'utf8');
const browserContext = vm.createContext({});
new vm.Script(source, { filename: 'src/index.js' }).runInContext(browserContext);
assert.ok(browserContext.CookbookDomain);
assert.equal(typeof browserContext.CookbookDomain.calculateRecipeNutrition, 'function');
assert.deepEqual(Object.keys(browserContext.CookbookDomain).sort(), Object.keys(nodeApi).sort());

console.log('cookbook self-check passed');
