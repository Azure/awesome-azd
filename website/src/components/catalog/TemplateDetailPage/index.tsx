/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

import React from "react";
import Head from "@docusaurus/Head";
import Link from "@docusaurus/Link";
import { useHistory, useLocation } from "@docusaurus/router";
import useBaseUrl from "@docusaurus/useBaseUrl";
import useIsBrowser from "@docusaurus/useIsBrowser";
import Layout from "@theme/Layout";
import {
  Button,
  Card,
  Table,
  TableBody,
  TableCell,
  TableCellLayout,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Tag,
  Text,
} from "@fluentui/react-components";
import {
  ArrowLeft16Regular,
  Calculator16Regular,
  Code16Regular,
  Copy16Regular,
  Cube16Regular,
  Open16Regular,
  Star16Regular,
  Tag16Regular,
} from "@fluentui/react-icons";
import type {
  CatalogResource,
  CatalogTemplateDetail,
} from "../../../catalog/catalogTypes";
import { useRuntimeRepositoryStars } from "../../../catalog/useRuntimeRepositoryMetrics";
import {
  getCopyButtonAnalyticsData,
  getPageAnalyticsData,
  getTemplateAnalyticsId,
} from "../../../utils/analytics";
import { getGalleryReturnLocation } from "../../../utils/galleryNavigation";
import { serializeStructuredData } from "../../../utils/structuredData";
import { getOpenInVSCodeUrl } from "../../../utils/vscode";
import SiteFluentProvider from "../../SiteFluentProvider";
import CopyAction from "../CopyAction";
import styles from "./styles.module.css";

type TemplatePageData = {
  template: CatalogTemplateDetail;
};

const starFormatter = new Intl.NumberFormat("en-US");
const compactStarFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const siteBaseUrl = "https://azure.github.io/awesome-azd";
const TEMPLATE_DETAIL_ANALYTICS_PAGE = "Template Detail Page";

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function absoluteAssetUrl(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  if (/^https?:\/\//i.test(value)) {
    return value;
  }
  return `${siteBaseUrl}/${value.replace(/^\.?\//, "")}`;
}

function localAssetPath(value: string): string {
  return value.startsWith("./") ? `/${value.slice(2)}` : value;
}

function DetailMediaSection({
  src,
  alt,
  imageClassName,
  sectionClassName,
  ariaLabel,
  heading,
}: {
  src: string;
  alt: string;
  imageClassName: string;
  sectionClassName: string;
  ariaLabel?: string;
  heading?: string;
}): React.JSX.Element | null {
  const [unavailable, setUnavailable] = React.useState(false);
  const external = /^https?:\/\//i.test(src);
  const localUrl = useBaseUrl(external ? "/" : localAssetPath(src));

  if (unavailable) {
    return null;
  }

  return (
    <section className={sectionClassName} aria-label={ariaLabel}>
      {heading ? (
        <Text
          as="h2"
          size={500}
          weight="semibold"
          className={styles.sectionHeading}
        >
          {heading}
        </Text>
      ) : null}
      <div className={styles.mediaFrame}>
        <img
          className={imageClassName}
          src={external ? src : localUrl}
          alt={alt}
          loading="lazy"
          onError={() => setUnavailable(true)}
        />
      </div>
    </section>
  );
}

function ResourceIcon({
  resource,
}: {
  resource: CatalogResource;
}): React.JSX.Element | null {
  const lightIcon = resource.icon;
  const darkIcon = resource.darkModeIcon;
  const lightUrl = useBaseUrl(
    lightIcon ? localAssetPath(lightIcon) : "/img/logo.png",
  );
  const darkUrl = useBaseUrl(
    darkIcon ? localAssetPath(darkIcon) : "/img/logo.png",
  );

  if (!lightIcon) {
    return null;
  }

  return (
    <span className={styles.resourceIcon} aria-hidden="true">
      <img className={styles.lightIcon} src={lightUrl} alt="" />
      {darkIcon ? (
        <img className={styles.darkIcon} src={darkUrl} alt="" />
      ) : null}
    </span>
  );
}

