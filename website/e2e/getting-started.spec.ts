import { test, expect } from "@playwright/test";

const analyticsData = (group: string, id: string) =>
  JSON.stringify({ id, cN: group });
const capturedAnalyticsKey = "captured-front-page-analytics";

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
            initialize(config: {
              webAnalyticsConfiguration?: {
                autoCapture?: { click?: boolean };
              };
            }) {
              if (!config.webAnalyticsConfiguration?.autoCapture?.click) {
                return;
              }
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

    await expect(page.getByRole("link", { name: "Get Started" })).toHaveAttribute(
      "data-m",
      analyticsData("Getting Started", "Get Started"),
    );
    await expect(
      page.getByRole("link", { name: "Browse templates", exact: true }),
    ).toHaveAttribute(
      "data-m",
      analyticsData("Getting Started", "Browse Templates"),
    );

    await page.getByLabel("Select operating system").selectOption("mac");
    await expect(
      page.getByTestId("install-platform-analytics"),
    ).toHaveAttribute(
      "data-m",
      analyticsData("Install Platform", "macOS"),
    );
    await expect
      .poll(() =>
        page.evaluate(
          (storageKey) =>
            JSON.parse(window.sessionStorage.getItem(storageKey) ?? "[]"),
          capturedAnalyticsKey,
        ),
      )
      .toContain(analyticsData("Install Platform", "macOS"));

    const installCopyButton = page.getByRole("button", {
      name: "Copy install command for macOS",
    });
    await expect(installCopyButton).toHaveAttribute(
      "data-m",
      analyticsData(
        "Copy Button (azd install)",
        "brew install --cask azure/azd/azd",
      ),
    );
    await installCopyButton.click();
    await expect
      .poll(() =>
        page
          .evaluate(
            (storageKey) =>
              JSON.parse(window.sessionStorage.getItem(storageKey) ?? "[]"),
            capturedAnalyticsKey,
          )
          .then(
            (events) =>
              events.filter(
                (event: string) =>
                  event ===
                  analyticsData(
                    "Copy Button (azd install)",
                    "brew install --cask azure/azd/azd",
                  ),
              ).length,
          ),
      )
      .toBe(1);

    const firstStep = page
      .locator('[class*="stepCard"]')
      .filter({ hasText: "Pick a template" });
    await expect(firstStep.getByRole("button")).toHaveAttribute(
      "data-m",
      analyticsData(
        "Copy Button (azd init)",
        "azd init -t remote-mcp-functions-typescript",
      ),
    );

    const firstTemplate = page
      .locator('[class*="templateCard"]')
      .filter({
        hasText: "RAG chat app with Azure OpenAI and Azure AI Search",
      });
    await expect(firstTemplate.getByRole("link")).toHaveAttribute(
      "data-m",
      analyticsData(
        "Open Template",
        "RAG chat app with Azure OpenAI and Azure AI Search",
      ),
    );
    await expect(firstTemplate.getByRole("button")).toHaveAttribute(
      "data-m",
      analyticsData(
        "Copy Button (azd init)",
        "azd init -t azure-search-openai-demo",
      ),
    );

    await expect(
      page.getByRole("button", {
        name: "What languages and frameworks does azd support?",
      }),
    ).toHaveAttribute(
      "data-m",
      analyticsData(
        "FAQ",
        "What languages and frameworks does azd support?",
      ),
    );
  });
});
