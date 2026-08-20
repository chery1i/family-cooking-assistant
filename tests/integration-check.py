from playwright.sync_api import sync_playwright


URL = "http://127.0.0.1:4173/index.html"
STORAGE_KEY = "cookbook.app-state.v1"


def state(page):
    return page.evaluate("() => window.CookbookApp.getState()")


def summary_calories(page):
    return float(page.locator("#nutrition-summary [data-bind='loggedNutrition.caloriesKcal']").first.get_attribute("data-bind-value"))


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1280, "height": 900})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    page.goto(URL)
    page.wait_for_load_state("networkidle")
    assert page.evaluate("() => typeof window.CookbookDomain.calculateRecipeNutrition") == "function"
    assert page.evaluate("() => window.CookbookDomain.RECIPES.length > 0 && window.CookbookDomain.INGREDIENTS.length > 0")

    zh_title = page.locator("#page-title").inner_text()
    page.locator("[data-action='toggle-language']").click()
    assert page.locator("html").get_attribute("lang") == "en"
    assert page.locator("#page-title").inner_text() != zh_title
    page.locator("[data-action='toggle-language']").click()
    assert page.locator("html").get_attribute("lang") == "zh-CN"

    initial = state(page)
    seed_calories = summary_calories(page)
    assert "全家" in page.locator(".meal-card[data-meal-id='today-breakfast'] .meal-side > span").inner_text()
    assert "人" in page.locator(".meal-card[data-meal-id='today-lunch'] .meal-side > span").inner_text()
    assert "成人" in page.locator("#nutrition-summary .goal-ring small").inner_text()
    assert "Adults" in page.evaluate("() => document.querySelector('#nutrition-summary .goal-ring small').dataset.en")
    assert "成人" in page.evaluate("() => document.querySelector('#nutrition-heading').dataset.cn")
    assert "成人" in page.evaluate("() => document.querySelector('#nutrition-summary .goal-ring').getAttribute('aria-label')")
    assert "adult" in page.evaluate("() => document.querySelector('#nutrition-summary .goal-ring').dataset.ariaLabelEn.toLowerCase()")
    assert "成人" in page.locator("#nutrition-summary .card-footnote").inner_text()
    assert "1,800" not in page.locator("#nutrition-heading").inner_text()
    stale = state(page)
    stale_record = dict(stale["cookingRecords"][0])
    stale_record.update({"id": "stale-record", "planMealId": "old-plan-meal", "actualPortionGrams": 999})
    stale["cookingRecords"].append(stale_record)
    page.evaluate("({key, value}) => localStorage.setItem(key, JSON.stringify(value))", {"key": STORAGE_KEY, "value": stale})
    page.reload()
    page.wait_for_load_state("networkidle")
    assert abs(summary_calories(page) - seed_calories) < 0.01

    before = state(page)
    before_recipe_ids = [meal["recipeId"] for meal in before["plan"]["days"][0]["meals"]]
    page.locator("[data-action='regenerate-plan']").click()
    page.wait_for_timeout(50)
    regenerated = state(page)
    after_recipe_ids = [meal["recipeId"] for meal in regenerated["plan"]["days"][0]["meals"]]
    assert regenerated["revision"] == before["revision"] + 1
    assert regenerated["plan"]["id"] != before["plan"]["id"]
    assert after_recipe_ids != before_recipe_ids
    new_shopping_ids = page.evaluate("() => window.CookbookDomain.aggregateShoppingList(window.CookbookApp.getState().plan, { recipes: window.CookbookDomain.RECIPES, ingredients: window.CookbookDomain.INGREDIENTS }).items.map(item => item.ingredientId)")
    for ingredient_id, checked in before["shoppingChecks"].items():
        if ingredient_id in new_shopping_ids:
            assert regenerated["shoppingChecks"].get(ingredient_id) == checked
    page.reload()
    page.wait_for_load_state("networkidle")
    persisted_plan = state(page)
    assert persisted_plan["revision"] == regenerated["revision"]
    assert persisted_plan["plan"]["id"] == regenerated["plan"]["id"]
    assert summary_calories(page) == 0
    # Nutrition card dynamic: after regeneration with 0 records, vegetable/water show 0/3 and 0/6 with 0% progress
    veg_text_0 = page.locator("#nutrition-summary .metric-row").nth(1).inner_text()
    water_text_0 = page.locator("#nutrition-summary .metric-row").nth(2).inner_text()
    assert "0" in veg_text_0 and "/ 3" in veg_text_0
    assert "0" in water_text_0 and "/ 6" in water_text_0
    assert page.locator("#nutrition-summary .metric-row").nth(1).locator(".progress i").get_attribute("data-progress") == "0"
    assert page.locator("#nutrition-summary .metric-row").nth(2).locator(".progress i").get_attribute("data-progress") == "0"
    assert page.locator("#nutrition-summary .metric-row").nth(0).locator(".progress i").get_attribute("data-progress") == "0"
    assert "0 / 3" in page.evaluate("() => document.querySelector('#nutrition-summary .metric-row:nth-child(2) strong').innerText") or "0" in veg_text_0
    assert "成人" in page.evaluate("() => document.querySelector('#nutrition-summary .goal-ring').getAttribute('aria-label')")
    assert "adult" in page.evaluate("() => document.querySelector('#nutrition-summary .goal-ring').dataset.ariaLabelEn.toLowerCase()")
    assert page.evaluate("() => document.querySelector('#nutrition-summary .goal-ring').dataset.percent") == "0"

    # Recipe detail is coherent when selecting a non-chicken recipe.
    selected_recipe_id = state(page)["plan"]["days"][0]["meals"][2]["recipeId"]
    page.locator("[data-meal-id='today-dinner'] .round-arrow").click()
    selected_recipe_name = page.evaluate("recipeId => window.CookbookDomain.RECIPES.find(recipe => recipe.id === recipeId).name", selected_recipe_id)
    assert page.locator("#recipe-heading").inner_text() == selected_recipe_name
    detail_text = page.locator("#recipe-mode").inner_text().lower()
    assert "chicken" not in detail_text and "鸡肉" not in detail_text
    assert page.locator("#recipe-mode .timer strong").inner_text() != "35:00"
    assert "晚餐" in page.locator("#recipe-mode .section-kicker").first.inner_text()

    # Shopping state updates its label/progress and survives reload.
    checkbox = page.locator("input[data-shopping-id]:not(:checked)").first
    shopping_id = checkbox.get_attribute("data-shopping-id")
    checkbox = page.locator(f"input[data-shopping-id='{shopping_id}']")
    progress_before = page.locator(".shopping-progress .progress i").get_attribute("data-progress")
    checkbox.check()
    page.wait_for_timeout(20)
    assert state(page)["shoppingChecks"][shopping_id] is True
    assert page.evaluate("() => document.activeElement?.dataset.shoppingId") == shopping_id
    assert page.locator(".shopping-progress > span").inner_text().startswith("已买")
    assert page.locator(".shopping-progress .progress i").get_attribute("data-progress") != progress_before
    page.reload()
    page.wait_for_load_state("networkidle")
    assert page.locator(f"input[data-shopping-id='{shopping_id}']").is_checked()

    # Feedback uses an eaten amount and leaves a reviewable proposal.
    records_before = state(page)["cookingRecords"]
    lunch_recipe_id = state(page)["plan"]["days"][0]["meals"][1]["recipeId"]
    lunch_recipe_name = page.evaluate("recipeId => window.CookbookDomain.RECIPES.find(recipe => recipe.id === recipeId).name", lunch_recipe_id)
    assert "实际吃了多少份" in page.locator("#cooking-feedback-form select[name='actual-servings']").locator("xpath=..").inner_text()
    page.locator("#cooking-feedback-form select[name='actual-servings']").select_option("3")
    page.locator("#cooking-feedback-form input[name='notes']").fill("integration feedback")
    page.locator("#cooking-feedback-form").locator("button[type='submit']").click()
    page.wait_for_timeout(50)
    feedback_state = state(page)
    assert len(feedback_state["cookingRecords"]) == len(records_before) + 1
    assert feedback_state["cookingRecords"][-1]["feedback"]["notes"] == "integration feedback"
    assert feedback_state["cookingRecords"][-1]["actualServings"] == 3
    assert feedback_state["cookingRecords"][-1]["actualPortionGrams"] is None
    assert feedback_state["pendingProposal"]["status"] == "pending"
    assert feedback_state["pendingProposal"]["evidenceRecordIds"][-1] == feedback_state["cookingRecords"][-1]["id"]
    assert lunch_recipe_name in page.locator("#cooking-feedback-form legend").inner_text()
    # Nutrition card after 1 logged meal: vegetable 1/3 and water 1/6, protein progress not 0
    veg_text_1 = page.locator("#nutrition-summary .metric-row").nth(1).inner_text()
    water_text_1 = page.locator("#nutrition-summary .metric-row").nth(2).inner_text()
    assert "1" in veg_text_1 and "/ 3" in veg_text_1
    assert "1" in water_text_1 and "/ 6" in water_text_1
    assert page.locator("#nutrition-summary .metric-row").nth(1).locator(".progress i").get_attribute("data-progress") != "0"
    assert page.locator("#nutrition-summary .metric-row").nth(0).locator(".progress i").get_attribute("data-progress") != "0"
    # English dynamic servings contain correct unit (servings not 份)
    page.locator("[data-action='toggle-language']").click()
    assert page.locator("html").get_attribute("lang") == "en"
    lunch_detail_en = page.locator("[data-meal-id='today-lunch'] .meal-info p").inner_text()
    assert "servings" in lunch_detail_en.lower()
    assert "份" not in lunch_detail_en
    week_lunch_desc_en = page.locator("#week-plan-board .plan-row").nth(1).inner_text()
    assert "份" not in week_lunch_desc_en
    page.locator("[data-action='toggle-language']").click()
    assert page.locator("html").get_attribute("lang") == "zh-CN"

    # Mock AI creates only a pending proposal; it does not mutate the plan or records.
    plan_before_ai = page.evaluate("() => JSON.stringify(window.CookbookApp.getState().plan)")
    records_before_ai = len(state(page)["cookingRecords"])
    page.locator("#assistant-question").fill("请把晚餐份量调小一点")
    page.locator("[data-form='assistant'] button[type='submit']").click()
    page.wait_for_timeout(50)
    ai_state = state(page)
    assert ai_state["pendingProposal"]["status"] == "pending"
    assert len(ai_state["cookingRecords"]) == records_before_ai
    assert page.evaluate("() => JSON.stringify(window.CookbookApp.getState().plan)") == plan_before_ai
    page.locator("[data-action='toggle-language']").click()
    assert page.locator("html").get_attribute("lang") == "en"
    pending_reason = page.locator("#pending-change .pending-copy > p:not(.section-kicker)").inner_text()
    assert "份" not in pending_reason
    assert "根据" not in pending_reason
    assert "鸡肉" not in page.locator("#recipe-mode").inner_text()
    page.locator("[data-action='toggle-language']").click()

    # Approval applies the proposed role grams, rebuilds through the domain, archives, and persists.
    page.evaluate("() => window.CookbookApp.reset()")
    page.wait_for_timeout(30)
    approval_before = state(page)
    page.locator("[data-action='approve-proposal']").click()
    page.wait_for_timeout(50)
    approved = state(page)
    assert approved["pendingProposal"] is None
    assert approved["proposalHistory"][-1]["status"] == "approved"
    assert approved["household"]["members"][-1]["customGrams"]["vegetable"] == 80
    tofu_meals = [meal for day in approved["plan"]["days"] for meal in day["meals"] if meal["recipeId"] == "tofu-cabbage-bowl"]
    assert tofu_meals and tofu_meals[0]["servingsByMember"]["xiaoman"]["consumptionGrams"] == 80
    assert approved["plan"]["id"] != approval_before["plan"]["id"]
    page.reload()
    page.wait_for_load_state("networkidle")
    approved_persisted = state(page)
    assert approved_persisted["proposalHistory"][-1]["status"] == "approved"
    assert approved_persisted["household"]["members"][-1]["customGrams"]["vegetable"] == 80

    # Dismissal archives only; household and plan remain byte-for-byte unchanged.
    page.evaluate("() => window.CookbookApp.reset()")
    page.wait_for_timeout(30)
    dismiss_before = state(page)
    page.locator("[data-action='dismiss-proposal']").click()
    page.wait_for_timeout(50)
    dismissed = state(page)
    assert dismissed["pendingProposal"] is None
    assert dismissed["proposalHistory"][-1]["status"] == "dismissed"
    assert dismissed["household"] == dismiss_before["household"]
    assert dismissed["plan"] == dismiss_before["plan"]
    page.reload()
    page.wait_for_load_state("networkidle")
    assert state(page)["proposalHistory"][-1]["status"] == "dismissed"

    # Structurally invalid current-version states reset safely to seed state.
    page.evaluate("() => window.CookbookApp.reset()")
    page.wait_for_timeout(30)
    malformed_cases = []
    malformed = state(page)
    malformed["plan"]["days"][2]["meals"][1] = {"id": "broken"}
    malformed_cases.append(malformed)
    malformed = state(page)
    malformed["revision"] = 0.5
    malformed_cases.append(malformed)
    malformed = state(page)
    malformed["plan"]["days"][0]["meals"][1]["slot"] = "breakfast"
    malformed_cases.append(malformed)
    malformed = state(page)
    malformed["pendingProposal"]["proposedChanges"]["portionGrams"] = 0
    malformed_cases.append(malformed)
    malformed = state(page)
    malformed["cookingRecords"][0]["actualPortionGrams"] = "210"
    malformed_cases.append(malformed)
    malformed = state(page)
    malformed["proposalHistory"] = [{"status": "approved"}]
    malformed_cases.append(malformed)
    for malformed in malformed_cases:
        page.evaluate("({key, value}) => localStorage.setItem(key, JSON.stringify(value))", {"key": STORAGE_KEY, "value": malformed})
        page.reload()
        page.wait_for_load_state("networkidle")
        reset_state = state(page)
        assert reset_state["revision"] == 1
        assert len(reset_state["household"]["members"]) == 3
        assert reset_state["pendingProposal"]["status"] == "pending"

    assert not errors, errors
    context.close()
    browser.close()

print("integration checks passed")