function TemplateStarCount({
  stars,
}: {
  stars?: number;
}): React.JSX.Element | null {
  if (stars === undefined) {
    return null;
  }

  const formattedStars = starFormatter.format(stars);
  const starLabel = `${formattedStars} GitHub ${
    stars === 1 ? "star" : "stars"
  }`;

  return (
    <span
      className={styles.repositoryStars}
      data-repository-stars
      role="img"
      aria-label={starLabel}
      title={starLabel}
    >
      <Star16Regular aria-hidden="true" />
      <span aria-hidden="true">
        {compactStarFormatter.format(stars)}
      </span>
    </span>
  );
}

function getDetailAnalyticsData(group: string, templateTitle: string): string {
  return getPageAnalyticsData(
    group,
    TEMPLATE_DETAIL_ANALYTICS_PAGE,
    getTemplateAnalyticsId("Template detail", templateTitle),
  );
}

function AuthorByline({
  authors,
  authorUrls,
  templateTitle,
}: {
  authors: readonly string[];
  authorUrls: readonly string[];
  templateTitle: string;
}): React.JSX.Element {
  return (
    <span className={styles.authors}>
      {authors.map((author, index) => {
        const url = authorUrls[index];
        const separator = index === 0 ? null : ", ";
        return (
          <React.Fragment key={`${author}-${url ?? index}`}>
            {separator}
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                data-m={getPageAnalyticsData(
                  "Template Author",
                  TEMPLATE_DETAIL_ANALYTICS_PAGE,
                  getTemplateAnalyticsId(
                    `Template detail (${author})`,
                    templateTitle,
                  ),
                )}
              >
                {author}
              </a>
            ) : (
              author
            )}
          </React.Fragment>
        );
      })}
    </span>
  );
}

function SummaryItem({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className={styles.summaryItem}>
      <dt className={styles.summaryLabel}>
        <span className={styles.summaryIcon} aria-hidden="true">
          {icon}
        </span>
        {label}
      </dt>
      <dd className={styles.summaryValue}>{children}</dd>
    </div>
  );
}

function TagList({
  values,
}: {
  values: readonly string[];
}): React.JSX.Element {
  return (
    <div className={styles.tags}>
      {values.map((value) => (
        <Tag
          key={value}
          appearance="outline"
          shape="circular"
          size="small"
        >
          {value}
        </Tag>
      ))}
    </div>
  );
}

function InitCommand({
  command,
}: {
  command: string;
}): React.JSX.Element {
  const match = /^(azd init)\s+(-t)\s+(.+)$/.exec(command);
  if (!match) {
    return <code>{command}</code>;
  }

  return (
    <code>
      <span>{match[1]}</span>{" "}
      <span className={styles.commandFlag}>{match[2]}</span>{" "}
      <span className={styles.commandTemplate}>{match[3]}</span>
    </code>
  );
}

