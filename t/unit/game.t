#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# The town game against an in-memory SQLite database with the plugin's real
# tables and made-up branch aggregates.

use Modern::Perl;
use Test::More;
use FindBin qw($Bin);
use lib "$Bin/../lib";
use POSIX qw(mktime tzset);

BEGIN {
    eval { require DBD::SQLite; 1 } or plan skip_all => 'DBD::SQLite not installed';
}

use Bokstaden::TestDb qw(sqlite_db table);
use Koha::Plugin::Bokstaden::Config;
use Koha::Plugin::Bokstaden::Game;

local $ENV{TZ} = 'Europe/Stockholm';
tzset();

my $dbh     = sqlite_db();
my $metrics = Bokstaden::FakeMetrics->new(
    branches =>
        [{code => 'CEN', name => 'Centrum'}, {code => 'HAM', name => 'Hamnen'}, {code => 'EKB', name => 'Ekbacken'}],
    activity => {CEN => {issue => 90}, HAM => {issue => 40}, EKB => {issue => 3}},
    holds    => {HAM => {waiting => 20, old => 12}, CEN => {waiting => 6, old => 6}},
    overdues => {HAM => 30, CEN => 9, EKB => 2},
    pull     => {HAM => 7},
    transit  => {HAM => 6},
    earnings => {HAM => {light => 40, bricks => 30, cargo => 10}, EKB => {light => 2}},
);

# Wednesday 16 December 2026, 10:00 local time.
my $now  = mktime(0, 0, 10, 16, 11, 126);
my $game = Koha::Plugin::Bokstaden::Game->new(
    dbh     => $dbh,
    table   => \&table,
    metrics => $metrics,
    config  => Koha::Plugin::Bokstaden::Config->new({}),
    now     => sub {$now},
);

sub stock {
    my ($code) = @_;
    return $dbh->selectrow_hashref('SELECT light, bricks, cargo, sparks FROM t_stock WHERE branchcode = ?', undef,
        $code);
}

