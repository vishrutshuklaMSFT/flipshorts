# Replay results by version

The mistakes found by hand in the real run of Dec 22, 2026, replayed on each version. Made by `node replay/compare-versions.mjs`.

| Case | 1.8.12 | 1.8.13 | 1.9.0 | 1.9.1 |
|---|---|---|---|---|
| Card 1 credits Hugging Face with OpenAI’s own report | **Not caught** | **Not caught** | Fixed only if Gemini’s review finds it | Fixed only if Gemini’s review finds it |
| Card 5 is a page the article already links to | **Not caught** | Caught by code | Caught by code | Caught by code |
| Card 6 shows the July attack as December news | **Not caught** | **Not caught** | Flagged by code. Fixed only if Gemini’s review finds it | Flagged by code. Fixed only if Gemini’s review finds it |
| Card 7 ties EIM1 to the Hugging Face agents | **Not caught** | **Not caught** | Fixed only if Gemini’s review finds it | Fixed only if Gemini’s review finds it |
| No card mentions California’s lawsuit | **Not caught** | **Not caught** | Fixed only if Gemini’s review finds it | Fixed only if Gemini’s review finds it |
| Good cards 2, 3 and 4 stay as they were | Kept | Kept | Kept | Kept |

- **Caught by code**: FlipShorts removes or corrects it by itself, whatever Gemini says.
- **Fixed only if Gemini’s review finds it**: the review in this replay is scripted. It proves that FlipShorts acts on a review that names the problem. It does not prove that Gemini would name it. Only a real run can show that.
- **Not caught**: this version has no step that could catch it.
- **Kept**: a good card that no check changed or flagged, with and without the scripted review.

Search results and cards come from [the complete log](../run-logs/catch-me-up-since.txt). The lawsuit’s title and description were taken from [its page](https://www.technology.org/2026/11/17/california-sues-openai-ai-agents-hugging-face-attack-bonta/), because the real run did not find it.
