# Run logs

These are the **Copy full run** exports of six real FlipShorts runs. The first three, one per tab, were made on December 23, 2026, the fourth on December 28 and the last two on December 29. All are on one article: [Anatomy of a Frontier Lab Agent Intrusion](https://huggingface.co/blog/agent-intrusion-technical-timeline) by Hugging Face.

| File | Tab | Lines | Steps | Time | Tokens | Estimated cost |
|---|---|---|---|---|---|---|
| [shorts-please.txt](shorts-please.txt) | Shorts please! | 537 | 9 | 14.1 s | 27,208 | $0.01079917 |
| [catch-me-up-since.txt](catch-me-up-since.txt) | Catch me up since... | 1,216 | 35 | 16.0 s | 4,675 | $0.0029007 |
| [kya-bolti-public.txt](kya-bolti-public.txt) | Kya bolti public? | 1,329 | 25 | 11.3 s | 9,307 | $0.0037821 |
| [catch-me-up-since-v1.9.1.txt](catch-me-up-since-v1.9.1.txt) | Catch me up since... | 1,626 | 41 | 11.5 s | 7,323 | $0.0040273 |
| [catch-me-up-since-v1.9.2.txt](catch-me-up-since-v1.9.2.txt) | Catch me up since... | 2,804 | 72 | 24.4 s | 15,449 | $0.0094505 |
| [catch-me-up-since-v1.9.5.txt](catch-me-up-since-v1.9.5.txt) | Catch me up since... | 3,670 | 96 | 46.8 s | 23,773 | $0.0125021 |

- **Two logs are shortened, the other four are complete.** The Shorts log contained the whole article twice, on lines 29 and 296. Its text belongs to Hugging Face, so only the first sentence is left, with a link to the original. The v1.9.5 log contained up to 2,000 characters of eight news articles and reports, several times over. Only the sentences that matter for the explained faults are left. Every cut is marked `[shortened]` or `[removed]` with its length. In the same log, three people whose dismissal was in the news are called Person A, B and C.
- **Version:** v1.8.11 or v1.8.12 for the first three, which don't record it, v1.9.1 for the fourth, v1.9.2 for the fifth, and v1.9.5 for the sixth.
- **The cards contain mistakes.** [Example runs](../AGENTIC_AI.md#example-runs) explains each run, [what the checks missed](../AGENTIC_AI.md#what-the-checks-missed), [why the first review failed](../AGENTIC_AI.md#why-the-first-review-failed), [what the fifth run got right and wrong](../AGENTIC_AI.md#real-run-the-locked-questions-with-v192), and [the same for the sixth](../AGENTIC_AI.md#real-run-the-source-pages-with-v195).
