# Future Ideas and Product Prioritization

## 1. Purpose and scope

This document is the working inventory for potential future improvements to Household Manager. It has three purposes:

1. Preserve product ideas so useful possibilities are not lost.
2. Establish an ongoing usability-assessment practice.
3. Provide a consistent way to evaluate ideas and eventually maintain one prioritized development queue.

This document is an idea inventory and planning framework. Inclusion does not mean an idea is approved, committed to a release, or ready for implementation. Approved requirements and implementation decisions should continue to be recorded through the project's normal planning and development process.

This document distinguishes three sources of product opportunities:

- **My Original Feature Ideas:** Ideas independently identified by the product owner while using and evaluating Household Manager. These are the owner's own ideas, not feedback collected from other users and not evidence of broader user demand.
- **Future Brainstorm Ideas:** Additional possibilities brainstormed for potential future consideration.
- **Usability Findings:** Problems and opportunities identified through AI-led assessments or separate real-user testing.

All three sources may eventually contribute candidates to the same global development priority queue.

The existing user-requested ideas are preserved in their own section below. The brainstorm inventory is retained separately. Related or overlapping entries are cross-referenced so they are not accidentally counted as distinct development opportunities.

## 2. Product development philosophy

Future development should follow these principles:

1. **Usability before expansion.** Improve the experience of existing functionality before adding more functionality when current workflows are confusing, difficult, or incomplete.
2. **Solve real problems.** Prefer improvements tied to identifiable household tasks and user needs over features added only because they are technically possible.
3. **Keep workflows understandable.** Favor clear, direct interactions over unnecessary options, steps, and configuration.
4. **Design for phones.** Treat mobile usability as a primary requirement, not a later adaptation.
5. **Consider the whole application.** A feature should fit naturally into existing workflows and should not make other areas harder to understand.
6. **Respect user control.** Automated actions should be understandable, appropriately confirmed, and correctable where practical.
7. **Consider lifecycle cost.** Evaluate ongoing complexity, reliability, privacy, security, and maintenance—not just initial implementation effort.
8. **Validate outcomes.** Assess whether a change actually improves the experience and does not introduce regressions.
9. **Separate ideas from commitments.** A brainstorm entry is not an implementation instruction or an approved requirement.

## 3. Usability assessment

Usability is an ongoing product-development concern. This section describes two complementary activities that must not be confused.

### 3.1 AI-led usability assessment

The AI should explicitly evaluate Household Manager from the perspective of an ordinary household member, not solely from the perspective of a developer or someone familiar with the application's internal design.

The assessment should consider people who may be unfamiliar with the application, may not be particularly technical, and simply want to complete practical household tasks. The AI should inspect the actual application and relevant workflows where possible. It should distinguish directly observed problems from hypothetical concerns and should not claim to have tested behavior it could not access.

Assessment dimensions:

| Dimension | Questions to consider |
|---|---|
| Discoverability | Can a person find the feature or action they need? Is navigation and organization intuitive? |
| Clarity | Are labels, instructions, statuses, and feedback understandable without prior explanation? |
| Workflow efficiency | Are there unnecessary steps, repeated entries, awkward transitions, or avoidable decisions? |
| Consistency | Do similar controls and workflows behave in similar, predictable ways? |
| Error prevention | Does the interface help prevent common mistakes before they happen? |
| Error recovery | Can a person recognize, correct, or undo mistakes where appropriate? |
| Accessibility | Are content, controls, feedback, and interaction patterns usable by people with differing needs? |
| Mobile usability | Does the experience work comfortably on a phone, including layout, touch targets, and information density? |
| First-time experience | Can someone unfamiliar with the app understand what it does and how to begin? |
| Feedback and system status | Does the app clearly communicate what happened, what is saved, and what still needs attention? |

#### Assessment checkpoints

AI-led assessments should occur at three points:

1. **Periodic overall assessment:** Conduct a broader review after every 3–5 completed features. Also assess sooner when substantial UI, navigation, or workflow changes accumulate.
2. **Before a proposed feature:** Evaluate the user problem, expected value, fit with existing workflows, discoverability, complexity, and whether improving an existing workflow would solve the problem more simply. This is part of feature evaluation, not a requirement to conduct a full application audit before every small change.
3. **After feature implementation:** Review the implemented experience from the same user perspective. Check whether the intended problem was addressed, whether the workflow is understandable, and whether the change introduced usability regressions elsewhere.

