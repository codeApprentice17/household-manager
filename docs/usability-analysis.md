# AI-Led Usability Assessment — Baseline 1

**Assessment date:** 25 December 2026  
**Repository:** `codeApprentice17/household-manager`  
**Implementation baseline:** `develop` at `c042a2d15328fc65fdf647007a7d69bd7839f73e`  
**Assessment type:** Source-level product and interface review; not a live usability test.

## 1. Executive summary

Household Manager has a solid foundation for a modular household app. Its feature-based navigation, mobile-oriented layouts, accessible labels, meaningful empty states, data-retention behavior when features are disabled, and explicit feedback for automatic actions are all positive design choices.

The main opportunity is not to add another large feature immediately. It is to reduce uncertainty at two existing workflow boundaries:

1. **Household invitations:** the interface uses language that suggests an email invitation, although no email is sent. The clarification appears only after the owner submits the invitation.
2. **Recurring transactions:** a past start date automatically creates all due historical charges or payments. The form explains this behavior, but does not preview the number or date range of records before saving.

Both are concrete source-level findings. Their user impact has not yet been confirmed through real-user observation. They are proposed as **P2 candidates**, not approved requirements. No P0 or P1 usability issue can be responsibly assigned from this review alone.

The first-run experience and mobile navigation deserve validation, but the available source does not establish that users are struggling with them. Broader tutorial or form-redesign work should wait for that validation.

## 2. Scope and method

The review examined the current `develop` implementation, including:

- Main page structure and navigation across Shopping List, Pantry, Recipes, Meal Plan, Nutrition, Finances, and Account.
- First-run goal selection and feature selection, plus the Account Features panel.
- Shopping, pantry, recipe, and meal-planning workflows.
- Purchase history, spending, cash flow, recurring purchases, and repeating income.
- Household invitation and joining language, and the distinction between shared and personal data.
- Relevant page scripts, shared UI components, responsive styles, development documentation, and the existing idea inventory.

The assessment considered discoverability, clarity, efficiency, consistency, error prevention and recovery, accessibility cues, mobile layout, first-use orientation, and system feedback.

### Important limitations

This was a static review of source and documentation. I did **not** run the app in a browser, inspect rendered screens, sign in, test camera scanning, exercise cloud sync, or observe a household member using it. Automated tests were not run. Findings about what the code says it does are high confidence; claims about how real people experience those flows remain hypotheses until validated.

## 3. Positive usability foundations

- **Feature choice is explicit:** people can enable only the sections they use, and the app explains that disabling a feature hides its data rather than deleting it.
- **Navigation is consistent in structure:** a bottom toolbar provides the main feature destinations, while section navigation groups related finance, recipe, and nutrition pages.
- **Mobile intent is visible in the implementation:** touch controls are given 44px minimum targets, inputs avoid iPhone zoom behavior, and purchase history becomes cards on narrow screens rather than forcing a wide table.
- **Empty states are task-oriented:** examples include an empty shopping list, pantry, recipe collection, and purchase history, with language that points to a next action.
- **Many controls have accessible names and feedback:** labels, ARIA attributes, status messages, and screen-reader descriptions appear throughout the app.
- **Automatic actions are often explained:** completing a shopping item produces a toast with Undo; automatic food additions are announced; recurring transactions produce a status message when created.
- **Household data boundaries are described:** the join confirmation explains which lists are shared and that each person's Nutrition log remains personal.
- **Uncertain food quantities are not silently guessed:** the app distinguishes unknown or partial availability and explains what could not be calculated.

These are strengths to preserve when making changes.

## 4. Findings

### F-01 — Household invitation wording creates an incorrect expectation

**Severity:** Moderate  
**Evidence confidence:** High for the interface behavior; medium for the likely user impact.  
**Suggested priority:** P2  
**Estimated effort:** Small

**What the source shows:** the Account household panel labels the field “Invite by email” and the action “Invite.” After submission, the confirmation says that no email is sent and instructs the owner to ask the other person to sign in, open Account, and choose Join. The invitee's join action is therefore an in-app discovery step, not an email workflow.

**Why it matters:** “Invite by email” and “Invite” commonly imply that an email message will be sent. A person may reasonably assume the other household member has been notified, when the owner still needs to communicate separately and explain where to join.

**Recommendation:** explain before submission that no email is sent. Consider changing the action to “Add household member” and displaying the exact next step before the owner submits. Keep the existing explicit explanation of shared versus personal data. This recommendation does not imply adding an email service.

**Validation:** ask a first-time household owner to add a member, then ask the invited person—without coaching—to find and accept the invitation. Observe whether either person expects an email or cannot find the Join action.

