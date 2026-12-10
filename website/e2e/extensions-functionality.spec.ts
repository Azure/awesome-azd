import { test, expect, type Locator, type Page } from "@playwright/test";
import extensions from "../static/extensions.json";

async function resultCount(page: Page): Promise<number> {
  const text =
    (await page
      .getByRole("status")
      .filter({ hasText: / extensions?$/ })
      .textContent()) ?? "";
  const numbers = text.match(/\d+/g);
  expect(numbers, `expected numbers in status: "${text}"`).not.toBeNull();
  return Number(numbers![numbers!.length - 1]);
}

test.describe("Extension gallery functionality", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(
      "https://cachelp6qsotirqelc.z20.web.core.windows.net/**",
      (route) =>
        route.fulfill({
          json: {
            schemaVersion: 2,
            generatedAt: new Date().toISOString(),
            repositories: {},
          },
        }),
    );
  });

  test("server-renders the extension gallery with Fluent styles", async ({
    request,
  }) => {
    const response = await request.get("extensions");
    expect(response.ok()).toBe(true);

    const html = await response.text();
    expect(html).toContain("Extension Gallery");
    expect(html).toContain('data-href="griffel:');
  });

  test("exposes discovery controls and responsive filters", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("extensions");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Extension Gallery",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Explore extension docs" }),
    ).toBeVisible();

    const search = page.getByRole("searchbox", {
      name: "Search extensions",
    });
    await expect(search).toHaveAttribute(
      "placeholder",
      "Search extensions by name, capability, or author",
    );
    await expect(
      page.getByRole("combobox", { name: "Sort by" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Capabilities\s*\d+$/ }),
    ).toBeVisible();
    const copyAnalytics = JSON.parse(
      (await page
        .getByRole("button", { name: /^Copy install command for / })
        .first()
        .getAttribute("data-m")) ?? "{}",
    );
    expect(copyAnalytics.cN).toBe(
      "Copy Button - Extension Gallery",
    );
    expect(copyAnalytics.id).toContain("azd ext");
    const firstExtension = page.locator("[data-extension-card]").first();
    const extensionLink = firstExtension.locator("h2 a");
    const extensionTitle = ((await extensionLink.textContent()) ?? "").trim();
    expect(extensionTitle).not.toBe("");
    await expect(extensionLink).toHaveAttribute(
      "data-m",
      JSON.stringify({
        id: extensionTitle,
        cN: "Open Extension - Extension Gallery",
      }),
    );

    const grid = page.getByTestId("showcase-list");
    await expect(grid).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: / extensions$/ }),
    ).toHaveText(
      `1–${Math.min(20, extensions.length)} of ${extensions.length} extensions`,
    );

    const filterPanel = page.getByTestId("extension-filter-panel");
    await page.setViewportSize({ width: 560, height: 1000 });
    const mobileFilters = page.getByRole("button", { name: "Filters" });
    await expect(mobileFilters).toHaveAttribute("aria-expanded", "false");
    await expect(filterPanel).toBeHidden();
    await mobileFilters.click();
    await expect(mobileFilters).toHaveAttribute("aria-expanded", "true");
    await expect(filterPanel).toBeVisible();
  });

  test("filters update results, URL, and applied controls", async ({
    page,
  }) => {
    await page.goto("extensions");
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );

    const filterPanel = page.getByTestId("extension-filter-panel");
    const options = filterPanel.locator(".fui-Checkbox");
    let selectedOption: Locator | undefined;
    let selectedCount = 0;

    for (let index = 0; index < (await options.count()); index += 1) {
      const option = options.nth(index);
      const count = Number(await option.locator("small").textContent());
      if (count > 0 && count < extensions.length) {
        selectedOption = option;
        selectedCount = count;
        break;
      }
    }

    if (selectedOption === undefined) {
      throw new Error("Expected an extension filter that narrows results.");
    }

    const checkbox = selectedOption.getByRole("checkbox");
    const checkboxId = await checkbox.getAttribute("id");
    if (!checkboxId?.startsWith("showcase_checkbox_id_")) {
      throw new Error("Expected the extension filter checkbox id.");
    }
    const selectedTag = checkboxId.replace("showcase_checkbox_id_", "");

    await checkbox.check();

    await expect(checkbox).toBeChecked();
    await expect
      .poll(() => new URL(page.url()).searchParams.getAll("tags"))
      .toContain(selectedTag);
    await expect.poll(() => resultCount(page)).toBe(selectedCount);

    const appliedFilters = page.getByRole("group", {
      name: "Applied filters",
    });
    const removeFilter = appliedFilters
      .getByRole("button", { name: /^Remove .+ filter$/ })
      .first();
    await expect(removeFilter).toBeVisible();

    await removeFilter.click();

    await expect(checkbox).not.toBeChecked();
    await expect
      .poll(() => new URL(page.url()).searchParams.getAll("tags"))
      .not.toContain(selectedTag);
    await expect.poll(() => resultCount(page)).toBe(extensions.length);
    await expect(appliedFilters).toHaveCount(0);
  });

  test("search submits and clears", async ({ page }) => {
    await page.goto("extensions");
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );

    const search = page.getByRole("searchbox", {
      name: "Search extensions",
    });
    await search.fill("Concurx");
    await search.press("Enter");

    await expect(page).toHaveURL(/[?&]name=Concurx(?:&|$)/);
    await expect
      .poll(() => resultCount(page))
      .toBeLessThan(extensions.length);
    expect(await resultCount(page)).toBeGreaterThan(0);
    await expect(
      page.getByRole("link", { name: "Concurx", exact: true }),
    ).toBeVisible();

    const filterPanel = page.getByTestId("extension-filter-panel");
    const zeroOptions = filterPanel.locator(".fui-Checkbox").filter({
      has: page.locator("small", { hasText: /^0$/ }),
    });
    await expect.poll(() => zeroOptions.count()).toBeGreaterThan(0);
    const unavailableOption = zeroOptions.first();
    const unavailableCheckbox =
      unavailableOption.getByRole("checkbox");
    await expect(unavailableCheckbox).toBeDisabled();
    await expect(unavailableOption).toHaveCSS("opacity", "0.55");

    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page).not.toHaveURL(/[?&]name=/);
    await expect.poll(() => resultCount(page)).toBe(extensions.length);
    await expect(
      page.locator('[data-testid="showcase-list"] .fui-Card'),
    ).toHaveCount(Math.min(20, extensions.length));
  });

  test("search uses the standard empty state", async ({ page }) => {
    await page.goto("extensions");
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );

    const search = page.getByRole("searchbox", {
      name: "Search extensions",
    });
    await search.fill("zzzznonexistentextension");
    await search.press("Enter");

    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "No matching extensions",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Try different keywords or filters."),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Clear search and filters" })
      .click();
    await expect(page).not.toHaveURL(/[?&]name=/);
    await expect(page.getByTestId("showcase-list")).toBeVisible();
  });

  test("titles link directly to external sources", async ({ page }) => {
    await page.goto("extensions");

    const grid = page.getByTestId("showcase-list");
    const titleLink = grid
      .locator(".fui-Card")
      .first()
      .getByRole("link")
      .first();
    await expect(titleLink).toHaveAttribute("href", /^https:\/\//);
    await expect(titleLink).toHaveAttribute("target", "_blank");
    await expect(
      grid.locator('a[href*="/awesome-azd/extensions/"]'),
    ).toHaveCount(0);
  });
});
