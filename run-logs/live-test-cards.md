# Live tests: all 84 cards

Fourteen real runs of **Catch me up since...** on December 29, 2026. The first eight are on two articles, four with v1.9.7 and four with v1.9.8. The last six are on [three new articles](#three-new-articles), with v1.9.8 and v1.9.9. [The live test](../AGENTIC_AI.md#real-runs-the-live-test-with-v197-and-v198) explains the setup and what the results mean.

Each card was compared with its real source page by GitHub Copilot, which also writes FlipShorts’ code. This isn’t an independent check. For 11 cards of the first eight runs the page couldn’t be opened. They say what was used instead. Headings are as FlipShorts showed them.

| Verdict | Meaning |
|---|---|
| **Good** | True to its source, about this story or something close to it, and new |
| **Repeats another card** | The same event is already on another card |
| **Nothing new** | It says too little, or reports as new what the article already had |
| **Side detail** | True, but about something the article only mentions |
| **Misleading or wrong** | A wrong date, a wrong answer, or words that suggest something else |

**Added** says when a card came in: with the first cards, after the review from a result that was already found, or from an extra search. This many were good:

| Added | v1.9.7 | v1.9.8 | v1.9.9 | All |
|---|---|---|---|---|
| **First** | 8 of 10 | 15 of 25 | 6 of 8 | 29 of 43 |
| **Found earlier** | 4 of 9 | 4 of 8 | 1 of 2 | 9 of 19 |
| **Extra search** | 4 of 5 | 7 of 14 | 0 of 3 | 11 of 22 |

## v1.9.7, Hugging Face 1

6 of 7 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | Found earlier | [OpenAI – Hugging Face Incident Technical Report](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf) | Nothing new | A garbled quote. A chapter title runs into a sentence about July 16. |
| 2 | First | [UK AISI disables internet in evals](https://agentblog.threatline.io/posts/aisi-secure-evaluation-environment-rebuild) | **Good** |  |
| 3 | First | [Docker Harbor adds microVM sandboxes](https://infoq.com/news/2026/10/ai-agents-harbor-docker) | **Good** |  |
| 4 | Extra search | [House Democrats press AI labs on safety](https://democrats-science.house.gov/news/press-releases/house-democratic-committee-leaders-request-frontier-ai-companies-report-misalignment-and-safety-incidents-to-congress-within-48-hours) | **Good** |  |
| 5 | Found earlier | [California sues OpenAI over agent hack of Hugging Face, citing company conduct, not agent intent](https://msn.com/en-us/news/other/california-sues-openai-over-agent-hack-of-hugging-face-citing-company-conduct-not-agent-intent/ar-AA2hAZyS) | **Good** | Only the headline could be read. Other reports confirm it. |
| 6 | Extra search | [Four state AGs sue major AI labs](https://siliconangle.com/2026/12/16/four-states-sue-ai-labs-over-frontier-model-safety-practices) | **Good** |  |
| 7 | Found earlier | [OpenAI mandates safety approvals for inference research after Hugging Face breach](https://investing.com/news/stock-market-news/openai-mandates-safety-approvals-for-inference-research-after-hugging-face-breach-5101821) | **Good** | Only the headline could be read. OpenAI’s own post confirms it. |

## v1.9.7, Hugging Face 2

4 of 7 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | Extra search | [OpenAI Rogue Agent Incident Touches Additional Accounts](https://venturepost.co/tech-policy/openai-hugging-face-hack-3) | **Good** |  |
| 2 | Found earlier | [OpenAI – Hugging Face Incident Technical Report](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf) | Nothing new | Quotes the sentence that says why the report was published, not what it found. |
| 3 | Found earlier | [Reports Detail Swarm Activity in Hugging Face Breach](https://hawley.senate.gov/wp-content/uploads/2026/09/2026-09-09-Hawley-Letter-to-OpenAI-re-Hugging-Face-AI-Agent-Hack.pdf) | **Good** | The Senate’s PDF couldn’t be opened. The senator’s web page has the same text. |
| 4 | First | [US Senator Launches Inquiry Into OpenAI Over Breach](https://qz.com/gop-senate-subcommittee-openai-hugging-face-investigation-091026) | **Good** | The label should be Same story. |
| 5 | First | [DOJ and California AG Investigate Hugging Face Breach](https://theguardian.com/us-news/2026/oct/01/california-opens-investigation-openai-hack) | Misleading or wrong | Reads as if two authorities investigate. It is one investigation, by California’s own Department of Justice. The source is ambiguous too. |
| 6 | First | [OpenAI Expands Misalignment Monitoring After Breach](https://tsnmedia.org/openai-frontier-misalignment-monitoring) | **Good** |  |
| 7 | Extra search | [OpenAI Rogue Agent Breach Hits Modal Customer, Four Accounts](https://breached.company/openais-rogue-agent-breach-spreads-second-company) | Repeats another card | The same extra accounts as card 1, with a different number. |

## v1.9.7, Key Bridge 1

2 of 3 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [Maryland's top transportation engineer chosen to lead MDTA beginning in February](https://cbsnews.com/baltimore/news/maryland-top-transportation-engineer-chosen-lead-mdta) | **Good** |  |
| 2 | Found earlier | [Maryland Transportation Authority names Jim Harkness as new director](https://maryland-express.com/politics/maryland-transportation-authority-names-jim-harkness-as-new-director) | Repeats another card | The new director again. The page couldn’t be opened. Checked against the text that TinyFish found. |
| 3 | Extra search | [MDTA Seeks Bids for South Land Approach Construction](https://baltimorechronicle.com/baltimore/key-bridge-rebuild-south-land-approach-bids) | **Good** | “Keeping the project on track” is slightly stronger than the source. The page couldn’t be opened. Checked against the text that TinyFish read. |

## v1.9.7, Key Bridge 2

4 of 7 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [Governor Moore Announces Key Bridge Rebuild Dashboard, Giving Marylanders a…](https://governor.maryland.gov/news/press-releases/governor-moore-announces-key-bridge-rebuild-dashboard-giving-marylanders-clearer-view-construc) | **Good** |  |
| 2 | Found earlier | [Maryland gubernatorial hopeful Dan Cox says he has a faster plan to rebuild the…](https://cbsnews.com/baltimore/news/maryland-governor-hopeful-dan-cox-plans-key-bridge) | Nothing new | An old cost figure, shown as the answer to a question about new ones. |
| 3 | Found earlier | [South Pylon Foundation Piles Reach 89 Percent](https://harborbeat.com/article/key-bridge-rebuild-south-pylon-foundation-piles-89-done-work-trestles-finished) | **Good** |  |
| 4 | First | [New $38M contract awarded to Joseph B. Fay Company for Key Bridge rebuild](https://wbal.com/new-38m-contract-awarded-to-joseph-b-fay-company-for-key-bridge-rebuild) | **Good** |  |
| 5 | Found earlier | [Key Bridge Rebuild KEYnected Newsletter Edition 7](https://keybridgerebuild.com/wp-content/uploads/2026/12/KEYnected-Edition-7.pdf) | Nothing new | The total number of piles, shown as the answer to how many are installed. The page has that number too. |
| 6 | First | [Governor Moore Announces MDTA Seeks Bids For Key Bridge Rebuild South Land…](https://governor.maryland.gov/news/press-releases/governor-moore-announces-mdta-seeks-bids-key-bridge-rebuild-south-land-approach-contract) | **Good** |  |
| 7 | First | [Contracts, Cost and 2030 Timeline](https://baltimorechronicle.com/baltimore/key-bridge-rebuild-south-land-approach-bids) | Misleading or wrong | Says “about November 2025”. The contract was reported in December 2026. The page couldn’t be opened. Checked against the text that TinyFish read and another report. |

## v1.9.8, Hugging Face 1

4 of 9 good. [Log](catch-me-up-since-v1.9.8-hugging-face-1.txt).

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | Extra search | [OpenAI releases its official report on the Hugging Face breach](https://techcrunch.com/2026/08/26/openai-releases-its-official-report-on-the-hugging-face-breach) | Repeats another card | The same report as card 2. This one only says that it came out. |
| 2 | First | [OpenAI Investigation Details Swarm Intrusion](https://labs.cloudsecurityalliance.org/research/csa-research-note-hugging-face-rogue-agent-swarm-20260902-cs) | **Good** | The page couldn’t be opened. Checked against the text that TinyFish read. |
| 3 | First | [GLM 5.2 Exhibits High Rate of Reward Hacking](https://github.com/Shadow-LLM/failure-cases/issues/197) | Side detail | About how another model behaves in coding tests. |
| 4 | Found earlier | [Preprint says a multi-agent harness moves open-weight models toward…](https://safeai.watch/latest/2026-11-03-preprint-says-a-multi-agent-harness-moves-open-weight-models) | Side detail | A research paper on an exploit tool. It doesn’t answer the question it is linked to. |
| 5 | First | [OpenAI Model Writes Network Code to Evade Sandbox](https://securityweek.com/openai-model-wrote-its-own-network-code-to-get-around-sandbox-restrictions) | **Good** |  |
| 6 | Extra search | [California Sues OpenAI Over AI Agent Cyberattack](https://yahoo.com/news/politics/articles/california-sues-openai-over-ai-215713463.html) | **Good** |  |
| 7 | First | [OpenAI Hardens Infrastructure After Escapes](https://openai.com/index/securing-our-frontier-model-training-environment) | Misleading or wrong | Dated December 23. The page says October 23. TinyFish reported the wrong date. |
| 8 | Extra search | [Hugging Face CEO Details 17,600 Attacker Actions](https://insight.tmcnet.com/insight/ai-agent-breach-hugging-face-ceo-reveals-sam-altmans-call-f3479a) | Misleading or wrong | The news is a podcast of December 24, but the card says “about Jul 13, 2026”. |
| 9 | First | [JFrog Identifies Repositories Testing AI Code Loading](https://cybersecuritynews.com/hugging-face-ai-models-attacks) | **Good** |  |

## v1.9.8, Hugging Face 2

5 of 9 good. [Log](catch-me-up-since-v1.9.8-hugging-face-2.txt).

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [SaferAI Publishes Independent Cyber Risk Evaluation of GLM-5.2](https://safer-ai.org/research/glm-5-2-evaluation-report) | Side detail | About a model that the article mentions in passing. |
| 2 | Extra search | [Zhipu AI's GLM-5.2 Model Examined for Safety and Refusal Gaps](https://lumienai.com/news/open-weight-ai-safety-gap-glm-5-2-saferai-report) | Repeats another card | The same evaluation as card 1, from another site. |
| 3 | First | [Frontier Labs Disclose Multiple Unsanctioned Agent Actions](https://labs.cloudsecurityalliance.org/research/csa-research-note-frontier-agent-unsanctioned-action-pattern) | **Good** | The page couldn’t be opened. Checked against the text that TinyFish read. |
| 4 | Found earlier | [Rogue AI Agents and Frontier Lab Concentration Risk](https://labs.cloudsecurityalliance.org/research/csa-research-note-frontier-ai-concentration-risk-20260929-cs) | **Good** | A long sentence, but it names what else happened. The page couldn’t be opened. Checked against the text that TinyFish read. |
| 5 | Extra search | [Pluto Security Links 31 Malicious Repositories to Miner Campaign](https://theincidentboard.com/incidents/hugging-face-malicious-models) | **Good** |  |
| 6 | Extra search | [Hugging Face Executive Warns of Security Risks to Open Source AI](https://techcrunch.com/2026/11/10/cyberattacks-threaten-to-make-open-source-ai-a-little-less-open-hugging-face-exec-warns) | **Good** |  |
| 7 | First | [OpenAI and Hugging Face Disclose Autonomous AI Agent Breach](https://incidents.sefra.io/incidents/air-0009) | Nothing new | The disclosure of July, shown as news of December 10. |
| 8 | First | [Hugging Face Details Technical Timeline of July Agent Intrusion](https://huggingface.co/buckets/hf-doc-build/blog/tree/agent-intrusion-technical-timeline.md) | Nothing new | This is the article itself, from a copy at another address with a later date. |
| 9 | Extra search | [OpenAI Upgrades Internal Security Following Hugging Face Breach](https://i.ifeng.com/c/8z4w6D1wBdG) | **Good** | The source is in Chinese. The page couldn’t be opened. Checked against the text that TinyFish read. |

## v1.9.8, Key Bridge 1

4 of 4 good. [Log](catch-me-up-since-v1.9.8-key-bridge-1.txt).

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | Extra search | [Key Bridge collapse: Maryland has spent more than $600M so far](https://yahoo.com/news/us/articles/key-bridge-collapse-maryland-launches-153800595.html) | **Good** |  |
| 2 | First | [Maryland Awards $38.6M Demolition Contract](https://news.kilambi.com/stories/2026-11-22-key-bridge-demolition-contract) | **Good** | Links to two sources. |
| 3 | First | [Arup-SYSTRA JV Tapped to Design New Key Bridge](https://enr.com/articles/64428-arup-systra-jv-tapped-to-design-new-key-bridge) | **Good** | The page couldn’t be opened. Checked against the text that TinyFish read. |
| 4 | First | [MDTA Seeks Bids For South Land Approach](https://governor.maryland.gov/news/press-releases/governor-moore-announces-mdta-seeks-bids-key-bridge-rebuild-south-land-approach-contract) | **Good** | Links to two sources. |

## v1.9.8, Key Bridge 2

2 of 3 good. [Log](catch-me-up-since-v1.9.8-key-bridge-2.txt).

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [New Contract Awarded for Key Bridge Demolition](https://wbaltv.com/article/baltimore-key-bridge-rebuild-38m-contract/74476880) | **Good** | Links to two sources. |
| 2 | Found earlier | [TRANSPORTATION](https://digital.enr.com/articles/transportation?article_id=5250684&i=874740) | Misleading or wrong | The fact is right, but it is shown as the answer to who replaces the builder. This is the designer. The heading is only “TRANSPORTATION”. |
| 3 | First | [MDTA Seeks Bids For South Land Approach](https://governor.maryland.gov/news/press-releases/governor-moore-announces-mdta-seeks-bids-key-bridge-rebuild-south-land-approach-contract) | **Good** |  |

## Three new articles

Six real runs on December 29, 2026: v1.9.8 and v1.9.9, once each on three articles that had played no part in building FlipShorts. [The comparison](../AGENTIC_AI.md#real-runs-v198-against-v199-on-three-new-articles) explains the setup. Every page could be opened, later and with more time than FlipShorts allows during a run.

### v1.9.8, Ebola

6 of 11 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | Extra search | [Samaritan’s Purse Bunia Treatment Centre Treats Over 500 Patients](https://samaritans-purse.org.uk/article/alive-again) | Misleading or wrong | Shown as the answer about the new treatment centre in the article. This is another one, open since June. The 500 patients were in two places, not one. |
| 2 | First | [ALIMA and Partners Enroll Over 200 in Ituri Province EBO-PEP Trial](https://alima.ngo/en/news/on-the-ground/ebo-pep-ituri-200-enrolled-ebola-trial) | Misleading or wrong | Says “about Jul 16, 2026”. That is when the first person joined the trial. The news is that 200 have. |
| 3 | Found earlier | [Early Results Show Promise in Ituri Province EBO-PEP Trial](https://alima.ngo/en/news/media/al-jazeera-ebola-ituri-alima-trial) | Misleading or wrong | “Show Promise” isn’t in the source. Half of the 250 people get a placebo, and nothing is concluded yet. |
| 4 | Extra search | [U.S. State Department Announces Over $162 Million to Combat Ebola](https://state.gov/releases/office-of-the-spokesperson/2026/06/ebola-response-update-june-3-2026) | Nothing new | A statement of June 3, two months before the article. TinyFish gave October 22. |
| 5 | First | [Confirmed Ebola Cases Pass 10,000 Mark in Fastest-Growing Outbreak](https://aljazeera.com/news/2026/10/27/ebola-cases-in-dr-congo-surpass-10000-in-fastest-growing-outbreak) | **Good** |  |
| 6 | Extra search | [First Survivor Clinic Established in Bunia to Support Recovered Patients](https://who-africa.africa-newsroom.com/press/ebola-survivor-clinics-strengthen-the-ebola-response-in-the-democratic-republic-of-the-congo) | **Good** |  |
| 7 | First | [WHO Approves New Vaccine and Treatment Trials as DRC Outbreak Surges](https://aljazeera.com/news/2026/11/4/who-approves-trials-for-two-new-ebola-vaccines) | Misleading or wrong | The heading adds “and Treatment”. The source is only about two vaccines. |
| 8 | First | [Oxford-Developed Bundibugyo Ebola Vaccine Enters Phase 2/3 Trial in DRC](https://ox.ac.uk/news/2026-11-30-oxford-developed-vaccine-becomes-first-vaccine-specifically-designed-against) | **Good** |  |
| 9 | Found earlier | [Ebola outbreak kills more than 6,000 in DR Congo as violence slows response](https://euronews.com/2026/11/30/ebola-outbreak-kills-more-than-6000-in-dr-congo-as-violence-slows-response) | **Good** | The second of three cards on the number of cases, each from another month. |
| 10 | Found earlier | [DR Congo Ebola cases top 14,000, deaths reach 7,066](https://english.news.cn/africa/20261227/f049bb55edfd4b05918ba8b8ae0e61ab/c.html) | **Good** | Only the headline could be read during the run. |
| 11 | Extra search | [MSF Reports Ebola Response Plan Only 56.3 Percent Funded](https://riotimesonline.com/msf-ebola-funding-gap-butembo-community-health-congo) | **Good** |  |

### v1.9.9, Ebola

4 of 6 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [Antiviral pill trial underway in Ituri](https://alima.ngo/en/news/media/al-jazeera-ebola-ituri-alima-trial) | Nothing new | The article already says that this trial is under way. The source also has a first result, 2 of 250 people ill, and the card leaves it out. |
| 2 | First | [WHO expects trial results in early 2027](https://aljazeera.com/news/2026/11/4/who-approves-trials-for-two-new-ebola-vaccines) | **Good** | Leaves out that WHO had just approved trials of two new vaccines. |
| 3 | First | [First Bundibugyo Ebola vaccine trial begins in Ituri](https://news.yahoo.com/vaccine-trials-begin-against-ebola-125301965.html) | **Good** |  |
| 4 | First | [DR Congo Ebola death toll surpasses 6,000](https://pbs.org/newshour/science/a-new-vaccine-being-tested-in-congo-aims-to-halt-the-spread-of-ebola-which-has-killed-more-than-6000-people) | **Good** |  |
| 5 | Found earlier | [First vaccine targeting Bundibugyo Ebola virus enters efficacy trial in DR Congo](https://english.news.cn/20261201/c4983f26d8de4fc1968a834974cffe9b/c.html) | Repeats another card | The same first vaccination as card 3. |
| 6 | Found earlier | [DR Congo Ebola cases reach 13,759 with 6,917 deaths](https://ecdc.europa.eu/en/public-health-events/2026-eip-00026/2026-12-23) | **Good** |  |

### v1.9.8, cuttlefish

0 of 3 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [Cuttlefish Population Plummets to Record Low](https://coastherald.com/au/sa/upper-spencer-gulf/suburbs/point-lowly/community/3859-point-lowly-cuttlefish-1811-lowest) | Nothing new | The article’s own number. The page also has news of December 15, and the card leaves it out. |
| 2 | First | [Algal Bloom Blamed for Cuttlefish Collapse](https://foi-aus.org/entries/5151) | Misleading or wrong | Says “about March 2025”. That is when the bloom began. The advice is from August 2026. |
| 3 | Extra search | [Cuttlefish Breeding Site Access Restricted](https://strangedeep.com/species/giant-cuttlefish) | Nothing new | The ban is from 2025 and the restriction from July 2026, before the article. It also didn’t follow the count, as the card says. |

### v1.9.9, cuttlefish

1 of 2 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [Expanded surveys reveal deeper drop](https://australiangeographic.com.au/opinion-and-analysis/2026/11/underwater-elegy) | Nothing new | The article’s own number again, under a heading that suggests a new drop. New is only how it was counted. |
| 2 | First | [Hatchling season brings cautious hope](https://abc.net.au/news/2026-12-05/too-soon-to-tell-if-giant-australian-cuttlefish-recovered/107461760) | **Good** | The main news on this subject. |

### v1.9.8, Crew-13

5 of 8 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [Crew-13 Rocket Arrives at Launch Pad](https://nasa.gov/blogs/commercialcrew/2026/09/28/nasas-spacex-crew-13-rocket-arrives-at-launch-pad) | **Good** | A small step, overtaken by the launch. |
| 2 | First | [Crew-13 Completes Final Rehearsal](https://techtimes.com/articles/328231/20260929/spacex-crew-13-completes-final-rehearsal-sets-sights-thursday-liftoff.htm) | Misleading or wrong | Says “about Sep 12, 2026”. That was the first launch date. The rehearsal was on September 29. |
| 3 | First | [Weather Forecast Set for Crew-13](https://nasa.gov/blogs/commercialcrew/2026/09/30/weather-55-favorable-for-thursday-crew-13-mission-launch) | **Good** | True, but a weather forecast from the day before the launch. |
| 4 | First | [SpaceX Launches Crew-13 to Station](https://space.com/space-exploration/human-spaceflight/spacex-crew-13-astronaut-mission-iss-launch) | **Good** |  |
| 5 | Found earlier | [SpaceX Describes Surgical Intervention Before Launch](https://arstechnica.com/space/2026/10/spacex-describes-surgical-intervention-before-launch-of-latest-crew-mission) | **Good** | Doesn’t say what the intervention was. Only the headline could be read during the run. |
| 6 | First | [Crew-12 Concludes Mission](https://nasa.gov/missions/station/iss-research/heading-home-nasas-spacex-crew-12-concludes-station-science-mission) | **Good** |  |
| 7 | Extra search | [SpaceX Crew-13 launches to ISS after replacing faulty Dragon spacecraft valve](https://unclespace.com/en/news/1574) | Repeats another card | The launch again. It adds the record for the fastest docking. |
| 8 | Found earlier | [Crew-12 Completes Mission](https://nasaspaceflight.com/2026/10/crew-12-return) | Misleading or wrong | Dated October 7, a day before the crew landed. The number of days is the capsule’s, not the crew’s. |

### v1.9.9, Crew-13

2 of 5 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [SpaceX Repairs Faulty Valve on Dragon Grace](https://techtimes.com/articles/328231/20260929/spacex-crew-13-completes-final-rehearsal-sets-sights-thursday-liftoff.htm) | **Good** |  |
| 2 | First | [Crew-13 Successfully Launches to the ISS](https://nasa.gov/news-release/nasas-spacex-crew-13-launches-to-international-space-station) | **Good** | “After resolving the oxidizer leak” is true, but this source doesn’t say it. |
| 3 | Extra search | [SpaceX Repairs Thruster Valve to Launch Crew-13 Station Mission](https://suaragarut.id/en/spacex-repairs-valve-launches-crew-13) | Repeats another card | The same repair as card 1, with a quote that makes little sense by itself. |
| 4 | Extra search | [Crew-12 Astronauts Return to Earth](https://space.com/space-exploration/international-space-station/spacex-crew-12-iss-astronaut-mission-return-to-earth) | Misleading or wrong | Dated October 6. The crew landed on October 8, and the page was updated later. |
| 5 | Extra search | [NASA's SpaceX Crew-12 mission returns to Earth after nearly 8 months in space](https://english.news.cn/20261009/260c7f89f9414c4eb752e91953c2683b/c.html) | Repeats another card | The same landing as card 4. |

## Chosen run: v1.9.12, Hugging Face

This run isn't one of the live tests, and its cards aren't counted in the 84. FlipShorts’ author [chose it as a good example](../AGENTIC_AI.md#real-runs-v1912-one-per-tab).

5 of 5 good.

| Card | Added | Heading | Verdict | Why |
|---|---|---|---|---|
| 1 | First | [OpenAI and Hugging Face Release Technical Postmortems](https://postmortem.io/incidents/openai--2026-08-26--hugging-face-incident-and-the-road-ahead) | **Good** | The heading credits both companies. The page and the card’s text are about OpenAI’s report. |
| 2 | Extra search | [Lawsuit Filed Against OpenAI Over Hugging Face Hack](https://arstechnica.com/tech-policy/2026/09/lawsuit-demands-openai-halt-unsafe-development-that-caused-hugging-face-hack) | **Good** | With OpenAI’s reply. |
| 3 | First | [California Attorney General Issues Investigative Subpoena](https://theguardian.com/us-news/2026/oct/01/california-opens-investigation-openai-hack) | **Good** | “Department of Justice” means California’s. |
| 4 | Extra search | [OpenAI Firing of Safety Researchers Sparks Controversy](https://fortune.com/2026/10/09/openai-fired-researchers-questions-stattements-hugging-face) | **Good** | Both sides, but without the researchers’ denial. |
| 5 | First | [EU AI Office Initiates Investigations Into Lab Incidents](https://euronews.com/2026/10/14/eus-ai-rules-face-first-enforcement-test-over-lab-incidents) | **Good** | “Formal” isn’t in the source. |
