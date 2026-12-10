/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

// Adobe Analytics reports `cN` as the link name (the click group) and `id` as
// the content ID (the specific item clicked within that group).
type AnalyticsClient = {
  capturePageAction: (element: HTMLElement) => void;
};

let analyticsClient: AnalyticsClient | undefined;

export function getAnalyticsData(group: string, id?: string): string {
  return JSON.stringify({ id, cN: group });
}

export function getAnalyticsActionId(action: string, value: string): string {
  return `${action} - ${value}`;
}

export function getPageAnalyticsData(
  action: string,
  page: string,
  id?: string,
): string {
  return getAnalyticsData(`${action} - ${page}`, id);
}

export function getCopyButtonAnalyticsData(
  page: string,
  copiedValue: string,
): string {
  return getPageAnalyticsData("Copy Button", page, copiedValue);
}

export function getAnalyticsId(id: string): string {
  return JSON.stringify({ id });
}

export function setAnalyticsClient(client: AnalyticsClient | undefined): void {
  analyticsClient = client;
}

export function captureAnalyticsAction(element: HTMLElement | null): void {
  if (element !== null && analyticsClient !== undefined) {
    analyticsClient.capturePageAction(element);
  }
}

export function getTemplateAnalyticsId(
  location: string,
  templateTitle: string,
): string {
  return `${location}: ${templateTitle}`;
}
