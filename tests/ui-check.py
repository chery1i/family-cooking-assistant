from pathlib import Path
import re

from playwright.sync_api import sync_playwright


ROOT = Path("/tmp/cookbook-ui-checks")


def assert_language_hooks(page):
    assert page.locator("html").get_attribute("lang") == "zh-CN"
    assert page.locator("html[data-language-root]").get_attribute("data-language") == "zh-CN"
    page.locator("html").evaluate("node => { node.lang = 'en'; node.dataset.language = 'en'; }")
    assert page.locator("html").get_attribute("lang") == "en"
    page.locator("html").evaluate("node => { node.lang = 'zh-CN'; node.dataset.language = 'zh-CN'; }")

    unsafe_text_hooks = page.locator("[data-cn]").evaluate_all(
        "nodes => nodes.filter(node => node.children.length > 0).map(node => node.outerHTML)"
    )
    assert not unsafe_text_hooks, unsafe_text_hooks

    missing_attribute_hooks = page.locator("[aria-label]").evaluate_all(
        "nodes => nodes.filter(node => !node.hasAttribute('data-aria-label-cn') || !node.hasAttribute('data-aria-label-en')).map(node => node.outerHTML)"
    )
    assert not missing_attribute_hooks, missing_attribute_hooks

    placeholder = page.locator("[placeholder]")
    assert placeholder.count() == 1
    assert placeholder.get_attribute("data-placeholder-cn")
    assert placeholder.get_attribute("data-placeholder-en")


def assert_domain_bindings(page):
    expected_exports = [
        "SCHEMA_VERSION", "DATA_VERSION", "DATA_SOURCE", "NUTRIENTS", "ALLERGEN_VOCABULARY",
        "RECIPE_CATALOG_ID", "INGREDIENT_CATALOG_ID", "MIN_SAFE_TARGET_KCAL", "BMR_METADATA",
        "ACTIVITY_MULTIPLIERS", "INGREDIENTS", "RECIPES", "PORTION_TEMPLATES", "calculateBmr",
        "calculateEnergyBudget", "calculateRecipeNutrition", "canonicalAllergen", "canonicalAllergens",
        "recipeAllergens", "recipeBlockedForMember", "recipeMatchesMember", "filterRecipesForMember",
        "createPortionTemplate", "resolvePortionGrams", "calculateMemberServing", "generatePlan",
        "lockPlanMeal", "replacePlanMeal", "aggregateShoppingList", "createCookingRecord",
        "createRecommendationAdjustmentProposal", "serializeVersioned", "deserializeVersioned",
        "saveVersioned", "loadVersioned", "saveHouseholdPortionTemplate", "loadHouseholdPortionTemplates",
    ]
    domain_values = page.evaluate(
        """expected => {
          const api = window.CookbookDomain;
          const recipeFor = recipeId => api.RECIPES.find(recipe => recipe.id === recipeId);
          const nutritionFor = recipeId => api.calculateRecipeNutrition(recipeFor(recipeId), api.INGREDIENTS);
          const loggedRecipe = nutritionFor('biangbiang-vegetable-noodles');
          const loggedRatio = 210 / loggedRecipe.finalWeightGrams;
          return {
            keys: Object.keys(api),
            calculateRecipeNutritionType: typeof api.calculateRecipeNutrition,
            planned: {
              lunch: nutritionFor('potato-chicken-stew').perServing.caloriesKcal,
              dinner: nutritionFor('tofu-cabbage-bowl').perServing.caloriesKcal,
            },
            logged: {
              caloriesKcal: Math.round(loggedRecipe.total.caloriesKcal * loggedRatio * 100) / 100,
              proteinG: Math.round(loggedRecipe.total.proteinG * loggedRatio * 100) / 100,
            },
          };
        }""",
        expected_exports,
    )
    assert sorted(domain_values["keys"]) == sorted(expected_exports)
    assert domain_values["calculateRecipeNutritionType"] == "function"
    assert abs(domain_values["logged"]["caloriesKcal"] - 453.94) < 0.01
    assert abs(domain_values["logged"]["proteinG"] - 13.27) < 0.01

    rendered_values = {
        "today-lunch": domain_values["planned"]["lunch"],
        "today-dinner": domain_values["planned"]["dinner"],
        "today-breakfast": domain_values["logged"]["caloriesKcal"],
    }
    for meal_id, expected in rendered_values.items():
        meal = page.locator(f"[data-meal-id='{meal_id}']")
        bound = meal.locator("[data-bind]")
        assert abs(float(bound.get_attribute("data-bind-value")) - expected) < 0.01

    logged_protein = page.locator("#nutrition-summary [data-bind='loggedNutrition.proteinG']")
    assert abs(float(logged_protein.get_attribute("data-bind-value")) - domain_values["logged"]["proteinG"]) < 0.01
    assert abs(float(page.locator("#nutrition-summary [data-bind='loggedNutrition.caloriesKcal']").get_attribute("data-bind-value")) - domain_values["logged"]["caloriesKcal"]) < 0.01

    assert page.locator(".meal-card[data-meal-state='planned']").count() == 2
    assert page.locator(".meal-card[data-meal-state='logged']").count() == 1
    assert page.locator("[data-bind]").count() >= 12

    ingredient_ids = page.locator("[data-shopping-id]").evaluate_all("nodes => nodes.map(node => node.dataset.shoppingId)")
    assert "chicken-thigh" in ingredient_ids
    assert "chicken" not in ingredient_ids

    numeric_options = page.locator("select[name='actual-servings'] option").evaluate_all(
        "nodes => nodes.map(node => node.value)"
    )
    assert numeric_options == ["3", "2", "4"]


