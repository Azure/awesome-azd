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

  test("uses AND matching for authorship filters", async ({ page }) => {
    const microsoft = page.getByRole("checkbox", {
      name: /^Microsoft(?:\s|$)/,
    });
    const community = page.getByRole("checkbox", {
      name: /^Community(?:\s|$)/,
    });

    await microsoft.check();
    await expect(community).toBeVisible();
    await expect(community).toBeDisabled();
    await expect(community.locator("xpath=..")).toContainText("0");
    await expect(community.locator("xpath=..")).toHaveCSS("opacity", "0.55");
    const microsoftCards = page.locator("[data-template-card]");
    await expect(microsoftCards.first()).toBeVisible();
    expect(
      (await microsoftCards.allTextContents()).every((text) =>
        text.includes("Microsoft Authored"),
      ),
    ).toBe(true);

    await microsoft.uncheck();
    await expect(community).toBeVisible();
    await community.check();
    await expect(microsoft).toBeVisible();
    await expect(microsoft).toBeDisabled();
    await expect(microsoft.locator("xpath=..")).toContainText("0");
    await expect(microsoft.locator("xpath=..")).toHaveCSS("opacity", "0.55");
    const communityCards = page.locator("[data-template-card]");
    await expect(communityCards.first()).toBeVisible();
    expect(
      (await communityCards.allTextContents()).every((text) =>
        text.includes("Community Authored"),
      ),
    ).toBe(true);
  });

  test("requires every selected tag and disables zero-result options", async ({
    page,
  }) => {
    await page
      .getByRole("checkbox", { name: /^Microsoft(?:\s|$)/ })
      .check();
    await (await revealPythonFilter(page)).check();
    await page.locator("#catalog-types-ai").check();

    const community = page.getByRole("checkbox", {
      name: /^Community(?:\s|$)/,
    });
    await expect(community).toBeVisible();
    await expect(community).toBeDisabled();
    await expect(community.locator("xpath=..")).toContainText("0");
    await expect(community.locator("xpath=..")).toHaveCSS("opacity", "0.55");

    const java = page.locator("#catalog-languages-java");
    await expect(java).toBeVisible();
    await expect(java).toBeDisabled();
    await expect(java.locator("xpath=..")).toContainText("0");
    await expect(java.locator("xpath=..")).toHaveCSS("opacity", "0.55");

    const cards = page.locator("[data-template-card]");
    await expect(cards.first()).toBeVisible();
    const count = await cards.count();
    for (let index = 0; index < count; index += 1) {
      const card = cards.nth(index);
      await expect(card).toContainText("Microsoft Authored");
      await expect(card.locator("[data-template-tags]")).toContainText(
        "Python",
      );
      await expect(card.locator('[title="AI application"]')).toHaveCount(1);
    }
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