sub set_stock {
    my ($code, %r) = @_;
    $game->_stock($code);
    $dbh->do('UPDATE t_stock SET light = ?, bricks = ?, cargo = ?, sparks = ? WHERE branchcode = ?',
        undef, (map { $r{$_} // 0 } qw(light bricks cargo sparks)), $code);
    return;
}

sub district { my ($state, $code) = @_; return $state->{branches}{$code} }

subtest 'first day' => sub {
    ok($game->tick,  'the first visit moves the game to today');
    ok(!$game->tick, 'once a day');

    my $season = $dbh->selectrow_hashref('SELECT * FROM t_season');
    is($season->{started},     '2026-12-14', 'the season starts on Monday');
    is($season->{hall_branch}, 'CEN',        'the town hall site goes to the busiest district');
    is($dbh->selectrow_array(q{SELECT item FROM t_plot WHERE branchcode = 'CEN' AND slot = 5}), 'townhall',
        'hall site');

    is_deeply(
        stock('HAM'),
        {light => 10, bricks => 10, cargo => 10, sparks => 0},
        'yesterday counts as a usual day at first'
    );
    is_deeply(stock('EKB'), {light => 6, bricks => 6, cargo => 4, sparks => 0}, 'a small branch gets the flat minimum');

    my $storm = $dbh->selectrow_hashref('SELECT * FROM t_storm');
    is($storm->{kind},        'harbour', 'the biggest problem brings the storm');
    is($storm->{start_value}, 18,        'whole-library value');
    is($storm->{need},        9,         'half of it');

    my @tasks = @{$dbh->selectcol_arrayref(q{SELECT page FROM t_task WHERE branchcode = 'HAM' ORDER BY page})};
    is_deeply(\@tasks, [qw(overdue pending waiting)], 'three largest problems of the branch');
    is($dbh->selectrow_array(q{SELECT COUNT(*) FROM t_task WHERE branchcode = 'EKB'}), 0, 'no task below k');
};

subtest 'state' => sub {
    my $state = $game->snapshot;
    my $ham   = district($state, 'HAM');
    is($state->{day},             2,         'Wednesday');
    is($state->{season}{week},    1,         'first week');
    is($state->{storm}{kind},     'harbour', 'storm');
    is($state->{storm}{progress}, 0,         'nothing held back yet');
    is($ham->{cap},               150,       'limit without a warehouse');
    is($ham->{neighbour},         'EKB',     'next branch by name');
    is_deeply($ham->{income}, {light => 10, bricks => 10, cargo => 10, small => 0}, 'yesterday\'s income');
    is_deeply([map { $_->{state} } @{$ham->{plots}}], [qw(empty empty empty locked locked locked)], 'three open plots');
    is_deeply(
        [map { $_->{state} } @{district($state, 'CEN')->{plots}}],
        [qw(empty empty empty locked locked site)],
        'hall site'
    );
    is(district($state, 'CEN')->{plots}[5]{helpers}, 0, 'nobody helped yet');
    ok(!exists $ham->{tasks}[0]{need}, 'tasks show no counts');
};

subtest 'tasks move only with real fixes' => sub {
    $metrics->{fixes} = {HAM => {overdue => 3}};
    my $overdue = (grep { $_->{page} eq 'overdue' } @{district($game->snapshot, 'HAM')->{tasks}})[0];
    is($overdue->{progress},   0.5, '3 of 5 overdue items back');
    is(stock('HAM')->{sparks}, 0,   'no sparks yet');

    $metrics->{fixes} = {HAM => {overdue => 5}};
    $overdue = (grep { $_->{page} eq 'overdue' } @{district($game->snapshot, 'HAM')->{tasks}})[0];
    is($overdue->{done},       1, 'task done');
    is(stock('HAM')->{sparks}, 2, 'two sparks');
    $game->snapshot;
    is(stock('HAM')->{sparks}, 2, 'paid once');

    $metrics->{pull} = {HAM => 0};
    my $pending = (grep { $_->{page} eq 'pending' } @{district($game->snapshot, 'HAM')->{tasks}})[0];
    is($pending->{done}, 1, 'the holds queue was emptied');
};

subtest 'building' => sub {
    set_stock('HAM', bricks => 30);
    is_deeply($game->build(branch => 'HAM', slot => 4, item => 'workshop'), {error => 'slot'}, 'locked plot');
    is_deeply(
        $game->build(branch => 'HAM', slot => 0, item => 'fountain'),
        {error => 'item'},
        'rare buildings are prizes'
    );
    is_deeply($game->build(branch => 'HAM', slot => 0, item => 'townhall'), {error => 'item'},  'the hall is shared');
    is_deeply($game->build(branch => 'HAM', slot => 0, item => 'workshop'), {ok    => 1},       'site started');
    is_deeply($game->build(branch => 'HAM', slot => 0, item => 'pier'),     {error => 'taken'}, 'plot taken');
    is(stock('HAM')->{bricks}, 0, 'the team put in what it had');

    my $plot = district($game->snapshot, 'HAM')->{plots}[0];
    is($plot->{state},        'site', 'still a site');
    is($plot->{paid}{bricks}, 30,     'paid so far');
    is_deeply(
        $game->contribute(from => 'HAM', owner => 'HAM', slot => 0),
        {error => 'resources'},
        'nothing left to give'
    );
    is_deeply(
        $game->contribute(from => 'EKB', owner => 'HAM', slot => 0),
        {error => 'not_yours'},
        'not another team\'s site'
    );

    set_stock('HAM', bricks => 25, light => 3);
    is_deeply($game->contribute(from => 'HAM', owner => 'HAM', slot => 0), {ok => 1, built => 1}, 'built');
    is(stock('HAM')->{bricks},                       15, 'only what was missing');
    is(district($game->snapshot, 'HAM')->{workshop}, 1,  'the workshop works today');
};

subtest 'workshop, lamp street, bridge' => sub {
    set_stock('HAM', light => 40, bricks => 2, cargo => 1);
    is_deeply($game->convert(branch => 'HAM'), {ok    => 1},      'three light became a spark');
    is_deeply($game->convert(branch => 'HAM'), {error => 'used'}, 'once a day');
    is(stock('HAM')->{light},  37, 'light spent');
    is(stock('HAM')->{sparks}, 1,  'spark gained');

    is_deeply($game->lamp_street(branch => 'HAM'), {ok    => 1},      'lamp street');
    is_deeply($game->lamp_street(branch => 'HAM'), {error => 'done'}, 'once');
    is(scalar(grep { $_->{state} eq 'empty' } @{district($game->snapshot, 'HAM')->{plots}}), 3, 'one more plot');

    is_deeply($game->gift(branch => 'HAM'), {error => 'item'}, 'a gift needs a bridge');
    $dbh->do(
        q{INSERT INTO t_plot (branchcode, slot, state, item, since) VALUES ('HAM', 1, 'built', 'bridge', '2026-12-16')}
    );
    set_stock('EKB', light => 145);
    set_stock('HAM', light => 20);
    is_deeply($game->gift(branch => 'HAM'), {ok => 1, to => 'EKB'}, 'gift to the neighbour');
    is(stock('EKB')->{light}, 150, 'the limit still holds');
};

subtest 'the shared town hall' => sub {
    set_stock($_, light => 30, bricks => 30, cargo => 20) for qw(CEN HAM);
    is_deeply($game->contribute(from => 'HAM', owner => 'CEN', slot => 5), {ok => 1, built => 0}, 'Hamnen helps');
    is_deeply(
        $game->contribute(from => 'CEN', owner => 'CEN', slot => 5),
        {ok => 1, built => 0},
        'funded, but only two helpers'
    );
    set_stock('EKB');
    is_deeply(
        $game->contribute(from => 'EKB', owner => 'CEN', slot => 5),
        {ok => 1, built => 1},
        'a third branch joins the opening, even with nothing left to pay'
    );
    is($dbh->selectrow_array('SELECT city_level FROM t_season'), 2, 'town level up');
    is(scalar(grep { $_->{state} eq 'empty' } @{district($game->snapshot, 'EKB')->{plots}}),
        4, 'a new plot for everyone');
};

subtest 'dam and the end of the week' => sub {
    set_stock('HAM', light => 5, bricks => 50);
    is_deeply($game->dam(branch => 'HAM'), {ok => 1}, 'dam');
    is(stock('HAM')->{bricks}, 40, 'paid with the largest resource');

    $metrics->{fixes} = {HAM => {waiting => 7}, CEN => {waiting => 2}};
    my $state = $game->snapshot;
    is($state->{storm}{progress}, 1, 'nine fixes hold back the storm');
    is_deeply($state->{storm}{shares}, {HAM => 100}, 'a branch with fewer than k fixes is not shown');

    my $sparks = stock('EKB')->{sparks};
    $now += 7 * 86_400;    # next Wednesday
    ok($game->tick, 'a new day');
    my $old = $dbh->selectrow_hashref(q{SELECT * FROM t_storm WHERE week = '2026-12-14'});
    is($old->{outcome},        'won',       'the storm was held back');
    is($old->{reward},         'fountain',  'a rare prize');
    is($old->{chapter},        1,           'first chapter');
    is(stock('EKB')->{sparks}, $sparks + 5, 'five sparks for every branch');
    ok($dbh->selectrow_array(q{SELECT COUNT(*) FROM t_plot WHERE branchcode = 'EKB' AND item = 'fountain'}),
        'fountain placed');

    my $state2 = $game->snapshot;
    is($state2->{season}{week},        2,     'week two');
    is($state2->{last_storm}{outcome}, 'won', 'last storm reported');
    ok($dbh->selectrow_array(q{SELECT COUNT(*) FROM t_storm WHERE week = '2026-12-21'}), 'a new storm');
};

subtest 'lighthouse choice' => sub {
    $dbh->do(
        q{INSERT INTO t_plot (branchcode, slot, state, item, since) VALUES ('HAM', 3, 'built', 'lighthouse', '2026-12-23')}
    );
    $now += 7 * 86_400;
    $game->tick;
    my $choice = $game->snapshot->{storm}{choice};
    is_deeply($choice, [qw(harbour lamps)], 'two storms to choose from');
    is_deeply($game->choose_storm(kind => 'transit'), {error => 'choice'}, 'only a forecast storm');
    is_deeply($game->choose_storm(kind => 'lamps'),   {ok    => 1},        'chosen');
    is($game->snapshot->{storm}{kind}, 'lamps', 'the town meets the lamps storm');
    is_deeply($game->choose_storm(kind => 'harbour'), {error => 'choice'}, 'once');
};

subtest 'audit has no staff' => sub {
    ok($dbh->selectrow_array('SELECT COUNT(*) FROM t_audit'), 'changes are audited');
    is($dbh->selectrow_array('SELECT COUNT(*) FROM t_audit WHERE staff_id IS NOT NULL'), 0, 'without a person');
};

done_testing;
