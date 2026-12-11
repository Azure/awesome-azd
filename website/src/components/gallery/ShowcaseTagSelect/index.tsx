/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

import React from "react";
import type { Location } from "history";
import { useHistory } from "@docusaurus/router";
import { toggleListItem } from "@site/src/utils/jsUtils";
import { captureGalleryNavigationState } from "@site/src/utils/galleryNavigation";
import { readSearchTags, replaceSearchTags } from "@site/src/utils/galleryQuery";
import { type TagType } from "@site/src/data/tags";
import { getPageAnalyticsData } from "@site/src/utils/analytics";
import { Checkbox } from "@fluentui/react-components";
import controlStyles from "../../GalleryControls/styles.module.css";
import styles from "./styles.module.css";

export default function ShowcaseTagSelect({
  label,
  tag,
  id,
  selectedTags,
  location,
  count,
}: {
  label: string;
  tag: TagType;
  id: string;
  selectedTags: TagType[];
  location: Location;
  count: number;
}): React.JSX.Element {
  const history = useHistory();
  const checked = selectedTags.includes(tag);
  const disabled = count === 0 && !checked;
  const toggleTag = () => {
    const tags = readSearchTags(location.search);
    const newTags = toggleListItem(tags, tag);
    const newSearch = replaceSearchTags(location.search, newTags);
    history.push({
      ...location,
      search: newSearch,
      state: captureGalleryNavigationState(),
    });
  };

  const tagId = id.replace("showcase_checkbox_id_", "");
  return (
    <Checkbox
      id={id}
      className={`${controlStyles.filterOption} ${
        checked ? controlStyles.filterOptionSelected : ""
      } ${
        disabled ? controlStyles.filterOptionDisabled : ""
      }`}
      data-m={getPageAnalyticsData(
        "Tags",
        "Extension Gallery",
        tagId,
      )}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          toggleTag();
        }
      }}
      onChange={toggleTag}
      checked={checked}
      label={
        <>
          <span className={styles.labelText}>{label}</span>
          <small>{count}</small>
        </>
      }
      disabled={disabled}
    />
  );
}
