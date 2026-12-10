/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import useBaseUrl from "@docusaurus/useBaseUrl";
import Layout from "@theme/Layout";
import styles from "./styles.module.css";
import { useClipboard } from "@site/src/utils/useClipboard";
import {
  getAnalyticsActionId,
  captureAnalyticsAction,
  getCopyButtonAnalyticsData,
  getAnalyticsData,
} from "@site/src/utils/analytics";

/* ─────────── Shared icons ─────────── */
const CopyIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const CheckIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/* ─────────── Copy button ─────────── */
function CopyButton({ text, className, ariaLabel, analyticsData }) {
  const { status: copyStatus, copy, reset } = useClipboard();
  const copied = copyStatus === "copied";
  // Preserve each click's reset deadline until the button unmounts.
  const resetTimeouts = useRef(new Set());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const timeouts = resetTimeouts.current;
    return () => {
      mounted.current = false;
      for (const timeout of timeouts) {
        clearTimeout(timeout);
      }
      timeouts.clear();
    };
  }, []);
  const onClick = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (await copy(text) !== "copied" || !mounted.current) return;
      const timeout = setTimeout(() => {
        resetTimeouts.current.delete(timeout);
        reset();
      }, 2000);
      resetTimeouts.current.add(timeout);
    },
    [text, copy, reset]
  );
  return (
    <button
      type="button"
      className={`${className || ""} ${copied ? styles.copied : ""}`}
      onClick={onClick}
      aria-label={ariaLabel || `Copy ${text} to clipboard`}
      title="Copy to clipboard"
      data-m={analyticsData}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </button>
  );
}

/* ─────────── Hero ─────────── */
const HERO_INSTALL_CMDS = {
  windows: "winget install microsoft.azd",
  mac: "brew install --cask azure/azd/azd",
  linux: "curl -fsSL https://aka.ms/install-azd.sh | bash",
};

const HERO_INSTALL_LABELS = {
  windows: "Windows",
  mac: "macOS",
  linux: "Linux",
};

const MAKE_AZD_COMPATIBLE_URL =
  "https://learn.microsoft.com/azure/developer/azure-developer-cli/make-azd-compatible";
const GETTING_STARTED_ANALYTICS_GROUP = "Getting Started";

// Detect the visitor's OS so the hero install command defaults to the right
// platform. On mobile devices we always default to Windows since the install
// commands are desktop-only anyway. Runs only on the client (guarded by an
// effect) so SSR output stays stable on "windows".
function detectInstallOs() {
  if (typeof navigator === "undefined") return "windows";
  const ua = navigator.userAgent || "";
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  if (isMobile) return "windows";
  // The UA string is the most explicit and observable OS signal and matches
  // the host OS for real visitors. Check it first, falling back to the
  // platform APIs only if the UA has no recognizable hint.
  if (/mac/i.test(ua)) return "mac";
  if (/linux/i.test(ua)) return "linux";
  if (/win/i.test(ua)) return "windows";
  const uaPlatform =
    (navigator.userAgentData && navigator.userAgentData.platform) || "";
  const platform = (uaPlatform || navigator.platform || "").toLowerCase();
  if (platform.includes("mac")) return "mac";
  if (platform.includes("linux")) return "linux";
  return "windows";
}

