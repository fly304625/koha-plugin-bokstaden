package Koha::Plugin::Bokstaden::Game;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use base qw(Koha::Plugin::Bokstaden::Store);

use List::Util qw(any first min sum0);
use POSIX      qw(floor mktime strftime);

use Koha::Plugin::Bokstaden::Rules;

my $R         = 'Koha::Plugin::Bokstaden::Rules';
my @RESOURCES = @Koha::Plugin::Bokstaden::Rules::RESOURCES;
my @COMMON    = qw(light bricks cargo);

=head1 NAME

Koha::Plugin::Bokstaden::Game - the town game on the plugin's tables

=head1 SYNOPSIS

    my $game = Koha::Plugin::Bokstaden::Game->new(
        dbh => $dbh, table => \&qualify, metrics => $metrics, config => $config,
    );
    $game->tick;                       # once a day: income, tasks, the week's storm
    my $state = $game->snapshot;       # for GET /world
    $game->build(branch => 'CPL', slot => 0, item => 'workshop');

=head1 DESCRIPTION

Everything belongs to a branch team. Resources come from the branch's real
work of the day before, compared with its own usual day
(L<Koha::Plugin::Bokstaden::Rules/income>). Tasks and storms move
forward only with real fixes (L<Koha::Plugin::Bokstaden::Metrics/fixes>);
clicks in the game earn nothing. No staff or patron identifier is read or
stored.

Dates are local calendar days (C<YYYY-MM-DD>). A week starts on Monday.

=head1 METHODS

=head2 new( dbh, table, metrics, config, [ now =E<gt> sub { time } ] )

=cut

sub new {
    my ($class, %args) = @_;
    for my $required (qw(metrics config)) {
        die "$required is required\n" unless $args{$required};
    }
    $args{now} //= sub {time};
    return $class->SUPER::new(%args);
}

=head2 today

=cut

sub today {
    my ($self) = @_;
    return strftime('%Y-%m-%d', localtime $self->{now}->());
}

=head2 tick

Moves the game to today, once per day, whoever comes first (the nightly
cron job or the first visit): credits yesterday's income, closes last week's
storm and brings this week's, and gives today's tasks. Returns true if this
call did the work.

=cut

sub tick {
    my ($self) = @_;

    my $today = $self->today;
    return $self->txn(sub {
        return 0
            unless $self->try_insert(
            'INSERT INTO ' . $self->t('daily') . q{ (day, branchcode, metric, value) VALUES (?, '*', 'tick', 1)},
            $today);

        my $week = _monday($today);
        $self->_season($week);
        $self->_income(_add_days($today, -1), $today);
        $self->_storm($week) unless $self->_storm_row($week);
        $self->_tasks($today);
        return 1;
    });
}

=head2 snapshot

The game as plain data, for every branch: season, storm, the last storm's
result, and per branch its resources, plots, tasks and yesterday's income.
Counts never leave this method: tasks and storms show quarters, the storm's
coloured bar shows percentages of branches with at least C<k> fixes.

Checks today's tasks first, so a task done in Koha pays out here.

=cut

