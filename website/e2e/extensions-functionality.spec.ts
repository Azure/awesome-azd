import { test, expect } from "@playwright/test";
import extensions from "../static/extensions.json";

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
      .poll(() =>
        page
          .locator('[data-testid="showcase-list"] .fui-Card')
          .count(),
      )
      .toBeGreaterThan(0);
    await expect(
      page.getByRole("link", { name: "Concurx", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page).not.toHaveURL(/[?&]name=/);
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
