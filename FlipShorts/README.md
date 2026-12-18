# FlipShorts for Chrome

**Long reads. Animated cards.** Install this unpacked Chrome extension to summarize the actual article open in your browser with Google Gemini. The standalone HTML is an optional offline sample only: it cannot read a tab, use an API key, or create a live summary.

## Install and summarize a live article

1. Extract the ZIP into a folder. `manifest.json` should be at the root of that folder.
2. In Chrome, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder.
3. Open a public article and click **FlipShorts** in Chrome’s Extensions menu (pin it if you like). The reader shows the tab’s article title and site. Open Gemini settings in the overlay using the header gear or **Configure Gemini** in the missing-key alert. Enter your own key privately and choose **Save**.
4. Below the article, expand **Adjust language, visual and tone** and choose an **Output language** preset, or select **Custom language** to enter a name or locale such as 日本語 or `pt-BR`. **Review extracted text** opens independently. Choose **Summarize this article with Gemini** to generate cards from this page. Language changes the generated title, card copy, and visual labels, not the interface or source text. Gemini may not support every language or locale equally.

The initial output language is detected on this device using the extracted article or the page's declared language. A detected default is labeled in the dropdown; English is the fallback when neither source identifies a language. Choosing a language does not send anything to Gemini until you start a summary.
5. Use **Prev**, **Next**, the progress segments, or the Left and Right arrow keys. Visual style changes instantly; change language or tone and explicitly regenerate to update the cards. Long content scrolls inside the nearly full-height panel without moving the header controls. Drag the move grip to reposition the reader, or focus it and use the arrow keys (Home restores right docking). The **Panel transparency** button next to the gear adjusts the background only; system reduced-transparency settings keep the panel opaque.

Cards appear as Gemini writes them. Read any ready card while later ones are in progress. The cards are marked as previews until the complete edition validates; generation never advances the current card for you. **Cancel summary** stops generation and discards the preview. If the structured response is invalid or hits its output token limit, FlipShorts retries once. Interrupted, blocked, authentication, and quota failures do not retry.

On a formed card, **Replay streaming** reproduces the timing between draft updates and card formation as FlipShorts received them. It starts at the first observed text, not at the original request, and cannot reproduce Gemini's exact token timing. Batched updates can look fast. Choose **Replay slowly** for a steady reveal; **Replay streaming** uses that slower pace automatically if there is no usable timing capture.

**View JSON** flips the card in place without resizing it. The back scrolls internally; toggle **Raw JSON** to see the exact captured text or choose **Back to card**. The flip is instant when motion is off. **Replay JSON** clears the display and reveals the selected representation at a steady pace without leaving the card or its JSON view. Neither replay sends a Gemini request. **Show full text** stops playback immediately. The thumbnail directly below **Prev** or **Next** jumps to that adjacent card, if ready.

In debug, **Full model answer** indents complete, parseable answers even when validation fails. Formatting only changes whitespace between JSON tokens. Incomplete or malformed answers show the original captured text instead.

Each debug attempt also has a collapsed **Prompt sent to Gemini** section. It shows the system instructions, including any repair instruction, and the requested language and article title. Expand **Extracted article text** to read the source, or select **Request JSON** to see the captured request body with indentation added. The article payload stays a JSON string, just as on the wire. Keys and headers are not captured, and inspecting a request doesn't send it again.

If Gemini returns HTTP 503 before streaming, FlipShorts can retry the same request once after a short, cancelable wait. It honors `Retry-After` up to six seconds; if Gemini asks for longer, wait before starting another run. This retry shares the two-attempt limit with validation repair. It does not switch models or retry a stream that already started.

If Gemini becomes unavailable during streaming or returns 503 on a validation repair, individually validated cards may remain as an **Incomplete preview**. This is not a validated deck and may omit important information. **Retry summary with Gemini** starts a fresh run and clears the incomplete preview.

In **Adjust language, visual and tone**, you can request **Include Gemini’s reasoning summary, when available**. This optional model-provided summary is separate from the article cards and may not be returned. It is not private chain of thought.

## Debug and simulate

Open the bug icon menu (**Debug options**) in the header and choose **Open debug view** to inspect the latest run without stopping it. Choose **Back to reader** from the same menu to return. Each attempt shows the exact non-thought answer as plain text (including invalid JSON), validation rules and outcomes, and the sanitized error included in the one retry. Raw output, which may include details from the article, is held only in the extension reader’s memory and replaced when a new run starts. Interrupted or size-limited captures are labeled.

Debug also shows measured latency, reported Gemini token counts, and [published Standard paid-tier text list-price estimates](https://aistudio.google.com/docs/pricing) in USD for complete, reconcilable usage. These are not actual or free-tier charges. The estimates include thinking and discounted cached input when reported; no explicit cache storage or paid tools are used.

Choose **Simulate validation failure** from the bug menu in either view. It tests an incomplete deck and a failed retry with a local fixture, without accessing an API key, sending article text, or using Gemini quota. It stays in your current view and never replaces your last verified edition. Live **Summarize** always uses the article and Gemini.

To update an existing installation, extract the new ZIP over its existing files, then select **Reload** for FlipShorts on `chrome://extensions`. Close and reopen the reader and re-enter your session key.

## Optional offline sample

The installed article overlay is for live summaries only. The optional bundled nine-card sample is available separately from extension settings or the standalone preview HTML. If extraction or Gemini fails, FlipShorts reports the problem without switching to sample cards.

## Live summaries and privacy

- In **Gemini settings**, paste just the API key string copied from [Google AI Studio](https://aistudio.google.com/api-keys), not its label, ID, or a configuration file. Leave the field blank if you only want to change the model. A saved replacement takes effect on the next summary; saving does not authenticate it. Do not send the key in chat. The form runs in a private extension frame and never displays the saved key. The key is session-only: clearing it, restarting Chrome, or reloading the extension removes it. The model choice is stored separately.
- On a public article, **Review extracted text** shows the title and text before sending. **Summarize with Gemini** sends only that text and the language/tone instructions to Google; no page URL, cookies, or raw HTML are sent. Clearly private or confidential pages should not be summarized. An ordinary-looking URL is not proof that the page is public. [Google’s free-tier data terms](https://aistudio.google.com/docs/terms) apply.
- Live summaries default to [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite), using [streamed structured JSON](https://aistudio.google.com/api-reference/generate-content/stream-generate-content). Settings also offer Gemini 3.6 Flash and 3.8 Flash; availability depends on your project, region and quota. FlipShorts never switches models automatically.
- Article extraction is best effort and reads visible text only. Chrome internal pages, PDFs without a readable article DOM, protected pages and unusual layouts may not work. Articles over 70,000 extracted characters are not sent. Check the preview if anything looks missing. A card deck is a catch-up, not a complete substitute for the source.

The offline deck is an original paraphrase of [Amanda Silberling’s TechCrunch report, December 9, 2026](https://techcrunch.com/2026/12/09/nobody-likes-my-pretty-pink-surveillance-device/). Illustrations are original and packaged locally. There are no remote scripts or build-time dependencies.
