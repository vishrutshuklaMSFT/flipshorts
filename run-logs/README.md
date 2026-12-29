# Run logs

These are the **Copy full run** exports of 16 real FlipShorts runs. The first three in the table, one per tab, are the current ones, made with v1.9.12. **FlipShorts' author [chose them as good examples](../AGENTIC_AI.md#real-runs-v1912-one-per-tab),** so they don't show how often a run goes that well.

The older ones are kept for the mistakes they show. Three, one per tab, were made on December 23, 2026, one on December 28 and all others on December 29. Eleven are on [Anatomy of a Frontier Lab Agent Intrusion](https://huggingface.co/blog/agent-intrusion-technical-timeline) by Hugging Face. The two called `key-bridge` are on [a CBS Baltimore article](https://www.cbsnews.com/baltimore/news/leaders-of-baltimores-key-bridge-rebuilding-give-project-update-and-tour/) about rebuilding a bridge. The three with v1.9.9 are on [an article about Ebola vaccines](https://news.un.org/en/story/2026/08/1168072), [one about giant cuttlefish](https://www.abc.net.au/news/2026-08-21/giant-cuttlefish-sa-spencer-gulf-pirsa-count-decline/107062048) and [one about a space launch](https://www.techtimes.com/articles/327512/20260914/crew-13-launch-slips-late-september-after-nto-oxidizer-leak-dragon.htm).

[live-test-cards.md](live-test-cards.md) lists every card of the live tests on December 29, 24 with v1.9.7, 47 with v1.9.8 and 13 with v1.9.9, with a verdict, the reason, and when it was added.

| File | Tab | Lines | Steps | Time | Tokens | Estimated cost |
|---|---|---|---|---|---|---|
| [shorts-please-v1.9.12.txt](shorts-please-v1.9.12.txt) | Shorts please! | 300 | 5 | 14.2 s | 14,027 | $0.0078579 |
| [catch-me-up-since-v1.9.12-hugging-face.txt](catch-me-up-since-v1.9.12-hugging-face.txt) | Catch me up since... | 5,049 | 97 | 48.5 s | 55,799 | $0.0292863 |
| [kya-bolti-public-v1.9.12.txt](kya-bolti-public-v1.9.12.txt) | Kya bolti public? | 1,251 | 25 | 14.7 s | 8,504 | $0.0036556 |
| [shorts-please.txt](shorts-please.txt) | Shorts please! | 537 | 9 | 14.1 s | 27,208 | $0.01079917 |
| [catch-me-up-since.txt](catch-me-up-since.txt) | Catch me up since... | 1,216 | 35 | 16.0 s | 4,675 | $0.0029007 |
| [kya-bolti-public.txt](kya-bolti-public.txt) | Kya bolti public? | 1,329 | 25 | 11.3 s | 9,307 | $0.0037821 |
| [catch-me-up-since-v1.9.1.txt](catch-me-up-since-v1.9.1.txt) | Catch me up since... | 1,626 | 41 | 11.5 s | 7,323 | $0.0040273 |
| [catch-me-up-since-v1.9.2.txt](catch-me-up-since-v1.9.2.txt) | Catch me up since... | 2,804 | 72 | 24.4 s | 15,449 | $0.0094505 |
| [catch-me-up-since-v1.9.5.txt](catch-me-up-since-v1.9.5.txt) | Catch me up since... | 3,670 | 96 | 46.8 s | 23,773 | $0.0125021 |
| [catch-me-up-since-v1.9.8-hugging-face-1.txt](catch-me-up-since-v1.9.8-hugging-face-1.txt) | Catch me up since... | 5,273 | 106 | 75.5 s | 51,403 | $0.0230901 |
| [catch-me-up-since-v1.9.8-hugging-face-2.txt](catch-me-up-since-v1.9.8-hugging-face-2.txt) | Catch me up since... | 4,315 | 88 | 43.7 s | 52,915 | $0.0238275 |
| [catch-me-up-since-v1.9.8-key-bridge-1.txt](catch-me-up-since-v1.9.8-key-bridge-1.txt) | Catch me up since... | 3,906 | 84 | 38.9 s | 28,487 | $0.0131925 |
| [catch-me-up-since-v1.9.8-key-bridge-2.txt](catch-me-up-since-v1.9.8-key-bridge-2.txt) | Catch me up since... | 3,805 | 84 | 60.3 s | 31,412 | $0.014224 |
| [catch-me-up-since-v1.9.9-ebola.txt](catch-me-up-since-v1.9.9-ebola.txt) | Catch me up since... | 4,224 | 80 | 45.6 s | 36,845 | $0.0170881 |
| [catch-me-up-since-v1.9.9-cuttlefish.txt](catch-me-up-since-v1.9.9-cuttlefish.txt) | Catch me up since... | 4,017 | 83 | 38.6 s | 33,270 | $0.0155096 |
| [catch-me-up-since-v1.9.9-crew-13.txt](catch-me-up-since-v1.9.9-crew-13.txt) | Catch me up since... | 4,171 | 85 | 52.8 s | 35,901 | $0.0161383 |

- **Twelve logs are shortened, the other four are complete.** The first Shorts log contained the whole article twice, on lines 29 and 296, and [the comments below it](../AGENTIC_AI.md#comments-in-the-article-text). Its text belongs to Hugging Face, so only the first sentence is left, with a link to the original. The v1.9.5 log contained up to 2,000 characters of eight news articles and reports, several times over. Only the sentences that matter for the explained faults are left. Every cut is marked `[shortened]` or `[removed]` with its length. In the same log, three people whose dismissal was in the news are called Person A, B and C. In the four v1.9.8, the three v1.9.9 and the v1.9.12 timeline logs, the article is removed, and of each source page only the sentences are left that a card, its proof or its date rests on. The short extracts from the search are unchanged. The v1.9.12 timeline log also says Person A, B and C for the three dismissed people. Its Shorts log has only the first sentence of the article, and in its comments log only the four comments that a card cites are complete.
- **Version:** the file names say it, but for the three without one, which were made with v1.8.11 or v1.8.12 and don't record which. The v1.9.7 runs, and the v1.9.8 runs on the three newest articles, aren't published as logs, only their cards. The planned runs of v1.9.10 and v1.9.11 aren't published either, only [their results](../AGENTIC_AI.md#good-cards-by-version).
- **The cards contain mistakes.** [Example runs](../AGENTIC_AI.md#example-runs) explains each run, [what the checks missed](../AGENTIC_AI.md#what-the-checks-missed), [why the first review failed](../AGENTIC_AI.md#why-the-first-review-failed), [what the v1.9.2 run got right and wrong](../AGENTIC_AI.md#real-run-the-locked-questions-with-v192), [the same for v1.9.5](../AGENTIC_AI.md#real-run-the-source-pages-with-v195) and [for v1.9.12](../AGENTIC_AI.md#real-runs-v1912-one-per-tab), [the live test](../AGENTIC_AI.md#real-runs-the-live-test-with-v197-and-v198), and [v1.9.8 against v1.9.9](../AGENTIC_AI.md#real-runs-v198-against-v199-on-three-new-articles).

## How a log is prepared for publishing

A log from any Chrome can be added here. It goes through these steps:

1. **Export it.** Open Debug after the run, select **Copy full run**, and save the text as a file. FlipShorts leaves out keys, request headers and commenters' names by itself. The untouched export stays private.
2. **Remove the article.** Its text belongs to its publisher. The title stays, and this page links to the original.
3. **Shorten the source pages.** Only the sentences stay that a card, its proof or its date rests on. The short extracts from the search stay as they are.
4. **Mark every cut** with `[removed]` or `[shortened]` and its length, and say at the top of the file what was cut. Steps, times, tokens, costs, Gemini's answers and mistakes stay as they were.
5. **Protect people.** Private people who are accused of something become Person A, B and so on. Comments were written by readers, so names and contact details inside them go too. The first comments log has the text of 30 public comments, without names. In the one with v1.9.12, only the cited comments are complete.
6. **Search the result** for keys, email addresses, paths on the computer, commenters' names and the names from step 5. Text that was cut must not be left anywhere else in the file.
7. **Name and list it.** The file name says the tab, the version and the subject, for example `catch-me-up-since-v1.9.9-ebola.txt`. Its numbers go into the table above, copied from the log.

If a log's cards are judged, each one is compared with its real source page and added to [live-test-cards.md](live-test-cards.md), good or bad.
