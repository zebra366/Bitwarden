# Bitwarden Browser Extension Security Research

Authorized research workspace for the Bitwarden Browser Extension source tree:
https://github.com/bitwarden/clients/tree/main/apps/browser

## Current lead: dynamic cross-origin iframe WebAuthn delegation

The upstream browser extension's `apps/browser/src/autofill/fido2/content/iframe-allow-reporter.ts`
currently reports iframe `allow=` attributes only at `DOMContentLoaded` (or immediately
when the document is already ready). It does not observe later iframe insertions or
changes to `allow`, `src`, or `srcdoc`.

The background Permissions Policy resolver uses the scraped iframe report to decide
whether a cross-origin child frame has WebAuthn delegation. A missed report is treated
as missing `allow=`, which applies the container default `self` and can reject a
request that the browser would otherwise permit.

This is an availability / compatibility issue, not evidence of credential theft or
unauthorized vault access. Do not describe it as High/Critical without a separate,
reproducible security impact.

## Reproduction

See [repro/dynamic-iframe/README.md](repro/dynamic-iframe/README.md).

The GitHub Actions workflow checks out the exact upstream `main` source file and runs
a browser-DOM regression harness against that implementation. It does not install the
extension into a real user profile, access a vault, or send requests to Bitwarden
production services.

## Safety and evidence rules

- Use only local loopback test pages and synthetic WebAuthn request data.
- Do not use real vault contents, tokens, account credentials, or user data.
- Do not run scans or active tests against Bitwarden production services.
- Keep findings labelled as hypotheses until a reproducer demonstrates the claimed result.
- Record the exact upstream commit and source-file hashes with test results.
