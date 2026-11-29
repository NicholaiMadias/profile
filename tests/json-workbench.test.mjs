import assert from "node:assert/strict";
import test from "node:test";
import { MAX_JSON_LENGTH, transformJson } from "../lib/tools/json-workbench.js";

test("formats and minifies arrays, objects, empty containers and top-level values", () => {
  const input = ' { "box": [1, {}, [], null], "ready": true } ';
  const pretty = '{\n  "box": [\n    1,\n    {},\n    [],\n    null\n  ],\n  "ready": true\n}';
  assert.equal(transformJson(input), pretty);
  assert.equal(transformJson(pretty, "minify"), '{"box":[1,{},[],null],"ready":true}');
  assert.equal(transformJson("  1.20e+05 "), "1.20e+05");
});

test("keeps long identifiers, key order, repeated keys and escaped punctuation verbatim", () => {
  const original = String.raw`{"2":9007199254740993,"2":"a \"b\",{}: 😀","1":"\u0041"}`;
  const formatted = transformJson(original);
  assert.match(formatted, /9007199254740993/);
  assert.equal(transformJson(formatted, "minify"), original);
});

test("rejects blank, invalid, oversized input and excessive indentation without echoing input", () => {
  assert.throws(() => transformJson(" \t\n"), /Enter some JSON/);
  assert.throws(() => transformJson('{"sample": token-secret-value}'), (error) => /Invalid JSON/.test(error.message) && !error.message.includes("token-secret-value"));
  assert.throws(() => transformJson(" ".repeat(MAX_JSON_LENGTH + 1)), /100,000/);
  const deep = "[".repeat(65) + "false" + "]".repeat(65);
  assert.throws(() => transformJson(deep), /nested too deeply/);
  assert.equal(transformJson(deep, "minify"), deep);
});