def assert_translated_static_labels(page):
    known_labels = ["kcal / 人", "已记录", "周四", "周五", "周六", "周日", "早餐", "午餐", "晚餐", "分钟", "人份", "展开全部", "回到顶部"]
    untranslated = page.evaluate(
        """known => {
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          const misses = [];
          let node;
          while ((node = walker.nextNode())) {
            if (!node.nodeValue.trim()) continue;
            for (const label of known) {
              if (node.nodeValue.includes(label) && !node.parentElement.closest('[data-cn][data-en]')) misses.push(label);
            }
          }
          return [...new Set(misses)];
        }""",
        known_labels,
    )
    assert not untranslated, untranslated


def assert_states_and_semantics(page):
    assert page.locator("[data-template-container]").is_hidden()
    assert page.locator(".state-card:visible").count() == 0
    assert page.locator("[data-state='empty']:visible").count() == 0
    assert page.locator("[data-state='blocked-allergy']:visible").count() == 1
    assert page.locator("[data-state='pending-confirmation']:visible").count() == 1

    current_nav = page.locator(".nav-item[aria-current='page']")
    assert current_nav.count() == 1
    assert current_nav.get_attribute("href") == "#today"

    assert page.locator("[role='tab']").count() == 0
    day_group = page.locator("[data-component='week-tabs'][role='group']")
    assert day_group.count() == 1
    assert day_group.locator("button[aria-pressed='true']").count() == 1
    assert day_group.locator("button[aria-pressed='false']").count() == 6
    assert page.locator("[data-component='week-plan-board'][role='region'][tabindex='0']").count() == 1
    assert page.locator("[data-component='shopping-list'][role='region'][tabindex='0']").count() == 1
    assert page.locator("table.shopping-table").count() == 1
    assert page.locator("table.shopping-table thead th[scope='col']").count() == 4
    assert page.locator("table.shopping-table tbody tr").count() >= 5


def assert_progress_and_focus(page):
    progress = page.locator(".progress i").first
    progress.evaluate("node => { node.dataset.progress = '42'; node.style.setProperty('--progress', '42%'); }")
    custom_progress = progress.evaluate("node => getComputedStyle(node).getPropertyValue('--progress').trim()")
    assert custom_progress == "42%"
    assert progress.evaluate("node => getComputedStyle(node).width") != "0px"

    language_button = page.locator("[data-action='toggle-language']")
    language_button.focus()
    assert language_button.evaluate("node => getComputedStyle(node).outlineWidth") == "3px"

    rating_input = page.locator(".rating-row input").first
    rating_input.focus()
    rating_label = rating_input.locator("xpath=following-sibling::span[1]")
    assert rating_label.evaluate("node => getComputedStyle(node).outlineWidth") == "3px"


