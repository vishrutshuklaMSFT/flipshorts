# Replay results by version

The mistakes found by hand in four real runs on one article, replayed on each version. Made by `node replay/compare-versions.mjs`.

## Run of Dec 22, 2026

| Case | 1.8.12 | 1.8.13 | 1.9.0 | 1.9.1 | 1.9.2 | 1.9.3 | 1.9.4 | 1.9.5 | 1.9.6 | 1.9.7 | 1.9.8 | 1.9.9 | 1.9.10 | 1.9.11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Card 1 credits Hugging Face with OpenAI’s own report | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| Card 5 is a page the article already links to | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| Card 6 shows the July attack as December news | **Not caught** | **Not caught** | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review |
| Card 7 ties EIM1 to the Hugging Face agents | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| No card mentions California’s lawsuit | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review |
| Good cards 2, 3 and 4 stay as they were | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept |

## Run of Dec 28, 2026, made with v1.9.1

| Case | 1.9.0 | 1.9.1 | 1.9.2 | 1.9.3 | 1.9.4 | 1.9.5 | 1.9.6 | 1.9.7 | 1.9.8 | 1.9.9 | 1.9.10 | 1.9.11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| The review asks only what its own cards answer, so nothing more is searched | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review | Fixed only if Gemini asks the question first or finds it in the review |
| The questions test says Passed although Gemini said something was missing | **Not caught** | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| A card credits “a follow-on technical analysis” with Elastic’s work | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Flagged by code. Fixed only if Gemini finds it in the review | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| OpenAI’s official report on the incident is labelled Related | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| The second escape and the public wiki are found but never used | **Not caught** | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| The two cards without a problem stay as they were | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept |

## Run of Dec 29, 2026, made with v1.9.2

Here nothing is scripted: these are Gemini's own cards and both of its real reviews.

| Case | 1.9.2 | 1.9.3 | 1.9.4 | 1.9.5 | 1.9.6 | 1.9.7 | 1.9.8 | 1.9.9 | 1.9.10 | 1.9.11 |
|---|---|---|---|---|---|---|---|---|---|---|
| A card says that customers were affected. The page says that no other customers were | **Not caught** | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| Cards stop in the middle of a sentence | **Not caught** | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| Five of nine cards carry a warning | **Not caught** | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| The reviewer names the questions by their text, and its answers are lost | **Not caught** | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| The California case and the second escape stay | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept | Kept |

## Run of Dec 29, 2026, made with v1.9.5

The first run with source pages. The cards, questions, searches and page passages are real. The review that finds the mistakes is scripted. With Gemini's real reviews, which approved every card, 1.9.6 and later change only two rows of this table: the second malware card and the two reworded searches are gone, and the two good cards stay.

| Case | 1.9.5 | 1.9.6 | 1.9.7 | 1.9.8 | 1.9.9 | 1.9.10 | 1.9.11 |
|---|---|---|---|---|---|---|---|
| A card says that tokens were revoked. Its source says that someone asked for that | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| A card says that OpenAI admitted its controls were insufficient. That was the newspaper’s judgment | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| A card gives an order of events that its source does not give | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| A card about three dismissed people leaves out that they deny the accusation | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| One malware campaign gets two cards | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| California’s lawsuit is found but gets no card | **Not caught** | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review | Fixed only if Gemini finds it in the review |
| Two of three extra searches only reword the first ones | **Not caught** | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code | Caught by code |
| The report on the July attack and the subpoena stay as they were | Kept | Kept | Kept | Kept | Kept | Kept | Kept |

## How to read this

- **Caught by code**: FlipShorts prevents or corrects it by itself, whatever Gemini says.
- **Flagged by code**: FlipShorts points it out to the reviewer. Until v1.9.3 it also marked the card if nobody corrected it.
- **Fixed only if Gemini asks the question first**: the question is scripted. It proves that a question written before the search leads to the missing news, whatever the review says. It does not prove that Gemini would ask it.
- **Fixed only if Gemini finds it in the review**: the review is scripted. It proves that FlipShorts acts on a review that names the problem, not that Gemini would name it.
- **Not caught**: this version has no step that could catch it.
- **Kept**: a card without a known problem that no check changed or marked, with and without the scripted review.

Only the fourth log holds source pages, and only a few sentences of each. In the first three tables, 1.9.5 and later run as they do when no page can be read or **Read source pages** is off.

Only a real run can show what Gemini does. Search results and cards come from the complete logs of [the first run](../run-logs/catch-me-up-since.txt), [the second](../run-logs/catch-me-up-since-v1.9.1.txt) and [the third](../run-logs/catch-me-up-since-v1.9.2.txt), and from the shortened log of [the fourth](../run-logs/catch-me-up-since-v1.9.5.txt). The lawsuit’s title and description were taken from [its page](https://www.technology.org/2026/11/17/california-sues-openai-ai-agents-hugging-face-attack-bonta/), because the first two runs did not find it.
