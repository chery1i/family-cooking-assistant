'use strict';

/**
 * Dependency-free domain foundation for the family cooking assistant MVP.
 * Nutrition is always calculated from ingredient quantities; recipes contain
 * no manually entered nutrition values.
 */

const SCHEMA_VERSION = 1;
const DATA_VERSION = 'cookbook-seed-1';
const NUTRIENTS = ['caloriesKcal', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'sodiumMg'];
const ALLERGEN_VOCABULARY = Object.freeze([
  'egg', 'milk', 'soy', 'peanut', 'treenut', 'wheat', 'gluten', 'fish', 'shellfish', 'sesame',
]);
const ALLERGEN_ALIASES = Object.freeze({
  egg: ['egg', 'eggs', '鸡蛋', '蛋', '蛋类'],
  milk: ['milk', 'dairy', '乳', '牛奶', '奶'],
  soy: ['soy', 'soya', '大豆', '黄豆', '豆制品'],
  peanut: ['peanut', 'peanuts', '花生'],
  treenut: ['tree nut', 'treenut', '坚果', '树坚果', '杏仁', '核桃'],
  wheat: ['wheat', '小麦', '面粉'],
  gluten: ['gluten', '麸质'],
  fish: ['fish', '鱼'],
  shellfish: ['shellfish', '海鲜', '甲壳类', '虾', '蟹'],
  sesame: ['sesame', '芝麻'],
});
const RECIPE_CATALOG_ID = `${DATA_VERSION}:recipes`;
const INGREDIENT_CATALOG_ID = `${DATA_VERSION}:ingredients`;
const MIN_SAFE_TARGET_KCAL = 1200;

const DATA_SOURCE = {
  version: DATA_VERSION,
  source: 'Curated MVP reference data for Xi’an/home cooking',
};

const ingredient = (id, name, nutritionPer100g, options = {}) => ({
  id,
  name,
  category: options.category || 'food',
  tags: options.tags || [],
  allergens: canonicalAllergens(options.allergens),
  nutritionPer100g,
  packageGrams: options.packageGrams || 500,
  priceRmb: options.priceRmb || 0,
  sourceMetadata: {
    dataVersion: DATA_VERSION,
    nutritionSource: options.nutritionSource || 'MVP reference estimate; replace with verified label data',
    priceSource: options.priceSource || 'MVP household reference estimate',
  },
});

