/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

import React from "react";
import {
  Dropdown,
  Label,
  Option,
  Text,
  type DropdownProps,
} from "@fluentui/react-components";
import { EXTENSION_SORT_OPTIONS } from "@site/src/utils/gallerySorting";
import {
  captureAnalyticsAction,
  getPageAnalyticsData,
} from "@site/src/utils/analytics";
import controlStyles from "../../GalleryControls/styles.module.css";
import { ExtensionSearchBox } from "../ExtensionGalleryHeader";
import styles from "./styles.module.css";

export function ExtensionResultsStatus({
  totalItems,
  startIndex,
  endIndex,
}: {
  totalItems: number;
  startIndex: number;
  endIndex: number;
}): React.JSX.Element {
  const currentStart = totalItems > 0 ? startIndex + 1 : 0;
  const currentEnd = Math.min(endIndex, totalItems);
  const countLabel =
    totalItems === 0
      ? "0 extensions"
      : totalItems === 1
        ? "1 extension"
        : `${currentStart}–${currentEnd} of ${totalItems} extensions`;

  return (
    <Text
      className={styles.viewingStatus}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      size={300}
    >
      {countLabel}
    </Text>
  );
}

export default function ExtensionResultsToolbar({
  selectedSortOptions,
  onSortSelect,
}: {
  selectedSortOptions: string[];
  onSortSelect: NonNullable<DropdownProps["onOptionSelect"]>;
}): React.JSX.Element {
  const selectedSort =
    selectedSortOptions[0] ?? EXTENSION_SORT_OPTIONS[2];
  const sortSelectRef = React.useRef<HTMLButtonElement>(null);
  const handleSortSelect: NonNullable<DropdownProps["onOptionSelect"]> = (
    event,
    data,
  ) => {
    const selectedOption =
      data.selectedOptions[0] ?? EXTENSION_SORT_OPTIONS[2];
    sortSelectRef.current?.setAttribute(
      "data-m",
      getPageAnalyticsData(
        "Sort",
        "Extension Gallery",
        selectedOption,
      ),
    );
    captureAnalyticsAction(sortSelectRef.current);
    onSortSelect(event, data);
  };

  return (
    <div className={styles.discoveryBar}>
      <div className={styles.searchGroup}>
        <ExtensionSearchBox />
      </div>
      <div className={styles.sortControls}>
        <Label
          htmlFor="extension-sort"
          id="extension-sort-label"
          size="small"
          weight="semibold"
          className={controlStyles.sortLabel}
        >
          Sort by
        </Label>
        <Dropdown
          id="extension-sort"
          className={controlStyles.sortControl}
          appearance="outline"
          selectedOptions={[selectedSort]}
          value={selectedSort}
          aria-labelledby="extension-sort-label"
          onOptionSelect={handleSortSelect}
        >
          {EXTENSION_SORT_OPTIONS.map((option) => (
            <Option key={option}>{option}</Option>
          ))}
        </Dropdown>
        <button
          ref={sortSelectRef}
          type="button"
          hidden
          data-m={getPageAnalyticsData(
            "Sort",
            "Extension Gallery",
            selectedSort,
          )}
        >
          Sort selection
        </button>
      </div>
    </div>
  );
}
