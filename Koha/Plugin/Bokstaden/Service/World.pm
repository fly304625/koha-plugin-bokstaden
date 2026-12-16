package Koha::Plugin::Bokstaden::Service::World;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use List::Util qw(max sum0);
use POSIX      qw(mktime strftime);

use Koha::Plugin::Bokstaden::Privacy qw(suppress_count light_level);
use Koha::Plugin::Bokstaden::Quests;
use Koha::Plugin::Bokstaden::Town;

use constant SCHEMA_VERSION => 1;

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

=head2 new( metrics =E<gt> $metrics, config =E<gt> $config, [ town =E<gt> $town ], [ now =E<gt> sub { time } ] )

With a C<town> (L<Koha::Plugin::Bokstaden::Town>), quests done
today are recorded and each district gets its coins, decorations and the
thanks of the last 7 days. Without one these are empty.

=cut

sub new {
    my ($class, %args) = @_;

    for my $required (qw(metrics config)) {
        die "$required is required\n" unless $args{$required};
    }

    return bless {
        metrics => $args{metrics},
        config  => $args{config},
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

    my %total_activity = map { $_->{code} => sum0(values %{$activity->{$_->{code}} // {}}) } @{$branches};
    my $max_activity   = max(0, values %total_activity);
    my $quests         = Koha::Plugin::Bokstaden::Quests->built_in;

    my @districts;
    for my $branch (@{$branches}) {
        my $code = $branch->{code};
        my $act  = $activity->{$code} // {};
        my $hold = $holds->{$code}    // {waiting => 0, old => 0};
        my $over = $overdues->{$code} // 0;

        my %raw = (activity_total => $total_activity{$code}, holds_waiting_old => $hold->{old}, overdues => $over,);

        push @districts,
            {
            code     => $code,
            name     => $branch->{name},
            activity => {map { $_ => suppress_count($act->{$_} // 0, $k) } qw(issue renew return localuse)},
            holds    => {waiting => suppress_count($hold->{waiting}, $k), old => suppress_count($hold->{old}, $k),},
            overdues => suppress_count($over, $k),
            light    => light_level($total_activity{$code}, $max_activity, $k),
            rust     => $hold->{waiting} ? _quarter($hold->{old} / $hold->{waiting}) : 0,
            quests   =>
                [map { Koha::Plugin::Bokstaden::Quests->evaluate($_, $raw{$_->{metric}}) } @{$quests}],
            };
    }

    $self->_add_town(\@districts, substr($today, 0, 10), _day_before($now, 6));

    return {
        schema_version => SCHEMA_VERSION,
        generated_at   => strftime('%Y-%m-%dT%H:%M:%SZ', gmtime $now),
        mode           => 'team',
        k              => $k,
        districts      => \@districts,
        catalog        => Koha::Plugin::Bokstaden::Town->catalog,
        slots          => Koha::Plugin::Bokstaden::Town->SLOTS,
    };
}

sub _add_town {
    my ($self, $districts, $today, $week_start) = @_;

    my $town = $self->{town};
    my ($coins, $decor, $thanks) = ({}, {}, {});
    if ($town) {
        $town->record_quests($today, {map { $_->{code} => $_->{quests} } @{$districts}});
        $coins  = $town->balances;
        $decor  = $town->decorations;
        $thanks = $town->thanks_since($week_start);
    }

    for my $d (@{$districts}) {
        $d->{coins}  = 0 + ($coins->{$d->{code}} // 0);
        $d->{decor}  = $decor->{$d->{code}} // [];
        $d->{thanks} = 0 + ($thanks->{$d->{code}} // 0);
    }
    return;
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