/** Small, editable seed catalog. Values are per 100 g unless stated otherwise. */
const INGREDIENTS = [
  ingredient('rice', '米饭/大米', { caloriesKcal: 360, proteinG: 7.1, carbsG: 79.2, fatG: 0.7, fiberG: 0.4, sodiumMg: 2 }, { category: 'staple', tags: ['staple', 'vegetarian'], packageGrams: 2000, priceRmb: 16 }),
  ingredient('wheat-flour', '小麦面粉', { caloriesKcal: 364, proteinG: 10.3, carbsG: 76.3, fatG: 1.0, fiberG: 2.7, sodiumMg: 2 }, { category: 'staple', tags: ['staple', 'vegetarian'], allergens: ['gluten', 'wheat'], packageGrams: 1000, priceRmb: 8 }),
  ingredient('lamb', '羊肉', { caloriesKcal: 294, proteinG: 24.5, carbsG: 0, fatG: 20.9, fiberG: 0, sodiumMg: 72 }, { category: 'protein', tags: ['protein'], packageGrams: 500, priceRmb: 45 }),
  ingredient('chicken-thigh', '鸡腿肉', { caloriesKcal: 209, proteinG: 18.6, carbsG: 0, fatG: 14.7, fiberG: 0, sodiumMg: 84 }, { category: 'protein', tags: ['protein'], packageGrams: 500, priceRmb: 22 }),
  ingredient('egg', '鸡蛋', { caloriesKcal: 143, proteinG: 12.6, carbsG: 0.7, fatG: 9.5, fiberG: 0, sodiumMg: 142 }, { category: 'protein', tags: ['protein'], allergens: ['egg'], packageGrams: 360, priceRmb: 8 }),
  ingredient('tofu', '北豆腐', { caloriesKcal: 76, proteinG: 8.0, carbsG: 1.9, fatG: 4.8, fiberG: 0.3, sodiumMg: 7 }, { category: 'protein', tags: ['protein', 'vegetarian'], allergens: ['soy'], packageGrams: 400, priceRmb: 5 }),
  ingredient('tomato', '番茄', { caloriesKcal: 18, proteinG: 0.9, carbsG: 3.9, fatG: 0.2, fiberG: 1.2, sodiumMg: 5 }, { category: 'vegetable', tags: ['vegetable', 'vegetarian'], packageGrams: 500, priceRmb: 6 }),
  ingredient('cabbage', '白菜', { caloriesKcal: 13, proteinG: 1.5, carbsG: 2.2, fatG: 0.2, fiberG: 1.0, sodiumMg: 65 }, { category: 'vegetable', tags: ['vegetable', 'vegetarian'], packageGrams: 1000, priceRmb: 7 }),
  ingredient('bok-choy', '小青菜', { caloriesKcal: 13, proteinG: 1.5, carbsG: 2.2, fatG: 0.2, fiberG: 1.0, sodiumMg: 65 }, { category: 'vegetable', tags: ['vegetable', 'vegetarian'], packageGrams: 500, priceRmb: 6 }),
  ingredient('potato', '土豆', { caloriesKcal: 77, proteinG: 2.0, carbsG: 17.5, fatG: 0.1, fiberG: 2.2, sodiumMg: 6 }, { category: 'vegetable', tags: ['vegetable', 'vegetarian'], packageGrams: 1000, priceRmb: 6 }),
  ingredient('carrot', '胡萝卜', { caloriesKcal: 41, proteinG: 0.9, carbsG: 9.6, fatG: 0.2, fiberG: 2.8, sodiumMg: 69 }, { category: 'vegetable', tags: ['vegetable', 'vegetarian'], packageGrams: 500, priceRmb: 5 }),
  ingredient('onion', '洋葱', { caloriesKcal: 40, proteinG: 1.1, carbsG: 9.3, fatG: 0.1, fiberG: 1.7, sodiumMg: 4 }, { category: 'vegetable', tags: ['vegetable', 'vegetarian'], packageGrams: 500, priceRmb: 5 }),
  ingredient('shiitake', '香菇', { caloriesKcal: 34, proteinG: 2.2, carbsG: 6.8, fatG: 0.5, fiberG: 2.5, sodiumMg: 9 }, { category: 'vegetable', tags: ['vegetable', 'vegetarian'], packageGrams: 250, priceRmb: 12 }),
  ingredient('cooking-oil', '食用油', { caloriesKcal: 884, proteinG: 0, carbsG: 0, fatG: 100, fiberG: 0, sodiumMg: 0 }, { category: 'pantry', tags: ['pantry', 'vegetarian'], packageGrams: 900, priceRmb: 18 }),
  ingredient('soy-sauce', '酱油', { caloriesKcal: 53, proteinG: 8.1, carbsG: 4.9, fatG: 0.6, fiberG: 0.8, sodiumMg: 5493 }, { category: 'pantry', tags: ['pantry'], allergens: ['soy', 'wheat'], packageGrams: 500, priceRmb: 8 }),
  ingredient('scallion', '葱', { caloriesKcal: 32, proteinG: 1.8, carbsG: 7.3, fatG: 0.2, fiberG: 2.6, sodiumMg: 16 }, { category: 'flavor', tags: ['flavor', 'vegetarian'], packageGrams: 250, priceRmb: 4 }),
  ingredient('garlic', '蒜', { caloriesKcal: 149, proteinG: 6.4, carbsG: 33.1, fatG: 0.5, fiberG: 2.1, sodiumMg: 17 }, { category: 'flavor', tags: ['flavor', 'vegetarian'], packageGrams: 250, priceRmb: 5 }),
  ingredient('cumin', '孜然', { caloriesKcal: 375, proteinG: 17.8, carbsG: 44.2, fatG: 17.8, fiberG: 10.5, sodiumMg: 168 }, { category: 'flavor', tags: ['flavor', 'vegetarian'], packageGrams: 50, priceRmb: 6 }),
  ingredient('chili', '辣椒粉', { caloriesKcal: 282, proteinG: 13.5, carbsG: 49.7, fatG: 14.3, fiberG: 34.8, sodiumMg: 164 }, { category: 'flavor', tags: ['flavor', 'vegetarian'], packageGrams: 50, priceRmb: 5 }),
];

