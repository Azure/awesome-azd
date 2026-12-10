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
              const events = JSON.parse(
                window.sessionStorage.getItem(storageKey) ?? "[]",
              );
              events.push(element.getAttribute("data-m"));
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
    await expectAnalytics(
      page.getByRole("link", { name: "Browse templates", exact: true }),
      "Getting Started",
      "Browse Templates",
    );

    for (const [value, label] of [
      ["mac", "macOS"],
      ["linux", "Linux"],
      ["windows", "Windows"],
    ] as const) {
      await page.getByLabel("Select operating system").selectOption(value);
      const expected = analyticsData(
        "Getting Started",
        `Install Platform - ${label}`,
      );
      await expect(page.getByTestId("install-platform-analytics"))
        .toHaveAttribute("data-m", expected);
      await expect
        .poll(() => capturedAnalytics(page))
        .toContain(expected);
    }

    const installCopyButton = page.getByRole("button", {
      name: "Copy install command for Windows",
    });
    const installCopyEvent = analyticsData(
      "Copy Button (azd install) - Getting Started",
      "winget install microsoft.azd",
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

    const firstStep = page
      .locator('[class*="stepCard"]')
      .filter({ hasText: "Pick a template" });
    await expectAnalytics(
      firstStep.getByRole("button"),
      "Copy Button (azd init) - Getting Started",
      "azd init -t remote-mcp-functions-typescript",
    );

    const firstTemplate = page
      .locator('[class*="templateCard"]')
      .filter({
        hasText: "RAG chat app with Azure OpenAI and Azure AI Search",
      });
    await expectAnalytics(
      firstTemplate.getByRole("link"),
      "Getting Started",
      "Open Template - RAG chat app with Azure OpenAI and Azure AI Search",
    );
    await expectAnalytics(
      firstTemplate.getByRole("button"),
      "Copy Button (azd init) - Getting Started",
      "azd init -t azure-search-openai-demo",
    );

    await expectAnalytics(
      page.getByRole("link", { name: "Browse all 300+ templates" }),
      "Getting Started",
      "Browse All Templates",
    );

    const faqQuestion = page.getByRole("button", {
      name: "What languages and frameworks does azd support?",
    });
    await expectAnalytics(
      faqQuestion,
      "FAQ",
      "What languages and frameworks does azd support?",
    );
    await faqQuestion.click();
    await expectAnalytics(
      page.getByRole("link", { name: "make any project azd-compatible" }),
      "FAQ",
      "https://learn.microsoft.com/azure/developer/azure-developer-cli/make-azd-compatible",
    );
  });
});
