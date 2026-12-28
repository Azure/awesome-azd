const { appendFileSync } = require("node:fs");

const filename = require.resolve("domutils");

// Older css-select and cheerio-select releases still expect this re-export.
if (typeof require(filename).isTag !== "function") {
  appendFileSync(filename, '\nexport { isTag } from "domhandler";\n');
}