/** Recipes deliberately contain ingredient quantities and cooking parameters only. */
const RECIPES = [
  {
    id: 'tomato-egg-stir-fry',
    name: '番茄炒蛋',
    cuisine: 'Xi’an home cooking',
    tags: ['xi-an', 'home-cooking', 'quick'],
    portionRole: 'protein',
    ingredients: [
      { ingredientId: 'tomato', grams: 250 },
      { ingredientId: 'egg', grams: 100 },
      { ingredientId: 'cooking-oil', grams: 8 },
      { ingredientId: 'scallion', grams: 15 },
    ],
    cooking: { method: 'stir-fry', yieldGrams: 320, servings: 2 },
  },
  {
    id: 'cumin-lamb-onion',
    name: '孜然羊肉',
    cuisine: 'Xi’an home cooking',
    tags: ['xi-an', 'home-cooking', 'quick'],
    portionRole: 'protein',
    ingredients: [
      { ingredientId: 'lamb', grams: 240 },
      { ingredientId: 'onion', grams: 150 },
      { ingredientId: 'cooking-oil', grams: 10 },
      { ingredientId: 'cumin', grams: 3 },
      { ingredientId: 'chili', grams: 2 },
    ],
    cooking: { method: 'stir-fry', yieldGrams: 360, servings: 2 },
  },
  {
    id: 'biangbiang-vegetable-noodles',
    name: '油泼面配青菜',
    cuisine: 'Xi’an home cooking',
    tags: ['xi-an', 'home-cooking', 'vegetarian', 'staple'],
    portionRole: 'staple',
    ingredients: [
      { ingredientId: 'wheat-flour', grams: 240 },
      { ingredientId: 'bok-choy', grams: 200 },
      { ingredientId: 'cooking-oil', grams: 12 },
      { ingredientId: 'soy-sauce', grams: 20 },
      { ingredientId: 'scallion', grams: 20 },
      { ingredientId: 'garlic', grams: 10 },
    ],
    cooking: { method: 'boil-and-pour', yieldGrams: 480, servings: 2 },
  },
  {
    id: 'potato-chicken-stew',
    name: '土豆炖鸡',
    cuisine: 'Xi’an home cooking',
    tags: ['xi-an', 'home-cooking', 'one-pot'],
    portionRole: 'mixed',
    ingredients: [
      { ingredientId: 'chicken-thigh', grams: 300 },
      { ingredientId: 'potato', grams: 300 },
      { ingredientId: 'carrot', grams: 100 },
      { ingredientId: 'onion', grams: 100 },
      { ingredientId: 'cooking-oil', grams: 10 },
      { ingredientId: 'soy-sauce', grams: 20 },
    ],
    cooking: { method: 'stew', yieldGrams: 700, servings: 3 },
  },
  {
    id: 'tofu-cabbage-bowl',
    name: '白菜烧豆腐',
    cuisine: 'Xi’an home cooking',
    tags: ['xi-an', 'home-cooking', 'vegetarian', 'one-pot'],
    portionRole: 'vegetable',
    ingredients: [
      { ingredientId: 'tofu', grams: 300 },
      { ingredientId: 'cabbage', grams: 250 },
      { ingredientId: 'shiitake', grams: 100 },
      { ingredientId: 'cooking-oil', grams: 8 },
      { ingredientId: 'soy-sauce', grams: 15 },
      { ingredientId: 'garlic', grams: 8 },
    ],
    cooking: { method: 'braise', yieldGrams: 620, servings: 3 },
  },
];

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function number(value, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function positive(value, fallback = 0) {
  const result = number(value, fallback);
  return result > 0 ? result : fallback;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function listCatalog(catalog) {
  return Array.isArray(catalog) ? catalog : Object.values(catalog || {});
}

function findById(catalog, id) {
  return listCatalog(catalog).find((item) => item && item.id === id);
}

function normalizeToken(value) {
  return String(value || '').trim().toLowerCase().replace(/[\s_-]+/g, '').replace(/s$/, '');
}

function canonicalAllergen(value) {
  const token = normalizeToken(value);
  for (const canonical of ALLERGEN_VOCABULARY) {
    if (token === normalizeToken(canonical) || ALLERGEN_ALIASES[canonical].some((alias) => normalizeToken(alias) === token)) return canonical;
  }
  throw new Error(`Unknown allergen token: ${value}`);
}

function canonicalAllergens(values) {
  const list = values == null ? [] : (Array.isArray(values) ? values : [values]);
  return [...new Set(list.map(canonicalAllergen))];
}

function seedCatalog(catalog, seed, label) {
  if (catalog !== seed) throw new Error(`Custom ${label} catalogs are unsupported; use the seed catalog`);
  return seed;
}

function validateMemberAge(member) {
  const rawAge = member && (member.ageYears ?? member.age);
  if (rawAge == null || rawAge === '') return;
  const ageYears = number(rawAge, NaN);
  if (!Number.isFinite(ageYears) || ageYears <= 0) throw new Error('Member age must be positive');
}

function requireAdultAge(profile) {
  const ageYears = number(profile && (profile.ageYears ?? profile.age), NaN);
  if (!Number.isFinite(ageYears) || ageYears < 18) throw new Error('Mifflin-St Jeor energy targets require an adult age of 18 or older');
  return ageYears;
}

function validateMemberIds(members) {
  if (!Array.isArray(members)) throw new Error('members must be an array');
  const seen = new Set();
  for (const member of members) {
    const id = member && String(member.id == null ? '' : member.id).trim();
    if (!id) throw new Error('Every member requires a non-empty id');
    if (seen.has(id)) throw new Error(`Member id must be unique: ${id}`);
    seen.add(id);
    validateMemberAge(member);
  }
}

function tokens(values) {
  return new Set((Array.isArray(values) ? values : []).map(normalizeToken).filter(Boolean));
}

const BMR_METADATA = Object.freeze({
  method: 'Mifflin-St Jeor',
  version: '1990',
  source: 'Mifflin et al., A new predictive equation for resting energy expenditure in healthy individuals, American Journal of Clinical Nutrition (1990)',
});

const ACTIVITY_MULTIPLIERS = Object.freeze({
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  veryActive: 1.725,
  extraActive: 1.9,
});

/** Calculate BMR in kcal/day using the Mifflin-St Jeor equation. */
function calculateBmr(profile) {
  const weightKg = positive(profile && (profile.weightKg ?? profile.weight));
  const heightCm = positive(profile && (profile.heightCm ?? profile.height));
  const ageYears = requireAdultAge(profile);
  const sex = normalizeToken(profile && profile.sex);
  if (!weightKg || !heightCm || !['male', 'm', 'man', 'female', 'f', 'woman'].includes(sex)) {
    throw new Error('BMR requires positive age, heightCm, weightKg, and sex male/female');
  }
  const sexConstant = ['male', 'm', 'man'].includes(sex) ? 5 : -161;
  const bmrKcal = round(10 * weightKg + 6.25 * heightCm - 5 * ageYears + sexConstant);
  return { bmrKcal, valueKcal: bmrKcal, metadata: { ...BMR_METADATA } };
}

/**
 * Resolve the editable daily energy budget. Overrides may provide bmrKcal,
 * activityExpenditureKcal, and calorieDeficitKcal; activity expenditure is
 * the amount above BMR, not the total expenditure.
 */
function calculateEnergyBudget(profile, overrides = {}) {
  requireAdultAge(profile);
  const configured = { ...((profile && profile.energyOverrides) || {}), ...overrides };
  const overrideBmr = positive(configured.bmrKcal ?? configured.bmr);
  const bmrCalculation = overrideBmr ? null : calculateBmr(profile);
  const bmrKcal = overrideBmr || bmrCalculation.bmrKcal;
  const activityLevel = (profile && profile.activityLevel) || 'sedentary';
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.sedentary;
  const overrideActivity = configured.activityExpenditureKcal ?? configured.activityExpenditure;
  if (overrideActivity !== undefined && number(overrideActivity, NaN) < 0) throw new Error('Activity expenditure cannot be negative');
  const activityExpenditureKcal = overrideActivity === undefined
    ? round(bmrKcal * (multiplier - 1))
    : Math.max(0, number(overrideActivity));
  const rawDeficit = configured.calorieDeficitKcal ?? configured.calorieDeficit;
  if (rawDeficit !== undefined && number(rawDeficit, NaN) < 0) throw new Error('Calorie deficit cannot be negative');
  const calorieDeficitKcal = Math.max(0, number(rawDeficit, 0));
  const unroundedTargetKcal = bmrKcal + activityExpenditureKcal - calorieDeficitKcal;
  if (unroundedTargetKcal < MIN_SAFE_TARGET_KCAL) throw new Error(`Calorie target must be at least ${MIN_SAFE_TARGET_KCAL} kcal/day`);
  const targetKcal = round(unroundedTargetKcal);
  if (targetKcal < MIN_SAFE_TARGET_KCAL) throw new Error(`Calorie target must be at least ${MIN_SAFE_TARGET_KCAL} kcal/day`);
  return {
    bmrKcal: round(bmrKcal),
    activityExpenditureKcal: round(activityExpenditureKcal),
    calorieDeficitKcal: round(calorieDeficitKcal),
    targetKcal,
    overrides: {
      bmrKcal: Boolean(overrideBmr),
      activityExpenditureKcal: overrideActivity !== undefined,
      calorieDeficitKcal: configured.calorieDeficitKcal !== undefined || configured.calorieDeficit !== undefined,
    },
    metadata: {
      calculationVersion: 'energy-budget-1',
      bmr: bmrCalculation ? bmrCalculation.metadata : { ...BMR_METADATA, source: 'user override' },
    },
  };
}

/** Calculate recipe nutrition from ingredient data and cooking yield/servings. */
function calculateRecipeNutrition(recipe, ingredients = INGREDIENTS) {
  ingredients = seedCatalog(ingredients, INGREDIENTS, 'ingredient');
  if (!recipe || !Array.isArray(recipe.ingredients) || !recipe.ingredients.length) {
    throw new Error('Recipe requires ingredient quantities');
  }
  const total = Object.fromEntries(NUTRIENTS.map((field) => [field, 0]));
  let inputWeightGrams = 0;
  for (const line of recipe.ingredients) {
    const item = findById(ingredients, line.ingredientId);
    const grams = positive(line.grams);
    if (!item || !grams || !item.nutritionPer100g) throw new Error(`Invalid ingredient line: ${line.ingredientId}`);
    inputWeightGrams += grams;
    for (const field of NUTRIENTS) total[field] += number(item.nutritionPer100g[field]) * grams / 100;
  }
  const cooking = recipe.cooking || {};
  const finalWeightGrams = positive(cooking.yieldGrams, inputWeightGrams);
  const servings = positive(cooking.servings ?? recipe.servings, 1);
  const perServing = Object.fromEntries(NUTRIENTS.map((field) => [field, round(total[field] / servings)]));
  const per100g = Object.fromEntries(NUTRIENTS.map((field) => [field, round(total[field] * 100 / finalWeightGrams)]));
  return {
    recipeId: recipe.id,
    inputWeightGrams: round(inputWeightGrams),
    finalWeightGrams: round(finalWeightGrams),
    servings,
    total: Object.fromEntries(NUTRIENTS.map((field) => [field, round(total[field])])),
    perServing,
    per100g,
    metadata: {
      calculationVersion: 'ingredient-derived-1',
      ingredientDataVersion: DATA_VERSION,
      source: 'calculated from ingredient nutritionPer100g and recipe cooking parameters',
      cookingParameters: clone(cooking),
    },
  };
}

function recipeAllergens(recipe, ingredients = INGREDIENTS) {
  ingredients = seedCatalog(ingredients, INGREDIENTS, 'ingredient');
  const allergens = new Set(canonicalAllergens((recipe && recipe.allergens) || []));
  for (const line of (recipe && recipe.ingredients) || []) {
    const item = findById(ingredients, line.ingredientId);
    for (const allergen of (item && item.allergens) || []) allergens.add(canonicalAllergen(allergen));
  }
  return [...allergens];
}

/** True means this recipe must not be served to this member. */
function recipeBlockedForMember(recipe, member, ingredients = INGREDIENTS) {
  const allergies = new Set(canonicalAllergens(member && member.allergies));
  if (!allergies.size) return false;
  return recipeAllergens(recipe, ingredients).some((allergen) => allergies.has(normalizeToken(allergen)));
}

/** Apply hard allergy blocking and optional tag/ingredient preferences. */
function recipeMatchesMember(recipe, member, ingredients = INGREDIENTS) {
  validateMemberAge(member);
  ingredients = seedCatalog(ingredients, INGREDIENTS, 'ingredient');
  if (recipeBlockedForMember(recipe, member, ingredients)) return false;
  const preferences = (member && member.preferences) || {};
  const recipeTags = tokens([...(recipe.tags || []), ...((recipe.ingredients || []).flatMap((line) => {
    const item = findById(ingredients, line.ingredientId);
    return (item && item.tags) || [];
  }))]);
  const requiredTags = tokens(preferences.includeTags || preferences.requireTags || []);
  const excludedTags = tokens(preferences.excludeTags || preferences.avoidTags || []);
  if ([...requiredTags].some((tag) => !recipeTags.has(tag))) return false;
  if ([...excludedTags].some((tag) => recipeTags.has(tag))) return false;
  const excludedIngredients = new Set((preferences.excludeIngredientIds || preferences.avoidIngredientIds || preferences.excludeIngredients || []).map(String));
  return !(recipe.ingredients || []).some((line) => excludedIngredients.has(String(line.ingredientId)));
}

function filterRecipesForMember(recipes, member, ingredients = INGREDIENTS) {
  recipes = seedCatalog(recipes, RECIPES, 'recipe');
  ingredients = seedCatalog(ingredients, INGREDIENTS, 'ingredient');
  return recipes.filter((recipe) => recipeMatchesMember(recipe, member, ingredients));
}

function createPortionTemplate(input = {}) {
  const gramsByRole = { ...(input.gramsByRole || input.grams || {}) };
  const customGrams = { ...(input.customGrams || {}) };
  for (const value of [...Object.values(gramsByRole), ...Object.values(customGrams)]) {
    if (!Number.isFinite(Number(value)) || Number(value) < 0) throw new Error('Portion grams must be non-negative numbers');
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    type: 'portion-template',
    id: input.id || `portion-${Date.now()}`,
    householdId: input.householdId || null,
    name: input.name || 'Household portion template',
    gramsByRole,
    customGrams,
    metadata: { templateVersion: 'portion-template-1', source: 'household editable model' },
  };
}

function isValidPortionTemplate(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || value.schemaVersion !== SCHEMA_VERSION || value.type !== 'portion-template'
    || !String(value.id || '').trim()) return false;
  for (const grams of [value.gramsByRole, value.customGrams]) {
    if (!grams || typeof grams !== 'object' || Array.isArray(grams)) return false;
    if (Object.values(grams).some((amount) => !Number.isFinite(Number(amount)) || Number(amount) < 0)) return false;
  }
  return true;
}

function validPortionTemplateCollection(value) {
  if (!value || value.type !== 'portion-template-collection' || !Array.isArray(value.templates)) return null;
  if (value.templates.some((template) => !isValidPortionTemplate(template))) return null;
  const ids = value.templates.map((template) => template.id);
  if (new Set(ids).size !== ids.length) return null;
  return value.templates;
}

const PORTION_TEMPLATES = [
  createPortionTemplate({ id: 'adult-balanced', name: '成人均衡', gramsByRole: { protein: 150, staple: 180, vegetable: 220, mixed: 350, soup: 250 } }),
  createPortionTemplate({ id: 'child-balanced', name: '儿童均衡', gramsByRole: { protein: 90, staple: 120, vegetable: 150, mixed: 240, soup: 180 } }),
];

function resolvePortionGrams(template, role, customGrams = {}) {
  const value = customGrams[role] ?? (template && template.customGrams && template.customGrams[role]) ?? (template && template.gramsByRole && template.gramsByRole[role]);
  return Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null;
}

function findPortionTemplate(templates, id) {
  return listCatalog(templates).find((template) => template && template.id === id);
}

function recipeServingGrams(nutrition) {
  return nutrition.finalWeightGrams / nutrition.servings;
}

/** Turn a visual gram template into a member-specific recipe serving. */
function calculateMemberServing(member, recipe, nutrition, options = {}) {
  validateMemberAge(member);
  const templates = options.portionTemplates || PORTION_TEMPLATES;
  const template = member && member.portionTemplate
    ? member.portionTemplate
    : findPortionTemplate(templates, (member && member.portionTemplateId) || options.portionTemplateId);
  const role = recipe.portionRole || 'mixed';
  const desiredGrams = resolvePortionGrams(template, role, (member && (member.customGrams || member.customPortionGrams)) || {}) || recipeServingGrams(nutrition);
  const multiplier = positive(member && member.servingMultiplier, 1);
  const consumptionGrams = desiredGrams * multiplier;
  const servings = consumptionGrams / recipeServingGrams(nutrition);
  const energyOverrides = (member && member.energyOverrides) || {};
  const ageYears = number(member && (member.ageYears ?? member.age), NaN);
  const isMinor = Number.isFinite(ageYears) && ageYears < 18;
  const hasEnergyProfile = member && positive(member.weightKg ?? member.weight) && positive(member.heightCm ?? member.height)
    && positive(member.ageYears ?? member.age) && member.sex;
  const hasBmrOverride = positive(energyOverrides.bmrKcal ?? energyOverrides.bmr);
  const energy = !isMinor && (hasEnergyProfile || hasBmrOverride) ? calculateEnergyBudget(member || {}, energyOverrides) : null;
  const memberServings = round(servings);
  const nutritionForMember = Object.fromEntries(NUTRIENTS.map((field) => [field, round(nutrition.perServing[field] * memberServings)]));
  return {
    memberId: (member && member.id) || null,
    portionTemplateId: (template && template.id) || null,
    role,
    consumptionGrams: round(consumptionGrams),
    servings: memberServings,
    ...nutritionForMember,
    nutrition: nutritionForMember,
    dailyTargetKcal: energy ? energy.targetKcal : null,
  };
}

function datePlus(startDate, offset) {
  const date = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(date.valueOf())) throw new Error('startDate must be YYYY-MM-DD');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function makeMeal(planId, dayIndex, mealIndex, recipe, members, ingredients, portionTemplates) {
  const nutrition = recipe ? calculateRecipeNutrition(recipe, ingredients) : null;
  const servingsByMember = {};
  if (recipe) {
    for (const member of members) {
      servingsByMember[member.id] = calculateMemberServing(member, recipe, nutrition, { portionTemplates });
    }
  }
  const consumptionServings = Object.values(servingsByMember).reduce((sum, value) => sum + value.servings, 0);
  return {
    id: `${planId}-d${dayIndex + 1}-m${mealIndex + 1}`,
    slot: ['breakfast', 'lunch', 'dinner'][mealIndex] || `meal-${mealIndex + 1}`,
    recipeId: recipe ? recipe.id : null,
    recipeNutrition: nutrition,
    servingsByMember,
    consumptionServings: round(consumptionServings || (recipe ? nutrition.servings : 0)),
    locked: false,
  };
}

/** Generate a deterministic rotating plan from recipes compatible with every member. */
function generatePlan(options = {}) {
  const members = options.members || [];
  validateMemberIds(members);
  const recipes = options.recipes === undefined ? RECIPES : seedCatalog(options.recipes, RECIPES, 'recipe');
  const ingredients = options.ingredients === undefined ? INGREDIENTS : seedCatalog(options.ingredients, INGREDIENTS, 'ingredient');
  const portionTemplates = options.portionTemplates || PORTION_TEMPLATES;
  const daysCount = Math.max(1, Math.floor(number(options.days, 7)));
  const mealsPerDay = Math.max(1, Math.floor(number(options.mealsPerDay, 3)));
  const startDate = options.startDate || new Date().toISOString().slice(0, 10);
  const compatible = recipes.filter((recipe) => members.every((member) => recipeMatchesMember(recipe, member, ingredients)));
  const id = options.id || `plan-${Date.now()}`;
  const plan = {
    schemaVersion: SCHEMA_VERSION,
    type: 'meal-plan',
    id,
    startDate,
    mealsPerDay,
    generatedAt: options.generatedAt || new Date().toISOString(),
    members: clone(members),
    recipeCatalogId: RECIPE_CATALOG_ID,
    ingredientCatalogId: INGREDIENT_CATALOG_ID,
    portionTemplates: clone(listCatalog(portionTemplates)),
    days: [],
    metadata: {
      planVersion: 'meal-plan-1',
      source: 'deterministic compatible-recipe rotation',
      compatibleRecipeIds: compatible.map((recipe) => recipe.id),
    },
  };
  for (let dayIndex = 0; dayIndex < daysCount; dayIndex += 1) {
    const day = { date: datePlus(startDate, dayIndex), meals: [] };
    for (let mealIndex = 0; mealIndex < mealsPerDay; mealIndex += 1) {
      const recipe = compatible.length ? compatible[(dayIndex * mealsPerDay + mealIndex) % compatible.length] : null;
      day.meals.push(makeMeal(id, dayIndex, mealIndex, recipe, members, ingredients, portionTemplates));
    }
    plan.days.push(day);
  }
  return plan;
}

function planMealAt(plan, dayIndex, mealIndex) {
  const day = plan && plan.days && plan.days[dayIndex];
  const meal = day && day.meals && day.meals[mealIndex];
  if (!meal) throw new Error('Plan meal does not exist');
  return meal;
}

function requireSeedPlanCatalog(plan) {
  if (!plan || plan.recipeCatalogId !== RECIPE_CATALOG_ID || plan.ingredientCatalogId !== INGREDIENT_CATALOG_ID) {
    throw new Error('Plan requires exact seed recipe and ingredient catalog identities');
  }
}

/** Lock or unlock one meal. Locked meals are protected from ordinary replacement. */
function lockPlanMeal(plan, dayIndex, mealIndex, locked = true) {
  requireSeedPlanCatalog(plan);
  const next = clone(plan);
  planMealAt(next, dayIndex, mealIndex).locked = Boolean(locked);
  return next;
}

/** Replace one unlocked meal with a compatible recipe; pass force to replace a lock. */
function replacePlanMeal(plan, dayIndex, mealIndex, recipeId, options = {}) {
  requireSeedPlanCatalog(plan);
  const next = clone(plan);
  const current = planMealAt(next, dayIndex, mealIndex);
  if (current.locked && !options.force) throw new Error('Cannot replace a locked meal without force=true');
  const recipes = options.recipes === undefined ? RECIPES : seedCatalog(options.recipes, RECIPES, 'recipe');
  const recipe = findById(recipes, recipeId);
  if (!recipe) throw new Error(`Unknown recipe: ${recipeId}`);
  const ingredients = options.ingredients === undefined ? INGREDIENTS : seedCatalog(options.ingredients, INGREDIENTS, 'ingredient');
  const members = options.members || next.members || [];
  validateMemberIds(members);
  if (!members.every((member) => recipeMatchesMember(recipe, member, ingredients))) {
    throw new Error('Replacement recipe is blocked by an allergy or preference');
  }
  const meal = makeMeal(next.id, dayIndex, mealIndex, recipe, members, ingredients, options.portionTemplates || next.portionTemplates || PORTION_TEMPLATES);
  meal.id = current.id;
  meal.slot = current.slot;
  meal.locked = current.locked;
  next.days[dayIndex].meals[mealIndex] = meal;
  return next;
}

/** Aggregate plan consumption into package-aware shopping items. */
function aggregateShoppingList(plan, options = {}) {
  requireSeedPlanCatalog(plan);
  const recipes = options.recipes === undefined ? RECIPES : seedCatalog(options.recipes, RECIPES, 'recipe');
  const ingredients = options.ingredients === undefined ? INGREDIENTS : seedCatalog(options.ingredients, INGREDIENTS, 'ingredient');
  const totals = new Map();
  for (const day of (plan && plan.days) || []) {
    for (const meal of day.meals || []) {
      const recipe = findById(recipes, meal.recipeId);
      if (meal.recipeId !== null && meal.recipeId !== undefined && !recipe) throw new Error(`Unknown recipe in plan: ${meal.recipeId}`);
      if (!recipe) continue;
      const nutrition = calculateRecipeNutrition(recipe, ingredients);
      const servingCount = positive(meal.consumptionServings, Object.values(meal.servingsByMember || {}).reduce((sum, value) => sum + number(value.servings ?? value), 0)) || nutrition.servings;
      for (const line of recipe.ingredients) {
        const grams = line.grams * servingCount / nutrition.servings;
        totals.set(line.ingredientId, (totals.get(line.ingredientId) || 0) + grams);
      }
    }
  }
  const items = [...totals.entries()].map(([ingredientId, grams]) => {
    const item = findById(ingredients, ingredientId);
    if (!item) throw new Error(`Unknown shopping ingredient: ${ingredientId}`);
    const consumptionGrams = round(grams);
    const packageSizeGrams = positive(item.packageGrams, consumptionGrams);
    const packageCount = Math.ceil(consumptionGrams / packageSizeGrams);
    return {
      ingredientId,
      name: item.name,
      unit: 'g',
      consumptionGrams,
      consumptionQuantity: { grams: consumptionGrams },
      packageSizeGrams,
      packageCount,
      packagePurchaseGrams: round(packageCount * packageSizeGrams),
      packagePurchaseQuantity: { packages: packageCount, grams: round(packageCount * packageSizeGrams) },
      referencePriceRmb: round(packageCount * number(item.priceRmb)),
      sourceMetadata: { ...item.sourceMetadata, dataVersion: DATA_VERSION },
    };
  }).sort((a, b) => a.ingredientId.localeCompare(b.ingredientId));
  return {
    items,
    metadata: { shoppingListVersion: 'shopping-list-1', source: 'aggregated recipe ingredient quantities', dataVersion: DATA_VERSION },
  };
}

function recordId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Create a versioned cooking log, including optional human feedback. */
function createCookingRecord(input = {}) {
  if (!input.recipeId) throw new Error('Cooking record requires recipeId');
  const actualPortionGrams = input.actualPortionGrams == null ? null : number(input.actualPortionGrams, NaN);
  const actualServings = input.actualServings == null ? null : number(input.actualServings, NaN);
  if (actualPortionGrams !== null && !(actualPortionGrams > 0)) throw new Error('actualPortionGrams must be positive when provided');
  if (actualServings !== null && !(actualServings > 0)) throw new Error('actualServings must be positive when provided');
  return {
    schemaVersion: SCHEMA_VERSION,
    type: 'cooking-record',
    id: input.id || recordId('cook'),
    recipeId: input.recipeId,
    planMealId: input.planMealId || null,
    recordedAt: input.recordedAt || new Date().toISOString(),
    householdMemberIds: [...(input.householdMemberIds || [])],
    actualIngredientGrams: clone(input.actualIngredientGrams || {}),
    actualPortionGrams,
    actualServings,
    feedback: input.feedback ? clone(input.feedback) : null,
    metadata: { recordVersion: 'cooking-record-1', source: 'household cooking log' },
  };
}

/** Create a pending, reviewable recommendation adjustment proposal. */
function createRecommendationAdjustmentProposal(input = {}) {
  if (!input.memberId) throw new Error('Adjustment proposal requires memberId');
  return {
    schemaVersion: SCHEMA_VERSION,
    type: 'recommendation-adjustment-proposal',
    id: input.id || recordId('proposal'),
    memberId: input.memberId,
    recipeId: input.recipeId || null,
    status: 'pending',
    proposedChanges: clone(input.proposedChanges || {}),
    reason: input.reason || '',
    reasonEn: input.reasonEn || input.reason || '',
    evidenceRecordIds: [...(input.evidenceRecordIds || [])],
    createdAt: input.createdAt || new Date().toISOString(),
    metadata: { proposalVersion: 'recommendation-adjustment-1', source: 'pending household feedback review' },
  };
}

/** JSON serialization that rejects unknown schema versions instead of guessing. */
function serializeVersioned(value) {
  if (!value || typeof value !== 'object' || value.schemaVersion !== SCHEMA_VERSION) throw new Error('Value has an unsupported schemaVersion');
  return JSON.stringify(value);
}

/** Return null for malformed, wrong-type, or future-version records. */
function deserializeVersioned(raw, expectedType = null) {
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.schemaVersion !== SCHEMA_VERSION) return null;
    if (expectedType && value.type !== expectedType) return null;
    return value;
  } catch (_error) {
    return null;
  }
}

