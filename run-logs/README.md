# Run logs

These are the **Copy full run** exports of 13 real FlipShorts runs. The first three, one per tab, were made on December 23, 2026, the fourth on December 28 and the others on December 29. Eight are on [Anatomy of a Frontier Lab Agent Intrusion](https://huggingface.co/blog/agent-intrusion-technical-timeline) by Hugging Face. The two called `key-bridge` are on [a CBS Baltimore article](https://www.cbsnews.com/baltimore/news/leaders-of-baltimores-key-bridge-rebuilding-give-project-update-and-tour/) about rebuilding a bridge. The three with v1.9.9 are on [an article about Ebola vaccines](https://news.un.org/en/story/2026/08/1168072), [one about giant cuttlefish](https://www.abc.net.au/news/2026-08-21/giant-cuttlefish-sa-spencer-gulf-pirsa-count-decline/107062048) and [one about a space launch](https://www.techtimes.com/articles/327512/20260914/crew-13-launch-slips-late-september-after-nto-oxidizer-leak-dragon.htm).

[live-test-cards.md](live-test-cards.md) lists every card of the live tests on December 29, 24 with v1.9.7, 47 with v1.9.8 and 13 with v1.9.9, with a verdict, the reason, and when it was added.

| File | Tab | Lines | Steps | Time | Tokens | Estimated cost |
|---|---|---|---|---|---|---|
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

- **Nine logs are shortened, the other four are complete.** The Shorts log contained the whole article twice, on lines 29 and 296. Its text belongs to Hugging Face, so only the first sentence is left, with a link to the original. The v1.9.5 log contained up to 2,000 characters of eight news articles and reports, several times over. Only the sentences that matter for the explained faults are left. Every cut is marked `[shortened]` or `[removed]` with its length. In the same log, three people whose dismissal was in the news are called Person A, B and C. In the four v1.9.8 and three v1.9.9 logs, the article is removed, and of each source page only the sentences are left that a card, its proof or its date rests on. The short extracts from the search are unchanged.
- **Version:** v1.8.11 or v1.8.12 for the first three, which don't record it, v1.9.1 for the fourth, v1.9.2 for the fifth, v1.9.5 for the sixth, v1.9.8 for the next four, and v1.9.9 for the last three. The v1.9.7 runs, and the v1.9.8 runs on the three newest articles, aren't published as logs, only their cards.
- **The cards contain mistakes.** [Example runs](../AGENTIC_AI.md#example-runs) explains each run, [what the checks missed](../AGENTIC_AI.md#what-the-checks-missed), [why the first review failed](../AGENTIC_AI.md#why-the-first-review-failed), [what the fifth run got right and wrong](../AGENTIC_AI.md#real-run-the-locked-questions-with-v192), [the same for the sixth](../AGENTIC_AI.md#real-run-the-source-pages-with-v195), [the live test](../AGENTIC_AI.md#real-runs-the-live-test-with-v197-and-v198), and [v1.9.8 against v1.9.9](../AGENTIC_AI.md#real-runs-v198-against-v199-on-three-new-articles).

## How a log is prepared for publishing

A log from any Chrome can be added here. It goes through these steps:

1. **Export it.** Open Debug after the run, select **Copy full run**, and save the text as a file. FlipShorts leaves out keys, request headers and commenters' names by itself. The untouched export stays private.
2. **Remove the article.** Its text belongs to its publisher. The title stays, and this page links to the original.
3. **Shorten the source pages.** Only the sentences stay that a card, its proof or its date rests on. The short extracts from the search stay as they are.
4. **Mark every cut** with `[removed]` or `[shortened]` and its length, and say at the top of the file what was cut. Steps, times, tokens, costs, Gemini's answers and mistakes stay as they were.
5. **Protect people.** Private people who are accused of something become Person A, B and so on. Comments were written by readers, so names and contact details inside them go too. The one comments log here has the text of 30 public comments, without names. The later comments runs weren't published.
6. **Search the result** for keys, email addresses, paths on the computer, commenters' names and the names from step 5. Text that was cut must not be left anywhere else in the file.
7. **Name and list it.** The file name says the tab, the version and the subject, for example `catch-me-up-since-v1.9.9-ebola.txt`. Its numbers go into the table above, copied from the log.

If a log's cards are judged, each one is compared with its real source page and added to [live-test-cards.md](live-test-cards.md), good or bad.
