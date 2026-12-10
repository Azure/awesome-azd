import {
  test,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import templates from "../static/templates.json";

const analyticsData = (group: string, id: string) =>
  JSON.stringify({ id, cN: group });

async function expectAnalytics(
  locator: Locator,
  group: string,
  id: string,
): Promise<void> {
  await expect(locator).toHaveAttribute("data-m", analyticsData(group, id));
}

const catalogTemplateCount = templates.filter(
  (template) =>
    template.templateType == null || template.templateType === "",
).length;

function resultsStatus(page: Page) {
  return page.getByTestId("template-results-count");
}

async function resultCount(page: Page): Promise<number> {
  const text = (await resultsStatus(page).textContent()) ?? "";
  const numbers = text.match(/\d+/g);
  expect(numbers, `expected numbers in status: "${text}"`).not.toBeNull();
  return Number(numbers![numbers!.length - 1]);
}

test.describe("Gallery functionality (deploy gate)", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(
      "https://cachelp6qsotirqelc.z20.web.core.windows.net/**",
      (route) =>
        route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            schemaVersion: 2,
            generatedAt: "2026-01-01T00:00:00.000Z",
            repositories: {
              "azure-samples/azure-search-openai-demo": {
                stars: 12345,
              },
            },
          }),
        }),
    );
    await page.goto("templates");
    await expect(resultsStatus(page)).toContainText("templates", {
      timeout: 15_000,
    });
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );
  });

  test("gallery shows the complete unified inventory", async ({ page }) => {
    expect(await resultCount(page)).toBe(catalogTemplateCount);
  });

  test("query URLs hydrate without React mismatch errors", async ({
    page,
  }) => {
    const hydrationErrors: string[] = [];
    page.on("console", (message) => {
      const text = message.text();
      if (
        message.type() === "error" &&
        /(Hydration failed|hydration mismatch|Minified React error #418)/i.test(
          text,
        )
      ) {
        hydrationErrors.push(text);
      }
    });

    await page.goto("templates?type=ai");
    await expect(
      page.getByRole("checkbox", { name: /AI application/ }),
    ).toBeChecked();

    await page.goto("templates?q=python");
    await expect(page.locator("#catalog-search")).toHaveValue("python");

    await page.goto("templates?page=2");
    await expect(resultsStatus(page)).toContainText("21-40 of");

    expect(hydrationErrors).toEqual([]);
  });

  test("start-with-code restores the catalog query in its back link", async ({
    page,
  }) => {
    await page.goto("templates/start-with-code?type=ai&q=python");
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );

    const backLink = page.getByRole("link", {
      name: "← Back to templates",
    });
    await expect(backLink).toHaveAttribute(
      "href",
      /\/templates\?type=ai&q=python$/,
    );
    await backLink.click();

    await expect(page).toHaveURL(/\/templates\?type=ai&q=python$/);
    await expect(
      page.getByRole("checkbox", { name: /AI application/ }),
    ).toBeChecked();
    await expect(page.locator("#catalog-search")).toHaveValue("python");
  });

  test("legacy tags and authors still narrow the unified catalog", async ({
    page,
  }) => {
    const initial = await resultCount(page);

    await page.goto("templates?tags=python");
    await expect.poll(() => resultCount(page)).toBeLessThan(initial);
    expect(await resultCount(page)).toBeGreaterThan(0);

    await page.goto("templates?type=ai");
    await expect(
      page.getByRole("checkbox", { name: /AI application/ }),
    ).toBeChecked();
    const aiCount = await resultCount(page);
    await page.goto("templates?tags=aicollection");
    await expect(
      page.getByRole("checkbox", { name: /AI application/ }),
    ).toBeChecked();
    await expect.poll(() => resultCount(page)).toBe(aiCount);

    await page.goto("templates?authors=Microsoft");
    await expect.poll(() => resultCount(page)).toBeLessThan(initial);
    expect(await resultCount(page)).toBeGreaterThan(0);

    await page.goto(
      "templates?authors=Azure%20Cosmos%20DB%20Content%20Team",
    );
    await expect.poll(() => resultCount(page)).toBeLessThan(initial);
    expect(await resultCount(page)).toBeGreaterThan(0);
    await expect(
      page.getByRole("link", {
        name: /Copilot sample app with Azure CosmosDB for NoSQL/,
      }),
    ).toBeVisible();
  });

  test("legacy extension URLs redirect to the extension gallery", async ({
    page,
  }) => {
    await page.goto("templates?type=extensions&name=azure");

    await expect(page).toHaveURL(/\/extensions\?name=azure$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Extension Gallery" }),
    ).toBeVisible();
    await expect(
      page.getByRole("searchbox", { name: "Search extensions" }),
    ).toHaveValue("azure");
  });

  for (const [route, service] of [
    ["services/container-apps", "aca"],
    ["services/azure-functions", "functions"],
  ] as const) {
    test(`${route} uses the same inventory as its catalog destination`, async ({
      page,
    }) => {
      await page.goto(route);
      const viewAll = page.getByRole("link", {
        name: /View all \d+ templates/,
      });
      const label = (await viewAll.textContent()) ?? "";
      const serviceCount = Number(label.match(/\d+/)?.[0]);

      expect(serviceCount).toBeGreaterThan(0);
      await viewAll.click();
      await expect(page).toHaveURL(
        new RegExp(`/templates\\?service=${service}$`),
      );
      await expect.poll(() => resultCount(page)).toBe(serviceCount);
    });
  }

  test("hosting pages provide tracked quick-start copy actions", async ({
    page,
  }) => {
    for (const [route, title, commands] of [
      [
        "services/container-apps",
        "Azure Container Apps",
        [
          "winget install microsoft.azd",
          "azd init --template azd-get-started-with-ai-agents",
          "azd up",
        ],
      ],
      [
        "services/azure-functions",
        "Azure Functions",
        [
          "winget install microsoft.azd",
          "azd init --template remote-mcp-functions-typescript",
          "azd up",
        ],
      ],
    ] as const) {
      await page.goto(route);
      for (const command of commands) {
        await expectAnalytics(
          page.getByRole("button", {
            name: `Copy ${command} command for ${title}`,
          }),
          `Copy Button - Hosting - ${title}`,
          command,
        );
      }

      const featuredTemplate = page.locator('a[class*="templateCard"]').first();
      const featuredTitle = (
        (await featuredTemplate.getByRole("heading", { level: 3 }).textContent()) ??
        ""
      ).trim();
      expect(featuredTitle).not.toBe("");
      await expectAnalytics(
        featuredTemplate,
        `Hosting - ${title}`,
        `Open Template - ${featuredTitle}`,
      );
    }
  });

  test("service cards preserve migrated architecture images", async ({
    page,
  }) => {
    await page.goto("services/container-apps");

    await expect(
      page.getByRole("img", {
        name: "WordPress with Azure Container Apps",
      }),
    ).toHaveAttribute(
      "src",
      /\/templates\/images\/apptemplate-wordpress-on-ACA\.png$/,
    );
  });

  test("page renders the first 20 template cards", async ({ page }) => {
    const cards = page.locator("[data-template-card]");
    await expect(page.locator(".fui-FluentProvider")).toBeVisible();
    await expect(cards.first()).toBeVisible({ timeout: 15_000 });
    await expect(cards).toHaveCount(20);
  });

  test("template cards open repository detail pages", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1200 });
    await page.goto(
      "templates?q=RAG%20chat%20with%20Azure%20AI%20Search%20%2B%20Python",
    );
    const detailLink = page.locator("a[data-template-title]").first();
    await expect(detailLink).toHaveAttribute(
      "href",
      "/awesome-azd/templates/azure-samples/azure-search-openai-demo",
    );
    await expectAnalytics(
      detailLink,
      "Open Template - Template Gallery",
      "RAG chat with Azure AI Search + Python",
    );
    await expect(detailLink).not.toHaveAttribute("target", "_blank");
    await expectAnalytics(
      page.getByRole("button", {
        name: "Copy init command for RAG chat with Azure AI Search + Python",
      }),
      "Copy Button - Template Gallery",
      "azd init -t azure-search-openai-demo",
    );

    await detailLink.click();

    await expect(page).toHaveURL(
      /\/templates\/azure-samples\/azure-search-openai-demo\/?$/,
    );
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "RAG chat with Azure AI Search + Python",
      }),
    ).toBeVisible();
    await expect(
      page.getByAltText(
        "Application screenshot for RAG chat with Azure AI Search + Python",
      ),
    ).toBeVisible();
    await expect(
      page.getByAltText(
        "Architecture diagram for RAG chat with Azure AI Search + Python",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Resources included",
      }),
    ).toBeVisible();
    await expect(
      page.locator("dt", { hasText: /^Models$/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Resources included" }).getByRole("row"),
    ).toHaveCount(7);
    await expect(
      page.locator("[data-repository-stars]"),
    ).toHaveAttribute(
      "aria-label",
      "12,345 GitHub stars",
    );
    await expectAnalytics(
      page.getByRole("button", {
        name: "Copy init command for RAG chat with Azure AI Search + Python",
      }),
      "Copy Button - Template Detail Page",
      "azd init -t azure-search-openai-demo",
    );

    const repositoryLink = page.getByRole("link", {
      name: /Azure-Samples \/ azure-search-openai-demo/i,
    });
    await expect(repositoryLink).toHaveAttribute(
      "href",
      "https://github.com/Azure-Samples/azure-search-openai-demo",
    );
    await expectAnalytics(
      repositoryLink,
      "View on GitHub - Template Detail Page",
      "Template detail repository link: RAG chat with Azure AI Search + Python",
    );
    await expect(repositoryLink).toHaveAttribute("target", "_blank");
    await expect(repositoryLink).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    await expect(
      page.getByRole("link", { name: "Back to templates" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Get started" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Summary" }),
    ).toBeVisible();
    await expect(
      page.locator("code", {
        hasText: "azd init -t azure-search-openai-demo",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Learn more about azd/ }),
    ).toBeVisible();

    const vscodeLink = page.getByRole("link", {
      name: "Open in VS Code for the Web",
    });
    await expect(vscodeLink).toHaveAttribute(
      "href",
      "https://vscode.dev/azure?vscode-azure-exp=azd&az-referer=awesome-azd&azdTemplateUrl=https%3A%2F%2Fgithub.com%2FAzure-Samples%2Fazure-search-openai-demo",
    );
    await expect(vscodeLink.locator("img")).toHaveAttribute(
      "src",
      /\/img\/vscode\.svg$/,
    );

    const pricingLink = page.getByRole("link", {
      name: /Pricing calculator/,
    });
    await expect(pricingLink).toBeVisible();

    const resourceTable = page.getByRole("table", {
      name: "Resources included",
    });
    await expect(
      resourceTable.getByRole("link"),
    ).toHaveCount(0);
    await expect(
      resourceTable.locator("tbody img").first(),
    ).toBeVisible();
  });

  test("keeps the bundled popularity order when the public aggregate fails", async ({
    page,
  }) => {
    const metricsUrl =
      "https://cachelp6qsotirqelc.z20.web.core.windows.net/**";
    await page.unroute(metricsUrl);
    await page.route(metricsUrl, (route) =>
      route.fulfill({ status: 503 }),
    );
    await page.reload();

    const cards = page.locator("[data-template-card]");
    const titles = await cards
      .locator("a[data-template-title]")
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute("data-template-title") ?? ""),
      );
    const ragIndex = titles.indexOf(
      "RAG chat with Azure AI Search + Python",
    );
    const chatIndex = titles.indexOf("Get Started with Chat");
    const agentsIndex = titles.indexOf("Get started with AI agents");
    const bicepIndex = titles.indexOf("Starter - Bicep");
    for (const index of [
      ragIndex,
      chatIndex,
      agentsIndex,
      bicepIndex,
    ]) {
      expect(index).toBeGreaterThanOrEqual(0);
    }
    expect(ragIndex).toBeLessThan(chatIndex);
    expect(chatIndex).toBeLessThan(agentsIndex);
    expect(agentsIndex).toBeLessThan(bicepIndex);

    await expect(
      cards.nth(ragIndex).getByRole("img", {
        name: "9,876 GitHub stars",
      }),
    ).toBeVisible();
    await expect(
      cards
        .nth(bicepIndex)
        .getByRole("img", { name: "50,000 GitHub stars" }),
    ).toBeVisible();
  });

  test("template details hide Models when metadata has none", async ({
    page,
  }) => {
    await page.goto(
      "templates/azure-samples/svc-invoke-dapr-csharp",
    );

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Microservices App - Dapr Service Invoke C# ACA",
      }),
    ).toBeVisible();
    await expect(
      page.locator("dt", { hasText: /^Models$/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Back to templates" }),
    ).toHaveAttribute("href", "/awesome-azd/templates");
  });

  test("non-AI preview metadata renders only as valid architecture", async ({
    page,
  }) => {
    await page.goto(
      "templates/azure-samples/apptemplate-wordpress-on-aca",
    );

    await expect(
      page.getByAltText(
        "Architecture diagram for WordPress with Azure Container Apps",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Application preview" }),
    ).toHaveCount(0);

    await page.goto("templates/azure-samples/azd-starter-bicep");

    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Architecture",
      }),
    ).toHaveCount(0);
  });

  test("template details omit unavailable local preview assets", async ({
    page,
  }) => {
    await page.goto(
      "templates/azure-samples/pubsub-dapr-aks-java",
    );

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Microservices App - Dapr PubSub Java AKS",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: /Application screenshot/,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Architecture",
      }),
    ).toHaveCount(0);
  });

  test("template details omit preview sections after image load errors", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1200 });
    let interceptedRequests = 0;
    await page.route(
      "**/templates/images/azure-search-openai-demo-image.png",
      (route) => {
        interceptedRequests += 1;
        return route.abort();
      },
    );
    await page.goto(
      "templates/azure-samples/azure-search-openai-demo",
    );

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "RAG chat with Azure AI Search + Python",
      }),
    ).toBeVisible();
    await expect
      .poll(() => interceptedRequests)
      .toBeGreaterThan(0);
    await expect(
      page.getByRole("region", { name: "Application preview" }),
    ).toHaveCount(0);
    await expect(
      page.getByAltText(
        "Architecture diagram for RAG chat with Azure AI Search + Python",
      ),
    ).toBeVisible();
  });

  test("browser Back restores the clicked card focus and scroll position", async ({
    page,
  }) => {
    await page.goto("templates?page=2");
    await expect(resultsStatus(page)).toContainText("21-40 of");
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );
    const cards = page.locator("[data-template-card]");
    await expect(cards).toHaveCount(20);
    const detailLink = cards.last().locator("a[data-template-title]");
    await expect(detailLink).toBeVisible();
    await detailLink.scrollIntoViewIfNeeded();
    await detailLink.focus();
    const focusedId = await detailLink.getAttribute("id");
    const scrollTop = await page.evaluate(() => window.scrollY);

    expect(focusedId).not.toBeNull();
    expect(scrollTop).toBeGreaterThan(0);
    await detailLink.click();
    await expect(page).toHaveURL(/\/templates\/[^/]+\/[^/]+\/?$/);

    await page.goBack();

    await expect(page).toHaveURL(/\/templates\?page=2$/);
    await expect(page.locator(`#${focusedId}`)).toBeFocused();
    await expect
      .poll(async () => {
        const restoredScrollTop = await page.evaluate(
          () => window.scrollY,
        );
        return Math.abs(restoredScrollTop - scrollTop);
      })
      .toBeLessThan(5);
  });

  test("detail return link restores the gallery query, focus, and scroll position", async ({
    page,
  }) => {
    await page.goto("templates?page=2");
    await expect(resultsStatus(page)).toContainText("21-40 of");
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );
    const cards = page.locator("[data-template-card]");
    await expect(cards).toHaveCount(20);
    const detailLink = cards.last().locator("a[data-template-title]");
    await detailLink.scrollIntoViewIfNeeded();
    await detailLink.focus();
    const focusedId = await detailLink.getAttribute("id");
    const scrollTop = await page.evaluate(() => window.scrollY);

    expect(focusedId).not.toBeNull();
    expect(scrollTop).toBeGreaterThan(0);
    await detailLink.click();

    const returnLink = page.getByRole("link", {
      name: "Back to templates",
    });
    await expect(returnLink).toHaveAttribute(
      "href",
      "/awesome-azd/templates?page=2",
    );
    await returnLink.click();

    await expect(page).toHaveURL(/\/templates\?page=2$/);
    await expect(page.locator(`#${focusedId}`)).toBeFocused();
    await expect
      .poll(async () => {
        const restoredScrollTop = await page.evaluate(
          () => window.scrollY,
        );
        return Math.abs(restoredScrollTop - scrollTop);
      })
      .toBeLessThan(5);
  });

  test("browser Back restores the previous filter state", async ({ page }) => {
    const pythonCheckbox = page.locator("#catalog-languages-python");
    await page.locator("summary", { hasText: "Language" }).click();
    await pythonCheckbox.check();
    await expect(page).toHaveURL(/[?&]language=Python(?:&|$)/);

    await page.goBack();

    await expect(page).toHaveURL(/\/templates$/);
    await expect(pythonCheckbox).not.toBeChecked();
  });

  test("agent index documents catalogs and deployment guidance", async ({
    request,
  }) => {
    const response = await request.get("llms.txt");
    expect(response.ok()).toBe(true);
    const guidance = await response.text();

    expect(guidance).toContain("# Awesome azd");
    expect(guidance).toContain(
      "- [Agent templates](https://azure.github.io/awesome-azd/templates.json):",
    );
    expect(guidance).not.toContain("agent-templates.json");
    expect(guidance).toContain(
      'entries with `templateType: "extension.ai.agent"`',
    );
    expect(guidance).toMatch(
      /ask for user approval\r?\n\s+before running deployment commands/,
    );
  });

  test('search "postgresql" narrows results but keeps some', async ({
    page,
  }) => {
    const initial = await resultCount(page);
    const searchInput = page.locator("#catalog-search");

    await searchInput.fill("postgresql");
    await expect(page).not.toHaveURL(/q=postgresql/);
    expect(await resultCount(page)).toBe(initial);
    await searchInput.press("Enter");

    await expect(page).toHaveURL(/q=postgresql/);
    await expect.poll(() => resultCount(page)).not.toBe(initial);
    const filtered = await resultCount(page);
    expect(filtered).toBeGreaterThan(0);
    expect(filtered).toBeLessThan(initial);
  });

  test("filter groups disable values with zero matching templates", async ({
    page,
  }) => {
    await page.goto(
      `templates?type=ai&q=${encodeURIComponent(
        "RAG chat with Azure AI Search + C#",
      )}`,
    );

    await expect(
      page.getByRole("checkbox", { name: /Document Q&A 1/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: /Web apps 1/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: /APIs 1/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: /AI agents 0/ }),
    ).toBeDisabled();
    await expect(
      page.getByRole("checkbox", { name: /Workflow automation 0/ }),
    ).toBeDisabled();
  });

  test("use cases work in search and filters without appearing as card tags", async ({
    page,
  }) => {
    const searchInput = page.locator("#catalog-search");
    await searchInput.fill("Build an AI agent");
    await searchInput.press("Enter");
    await expect.poll(() => resultCount(page)).toBeGreaterThan(0);
    expect(
      (await page.locator("[data-template-tags]").allTextContents()).some(
        (text) => /Build an AI agent|AI agents/.test(text),
      ),
    ).toBe(false);

    await page.goto("templates");
    await expect(resultsStatus(page)).toContainText("templates");
    const aiAgentFilter = page.locator(
      "#catalog-tasks-build-an-ai-agent",
    );
    await aiAgentFilter.check();

    await expect(aiAgentFilter).toBeChecked();
    expect(new URL(page.url()).searchParams.get("task")).toBe(
      "Build an AI agent",
    );
    await expect.poll(() => resultCount(page)).toBeGreaterThan(0);
    expect(
      (await page.locator("[data-template-tags]").allTextContents()).some(
        (text) => /Build an AI agent|AI agents/.test(text),
      ),
    ).toBe(false);
  });

  test("nonsense search shows the empty-state message", async ({ page }) => {
    const searchInput = page.locator("#catalog-search");
    await searchInput.fill("zzzznonexistenttemplate");
    await searchInput.press("Enter");

    await expect(page.getByText("No matching templates")).toBeVisible({
      timeout: 10_000,
    });
  });

  test("loads the public aggregate without GitHub API requests", async ({
    page,
  }) => {
    const githubRequests: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.hostname === "api.github.com") {
        githubRequests.push(url.href);
      }
    });

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute(
      "data-has-hydrated",
      "true",
    );

    await expect(
      page.getByRole("img", {
        name: "12,345 GitHub stars",
      }),
    ).toBeVisible();
    expect(githubRequests).toEqual([]);
  });

  test("language filtering narrows the gallery", async ({ page }) => {
    const initial = await resultCount(page);
    const pythonCheckbox = page.locator("#catalog-languages-python");
    await page.locator("summary", { hasText: "Language" }).click();
    await pythonCheckbox.check();

    await expect(pythonCheckbox).toBeChecked();
    await expect(page).toHaveURL(/[?&]language=Python(?:&|$)/);
    await expect.poll(() => resultCount(page)).not.toBe(initial);
    expect(await resultCount(page)).toBeLessThan(initial);
  });

  test("sort dropdown exposes only Most popular and Latest", async ({
    page,
  }) => {
    const sortDropdown = page.getByRole("combobox", {
      name: "Sort by",
    });
    await sortDropdown.click();
    await expect(
      page.getByRole("option", { name: "Most popular" }),
    ).toBeVisible();
    await expect(
      page.getByRole("option", { name: "Latest" }),
    ).toBeVisible();
    await expect(
      page.getByRole("option", { name: "Old to New" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("option", { name: "Alphabetical (A - Z)" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("option", { name: "Alphabetical (Z - A)" }),
    ).toHaveCount(0);

    await page.getByRole("option", { name: "Latest" }).click();
    await expect(page).toHaveURL(/[?&]sort=newest(?:&|$)/);
    await expect(sortDropdown).toHaveText("Latest");

    await sortDropdown.click();
    await page.getByRole("option", { name: "Most popular" }).click();
    await expect(page).not.toHaveURL(/[?&]sort=/);
    await expect(sortDropdown).toHaveText("Most popular");
  });

  test("start-with-code matches the guided setup flow", async ({ page }) => {
    await page.goto("templates/start-with-code");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Start with your own code",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Prerequisite: Install azd",
      }),
    ).toBeVisible();

    const operatingSystem = page.getByRole("combobox", {
      name: "Operating system",
    });
    await expect(page.locator(".fui-FluentProvider")).toBeVisible();
    await expect(operatingSystem).toHaveValue("windows");
    expect(
      await operatingSystem.evaluate(
        (element) => element.closest(".fui-Select") !== null,
      ),
    ).toBe(true);
    await expect(
      page.getByText("winget install microsoft.azd", { exact: true }),
    ).toBeVisible();

    await operatingSystem.selectOption("macos");
    await expect(
      page.getByText("brew tap azure/azd && brew install azd", {
        exact: true,
      }),
    ).toBeVisible();
    await expectAnalytics(
      page.getByRole("button", { name: "Copy install command" }),
      "Copy Button - Start With Code Page",
      "brew tap azure/azd && brew install azd",
    );
    await expectAnalytics(
      page.getByRole("button", { name: "Copy azd init command" }),
      "Copy Button - Start With Code Page",
      "azd init",
    );
    await expect(
      page.getByLabel(
        "azd init prompt with three options: Scan current directory, Select a template, and Set up with GitHub Copilot (Preview)",
      ),
    ).toBeVisible();
    await expect(
      page.getByText("Scan current directory", { exact: true }).last(),
    ).toBeVisible();
    await expect(
      page.getByText("Set up with GitHub Copilot", { exact: true }).last(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Read the setup guide" }),
    ).toHaveCount(0);
  });

  test("dark-mode copy action hover meets text contrast", async ({ page }) => {
    await page.evaluate(() => localStorage.setItem("theme", "dark"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "dark",
    );
    const copyButton = page.getByRole("button", {
      name: /Copy init command for/,
    }).first();
    await copyButton.hover();

    const contrast = await copyButton.evaluate((element) => {
      const parseColor = (value: string) =>
        (value.match(/[\d.]+/g) ?? [])
          .slice(0, 3)
          .map(Number)
          .map((channel) =>
            value.startsWith("color(srgb") ? channel * 255 : channel,
          );
      const luminance = (channels: number[]) => {
        const [red, green, blue] = channels.map((channel) => {
          const value = channel / 255;
          return value <= 0.03928
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const style = window.getComputedStyle(element);
      const foreground = luminance(parseColor(style.color));
      const background = luminance(parseColor(style.backgroundColor));
      return (
        (Math.max(foreground, background) + 0.05) /
        (Math.min(foreground, background) + 0.05)
      );
    });

    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });

  test("start-with-code preview label meets text contrast", async ({
    page,
  }) => {
    const contrastRatio = () =>
      page
        .getByText("(Preview)", { exact: true })
        .evaluate((element) => {
          const parseColor = (value: string) =>
            (value.match(/[\d.]+/g) ?? [])
              .slice(0, 3)
              .map(Number)
              .map((channel) =>
                value.startsWith("color(srgb")
                  ? channel * 255
                  : channel,
              );
          const luminance = (channels: number[]) => {
            const [red, green, blue] = channels.map((channel) => {
              const value = channel / 255;
              return value <= 0.03928
                ? value / 12.92
                : ((value + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          };
          const style = window.getComputedStyle(element);
          const foreground = luminance(parseColor(style.color));
          const terminal = element.closest("figure");
          if (terminal === null) {
            throw new Error("Expected preview label inside a terminal.");
          }
          const background = luminance(
            parseColor(window.getComputedStyle(terminal).backgroundColor),
          );
          return (
            (Math.max(foreground, background) + 0.05) /
            (Math.min(foreground, background) + 0.05)
          );
        });

    await page.goto("templates/start-with-code");
    expect(await contrastRatio()).toBeGreaterThanOrEqual(4.5);

    await page.evaluate(() => localStorage.setItem("theme", "dark"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "dark",
    );
    expect(await contrastRatio()).toBeGreaterThanOrEqual(4.5);
  });

  test("clearing search restores the full gallery", async ({ page }) => {
    const initial = await resultCount(page);
    const searchInput = page.locator("#catalog-search");
    await searchInput.fill("python");
    await searchInput.press("Enter");
    await expect.poll(() => resultCount(page)).not.toBe(initial);

    const clearSearch = page.getByRole("button", { name: "Clear search" });
    await expect(clearSearch).not.toHaveAttribute("data-m");
    await clearSearch.click();
    await expect.poll(() => resultCount(page)).toBe(initial);
  });

  test("slash focuses search and Escape clears it", async ({ page }) => {
    await page.waitForLoadState("networkidle");
    await expect(
      page.locator(".fui-SearchBox").getByText("/", { exact: true }),
    ).toHaveCount(0);
    await page.keyboard.press("/");
    await expect(page.locator("#catalog-search")).toBeFocused();
    await page.locator("#catalog-search").fill("python");
    await page.keyboard.press("Escape");
    await expect(page.locator("#catalog-search")).toHaveValue("");
  });
});