#### Assessment report format

Each substantive AI-led assessment should record:

- **Scope:** Pages, features, and workflows examined.
- **Scenarios:** The household tasks and user perspectives considered.
- **Findings:** Concrete usability problems or opportunities, with the observed behavior and context.
- **Severity and impact:** How much the issue interferes with task completion, understanding, confidence, or accessibility.
- **Evidence and confidence:** Whether the finding was directly observed, inferred from code or design, or remains a hypothesis.
- **Recommendations:** Practical changes and why they would help.
- **Tradeoffs and regressions:** Possible downsides or effects on other workflows.
- **Validation needed:** What should be checked in a real browser, with actual users, or through other evidence.

The AI should not manufacture a usability score or present subjective impressions as verified user research. It should explain the reasoning behind findings and identify uncertainty.

Findings should be considered as candidates for the development queue, not automatically implemented. The owner decides which recommendations become work.

### 3.2 Real-user testing

Real-user testing is separate from AI-led assessment and is conducted independently by the product owner.

AI can help prepare test scenarios, organize observations, analyze findings, and turn validated problems into actionable improvements. However, AI assessment is not a substitute for observing actual people using the application.

The document does not prescribe a mandatory study schedule or claim that real-user research has already been performed. Results from actual testing should be recorded separately and can inform idea evaluation and prioritization.

### 3.3 Initial AI-led baseline assessment

The first source-level assessment is recorded in [docs/usability-analysis.md](usability-analysis.md), dated 25 December 2026 and based on the `develop` implementation at commit `c042a2d`. It identifies household-invitation wording and retroactive recurring-transaction creation as the clearest improvement candidates, and recommends real-user validation before investing in broader onboarding or form redesign. The report also records scope, confidence, limitations, and suggested priorities.

The assessment is not a substitute for browser testing or real-user testing. Recheck each finding against the current implementation before treating it as an active task. Proposed priorities remain subject to owner review.

## 4. Idea lifecycle and review status

Every entry in the two idea inventories begins as **Unreviewed**. Review status and development priority are separate fields: an idea may be worth retaining without being approved or ranked for implementation.

Use these review outcomes:

| Status | Meaning |
|---|---|
| Unreviewed | The idea has not yet been evaluated. |
| Keep | Retain the idea for future consideration. This does not approve implementation. |
| Modify | Retain a revised, narrowed, or combined version. |
| Defer | Potentially useful, but not appropriate to pursue now. |
| Reject | Intentionally ruled out, with a brief reason recorded. |
| Investigate | More research, evidence, or technical investigation is needed before deciding. |

When ideas overlap, preserve their origin and cross-reference the related entries. If they ultimately represent one development opportunity, combine them in planning and queueing rather than counting them as separate work.

When an idea becomes an approved requirement, record that decision and move or link the requirement to the appropriate project planning documentation. This inventory alone must not be treated as the source of implementation requirements.

## 5. Evaluation and prioritization framework

The eventual goal is one global development queue across Household Manager—not separate queues that rank each application section independently. A high-impact usability issue in one area should be able to rank above a lower-value feature in another.

### 5.1 Evaluation criteria

Evaluate candidates using the following considerations:

| Criterion | Evaluation question |
|---|---|
| User value | How much would this improve a household task or the overall product experience? |
| Usability impact | How much confusion, friction, effort, or risk would it remove? |
| Frequency | How often, and by how many household members, is the benefit likely to occur? |
| Development effort | How much implementation, testing, and ongoing maintenance effort is expected? |
| Dependencies | Does this require other features, data changes, integrations, or infrastructure first? |
| Confidence | How strong is the evidence that the problem exists and that the proposed solution will help? |

Use evidence proportionately. Evidence may include direct owner experience, observed application behavior, AI assessment findings, actual user feedback, support reports, or technical investigation. The source and limitations of the evidence should be clear.

Do not let a numerical score replace judgment. The criteria support transparent comparison; they do not automatically determine the order.

### 5.2 Priority levels

| Priority | Meaning |
|---|---|
| P0 – Critical | Essential security, data integrity, reliability, or a severe usability blocker. |
| P1 – High | Significant user value or a substantial usability improvement. |
| P2 – Medium | Useful improvement with moderate impact or reach. |
| P3 – Low | Nice-to-have, specialized, or relatively limited benefit. |
| Unranked | Not evaluated sufficiently to assign a priority. |

