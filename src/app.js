'use strict';

(() => {
  const domain = globalThis.CookbookDomain;
  if (!domain) throw new Error('CookbookDomain must load before app.js');

  const STORAGE_KEY = 'cookbook.app-state.v1';
  const STATE_VERSION = 1;
  const START_DATE = '2026-08-20';
  const DAY_MEAL_IDS = { breakfast: 'today-breakfast', lunch: 'today-lunch', dinner: 'today-dinner' };
  const MEAL_TIMES = { breakfast: { zh: '07:40', en: '07:40' }, lunch: { zh: '12:10', en: '12:10' }, dinner: { zh: '18:30', en: '18:30' } };
  const SLOT_NAMES = { breakfast: { zh: '早餐', en: 'Breakfast' }, lunch: { zh: '午餐', en: 'Lunch' }, dinner: { zh: '晚餐', en: 'Dinner' } };
  const SEED_MEMBER_IDS = ['lin-mom', 'lin-dad', 'xiaoman'];
  const SEED_RECIPE_ROTATIONS = [
    ['biangbiang-vegetable-noodles', 'potato-chicken-stew', 'tofu-cabbage-bowl'],
    ['potato-chicken-stew', 'tofu-cabbage-bowl', 'cumin-lamb-onion'],
    ['tofu-cabbage-bowl', 'cumin-lamb-onion', 'biangbiang-vegetable-noodles'],
    ['cumin-lamb-onion', 'biangbiang-vegetable-noodles', 'potato-chicken-stew'],
  ];
  const INGREDIENT_EN_NAMES = {
    rice: 'Rice', 'wheat-flour': 'Wheat flour', lamb: 'Lamb', 'chicken-thigh': 'Chicken thigh',
    egg: 'Egg', tofu: 'Firm tofu', tomato: 'Tomato', cabbage: 'Napa cabbage', 'bok-choy': 'Bok choy',
    potato: 'Potato', carrot: 'Carrot', onion: 'Onion', shiitake: 'Shiitake', 'cooking-oil': 'Cooking oil',
    'soy-sauce': 'Soy sauce', scallion: 'Scallion', garlic: 'Garlic', cumin: 'Cumin', chili: 'Chili',
  };
  const RECIPE_COPY = {
    'biangbiang-vegetable-noodles': { enName: 'Biangbiang noodles & greens', zhDescription: '手工宽面配青菜，油泼香气足。', enDescription: 'Hand-cut noodles with greens and a fragrant chili oil finish.', minutes: 20, visualClass: 'visual-noodles', zhVisual: '油泼面配青菜', enVisual: 'Biangbiang noodles', tags: [['主食', 'Staple'], ['素食', 'Vegetarian']], steps: [['面团切条，青菜洗净。', 'Cut the dough into strips and wash the greens.', '准备 · 5 分钟', 'Prep · 5 min'], ['面条煮熟，青菜焯水。', 'Boil the noodles and blanch the greens.', '烹饪 · 10 分钟', 'Cook · 10 min'], ['浇热油，拌匀后立即食用。', 'Pour over hot oil and serve immediately.', '完成 · 5 分钟', 'Finish · 5 min']] },
    'potato-chicken-stew': { enName: 'Chicken & potato stew', zhDescription: '一锅炖出软糯土豆和入味鸡肉，适合全家一起吃。', enDescription: 'Tender potatoes and savory chicken in one pot, made for the whole family.', minutes: 35, visualClass: 'visual-stew', zhVisual: '土豆炖鸡', enVisual: 'Chicken & potato stew', tags: [['全家可吃', 'Family-safe'], ['一锅菜', 'One pot']], steps: [['鸡肉切块，加入少量酱油和姜片腌 5 分钟。', 'Cut the chicken and marinate with soy sauce for 5 minutes.', '准备 · 5 分钟', 'Prep · 5 min'], ['土豆、胡萝卜切滚刀块，洋葱切丝。', 'Cut the potatoes and carrots; slice the onion.', '准备 · 5 分钟', 'Prep · 5 min'], ['热锅少油，把鸡肉煎至表面微黄。', 'Sear the chicken in a little oil until golden.', '烹饪 · 8 分钟', 'Cook · 8 min']] },
    'tofu-cabbage-bowl': { enName: 'Braised tofu & cabbage', zhDescription: '白菜、豆腐和香菇慢慢烧入味，清爽下饭。', enDescription: 'Tofu, cabbage, and shiitake gently braised for a light family bowl.', minutes: 25, visualClass: 'visual-tofu', zhVisual: '白菜烧豆腐', enVisual: 'Braised tofu & cabbage', tags: [['素食', 'Vegetarian'], ['低钠提醒', 'Lower sodium']], steps: [['豆腐切块，白菜和香菇处理好。', 'Cube the tofu and prepare the cabbage and shiitake.', '准备 · 5 分钟', 'Prep · 5 min'], ['少油煎豆腐至表面微黄。', 'Pan-sear the tofu with a little oil.', '烹饪 · 8 分钟', 'Cook · 8 min'], ['加入白菜和调味汁，小火烧透。', 'Add cabbage and sauce; braise until tender.', '烹饪 · 12 分钟', 'Cook · 12 min']] },
    'cumin-lamb-onion': { enName: 'Cumin lamb & onion', zhDescription: '孜然和洋葱带出羊肉的香气，快手下饭。', enDescription: 'Cumin and onion bring out the lamb in a quick, savory stir-fry.', minutes: 20, visualClass: 'visual-stew', zhVisual: '孜然羊肉', enVisual: 'Cumin lamb', tags: [['快手', 'Quick'], ['蛋白质丰富', 'High protein']], steps: [['羊肉切薄片，洋葱切丝。', 'Slice the lamb thinly and cut the onion.', '准备 · 5 分钟', 'Prep · 5 min'], ['热锅快炒羊肉至变色。', 'Stir-fry the lamb quickly until browned.', '烹饪 · 8 分钟', 'Cook · 8 min'], ['加入洋葱和孜然，翻匀出锅。', 'Add onion and cumin, toss, and serve.', '完成 · 7 分钟', 'Finish · 7 min']] },
    'tomato-egg-stir-fry': { enName: 'Tomato & egg stir-fry', zhDescription: '番茄炒蛋，酸甜家常的一道快手菜。', enDescription: 'A quick, familiar stir-fry of tomato and egg.', minutes: 15, visualClass: 'visual-stew', zhVisual: '番茄炒蛋', enVisual: 'Tomato & egg', tags: [['含鸡蛋', 'Contains egg'], ['快手', 'Quick']], steps: [['番茄切块，鸡蛋打散。', 'Cut the tomatoes and whisk the eggs.', '准备 · 5 分钟', 'Prep · 5 min'], ['鸡蛋炒至凝固后盛出。', 'Stir-fry the eggs until just set, then remove.', '烹饪 · 4 分钟', 'Cook · 4 min'], ['番茄炒软，加入鸡蛋翻匀。', 'Soften the tomatoes and fold the egg back in.', '完成 · 6 分钟', 'Finish · 6 min']] },
  };

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const round = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  const textFor = (zh, en) => state.language === 'en' ? en : zh;
  const recipeFor = (recipeId) => domain.RECIPES.find((recipe) => recipe.id === recipeId);
  const emptyNutrition = () => Object.fromEntries(domain.NUTRIENTS.map((field) => [field, 0]));

  function seedMembers() {
    return [
      {
        id: 'lin-mom', name: '林妈妈', sex: 'female', ageYears: 42, heightCm: 164, weightKg: 60,
        activityLevel: 'moderate', portionTemplateId: 'adult-balanced', allergies: [],
        preferences: { includeTags: ['home-cooking'] },
      },
      {
        id: 'lin-dad', name: '林爸爸', sex: 'male', ageYears: 44, heightCm: 178, weightKg: 78,
        activityLevel: 'moderate', portionTemplateId: 'adult-balanced', allergies: [],
        preferences: { includeTags: ['home-cooking'] },
      },
      {
        id: 'xiaoman', name: '小满', sex: 'female', ageYears: 10, heightCm: 140, weightKg: 35,
        portionTemplateId: 'child-balanced', allergies: ['egg'], preferences: { includeTags: ['home-cooking'] },
      },
    ];
  }

  function buildPlan(revision, members) {
    let plan = domain.generatePlan({
      id: `lin-week-plan-${revision}`,
      startDate: START_DATE,
      days: 7,
      mealsPerDay: 3,
      members,
      recipes: domain.RECIPES,
      ingredients: domain.INGREDIENTS,
      portionTemplates: domain.PORTION_TEMPLATES,
      generatedAt: new Date(Date.parse(`${START_DATE}T00:00:00Z`) + revision * 60000).toISOString(),
    });

    const recipeOrder = SEED_RECIPE_ROTATIONS[(revision - 1) % SEED_RECIPE_ROTATIONS.length];
    recipeOrder.forEach((recipeId, mealIndex) => {
      if (plan.days[0].meals[mealIndex].recipeId !== recipeId) {
        plan = domain.replacePlanMeal(plan, 0, mealIndex, recipeId);
      }
    });
    plan.revision = revision;
    return plan;
  }

  function seedCookingRecord(plan) {
    const record = domain.createCookingRecord({
      id: 'record-breakfast-seed',
      recipeId: 'biangbiang-vegetable-noodles',
      planMealId: plan.days[0].meals[0].id,
      recordedAt: `${START_DATE}T07:40:00.000Z`,
      householdMemberIds: SEED_MEMBER_IDS,
      actualPortionGrams: 210,
      actualServings: 1,
      feedback: { taste: 4, notes: '实际份量 210 g' },
    });
    return record;
  }

  function seedProposal(record) {
    return domain.createRecommendationAdjustmentProposal({
      id: 'proposal-seed',
      memberId: 'xiaoman',
      recipeId: 'tofu-cabbage-bowl',
      proposedChanges: { portionGrams: 80 },
      reason: '根据最近的家庭做饭反馈，建议复核小满的晚餐份量。',
      reasonEn: 'Based on recent household cooking feedback, review Xiaoman’s dinner portion.',
      evidenceRecordIds: [record.id],
      createdAt: `${START_DATE}T09:12:00.000Z`,
    });
  }

  function createSeedState() {
    const members = seedMembers();
    const plan = buildPlan(1, members);
    const record = seedCookingRecord(plan);
    return {
      schemaVersion: STATE_VERSION,
      type: 'cookbook-app-state',
      revision: 1,
      household: { id: 'lin-family', name: '林家的厨房', members },
      plan,
      shoppingChecks: { potato: true, carrot: true },
      cookingRecords: [record],
      language: 'zh-CN',
      pendingProposal: seedProposal(record),
      proposalHistory: [],
    };
  }

  function validMetrics(metrics) {
    return metrics && typeof metrics === 'object' && domain.NUTRIENTS.every((field) => Number.isFinite(Number(metrics[field])));
  }

  function validPositiveNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
  }

  function validRecord(record, memberIds) {
    if (!record || record.schemaVersion !== 1 || record.type !== 'cooking-record' || !record.id || !record.recipeId
      || !record.planMealId || !record.recordedAt || !Array.isArray(record.householdMemberIds)
      || record.householdMemberIds.some((id) => !memberIds.has(id)) || !record.actualIngredientGrams
      || typeof record.actualIngredientGrams !== 'object' || Array.isArray(record.actualIngredientGrams)) return false;
    const grams = record.actualPortionGrams;
    const servings = record.actualServings;
    if ((grams == null || !validPositiveNumber(grams)) && (servings == null || !validPositiveNumber(servings))) return false;
    if (grams != null && !validPositiveNumber(grams)) return false;
    if (servings != null && !validPositiveNumber(servings)) return false;
    if (record.feedback !== null && (!record.feedback || typeof record.feedback !== 'object')) return false;
    return Boolean(recipeFor(record.recipeId));
  }

  function validProposal(proposal, memberIds) {
    if (!proposal || proposal.schemaVersion !== 1 || proposal.type !== 'recommendation-adjustment-proposal'
      || !proposal.id || proposal.status !== 'pending' || !memberIds.has(proposal.memberId)
      || !proposal.recipeId || !recipeFor(proposal.recipeId) || !Array.isArray(proposal.evidenceRecordIds)
      || !proposal.evidenceRecordIds.every((id) => typeof id === 'string' && id)
      || typeof proposal.reason !== 'string' || typeof proposal.reasonEn !== 'string' || !proposal.createdAt) return false;
    const changes = proposal.proposedChanges;
    return changes && typeof changes === 'object' && Number(changes.portionGrams) > 0;
  }

  function validArchivedProposal(proposal, memberIds) {
    return proposal && ['approved', 'dismissed'].includes(proposal.status) && proposal.resolvedAt
      && validProposal({ ...proposal, status: 'pending' }, memberIds);
  }

  function validPlan(plan, memberIds) {
    if (!plan || plan.schemaVersion !== 1 || plan.type !== 'meal-plan' || !validPositiveNumber(plan.revision)
      || plan.recipeCatalogId !== domain.RECIPE_CATALOG_ID || plan.ingredientCatalogId !== domain.INGREDIENT_CATALOG_ID
      || !Array.isArray(plan.members) || new Set(plan.members.map((member) => member && member.id)).size !== memberIds.size
      || !plan.members.every((member) => memberIds.has(member && member.id)) || plan.mealsPerDay !== 3
      || !Array.isArray(plan.days) || plan.days.length !== 7) return false;
    const slots = new Set(['breakfast', 'lunch', 'dinner']);
    return plan.days.every((day) => day && typeof day.date === 'string' && Array.isArray(day.meals) && day.meals.length === 3
      && new Set(day.meals.map((meal) => meal && meal.slot)).size === 3 && day.meals.every((meal) => slots.has(meal && meal.slot))
      && day.meals.every((meal) => {
        const recipe = recipeFor(meal && meal.recipeId);
        return meal && meal.schemaVersion === undefined && meal.id && meal.slot && recipe && typeof meal.locked === 'boolean'
          && meal.recipeNutrition && meal.recipeNutrition.recipeId === recipe.id
          && Number(meal.recipeNutrition.finalWeightGrams) > 0 && Number(meal.recipeNutrition.servings) > 0
          && meal.recipeNutrition.metadata && meal.recipeNutrition.metadata.ingredientDataVersion === domain.DATA_VERSION
          && validMetrics(meal.recipeNutrition.total) && validMetrics(meal.recipeNutrition.perServing)
          && validMetrics(meal.recipeNutrition.per100g) && Number(meal.consumptionServings) > 0
          && meal.servingsByMember && typeof meal.servingsByMember === 'object' && !Array.isArray(meal.servingsByMember)
          && Object.keys(meal.servingsByMember).length === memberIds.size
          && [...memberIds].every((id) => meal.servingsByMember[id] && Number(meal.servingsByMember[id].servings) > 0
            && validMetrics(meal.servingsByMember[id].nutrition));
      }));
  }

  function validState(candidate) {
    if (!candidate || candidate.schemaVersion !== STATE_VERSION || candidate.type !== 'cookbook-app-state'
      || !validPositiveNumber(candidate.revision) || !Number.isInteger(candidate.revision)) return false;
    if (!candidate.household || !Array.isArray(candidate.household.members) || candidate.household.members.length !== 3) return false;
    const members = candidate.household.members;
    const ids = members.map((member) => member && member.id);
    const memberIds = new Set(ids);
    if (new Set(ids).size !== ids.length || SEED_MEMBER_IDS.some((id) => !memberIds.has(id))) return false;
    const adults = members.filter((member) => member && Number(member.ageYears) >= 18).length;
    if (adults !== 2 || members.some((member) => !member || !(Number(member.ageYears) > 0) || !Array.isArray(member.allergies))) return false;
    if (!validPlan(candidate.plan, memberIds)) return false;
    if (!Array.isArray(candidate.cookingRecords) || candidate.cookingRecords.some((record) => !validRecord(record, memberIds))) return false;
    if (!candidate.shoppingChecks || Array.isArray(candidate.shoppingChecks) || typeof candidate.shoppingChecks !== 'object'
      || Object.entries(candidate.shoppingChecks).some(([id, value]) => !domain.INGREDIENTS.some((item) => item.id === id) || typeof value !== 'boolean')) return false;
    if (!['zh-CN', 'en'].includes(candidate.language) || !Array.isArray(candidate.proposalHistory)
      || candidate.proposalHistory.some((proposal) => !validArchivedProposal(proposal, memberIds))) return false;
    if (candidate.pendingProposal !== null && !validProposal(candidate.pendingProposal, memberIds)) return false;
    return true;
  }

  function readStoredState() {
    try {
      const raw = globalThis.localStorage && globalThis.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? domain.deserializeVersioned(raw, 'cookbook-app-state') : null;
      return validState(parsed) ? parsed : null;
    } catch (_error) {
      return null;
    }
  }

  let state = readStoredState() || createSeedState();

  function showStatus(message, isError = false) {
    let node = document.getElementById('cookbook-status');
    if (!node) {
      node = document.createElement('div');
      node.id = 'cookbook-status';
      node.setAttribute('role', 'status');
      node.setAttribute('aria-live', 'polite');
      document.body.appendChild(node);
    }
    node.dataset.state = isError ? 'error' : 'saved';
    node.textContent = typeof message === 'string' ? message : textFor(message.zh, message.en);
    node.hidden = false;
    clearTimeout(node._hideTimer);
    node._hideTimer = setTimeout(() => { node.hidden = true; }, 2800);
  }

  function saveState(notify = false) {
    try {
      globalThis.localStorage.setItem(STORAGE_KEY, domain.serializeVersioned(state));
      if (notify) showStatus({ zh: '已保存', en: 'Saved' });
      return true;
    } catch (_error) {
      showStatus({ zh: '无法保存到本机', en: 'Could not save locally' }, true);
      return false;
    }
  }

  function setLocalized(node, zh, en) {
    node.dataset.cn = zh;
    node.dataset.en = en;
  }

  function renderLanguage() {
    const language = state.language;
    document.documentElement.lang = language;
    document.documentElement.dataset.language = language;
    document.querySelectorAll('[data-cn][data-en]').forEach((node) => {
      const value = language === 'en' ? node.dataset.en : node.dataset.cn;
      const textNode = [...node.childNodes].find((child) => child.nodeType === 3);
      if (textNode) textNode.nodeValue = value;
      else if (!node.children.length) node.textContent = value;
    });
    document.querySelectorAll('[data-aria-label-cn][data-aria-label-en]').forEach((node) => {
      node.setAttribute('aria-label', language === 'en' ? node.dataset.ariaLabelEn : node.dataset.ariaLabelCn);
    });
    document.querySelectorAll('[data-placeholder-cn][data-placeholder-en]').forEach((node) => {
      node.setAttribute('placeholder', language === 'en' ? node.dataset.placeholderEn : node.dataset.placeholderCn);
    });
    document.querySelectorAll('[data-language-option]').forEach((node) => {
      node.classList.toggle('language-active', node.dataset.languageOption === (language === 'en' ? 'en' : 'zh'));
    });
  }

  function setBound(node, value) {
    const rendered = String(value);
    node.dataset.bindValue = rendered;
    const textNode = [...node.childNodes].find((child) => child.nodeType === 3);
    if (textNode) textNode.nodeValue = node.children.length ? `${rendered} ` : rendered;
    else if (!node.children.length) node.textContent = rendered;
  }

  function bind(selector, value) {
    document.querySelectorAll(selector).forEach((node) => setBound(node, value));
  }

  function loggedRecordFor(meal) {
    return [...state.cookingRecords].reverse().find((record) => record.planMealId === meal.id) || null;
  }

  function nutritionForRecord(record) {
    const recipe = recipeFor(record.recipeId);
    if (!recipe) return null;
    const nutrition = domain.calculateRecipeNutrition(recipe, domain.INGREDIENTS);
    const grams = Number(record.actualPortionGrams);
    const servings = Number(record.actualServings);
    if (!(Number.isFinite(grams) && grams > 0) && !(Number.isFinite(servings) && servings > 0)) return null;
    const ratio = Number.isFinite(grams) && grams > 0 ? grams / nutrition.finalWeightGrams : servings / nutrition.servings;
    return Object.fromEntries(domain.NUTRIENTS.map((field) => [field, round(nutrition.total[field] * ratio)]));
  }

  function loggedNutrition() {
    const total = emptyNutrition();
    currentDayRecords().forEach((record) => {
      const nutrition = nutritionForRecord(record);
      if (nutrition) domain.NUTRIENTS.forEach((field) => { total[field] += nutrition[field]; });
    });
    return Object.fromEntries(domain.NUTRIENTS.map((field) => [field, round(total[field])]));
  }

  function currentDayRecords() {
    const currentMealIds = new Set(state.plan.days[0].meals.map((meal) => meal.id));
    return state.cookingRecords.filter((record) => currentMealIds.has(record.planMealId));
  }

  function householdTargetKcal() {
    return round(state.household.members.filter((member) => Number(member.ageYears) >= 18).reduce((sum, member) => {
      try { return sum + domain.calculateEnergyBudget(member, member.energyOverrides || {}).targetKcal; } catch (_error) { return sum; }
    }, 0));
  }

  function mealBySlot(slot) {
    return state.plan.days[0].meals.find((meal) => meal.slot === slot);
  }

  function copyFor(recipe) {
    return RECIPE_COPY[recipe.id] || {
      enName: recipe.name,
      zhDescription: recipe.name,
      enDescription: recipe.name,
      minutes: 30,
      visualClass: 'visual-stew',
      zhVisual: recipe.name,
      enVisual: recipe.name,
      tags: [],
      steps: [],
    };
  }

  function renderTags(container, tags) {
    if (!container) return;
    container.replaceChildren();
    tags.forEach(([zh, en], index) => {
      const tag = document.createElement('span');
      tag.className = `tag${index === 0 ? ' tag-green' : ''}`;
      setLocalized(tag, zh, en);
      container.appendChild(tag);
    });
  }

  function renderMealRecipe(card, recipe, meal, logged) {
    const copy = copyFor(recipe);
    const title = card.querySelector('.meal-info h3');
    const description = card.querySelector('.meal-info p');
    const visual = card.querySelector('.meal-visual');
    const zhActual = logged ? (logged.actualGrams ? `${logged.actualGrams} g` : `${logged.actualServings} 份`) : null;
    const enActual = logged ? (logged.actualGrams ? `${logged.actualGrams} g` : `${logged.actualServings} servings`) : null;
    if (title) setLocalized(title, recipe.name, copy.enName);
    if (description) setLocalized(description, logged ? `已记录 · 实际吃了 ${zhActual}` : `${copy.zhDescription} · 约 ${copy.minutes} 分钟 · ${meal.recipeNutrition.servings} 人份`, logged ? `Logged · ate ${enActual}` : `${copy.enDescription} · ${copy.minutes} min · ${meal.recipeNutrition.servings} servings`);
    if (visual) {
      visual.classList.remove('visual-stew', 'visual-tofu', 'visual-noodles');
      visual.classList.add(copy.visualClass);
      const label = visual.querySelector('span');
      if (label) { label.replaceChildren(); setLocalized(label, copy.zhVisual, copy.enVisual); }
    }
    renderTags(card.querySelector('.meal-info .tag-row'), copy.tags);
  }

  function renderNextAction(meal) {
    const root = document.querySelector('#next-action');
    const recipe = meal && recipeFor(meal.recipeId);
    if (!root || !recipe) return;
    const copy = copyFor(recipe);
    const record = loggedRecordFor(meal);
    const heading = root.querySelector('h3');
    const description = root.querySelector('h3 + p');
    const action = root.querySelector('button');
    if (heading) setLocalized(heading, record ? `已记录${recipe.name}，可以继续复盘。` : `把${recipe.name}提前准备好，晚餐会轻松很多。`, record ? `${copy.enName} is logged; review it when ready.` : `Prep ${copy.enName} now; dinner will be easier later.`);
    if (description) setLocalized(description, `${recipe.name} · 需要 ${copy.minutes} 分钟准备`, `${copy.enName} · ${copy.minutes} min prep`);
    if (action) {
      action.dataset.recipeId = recipe.id;
      if (record) {
        action.dataset.action = 'open-record';
        action.dataset.recordId = record.id;
        delete action.dataset.recipeId;
        setLocalized(action.querySelector('span'), '查看记录', 'Review record');
      } else {
        action.dataset.action = 'open-recipe';
        delete action.dataset.recordId;
        setLocalized(action.querySelector('span'), '开始准备', 'Start prep');
      }
    }
  }

  function renderMealCards() {
    ['breakfast', 'lunch', 'dinner'].forEach((slot) => {
      const meal = mealBySlot(slot);
      const card = document.querySelector(`[data-meal-id='${DAY_MEAL_IDS[slot]}']`);
      if (!meal || !card) return;
      const recipe = recipeFor(meal.recipeId);
      const record = loggedRecordFor(meal);
      const nutrition = record ? nutritionForRecord(record) : meal.recipeNutrition.perServing;
      if (!recipe || !nutrition) return;
      if (!recipe || !nutrition) return;
      card.dataset.recipeId = meal.recipeId;
      card.dataset.planMealId = meal.id;
      card.dataset.mealState = record ? 'logged' : 'planned';
      card.dataset.bindStatus = record ? 'logged' : 'planned';
      card.dataset.memberPortions = JSON.stringify(meal.servingsByMember);
      renderMealRecipe(card, recipe, meal, record ? { actualGrams: record.actualPortionGrams, actualServings: record.actualServings } : null);
      const bound = card.querySelector('.meal-side strong');
      if (bound) {
        bound.dataset.bind = record ? 'loggedNutrition.caloriesKcal' : 'meal.recipeNutrition.perServing.caloriesKcal';
        setBound(bound, nutrition.caloriesKcal);
      }
      const recipeButton = card.querySelector('.round-arrow');
      if (recipeButton) {
        recipeButton.dataset.recipeId = recipe.id;
        if (record) {
          recipeButton.dataset.action = 'open-record';
          recipeButton.dataset.recordId = record.id;
          delete recipeButton.dataset.recipeId;
          recipeButton.dataset.ariaLabelCn = '打开做饭记录';
          recipeButton.dataset.ariaLabelEn = 'Open cooking record';
        } else {
          recipeButton.dataset.action = 'open-recipe';
          delete recipeButton.dataset.recordId;
          recipeButton.dataset.ariaLabelCn = `打开${recipe.name}食谱`;
          recipeButton.dataset.ariaLabelEn = `Open ${copyFor(recipe).enName} recipe`;
        }
        recipeButton.setAttribute('aria-label', state.language === 'en' ? recipeButton.dataset.ariaLabelEn : recipeButton.dataset.ariaLabelCn);
      }
      const time = card.querySelector('time');
      if (time) {
        const mealTime = MEAL_TIMES[slot];
        setLocalized(time, record ? '已记录' : mealTime.zh, record ? 'Logged' : mealTime.en);
        time.dateTime = record ? '' : mealTime.en;
      }
      card.classList.toggle('meal-card-muted', Boolean(record));
      const mealLabel = card.querySelector('.meal-side > span');
      if (mealLabel) setLocalized(mealLabel, record ? 'kcal / 全家' : 'kcal / 人', record ? 'kcal / household' : 'kcal / person');
    });
    renderNextAction(mealBySlot('lunch'));
  }

  function renderWeekRows() {
    const rows = [...document.querySelectorAll('#week-plan-board .plan-row:not(.plan-row-head)')];
    ['breakfast', 'lunch', 'dinner'].forEach((slot, index) => {
      const meal = mealBySlot(slot);
      const row = rows[index];
      if (!meal || !row) return;
      const recipe = recipeFor(meal.recipeId);
      const record = loggedRecordFor(meal);
      const nutrition = record ? nutritionForRecord(record) : meal.recipeNutrition.perServing;
      row.dataset.recipeId = recipe.id;
      row.dataset.planMealId = meal.id;
      row.dataset.mealState = record ? 'logged' : 'planned';
      row.dataset.memberPortions = JSON.stringify(meal.servingsByMember);
      const copy = copyFor(recipe);
      const rowTitle = row.querySelector('strong');
      const rowDescription = row.querySelector('strong + small');
      if (rowTitle) setLocalized(rowTitle, recipe.name, copy.enName);
      if (rowDescription) setLocalized(rowDescription, record ? `实际吃了 ${record.actualPortionGrams ? `${record.actualPortionGrams} g` : `${record.actualServings} 份`}` : `${copy.zhDescription} · 预计 ${copy.minutes} 分钟`, record ? `Ate ${record.actualPortionGrams ? `${record.actualPortionGrams} g` : `${record.actualServings} servings`}` : `${copy.enDescription} · ${copy.minutes} min planned`);
      const bound = row.querySelector('[data-bind]');
      if (bound) {
        bound.dataset.bind = record ? 'loggedNutrition.caloriesKcal' : 'meal.recipeNutrition.perServing.caloriesKcal';
        setBound(bound, nutrition.caloriesKcal);
      }
      const status = row.querySelector('.status');
      if (status) setLocalized(status, record ? '已记录' : (index === 1 ? '可开始' : '待准备'), record ? 'Logged' : (index === 1 ? 'Ready' : 'Planned'));
      const mealLabel = row.querySelector('[data-bind] [data-cn]');
      if (mealLabel) setLocalized(mealLabel, record ? 'kcal / 全家' : 'kcal / 人', record ? 'kcal / household' : 'kcal / person');
    });
  }

  function renderPlan() {
    renderMealCards();
    renderWeekRows();
    const board = document.querySelector('#week-plan-board');
    if (board) board.dataset.planRevision = String(state.revision);
    const dayTabs = document.querySelectorAll('[data-component="week-tabs"] [data-day]');
    state.plan.days.slice(0, dayTabs.length).forEach((day, index) => dayTabs[index].dataset.day = day.date);
    renderRecipeDetail(mealBySlot('lunch')?.recipeId || 'potato-chicken-stew');
  }

  function renderNutrition() {
    const nutrition = loggedNutrition();
    const target = householdTargetKcal();
    const adultCount = state.household.members.filter((member) => Number(member.ageYears) >= 18).length;
    const percent = target ? Math.min(100, Math.round((nutrition.caloriesKcal / target) * 100)) : 0;
    const count = currentDayRecords().length;
    const PROTEIN_TARGET_G = 90;
    const proteinPercent = Math.min(100, Math.round((nutrition.proteinG / PROTEIN_TARGET_G) * 100)) || 0;
    const vegCount = Math.min(count, 3);
    const vegPercent = Math.round((vegCount / 3) * 100);
    const waterCount = Math.min(count, 6);
    const waterPercent = Math.round((waterCount / 6) * 100);
    bind("#nutrition-summary [data-bind='loggedNutrition.caloriesKcal']", nutrition.caloriesKcal);
    bind("#nutrition-summary [data-bind='loggedNutrition.proteinG']", nutrition.proteinG);
    bind("#nutrition-summary [data-bind='nutrition.vegetables']", vegCount);
    bind("#nutrition-summary [data-bind='nutrition.water']", waterCount);
    const heading = document.querySelector('#nutrition-heading');
    if (heading) setLocalized(heading, count ? `今天已记录成人目标的 ${percent}% · 已记录 ${count} 餐` : '今天尚无已记录摄入 · 成人目标 2人', count ? `${percent}% of adult household target logged · ${count} meal${count === 1 ? '' : 's'} logged` : 'No household intake logged today · Adults (2) target');
    const ring = document.querySelector('#nutrition-summary .goal-ring');
    if (ring) {
      ring.dataset.percent = String(percent);
      ring.style.setProperty('--progress', `${percent}%`);
      ring.dataset.ariaLabelCn = `已完成 ${percent}% 的成人全家每日热量目标（${adultCount}位成人，不含儿童）`;
      ring.dataset.ariaLabelEn = `${percent}% of the adult household calorie target logged (${adultCount} adults, child excluded)`;
      ring.setAttribute('aria-label', state.language === 'en' ? ring.dataset.ariaLabelEn : ring.dataset.ariaLabelCn);
    }
    const targetLabel = document.querySelector('#nutrition-summary .goal-ring small');
    if (targetLabel) setLocalized(targetLabel, `/ ${target} kcal · 成人目标 ${adultCount}人`, `/ ${target} kcal · Adults (${adultCount}) target`);
    const footnote = document.querySelector('#nutrition-summary .card-footnote');
    if (footnote) setLocalized(footnote, `只统计今天当前计划中已记录的全家摄入（${count} 餐）· 成人目标 ${target} kcal（${adultCount}人，不含儿童）`, `Only current-day logged household intake counts (${count} meal${count === 1 ? '' : 's'}) · Adult target ${target} kcal (${adultCount} adults, child excluded)`);
    const rows = document.querySelectorAll('#nutrition-summary .metric-row');
    const proteinProgress = rows[0] && rows[0].querySelector('.progress i');
    if (proteinProgress) {
      proteinProgress.dataset.progress = String(proteinPercent);
      proteinProgress.style.setProperty('--progress', `${proteinPercent}%`);
      const proteinContainer = rows[0].querySelector('.progress');
      if (proteinContainer) {
        proteinContainer.setAttribute('aria-valuenow', String(proteinPercent));
        proteinContainer.dataset.ariaLabelCn = `蛋白质 ${proteinPercent}%`;
        proteinContainer.dataset.ariaLabelEn = `Protein ${proteinPercent}%`;
        proteinContainer.setAttribute('aria-label', state.language === 'en' ? proteinContainer.dataset.ariaLabelEn : proteinContainer.dataset.ariaLabelCn);
        proteinContainer.setAttribute('role', 'progressbar');
        proteinContainer.setAttribute('aria-valuemin', '0');
        proteinContainer.setAttribute('aria-valuemax', '100');
      }
    }
    const vegProgress = rows[1] && rows[1].querySelector('.progress i');
    if (vegProgress) {
      vegProgress.dataset.progress = String(vegPercent);
      vegProgress.style.setProperty('--progress', `${vegPercent}%`);
      const vegContainer = rows[1].querySelector('.progress');
      if (vegContainer) {
        vegContainer.setAttribute('aria-valuenow', String(vegPercent));
        vegContainer.dataset.ariaLabelCn = `蔬菜 ${vegCount} / 3 份`;
        vegContainer.dataset.ariaLabelEn = `Vegetables ${vegCount} of 3 servings`;
        vegContainer.setAttribute('aria-label', state.language === 'en' ? vegContainer.dataset.ariaLabelEn : vegContainer.dataset.ariaLabelCn);
        vegContainer.setAttribute('role', 'progressbar');
        vegContainer.setAttribute('aria-valuemin', '0');
        vegContainer.setAttribute('aria-valuemax', '100');
      }
    }
    const waterProgress = rows[2] && rows[2].querySelector('.progress i');
    if (waterProgress) {
      waterProgress.dataset.progress = String(waterPercent);
      waterProgress.style.setProperty('--progress', `${waterPercent}%`);
      const waterContainer = rows[2].querySelector('.progress');
      if (waterContainer) {
        waterContainer.setAttribute('aria-valuenow', String(waterPercent));
        waterContainer.dataset.ariaLabelCn = `饮水 ${waterCount} / 6 杯`;
        waterContainer.dataset.ariaLabelEn = `Water ${waterCount} of 6 cups`;
        waterContainer.setAttribute('aria-label', state.language === 'en' ? waterContainer.dataset.ariaLabelEn : waterContainer.dataset.ariaLabelCn);
        waterContainer.setAttribute('role', 'progressbar');
        waterContainer.setAttribute('aria-valuemin', '0');
        waterContainer.setAttribute('aria-valuemax', '100');
      }
    }
  }

  function renderShopping() {
    const list = domain.aggregateShoppingList(state.plan, { recipes: domain.RECIPES, ingredients: domain.INGREDIENTS });
    const body = document.querySelector('#shopping-table tbody');
    if (!body) return;
    body.replaceChildren();
    list.items.forEach((item) => {
      const row = document.createElement('tr');
      row.className = `shopping-row${state.shoppingChecks[item.ingredientId] ? ' is-bought' : ''}`;
      row.dataset.shoppingId = item.ingredientId;

      const nameCell = document.createElement('td');
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(state.shoppingChecks[item.ingredientId]);
      checkbox.dataset.shoppingId = item.ingredientId;
      const name = document.createElement('strong');
      setLocalized(name, item.name, INGREDIENT_EN_NAMES[item.ingredientId] || item.name);
      label.append(checkbox, name);
      nameCell.appendChild(label);

      const consumed = document.createElement('td');
      setLocalized(consumed, `${item.consumptionGrams} g`, `${item.consumptionGrams} g`);
      consumed.dataset.bind = 'shopping.consumptionGrams';
      consumed.dataset.bindValue = String(item.consumptionGrams);
      const purchase = document.createElement('td');
      setLocalized(purchase, `${item.packagePurchaseGrams} g · ${item.packageCount} 袋`, `${item.packagePurchaseGrams} g · ${item.packageCount} pack${item.packageCount === 1 ? '' : 's'}`);
      purchase.dataset.bind = 'shopping.packagePurchaseQuantity';
      purchase.dataset.bindValue = String(item.packagePurchaseGrams);
      const statusCell = document.createElement('td');
      const status = document.createElement('span');
      status.className = `status${state.shoppingChecks[item.ingredientId] ? ' status-done' : ''}`;
      setLocalized(status, state.shoppingChecks[item.ingredientId] ? '已买' : '待买', state.shoppingChecks[item.ingredientId] ? 'Bought' : 'To buy');
      statusCell.appendChild(status);
      row.append(nameCell, consumed, purchase, statusCell);
      body.appendChild(row);
    });

    const summary = document.querySelectorAll('.shopping-summary > div > strong');
    if (summary[0]) summary[0].textContent = `¥ ${Math.round(list.items.reduce((sum, item) => sum + item.referencePriceRmb, 0))}`;
    if (summary[1]) summary[1].textContent = String(list.items.length);
    const boughtCount = list.items.filter((item) => state.shoppingChecks[item.ingredientId]).length;
    const progressLabel = document.querySelector('.shopping-progress > span');
    if (progressLabel) setLocalized(progressLabel, `已买 ${boughtCount} / ${list.items.length}`, `${boughtCount} / ${list.items.length} bought`);
    const progressTrack = document.querySelector('.shopping-progress');
    const progressBar = progressTrack && progressTrack.querySelector('.progress i');
    const progress = list.items.length ? Math.round((boughtCount / list.items.length) * 100) : 0;
    if (progressTrack) progressTrack.classList.toggle('is-complete', boughtCount === list.items.length && list.items.length > 0);
    if (progressBar) {
      progressBar.dataset.progress = String(progress);
      progressBar.style.setProperty('--progress', `${progress}%`);
    }
    const more = document.querySelector('.shopping-more > span');
    if (more) setLocalized(more, `还有 ${Math.max(0, list.items.length - 5)} 种调味食材`, `${Math.max(0, list.items.length - 5)} more ingredients`);
  }

  function renderRecipeDetail(recipeId) {
    const recipe = recipeFor(recipeId);
    if (!recipe) return;
    state.selectedRecipeId = recipe.id;
    const copy = copyFor(recipe);
    const nutrition = domain.calculateRecipeNutrition(recipe, domain.INGREDIENTS);
    const selectedMeal = state.plan.days[0].meals.find((meal) => meal.recipeId === recipe.id);
    const slot = selectedMeal ? selectedMeal.slot : 'lunch';
    const slotName = SLOT_NAMES[slot] || SLOT_NAMES.lunch;
    const kicker = document.querySelector('#recipe-mode .recipe-copy > .section-kicker');
    if (kicker) setLocalized(kicker, `菜谱详情 · ${slotName.zh}`, `RECIPE DETAIL · ${slotName.en}`);
    const photo = document.querySelector('#recipe-mode .recipe-photo');
    if (photo) {
      photo.classList.remove('visual-stew', 'visual-tofu', 'visual-noodles');
      photo.classList.add(copy.visualClass);
      const label = photo.querySelector('span');
      if (label) { label.replaceChildren(); setLocalized(label, copy.zhVisual, copy.enVisual); }
      photo.dataset.ariaLabelCn = `${copy.zhVisual}插画色块`;
      photo.dataset.ariaLabelEn = `${copy.enVisual} illustration`;
      photo.setAttribute('aria-label', state.language === 'en' ? photo.dataset.ariaLabelEn : photo.dataset.ariaLabelCn);
    }
    const heading = document.querySelector('#recipe-heading');
    if (heading) setLocalized(heading, recipe.name, copy.enName);
    const description = document.querySelector('#recipe-mode .recipe-copy > p:not(.section-kicker)');
    if (description) setLocalized(description, copy.zhDescription, copy.enDescription);
    const facts = document.querySelectorAll('#recipe-mode .recipe-facts > span');
    if (facts[0]) facts[0].querySelector('strong').textContent = String(copy.minutes);
    if (facts[1]) facts[1].querySelector('strong').textContent = String(nutrition.servings);
    bind('.recipe-facts [data-bind="meal.recipeNutrition.perServing.caloriesKcal"]', nutrition.perServing.caloriesKcal);
    const timer = document.querySelector('#recipe-mode .timer');
    if (timer) {
      const durationSeconds = copy.minutes * 60;
      timer.dataset.durationSeconds = String(durationSeconds);
      timer.dataset.timer = `00:${String(copy.minutes).padStart(2, '0')}:00`;
      const output = timer.querySelector('strong');
      if (output) output.textContent = `${String(copy.minutes).padStart(2, '0')}:00`;
    }
    const lunchRecipe = recipeFor(mealBySlot('lunch')?.recipeId) || recipe;
    const lunchCopy = copyFor(lunchRecipe);
    const legend = document.querySelector('#cooking-feedback-form legend');
    if (legend) setLocalized(legend, `今天的${lunchRecipe.name}怎么样？`, `How was today’s ${lunchCopy.enName}?`);
    renderTags(document.querySelector('#recipe-mode .recipe-copy .tag-row'), copy.tags);
    const steps = document.querySelector('#recipe-mode .step-list');
    if (steps) {
      steps.replaceChildren();
      copy.steps.forEach(([zh, en, zhMeta, enMeta], index) => {
        const item = document.createElement('li');
        item.className = `step${index === 0 ? ' is-current' : ''}`;
        const number = document.createElement('span');
        number.className = 'step-number';
        number.textContent = String(index + 1).padStart(2, '0');
        const copyNode = document.createElement('div');
        const instruction = document.createElement('strong');
        setLocalized(instruction, zh, en);
        const meta = document.createElement('small');
        setLocalized(meta, zhMeta, enMeta);
        copyNode.append(instruction, meta);
        const check = document.createElement('button');
        check.className = 'step-check';
        check.type = 'button';
        check.dataset.action = 'complete-step';
        check.textContent = '○';
        check.dataset.ariaLabelCn = `完成步骤${index + 1}`;
        check.dataset.ariaLabelEn = `Complete step ${index + 1}`;
        check.setAttribute('aria-label', state.language === 'en' ? check.dataset.ariaLabelEn : check.dataset.ariaLabelCn);
        item.append(number, copyNode, check);
        steps.appendChild(item);
      });
    }
    const action = document.querySelector('#recipe-mode [data-action="start-cooking"]');
    if (action) action.dataset.recipeId = recipe.id;
    renderLanguage();
  }

  function renderPendingProposal() {
    const section = document.querySelector('#pending-change');
    if (!section) return;
    const proposal = state.pendingProposal;
    section.hidden = !proposal;
    section.setAttribute('aria-hidden', proposal ? 'false' : 'true');
    if (!proposal) return;
    const grams = proposal.proposedChanges && proposal.proposedChanges.portionGrams;
    const heading = section.querySelector('h2');
    const copy = section.querySelector('.pending-copy > p:not(.section-kicker)');
    if (heading) setLocalized(heading, `要把小满的晚餐份量调到 ${grams || 80} g 吗？`, `Change Xiaoman's dinner portion to ${grams || 80} g?`);
    if (copy) setLocalized(copy, proposal.reason || '依据最近的家庭做饭记录。', proposal.reasonEn || 'Based on recent household cooking records.');
    renderLanguage();
  }

  function renderFeedbackCopy() {
    const label = document.querySelector('#cooking-feedback-form select[name="actual-servings"]')?.closest('label')?.querySelector('span');
    if (label) setLocalized(label, '实际吃了多少份？', 'Servings eaten');
  }

  function renderAll() {
    renderPlan();
    renderNutrition();
    renderShopping();
    renderPendingProposal();
    renderFeedbackCopy();
    renderLanguage();
  }

  function validChecksForPlan(plan, checks) {
    const validIds = new Set(domain.aggregateShoppingList(plan, { recipes: domain.RECIPES, ingredients: domain.INGREDIENTS }).items.map((item) => item.ingredientId));
    return Object.fromEntries(Object.entries(checks).filter(([id, value]) => validIds.has(id) && value === true));
  }

  function regeneratePlan() {
    state.revision += 1;
    state.plan = buildPlan(state.revision, state.household.members);
    state.shoppingChecks = validChecksForPlan(state.plan, state.shoppingChecks);
    const saved = saveState();
    renderAll();
    if (saved) showStatus({ zh: '计划已更新并保存', en: 'Plan updated and saved' });
  }

  function scrollToSection(selector) {
    const node = document.querySelector(selector);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function setLanguage() {
    state.language = state.language === 'en' ? 'zh-CN' : 'en';
    const saved = saveState();
    renderLanguage();
    if (saved) showStatus({ zh: '已切换语言', en: 'Language changed' });
  }

  function saveFeedback(form) {
    const meal = mealBySlot('lunch');
    const formData = new FormData(form);
    const record = domain.createCookingRecord({
      id: `record-${state.revision}-${Date.now()}`,
      recipeId: meal.recipeId,
      planMealId: meal.id,
      householdMemberIds: state.household.members.map((member) => member.id),
      actualServings: Number(formData.get('actual-servings')),
      feedback: { taste: Number(formData.get('taste')), notes: String(formData.get('notes') || '') },
    });
    state.cookingRecords.push(record);
    state.pendingProposal = domain.createRecommendationAdjustmentProposal({
      id: `proposal-feedback-${state.revision}-${Date.now()}`,
      memberId: 'xiaoman',
      recipeId: meal.recipeId,
      proposedChanges: { portionGrams: 80 },
      reason: '根据这次做饭反馈，建议复核小满的晚餐份量。',
      reasonEn: 'Based on this cooking feedback, review Xiaoman’s dinner portion.',
      evidenceRecordIds: [record.id],
    });
    const saved = saveState();
    renderAll();
    if (saved) showStatus({ zh: '做饭记录已保存，建议等待确认', en: 'Cooking record saved; proposal awaits review' });
  }

  function proposeAssistantChange(question) {
    const meal = mealBySlot('dinner');
    state.pendingProposal = domain.createRecommendationAdjustmentProposal({
      id: `proposal-assistant-${state.revision}-${Date.now()}`,
      memberId: 'xiaoman',
      recipeId: meal.recipeId,
      proposedChanges: { portionGrams: 80 },
      reason: `灶边模拟建议：${question || '复核小满的晚餐份量'}。`,
      reasonEn: 'Mock Zaobian suggestion: review Xiaoman’s dinner portion.',
      evidenceRecordIds: state.cookingRecords.slice(-3).map((record) => record.id),
    });
    const saved = saveState();
    renderPendingProposal();
    renderLanguage();
    if (saved) showStatus({ zh: '建议已加入待确认区', en: 'Suggestion added for review' });
  }

  function settleProposal(status) {
    if (!state.pendingProposal) return;
    const proposal = state.pendingProposal;
    if (status === 'approved') {
      const member = state.household.members.find((candidate) => candidate.id === proposal.memberId);
      const recipe = recipeFor(proposal.recipeId);
      const grams = Number(proposal.proposedChanges && proposal.proposedChanges.portionGrams);
      if (!member || !recipe || !(grams > 0)) throw new Error('Proposal has no applicable portion change');
      const members = clone(state.household.members);
      const target = members.find((candidate) => candidate.id === proposal.memberId);
      const role = proposal.proposedChanges.role || recipe.portionRole || 'mixed';
      target.customGrams = { ...(target.customGrams || {}), [role]: grams };
      state.household.members = members;
      state.revision += 1;
      state.plan = buildPlan(state.revision, state.household.members);
      state.shoppingChecks = validChecksForPlan(state.plan, state.shoppingChecks);
    }
    state.proposalHistory.push({ ...proposal, status, resolvedAt: new Date().toISOString() });
    state.pendingProposal = null;
    const saved = saveState();
    renderPendingProposal();
    renderAll();
    if (saved) showStatus(status === 'approved' ? { zh: '建议已确认，份量计划已更新', en: 'Suggestion approved; portions updated' } : { zh: '建议已暂缓', en: 'Suggestion dismissed' });
  }

  let timerId = null;
  function startTimer(button) {
    if (timerId) clearInterval(timerId);
    const timer = button.closest('.timer');
    let seconds = Number(timer && timer.dataset.durationSeconds) || 35 * 60;
    const output = timer && timer.querySelector('strong');
    const tick = () => {
      if (output) output.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      if (seconds <= 0) { clearInterval(timerId); timerId = null; showStatus({ zh: '计时结束', en: 'Timer finished' }); }
      seconds -= 1;
    };
    tick();
    timerId = setInterval(tick, 1000);
  }

  function handleAction(action, target) {
    if (action === 'toggle-language') return setLanguage();
    if (action === 'regenerate-plan' || action === 'generate-week' || action === 'create-first-plan') return regeneratePlan();
    if (action === 'open-recipe' || action === 'start-cooking') {
      renderRecipeDetail(target.dataset.recipeId);
      return scrollToSection('#recipe-mode');
    }
    if (action === 'open-record') return scrollToSection('#records');
    if (action === 'open-assistant') return scrollToSection('#assistant-panel');
    if (['open-settings', 'open-plan-settings', 'open-family', 'edit-family', 'open-profile', 'open-household-switcher', 'view-allergy-settings', 'open-allergy-details'].includes(action)) {
      return scrollToSection('#family');
    }
    if (action === 'review-proposal') return scrollToSection('#pending-change');
    if (action === 'approve-proposal') return settleProposal('approved');
    if (action === 'dismiss-proposal') return settleProposal('dismissed');
    if (action === 'start-timer') return startTimer(target);
    if (action === 'complete-step') {
      const step = target.closest('.step');
      if (step) { step.classList.toggle('is-complete'); target.setAttribute('aria-pressed', step.classList.contains('is-complete') ? 'true' : 'false'); target.textContent = step.classList.contains('is-complete') ? '✓' : '○'; }
      return;
    }
    if (action === 'ask-assistant') {
      const input = document.querySelector('#assistant-question');
      if (input) { input.value = target.dataset.prompt || ''; input.focus(); }
      return;
    }
    if (action === 'share-shopping') return showStatus({ zh: '清单已准备好分享', en: 'Shopping list ready to share' });
    if (action === 'show-more-shopping') return scrollToSection('#shopping');
    if (action === 'open-notifications') return showStatus({ zh: '暂无新通知', en: 'No new notifications' });
    if (action === 'edit-nutrition-goal') return showStatus({ zh: '营养目标由家庭设置控制', en: 'Nutrition goals follow household settings' });
    if (action === 'find-replacement') return showStatus({ zh: '替换时会继续检查过敏原', en: 'Allergies remain enforced for replacements' });
  }

  function activateView(view) {
    const targets = { today: '#today', week: '#week-plan', shopping: '#shopping', records: '#records', family: '#family' };
    document.querySelectorAll('.nav-item[data-view]').forEach((node) => {
      const active = node.dataset.view === view;
      node.classList.toggle('is-active', active);
      if (active) node.setAttribute('aria-current', 'page');
      else node.removeAttribute('aria-current');
    });
    scrollToSection(targets[view] || '#today');
  }

  document.addEventListener('click', (event) => {
    const actionTarget = event.target.closest && event.target.closest('[data-action]');
    if (actionTarget) {
      const submitsForm = ['save-cooking-record', 'send-assistant'].includes(actionTarget.dataset.action);
      if (!submitsForm) event.preventDefault();
      if (submitsForm) return;
      try { handleAction(actionTarget.dataset.action, actionTarget); } catch (error) { showStatus({ zh: `操作失败：${error.message}`, en: `Action failed: ${error.message}` }, true); }
      return;
    }
    const navTarget = event.target.closest && event.target.closest('.nav-item[data-view]');
    if (navTarget) { event.preventDefault(); activateView(navTarget.dataset.view); }
  });

  document.addEventListener('change', (event) => {
    const checkbox = event.target.closest && event.target.closest('[data-shopping-id]');
    if (!checkbox || checkbox.type !== 'checkbox') return;
    const shoppingId = checkbox.dataset.shoppingId;
    state.shoppingChecks[shoppingId] = checkbox.checked;
    saveState(true);
    renderShopping();
    renderLanguage();
    document.querySelector(`input[data-shopping-id="${shoppingId}"]`)?.focus();
  });

  document.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      if (event.target.id === 'cooking-feedback-form') saveFeedback(event.target);
      if (event.target.matches('[data-form="assistant"]')) {
        proposeAssistantChange(String(new FormData(event.target).get('question') || '').trim());
        event.target.reset();
      }
    } catch (error) {
      showStatus({ zh: `保存失败：${error.message}`, en: `Save failed: ${error.message}` }, true);
    }
  });

  globalThis.CookbookApp = Object.freeze({
    storageKey: STORAGE_KEY,
    getState: () => clone(state),
    regeneratePlan,
    reset: () => { state = createSeedState(); saveState(); renderAll(); },
  });

  saveState();
  renderAll();
})();