sub snapshot {
    my ($self) = @_;

    my $today    = $self->today;
    my $week     = _monday($today);
    my $season   = $self->_season_row // {number => 1, started => $week, city_level => 1, wins => 0};
    my $branches = $self->_branch_codes;
    my $tasks    = $self->_check_tasks($today);

    my %branches;
    for my $code (@{$branches}) {
        my $stock = $self->_stock($code);
        $branches{$code} = {
            stock       => {map { $_ => $stock->{$_} } @RESOURCES},
            cap         => $self->_has($code, 'warehouse')                                            ? undef : $R->CAP,
            lamp_street => $stock->{lamp_street}                                                      ? 1     : 0,
            workshop    => $self->_has($code, 'workshop') && ($stock->{workshop_on} // q{}) ne $today ? 1     : 0,
            bridge      => $self->_has($code, 'bridge')                                               ? 1     : 0,
            plots       => $self->_plots($code, $season->{city_level}, $stock->{lamp_street}),
            tasks       => $tasks->{$code} // [],
            income      => scalar $self->_income_of($code, _add_days($today, -1)),
            neighbour   => scalar $self->_neighbour($code),
        };
    }

    return {
        season => {
            number     => 0 + $season->{number},
            week       => min($R->SEASON_WEEKS, 1 + _days_between($season->{started}, $week) / 7),
            weeks      => $R->SEASON_WEEKS,
            city_level => 0 + $season->{city_level},
            wins       => 0 + $season->{wins},
        },
        day        => _days_between($week, $today),
        storm      => $self->_storm_state($week, $today),
        last_storm => scalar $self->_last_storm($week),
        branches   => \%branches,
        catalog    => $R->catalog,
        slots      => $R->SLOTS,
    };
}

=head2 build( branch =E<gt> $code, slot =E<gt> $n, item =E<gt> $id )

Starts a building on a free plot of the branch's own district and puts in
what the team has. Returns C<{ ok =E<gt> 1 }> or C<{ error =E<gt> $reason }>:
C<item>, C<slot> or C<taken>.

=cut

sub build {
    my ($self, %args) = @_;

    my ($branch, $slot, $item) = @args{qw(branch slot item)};
    my $kind = $R->kind($item);
    return {error => 'item'} if !defined $kind || $kind ne q{};
    return {error => 'slot'} if !defined $slot || $slot !~ /\A[0-9]+\z/;

    return $self->txn(sub {
        my $season = $self->_season_row // {city_level => 1};
        my $stock  = $self->_stock($branch);
        my $open   = $R->open_plots(lamp_street => $stock->{lamp_street}, city_level => $season->{city_level});
        return {error => 'slot'}  if $slot >= $open;
        return {error => 'taken'} if $item eq 'bridge' && $self->_has($branch, 'bridge', 'any');
        return {error => 'taken'}
            unless $self->try_insert('INSERT INTO '
                . $self->t('plot')
                . q{ (branchcode, slot, state, item, light, bricks, cargo, sparks, since) VALUES (?, ?, 'site', ?, 0, 0, 0, 0, ?)},
            $branch, $slot, $item, $self->today);
        $self->audit('plot.start', "$branch $slot $item");
        $self->_contribute($branch, $branch, $slot);
        return {ok => 1};
    });
}

=head2 contribute( from =E<gt> $code, owner =E<gt> $code, slot =E<gt> $n )

Puts the team's resources into a building site: its own, or a shared one
(the town hall) of any branch. Returns C<{ ok =E<gt> 1, built =E<gt> 0|1 }>
or C<{ error =E<gt> $reason }>: C<slot>, C<not_yours> or C<resources>.

=cut

sub contribute {
    my ($self, %args) = @_;
    return $self->txn(sub { $self->_contribute(@args{qw(from owner slot)}) });
}

=head2 lamp_street( branch =E<gt> $code )

Lays the lamp street for 30 light: one more plot, once.

=cut

sub lamp_street {
    my ($self, %args) = @_;

    my $branch = $args{branch};
    return $self->txn(sub {
        my $stock = $self->_stock($branch);
        return {error => 'done'} if $stock->{lamp_street};
        return {error => 'resources'} unless $self->_spend($branch, {light => $R->LAMP_STREET_COST});
        $self->{dbh}->do('UPDATE ' . $self->t('stock') . ' SET lamp_street = 1 WHERE branchcode = ?', undef, $branch);
        $self->audit('lamp_street', $branch);
        return {ok => 1};
    });
}

=head2 convert( branch =E<gt> $code )

With a workshop, once a day: three of the largest common resource become one spark.

=cut

sub convert {
    my ($self, %args) = @_;

    my $branch = $args{branch};
    my $today  = $self->today;
    return $self->txn(sub {
        return {error => 'item'} unless $self->_has($branch, 'workshop');
        my $stock = $self->_stock($branch);
        return {error => 'used'} if ($stock->{workshop_on} // q{}) eq $today;
        my $from = $R->largest($stock);
        return {error => 'resources'} unless $self->_spend($branch, {$from => 3});
        $self->_add($branch, {sparks => 1});
        $self->{dbh}
            ->do('UPDATE ' . $self->t('stock') . ' SET workshop_on = ? WHERE branchcode = ?', undef, $today, $branch);
        return {ok => 1};
    });
}

=head2 gift( branch =E<gt> $code )

With a bridge: ten of the largest common resource go to the neighbouring branch.

=cut

sub gift {
    my ($self, %args) = @_;

    my $branch = $args{branch};
    return $self->txn(sub {
        return {error => 'item'} unless $self->_has($branch, 'bridge');
        my $to = $self->_neighbour($branch) or return {error => 'item'};
        my $r  = $R->largest($self->_stock($branch));
        return {error => 'resources'} unless $self->_spend($branch, {$r => $R->GIFT});
        $self->_add($to, {$r => $R->GIFT});
        $self->audit('gift', "$branch $to $r");
        return {ok => 1, to => $to};
    });
}

=head2 dam( branch =E<gt> $code )

Puts ten of the team's largest common resource into this week's dam.

=cut

sub dam {
    my ($self, %args) = @_;

    my $branch = $args{branch};
    my $week   = _monday($self->today);
    return $self->txn(sub {
        my $storm = $self->_storm_row($week);
        return {error => 'no_storm'} if !$storm || !$storm->{kind};
        return {error => 'full'}     if $storm->{dam} >= 100;
        my $r = $R->largest($self->_stock($branch));
        return {error => 'resources'} unless $self->_spend($branch, {$r => $R->DAM_STEP});
        $self->{dbh}->do('UPDATE ' . $self->t('storm') . ' SET dam = dam + ? WHERE week = ? AND dam < 100',
            undef, $R->DAM_STEP, $week);
        return {ok => 1};
    });
}

=head2 choose_storm( kind =E<gt> $kind )

With a lighthouse the town may pick which of the two forecast storms to meet,
until someone has chosen.

=cut

sub choose_storm {
    my ($self, %args) = @_;

    my $kind = $args{kind} // q{};
    my $week = _monday($self->today);
    return $self->txn(sub {
        my $storm = $self->_storm_row($week);
        return {error => 'choice'} if !$storm || !$storm->{choice};
        return {error => 'choice'} unless any { $_ eq $kind } split /,/, $storm->{choice};

        my $start = $self->_storm_values->{$kind};
        my $need  = $R->storm_need($kind, $start, $self->_count_built('pier'));
        $self->{dbh}->do(
            'UPDATE ' . $self->t('storm') . q{ SET kind = ?, start_value = ?, need = ?, choice = '' WHERE week = ?},
            undef, $kind, $start, $need, $week);
        $self->audit('storm.choose', "$week $kind");
        return {ok => 1};
    });
}

# ---------------------------------------------------------------- season

sub _season_row {
    my ($self) = @_;
    return $self->{dbh}->selectrow_hashref(
        'SELECT number, started, city_level, wins, hall_branch FROM ' . $self->t('season') . ' WHERE id = 1');
}

# Starts the first season (with the town hall site in the busiest district),
# or the next one after twelve weeks. A new season keeps the town.
sub _season {
    my ($self, $week) = @_;

    my $season = $self->_season_row;
    if (!$season) {
        my $hall = $self->_busiest_branch($week);
        $self->{dbh}->do(
            'INSERT INTO '
                . $self->t('season')
                . ' (id, number, started, city_level, wins, hall_branch) VALUES (1, 1, ?, 1, 0, ?)',
            undef, $week, $hall
        );
        if (defined $hall) {
            $self->try_insert(
                'INSERT INTO '
                    . $self->t('plot')
                    . q{ (branchcode, slot, state, item, light, bricks, cargo, sparks, since) VALUES (?, ?, 'site', 'townhall', 0, 0, 0, 0, ?)},
                $hall, $R->SLOTS - 1, $week
            );
        }
        return;
    }
    if (_days_between($season->{started}, $week) >= 7 * $R->SEASON_WEEKS) {
        $self->{dbh}
            ->do('UPDATE ' . $self->t('season') . ' SET number = number + 1, started = ?, wins = 0 WHERE id = 1',
            undef, $week);
    }
    return;
}

sub _busiest_branch {
    my ($self, $week) = @_;
    my $activity = $self->{metrics}->activity(from => _add_days($week, -28) . ' 00:00:00', to => "$week 00:00:00");
    my @codes    = @{$self->_branch_codes} or return;
    my %issues   = map { $_ => $activity->{$_}{issue} // 0 } @codes;
    return (sort { $issues{$b} <=> $issues{$a} || $a cmp $b } @codes)[0];
}

# ---------------------------------------------------------------- income

sub _income {
    my ($self, $day, $next) = @_;

    my $k        = $self->{config}->get('k_threshold');
    my $earnings = $self->{metrics}->earnings(from => "$day 00:00:00", to => "$next 00:00:00");
    my $daily    = $self->t('daily');

    for my $code (@{$self->_branch_codes}) {
        my $counts = {map { $_ => $earnings->{$code}{$_} // 0 } @COMMON};
        my %usual;
        for my $r (@COMMON) {
            my $history
                = $self->{dbh}->selectcol_arrayref(
                "SELECT value FROM $daily WHERE branchcode = ? AND metric = ? AND day >= ? AND day < ?",
                undef, $code, "in_$r", _add_days($day, -28), $day);
            $usual{$r} = $R->median(@{$history});
            $self->_set_daily($day, $code, "in_$r", $counts->{$r});
        }
        my $income = $R->income($counts, \%usual, $k);
        $self->_set_daily($day, $code, "got_$_", $income->{$_}) for @COMMON, 'small';
        $self->_add($code, {map { $_ => $income->{$_} } @COMMON});
    }
    return;
}

sub _income_of {
    my ($self, $code, $day) = @_;
    my $rows = $self->{dbh}->selectall_arrayref(
        'SELECT metric, value FROM '
            . $self->t('daily')
            . ' WHERE day = ? AND branchcode = ? AND metric IN (?, ?, ?, ?)',
        undef, $day, $code, map {"got_$_"} @COMMON, 'small'
    );
    return if !@{$rows};
    my %got = map { substr($_->[0], 4) => 0 + $_->[1] } @{$rows};
    return {(map { $_ => $got{$_} // 0 } @COMMON), small => $got{small} ? 1 : 0};
}

sub _set_daily {
    my ($self, $day, $code, $metric, $value) = @_;
    my $daily = $self->t('daily');
    $self->{dbh}->do("DELETE FROM $daily WHERE day = ? AND branchcode = ? AND metric = ?", undef, $day, $code, $metric);
    $self->{dbh}->do("INSERT INTO $daily (day, branchcode, metric, value) VALUES (?, ?, ?, ?)",
        undef, $day, $code, $metric, $value);
    return;
}

# ---------------------------------------------------------------- tasks

sub _problems {
    my ($self) = @_;

    my $metrics = $self->{metrics};
    my $days    = $self->{config}->get('holds_waiting_days');
    my $holds   = $metrics->holds_waiting(older_than => _ts($self->{now}->() - $days * 86_400));
    return {
        waiting   => {map { $_ => $holds->{$_}{old} } keys %{$holds}},
        pending   => $metrics->holds_to_pull,
        overdue   => $metrics->overdues(now => _ts($self->{now}->())),
        transfers => $metrics->in_transit,
    };
}

sub _tasks {
    my ($self, $today) = @_;

    my $k        = $self->{config}->get('k_threshold');
    my $problems = $self->_problems;
    my $task     = $self->t('task');
    for my $code (@{$self->_branch_codes}) {
        my %mine = map { $_ => $problems->{$_}{$code} // 0 } keys %{$problems};
        for my $t (@{$R->tasks(\%mine, $k)}) {
            $self->try_insert(
                "INSERT INTO $task (day, branchcode, page, start_value, need, done) VALUES (?, ?, ?, ?, ?, 0)",
                $today, $code, $t->{page}, $t->{start}, $t->{need});
        }
    }
    return;
}

# Today's tasks per branch with their progress; pays two sparks for each task
# that real work has just completed.
sub _check_tasks {
    my ($self, $today) = @_;

    my $task = $self->t('task');
    my $rows
        = $self->{dbh}->selectall_arrayref(
        "SELECT branchcode, page, start_value, need, done FROM $task WHERE day = ? ORDER BY branchcode, page",
        {Slice => {}}, $today);
    return {} if !@{$rows};

    my $fixes = $self->{metrics}->fixes(
        from        => "$today 00:00:00",
        to          => _add_days($today, 1) . ' 00:00:00',
        waited_days => $self->{config}->get('holds_waiting_days'),
    );
    my $pull = (any { $_->{page} eq 'pending' && !$_->{done} } @{$rows}) ? $self->{metrics}->holds_to_pull : {};

    my %result;
    for my $row (@{$rows}) {
        my $code = $row->{branchcode};
        my $done = $row->{done};
        my $made
            = $row->{page} eq 'pending' ? $row->{start_value} - ($pull->{$code} // 0) : $fixes->{$code}{$row->{page}}
            // 0;
        if (!$done && $made >= $row->{need}) {
            my $marked
                = $self->{dbh}
                ->do("UPDATE $task SET done = 1 WHERE day = ? AND branchcode = ? AND page = ? AND done = 0",
                undef, $today, $code, $row->{page});
            if ($marked && $marked > 0) {
                $self->_add($code, {sparks => $R->TASK_SPARKS});
                $self->audit('task.done', "$code $row->{page}");
            }
            $done = 1;
        }
        push @{$result{$code}},
            {page => $row->{page}, done => $done ? 1 : 0, progress => $done ? 1 : $R->quarter($made / $row->{need})};
    }
    my %order = map { $Koha::Plugin::Bokstaden::Rules::PAGES[$_] => $_ } 0 .. 3;
    $result{$_} = [sort { $order{$a->{page}} <=> $order{$b->{page}} } @{$result{$_}}] for keys %result;
    return \%result;
}

# ---------------------------------------------------------------- storms

sub _storm_row {
    my ($self, $week) = @_;
    return $self->{dbh}->selectrow_hashref(
        'SELECT week, kind, start_value, need, dam, choice, outcome, progress, reward, chapter FROM '
            . $self->t('storm')
            . ' WHERE week = ?',
        undef, $week
    );
}

sub _storm_values {
    my ($self) = @_;
    my $p = $self->_problems;
    return {
        harbour => sum0(values %{$p->{waiting}}),
        lamps   => sum0(values %{$p->{overdue}}),
        transit => sum0(values %{$p->{transfers}}),
    };
}

# Closes the storm of an earlier week, then brings this week's: the biggest
# problem compared with its usual size. No problem big enough means a calm week.
sub _storm {
    my ($self, $week) = @_;

    my $storm = $self->t('storm');
    my $open
        = $self->{dbh}->selectrow_hashref(
        "SELECT week, kind, need, dam FROM $storm WHERE week < ? AND outcome IS NULL ORDER BY week DESC",
        undef, $week);
    $self->_close_storm($open) if $open;

    my $k   = $self->{config}->get('k_threshold');
    my $now = $self->_storm_values;
    my %usual;
    for my $kind (@Koha::Plugin::Bokstaden::Rules::STORMS) {
        my $history = $self->{dbh}->selectcol_arrayref(
            'SELECT value FROM '
                . $self->t('daily')
                . q{ WHERE branchcode = '*' AND metric = ? AND day >= ? AND day < ?},
            undef, "st_$kind", _add_days($week, -28), $week
        );
        $usual{$kind} = $R->median(@{$history});
    }
    $self->_set_daily($week, q{*}, "st_$_", $now->{$_}) for keys %{$now};

    my $forecast = $R->storm_forecast($now, \%usual, $k);
    my $kind     = $forecast->[0];
    my $choice   = $self->_count_built('lighthouse') && @{$forecast} > 1 ? join(q{,}, @{$forecast}[0, 1]) : q{};
    my $start    = $kind                                                 ? $now->{$kind}                  : 0;
    my $need     = $kind ? $R->storm_need($kind, $start, $self->_count_built('pier'))                     : 0;

    $self->try_insert("INSERT INTO $storm (week, kind, start_value, need, dam, choice) VALUES (?, ?, ?, ?, 0, ?)",
        $week, $kind, $start, $need, $choice);
    return;
}

sub _close_storm {
    my ($self, $row) = @_;

    my $storm = $self->t('storm');
    if (!$row->{kind}) {
        $self->{dbh}->do(qq{UPDATE $storm SET outcome = 'calm', progress = 0 WHERE week = ?}, undef, $row->{week});
        return;
    }

    my $fixes    = $self->_storm_fixes($row->{kind}, $row->{week}, _add_days($row->{week}, 7));
    my $progress = $R->storm_progress(sum0(values %{$fixes}), $row->{need}, $row->{dam});
    my $outcome  = $R->storm_outcome($progress);
    my ($reward, $chapter);

    if ($outcome eq 'won') {
        my $season = $self->_season_row;
        $reward  = $R->rare_for_week($season->{wins});
        $chapter = $season->{wins} + 1;
        $self->{dbh}->do('UPDATE ' . $self->t('season') . ' SET wins = wins + 1 WHERE id = 1');
        for my $code (@{$self->_branch_codes}) {
            $self->_add($code, {sparks => $R->WON_SPARKS});
            $self->_place_reward($code, $reward, $season->{city_level});
        }
    }
    elsif ($outcome eq 'partial') {
        $self->_add($_, {sparks => $R->PARTIAL_SPARKS}) for @{$self->_branch_codes};
    }

    $self->{dbh}->do(
        "UPDATE $storm SET outcome = ?, progress = ?, reward = ?, chapter = ? WHERE week = ?",
        undef,   $outcome, 4 * $progress,
        $reward, $chapter, $row->{week}
    );
    $self->audit('storm.close', "$row->{week} $row->{kind} $outcome");
    return;
}

sub _place_reward {
    my ($self, $code, $item, $city_level) = @_;

    my $stock = $self->_stock($code);
    my $open  = $R->open_plots(lamp_street => $stock->{lamp_street}, city_level => $city_level);
    my %used
        = map { $_ => 1 }
        @{$self->{dbh}
            ->selectcol_arrayref('SELECT slot FROM ' . $self->t('plot') . ' WHERE branchcode = ?', undef, $code)};
    my $slot = first { !$used{$_} } 0 .. $open - 1;
    return if !defined $slot;
    $self->try_insert('INSERT INTO '
            . $self->t('plot')
            . q{ (branchcode, slot, state, item, light, bricks, cargo, sparks, since) VALUES (?, ?, 'built', ?, 0, 0, 0, 0, ?)},
        $code, $slot, $item, $self->today);
    return;
}

sub _storm_fixes {
    my ($self, $kind, $from, $to) = @_;
    my $page  = $R->storm_page($kind);
    my $fixes = $self->{metrics}->fixes(
        from        => "$from 00:00:00",
        to          => "$to 00:00:00",
        waited_days => $self->{config}->get('holds_waiting_days'),
    );
    return {map { $_ => $fixes->{$_}{$page} // 0 } keys %{$fixes}};
}

sub _storm_state {
    my ($self, $week, $today) = @_;

    my $row = $self->_storm_row($week);
    return {kind => undef, progress => 0, dam => 0, shares => {}, choice => []} if !$row || !$row->{kind};

    my $fixes = $self->_storm_fixes($row->{kind}, $week, _add_days($today, 1));
    return {
        kind     => $row->{kind},
        progress => $R->storm_progress(sum0(values %{$fixes}), $row->{need}, $row->{dam}),
        dam      => 0 + $row->{dam},
        shares   => $R->shares($fixes, $self->{config}->get('k_threshold')),
        choice   => [split /,/, $row->{choice} // q{}],
    };
}

sub _last_storm {
    my ($self, $week) = @_;
    my $row = $self->{dbh}->selectrow_hashref(
        'SELECT week, kind, outcome, progress, reward, chapter FROM '
            . $self->t('storm')
            . q{ WHERE week < ? AND outcome IS NOT NULL AND outcome <> 'calm' ORDER BY week DESC},
        undef, $week
    );
    return if !$row;
    return {
        week     => $row->{week},
        kind     => $row->{kind},
        outcome  => $row->{outcome},
        progress => ($row->{progress} // 0) / 4,
        reward   => $row->{reward},
        chapter  => defined $row->{chapter} ? 0 + $row->{chapter} : undef,
    };
}

# ---------------------------------------------------------------- plots and stock

sub _plots {
    my ($self, $code, $city_level, $lamp_street) = @_;

    my $rows
        = $self->{dbh}->selectall_hashref(
        'SELECT slot, state, item, light, bricks, cargo, sparks FROM ' . $self->t('plot') . ' WHERE branchcode = ?',
        'slot', undef, $code);
    my $open = $R->open_plots(lamp_street => $lamp_street, city_level => $city_level);

    my @plots;
    for my $slot (0 .. $R->SLOTS - 1) {
        my $row = $rows->{$slot};
        if (!$row) {
            push @plots, {slot => $slot, state => $slot < $open ? 'empty' : 'locked'};
            next;
        }
        my %plot = (slot => $slot, state => $row->{state}, item => $row->{item});
        if ($row->{state} eq 'site') {
            $plot{paid}    = {map { $_ => 0 + $row->{$_} } @RESOURCES};
            $plot{helpers} = $self->_helpers($code, $slot) if ($R->kind($row->{item}) // q{}) eq 'shared';
        }
        push @plots, \%plot;
    }
    return \@plots;
}

sub _helpers {
    my ($self, $code, $slot) = @_;
    my ($n)
        = $self->{dbh}
        ->selectrow_array('SELECT COUNT(*) FROM ' . $self->t('helper') . ' WHERE branchcode = ? AND slot = ?',
        undef, $code, $slot);
    return 0 + $n;
}

sub _contribute {
    my ($self, $from, $owner, $slot) = @_;

    my $plot = $self->t('plot');
    my $site
        = $self->{dbh}->selectrow_hashref(
        "SELECT item, light, bricks, cargo, sparks FROM $plot WHERE branchcode = ? AND slot = ? AND state = 'site'",
        undef, $owner, $slot // -1);
    return {error => 'slot'} if !$site;

    my $shared = ($R->kind($site->{item}) // q{}) eq 'shared';
    return {error => 'not_yours'} if $from ne $owner && !$shared;

    my $cost  = $R->cost($site->{item});
    my $stock = $self->_stock($from);
    my %give;
    for my $r (@RESOURCES) {
        my $want = $cost->{$r} - $site->{$r};
        $give{$r} = $want > 0 ? min($want, $stock->{$r}) : 0;
    }

    if (sum0(values %give) > 0) {
        $self->_spend($from, \%give) or return {error => 'resources'};
        $self->{dbh}->do(
            "UPDATE $plot SET light = light + ?, bricks = bricks + ?, cargo = cargo + ?, sparks = sparks + ? WHERE branchcode = ? AND slot = ?",
            undef, @give{@RESOURCES}, $owner, $slot
        );
        if ($shared) {
            $self->try_insert('INSERT INTO ' . $self->t('helper') . ' (branchcode, slot, helper) VALUES (?, ?, ?)',
                $owner, $slot, $from);
        }
    }
    elsif (!$self->_funded($owner, $slot)) {
        return {error => 'resources'};
    }
    elsif ($shared) {

        # Paid for, but waiting for helpers: a branch may join the opening with nothing left to pay.
        $self->try_insert('INSERT INTO ' . $self->t('helper') . ' (branchcode, slot, helper) VALUES (?, ?, ?)',
            $owner, $slot, $from);
    }

    return {ok => 1, built => $self->_finish($owner, $slot) ? 1 : 0};
}

sub _funded {
    my ($self, $owner, $slot) = @_;
    my $site = $self->{dbh}->selectrow_hashref(
        'SELECT item, light, bricks, cargo, sparks FROM '
            . $self->t('plot')
            . q{ WHERE branchcode = ? AND slot = ? AND state = 'site'},
        undef, $owner, $slot
    ) or return 0;
    my $cost = $R->cost($site->{item});
    return (any { $site->{$_} < $cost->{$_} } @RESOURCES) ? 0 : $site;
}

sub _finish {
    my ($self, $owner, $slot) = @_;

    my $site = $self->_funded($owner, $slot) or return 0;
    if (($R->kind($site->{item}) // q{}) eq 'shared') {
        my $needed = min($R->HALL_HELPERS, scalar @{$self->_branch_codes});
        return 0 if $self->_helpers($owner, $slot) < $needed;
    }

    my $built = $self->{dbh}->do(
        'UPDATE '
            . $self->t('plot')
            . q{ SET state = 'built', since = ? WHERE branchcode = ? AND slot = ? AND state = 'site'},
        undef, $self->today, $owner, $slot
    );
    return 0 if !$built || $built == 0;

    if ($site->{item} eq 'townhall') {
        $self->{dbh}->do('UPDATE ' . $self->t('season') . ' SET city_level = city_level + 1 WHERE id = 1');
        $self->{dbh}
            ->do('DELETE FROM ' . $self->t('helper') . ' WHERE branchcode = ? AND slot = ?', undef, $owner, $slot);
    }
    $self->audit('plot.built', "$owner $slot $site->{item}");
    return 1;
}

sub _has {
    my ($self, $code, $item, $any_state) = @_;
    my $sql = 'SELECT COUNT(*) FROM ' . $self->t('plot') . ' WHERE branchcode = ? AND item = ?';
    $sql .= q{ AND state = 'built'} unless $any_state;
    my ($n) = $self->{dbh}->selectrow_array($sql, undef, $code, $item);
    return $n ? 1 : 0;
}

sub _count_built {
    my ($self, $item) = @_;
    my ($n)
        = $self->{dbh}
        ->selectrow_array('SELECT COUNT(*) FROM ' . $self->t('plot') . q{ WHERE item = ? AND state = 'built'},
        undef, $item);
    return 0 + $n;
}

sub _stock {
    my ($self, $code) = @_;
    my $stock = $self->t('stock');
    $self->try_insert(
        "INSERT INTO $stock (branchcode, light, bricks, cargo, sparks, lamp_street) VALUES (?, 0, 0, 0, 0, 0)", $code)
        unless $self->{dbh}->selectrow_array("SELECT COUNT(*) FROM $stock WHERE branchcode = ?", undef, $code);
    return $self->{dbh}->selectrow_hashref(
        "SELECT light, bricks, cargo, sparks, lamp_street, workshop_on FROM $stock WHERE branchcode = ?",
        undef, $code);
}

# Takes resources in one statement, so two requests can never overspend.
sub _spend {
    my ($self, $code, $amounts) = @_;

    $self->_stock($code);
    my @r = grep { ($amounts->{$_} // 0) > 0 } @RESOURCES;
    return 1 if !@r;
    my $changes = join q{, },    map {"$_ = $_ - ?"} @r;
    my $guard   = join q{ AND }, map {"$_ >= ?"} @r;
    my $done    = $self->{dbh}->do(
        'UPDATE ' . $self->t('stock') . " SET $changes WHERE branchcode = ? AND $guard",
        undef, (map { $amounts->{$_} } @r),
        $code, (map { $amounts->{$_} } @r)
    );
    return $done && $done > 0 ? 1 : 0;
}

# Adds resources. Light, bricks and cargo stop at the limit unless the branch has a warehouse.
sub _add {
    my ($self, $code, $amounts) = @_;

    $self->_stock($code);
    my $cap = $self->_has($code, 'warehouse') ? undef : $R->CAP;
    my @r   = grep { ($amounts->{$_} // 0) > 0 } @RESOURCES;
    return if !@r;
    my (@changes, @bind);
    for my $r (@r) {
        if (defined $cap && $r ne 'sparks') {
            push @changes, "$r = CASE WHEN $r + ? > ? THEN (CASE WHEN $r > ? THEN $r ELSE ? END) ELSE $r + ? END";
            push @bind, $amounts->{$r}, $cap, $cap, $cap, $amounts->{$r};
        }
        else {
            push @changes, "$r = $r + ?";
            push @bind,    $amounts->{$r};
        }
    }
    $self->{dbh}->do('UPDATE ' . $self->t('stock') . ' SET ' . join(q{, }, @changes) . ' WHERE branchcode = ?',
        undef, @bind, $code);
    return;
}

sub _branch_codes {
    my ($self) = @_;
    return $self->{codes} //= [map { $_->{code} } @{$self->{metrics}->branches}];
}

# The next branch by name, round the town: the far end of the bridge.
sub _neighbour {
    my ($self, $code) = @_;
    my @codes = @{$self->_branch_codes};
    return if @codes < 2;
    my $i = first { $codes[$_] eq $code } 0 .. $#codes;
    return if !defined $i;
    return $codes[($i + 1) % @codes];
}

# ---------------------------------------------------------------- dates

# Noon is used for date arithmetic, so DST changes never skip or repeat a day.
sub _epoch_noon {
    my ($day) = @_;
    my ($y, $m, $d) = split /-/, $day;
    return mktime(0, 0, 12, $d, $m - 1, $y - 1900);
}

sub _add_days {
    my ($day, $n) = @_;
    my ($y, $m, $d) = split /-/, $day;
    return strftime('%Y-%m-%d', localtime mktime(0, 0, 12, $d + $n, $m - 1, $y - 1900));
}

sub _days_between {
    my ($from, $to) = @_;
    return int((_epoch_noon($to) - _epoch_noon($from)) / 86_400 + 0.5);
}

sub _monday {
    my ($day) = @_;
    my $wday = (localtime _epoch_noon($day))[6];     # 0 = Sunday
    return _add_days($day, -(($wday + 6) % 7));
}

sub _ts {
    my ($epoch) = @_;
    return strftime('%Y-%m-%d %H:%M:%S', localtime $epoch);
}

1;
