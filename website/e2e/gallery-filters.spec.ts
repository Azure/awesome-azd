import { test, expect, type Page } from "@playwright/test";

function resultsStatus(page: Page) {
  return page.getByTestId("template-results-count");
}

async function revealPythonFilter(page: Page) {
  const pythonCheckbox = page.locator("#catalog-languages-python");

  if (!(await pythonCheckbox.isVisible())) {
    await page.locator("summary", { hasText: "Language" }).click();
  }

  await expect(pythonCheckbox).toBeVisible();
  return pythonCheckbox;
}

test.describe("Gallery Filtering", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("templates");
    await expect(resultsStatus(page)).toContainText("templates");
  });

  test("filter panel is visible with category headings", async ({ page }) => {
    const filterPanel = page.getByLabel("Template filters");
    await expect(filterPanel.locator("summary").first()).toContainText(
      "Authored by",
    );
    await expect(
      page.getByRole("checkbox", { name: /^Microsoft(?:\s|$)/ }),
    ).toBeVisible();
    await expect(page.locator("summary", { hasText: "Language" })).toBeVisible();
    await expect(page.locator("summary", { hasText: "Framework" })).toBeVisible();
    await expect(
      page.locator("#catalog-iac-bicep"),
    ).toBeHidden();
  });

  test("filter checkboxes show template counts", async ({ page }) => {
    const pythonCheckbox = await revealPythonFilter(page);
    await expect(pythonCheckbox.locator("xpath=..")).toContainText(/\d+/);
  });

  test("New metadata is not exposed as a filter", async ({ page }) => {
    const initialStatus = await resultsStatus(page).textContent();

    await expect(
      page.getByRole("checkbox", { name: /^New(?:\s|$)/i }),
    ).toHaveCount(0);
    await page.goto("templates?tags=new");
    await expect(resultsStatus(page)).toHaveText(initialStatus ?? "");
    await expect(
      page
        .getByRole("group", { name: "Applied filters" })
        .getByRole("button", { name: /new/i }),
    ).toHaveCount(0);
  });
});
