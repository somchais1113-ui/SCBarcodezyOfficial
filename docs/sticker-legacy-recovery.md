# Selective recovery: V2.4.9 legacy AI vector writer

The user confirmed an old exported sheet displays two independent layers in Illustrator on December 1, 2026. Inspection of the recovered old files found the EPSF-3.0 Illustrator 7 format and two layer records, no AI raster blocks. Do not replace this with speculative PDF Private Data.

Restored sticker-ai-art.js from the V2.4.9 archive byte-for-byte (Git blob a2f606b0b9533d36350e0b9929b8cd66ab2624be). Restored the vector-only portion of sticker-illustrator.js as sticker-legacy-ai.js (renamed module, removed optional raster preparation/output; original vector path, prolog, layer naming, clipping, placement, spot and overprint retained). No customer art committed.

Single selected sheet is still used. The existing one-click AI button attempts the recovered writer for vector-supported input; unsupported input receives the unchanged PDF-compatible one-sheet output with _PDF-Compatible in the name and an explicit not-two-layer warning. Such a fallback is not ready for production handoff. No rasterization, ZIP or helper is required for the legacy route. Existing PDF/ZIP/SVG/JPG and layout/import code unchanged. Legacy font outlining and unsupported embedded image/transparency/profile/complex effect limitations remain; the old writer is not a full native AI serializer. New output must be visually verified in Illustrator and RIP before release. The user screenshot validates the old sample only, not every regenerated artwork. Browser runtime check was blocked in the execution environment; structural and routing tests use synthetic vector data, PDF.js text-free stub.

Tests: node tests/sticker-ai-single-sheet.cjs; node tests/sticker-legacy-recovery.cjs.
