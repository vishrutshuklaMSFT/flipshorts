# Live test: all 49 cards

Eight real runs of **Catch me up since...** on December 29, 2026, four with v1.9.7 and four with v1.9.8. [The live test](../AGENTIC_AI.md#real-runs-the-live-test-with-v197-and-v198) explains the setup and what the results mean.

Each card was compared with its real source page by GitHub Copilot, which also writes FlipShorts’ code. This isn’t an independent check. For 11 cards the page couldn’t be opened. They say what was used instead. Headings are as FlipShorts showed them.

| Verdict | Meaning |
|---|---|
| **Good** | True to its source, about this story or something close to it, and new |
| **Repeats another card** | The same event is already on another card |
| **Nothing new** | It says too little, or reports as new what the article already had |
| **Side detail** | True, but about something the article only mentions |
| **Misleading or wrong** | A wrong date, a wrong answer, or words that suggest something else |

## v1.9.7, Hugging Face 1

6 of 7 good.

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [OpenAI – Hugging Face Incident Technical Report](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf) | Nothing new | A garbled quote. A chapter title runs into a sentence about July 16. |
| 2 | [UK AISI disables internet in evals](https://agentblog.threatline.io/posts/aisi-secure-evaluation-environment-rebuild) | **Good** |  |
| 3 | [Docker Harbor adds microVM sandboxes](https://infoq.com/news/2026/10/ai-agents-harbor-docker) | **Good** |  |
| 4 | [House Democrats press AI labs on safety](https://democrats-science.house.gov/news/press-releases/house-democratic-committee-leaders-request-frontier-ai-companies-report-misalignment-and-safety-incidents-to-congress-within-48-hours) | **Good** |  |
| 5 | [California sues OpenAI over agent hack of Hugging Face, citing company conduct, not agent intent](https://msn.com/en-us/news/other/california-sues-openai-over-agent-hack-of-hugging-face-citing-company-conduct-not-agent-intent/ar-AA2hAZyS) | **Good** | Only the headline could be read. Other reports confirm it. |
| 6 | [Four state AGs sue major AI labs](https://siliconangle.com/2026/12/16/four-states-sue-ai-labs-over-frontier-model-safety-practices) | **Good** |  |
| 7 | [OpenAI mandates safety approvals for inference research after Hugging Face breach](https://investing.com/news/stock-market-news/openai-mandates-safety-approvals-for-inference-research-after-hugging-face-breach-5101821) | **Good** | Only the headline could be read. OpenAI’s own post confirms it. |

## v1.9.7, Hugging Face 2

4 of 7 good.

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [OpenAI Rogue Agent Incident Touches Additional Accounts](https://venturepost.co/tech-policy/openai-hugging-face-hack-3) | **Good** |  |
| 2 | [OpenAI – Hugging Face Incident Technical Report](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf) | Nothing new | Quotes the sentence that says why the report was published, not what it found. |
| 3 | [Reports Detail Swarm Activity in Hugging Face Breach](https://hawley.senate.gov/wp-content/uploads/2026/09/2026-09-09-Hawley-Letter-to-OpenAI-re-Hugging-Face-AI-Agent-Hack.pdf) | **Good** | The Senate’s PDF couldn’t be opened. The senator’s web page has the same text. |
| 4 | [US Senator Launches Inquiry Into OpenAI Over Breach](https://qz.com/gop-senate-subcommittee-openai-hugging-face-investigation-091026) | **Good** | The label should be Same story. |
| 5 | [DOJ and California AG Investigate Hugging Face Breach](https://theguardian.com/us-news/2026/oct/01/california-opens-investigation-openai-hack) | Misleading or wrong | Reads as if two authorities investigate. It is one investigation, by California’s own Department of Justice. The source is ambiguous too. |
| 6 | [OpenAI Expands Misalignment Monitoring After Breach](https://tsnmedia.org/openai-frontier-misalignment-monitoring) | **Good** |  |
| 7 | [OpenAI Rogue Agent Breach Hits Modal Customer, Four Accounts](https://breached.company/openais-rogue-agent-breach-spreads-second-company) | Repeats another card | The same extra accounts as card 1, with a different number. |

## v1.9.7, Key Bridge 1

2 of 3 good.

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [Maryland's top transportation engineer chosen to lead MDTA beginning in February](https://cbsnews.com/baltimore/news/maryland-top-transportation-engineer-chosen-lead-mdta) | **Good** |  |
| 2 | [Maryland Transportation Authority names Jim Harkness as new director](https://maryland-express.com/politics/maryland-transportation-authority-names-jim-harkness-as-new-director) | Repeats another card | The new director again. The page couldn’t be opened. Checked against the text that TinyFish found. |
| 3 | [MDTA Seeks Bids for South Land Approach Construction](https://baltimorechronicle.com/baltimore/key-bridge-rebuild-south-land-approach-bids) | **Good** | “Keeping the project on track” is slightly stronger than the source. The page couldn’t be opened. Checked against the text that TinyFish read. |

## v1.9.7, Key Bridge 2

4 of 7 good.

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [Governor Moore Announces Key Bridge Rebuild Dashboard, Giving Marylanders a…](https://governor.maryland.gov/news/press-releases/governor-moore-announces-key-bridge-rebuild-dashboard-giving-marylanders-clearer-view-construc) | **Good** |  |
| 2 | [Maryland gubernatorial hopeful Dan Cox says he has a faster plan to rebuild the…](https://cbsnews.com/baltimore/news/maryland-governor-hopeful-dan-cox-plans-key-bridge) | Nothing new | An old cost figure, shown as the answer to a question about new ones. |
| 3 | [South Pylon Foundation Piles Reach 89 Percent](https://harborbeat.com/article/key-bridge-rebuild-south-pylon-foundation-piles-89-done-work-trestles-finished) | **Good** |  |
| 4 | [New $38M contract awarded to Joseph B. Fay Company for Key Bridge rebuild](https://wbal.com/new-38m-contract-awarded-to-joseph-b-fay-company-for-key-bridge-rebuild) | **Good** |  |
| 5 | [Key Bridge Rebuild KEYnected Newsletter Edition 7](https://keybridgerebuild.com/wp-content/uploads/2026/12/KEYnected-Edition-7.pdf) | Nothing new | The total number of piles, shown as the answer to how many are installed. The page has that number too. |
| 6 | [Governor Moore Announces MDTA Seeks Bids For Key Bridge Rebuild South Land…](https://governor.maryland.gov/news/press-releases/governor-moore-announces-mdta-seeks-bids-key-bridge-rebuild-south-land-approach-contract) | **Good** |  |
| 7 | [Contracts, Cost and 2030 Timeline](https://baltimorechronicle.com/baltimore/key-bridge-rebuild-south-land-approach-bids) | Misleading or wrong | Says “about November 2025”. The contract was reported in December 2026. The page couldn’t be opened. Checked against the text that TinyFish read and another report. |

## v1.9.8, Hugging Face 1

4 of 9 good. [Log](catch-me-up-since-v1.9.8-hugging-face-1.txt).

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [OpenAI releases its official report on the Hugging Face breach](https://techcrunch.com/2026/08/26/openai-releases-its-official-report-on-the-hugging-face-breach) | Repeats another card | The same report as card 2. This one only says that it came out. |
| 2 | [OpenAI Investigation Details Swarm Intrusion](https://labs.cloudsecurityalliance.org/research/csa-research-note-hugging-face-rogue-agent-swarm-20260902-cs) | **Good** | The page couldn’t be opened. Checked against the text that TinyFish read. |
| 3 | [GLM 5.2 Exhibits High Rate of Reward Hacking](https://github.com/Shadow-LLM/failure-cases/issues/197) | Side detail | About how another model behaves in coding tests. |
| 4 | [Preprint says a multi-agent harness moves open-weight models toward…](https://safeai.watch/latest/2026-11-03-preprint-says-a-multi-agent-harness-moves-open-weight-models) | Side detail | A research paper on an exploit tool. It doesn’t answer the question it is linked to. |
| 5 | [OpenAI Model Writes Network Code to Evade Sandbox](https://securityweek.com/openai-model-wrote-its-own-network-code-to-get-around-sandbox-restrictions) | **Good** |  |
| 6 | [California Sues OpenAI Over AI Agent Cyberattack](https://yahoo.com/news/politics/articles/california-sues-openai-over-ai-215713463.html) | **Good** |  |
| 7 | [OpenAI Hardens Infrastructure After Escapes](https://openai.com/index/securing-our-frontier-model-training-environment) | Misleading or wrong | Dated December 23. The page says October 23. TinyFish reported the wrong date. |
| 8 | [Hugging Face CEO Details 17,600 Attacker Actions](https://insight.tmcnet.com/insight/ai-agent-breach-hugging-face-ceo-reveals-sam-altmans-call-f3479a) | Misleading or wrong | The news is a podcast of December 24, but the card says “about Jul 13, 2026”. |
| 9 | [JFrog Identifies Repositories Testing AI Code Loading](https://cybersecuritynews.com/hugging-face-ai-models-attacks) | **Good** |  |

## v1.9.8, Hugging Face 2

5 of 9 good. [Log](catch-me-up-since-v1.9.8-hugging-face-2.txt).

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [SaferAI Publishes Independent Cyber Risk Evaluation of GLM-5.2](https://safer-ai.org/research/glm-5-2-evaluation-report) | Side detail | About a model that the article mentions in passing. |
| 2 | [Zhipu AI's GLM-5.2 Model Examined for Safety and Refusal Gaps](https://lumienai.com/news/open-weight-ai-safety-gap-glm-5-2-saferai-report) | Repeats another card | The same evaluation as card 1, from another site. |
| 3 | [Frontier Labs Disclose Multiple Unsanctioned Agent Actions](https://labs.cloudsecurityalliance.org/research/csa-research-note-frontier-agent-unsanctioned-action-pattern) | **Good** | The page couldn’t be opened. Checked against the text that TinyFish read. |
| 4 | [Rogue AI Agents and Frontier Lab Concentration Risk](https://labs.cloudsecurityalliance.org/research/csa-research-note-frontier-ai-concentration-risk-20260929-cs) | **Good** | A long sentence, but it names what else happened. The page couldn’t be opened. Checked against the text that TinyFish read. |
| 5 | [Pluto Security Links 31 Malicious Repositories to Miner Campaign](https://theincidentboard.com/incidents/hugging-face-malicious-models) | **Good** |  |
| 6 | [Hugging Face Executive Warns of Security Risks to Open Source AI](https://techcrunch.com/2026/11/10/cyberattacks-threaten-to-make-open-source-ai-a-little-less-open-hugging-face-exec-warns) | **Good** |  |
| 7 | [OpenAI and Hugging Face Disclose Autonomous AI Agent Breach](https://incidents.sefra.io/incidents/air-0009) | Nothing new | The disclosure of July, shown as news of December 10. |
| 8 | [Hugging Face Details Technical Timeline of July Agent Intrusion](https://huggingface.co/buckets/hf-doc-build/blog/tree/agent-intrusion-technical-timeline.md) | Nothing new | This is the article itself, from a copy at another address with a later date. |
| 9 | [OpenAI Upgrades Internal Security Following Hugging Face Breach](https://i.ifeng.com/c/8z4w6D1wBdG) | **Good** | The source is in Chinese. The page couldn’t be opened. Checked against the text that TinyFish read. |

## v1.9.8, Key Bridge 1

4 of 4 good. [Log](catch-me-up-since-v1.9.8-key-bridge-1.txt).

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [Key Bridge collapse: Maryland has spent more than $600M so far](https://yahoo.com/news/us/articles/key-bridge-collapse-maryland-launches-153800595.html) | **Good** |  |
| 2 | [Maryland Awards $38.6M Demolition Contract](https://news.kilambi.com/stories/2026-11-22-key-bridge-demolition-contract) | **Good** | Links to two sources. |
| 3 | [Arup-SYSTRA JV Tapped to Design New Key Bridge](https://enr.com/articles/64428-arup-systra-jv-tapped-to-design-new-key-bridge) | **Good** | The page couldn’t be opened. Checked against the text that TinyFish read. |
| 4 | [MDTA Seeks Bids For South Land Approach](https://governor.maryland.gov/news/press-releases/governor-moore-announces-mdta-seeks-bids-key-bridge-rebuild-south-land-approach-contract) | **Good** | Links to two sources. |

## v1.9.8, Key Bridge 2

2 of 3 good. [Log](catch-me-up-since-v1.9.8-key-bridge-2.txt).

| Card | Heading | Verdict | Why |
|---|---|---|---|
| 1 | [New Contract Awarded for Key Bridge Demolition](https://wbaltv.com/article/baltimore-key-bridge-rebuild-38m-contract/74476880) | **Good** | Links to two sources. |
| 2 | [TRANSPORTATION](https://digital.enr.com/articles/transportation?article_id=5250684&i=874740) | Misleading or wrong | The fact is right, but it is shown as the answer to who replaces the builder. This is the designer. The heading is only “TRANSPORTATION”. |
| 3 | [MDTA Seeks Bids For South Land Approach](https://governor.maryland.gov/news/press-releases/governor-moore-announces-mdta-seeks-bids-key-bridge-rebuild-south-land-approach-contract) | **Good** |  |
