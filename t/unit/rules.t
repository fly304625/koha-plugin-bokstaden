#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;

use Koha::Plugin::Bokstaden::Rules;

my $R = 'Koha::Plugin::Bokstaden::Rules';

subtest 'buildings' => sub {
    is_deeply($R->cost('warehouse'), {light => 0, bricks => 50, cargo => 20, sparks => 0}, 'cost');
    is($R->kind('workshop'),  q{},      'any team may build a workshop');
    is($R->kind('townhall'),  'shared', 'the town hall is shared');
    is($R->kind('fountain'),  'rare',   'a fountain is a storm prize');
    is($R->cost('castle'),    undef,    'unknown building');
    is(scalar @{$R->catalog}, 10,       'catalogue');
    is_deeply([map { $R->rare_for_week($_) } 0 .. 3], [qw(fountain statue gazebo fountain)], 'rare prizes take turns');
};

subtest 'plots' => sub {
    is($R->open_plots(lamp_street => 0, city_level => 1), 3, 'three to start');
    is($R->open_plots(lamp_street => 1, city_level => 2), 5, 'lamp street and town hall add one each');
    is($R->open_plots(lamp_street => 1, city_level => 9), 6, 'never more than the district has');
};

subtest 'income is relative to the branch itself' => sub {
    is($R->income_level(40, 40, 5), 10,    'a usual day gives 10');
    is($R->income_level(80, 40, 5), 15,    'a great day stops at 15');
    is($R->income_level(20, 40, 5), 5,     'a quiet day gives less');
    is($R->income_level(4,  40, 5), undef, 'fewer than k events: no comparison');
    is($R->income_level(12, 0,  5), 10,    'no history yet: today is the usual day');

    is_deeply(
        $R->income({light => 3, bricks => 2, cargo => 0}, {light => 3, bricks => 2, cargo => 0}, 5),
        {light => 6, bricks => 6, cargo => 4, sparks => 0, small => 1},
        'a small branch gets the flat minimum'
    );
    is_deeply(
        $R->income({light => 40, bricks => 2, cargo => 10}, {light => 40, bricks => 30, cargo => 10}, 5),
        {light => 10, bricks => 0, cargo => 10, sparks => 0, small => 0},
        'a busy branch is not topped up'
    );
    is($R->median(5, 0, 1, 9),  5, 'median ignores days without events');
    is($R->median(),            0, 'no history');
    is($R->median(2, 4, 6, 10), 5, 'even count');
};

subtest 'tasks come from the largest problems' => sub {
    my $tasks = $R->tasks({waiting => 12, pending => 3, overdue => 30, transfers => 7}, 5);
    is_deeply(
        $tasks,
        [
            {page => 'overdue',   start => 30, need => 5},
            {page => 'waiting',   start => 12, need => 6},
            {page => 'transfers', start => 7,  need => 4},
        ],
        'three largest, each at least k'
    );
    is_deeply($R->tasks({waiting => 4, pending => 0, overdue => 2, transfers => 1}, 5), [], 'a calm day has no tasks');
    is($R->task_need('pending', 9, 5), 9, 'pull every hold');
};

subtest 'quarters hide small counts' => sub {
    is($R->quarter(0.74), 0.5, 'rounds down');
    is($R->quarter(3),    1,   'never above 1');
    is($R->quarter(-1),   0,   'never below 0');
};

subtest 'storms' => sub {
    is_deeply(
        $R->storm_forecast({harbour => 30, lamps => 60, transit => 4}, {harbour => 10, lamps => 60, transit => 4}, 5),
        [qw(harbour lamps)], 'measured against the usual size; tiny problems bring no storm');
    is_deeply(
        $R->storm_forecast({harbour => 6, lamps => 6, transit => 6}, {}, 5),
        [qw(harbour lamps transit)],
        'ties keep order'
    );
    is($R->storm_need('harbour', 40, 0), 20,        'half of the problem');
    is($R->storm_need('harbour', 40, 2), 16,        'piers make the harbour storm smaller');
    is($R->storm_need('harbour', 40, 9), 12,        'by at most 20%');
    is($R->storm_need('lamps', 40, 9),   20,        'piers do not help other storms');
    is($R->storm_progress(10, 20, 0),    0.5,       'progress');
    is($R->storm_progress(16, 20, 100),  1,         'a full dam lowers the goal by 20%');
    is($R->storm_outcome(1),             'won',     'won');
    is($R->storm_outcome(0.5),           'partial', 'partial');
    is($R->storm_outcome(0.25),          'passed',  'passed, nothing lost');
    is_deeply($R->shares({A => 30, B => 10, C => 3}, 5), {A => 75, B => 25}, 'branches below k are not shown');
    is_deeply($R->shares({},                         5), {},                 'no work yet');
    is($R->storm_page('lamps'), 'overdue', 'the lamps storm is about overdues');
};

subtest 'largest resource' => sub {
    is($R->largest({light => 3, bricks => 9, cargo => 9}), 'bricks', 'ties go to the first');
};

done_testing;
