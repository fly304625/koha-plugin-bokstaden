package Koha::Plugin::Bokstaden::Service::World;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use List::Util qw(max sum0);
use POSIX      qw(mktime strftime);

use Koha::Plugin::Bokstaden::Privacy qw(suppress_count light_level);

use constant SCHEMA_VERSION => 2;

=head1 NAME

Koha::Plugin::Bokstaden::Service::World - builds the town from aggregates

=head1 SYNOPSIS

    my $service = Koha::Plugin::Bokstaden::Service::World->new(
        metrics => Koha::Plugin::Bokstaden::Metrics->new( dbh => $dbh ),
        config  => $plugin->config,
    );
    my $world = $service->build;

=head1 DESCRIPTION

Pure orchestration: the metrics source and the clock are injected, so the
whole model can be tested without a database. Raw counts are used only
inside this module; the returned structure contains suppressed values,
coarse levels and quest statuses.

=head1 METHODS

=head2 new( metrics =E<gt> $metrics, config =E<gt> $config, [ game =E<gt> $game ], [ town =E<gt> $town ], [ now =E<gt> sub { time } ] )

With a C<game> (L<Koha::Plugin::Bokstaden::Game>) the town gets
its season, storm, resources, plots and tasks; with a C<town>
(L<Koha::Plugin::Bokstaden::Town>) each district gets the
thanks of the last 7 days. Without them these are empty.

=cut

sub new {
    my ($class, %args) = @_;

    for my $required (qw(metrics config)) {
        die "$required is required\n" unless $args{$required};
    }

    return bless {
        metrics => $args{metrics},
        config  => $args{config},
        game    => $args{game},
        town    => $args{town},
        now     => $args{now} // sub {time},
    }, $class;
}

=head2 build

Returns the world as a plain hashref, ready for JSON.

=cut

sub build {
    my ($self) = @_;

    my $now  = $self->{now}->();
    my $k    = $self->{config}->get('k_threshold');
    my $days = $self->{config}->get('holds_waiting_days');
    my ($today, $tomorrow) = _day_bounds($now);

    my $metrics  = $self->{metrics};
    my $branches = $metrics->branches;
    my $activity = $metrics->activity(from => $today, to => $tomorrow);
    my $holds    = $metrics->holds_waiting(older_than => _local_ts($now - $days * 86_400));
    my $overdues = $metrics->overdues(now => _local_ts($now));

    my $pull    = $metrics->holds_to_pull;
    my $transit = $metrics->in_transit;

    my %total_activity = map { $_->{code} => sum0(values %{$activity->{$_->{code}} // {}}) } @{$branches};
    my $max_activity   = max(0, values %total_activity);

    my @districts;
    for my $branch (@{$branches}) {
        my $code = $branch->{code};
        my $act  = $activity->{$code} // {};
        my $hold = $holds->{$code}    // {waiting => 0, old => 0};

        push @districts,
            {
            code     => $code,
            name     => $branch->{name},
            activity => {map { $_ => suppress_count($act->{$_} // 0, $k) } qw(issue renew return localuse)},
            holds    => {waiting => suppress_count($hold->{waiting}, $k), old => suppress_count($hold->{old}, $k),},
            overdues => suppress_count($overdues->{$code} // 0, $k),
            pending  => suppress_count($pull->{$code}     // 0, $k),
            transit  => suppress_count($transit->{$code}  // 0, $k),
            light    => light_level($total_activity{$code}, $max_activity, $k),
            rust     => $hold->{waiting} ? _quarter($hold->{old} / $hold->{waiting}) : 0,
            };
    }

    my $thanks = $self->{town} ? $self->{town}->thanks_since(_day_before($now, 6)) : {};
    $_->{thanks} = 0 + ($thanks->{$_->{code}} // 0) for @districts;

    my $game = $self->_game_state;
    for my $d (@districts) {
        my $mine = $game->{branches}{$d->{code}} // _no_game();
        $d->{$_} = $mine->{$_} for keys %{$mine};
    }

    return {
        schema_version => SCHEMA_VERSION,
        generated_at   => strftime('%Y-%m-%dT%H:%M:%SZ', gmtime $now),
        mode           => 'team',
        k              => $k,
        holds_days     => $days,
        season         => $game->{season},
        day            => $game->{day},
        storm          => $game->{storm},
        last_storm     => $game->{last_storm},
        catalog        => $game->{catalog},
        slots          => $game->{slots},
        districts      => \@districts,
    };
}

sub _game_state {
    my ($self) = @_;

    my $game = $self->{game};
    if ($game) {
        $game->tick;
        return $game->snapshot;
    }
    return {
        season     => {number => 1, week => 1, weeks => 12, city_level => 1, wins => 0},
        day        => 0,
        storm      => {kind => undef, progress => 0, dam => 0, shares => {}, choice => []},
        last_storm => undef,
        catalog    => [],
        slots      => 0,
        branches   => {},
    };
}

sub _no_game {
    return {
        stock       => {light => 0, bricks => 0, cargo => 0, sparks => 0},
        cap         => undef,
        lamp_street => 0,
        workshop    => 0,
        bridge      => 0,
        plots       => [],
        tasks       => [],
        income      => undef,
        neighbour   => undef,
    };
}

# Local date (YYYY-MM-DD) $n days before the day of $epoch.
sub _day_before {
    my ($epoch, $n) = @_;
    my @t = localtime $epoch;
    return strftime('%Y-%m-%d', localtime mktime(0, 0, 12, $t[3] - $n, $t[4], $t[5]));
}

# Local calendar day [start, next start). Noon of the next day is used to find
# the next date, so DST changes never skip or repeat a day.
sub _day_bounds {
    my ($epoch) = @_;
    my @t       = localtime $epoch;
    my $next    = mktime(0, 0, 12, $t[3] + 1, $t[4], $t[5]);
    return (strftime('%Y-%m-%d 00:00:00', @t), strftime('%Y-%m-%d 00:00:00', localtime $next));
}

sub _local_ts {
    my ($epoch) = @_;
    return strftime('%Y-%m-%d %H:%M:%S', localtime $epoch);
}

sub _quarter {
    my ($ratio) = @_;
    $ratio = 1 if $ratio > 1;
    return int($ratio * 4 + 0.5) / 4;
}

1;
