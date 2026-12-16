# Nelva Virtual Coach: post-op sequence

- `docs/` is the website (GitHub Pages serves this folder). Day-by-day email previews, video thumbnails and the Day 0 recovery guide.
  - `docs/pdfs/` holds the PDFs. Replace a file here and commit to update the link.
  - `docs/videos/` is the code-protected video page.
- `worker/` is the Cloudflare Worker that checks access codes and issues signed video links. See `worker/README.md`.
