# Automatic categories implementation plan
**Goal:** Folder-driven homepage cards, categories and global discovery.
**Architecture:** Main build discovers safe root categories; static rendering and JSON for search.
**Spec:** docs/superpowers/specs/2026-12-29-auto-categories-design.md
- [ ] Write integration fixtures for published, empty, hidden, malicious and reserved categories; confirm red.
- [ ] Implement discovery/validation and main build output, static homepage and optional catalogue marker.
- [ ] Integrate public category entries into site search even with catalog API unavailable; keep scoped search unchanged.
- [ ] Add empty Games starter and instructions, run all regression tests and inspect synthetic mobile/desktop result.
- [ ] Publish only tested files and verify main production deployment.