def assert_dark_secondary_contrast(page):
    def luminance(color):
        channels = [int(value) / 255 for value in re.findall(r"\d+", color)[:3]]
        linear = [(channel / 12.92 if channel <= .03928 else ((channel + .055) / 1.055) ** 2.4) for channel in channels]
        return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2]

    for content_selector, surface_selector in (
        (".nutrition-card .card-footnote", ".nutrition-card"),
        (".shopping-summary > div > span", ".shopping-summary"),
        (".plan-row-head", "body"),
    ):
        colors = page.locator(content_selector).first.evaluate(
            "(node, surfaceSelector) => [getComputedStyle(node).color, getComputedStyle(node.closest(surfaceSelector)).backgroundColor]",
            surface_selector,
        )
        ratio = (max(luminance(colors[0]), luminance(colors[1])) + .05) / (min(luminance(colors[0]), luminance(colors[1])) + .05)
        assert ratio >= 4.5, (content_selector, colors, ratio)


def check_page(page, mobile):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://127.0.0.1:4173/index.html")
    page.wait_for_load_state("networkidle")

    assert page.title().strip() == "灶边 · 家庭烹饪助手", repr(page.title())
    assert page.locator("[data-section='today']").is_visible()
    assert page.locator("[data-component='nutrition-summary']").is_visible()
    assert page.locator("[data-component='shopping-list']").is_visible()
    assert page.locator("[data-panel='assistant']").is_visible()
    assert page.locator("[data-action='toggle-language']").is_visible()

    assert_language_hooks(page)
    assert_domain_bindings(page)
    assert_translated_static_labels(page)
    assert_states_and_semantics(page)
    assert_progress_and_focus(page)
    assert_dark_secondary_contrast(page)

    body_width = page.evaluate("document.body.scrollWidth")
    viewport_width = page.evaluate("window.innerWidth")
    assert body_width <= viewport_width + 1, (body_width, viewport_width)

    if mobile:
        assert page.locator(".sidebar").evaluate("node => getComputedStyle(node).position") == "fixed"
        assert page.locator(".mobile-brand").is_visible()
        sidebar_height = page.locator(".sidebar").evaluate("node => node.getBoundingClientRect().height")
        content_padding_bottom = page.locator(".content-wrap").evaluate(
            "node => parseFloat(getComputedStyle(node).paddingBottom)"
        )
        assert content_padding_bottom >= sidebar_height, (content_padding_bottom, sidebar_height)
        assert page.locator(".content-wrap").evaluate(
            "node => parseFloat(getComputedStyle(node).paddingTop)"
        ) >= 36
        for selector in ("[data-component='week-plan-board']", "[data-component='shopping-list']"):
            region = page.locator(selector)
            assert region.evaluate("node => getComputedStyle(node).overflowX") == "auto"
            assert region.evaluate("node => node.scrollWidth > node.clientWidth")
        assert page.locator(".table-scroll-hint").count() == 2
        page.evaluate("document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(50)
        footer_bottom = page.locator(".page-footer").evaluate("node => node.getBoundingClientRect().bottom")
        nav_top = page.locator(".sidebar").evaluate("node => node.getBoundingClientRect().top")
        assert footer_bottom <= nav_top, (footer_bottom, nav_top)
    else:
        assert page.locator(".sidebar").evaluate("node => getComputedStyle(node).position") == "sticky"

    ROOT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(ROOT / ("mobile.png" if mobile else "desktop.png")), full_page=True)
    assert not errors, errors


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)

    desktop = browser.new_page(viewport={"width": 1440, "height": 1000})
    check_page(desktop, mobile=False)
    desktop.close()

    mobile = browser.new_page(viewport={"width": 390, "height": 844})
    check_page(mobile, mobile=True)
    mobile.close()

    browser.close()

print("UI checks passed")
