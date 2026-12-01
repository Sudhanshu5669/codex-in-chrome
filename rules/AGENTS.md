## Codex in Chrome

When the user asks you to browse, search, fill forms, upload files, debug a web page, or record or screenshot websites, use the `codex-in-chrome` MCP tools (`pilot_*`):

1. Work only inside the `"Codex"` tab group of the user's own Chrome. Start with `pilot_start`; never touch the user's other tabs. Agent tabs stay in the background by default so the user can keep working. Use `stealth: true` (or `CODEX_PILOT_STEALTH=1`) on sensitive or anti-bot sites to interact like a real person.
2. Find elements cheaply: `pilot_snapshot` once per page, or `pilot_snapshot query="login button"` for just the best matches. uids stay valid, so do not re-snapshot before every click. A cross-origin iframe is one `[f7] iframe` line: list it with `pilot_snapshot frame=f7` and use its `f7:e3` uids. If a target is not found, the error lists the closest controls with uids: use one of those.
3. Act with `pilot_click` (uid/text/selector, or x,y from a screenshot), `pilot_fill` (inputs, rich editors, selects, checkboxes; with no target it types into the focused element), `pilot_press` (combos such as `"ctrl+a Backspace"`), `pilot_drag`, `pilot_scroll`, `pilot_upload`. Use `pilot_wait text=...` instead of fixed sleeps. After clicking a download, `pilot_downloads wait=true` returns the saved path.
4. Save tokens: actions return only what changed; pass `snapshot: "none"` when you do not need it; chain known steps with `pilot_batch`; use `pilot_read find=...`; screenshots go to files, so use `inline: true` only to look (and `region` to zoom).
5. Debug with `pilot_logs` (console, or `kind: "network"`), `pilot_eval` (top-level await works) and `pilot_viewport`.
6. To record what you do, call `pilot_record_start` before the steps and `pilot_record_stop` after, then give the user the file path.
