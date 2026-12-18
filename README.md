# FlipShorts for Chrome

**Long reads. Animated cards.**

It's easy to save a long article and never come back to it. FlipShorts turns the public article you're looking at into up to ten illustrated cards in a floating Chrome reader. Each card is a step in the story, not a teaser. You move through the deck at your own pace.

[Watch the FlipShorts demo on YouTube](https://www.youtube.com/watch?v=mIn6sPjBwP8)

## What it does

- **Read while it writes.** Cards appear as Gemini streams the summary. FlipShorts validates the complete deck before marking it ready and labels any retained partial result as incomplete. The reader never advances on its own.
- **Make it yours.** The output language defaults to the detected article language when available. Choose another language from the dropdown or enter a custom name or locale. Change the visual style without regenerating, and turn motion off if you prefer.
- **Replay and inspect.** Replay the way a card appeared in the reader, or flip it over to see formatted or raw JSON. Debug view shows the request body, response, validation, and timing for each attempt. Replays and inspections are local and don't call Gemini again.
- **Try it offline.** Open the bundled sample from the extension settings to explore the reader without an API key. The sample paraphrases an attributed TechCrunch article and uses locally rendered illustrations.

## Install and try it

1. Clone or download this repository. In Chrome, open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the [`FlipShorts`](FlipShorts/) folder, which contains `manifest.json`.
3. For the offline sample, open the extension's settings. For a live summary, open a public article and click **FlipShorts** in Chrome's Extensions menu. Open **Gemini settings** in the reader and save your own [Google AI Studio API key](https://aistudio.google.com/api-keys). Live summaries require access to the selected Gemini model and available quota on your Google project.
4. Use **Review extracted text** to check what will be sent, then choose **Summarize this article with Gemini**. Read with **Prev**, **Next**, or the arrow keys.

## How it was built

FlipShorts is a Manifest V3 extension built with plain JavaScript, CSS, and local SVG illustrations. The project was developed iteratively with GitHub Copilot: the offline reader and article extraction came first, followed by streamed summaries, recovery, and tools to inspect and replay what happened.

The toolbar click grants temporary access to the active tab so the extractor can find its readable article text. An extension service worker sends a structured Gemini request and parses the response's server-sent events. The reader displays draft updates and renders approved visual types locally. If the response fails validation or Gemini returns a retryable 503 before streaming, the worker can make one follow-up attempt; repair and transient retry share the same limit of two total attempts.

**What leaves Chrome:** Only an explicit live summary sends the extracted title and text, summary instructions, and output preferences to Google. FlipShorts does not include the page URL, cookies, or raw HTML in the request. The key is sent to Google in an HTTPS header and kept in extension-only session storage; restarting Chrome or reloading the extension clears it. Debug data is held in memory for the latest run and doesn't capture the key or headers. Summarize public articles only. Extraction can miss content, and AI summaries can omit or misstate details; use the original when accuracy matters.

## Develop and test

No build or package install is required. From the repository root, using a current Node.js and Chrome:

```sh
node --test test-stream.mjs
node test-chrome.mjs
```

The Chrome test loads the unpacked extension in a disposable profile, serves local articles, and mocks Gemini using fixture keys. Set `FLIPSHORTS_CHROME` to your Chrome executable if it isn't installed at the default Windows path. No live API key is needed.

See the [extension guide](FlipShorts/README.md) for detailed instructions, privacy notes, and the offline sample's source.
