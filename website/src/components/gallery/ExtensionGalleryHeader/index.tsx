/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "@docusaurus/Link";
import { useHistory, useLocation } from "@docusaurus/router";
import {
  SearchBox,
  type SlotRenderFunction,
} from "@fluentui/react-components";
import { DismissRegular, Open16Regular } from "@fluentui/react-icons";
import {
  captureAnalyticsAction,
  getPageAnalyticsData,
} from "@site/src/utils/analytics";
import { captureGalleryNavigationState } from "@site/src/utils/galleryNavigation";
import { readSearchName, replaceSearchName } from "@site/src/utils/galleryQuery";
import controlStyles from "../../GalleryControls/styles.module.css";
import styles from "./styles.module.css";

export function ExtensionSearchBox(): React.JSX.Element {
  const history = useHistory();
  const location = useLocation();
  const [value, setValue] = useState<string | null>(null);
  const valueRef = useRef("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchSubmitRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const searchValue = readSearchName(location.search);
    valueRef.current = searchValue ?? "";
    setValue(searchValue);
  }, [location.search]);

  const submitSearch = useCallback(
    (searchValue: string) => {
      history.push({
        ...location,
        search: replaceSearchName(location.search, searchValue),
        state: captureGalleryNavigationState(),
      });
    },
    [history, location],
  );

  const clearSearch = useCallback(() => {
    valueRef.current = "";
    setValue("");
    if (readSearchName(location.search)) {
      submitSearch("");
    }
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  }, [location.search, submitSearch]);

  const renderClearSearchButton: SlotRenderFunction<
    React.ComponentProps<"span">
  > = (_Component, props) => (
    <button
      type="button"
      className={`${props.className ?? ""} ${styles.searchDismissButton}`}
      aria-label="Clear search"
      tabIndex={props.tabIndex}
      data-m={getPageAnalyticsData(
        "Clear Search",
        "Extension Gallery",
        "Extensions",
      )}
      onClick={clearSearch}
    >
      <DismissRegular aria-hidden="true" />
    </button>
  );
  const searchAnalyticsValue = (value ?? "").trim();

  return (
    <form
      className={styles.searchForm}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const query = valueRef.current.trim();
        captureAnalyticsAction(searchSubmitRef.current);
        valueRef.current = query;
        setValue(query);
        submitSearch(query);
      }}
    >
      <SearchBox
        ref={searchInputRef}
        id="filterBar"
        className={controlStyles.search}
        appearance="outline"
        size="medium"
        value={value ?? ""}
        placeholder="Search extensions by name, capability, or author"
        aria-label="Search extensions"
        autoComplete="off"
        dismiss={
          value
            ? {
                children: renderClearSearchButton,
              }
            : null
        }
        onChange={(_event, data) => {
          if (!data.value) {
            clearSearch();
            return;
          }
          valueRef.current = data.value;
          setValue(data.value);
        }}
      />
      {searchAnalyticsValue ? (
        <button
          ref={searchSubmitRef}
          type="submit"
          hidden
          data-m={getPageAnalyticsData(
            "Search Button",
            "Extension Gallery",
            searchAnalyticsValue,
          )}
        >
          Search
        </button>
      ) : null}
    </form>
  );
}

export default function ExtensionGalleryHeader(): React.JSX.Element {
  return (
    <section className={styles.searchContainer}>
      <div className={styles.searchArea}>
        <div className={styles.heroIntro}>
          <h1 className={styles.heroBar}>Extension Gallery</h1>
          <p className={styles.heroDescription}>
            Discover azd extensions that add new capabilities to your workflow.
          </p>
        </div>
        <div className={styles.heroActions}>
          <Link
            to="https://learn.microsoft.com/azure/developer/azure-developer-cli/extensions/overview"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.docsLink}
          >
            Explore extension docs
            <Open16Regular aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
