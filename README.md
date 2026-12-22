<p align="center">
  <img src="FlipShorts/icons/icon128.png" width="96" height="96" alt="FlipShorts logo">
</p>
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/wordmark-dark.svg">
    <img src="docs/images/wordmark-light.svg" width="300" alt="FlipShorts">
  </picture>
</p>
<h3 align="center">Long reads made easy</h3>

FlipShorts is a Chrome extension that opens beside the article you're reading. It turns the article into up to ten animated cards, finds what happened after it was published, and sums up what readers said in the comments. Gemini does the reading and writing, and TinyFish does the web search. You use your own API keys.

![FlipShorts open beside an article. The second card is showing, and the paragraph it is based on is highlighted in yellow on the page.](docs/images/reader/overview.png)

*Every reader screenshot on this page shows v1.8.11 with sample data: a made-up article, comments and search results.*

**Demo video:** [Watch FlipShorts on YouTube](https://www.youtube.com/watch?v=mIn6sPjBwP8). It was published on December 10, 2026 and shows an early version, before the other two tabs and the new look were added.

**How the AI works:** [AGENTIC_AI.md](AGENTIC_AI.md) covers the tool loops, prompts, checks, errors and measured results.

## Three tabs

| Tab | What you get | Keys needed |
|---|---|---|
| **Shorts please!** | Up to ten illustrated cards that tell the article's story in order. You can read the first ones while Gemini writes the rest. | Gemini |
| **Catch me up since...** | A dated timeline of what happened after the article was published. Every card links to its source. | Gemini and TinyFish |
| **Kya bolti public?** | The distinct views in the reader comments, each tied to the comments behind it. The name is Hindi for "What does the public say?" | Gemini |

| Shorts please! | Catch me up since... | Kya bolti public? |
|---|---|---|
| ![A card about renovation costs with a balance illustration, and small previews of the previous and next cards](docs/images/reader/shorts-please.png) | ![Follow-up activity listing each search step, above the start of a dated timeline](docs/images/reader/catch-me-up-timeline.png) | ![Three cards, each summing up a different reader view, with a note from Gemini below](docs/images/reader/kya-bolti-public.png) |

### Shorts please!

- **Read at your own pace.** Use **Prev**, **Next** or the arrow keys. Cards never advance by themselves.
- **Check the source.** **Highlight the cites** marks the paragraphs a card is based on, in yellow, on the page itself.
- **Make it yours.** Choose the language, tone and one of three visual styles. A style change is instant; a new language or tone needs **Regenerate**.
- **See how it was made.** Replay a card as it was written, or flip it over to see its JSON.

### Catch me up since...

Gemini first works out the article's theme and suggests up to three web searches. You can edit, remove or add searches before anything goes to TinyFish. After seeing the results, Gemini either uses them or runs one more round of up to two searches, and tells you why.

<img src="docs/images/reader/catch-me-up-searches.png" width="420" alt="The theme of the article and three suggested searches in editable fields, above the Search with TinyFish button">

### Kya bolti public?

FlipShorts finds comments by their shape on the page (a writer, a date, a Reply button and their own text), not from a list of supported sites. It can press the page's own "load more comments" button up to five times, and it can read an article's separate comments page. A run covers up to 30 comments and says how many it read.

## Install

You need Chrome 125 or newer. There is nothing to build.

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Select **Load unpacked** and choose the [`FlipShorts`](FlipShorts/) folder, the one that contains `manifest.json`.
4. Open a public article and click **FlipShorts** in Chrome's Extensions menu.
5. Select the gear, paste your keys and save them:
   - **Gemini** (all tabs): [Google AI Studio](https://aistudio.google.com/api-keys)
   - **TinyFish** (only **Catch me up since...**): [TinyFish dashboard](https://agent.tinyfish.ai/api-keys)

Google and TinyFish each have their own limits and may charge for use.

To try FlipShorts without a key, open its **Extension options** from `chrome://extensions` and select **Try the bundled offline sample (no key)**.

## Settings

<img src="docs/images/reader/settings.png" width="420" alt="The Settings panel with the Gemini key, model choice, Show Gemini's notes switch and TinyFish key">

| Setting | What it does |
|---|---|
| **Google AI Studio API key**, **TinyFish Search API key** | Kept only until Chrome restarts or the extension reloads. Saved keys are never shown again. |
| **Gemini model** | Gemini 3.5 Flash-Lite (default), 3.6 Flash or 3.8 Flash. FlipShorts never switches models by itself. |
| **Show Gemini's notes** | Shows a short note from Gemini on how it made your cards. Off by default. The default model often doesn't send one, and the tab says so. |

## Debug

The bug button shows every step of the latest run in the current tab: each Gemini call, tool call, web search, check and error, with times, token counts and an estimated cost. **Copy full run** copies all of it as plain text. Your keys are never included.

| A run in Debug | An error in the reader |
|---|---|
| ![Debug steps with colored labels. One step is open and shows why Gemini asked for another search](docs/images/reader/debug.png) | ![A red box saying that TinyFish rejected the Search API key, and to replace it in Settings](docs/images/reader/error.png) |

## What leaves Chrome, and when

| When you... | Goes to Google Gemini | Goes to TinyFish |
|---|---|---|
| Open FlipShorts, or change the visual style | Nothing | Nothing |
| Select **Summarize this article with Gemini** | Article title and text, language and tone | Nothing |
| **Open the Catch me up since... tab** | **Article title, subtitle, date and text**, unless **Shorts please!** already returned the searches for this page | Nothing |
| Select **Search with TinyFish** | Title, theme, searches, dates, and the titles and snippets TinyFish found | Your searches and the date range |
| Select **Summarize comments** | Article title and the text of up to 30 comments, not who wrote them | Nothing |

- The page address, cookies and raw HTML are never sent to either service.
- Opening **Catch me up since...** sends nothing if there is no Gemini key, no usable publication date, or the page looks private or confidential. The tab says which.
- That private-page check is a safety net, not a guarantee, and only this tab has it. Use FlipShorts on public pages only.
- Each key is sent only to its own service, in a request header.
- Results stay in the reader's memory until you refresh, leave or close the page.
- Google's [API terms](https://aistudio.google.com/docs/terms) explain how it may use what you send on the free tier.

## Limits

- **AI can be wrong.** Cards can leave out or misstate details. Read the original when accuracy matters.
- **Some pages can't be read.** This includes Chrome's own pages, PDFs, pages behind a paywall, and articles over 70,000 characters.
- **Comment detection makes mistakes.** It can miss comments, and on some forums it picks up text that isn't a comment. Comments inside third-party embeds such as Disqus can't be read. See the [measured results](AGENTIC_AI.md#comment-detection).
- **Search depends on dates.** **Catch me up since...** needs an article with a clear publication date, and it uses only search results that have a date.
- **Gemini's search suggestions are tested only with mocked responses.** Their quality on real articles hasn't been measured yet.

## Develop and test

The extension is plain JavaScript, CSS and SVG, with no build step and no packages to install. From the repository root, with a current Node.js and Chrome:

```sh
node --test test-stream.mjs
node test-chrome.mjs
```

The Chrome test loads the extension in a throwaway profile, serves local pages and mocks both services, so no key is needed. If Chrome isn't in the default Windows location, set `FLIPSHORTS_CHROME` to its path.

Each of these variables, set to `1`, runs one more browser suite instead of the main one:

| Variable | What it tests |
|---|---|
| `FLIPSHORTS_WORKFLOWS` | Both tool loops, highlighting and replay |
| `FLIPSHORTS_SEARCHES` | Theme, suggested searches, refinement and fallbacks |
| `FLIPSHORTS_DEBUG` | Debug, messages, copying and Gemini's notes |
| `FLIPSHORTS_COMMENT_SHAPES` | Comment detection on 16 page layouts |
| `FLIPSHORTS_LINKED_COMMENTS` | Separate comments pages |
| `FLIPSHORTS_NEWSLETTER` | Newsletter articles |

## More

- [AGENTIC_AI.md](AGENTIC_AI.md): how the AI features work, in depth
- [FlipShorts/README.md](FlipShorts/README.md): detailed guide to every control
- [MODEL_EVALUATION.md](MODEL_EVALUATION.md): two Gemini models compared on one article, using v1.6.7

FlipShorts was built with GitHub Copilot. The offline sample paraphrases a credited TechCrunch article. The wordmark is drawn from Wix Madefor Display, used under the SIL Open Font License (see [`WORDMARK-LICENSE.txt`](FlipShorts/WORDMARK-LICENSE.txt)).
