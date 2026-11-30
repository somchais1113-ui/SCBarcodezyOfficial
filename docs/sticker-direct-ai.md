> R&D ONLY — The local bridge is no longer exposed or loaded by the Sticker Studio production UI. The previous direct PDF-compatible .ai download has been restored. Native two-layer export without a helper remains unresolved.

# Direct Native AI export — experimental local bridge

This is an alternative to an unproven reference-based native writer. It does not manufacture Illustrator Private Data or rename a PDF as AI. On macOS, a local loopback helper opens the existing print-only PDF for the selected sheet in installed Illustrator and reconstructs the original layout's cut paths in a separate layer. It embeds placed items, saves an AI file, reopens it, and checks both top-level layer names, visibility/lock status, cut path count, one 1000 x 1000 mm artboard, and absence of external placed links. The browser downloads one AI only after verification succeeds.

Setup: download the helper from the experimental Export dialog, run it with Python 3, enter the exact HTTPS origin shown, grant Apple Events and browser Local Network permissions if requested, and leave Terminal running. Stop it with Ctrl+C. Never allow untrusted origins. This version handles the current sheet only. No Adobe cloud service or manual JSX invocation is needed. The legacy ZIP workflow remains as a separate fallback.

Privacy: job data goes to 127.0.0.1 only. Temporary files are deleted after the request; the source artwork is not committed. The helper rejects other origins and malformed geometry, limits payload and path complexity, and invokes a fixed script rather than accepting executable code from HTTP requests.

Known limitations: Illustrator 2026 macOS runtime, AppleScript automation permissions, browser loopback access, output appearance and color/spot/transparency fidelity have NOT been verified. Importing a print PDF can alter Illustrator-native effects or editability. RGB import, unexpected layers or artboard geometry, missing paths and verification failure are rejected rather than claimed as success. Actual production artwork should be compared to the source and RIP before release. The reference-based native writer remains R&D, not shipped.

Run: node tests/sticker-direct-ai.cjs (Node 18+). Tests mock the bridge, do not execute Illustrator.
