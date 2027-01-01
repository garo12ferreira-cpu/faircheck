import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULTS, MAX_ROWS, parseContent } from "../lib/site/content";
import { ownerEmail } from "../lib/site/store";

const copy = () => structuredClone(DEFAULTS);

test("the standard wording can be saved unchanged", () => assert.deepEqual(parseContent(copy()), { ok: true, value: DEFAULTS }));

test("unknown fields are dropped and text is kept exactly, including markup", () => {
  const r = parseContent({ ...copy(), about: { ...copy().about, title: "<b>Hi</b>", extra: "x" }, other: {} });
  assert.ok(r.ok);
  assert.equal(r.value.about.title, "<b>Hi</b>");
  assert.ok(!("extra" in r.value.about) && !("other" in r.value));
});

test("empty, oversized or malformed wording is refused", () => {
  const bad = [null, "x", {}, { ...copy(), about: { ...copy().about, title: " " } }, { ...copy(), about: { ...copy().about, lead: "x".repeat(3001) } }, { ...copy(), about: { ...copy().about, rows: [] } }, { ...copy(), about: { ...copy().about, rows: [null] } }, { ...copy(), about: { ...copy().about, rows: Array(MAX_ROWS + 1).fill({ title: "a", body: "b" }) } }];
  for (const b of bad) assert.equal(parseContent(b).ok, false);
});

test("only a verified email on the list is the owner", () => {
  const me = (address: string, verified = true) => [{ address, verified }];
  assert.ok(ownerEmail(me("Owner@Example.com"), "a@b.c, owner@example.com"));
  assert.ok(!ownerEmail(me("owner@example.com", false), "owner@example.com"));
  assert.ok(!ownerEmail(me("other@example.com"), "owner@example.com"));
  assert.ok(!ownerEmail(me(""), ""));
  assert.ok(!ownerEmail([], "owner@example.com"));
});
