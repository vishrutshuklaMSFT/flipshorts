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

<p align="center"><b>FlipShorts is a Chrome extension that turns a long article into cards, finds what happened next, and sums up what readers said.</b></p>

<picture>
  <source media="(max-width: 700px)" srcset="docs/images/hero-narrow.png">
  <img src="docs/images/hero.png" alt="FlipShorts' three tabs side by side. Read it in cards: an illustrated card about how the intruder moved between systems. See what happened next: two dated news cards with source links. Hear what readers said: two cards summing up reader views.">
</picture>

**A real example:** FlipShorts' author wanted to understand in detail how OpenAI's agents broke into Hugging Face, but [the article explaining it](https://huggingface.co/blog/agent-intrusion-technical-timeline) was a 34,500-character read. With v1.9.12, FlipShorts turned it into six cards in 14 seconds, found five later developments, and summed up what readers said in four views. [What these runs got right and wrong](AGENTIC_AI.md#real-runs-v1912-one-per-tab)

*Unless marked as sample data, the screenshots on this page are from an older run on the same article, with v1.8.11 or v1.8.12. Photos and commenters' names were removed.*

## Three tabs

### Shorts please!

**Read it in cards.** Gemini turns the article into up to ten illustrated cards, and you can read the first ones while it writes the rest. **Highlight the cites** marks the paragraphs behind a card, in yellow, on the page itself. You choose the language, the tone and one of three visual styles.

![FlipShorts open beside the article. Card 2 is showing, and the paragraph it is based on is highlighted in yellow on the page.](docs/images/example/highlight-the-cites.png)

### Catch me up since...

**See what happened next.** Gemini works out what the article is about and writes the questions you would ask next, each with a web search that you can edit. TinyFish runs the first three, plus one search for the story as a whole, and opens the pages behind the best results, and Gemini writes a dated timeline where every card links to its source. A separate review then has to name the source sentence that proves each sentence, and the one that is new. A card that it can't confirm is corrected, replaced by a quote from its source, or left out, and two cards about the same event become one. If questions were not searched yet or are still open, more searches follow, and you have 7 seconds to edit, pause or skip them.

<table>
<tr><th width="50%">Your questions, before the search</th><th width="50%">The timeline, with the questions folded to one line</th></tr>
<tr><td valign="top"><img src="docs/images/v1.9/questions-before.png" alt="One search for anything new about the story, and six questions, each with an editable search. The first three questions are searched first, the others after the first cards."></td><td valign="top"><img src="docs/images/v1.9/timeline-done.png" alt="A finished run: 5 updates in large type, the closed Questions block with Run again, links to five cards, and the timeline"></td></tr>
</table>

*Sample data, v1.9.12. FlipShorts still makes mistakes, so check the sources. [Real runs](AGENTIC_AI.md#example-runs) show what it got right and wrong.*

### Kya bolti public?

**Hear what readers said.** The name is Hindi for "What does the public say?" Gemini sums up the distinct views in the comments, and each card can highlight the comments it is based on. FlipShorts finds comments by their shape on the page, not from a list of supported sites. It reads up to 30 per run.

![A comment on the page highlighted in yellow, next to the card that sums it up. The commenter's name is hidden.](docs/images/example/highlight-a-comment.png)

**Want to know how the AI works?** [AGENTIC_AI.md](AGENTIC_AI.md) explains the tool loops, prompts, checks and errors, with diagrams and [real runs](AGENTIC_AI.md#example-runs). It also says [what changed after the instructor's feedback](AGENTIC_AI.md#feedback-and-what-changed), and how well that works. The logs of 16 runs are in [run-logs](run-logs/).

**Prefer a video?** [Watch FlipShorts on YouTube](https://www.youtube.com/watch?v=mIn6sPjBwP8). It was published on December 10, 2026 and shows an early version, before the other two tabs and the new look were added.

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

*This screenshot uses sample data. It is from v1.9.5, and the panel is the same in v1.9.12, but for one sentence.*

<img src="docs/images/reader/settings.png" width="420" alt="The lower part of the Settings panel: the TinyFish key, the switch Run extra searches without asking, which is off, and the switch Read source pages, which is on">

| Setting | What it does |
|---|---|
| **Google AI Studio API key**, **TinyFish Search API key** | Kept only until Chrome restarts or the extension reloads. Saved keys are never shown again. |
| **Gemini model** | Gemini 3.5 Flash-Lite (default), 3.6 Flash or 3.8 Flash. FlipShorts never switches models by itself. |
| **Show Gemini's notes** | Shows a short note from Gemini on how it made your cards. Off by default. The default model often doesn't send one, and the tab says so. |
| **Run extra searches without asking** | Sends the extra searches of **Catch me up since...** to TinyFish at once, without the 7-second countdown. Off by default. |
| **Read source pages** | Opens the pages behind the search results of **Catch me up since...**, so its cards rest on more than short extracts. TinyFish gets the addresses of those pages, and Gemini gets parts of their text. On by default. Off, only the search results are used. |

## Debug

The bug button shows every step of the latest run in the current tab: each Gemini call, tool call, web search, check and error, with times, token counts and an estimated cost. **Copy full run** copies all of it as plain text. Your keys are never included. For **Catch me up since...**, Debug starts with [twelve tests](AGENTIC_AI.md#twelve-tests-in-every-run) of the timeline, such as whether each source is newer than the article.

<img src="docs/images/example/debug-catch-me-up-1.png" width="420" alt="Debug steps with colored labels: model calls, thinking, tool calls, tool results, web searches and FlipShorts' own steps, grouped by turn">

*From a real run with v1.8.11 or v1.8.12. Today a run has more steps.*

**If Gemini is busy** in one of the last two tabs, FlipShorts repeats the call twice by itself. If it can't use Gemini's answer, it asks once more and says what was wrong. If that doesn't help, **Try again** continues from the step that failed and [keeps what was already found](AGENTIC_AI.md#continuing-a-run-that-stopped).

If something else fails, the message says what to do next. This one is from a test with sample data:

<img src="docs/images/reader/message-error.png" width="420" alt="Red box with a warning sign: TinyFish rejected the Search API key. Replace it in Settings and try again.">

## What leaves Chrome, and when

| When you... | Goes to Google Gemini | Goes to TinyFish |
|---|---|---|
| Open FlipShorts, or change the visual style | Nothing | Nothing |
| Select **Summarize this article with Gemini** | Article title and text, language and tone | Nothing |
| **Open the Catch me up since... tab** | **Article title, subtitle, date and text**, unless **Shorts please!** already sent them. Then a small second request with the title, date, theme, names and main facts, to get the questions. | Nothing |
| Select **Search with TinyFish** | Title, theme, questions, searches, dates, the titles and snippets TinyFish found, parts of the source pages, and a short list of facts the article already covers | Your searches and the date range, then the web addresses of the results to open |
| **Do nothing for 7 seconds** when questions were not searched yet or are still open, or select **Search now** | The same, plus the new searches, results and parts of their pages | **The extra searches**, up to 3, and the date range, then the addresses of the new results to open |
| Select **Skip** while they wait | Nothing more, unless a result that was already found gets a card | Nothing more |
| Close the reader while they wait | Nothing more | Nothing more |
| Select **Summarize comments** | Article title and the text of up to 30 comments, not who wrote them | Nothing |

- **The article text can include the comments below it.** FlipShorts leaves comments out only where a page marks them in a way it knows. On Hugging Face's blog, for example, they are sent to Gemini with the article, although the tab says that comments are not sent. This is a [known fault](AGENTIC_AI.md#comments-in-the-article-text).
- The countdown stops when you pause it or select a field, and holds while you can't see it. With **Run extra searches without asking** on, there is no countdown.
- If a result that was already found still needs a card after the review, its address can go to TinyFish without a countdown. No new search is sent for that.
- With **Read source pages** off, TinyFish gets no addresses and Gemini gets no text from source pages.
- When a Gemini call is repeated, by itself or with **Try again**, the same text goes to Gemini again. Searches that already ran and pages that were already read aren't sent again.
- The address of the article you are reading, cookies and raw HTML are never sent to either service.
- Opening **Catch me up since...** sends nothing if there is no Gemini key, no usable publication date, or the page looks private or confidential. The tab says which.
- That private-page check is a safety net, not a guarantee, and only this tab has it. Use FlipShorts on public pages only.
- Each key is sent only to its own service, in a request header.
- Results stay in the reader's memory until you refresh, leave or close the page.
- Google's [API terms](https://aistudio.google.com/docs/terms) explain how it may use what you send on the free tier.

## Limits

- **AI can be wrong.** Cards can leave out or misstate details. In a [real run](AGENTIC_AI.md#what-the-checks-missed), one timeline card was older than the article and another claimed a connection that its source didn't make. FlipShorts now drops older pages that the article links to, and asks Gemini to check its own cards. Other mistakes can still happen. Read the sources when accuracy matters.
- **Some pages can't be read.** This includes Chrome's own pages, PDFs, pages behind a paywall, and articles over 70,000 characters.
- **Comment detection makes mistakes.** It can miss comments, and on some forums it picks up text that isn't a comment. Comments inside third-party embeds such as Disqus can't be read. See the [measured results](AGENTIC_AI.md#comment-detection).
- **Search depends on dates.** **Catch me up since...** needs an article with a clear publication date, and it uses only search results that have a date.
- **Many cards aren't good.** v1.9.12 has had one real timeline run, [chosen as a good example](AGENTIC_AI.md#real-runs-v1912-one-per-tab), with 5 of 5 good cards. With v1.9.11, 14 of 17 cards in [four runs](AGENTIC_AI.md#real-runs-v1911) were good. With v1.9.10 it was all 7 on [two new articles](AGENTIC_AI.md#real-runs-v1910), but only 9 of 18 on the long article that FlipShorts was developed with. On [three other articles](AGENTIC_AI.md#real-runs-v198-against-v199-on-three-new-articles) it was 7 of 13 with v1.9.9. The others repeated a card, had nothing new, were about something else, or had a wrong date or answer. These are small samples, and results vary a lot between runs.
- **News can be missed.** On the airline strike and the museum theft, v1.9.11 found 6 of 9 important later developments, and on the long article 3 of 7 in each run. Good news about other companies is also left out if the card doesn't name anyone from the article.
- **Everything depends on the questions.** Since v1.9.10 they cover more sides of a story, but broad ones, such as whether the same happened elsewhere, also bring loosely related news. You can edit or remove them before you search.
- **Some source pages can't be read.** In eight live runs, between half and all but one were, and in six later ones between 2 of 13 and 8 of 11. For the others, the short search extract or the headline is used, and Debug says so.
- **The reviewer is the same small model as the writer.** In [that run](AGENTIC_AI.md#real-run-the-source-pages-with-v195) it approved four cards that were wrong or unfair. Since v1.9.8 it has to name the source sentence behind every sentence of a card. That stopped it from rejecting right cards, but it still agrees too easily: in four live runs it objected to none of 20 cards. With v1.9.9 it also has to name what is new. That removed two cards with old news, and let two others pass.

## Develop and test

The extension is plain JavaScript, CSS and SVG, with no build step and no packages to install. From the repository root, with a current Node.js and Chrome:

```sh
node --test test-stream.mjs test-replay.mjs
node test-chrome.mjs
```

`test-replay.mjs` repeats the mistakes found in four real runs. To compare versions, run `node replay/compare-versions.mjs`, which writes [replay/RESULTS.md](replay/RESULTS.md).

The Chrome test loads the extension in a throwaway profile, serves local pages and mocks both services, so no key is needed. If Chrome isn't in the default Windows location, set `FLIPSHORTS_CHROME` to its path.

Each of these variables, set to `1`, runs one more browser suite instead of the main one:

| Variable | What it tests |
|---|---|
| `FLIPSHORTS_WORKFLOWS` | Both tool loops, highlighting and replay |
| `FLIPSHORTS_SEARCHES` | Theme, questions, the review, the countdown and fallbacks |
| `FLIPSHORTS_DEBUG` | Debug, messages, copying and Gemini's notes |
| `FLIPSHORTS_COMMENT_SHAPES` | Comment detection on 16 page layouts, long comments and crowded pages |
| `FLIPSHORTS_LINKED_COMMENTS` | Separate comments pages |
| `FLIPSHORTS_NEWSLETTER` | Newsletter articles |

## More

- [AGENTIC_AI.md](AGENTIC_AI.md): how the AI features work, in depth
- [run-logs](run-logs/): logs of 16 real runs, and [all 84 cards](run-logs/live-test-cards.md) of the live tests with a verdict for each
- [replay/RESULTS.md](replay/RESULTS.md): the mistakes from four real runs, replayed on each version
- [FlipShorts/README.md](FlipShorts/README.md): detailed guide to every control
- [MODEL_EVALUATION.md](MODEL_EVALUATION.md): two Gemini models compared on one article, using v1.6.7

FlipShorts was built with GitHub Copilot. The offline sample paraphrases a credited TechCrunch article. The wordmark is drawn from Wix Madefor Display and the tagline uses Sofia Sans, both under the SIL Open Font License (see [`WORDMARK-LICENSE.txt`](FlipShorts/WORDMARK-LICENSE.txt)).
