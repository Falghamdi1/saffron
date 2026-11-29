# Final submission checklist

Requirements are taken from the Foodics AI Engineer take-home assignment. Test names refer
to files under `backend/`.

**Statuses**

- **Verified:** checked on the current code, by the method shown.
- **Partially verified:** checked only in part, or on an earlier version, or not on the live
  site.
- **Not implemented:** the work or deliverable does not exist yet.
- **Not verified:** exists but has not been checked.

"Scenarios" means `evaluation/scenarios.py` ([evaluation.md](evaluation.md)): 30 of 30 pass
with rules. With Gemini the last complete run passed 29 of 30, the failure being a memory
error on the test machine; the rerun was cut short by the daily quota. 

**Deployment state:** commit `96986bb` is the last change to the application; later commits
change documents only. CI and Render reported success. The project owner's recorded
demonstration on 2026-11-29 ran on this version on the live site: learning preferences,
recommendations, comparison, correction, a new conversation and the preferences history. The
order flow in English and Arabic was last checked on `5de24ae`, and the two-account memory and
isolation check last passed on `a20aca8` on 2026-11-28.

## Part 1: baseline

| Requirement | Implementation | Verification | Status |
| --- | --- | --- | --- |
| 2.1 Natural conversation to learn favourites, diets, dislikes, budget | `app/understanding/`, chat screen | `tests/test_understanding.py`; held-out phrasings | Partially verified: some phrasings are missed |
| 2.1 No predefined questionnaire | chat only; the preferences panel is optional | interface check | Verified |
| 2.2 Recommendations from preferences, restrictions and request | `app/recommendation/engine.py`, dish entries | `tests/test_recommendation.py`; scenarios; constraint sweep | Verified |
| 2.2 No invented dishes, ingredients or prices | `app/chat/reply.py` builds replies from menu records | scenarios "Every dish shown is exactly the menu record" and "does not exist" | Verified |
| 2.3 Memory persists across conversations | `app/memory/`, PostgreSQL | scenarios; new application instance; live check | Verified |
| 2.3 Memory influences recommendations | `build_profile` | quality and memory scenarios | Verified |
| 2.4 Corrections and changing preferences | `app/memory/policy.py`, preferences screen | `tests/test_memory_policy.py`; update scenarios | Verified |
| 2.5 Returning users are identified | Supabase Auth, `app/auth.py` | `tests/test_auth.py`; live check | Verified |
| 2.5 Users' memories are isolated | Row Level Security, `app/db.py` | isolation scenarios; `tests/test_api.py`; live check | Verified |
| 2.6 Deployed application the team can use | Render, <https://saffron-ai-zrnt.onrender.com> | live check on `a20aca8`; sign-in page loaded in a fresh browser tab in both languages with no console errors | Verified |

## Menu

| Requirement | Implementation | Verification | Status |
| --- | --- | --- | --- |
| At least 12 items in 3 categories | 24 items in 4 (`backend/data/menu.json`) | `test_menu_meets_the_brief` | Verified |
| Different prices and spice levels | SAR 18 to 95, spice 0 to 3 | same test | Verified |
| Vegetarian and non-vegetarian | `diets` field | same test | Verified |
| Explicit ingredients and allergens | `ingredients`, `allergens`, `may_contain`, completeness flag | `test_menu_labels_are_consistent_with_ingredients` | Verified |
| Overlapping items to compare | two kabsas, several curries and starters | comparison scenario; comparison screen | Verified |

## Part 2: chosen challenge (memory and personalization)

| Requirement | Where | Verification | Status |
| --- | --- | --- | --- |
| Problem identification | [design-decisions.md](design-decisions.md) | document review | Verified |
| Prioritisation | same | document review | Verified |
| Scoping and trade-offs, including what was left out | same | document review | Verified |
| Execution | `app/understanding/`, `app/memory/` | tests and scenarios | Verified |
| Validation that it works or improves the system | [evaluation.md](evaluation.md) | held-out sentences, sweep, scenarios | Partially verified: no independent test authors and no before/after user study |

## Deliverables