function GetStartedCard({
  template,
}: {
  template: CatalogTemplateDetail;
}): React.JSX.Element {
  const vscodeUrl = getOpenInVSCodeUrl(template.source);
  const codespacesUrl = `https://codespaces.new/${template.repository}`;
  const vscodeIconUrl = useBaseUrl("/img/vscode.svg");

  return (
    <Card
      appearance="outline"
      className={`${styles.sideCard} ${styles.getStartedCard}`}
      aria-labelledby="get-started-heading"
    >
      <Text
        as="h2"
        id="get-started-heading"
        size={500}
        weight="semibold"
        className={styles.sideHeading}
      >
        Get started
      </Text>
      <div className={styles.command}>
        <InitCommand command={template.initCommand} />
        <CopyAction
          value={template.initCommand}
          idleLabel={`Copy init command for ${template.title}`}
          copiedLabel={`Copied init command for ${template.title}`}
          className={styles.copyCommand}
          analyticsData={getCopyButtonAnalyticsData(
            TEMPLATE_DETAIL_ANALYTICS_PAGE,
            template.initCommand,
          )}
        >
          <Copy16Regular aria-hidden="true" />
        </CopyAction>
      </div>
      <Text as="p" className={styles.getStartedText}>
        <span>
          Use the Azure Developer CLI (azd) to deploy this template.
        </span>
        <a
          href="https://aka.ms/azd"
          target="_blank"
          rel="noopener noreferrer"
          data-m={getDetailAnalyticsData("Learn About azd", template.title)}
        >
          Learn more about azd <Open16Regular aria-hidden="true" />
        </a>
      </Text>
      <div className={styles.orDivider} role="separator" aria-label="or">
        <span />
        <span className={styles.orLabel}>or</span>
        <span />
      </div>
      <div className={styles.actionStack}>
        <Button
          as="a"
          href={vscodeUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open in VS Code for the Web"
          appearance="primary"
          data-m={getDetailAnalyticsData("Open in VS Code", template.title)}
          icon={
            <img
              className={styles.vscodeIcon}
              src={vscodeIconUrl}
              alt=""
              aria-hidden="true"
            />
          }
        >
          Open in VS Code for the Web
        </Button>
        <Button
          as="a"
          href={codespacesUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open in GitHub Codespaces"
          appearance="secondary"
          data-m={getDetailAnalyticsData(
            "Open in GitHub Codespaces",
            template.title,
          )}
          icon={<Open16Regular aria-hidden="true" />}
        >
          Open in GitHub Codespaces
        </Button>
      </div>
    </Card>
  );
}

function SummaryCard({
  template,
}: {
  template: CatalogTemplateDetail;
}): React.JSX.Element {
  const summaryTags = unique([
    ...template.tasks,
    ...template.services,
    ...template.models,
  ]);

  return (
    <Card
      appearance="outline"
      className={styles.sideCard}
      aria-labelledby="summary-heading"
    >
      <Text
        as="h2"
        id="summary-heading"
        size={500}
        weight="semibold"
        className={styles.sideHeading}
      >
        Summary
      </Text>
      <dl className={styles.summary}>
        <SummaryItem
          icon={<Code16Regular />}
          label="Languages"
        >
          {template.languages.length > 0
            ? template.languages.join(", ")
            : "Bring your own code"}
        </SummaryItem>

        {template.models.length > 0 ? (
          <SummaryItem
            icon={<Cube16Regular />}
            label="Models"
          >
            {template.models.join(", ")}
          </SummaryItem>
        ) : null}

        {summaryTags.length > 0 ? (
          <SummaryItem icon={<Tag16Regular />} label="Tags">
            <TagList values={summaryTags} />
          </SummaryItem>
        ) : null}

        <SummaryItem
          icon={<Calculator16Regular />}
          label="Estimated cost"
        >
          <a
            href="https://azure.microsoft.com/pricing/calculator/"
            target="_blank"
            rel="noopener noreferrer"
            data-m={getDetailAnalyticsData(
              "Pricing Calculator",
              template.title,
            )}
          >
            Pricing calculator <Open16Regular aria-hidden="true" />
          </a>
        </SummaryItem>
      </dl>
    </Card>
  );
}

export default function TemplateDetailPage({
  templatePage,
}: {
  templatePage: TemplatePageData;
}): React.JSX.Element {
  const { template } = templatePage;
  const stars = useRuntimeRepositoryStars(
    template.repository,
    template.stars,
  );
  const history = useHistory();
  const location = useLocation();
  const isBrowser = useIsBrowser();
  const templatesUrl = useBaseUrl("/templates");
  const galleryReturnLocation = isBrowser
    ? getGalleryReturnLocation(location.state)
    : undefined;
  const returnUrl =
    galleryReturnLocation === undefined
      ? templatesUrl
      : `${galleryReturnLocation.pathname}${galleryReturnLocation.search}${galleryReturnLocation.hash}`;
  const screenshot = template.screenshot;
  const canonicalUrl = `${siteBaseUrl}${template.detailPath}`;
  const pageTitle = `${template.title} | Awesome azd`;
  const socialImage = absoluteAssetUrl(
    template.preview ??
      template.screenshot ??
      template.architectureDiagram,
  );
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: template.title,
    description: template.description,
    url: canonicalUrl,
    codeRepository: template.source,
    programmingLanguage: template.languages,
    keywords: unique([
      ...template.tasks,
      ...template.services,
      ...template.models,
    ]).join(", "),
    ...(socialImage ? { image: socialImage } : {}),
  };
  const [owner, repositoryName] = new URL(template.source).pathname
    .split("/")
    .filter(Boolean);

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <link rel="canonical" href={canonicalUrl} />
        <meta name="description" content={template.description} />
        <meta property="og:type" content="article" />
        <meta property="og:site_name" content="Awesome azd" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={template.description} />
        <meta property="og:url" content={canonicalUrl} />
        {socialImage ? (
          <meta property="og:image" content={socialImage} />
        ) : null}
        <meta
          name="twitter:card"
          content={socialImage ? "summary_large_image" : "summary"}
        />
        <meta name="twitter:title" content={pageTitle} />
        <meta
          name="twitter:description"
          content={template.description}
        />
        {socialImage ? (
          <meta name="twitter:image" content={socialImage} />
        ) : null}
        <script type="application/ld+json">
          {serializeStructuredData(structuredData)}
        </script>
      </Head>
      <Layout>
        <SiteFluentProvider className={styles.fluentProvider}>
          <main className={styles.page}>
            <div className={styles.container}>
              <div className={styles.breadcrumb}>
                <Link
                  to={returnUrl}
                  className={styles.backLink}
                  data-m={getDetailAnalyticsData(
                    "Back to Templates",
                    template.title,
                  )}
                  onClick={(event) => {
                    if (
                      galleryReturnLocation === undefined ||
                      event.defaultPrevented ||
                      event.button !== 0 ||
                      event.ctrlKey ||
                      event.metaKey ||
                      event.shiftKey ||
                      event.altKey
                    ) {
                      return;
                    }
                    event.preventDefault();
                    history.push(galleryReturnLocation);
                  }}
                >
                  <ArrowLeft16Regular aria-hidden="true" />
                  Back to templates
                </Link>
              </div>

              <div className={styles.layout}>
                <div className={styles.content}>
                  <header className={styles.hero}>
                    <div className={styles.repositoryMeta}>
                      <a
                        href={template.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-m={getPageAnalyticsData(
                          "View on GitHub",
                          TEMPLATE_DETAIL_ANALYTICS_PAGE,
                          getTemplateAnalyticsId(
                            "Template detail repository link",
                            template.title,
                          ),
                        )}
                      >
                        {owner} / {repositoryName}
                      </a>
                      <TemplateStarCount stars={stars} />
                    </div>
                    <Text
                      as="h1"
                      size={800}
                      weight="semibold"
                      className={styles.title}
                    >
                      {template.title}
                    </Text>
                    <div className={styles.byline}>
                      <span>
                        by{" "}
                        <AuthorByline
                          authors={template.authors}
                          authorUrls={template.authorUrls}
                          templateTitle={template.title}
                        />
                      </span>
                      <span aria-hidden="true">•</span>
                      <a
                        href={template.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-m={getDetailAnalyticsData(
                          "View on GitHub",
                          template.title,
                        )}
                      >
                        View on GitHub
                      </a>
                    </div>
                    <Text as="p" size={400} className={styles.description}>
                      {template.description}
                    </Text>
                  </header>

                  {screenshot ? (
                    <DetailMediaSection
                      key={screenshot}
                      sectionClassName={styles.previewSection}
                      aria-label="Application preview"
                      imageClassName={styles.screenshot}
                      src={screenshot}
                      alt={`Application screenshot for ${template.title}`}
                    />
                  ) : null}

                  {template.architectureDiagram ? (
                    <DetailMediaSection
                      key={template.architectureDiagram}
                      sectionClassName={styles.section}
                      heading="Architecture"
                      imageClassName={styles.architecture}
                      src={template.architectureDiagram}
                      alt={`Architecture diagram for ${template.title}`}
                    />
                  ) : null}

                  {template.resources.length > 0 ? (
                    <section className={styles.section}>
                      <Text
                        as="h2"
                        size={500}
                        weight="semibold"
                        className={styles.sectionHeading}
                      >
                        Resources included
                      </Text>
                      <div className={styles.resourceTableFrame}>
                        <Table
                          className={styles.resourceTable}
                          aria-label="Resources included"
                          size="medium"
                        >
                          <TableHeader>
                            <TableRow>
                              <TableHeaderCell>
                                Resource
                              </TableHeaderCell>
                              <TableHeaderCell>
                                Description
                              </TableHeaderCell>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {template.resources.map((resource) => (
                              <TableRow key={resource.id}>
                                <TableCell>
                                  <TableCellLayout
                                    media={
                                      <ResourceIcon
                                        resource={resource}
                                      />
                                    }
                                  >
                                    {resource.label}
                                  </TableCellLayout>
                                </TableCell>
                                <TableCell>
                                  {resource.description}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </section>
                  ) : null}
                </div>

                <aside className={styles.sidebar}>
                  <GetStartedCard template={template} />
                  <SummaryCard template={template} />
                </aside>
              </div>
            </div>
          </main>
        </SiteFluentProvider>
      </Layout>
    </>
  );
}
