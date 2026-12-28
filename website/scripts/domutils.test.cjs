const assert = require("node:assert/strict");
const { test } = require("node:test");
const { stripVTControlCharacters } = require("node:util");
const cheerio = require("cheerio");
const PrettyError = require("pretty-error");

test("Docusaurus's Cheerio dependency can parse and query HTML", () => {
  const $ = cheerio.load('<main><a href="/docs">Docs</a></main>');
  assert.equal($('main > a[href="/docs"]').text(), "Docs");
});

test("webpack's error formatter can still style a build error", () => {
  const rendered = new PrettyError().render(new Error("Example build error"));
  assert.match(stripVTControlCharacters(rendered), /Example build error/);
});