An idea should remain Unranked until there is enough information to make a meaningful comparison. A review status such as Keep does not automatically imply P1 or any other priority.

### 5.3 Global development queue

Maintain one ordered queue of approved candidates, including both feature work and usability improvements. The queue should eventually record:

- Global rank or queue position.
- Candidate title and reference to its source idea or usability finding.
- Priority level.
- Brief rationale for its position.
- Evidence and confidence.
- Estimated effort.
- Dependencies or prerequisites.
- Current planning or implementation status.

The queue is an ordering of work, not a promise that every item will be implemented. Revisit it when new evidence, user needs, dependencies, or project constraints change. The owner retains authority over approval and ordering.

## 6. My Original Feature Ideas

The following are ideas the product owner independently came up with while using and evaluating Household Manager. They are not feedback collected from other users, and should not be represented as validated demand from a broader user population.

Each item is preserved as originally intended. The review status is initially Unreviewed, and priority is initially Unranked.

| # | Original idea | Related brainstorm idea(s) | Review status | Priority |
|---:|---|---|---|---|
| 1 | Barcode scanning verification for shopping-list items: help verify that the scanned product matches the item intended on the list. | 1 | Unreviewed | Unranked |
| 2 | Recurring autopay notifications: notify users about upcoming automatic payments. | 56, 58, 108 | Unreviewed | Unranked |
| 3 | Food tags: allow foods to be organized or categorized with tags. | Related to 102 (personalized recommendations) only if tags are later used for personalization; no direct duplicate. | Unreviewed | Unranked |
| 4 | Tech support contact form: provide a way for users to contact support from the application. | 128 | Unreviewed | Unranked |
| 5 | Help, tutorials, and guides for enabled application sections. When a user enables a section, ask whether they want a tutorial, provide a “don't show again” choice, and make tutorials accessible from the account page. | 117, 118, 119, 129 | Keep: approved and built on `feature/usability-pass` (30 December 2026), prompted by owner-reported user feedback. Walkthroughs are replayed from a ? on each page rather than from the Account page. See `usability-analysis.md` section 9. | Unranked |
| 6 | Consistent food entry: any workflow that adds food should offer a barcode input option and save the food to the shared foods catalog by default. | 2, 16, 100, 101 (related automation concepts; not exact duplicates). | Unreviewed | Unranked |
| 7 | Usability evaluation for people who are new to the app and not especially technical. The AI-led assessment process is defined in Section 3.1; real-user testing is separate as described in Section 3.2. | 117–133, especially 121, 129, 133 | Unreviewed | Unranked |

### Notes on overlapping ideas

- Original idea #1 and brainstorm idea #1 describe the same barcode-verification opportunity. Keep both records to preserve origin, but treat them as one candidate when prioritizing.
- Original idea #2 overlaps with brainstorm idea #56 and related bill-calendar/reminder ideas. Preserve the original request's autopay focus; do not assume it includes subscription tracking or payment verification.
- Original idea #4 overlaps with brainstorm idea #128. Treat them as one support-contact opportunity unless later review identifies distinct needs.
- Original idea #5 overlaps with several help and tutorial ideas. Treat it as the original, more specific product-owner concept and cross-reference related possibilities.
- Original idea #6 is a cross-cutting food-entry behavior, not merely another barcode-recognition feature. Keep its broader workflow requirement distinct from product recognition and shopping-list verification.
- Original idea #7 has been clarified: AI-led assessment is an ongoing development practice; actual user testing is independently conducted by the owner. Do not describe the original request as evidence that other users have requested features.

## 7. Future Brainstorm Ideas

The following ideas were brainstormed as possible future directions. They have not been approved for development. Each begins Unreviewed and Unranked. Numbering is for reference only and does not indicate importance.