function HeroSection({ browseUrl }) {
  const [os, setOs] = useState("windows");
  const installPlatformAnalyticsRef = useRef(null);
  useEffect(() => {
    setOs(detectInstallOs());
  }, []);
  const handleOsChange = useCallback((event) => {
    const selectedOs = event.target.value;
    const selectedLabel =
      event.target.selectedOptions[0]?.text ||
      HERO_INSTALL_LABELS[selectedOs] ||
      selectedOs;
    installPlatformAnalyticsRef.current?.setAttribute(
      "data-m",
      getAnalyticsData(
        GETTING_STARTED_ANALYTICS_GROUP,
        getAnalyticsActionId("Install Platform", selectedLabel)
      )
    );
    captureAnalyticsAction(installPlatformAnalyticsRef.current);
    setOs(selectedOs);
  }, []);
  const cmd = HERO_INSTALL_CMDS[os];
  const osLabel = HERO_INSTALL_LABELS[os];
  return (
    <header className={styles.hero}>
      <div className={styles.heroBgGlow} aria-hidden="true" />
      <div className={styles.heroGrid}>
        <div className={styles.heroText}>
          <div className={styles.heroBadge}>
            Open-source CLI &middot; 300+ templates
          </div>
          <h1 className={styles.heroTitle}>
            From code to cloud,
            <br />
            <span className={styles.heroTitleAccent}>in minutes.</span>
          </h1>
          <p className={styles.heroSubtitle}>
            The Azure Developer CLI (
            <code className={styles.inlineCode}>azd</code>) takes your app from
            local dev to Azure&mdash;provisioning infrastructure and deploying
            code with a single command:{" "}
            <code className={styles.inlineCode}>azd up</code>.
          </p>

          <div className={styles.heroInstall}>
            <div className={styles.heroInstallDropdown}>
              <select
                value={os}
                onChange={handleOsChange}
                aria-label="Select operating system"
              >
                <option value="windows">Windows</option>
                <option value="mac">macOS</option>
                <option value="linux">Linux</option>
              </select>
              <button
                ref={installPlatformAnalyticsRef}
                type="button"
                hidden
                data-testid="install-platform-analytics"
                data-m={getAnalyticsData(
                  GETTING_STARTED_ANALYTICS_GROUP,
                  getAnalyticsActionId("Install Platform", osLabel)
                )}
              >
                Install platform selection
              </button>
            </div>
            <code className={styles.heroInstallCmd}>{cmd}</code>
            <CopyButton
              text={cmd}
              className={styles.heroInstallCopy}
              ariaLabel={`Copy install command for ${osLabel}`}
              analyticsData={getCopyButtonAnalyticsData(
                "azd install",
                GETTING_STARTED_ANALYTICS_GROUP,
                cmd
              )}
            />
          </div>

          <div className={styles.heroActions}>
            <a
              href="#deploy-steps"
              className={styles.btnPrimary}
              data-m={getAnalyticsData(
                GETTING_STARTED_ANALYTICS_GROUP,
                "Get Started"
              )}
            >
              Get Started
            </a>
            <a
              href={browseUrl}
              className={styles.btnSecondary}
              data-m={getAnalyticsData(
                GETTING_STARTED_ANALYTICS_GROUP,
                "Browse Templates"
              )}
            >
              Browse templates
            </a>
          </div>

          <a
            href="https://aka.ms/azd"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.heroDocsLink}
            data-m={getAnalyticsData(
              GETTING_STARTED_ANALYTICS_GROUP,
              "Read Full Docs"
            )}
          >
            Read the full docs &rarr;
          </a>
        </div>
      </div>
    </header>
  );
}

/* ─────────── Terminal demo ─────────── */
function BlinkingCursor() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = setInterval(() => setOn((v) => !v), 530);
    return () => clearInterval(id);
  }, []);
  return (
    <span
      className={styles.terminalCursor}
      data-on={on ? "true" : "false"}
      aria-hidden="true"
    />
  );
}

