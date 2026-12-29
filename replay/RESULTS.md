# Replay results by version

The mistakes found by hand in two real runs on one article, replayed on each version. Made by `node replay/compare-versions.mjs`.

## Run of Dec 22, 2026

| Case | 1.8.12 | 1.8.13 | 1.9.0 | 1.9.1 | 1.9.2 | 1.9.3 |
|---|---|---|---|---|---|---|
| Card 1 credits Hugging Face with OpenAI’s own report | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| Card 5 is a page the article already links to | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| Card 6 shows the July attack as December news | **Not caught** | **Not caught** | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review |
| Card 7 ties EIM1 to the Hugging Face agents | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| No card mentions California’s lawsuit | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review |
| Good cards 2, 3 and 4 stay as they were | Kept | Kept | Kept | Kept | Kept | Kept |

## Run of Dec 28, 2026, made with v1.9.1

| Case | 1.9.0 | 1.9.1 | 1.9.2 | 1.9.3 |
|---|---|---|---|---|
| The review asks only what its own cards answer, so nothing more is searched | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review |
| The questions test says Passed although Gemini said something was missing | **Not caught** | **Not caught** | Caught by code | Caught by code |
| A card credits “a follow-on technical analysis” with Elastic’s work | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review |
| OpenAI’s official report on the incident is labelled Related | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| The second escape and the public wiki are found but never used | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| The two cards without a problem stay as they were | Kept | Kept | Kept | Kept |

## How to read this

- **Caught by code**: FlipShorts prevents or corrects it by itself, whatever Gemini says.
- **Flagged by code**: FlipShorts points it out to the reviewer and marks the card if nobody corrects it.
- **Fixed only if Gemini asks the question first**: the question is scripted. It proves that a question written before the search leads to the missing news, whatever the review says. It does not prove that Gemini would ask it.
- **Fixed only if Gemini finds it in the review**: the review is scripted. It proves that FlipShorts acts on a review that names the problem, not that Gemini would name it.
- **Not caught**: this version has no step that could catch it.
- **Kept**: a card without a known problem that no check changed or marked, with and without the scripted review.

Only a real run can show what Gemini does. Search results and cards come from the complete logs of [the first run](../run-logs/catch-me-up-since.txt) and [the second](../run-logs/catch-me-up-since-v1.9.1.txt). The lawsuit’s title and description were taken from [its page](https://www.technology.org/2026/11/17/california-sues-openai-ai-agents-hugging-face-attack-bonta/), because neither run found it.