| Requirement | Evidence | Status |
| --- | --- | --- |
| 6.1 Working URL, accessible to reviewers | URL in the [README](../README.md) | Verified: health and page checked on 2026-11-29; two-account check last run on `a20aca8` |
| 6.1 Supports testing the baseline and the deep dive | "Try it" table in the README | Partially verified: the live check covers memory and isolation, not every example |
| 6.1 Remains available during evaluation | keep-alive workflow | Partially verified: the scheduled ping succeeds, but GitHub ran it only twice in about eight hours, so the free server still sleeps |
| 6.1 Test instructions or credentials | self-service sign-up described in the README | Partially verified: the recorded demonstration starts from a new account; the sign-up step itself is not shown |
| 6.2 Repository | <https://github.com/Falghamdi1/saffron> (public) | Verified |
| 6.2 README: run locally, architecture, decisions, setup, limitations | [README](../README.md) | Verified: steps followed in a clean copy of the files |
| 6.2 No keys or credentials committed | history searched for the values in `.env` | Verified |
| 6.3 Video, 8 to 12 minutes | 11:17 recording, edited to remove pauses and typing; supplied in the submission folder | Verified: duration measured; approved by the project owner |
| 6.4 Google Drive folder with URL, repository, video and access notes | folder assembled locally | Partially verified: not yet uploaded or shared |
| 6.4 Links and permissions checked before submitting | — | Not verified |

## Video coverage required by 6.3

| Topic | In the video | Status |
| --- | --- | --- |
| Baseline: recommendations, memory across conversations, personalisation, updating preferences | 5:35 to 10:36 | Verified |
| Chosen challenge: what and why | 2:21 to 3:58 | Verified |
| Technical deep dive | 0:54 to 3:58 | Verified |
| Scope and trade-offs, alternatives, what next | 2:21 to 5:35 and 10:36 to the end | Verified |
| Results and validation | 3:58 to 5:35 | Verified |

## Arabic support (additional brief)

| Requirement | Verification | Status |
| --- | --- | --- |
| Arabic and English conversations | `tests/test_arabic.py` with rules and a scripted model | Partially verified: 12 messages tried with Gemini |
| Language detected automatically; replies match | same | Partially verified |
| Manual language switch | browser | Verified |
| Right-to-left interface | screenshots at phone and desktop widths | Partially verified: emulated, no real device |
| Bilingual menu names, descriptions, ingredients | test that every dish has them | Partially verified: wording not reviewed |
| Same prices, allergens and diets in both | one menu record holds both; test | Verified |
| One memory across languages | cross-language tests with rules; browser | Partially verified: one case tried with Gemini |

## Ordering and clarification (final improvement brief)

| Requirement | Verification | Status |
| --- | --- | --- |
| Add, review, change quantity, remove, confirm | browser at 360 px and 1440 px: add, quantity, remove, acknowledgement, confirm, double-click guard | Partially verified: local mode, emulated widths, no frontend tests |
| Never implies an order reaches a restaurant | demonstration note in review and confirmation, both languages | Verified |
| Conflicting dishes need acknowledgement | browser | Partially verified: local mode |
| Arabic order sheet | browser at 360 px, right-to-left | Partially verified: emulated |
| One clarifying question when nothing is known | `tests/test_api.py` | Verified (rules); not tried with Gemini |
| Unexpected server errors show no internals | `tests/test_api.py` | Verified |
| Order flow on the live site | project owner's check on `5de24ae`, English and Arabic | Verified |

## Interface quality

| Check | Method | Status |
| --- | --- | --- |
| Phone, tablet and desktop widths | 320, 360, 390 and 430 px in both languages: no sideways scroll, all controls at least 44 px, 16 px inputs; screenshots; desktop at 1280 px; after the order flow, 360, 390, 768, 1440 and 1920 px in both languages, and desktop compared with the previous build | Partially verified: emulated, no real device |
| Keyboard use, focus, back button | tried in the browser | Partially verified: no screen reader |
| On-screen keyboard on phones | viewport shrunk to simulate it; composer stayed in view | Partially verified: not on a real device |
| Text and control contrast (WCAG AA) | computed from the colour tokens | Verified |
| Loading, empty and error states | code review; some seen in the browser | Partially verified |

## Before submitting

1. While signed in on the live site, open Menu or My preferences and reload: you should stay
   signed in on that section. This was only tried in local mode.
2. Say an Arabic sesame allergy on the live site and check the suggestions avoid sesame.
3. In a private window, create a new account on the live site, state an allergy, sign out,
   sign in, start a new conversation and confirm it applies. Try the sesame sentence about
   another person.
4. Check the site on a real phone.
5. Point an uptime monitor at `/api/health` every 10 minutes, because GitHub's schedule is
   too irregular to keep the server awake, or open the site shortly before a review.
6. Upload the prepared folder (video, URL, repository link, access notes and documents) to
   Google Drive and share it as HR instructs.
7. Open every link from a signed-out browser.
8. Confirm the deadline in HR's message.