### 7.1 Shopping and grocery management

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 1 | Barcode verification while shopping: scan an item and compare it with the item expected on the shopping list; identify matches and possible mismatches. | Unreviewed | Unranked |
| 2 | Automatic product recognition from a barcode or product image, reducing manual entry. | Unreviewed | Unranked |
| 3 | Price history for products across purchases. | Unreviewed | Unranked |
| 4 | Price comparison for the same product across stores. | Unreviewed | Unranked |
| 5 | Store-specific shopping recommendations based on prior purchases, prices, or preferences. | Unreviewed | Unranked |
| 6 | Frequently purchased items and quick ways to add them to a list. | Unreviewed | Unranked |
| 7 | Smart shopping suggestions based on household patterns and current inventory. | Unreviewed | Unranked |
| 8 | Shopping frequency insights showing how often items are bought. | Unreviewed | Unranked |
| 9 | Organize shopping lists by store aisle or department. | Unreviewed | Unranked |
| 10 | Maintain separate or filtered shopping lists for different stores. | Unreviewed | Unranked |
| 11 | Dedicated shopping mode with a simplified, easy-to-use checklist while in a store. | Unreviewed | Unranked |
| 12 | Suggest suitable substitutions when an item is unavailable. | Unreviewed | Unranked |
| 13 | Compare products by unit price rather than package price alone. | Unreviewed | Unranked |
| 14 | Warn when a shopping list is likely to exceed a household shopping budget. | Unreviewed | Unranked |
| 15 | Scan or photograph receipts to capture purchased items and prices. | Unreviewed | Unranked |
| 16 | Convert receipt contents into purchase-history entries automatically, with a review step. | Unreviewed | Unranked |
| 17 | Detect duplicate or near-duplicate items on a shopping list. | Unreviewed | Unranked |
| 18 | Save reusable shopping-list templates for common trips or occasions. | Unreviewed | Unranked |
| 19 | Support shared shopping sessions where household members can see list changes promptly. | Unreviewed | Unranked |
| 20 | Recommend items based on prior purchase patterns. | Unreviewed | Unranked |

### 7.2 Pantry and food inventory

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 21 | Remind users when pantry items are approaching their expiration dates. | Unreviewed | Unranked |
| 22 | Track food waste, including items discarded because they expired or spoiled. | Unreviewed | Unranked |
| 23 | Recommend using older items first (first-in, first-out). | Unreviewed | Unranked |
| 24 | Alert users when commonly used pantry items are running low. | Unreviewed | Unranked |
| 25 | Update pantry quantities automatically when meals or recipes are prepared, if the user chooses to enable this behavior. | Unreviewed | Unranked |
| 26 | Show inventory confidence, distinguishing confirmed quantities from estimates or inferred quantities. | Unreviewed | Unranked |
| 27 | Track freezer inventory separately or with freezer-specific organization. | Unreviewed | Unranked |
| 28 | Record where an item is stored, such as pantry, refrigerator, freezer, or another location. | Unreviewed | Unranked |
| 29 | Suggest quantities to buy based on household consumption and existing inventory. | Unreviewed | Unranked |
| 30 | Track bulk purchases and quantities across multiple packages. | Unreviewed | Unranked |
| 31 | Capture expiration dates by scanning packaging or using image recognition, with user confirmation. | Unreviewed | Unranked |
| 32 | Provide a guided pantry cleanup or inventory review. | Unreviewed | Unranked |
| 33 | Provide food storage and preservation guidance. | Unreviewed | Unranked |
| 34 | Show household food-consumption patterns over time. | Unreviewed | Unranked |
| 35 | Help reconcile the recorded pantry with what is physically present. | Unreviewed | Unranked |

### 7.3 Recipes and meal planning

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 36 | Recommend recipes using available foods and household preferences. | Unreviewed | Unranked |
| 37 | Prioritize recipes that use food approaching expiration or otherwise at risk of being wasted. | Unreviewed | Unranked |
| 38 | Create a weekly meal plan based on household preferences, schedule, and pantry inventory. | Unreviewed | Unranked |
| 39 | Support meal rotation or recurring meal schedules. | Unreviewed | Unranked |
| 40 | Import recipes from supported websites or pasted text. | Unreviewed | Unranked |
| 41 | Extract recipe information from a photograph, with user review and correction. | Unreviewed | Unranked |
| 42 | Scale recipe quantities for different serving sizes. | Unreviewed | Unranked |
| 43 | Provide a focused cooking mode that displays the current recipe step clearly. | Unreviewed | Unranked |
| 44 | Include timers associated with recipe steps. | Unreviewed | Unranked |
| 45 | Schedule meal preparation tasks ahead of time. | Unreviewed | Unranked |
| 46 | Track leftovers and suggest ways to use them. | Unreviewed | Unranked |
| 47 | Estimate the cost of a recipe or meal using available purchase data. | Unreviewed | Unranked |
| 48 | Rate and review recipes after preparing them. | Unreviewed | Unranked |
| 49 | Save favorite meals for quick access. | Unreviewed | Unranked |
| 50 | Store dietary preferences to influence recipe and meal suggestions. | Unreviewed | Unranked |
| 51 | Suggest ingredient substitutions when a recipe ingredient is unavailable. | Unreviewed | Unranked |
| 52 | Connect meal planning more directly to shopping-list creation and pantry availability. | Unreviewed | Unranked |
| 53 | Compare nutrition information across recipes or meal choices. | Unreviewed | Unranked |
| 54 | Plan meals around a target food budget. | Unreviewed | Unranked |
| 55 | Share and maintain family recipes collaboratively. | Unreviewed | Unranked |