function TerminalDemo() {
  return (
    <div className={styles.terminal}>
      <div className={styles.terminalTitlebar}>
        <div className={styles.terminalTab}>
          <svg
            className={styles.terminalTabIcon}
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path
              d="M2 2.5A1.5 1.5 0 0 1 3.5 1h9A1.5 1.5 0 0 1 14 2.5v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13.5v-11Zm1.5-.5a.5.5 0 0 0-.5.5v11a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5v-11a.5.5 0 0 0-.5-.5h-9Z"
              fill="currentColor"
            />
            <path
              d="M4.65 5.1a.5.5 0 0 1 .7-.05l3 2.5a.5.5 0 0 1 0 .77l-3 2.5a.5.5 0 1 1-.64-.77L7.22 7.93 4.7 5.83a.5.5 0 0 1-.05-.73ZM8.5 10.5a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 0 1H9a.5.5 0 0 1-.5-.5Z"
              fill="currentColor"
            />
          </svg>
          <span className={styles.terminalTabLabel}>PowerShell</span>
          <span className={styles.terminalTabClose} aria-hidden="true">
            ✕
          </span>
        </div>
        <span className={styles.terminalNewTab} aria-hidden="true">
          +
        </span>
        <span className={styles.terminalTabSpace} />
        <span className={styles.terminalWinBtn} aria-hidden="true">
          &#x2014;
        </span>
        <span className={styles.terminalWinBtn} aria-hidden="true">
          &#x25A1;
        </span>
        <span className={styles.terminalWinBtn} aria-hidden="true">
          &#x2715;
        </span>
      </div>
      <div className={styles.terminalBody}>
        <div>
          <span className={styles.prompt}>$</span>{" "}
          <span className={styles.termCmd}>
            azd init -t remote-mcp-functions-typescript
          </span>
        </div>
        <div className={styles.output}>Initializing an app to run on Azure...</div>
        <div className={styles.output}>Downloading template...</div>
        <div className={styles.success}>SUCCESS: New project initialized!</div>
        <br />
        <div>
          <span className={styles.prompt}>$</span>{" "}
          <span className={styles.termCmd}>azd up</span>
        </div>
        <div className={styles.output}>
          Provisioning Azure resources...
        </div>
        <div className={styles.output}>Deploying services...</div>
        <div className={styles.success}>
          {"  "}(✓) Done:{" "}
          <span className={styles.termText}>Deploying service api</span>
        </div>
        <div className={styles.termText}>
          {"  "}- Endpoint:{" "}
          <span className={styles.url}>https://my-app.azurewebsites.net/</span>
        </div>
        <div className={styles.success}>
          SUCCESS: Your application was provisioned and deployed to Azure.
        </div>
        <br />
        <div>
          <span className={styles.prompt}>$</span>{" "}
          <BlinkingCursor />
        </div>
      </div>
    </div>
  );
}

/* ─────────── What is azd? ─────────── */
const WHY_CHECKLIST = [
  "Initialize from 300+ production-ready templates",
  "Provision infrastructure (Bicep or Terraform)",
  "Build, package, and deploy your app",
  "Set up CI/CD pipelines automatically",
  "Monitor with Azure Application Insights",
];

