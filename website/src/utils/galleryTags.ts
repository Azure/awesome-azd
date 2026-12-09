/**
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */

import type { Extension } from "../data/extensionTypes";
import type { TagType } from "../data/tags";

export type ExtensionTagCounts = Partial<Record<TagType, number>>;

export function getExtensionTags(extension: Extension): TagType[] {
  return [
    ...extension.tags,
    ...extension.capabilities.map(
      (capability): TagType => `ext-${capability}`,
    ),
  ];
}

export function countExtensionTags(
  extensions: readonly Extension[],
): ExtensionTagCounts {
  const counts: ExtensionTagCounts = {};

  for (const extension of extensions) {
    for (const tag of new Set(getExtensionTags(extension))) {
      counts[tag] = (counts[tag] ?? 0) + 1;
    }
  }

  return counts;
}
