/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

import React from "react";
import { useHistory } from "@docusaurus/router";
import {
  Accordion,
  Button,
  type AccordionToggleEventHandler,
} from "@fluentui/react-components";
import type { Location } from "history";
import { unsortedExtensions } from "../../../data/extensions";
import { Tags, type TagType } from "../../../data/tags";
import { captureGalleryNavigationState } from "../../../utils/galleryNavigation";
import {
  countExtensionTags,
  type ExtensionTagCounts,
} from "../../../utils/galleryTags";
import { clearSearchFilters } from "../../../utils/galleryQuery";
import { getPageAnalyticsData } from "../../../utils/analytics";
import controlStyles from "../../GalleryControls/styles.module.css";
import ShowcaseTagSelect from "../ShowcaseTagSelect";
import ExtensionFilterSection from "./ExtensionFilterSection";
import styles from "./styles.module.css";

const hiddenExtensionTags = new Set<string>([
  "new",
  "popular",
  "aicollection",
  "msft",
]);
const sortedTags = (Object.keys(Tags) as TagType[]).sort();
const allTagCounts = countExtensionTags(unsortedExtensions);
const generalTags = sortedTags.filter(
  (tag) =>
    Tags[tag].type === undefined &&
    !hiddenExtensionTags.has(tag) &&
    (allTagCounts[tag] ?? 0) > 0,
);
const capabilityTags = sortedTags.filter(
  (tag) =>
    Tags[tag].type === "Extension Capability" &&
    (allTagCounts[tag] ?? 0) > 0,
);
const capabilitiesSectionId = "capabilities";

export default function ExtensionFilters({
  tagCounts,
  location,
  selectedTags,
}: {
  tagCounts: ExtensionTagCounts;
  location: Location;
  selectedTags: TagType[];
}) {
  const [openItems, setOpenItems] = React.useState<string[]>([
    capabilitiesSectionId,
  ]);
  const history = useHistory();
  const handleToggle: AccordionToggleEventHandler<string> = (_event, data) => {
    setOpenItems(data.openItems);
  };
  const clearAll = () => {
    history.push({
      ...location,
      search: clearSearchFilters(location.search),
      state: captureGalleryNavigationState(),
    });
  };

  return (
    <Accordion
      className={styles.filterAccordion}
      openItems={openItems}
      onToggle={handleToggle}
      multiple
      collapsible
    >
      <div className={styles.filterCollections}>
        <div className={styles.filterTop}>
          <h2 className={styles.filterBy}>Filter extensions</h2>
          <Button
            appearance="transparent"
            size="small"
            className={controlStyles.clearAll}
            data-m={getPageAnalyticsData(
              "Clear All",
              "Extension Gallery",
              "Extensions",
            )}
            onClick={clearAll}
          >
            Clear all
          </Button>
        </div>
        {generalTags.map((tag) => (
          <div
            key={`showcase_checkbox_key_${tag}`}
            className={`${styles.checkboxListItem} ${styles.curatedCheckbox}`}
          >
            <ShowcaseTagSelect
              id={`showcase_checkbox_id_${tag}`}
              tag={tag}
              label={Tags[tag].label}
              selectedTags={selectedTags}
              location={location}
              count={tagCounts[tag] ?? 0}
            />
          </div>
        ))}
      </div>
      {capabilityTags.length > 0 ? (
        <ExtensionFilterSection
          title="Capabilities"
          value={capabilitiesSectionId}
          tags={capabilityTags}
          selectedTags={selectedTags}
          location={location}
          tagCounts={tagCounts}
        />
      ) : null}
    </Accordion>
  );
}