### 7.4 Budget and household finances

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 56 | Remind users about upcoming autopay transactions. | Unreviewed | Unranked |
| 57 | Track subscriptions and recurring services. | Unreviewed | Unranked |
| 58 | Provide a calendar view of upcoming bills and expected payments. | Unreviewed | Unranked |
| 59 | Let users acknowledge that a scheduled payment has occurred, without implying that the app verified the payment. | Unreviewed | Unranked |
| 60 | Identify unusual or unexpected expenses for user review. | Unreviewed | Unranked |
| 61 | Forecast future spending or cash flow from recorded history and known recurring items. | Unreviewed | Unranked |
| 62 | Suggest budget adjustments based on spending patterns. | Unreviewed | Unranked |
| 63 | Track savings goals. | Unreviewed | Unranked |
| 64 | Track progress toward an emergency-fund goal. | Unreviewed | Unranked |
| 65 | Support splitting bills or expenses among household members. | Unreviewed | Unranked |
| 66 | Forecast annual or irregular expenses. | Unreviewed | Unranked |
| 67 | Show how product price changes affect household spending over time. | Unreviewed | Unranked |
| 68 | Provide a financial calendar combining bills, income, and planned expenses. | Unreviewed | Unranked |
| 69 | Send alerts when spending reaches user-defined thresholds. | Unreviewed | Unranked |
| 70 | Warn about projected cash-flow shortfalls. | Unreviewed | Unranked |
| 71 | Help users understand whether a planned purchase fits their available budget. | Unreviewed | Unranked |
| 72 | Generate monthly household spending summaries. | Unreviewed | Unranked |

### 7.5 Household coordination and shared responsibilities

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 73 | Add household task and chore management. | Unreviewed | Unranked |
| 74 | Support recurring chores and routines. | Unreviewed | Unranked |
| 75 | Track task completion and who completed a task. | Unreviewed | Unranked |
| 76 | Provide a shared household calendar. | Unreviewed | Unranked |
| 77 | Assign shopping-list items or shopping trips to household members. | Unreviewed | Unranked |
| 78 | Provide household announcements or shared notes. | Unreviewed | Unranked |
| 79 | Remind household members about assigned tasks. | Unreviewed | Unranked |
| 80 | Schedule home maintenance activities. | Unreviewed | Unranked |
| 81 | Track household possessions and other non-food inventory. | Unreviewed | Unranked |
| 82 | Track warranties, purchase dates, and warranty expiration dates. | Unreviewed | Unranked |
| 83 | Store important household documents. | Unreviewed | Unranked |
| 84 | Maintain emergency contacts. | Unreviewed | Unranked |
| 85 | Support household emergency preparedness. | Unreviewed | Unranked |
| 86 | Support household profiles. | Unreviewed | Unranked |
| 87 | Provide a guest mode. | Unreviewed | Unranked |

### 7.6 AI and automation

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 88 | Provide a household AI assistant. | Unreviewed | Unranked |
| 89 | Allow natural-language creation and management of shopping lists. | Unreviewed | Unranked |
| 90 | Allow natural-language pantry updates. | Unreviewed | Unranked |
| 91 | Provide household recommendations. | Unreviewed | Unranked |
| 92 | Generate automated weekly household summaries. | Unreviewed | Unranked |
| 93 | Predict shopping needs from household usage and inventory. | Unreviewed | Unranked |
| 94 | Recognize recurring household routines. | Unreviewed | Unranked |
| 95 | Provide intelligent reminders based on household context. | Unreviewed | Unranked |
| 96 | Support conversational recipe creation. | Unreviewed | Unranked |
| 97 | Detect unusual household patterns or anomalies. | Unreviewed | Unranked |
| 98 | Automate broader household planning. | Unreviewed | Unranked |
| 99 | Support voice commands. | Unreviewed | Unranked |
| 100 | Recognize inventory from photographs. | Unreviewed | Unranked |
| 101 | Automate data entry from documents. | Unreviewed | Unranked |
| 102 | Provide personalized recommendations. | Unreviewed | Unranked |

