# Dynamic iframe WebAuthn Permissions Policy reproducer

## Hypothesis

The current upstream reporter snapshots iframe `allow=` attributes once. If an SPA
adds a cross-origin iframe after that snapshot, the background cache has no delegation
entry for that iframe. The policy resolver then applies the default container policy
(`self`) and denies the WebAuthn feature for the child.

This is a reproducible WebAuthn availability/compatibility issue. It is **not** evidence
that another origin can read vault contents, choose credentials, or authenticate as a
user.

## Reproduction test

The Actions workflow:
1. Checks out this research repository.
2. Checks out `bitwarden/clients` at its current `main` branch.
3. Copies no source into the research repo; it imports the upstream reporter and scraper.
4. Runs a JSDOM test against those exact TypeScript files.
5. Confirms the first snapshot omits late-inserted iframes and the current reporter does
   not send an updated report.

Expected vulnerable behavior:
- Initial document has no iframe: reporter sends nothing.
- A cross-origin iframe with `allow="publickey-credentials-get"` is inserted afterwards.
- The DOM now contains the delegated iframe, but the reporter has still sent no report.

The test prints the observed upstream source commit and a clear `BUG_REPRODUCED` marker.

## Scope limitations

The harness proves the reporter's stale-snapshot behavior and the missing update signal.
It does not complete a real browser WebAuthn ceremony. End-to-end extension behavior
must be confirmed separately using an isolated browser profile and synthetic test pages.
