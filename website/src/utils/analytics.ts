/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

// Adobe Analytics reports `cN` as the link name (the click group) and `id` as
// the content ID (the specific item clicked within that group).
export function getAnalyticsData(group: string, id: string): string {
  return JSON.stringify({ id, cN: group });
}

export function getTemplateAnalyticsId(
  location: string,
  templateTitle: string,
): string {
  return `${location}: ${templateTitle}`;
}