**Status (30 December 2026):** addressed on `feature/usability-pass`, not yet released. The form is now "Household member's email" with an "Add member" button, and says before anything is added that the app does not email the person and what to tell them. Checked by the owner in a review copy. The uncoached owner/invitee validation above has not been run.

### F-02 — Retroactive recurring entries are created without a preview

**Severity:** Moderate, with potential financial-record impact  
**Evidence confidence:** High for the behavior; medium for the likelihood of accidental use.  
**Suggested priority:** P2  
**Estimated effort:** Small to medium

**What the source shows:** the recurring purchase and repeating income forms explain that a date today or earlier adds each charge or payment since that date. On save, the app stores the plan and immediately adds all due entries to purchase history or income. The user is not shown a preview of how many records will be created or the date range they will cover before saving.

**Why it matters:** an incorrect or misunderstood start date can create multiple historical records and change spending, budget, or cash-flow totals. The helper text is useful, but a consequential automatic action benefits from a concrete preview.

**Recommendation:** before saving a plan with overdue dates, show the calculated number of entries and the date range, then ask the user to confirm. Apply the same interaction to recurring purchases and repeating income. Preserve the current behavior for plans whose next date is in the future or today unless testing identifies another issue.

**Validation:** test a future start date, today's date, and a date several periods in the past. Confirm that users understand the difference and can predict how many records will be created.

**Status (30 December 2026):** addressed on `feature/usability-pass`, not yet released. Saving a recurring purchase or repeating income whose dates reach before today now asks first, saying how many entries will be added and their date range; Cancel saves nothing. Today or later works as before. Checked by the owner in a review copy.

### F-03 — First-run setup configures features but does not guide the first task

**Severity:** Moderate potential onboarding friction  
**Evidence confidence:** Medium-low  
**Suggested priority:** Investigate; P2 candidate  
**Estimated effort:** Small to medium to validate; implementation unknown

**What the source shows:** a new account is asked what it wants to use the app for, then receives a second screen listing all six feature switches. The user can go back or skip. After setup, the app opens on the first enabled feature. The Account page provides descriptions and lets the user change features later.

**Potential gap:** setup explains which parts of the app will be enabled, but the reviewed source does not show a guided first task or contextual tutorial explaining how to complete a common household workflow. The app has multiple related sections, so a new nontechnical user may still be unsure where to begin.

**Recommendation:** do not build a full tutorial system yet. Run a first-use task test first. If people hesitate, consider a short “start here” prompt or optional contextual help for the relevant feature. This finding relates to the owner's original idea #5 in `docs/future-ideas.md`, now marked Investigate rather than approved.

**Validation:** give a new user the goal of adding a grocery item, recording a purchase, and finding it in the pantry. Do not explain the navigation beforehand. Record where they pause or ask for help.

**Status (30 December 2026):** the owner reports real users struggling without a tutorial (section 9), which is the evidence this finding asked for. A walkthrough for each feature was built on `feature/usability-pass`, offered the first time a feature is opened and replayable from a ? beside each page heading. Not yet released or tested with real users.

### F-04 — Mobile navigation density needs a real-device check

**Severity:** Unknown; potential moderate friction on narrow screens  
**Evidence confidence:** Low until rendered at target sizes  
**Suggested priority:** Investigate; P2 validation task  
**Estimated effort:** Small to validate

**What the source shows:** the toolbar can contain six main destinations. Finance has five section links; Nutrition has three. Responsive CSS reduces section-link text size on narrow screens and reduces toolbar spacing on very narrow screens.

**Potential gap:** the implementation anticipates tight layouts, but source inspection cannot establish whether labels remain readable, whether tap targets are comfortable, or whether the current page context is obvious on actual devices.

**Recommendation:** perform a focused visual and touch review at 320px, 375px, desktop width, and landscape phone height. Check label clipping, touch accuracy, current-section visibility, sticky filters, and whether the fixed toolbar obscures content. Do not redesign navigation unless the check finds a concrete problem.

### F-05 — Recipe creation may ask for too much at once

**Severity:** Low to moderate potential friction  
**Evidence confidence:** Low to medium  
**Suggested priority:** P3 candidate  
**Estimated effort:** Medium if changes are justified

**What the source shows:** the recipe form includes name, servings, preparation and cooking times, ingredient rows, paste-list support, steps, optional nutrition, source link, and notes. Each ingredient also has a food-selection workflow and quantity/unit controls.

**Potential gap:** this is a capable form, but a first-time user may not know which fields are essential and which can be skipped. The nutrition and paste-list sections are already collapsed; source and notes remain visible.

**Recommendation:** validate the current form before changing it. If users hesitate, consider clearer grouping and progressive disclosure for optional details while keeping the basic recipe path short. Do not remove the existing food-linking or nutrition safeguards to simplify the form.