function storageOrNull(storage) {
  if (storage) return storage;
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
  } catch (_error) {
    return null;
  }
}

/** localStorage-safe persistence; storage is injectable for Node/tests. */
function saveVersioned(storage, key, value) {
  try {
    const target = storageOrNull(storage);
    if (!target || !target.setItem) return false;
    target.setItem(key, serializeVersioned(value));
    return true;
  } catch (_error) {
    return false;
  }
}

function loadVersioned(storage, key, expectedType = null) {
  try {
    const target = storageOrNull(storage);
    if (!target || !target.getItem) return null;
    return deserializeVersioned(target.getItem(key), expectedType);
  } catch (_error) {
    return null;
  }
}

/** Upsert a household template in one version-safe localStorage collection. */
function saveHouseholdPortionTemplate(storage, template, key = 'cookbook.portion-templates') {
  try {
    const target = storageOrNull(storage);
    if (!target || !target.getItem || !target.setItem) return false;
    const normalized = template && template.type === 'portion-template' ? clone(template) : createPortionTemplate(template);
    if (!isValidPortionTemplate(normalized)) return false;
    const raw = target.getItem(key);
    let templates = [];
    if (raw !== null && raw !== undefined) {
      const existing = deserializeVersioned(raw, 'portion-template-collection');
      const validTemplates = validPortionTemplateCollection(existing);
      if (!validTemplates) return false;
      templates = clone(validTemplates);
    }
    const index = templates.findIndex((item) => item.id === normalized.id);
    if (index >= 0) templates[index] = normalized;
    else templates.push(normalized);
    return saveVersioned(target, key, {
      schemaVersion: SCHEMA_VERSION,
      type: 'portion-template-collection',
      templates,
      metadata: { collectionVersion: 'portion-template-collection-1' },
    });
  } catch (_error) {
    return false;
  }
}

