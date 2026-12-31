import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

const upstream = process.env.BITWARDEN_CLIENTS_DIR ?? "upstream";
const reporterPath = path.resolve(
  upstream,
  "apps/browser/src/autofill/fido2/content/iframe-allow-reporter.ts",
);
const scraperPath = path.resolve(
  upstream,
  "apps/browser/src/autofill/fido2/content/iframe-allow-scraper.ts",
);
const { JSDOM } = await import("jsdom");

// Register the DOM observer implementation before importing the upstream source.
// Current source does not use MutationObserver; this makes the same test useful
// against a future fixed source file without modifying that implementation.
const dom = new JSDOM("<!doctype html><html><body><main id='app'></main></body></html>", {
  url: "https://parent.example.test/",
  pretendToBeVisual: true,
});
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.DOMParser = dom.window.DOMParser;

const { reportIframeAttributesWhenReady, PERMISSIONS_POLICY_REPORT_COMMAND } =
  await import(pathToFileURL(reporterPath).href);
const { scrapeIframeAllowAttributes } = await import(pathToFileURL(scraperPath).href);

const doc = dom.window.document;
await new Promise((resolve) => setTimeout(resolve, 0));
assert.notEqual(doc.readyState, "loading", "fixture document must be ready before reporter starts");

const reports = [];
reportIframeAttributesWhenReady(doc, (command, payload) => {
  reports.push({ command, payload });
});

// At first paint the parent has no iframe; no report should be necessary.
assert.equal(reports.length, 0, "no report is expected while the parent has no iframe");

// Model a same-page SPA action that creates a delegated cross-origin iframe after
// DOMContentLoaded. This is the exact late-insertion lifecycle under investigation.
const iframe = doc.createElement("iframe");
iframe.src = "https://child.example.test/passkey";
iframe.setAttribute("allow", "publickey-credentials-get");
doc.querySelector("#app").appendChild(iframe);

// The independent scraper sees the real delegated iframe in the live DOM.
const liveSnapshot = scrapeIframeAllowAttributes(doc);
assert.equal(liveSnapshot.length, 1);
assert.equal(liveSnapshot[0].src, "https://child.example.test/passkey");
assert.equal(liveSnapshot[0].allow, "publickey-credentials-get");
assert.equal(liveSnapshot[0].srcdoc, false);

// Allow MutationObserver callbacks and queued microtasks to run.
await new Promise((resolve) => setTimeout(resolve, 10));

const updatedReports = reports.filter(
  (report) =>
    report.command === PERMISSIONS_POLICY_REPORT_COMMAND &&
    report.payload.iframes.some(
      (entry) =>
        entry.src === "https://child.example.test/passkey" &&
        entry.allow === "publickey-credentials-get",
    ),
);

if (updatedReports.length === 0) {
  console.log("BUG_REPRODUCED: a late delegated iframe exists in the DOM but no updated report reached the background.");
  console.log(JSON.stringify({
    expected: "a report containing the late iframe and its allow attribute",
    actualReportCount: reports.length,
    liveScrapedIframeCount: liveSnapshot.length,
    liveIframe: liveSnapshot[0],
  }, null, 2));
  process.exit(0);
}

console.log("FIX_PRESENT: the reporter sent an updated report for the late iframe.");
console.log(JSON.stringify({
  actualReportCount: reports.length,
  matchingUpdatedReports: updatedReports.length,
}, null, 2));
process.exit(1);
