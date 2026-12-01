# Privacy policy: Codex in Chrome

_Last updated: 2026-12-02_

Codex in Chrome is a browser extension plus a local companion program. Together they let an AI coding agent that **you run yourself** (OpenAI Codex) work in your Chrome. This policy explains what the extension does with data.

## Summary

- The extension has **no server, no account, no analytics and no telemetry**. The developer receives no data from it.
- It talks **only to a program on your own computer** (`127.0.0.1`, port 38955). It makes no other network requests.
- It acts **only on tabs in its own "Codex" tab group**, and only when you ask your agent to do something in the browser.
- It does not sell, share or transfer user data to anyone.

## What the extension reads

When your agent works on a page in the Codex tab group, the extension can read that page: its text, links, form fields, structure, console messages, network request metadata, screenshots and screen recordings of that tab, and the list of files downloaded from that tab. It does this only to answer the agent's requests.

It does not read, list or touch tabs outside the Codex tab group, your browsing history, your bookmarks or your saved passwords.

## Where that data goes

The data above is sent to the companion program running on your own computer. The companion passes it to **the agent you run** (OpenAI Codex), so that the agent can do what you asked. From that point, how the data is handled is governed by that agent's provider and your settings with them (for OpenAI Codex, see [OpenAI's privacy policy](https://openai.com/policies/privacy-policy)). Do not point the agent at pages with data you are not willing to share with your agent's provider.

Screenshots and recordings are saved to folders on your computer (by default `~/Pictures/codex-in-chrome` and `~/Videos/codex-in-chrome`). They are not uploaded by this software.

## What the extension stores

Nothing is stored by the extension beyond the lifetime of the browser session, other than normal extension state kept by Chrome. The extension does not use cookies, `chrome.storage` or any remote storage.

## Permissions

The extension requests broad permissions because it must work on whatever site you ask your agent to open. Each is used only for that purpose:

| Permission | Why |
|---|---|
| `debugger` | Clicking, typing, scrolling, dialogs, screenshots and recording in agent tabs through the Chrome DevTools Protocol |
| `tabs`, `tabGroups` | Creating and managing the "Codex" tab group and its tabs |
| `scripting` and access to all sites | Reading the page and drawing the visible cursor in agent tabs, on any site you send the agent to |
| `downloads` | Reporting where a file downloaded by the agent was saved |
| `alarms` | Reconnecting to the local companion program |

Chrome shows a banner saying the extension "started debugging this browser" while agent tabs are open. That banner comes from Chrome and is expected.

## Remote code

The extension does not download or run remote code. All of its code ships inside the extension package. When your agent asks it to evaluate a snippet of JavaScript in a page (a debugging feature), that snippet comes from the companion program on your own computer, at your agent's request.

## Children

The extension is not directed at children.

## Changes

If this policy changes, the new version is published at this address with a new date. The source code is public, so you can verify the statements above: https://github.com/Sudhanshu5669/codex-in-chrome

## Contact

Open an issue at https://github.com/Sudhanshu5669/codex-in-chrome/issues
