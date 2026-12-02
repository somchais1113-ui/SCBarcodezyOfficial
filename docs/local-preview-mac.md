# SC Barcodezy — Local Preview (Mac)

1. In GitHub Desktop choose `develop`, then Fetch origin / Pull origin.
2. Click Show in Finder. Open `START_SC_BARCODEZY.command`.
3. Chrome opens the local site automatically. Keep the Terminal window open.
4. After each Pull, refresh Chrome (Command + Shift + R). Control+C stops the server.
5. If macOS refuses to open the script, use Finder to locate it and run `bash` with the script's full path in Terminal. The executable bit is tracked in Git.

Requirements: Python 3.8 or newer; Chrome preferred, default browser as fallback. The launcher binds to 127.0.0.1 only and prefers port 8000, then 8001–8010. Use the URL printed in Terminal. If this working copy already has a running launcher, the existing server is reused. No auto-pull, merge, package install, API key, or Vercel build. Browser-based tools run from the checked-out files; optional AI Deep Analysis still uses the separate existing START_BARCODEZY_MAC.command.