function loadHouseholdPortionTemplates(storage, key = 'cookbook.portion-templates') {
  try {
    const target = storageOrNull(storage);
    if (!target || !target.getItem) return [];
    const raw = target.getItem(key);
    if (raw === null || raw === undefined) return [];
    const value = deserializeVersioned(raw, 'portion-template-collection');
    const templates = validPortionTemplateCollection(value);
    return templates ? clone(templates) : null;
  } catch (_error) {
    return null;
  }
}

const API = {
  SCHEMA_VERSION,
  DATA_VERSION,
  DATA_SOURCE,
  NUTRIENTS,
  ALLERGEN_VOCABULARY,
  RECIPE_CATALOG_ID,
  INGREDIENT_CATALOG_ID,
  MIN_SAFE_TARGET_KCAL,
  BMR_METADATA,
  ACTIVITY_MULTIPLIERS,
  INGREDIENTS,
  RECIPES,
  PORTION_TEMPLATES,
  calculateBmr,
  calculateEnergyBudget,
  calculateRecipeNutrition,
  canonicalAllergen,
  canonicalAllergens,
  recipeAllergens,
  recipeBlockedForMember,
  recipeMatchesMember,
  filterRecipesForMember,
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
  saveVersioned,
  loadVersioned,
  saveHouseholdPortionTemplate,
  loadHouseholdPortionTemplates,
};

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof globalThis !== 'undefined') globalThis.CookbookDomain = API;