function WhatIsAzd() {
  return (
    <section className={styles.whySection}>
      <div className={styles.container}>
        <div className={styles.whyLayout}>
          <div className={styles.whyContent}>
            <div className={styles.whyHeading}>
              <div className={styles.sectionLabel}>
                What is the Azure Developer CLI?
              </div>
              <h2 className={styles.whyTitle}>
                The fastest path to running your app on Azure
              </h2>
              <p className={styles.whyParagraph}>
                <strong>azd</strong> is an open-source command-line tool that
                gets your application running on Azure in minutes.
              </p>
            </div>
            <div className={styles.whyChecklist}>
              {WHY_CHECKLIST.map((item) => (
                <div key={item} className={styles.whyChecklistItem}>
                  <span className={styles.whyCheck} aria-hidden="true">
                    ✓
                  </span>{" "}
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.whyDemo}>
            <TerminalDemo />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────── Deploy Steps ─────────── */
const STEPS = [
  {
    number: "1",
    title: "Pick a template",
    description:
      "Browse 300+ templates. This one creates a remote MCP server with TypeScript and Azure Functions.",
    command: "azd init -t remote-mcp-functions-typescript",
    analyticsAction: "azd init",
  },
  {
    number: "2",
    title: "Deploy to Azure",
    description:
      "Provisions infrastructure, builds your code, and deploys — all in one command.",
    command: "azd up",
    analyticsAction: "azd up",
  },
];

function DeploySteps() {
  return (
    <section id="deploy-steps" className={styles.section}>
      <div className={styles.container}>
        <div className={styles.sectionLabel}>Initialize &amp; Deploy</div>
        <h2 className={styles.sectionHeading}>Go live on Azure in two steps</h2>
        <p className={styles.sectionSubtext}>
          Pick a template, run two commands, and your app is live.
        </p>
        <div className={styles.stepsGrid}>
          {STEPS.map((step) => (
            <div key={step.number} className={styles.stepCard}>
              <div className={styles.stepHeader}>
                <div className={styles.stepNum}>{step.number}</div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
              </div>
              <p className={styles.stepDescription}>{step.description}</p>
              <div className={styles.stepCmd}>
                <code>{step.command}</code>
                <CopyButton
                  text={step.command}
                  className={styles.cmdCopy}
                  analyticsData={getCopyButtonAnalyticsData(
                    step.analyticsAction,
                    GETTING_STARTED_ANALYTICS_GROUP,
                    step.command
                  )}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────── Featured templates ─────────── */
const TEMPLATES = [
  {
    title: "RAG chat app with Azure OpenAI and Azure AI Search",
    description:
      "A RAG sample app using Azure AI Search for retrieval and Azure OpenAI to power ChatGPT-style and Q&A experiences over your data.",
    command: "azd init -t azure-search-openai-demo",
    source: "https://github.com/Azure-Samples/azure-search-openai-demo",
    tags: ["Python", "Azure OpenAI", "AI Search"],
  },
  {
    title: "RAG on PostgreSQL",
    description:
      "A RAG app to ask questions about rows in a database table. Deployable on Azure Container Apps with PostgreSQL Flexible Server.",
    command: "azd init -t rag-postgres-openai-python",
    source: "https://github.com/Azure-Samples/rag-postgres-openai-python",
    tags: ["Python", "Azure OpenAI", "PostgreSQL"],
  },
  {
    title: "Remote MCP Functions with TypeScript",
    description:
      "Build and deploy a custom remote Model Context Protocol server using Azure Functions and TypeScript.",
    command: "azd init -t remote-mcp-functions-typescript",
    source: "https://github.com/Azure-Samples/remote-mcp-functions-typescript",
    tags: ["TypeScript", "Azure Functions", "MCP"],
  },
];

function FeaturedTemplates({ browseUrl }) {
  return (
    <section className={styles.templatesSection}>
      <div className={styles.container}>
        <div className={styles.sectionLabel}>Explore</div>
        <h2 className={styles.sectionHeading}>Start with a featured template</h2>
        <p className={styles.sectionSubtext}>
          Battle-tested templates that are great for your first deploy.
        </p>
        <div className={styles.templatesGrid}>
          {TEMPLATES.map((tmpl) => (
            <div key={tmpl.title} className={styles.templateCard}>
              <h3 className={styles.templateTitle}>
                <a
                  href={tmpl.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.templateTitleLink}
                  data-m={getAnalyticsData(
                    GETTING_STARTED_ANALYTICS_GROUP,
                    getAnalyticsActionId("Open Template", tmpl.title)
                  )}
                >
                  {tmpl.title}
                </a>
              </h3>
              <p className={styles.templateDesc}>{tmpl.description}</p>
              <div className={styles.stepCmd}>
                <code>{tmpl.command}</code>
                <CopyButton
                  text={tmpl.command}
                  className={styles.cmdCopy}
                  analyticsData={getCopyButtonAnalyticsData(
                    "azd init",
                    GETTING_STARTED_ANALYTICS_GROUP,
                    tmpl.command
                  )}
                />
              </div>
              <div className={styles.templateTags}>
                {tmpl.tags.map((tag) => (
                  <span key={tag} className={styles.templateTag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className={styles.templatesCta}>
          <p>
            Explore more templates, learn advanced azd features, or contribute
            your own template to the gallery.
          </p>
          <a
            href={browseUrl}
            className={styles.btnPrimary}
            data-m={getAnalyticsData(
              GETTING_STARTED_ANALYTICS_GROUP,
              "Browse All Templates"
            )}
          >
            Browse all 300+ templates
          </a>
        </div>
      </div>
    </section>
  );
}

/* ─────────── FAQ ─────────── */
const FAQS = [
  {
    q: "What languages and frameworks does azd support?",
    a: (
      <>
        azd supports <strong>any language</strong>&mdash;Python,
        JavaScript/TypeScript, .NET, Java, Go, and more. Templates exist for
        React, Next.js, Django, Flask, Spring Boot, ASP.NET, and many other
        frameworks. You can also{" "}
        <a
          href={MAKE_AZD_COMPATIBLE_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-m={getAnalyticsData("FAQ", MAKE_AZD_COMPATIBLE_URL)}
        >
          make any project azd-compatible
        </a>
        .
      </>
    ),
  },
  {
    q: "Is azd free to use?",
    a: (
      <>
        Yes! azd is completely <strong>free and open-source</strong>. You only
        pay for the Azure resources your app uses. Many templates work within
        the{" "}
        <a
          href="https://azure.microsoft.com/free/"
          target="_blank"
          rel="noopener noreferrer"
          data-m={getAnalyticsData("FAQ", "https://azure.microsoft.com/free/")}
        >
          Azure free tier
        </a>
        .
      </>
    ),
  },
  {
    q: "How do I clean up resources after testing?",
    a: (
      <>
        Run <code>azd down</code> to delete all Azure resources created by your
        template. This helps avoid unexpected charges. You can also use{" "}
        <code>azd down --purge</code> to permanently delete soft-deleted
        resources.
      </>
    ),
  },
  {
    q: "Can I use azd with my existing project?",
    a: (
      <>
        Absolutely. Run <code>azd init</code> in your project directory and
        follow the prompts to add the necessary configuration. See the{" "}
        <a
          href={MAKE_AZD_COMPATIBLE_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-m={getAnalyticsData("FAQ", MAKE_AZD_COMPATIBLE_URL)}
        >
          making your project azd-compatible
        </a>{" "}
        guide.
      </>
    ),
  },
  {
    q: "How do I update azd to the latest version?",
    a: (
      <>
        Run <code>azd update</code> on Windows, macOS, and Linux to get the
        latest version.
      </>
    ),
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`${styles.faqItem} ${open ? styles.faqItemOpen : ""}`}>
      <button
        type="button"
        className={styles.faqQuestion}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        data-m={getAnalyticsData("FAQ", q)}
      >
        <span>{q}</span>
        <span className={styles.faqArrow} aria-hidden="true">
          ▼
        </span>
      </button>
      <div className={styles.faqAnswer}>
        <div className={styles.faqAnswerInner}>{a}</div>
      </div>
    </div>
  );
}

function Faq() {
  return (
    <section className={styles.faqSection}>
      <div className={styles.container}>
        <div className={styles.sectionLabel}>Common Questions</div>
        <h2 className={styles.sectionHeading}>Frequently asked questions</h2>
        <div className={styles.faqList}>
          {FAQS.map((item, i) => (
            <FaqItem key={i} {...item} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────── Page ─────────── */
export default function GettingStarted() {
  const { siteConfig } = useDocusaurusContext();
  const browseUrl = useBaseUrl("/templates");
  return (
    <Layout
      title={`Get Started with ${siteConfig.title}`}
      description="Get started with the Azure Developer CLI — deploy your app to Azure in minutes."
    >
      <main className={styles.main}>
        <HeroSection browseUrl={browseUrl} />
        <WhatIsAzd />
        <DeploySteps />
        <FeaturedTemplates browseUrl={browseUrl} />
        <Faq />
      </main>
    </Layout>
  );
}
