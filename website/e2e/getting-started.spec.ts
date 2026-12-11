import {
  test,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";

const analyticsData = (group: string, id: string) =>
  JSON.stringify({ id, cN: group });
const capturedAnalyticsKey = "captured-front-page-analytics";

async function expectAnalytics(
  locator: Locator,
  group: string,
  id: string,
): Promise<void> {
  await expect(locator).toHaveAttribute("data-m", analyticsData(group, id));
}

async function capturedAnalytics(page: Page): Promise<string[]> {
  return page.evaluate(
    (storageKey) =>
      JSON.parse(window.sessionStorage.getItem(storageKey) ?? "[]"),
    capturedAnalyticsKey,
  );
}

async function locatorText(locator: Locator): Promise<string> {
  const text = ((await locator.textContent()) ?? "").trim();
  expect(text).not.toBe("");
  return text;
}

test.describe("Getting Started Page", () => {
  test("renders hero section", async ({ page }) => {
    await page.goto("getting-started");
    await expect(page.locator("h1")).toContainText("From code to cloud", { timeout: 15_000 });
    await expect(page.locator("h1")).toContainText("in minutes");
  });

  test("displays two onboarding steps", async ({ page }) => {
    await page.goto("getting-started");
    await expect(page.getByRole("heading", { name: "Pick a template", exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Deploy to Azure", exact: true })).toBeVisible();
  });

  test("shows step cards section", async ({ page }) => {
    await page.goto("getting-started");
    const cards = page.locator('[class*="stepCard"]');
    await expect(cards.first()).toBeVisible({ timeout: 15_000 });
    const count = await cards.count();
    expect(count).toBe(2);
  });

  test("adds custom analytics metadata to front-page actions", async ({
    page,
  }) => {
    await page.route("https://js.monitor.azure.com/**", (route) =>
      route.fulfill({ contentType: "application/javascript", body: "" }),
    );
    await page.addInitScript((storageKey) => {
      Object.assign(window, {
        oneDS: {
          ApplicationInsights: class {
            initialize() {
              document.addEventListener(
                "click",
                (event) => {
                  const target = event.target;
                  if (!(target instanceof Element)) {
                    return;
                  }
                  const element = target.closest("[data-m]");
                  if (element instanceof HTMLElement) {
                    this.capturePageAction(element);
                  }
                },
                true,
              );
            }

            capturePageAction(element: HTMLElement) {
              const analytics = element.getAttribute("data-m");
              if (analytics === null) {
                return;
              }
              const events = JSON.parse(
                window.sessionStorage.getItem(storageKey) ?? "[]",
              );
              events.push(analytics);
              window.sessionStorage.setItem(
                storageKey,
                JSON.stringify(events),
              );
            }
          },
        },
      });
    }, capturedAnalyticsKey);
    await page.goto("getting-started");
    await expect(page.locator("h1")).toBeVisible({ timeout: 15_000 });

    await expectAnalytics(
      page.getByRole("link", { name: "Get Started" }),
      "Getting Started",
      "Get Started",
    );
    const platformSelect = page.getByLabel("Select operating system");
    const initialPlatform = await platformSelect.inputValue();
    const platforms = await platformSelect.locator("option").evaluateAll(
      (options) =>
        options.map((option) => ({
          value: (option as HTMLOptionElement).value,
        })),
    );
    expect(platforms.length).toBeGreaterThan(1);
    const selectionOrder = [
      ...platforms.filter(({ value }) => value !== initialPlatform),
      ...platforms.filter(({ value }) => value === initialPlatform),
    ];
    const platformAnalytics = platformSelect.locator(
      "xpath=following-sibling::button[@data-m]",
    );

    for (const { value } of selectionOrder) {
      await platformSelect.selectOption(value);
      const expected = analyticsData(
        "Getting Started",
        `Install Platform - ${value}`,
      );
      await expect(platformAnalytics).toHaveAttribute("data-m", expected);
      await expect
        .poll(() => capturedAnalytics(page))
        .toContain(expected);
    }

    const heroInstall = platformSelect.locator("xpath=../..");
    const installCommand = await locatorText(heroInstall.locator("code"));
    const installCopyButton = heroInstall.getByRole("button", {
      name: /^Copy install command for /,
    });
    const installCopyEvent = analyticsData(
      "Copy Button - Getting Started",
      installCommand,
    );
    await expect(installCopyButton).toHaveAttribute("data-m", installCopyEvent);
    await installCopyButton.click();
    await expect
      .poll(async () =>
        (await capturedAnalytics(page)).filter(
          (event) => event === installCopyEvent,
        ).length,
      )
      .toBe(1);

    const firstStep = page.locator('[class*="stepCard"]').first();
    const firstStepCommand = await locatorText(firstStep.locator("code"));
    await expectAnalytics(
      firstStep.getByRole("button"),
      "Copy Button - Getting Started",
      firstStepCommand,
    );

    const firstTemplate = page
      .locator('[class*="templatesGrid"] [class*="templateCard"]')
      .first();
    const templateLink = firstTemplate.getByRole("link");
    const templateTitle = await locatorText(templateLink);
    const templateCommand = await locatorText(firstTemplate.locator("code"));
    await expectAnalytics(
      templateLink,
      "Getting Started",
      `Open Template - ${templateTitle}`,
    );
    await expectAnalytics(
      firstTemplate.getByRole("button"),
      "Copy Button - Getting Started",
      templateCommand,
    );

    const faqItem = page
      .locator('[class*="faqItem"]')
      .filter({ has: page.locator("a[data-m]") })
      .first();
    const faqQuestion = faqItem.getByRole("button");
    const question = await locatorText(faqQuestion.locator("span").first());
    await expectAnalytics(faqQuestion, "FAQ", question);
    await faqQuestion.click();
    const faqLink = faqItem.getByRole("link").first();
    const faqUrl = await faqLink.getAttribute("href");
    if (faqUrl === null) {
      throw new Error("Expected the FAQ link to have a destination.");
    }
    await expectAnalytics(faqLink, "FAQ", faqUrl);
  });
});