### 7.7 Notifications

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 103 | Provide a central notification center. | Unreviewed | Unranked |
| 104 | Allow users to customize notification schedules. | Unreviewed | Unranked |
| 105 | Support notification priority levels. | Unreviewed | Unranked |
| 106 | Provide quiet hours. | Unreviewed | Unranked |
| 107 | Escalate reminders when appropriate. | Unreviewed | Unranked |
| 108 | Send expiration reminders. | Unreviewed | Unranked |
| 109 | Notify users about low inventory. | Unreviewed | Unranked |
| 110 | Provide location-triggered shopping reminders. | Unreviewed | Unranked |
| 111 | Send meal preparation reminders. | Unreviewed | Unranked |
| 112 | Send home maintenance reminders. | Unreviewed | Unranked |
| 113 | Provide a weekly notification digest. | Unreviewed | Unranked |
| 114 | Allow notification preferences to be configured per feature. | Unreviewed | Unranked |
| 115 | Allow notifications to be snoozed or rescheduled. | Unreviewed | Unranked |
| 116 | Track notification acknowledgment or completion. | Unreviewed | Unranked |

### 7.8 Help, accessibility, and usability

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 117 | Provide contextual tutorials. | Unreviewed | Unranked |
| 118 | Provide contextual help buttons. | Unreviewed | Unranked |
| 119 | Provide a searchable help center. | Unreviewed | Unranked |
| 120 | Provide guided setup. | Unreviewed | Unranked |
| 121 | Provide a simplified interface. | Unreviewed | Unranked |
| 122 | Allow adjustable text sizes. | Unreviewed | Unranked |
| 123 | Provide high-contrast display options. | Unreviewed | Unranked |
| 124 | Support voice-assisted navigation. | Unreviewed | Unranked |
| 125 | Provide undo for appropriate actions. | Unreviewed | Unranked |
| 126 | Explain automated actions to users. | Unreviewed | Unranked |
| 127 | Improve empty-state guidance. | Unreviewed | Unranked |
| 128 | Provide feedback and support functionality. | Unreviewed | Unranked |
| 129 | Provide a first-time walkthrough. | Unreviewed | Unranked |
| 130 | Allow users to customize their dashboard. | Unreviewed | Unranked |
| 131 | Offer an optional advanced mode. | Unreviewed | Unranked |
| 132 | Provide tips based on observed user difficulties. | Unreviewed | Unranked |
| 133 | Conduct accessibility testing. | Unreviewed | Unranked |

### 7.9 Home management

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 134 | Track appliance maintenance. | Unreviewed | Unranked |
| 135 | Remind users to replace HVAC filters. | Unreviewed | Unranked |
| 136 | Remind users to replace water filters. | Unreviewed | Unranked |
| 137 | Track vehicle maintenance. | Unreviewed | Unranked |
| 138 | Maintain repair history. | Unreviewed | Unranked |
| 139 | Maintain a contractor directory. | Unreviewed | Unranked |
| 140 | Track home improvement projects. | Unreviewed | Unranked |
| 141 | Schedule cleaning activities. | Unreviewed | Unranked |
| 142 | Provide seasonal maintenance schedules. | Unreviewed | Unranked |
| 143 | Track lawn and garden activities. | Unreviewed | Unranked |
| 144 | Track household utility usage. | Unreviewed | Unranked |
| 145 | Monitor utility bills. | Unreviewed | Unranked |
| 146 | Help plan equipment replacement. | Unreviewed | Unranked |
| 147 | Track household supplies such as cleaning products and toiletries. | Unreviewed | Unranked |
| 148 | Remind users to replenish consumable household supplies. | Unreviewed | Unranked |

### 7.10 Security, reliability, and data management

