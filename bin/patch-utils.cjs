"use strict";

/**
 * Shared patch-file helpers for the dsh-usage-balance-meter installer.
 */

/**
 * Remove the empty YAML list emitted by a freshly initialized dsh profile.
 *
 * A patch overlay must be one top-level YAML sequence. Appending a second
 * sequence item after a standalone `[]` creates two YAML documents and makes
 * Harness reject the overlay before boot.
 */
function normalizePatchContent(content) {
  const lines = content.split(/\r?\n/);
  const meaningful = [];
  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    if (trimmed !== "" && !trimmed.startsWith("#")) meaningful.push(index);
  }

  let emptyListIndex = meaningful[0];
  if (emptyListIndex !== void 0 && lines[emptyListIndex].trim() === "---") {
    emptyListIndex = meaningful[1];
  }
  if (emptyListIndex === void 0 || lines[emptyListIndex].trim() !== "[]") return content;

  lines.splice(emptyListIndex, 1);
  return lines.join("\n");
}

/**
 * Remove one `- insert:` block (and the comment lines directly above it) that
 * contains `- id: <pluginId>`. Returns `{ changed, content }`.
 */
function removeInsertBlock(content, pluginId) {
  const lines = content.split(/\r?\n/);
  const blockStart = [];
  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    if (trimmed === "- insert:") blockStart.push(index);
  }
  // Search from the last block backwards so nested inserts inside a block
  // are not confused with top-level blocks.
  for (let b = blockStart.length - 1; b >= 0; b -= 1) {
    const start = blockStart[b];
    let end = lines.length;
    for (let index = start + 1; index < lines.length; index += 1) {
      const trimmed = lines[index].trim();
      if (trimmed.startsWith("- ") && lines[index].startsWith("- ")) {
        end = index;
        break;
      }
      if (trimmed.startsWith("- insert:")) {
        end = index;
        break;
      }
    }
    const block = lines.slice(start, end);
    if (!block.some((line) => line.includes("- id: " + pluginId))) continue;
    // Drop comment lines directly above the block (they belong to it).
    let commentStart = start;
    while (commentStart > 0 && lines[commentStart - 1].trim().startsWith("#")) commentStart -= 1;
    lines.splice(commentStart, end - commentStart);
    return { changed: true, content: lines.join("\n") };
  }
  return { changed: false, content };
}

module.exports = { normalizePatchContent, removeInsertBlock };