**Status (30 December 2026):** following owner-reported feedback about too many options (section 9), the recipe form now shows name, ingredients and steps, with servings, times, own nutrition, source and notes under "More details". The food-linking and nutrition safeguards are unchanged. Not yet tested with real users.

## 5. Documentation context issue

The current `docs/integration-plan.md` contains a feature inventory sentence that lists Shopping List, Pantry, Recipes, Meal Plan, and Budget but omits Nutrition, even though Nutrition is present in the current registry, navigation, README, and implementation. The same document discusses the Nutrition release elsewhere.

This is not a user-interface defect, but it can mislead a development agent performing its initial project analysis. The next documentation consistency pass should correct that inventory. Until then, agents should verify feature scope against `src/extensions/registry.js` and the current pages rather than relying on that one sentence.

## 6. Proposed usability work candidates

These are proposed candidates for owner review, not approved implementation tasks. Their order reflects the source-level evidence and likely impact, not measured user frequency.

| Proposed order | Candidate | Suggested priority | Effort | Confidence / next step |
|---:|---|---|---|---|
| 1 | Make household invitation expectations and the invitee's next step clear before submission. | P2 | Small | High confidence in mismatch; validate with one owner/invitee pair. |
| 2 | Preview and confirm retroactive recurring charges/payments before creating financial records. | P2 | Small–medium | High confidence in behavior; validate with future, current, and past dates. |
| 3 | Test first-time onboarding; decide whether to add a short guided first task or contextual help. | Investigate; P2 candidate | Small to test | Medium-low; real-user task test first. Related to original idea #5. |
| 4 | Verify mobile navigation and fixed/sticky layout at narrow phone and landscape sizes. | Investigate; P2 validation task | Small to test | Low until rendered; only create implementation work if a concrete issue appears. |
| 5 | Evaluate progressive disclosure for optional recipe fields. | P3 | Medium | Low-medium; validate with a first-time recipe task. |

No existing brainstorm item is recommended for immediate rejection. Original idea #5 (tutorials and contextual help) has moved from **Unreviewed** to **Investigate**, but remains **Unranked** until real-user evidence clarifies the need and scope. Other original ideas remain unchanged.

## 7. Suggested real-user validation session

A short, uncoached session can test the highest-value uncertainties without turning this into a large research project:

1. **First use:** choose features and identify what to do first.
2. **Shopping and pantry:** add an item, mark it purchased, and find or adjust it in the pantry.
3. **Household sharing:** invite another account and have that person find and join the household.
4. **Recurring transaction:** create a recurring purchase with a date in the past and explain what the app will add.
5. **Recipe and meal plan:** create a basic recipe, add it to a day, and find missing ingredients.
6. **Mobile navigation:** locate Purchases, Spending, and Recurring on a phone without guidance.

Record observable hesitations, incorrect expectations, errors, and requests for help. Do not interpret a single participant as proof of a universal problem; use it to decide what deserves further investigation.

## 8. Conclusion

The best next development work is likely a small quality-focused slice rather than another large feature. First validate the invitation and recurring-entry findings, then implement the smallest changes that resolve confirmed friction. Test onboarding and mobile navigation before expanding tutorials or redesigning the information architecture.

This baseline should be reconsidered after 3–5 completed features, after substantial navigation changes, and before or after any feature that materially changes a core workflow. Real-user testing remains separate from AI-led assessment.

## 9. Owner-reported user feedback (30 December 2026)

This section records feedback the owner reports from real users of the app. It was not gathered or observed by an AI, and it is kept apart from the source-level findings above. How many people reported each point was not recorded.

| Feedback | What was done | Where |
|---|---|---|
| Emails from the app tend to land in spam folders. | Every message about an email the app sends (verification after sign-up, Send email again, "Not verified yet", password reset) now says to check the spam or junk folder if it has not arrived within a few minutes. Household invitations send no email; F-01 makes that clear instead. | `feature/usability-pass` |
| People find the app hard to use because there is no tutorial to guide them through the features. | A game-style walkthrough for each feature: the page is dimmed except for the one thing to use next, and the person adds and ticks off practice items, which are thrown away at the end. Offered the first time a feature is opened (Start, Not now, Don't ask again); people already using the app are told once about the ? button instead. Relates to original idea #5 in `future-ideas.md`. | `feature/usability-pass` |
| Each screen presents too many options; the usual path should come first, with edge cases as secondary options. | Forms show only the usual fields, with the rest under "More details", which names anything filled in under it while folded. Less used page actions moved behind a "More" button. Shopping list, pantry, recipes, recurring purchases, cash flow and purchase history. | `feature/usability-pass` |

The owner reviewed each change in a review copy before it was committed. Whether the changes resolve the feedback for real users has not yet been checked; the validation session in section 7 is a suitable way to do so.