| # | Idea | Review status | Priority |
|---:|---|---|---|
| 149 | Provide an activity history. | Unreviewed | Unranked |
| 150 | Track changes to records. | Unreviewed | Unranked |
| 151 | Allow deleted records to be restored. | Unreviewed | Unranked |
| 152 | Allow users to export their data. | Unreviewed | Unranked |
| 153 | Provide backups. | Unreviewed | Unranked |
| 154 | Support permissions for household members. | Unreviewed | Unranked |
| 155 | Allow users to control which information is personal or shared. | Unreviewed | Unranked |
| 156 | Improve account recovery. | Unreviewed | Unranked |
| 157 | Show synchronization status. | Unreviewed | Unranked |
| 158 | Indicate when offline changes have not yet synchronized. | Unreviewed | Unranked |
| 159 | Handle synchronization conflicts. | Unreviewed | Unranked |
| 160 | Provide privacy controls for AI features. | Unreviewed | Unranked |
| 161 | Support account deletion and data export. | Unreviewed | Unranked |
| 162 | Warn users about data validation problems. | Unreviewed | Unranked |
| 163 | Provide duplicate-data cleanup. | Unreviewed | Unranked |

## 8. Broader strategic concepts

These are larger product directions rather than individual feature requirements. They may eventually combine or give direction to multiple ideas above. All are Unreviewed and Unranked.

| Reference | Concept | Description | Review status | Priority |
|---|---|---|---|---|
| A | Household command center | A natural-language interface for taking actions and finding information across household modules. | Unreviewed | Unranked |
| B | Household health dashboard | A consolidated view of bills, low inventory, expiring food, tasks, and maintenance needs. | Unreviewed | Unranked |
| C | Automated grocery management | A connected workflow for receipts, barcodes, inventory, and predictive restocking. | Unreviewed | Unranked |
| D | Household operating system | A broader platform for coordinating household activities and information. | Unreviewed | Unranked |
| E | Adaptive usability | An interface that can simplify or adapt based on usage while preserving access to available functionality. | Unreviewed | Unranked |

## 9. Product safeguards and considerations

The following considerations should be revisited when related ideas are evaluated or designed. They are planning cautions, not complete technical requirements.

- **Barcode and product matching:** Product databases may have missing or ambiguous records. Matching should account for brand, size, variant, and other identifying details, and should allow the user to confirm or correct uncertain matches.
- **Autopay reminders:** A reminder that a payment is expected or scheduled must not imply that payment succeeded or was verified. Any user acknowledgment should be clearly distinguished from a verified transaction.
- **Food tags:** Consider whether tags belong to the shared household food record or to an individual user's preferences. Avoid assuming all tags should be shared.
- **Allergens and dietary information:** Do not present incomplete or externally sourced food information as a guarantee that an item is safe for a person with an allergy or dietary restriction.
- **Automated inventory changes:** Users should be able to understand and correct automated pantry or shopping changes. Avoid silently changing consequential records.
- **AI-generated suggestions and actions:** Clearly distinguish suggestions from actions. Require appropriate user confirmation before consequential changes, and explain what the AI changed.
- **External data and integrations:** Consider availability, data quality, privacy, terms of service, ongoing operating cost, and fallback behavior before depending on an external provider.
- **Household sharing and privacy:** Evaluate whether information should be personal or shared, and ensure new functionality respects the application's account and household boundaries.
- **Reliability and data integrity:** Consider offline behavior, synchronization, duplicate handling, recovery, and compatibility with existing stored data when proposing changes.

## 10. Maintaining this document

- Add new brainstorms to the appropriate category without assigning an artificial priority.
- Record the source of an idea when known: owner-originated, brainstormed, AI assessment, or real-user finding.
- Preserve the original wording or intent when an idea is revised; note the relationship to the revised entry.
- Cross-reference overlapping ideas and avoid counting duplicates as separate queue items.
- Update review status and priority only when an idea has actually been evaluated.
- Record concise reasons for significant decisions, especially when an idea is modified, deferred, or rejected.
- Move approved requirements into the appropriate project planning documentation.
- Keep the global development queue current as evidence, dependencies, and project priorities change.
- Revisit this document during periodic usability and product-planning reviews.

---

**Current direction:** Improve the usability and completeness of existing Household Manager workflows before expanding functionality. Use AI-led assessments throughout development, keep real-user testing separate, and use evidence-informed evaluation to build one global development priority queue over time.
