[%#
    SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
    SPDX-License-Identifier: GPL-3.0-or-later

    Words of configure.tt. English: the primary text and the fallback for every other language.
    Every file here has the same keys (t/unit/configure_template.t).
%]
[% txt = {
    page_title => 'Bokstaden: configuration',
    team_mode => 'Team mode is active: only per-branch totals are used. No data about individual staff members is stored.',
    save => 'Save',

    theme_city => 'Town',
    theme_dunes => 'Caravan across the dunes',
    theme_deep => 'Undersea expedition',
    theme_sky => 'Sky islands',

    default_theme => 'Default world',
    default_theme_hint => 'Each staff member can pick another world in their own browser; the rules are the same in every world.',
    thanks_mode => 'Thanks limit',
    thanks_mode_district => 'Per branch only (recommended)',
    thanks_mode_session => 'One per login session and branch a day',
    thanks_mode_hint_district => 'Per branch only: the server counts only how many thanks a branch received today and stores nothing about who thanked; the browser remembers which branches it thanked.',
    thanks_mode_hint_session => "One per session: also stops the same login session from thanking a branch twice. For that the server keeps, until the end of the day, a keyed mark of the session and the thanked branch. During that day, someone with access to the database and Koha's session table could find out which branches a session thanked. The marks are deleted when the day changes.",
    thanks_per_day => 'Thanks a branch can receive per day',
    k_threshold => 'Hide counts below',
    holds_waiting_days => 'Hold is "old" after (days)',
    retention_daily_days => 'Keep daily totals (days)',
    retention_personal_days => 'Keep personal counters (days)',
    cache_seconds => 'Refresh interval (seconds)',

    screens => 'Lobby screens',
    off => 'Off',
    on => 'On',
    display_mode_hint => 'A lobby screen shows the town without a staff login, through its own secret link (below). It shows a picture only: no numbers, no titles, no patrons.',
    screens_off => 'Lobby screens are off: their links show nothing until you switch them on above.',
    new_link => "Open this link in the screen's browser. It is shown only now: copy it before you leave this page.",
    new_link_hint => "Anyone with the link sees the screen's picture. If it leaks, make a new link or remove the screen.",
    check => 'Check',

    name => 'Name',
    name_hint => 'For the staff only; the screen does not show it.',
    camera_on => 'Camera on',
    whole_town => 'Whole town',
    world => 'World',
    library_default => 'Library default',
    camera => 'Camera',
    camera_turns => 'Turns slowly',
    camera_still => 'Stands still',
    district_names => 'District names',
    shown => 'Shown',
    hidden => 'Hidden',

    added => 'Added',
    last_seen => 'Last seen',
    never => 'never',
    make_new_link => 'New link (the old one stops working)',
    remove => 'Remove',
    add_screen => 'Add a screen',
    add_and_show => 'Add and show the link',
} %]
