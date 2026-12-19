# Templates for libraries

> Starting points only, not legal advice. Adapt them with your data protection officer, HR and union representatives.

## A. Information to staff (GDPR art. 13) — team mode

> **Bokstaden in our Koha**
>
> We have installed Bokstaden, a plugin that shows the state of our libraries as a shared town. It uses only totals per branch (for example the number of checkouts per day or holds waiting). It does **not** record what any individual employee does. Data is kept for [400] days.
>
> Controller: [library / municipality]. Data protection officer: [contact]. Questions: [contact].

## B. Information to staff — personal self-view mode

_Templates B–E are for personal mode, which is planned for phase 2 and not in the plugin yet._

> In addition to team totals, you can see your own progress. To make this possible the system counts actions you perform in Koha (for example checkouts you process). Only you can see your counters; they are stored under a pseudonym and deleted after [90] days. You can switch it off at any time under *Bokstaden → My settings*, without any consequence.
>
> Purpose: [motivation and learning]. Legal basis: [legitimate interest / public task — state which]. The data is **not** used for performance evaluation, pay or any decision about you.
>
> Rights: access, rectification, erasure, objection, complaint to the supervisory authority [IMY]. Contact: [DPO].

## C. DPIA outline (GDPR art. 35) — before personal mode

1. **Description**: purpose, data (pseudonymous counters per staff member), retention, recipients (the employee only), technology (Koha plugin, on-premise).
2. **Necessity and proportionality**: why team mode is not enough; why self-view is sufficient; why no leaderboard.
3. **Risks** to employees: feeling monitored; pressure; data reuse for evaluation; exposure via public-access requests; re-identification in small teams.
4. **Measures**: self-view only; opt-out; pseudonymisation with key outside the DB; 90-day retention; written prohibition on use for evaluation; MBL negotiation; review after 6 months.
5. **Residual risk and decision**; consultation with IMY if high residual risk remains.
6. **Review date**.

## D. Co-determination (Sweden, MBL) — information and negotiation note

> **Subject:** Introduction of the Bokstaden plugin in Koha (personal mode)
>
> The employer intends to [enable personal self-view mode] in the Bokstaden plugin from [date]. Purpose: [...]. Data processed: [...]. Safeguards: [list from the DPIA]. The employer requests negotiation under MBL § 11 before a decision is taken. The DPIA is attached.

## E. Administrator attestation (planned in the plugin, with personal mode)

Before the leaderboard can be unlocked, the administrator must confirm:

- [ ] A DPIA has been completed and approved.
- [ ] Staff have been informed (template B).
- [ ] Co-determination/union consultation has taken place where required.
- [ ] Data will not be used for performance evaluation.
- [ ] Retention and opt-out have been tested.

The attestation (name, date) is stored in the plugin audit table.

## F. Patron information (phase 3, reading garden)

> The reading garden is optional. If you turn it on, your garden grows from your own loans. Nobody else — not even library staff — can see your garden. We do not show or share titles. You can turn it off and delete your garden at any time. Loan information is protected by secrecy (OSL 40:3).

## G. Information to staff — lobby screens

> **The Bokstaden town on a screen in [place]**
>
> From [date] a screen in [place] shows the Bokstaden town, where visitors can see it. It shows a picture only: how lit each district is, boats for holds waiting, dark lamps for overdue items, lanterns for thanks, buildings and the week's storm. It shows no numbers, no titles, no patrons and nothing about any individual employee. [District X / the whole town] is shown.
>
> The screen is not used to evaluate anyone. If you think the screen says something about you as a person, for example because your branch is small, tell [contact]: we can hide the district names or switch the screen off.
>
> Controller: [library / municipality]. Data protection officer: [contact]. In Sweden: the unions have been informed [and negotiation under MBL § 11 has taken place on (date)].
