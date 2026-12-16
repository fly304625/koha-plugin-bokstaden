package Koha::Plugin::Bokstaden::Rules;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use List::Util qw(min max sum0);
use POSIX      qw(ceil floor);

=head1 NAME

Koha::Plugin::Bokstaden::Rules - the rules of the town game, without a database

=head1 DESCRIPTION

Pure functions and constants: buildings and their costs, daily income,
today's tasks, the weekly storm. L<Koha::Plugin::Bokstaden::Game>
applies them to the database. Every input is a branch aggregate; nothing here
knows about a person.

=cut

use constant {
    SLOTS            => 6,
    OPEN_PLOTS       => 3,
    CAP              => 150,
    SEASON_WEEKS     => 12,
    LAMP_STREET_COST => 30,
    TASK_SPARKS      => 2,
    WON_SPARKS       => 5,
    PARTIAL_SPARKS   => 2,
    DAM_STEP         => 10,
    GIFT             => 10,
    HALL_HELPERS     => 3,
    USUAL_DAY        => 10,
    BEST_DAY         => 15,
};

our @RESOURCES = qw(light bricks cargo sparks);    ## no critic (Variables::ProhibitPackageVars)
my @COMMON = qw(light bricks cargo);

# id => cost (light, bricks, cargo, sparks) and kind: '' (any team), shared (several branches) or rare (storm prize).
my %BUILDINGS = (
    workshop   => {cost => [0,  40, 0,  0],  kind => q{}},
    warehouse  => {cost => [0,  50, 20, 0],  kind => q{}},
    pier       => {cost => [0,  0,  60, 0],  kind => q{}},
    bridge     => {cost => [0,  40, 40, 0],  kind => q{}},
    garden     => {cost => [0,  0,  0,  10], kind => q{}},
    lighthouse => {cost => [80, 0,  0,  5],  kind => q{}},
    townhall   => {cost => [60, 60, 40, 0],  kind => 'shared'},
    fountain   => {cost => [0,  0,  0,  0],  kind => 'rare'},
    statue     => {cost => [0,  0,  0,  0],  kind => 'rare'},
    gazebo     => {cost => [0,  0,  0,  0],  kind => 'rare'},
);
my @BUILD_ORDER = qw(workshop warehouse pier bridge garden lighthouse townhall fountain statue gazebo);
my @RARE        = qw(fountain statue gazebo);

our @PAGES  = qw(waiting pending overdue transfers);    ## no critic (Variables::ProhibitPackageVars)
our @STORMS = qw(harbour lamps transit);                ## no critic (Variables::ProhibitPackageVars)

# The problem behind each storm, as a task page.
my %STORM_PAGE = (harbour => 'waiting', lamps => 'overdue', transit => 'transfers');

=head1 FUNCTIONS

=head2 catalog

Returns C<[ { id, kind, cost =E<gt> { light, bricks, cargo, sparks } } ]> in display order.

=cut

sub catalog {
    my ($class) = @_;
    return [map { {id => $_, kind => $BUILDINGS{$_}{kind}, cost => $class->cost($_)} } @BUILD_ORDER];
}

=head2 cost( $id )

Cost of a building as C<{ light, bricks, cargo, sparks }>, or undef if unknown.

=cut

sub cost {
    my ($class, $id) = @_;
    my $def = $BUILDINGS{$id // q{}} or return;
    my %cost;
    @cost{@RESOURCES} = @{$def->{cost}};
    return \%cost;
}

=head2 kind( $id )

C<''> for a building any team may start, C<shared>, C<rare>, or undef if unknown.

=cut

sub kind {
    my ($class, $id) = @_;
    my $def = $BUILDINGS{$id // q{}} or return;
    return $def->{kind};
}

=head2 rare_for_week( $wins )

The rare building a storm held back gives: they take turns.

=cut

sub rare_for_week {
    my ($class, $wins) = @_;
    return $RARE[($wins // 0) % @RARE];
}

=head2 open_plots( lamp_street =E<gt> 0|1, city_level =E<gt> $n )

Plots a branch can build on: three, one more for the lamp street and one more
for every town hall level.

=cut

sub open_plots {
    my ($class, %args) = @_;
    return min(SLOTS, OPEN_PLOTS + ($args{lamp_street} ? 1 : 0) + max(0, ($args{city_level} // 1) - 1));
}

=head2 largest( \%stock )

The common resource (light, bricks or cargo) the team has most of. Ties go to
the first in that order.

=cut

sub largest {
    my ($class, $stock) = @_;
    my $best = $COMMON[0];
    for my $r (@COMMON) { $best = $r if ($stock->{$r} // 0) > ($stock->{$best} // 0) }
    return $best;
}

=head2 income_level( $count, $usual, $k )

Converts a day's count into resources, relative to the branch's own usual
day: a usual day gives 10, the best day 15. Fewer than C<$k> events give the
flat minimum, so a small branch is never compared by its numbers.

=cut

my %MINIMUM = (light => 6, bricks => 6, cargo => 4);

sub income_level {
    my ($class, $count, $usual, $k) = @_;
    return          if ($count // 0) < $k;
    $usual = $count if !$usual || $usual < 1;
    return min(BEST_DAY, int(USUAL_DAY * $count / $usual + 0.5));
}

=head2 income( \%counts, \%usual, $k )

Counts and usual days per resource (light, bricks, cargo) to
C<{ light, bricks, cargo, sparks =E<gt> 0, small =E<gt> 0|1 }>. When the
branch had fewer than C<$k> events of every kind, all three get the minimum.

=cut

sub income {
    my ($class, $counts, $usual, $k) = @_;

    my %level = map   { $_ => scalar $class->income_level($counts->{$_}, $usual->{$_}, $k) } @COMMON;
    my $small = !grep {defined} values %level;
    return {(map { $_ => $level{$_} // ($small ? $MINIMUM{$_} : 0) } @COMMON), sparks => 0, small => $small ? 1 : 0};
}

=head2 median( @values )

=cut

sub median {
    my ($class, @values) = @_;
    my @v = sort { $a <=> $b } grep { defined && $_ > 0 } @values;
    return 0 if !@v;
    my $mid = int(@v / 2);
    return @v % 2 ? $v[$mid] : ($v[$mid - 1] + $v[$mid]) / 2;
}

=head2 tasks( \%problems, $k )

Today's tasks of a branch from its problems (C<{ waiting, pending, overdue,
transfers }>): the three largest, each at least C<$k>. Returns
C<[ { page, start, need } ]>, where C<need> is how many real fixes complete
the task.

=cut

sub tasks {
    my ($class, $problems, $k) = @_;

    my @ranked = sort { $problems->{$b} <=> $problems->{$a} || _page_order($a) <=> _page_order($b) }
        grep { ($problems->{$_} // 0) >= $k } @PAGES;
    splice @ranked, 3 if @ranked > 3;

    return [map { {page => $_, start => $problems->{$_}, need => $class->task_need($_, $problems->{$_}, $k)} } @ranked];
}

=head2 task_need( $page, $start, $k )

Overdues: bring back C<$k> items. Holds to pull: empty the list. Others: halve.

=cut

sub task_need {
    my ($class, $page, $start, $k) = @_;
    return min($start, $k) if $page eq 'overdue';
    return $start          if $page eq 'pending';
    return ceil($start / 2);
}

sub _page_order {
    my ($page) = @_;
    my %order = map { $PAGES[$_] => $_ } 0 .. $#PAGES;
    return $order{$page};
}

=head2 quarter( $ratio )

Rounds down to 0, 0.25, 0.5, 0.75 or 1, so no small count shows through a
progress bar.

=cut

sub quarter {
    my ($class, $ratio) = @_;
    $ratio = 0 if !$ratio || $ratio < 0;
    $ratio = 1 if $ratio > 1;
    return floor($ratio * 4) / 4;
}

=head2 storm_page( $kind )

The task page whose problem the storm is about.

=cut

sub storm_page {
    my ($class, $kind) = @_;
    return $STORM_PAGE{$kind};
}

=head2 storm_forecast( \%now, \%usual, $k )

Storm kinds, the biggest problem first. A problem is measured against its own
usual size (the median of the last weeks), so a library is never compared with
another one. Kinds whose whole-library value is below C<$k> are left out.

=cut

sub storm_forecast {
    my ($class, $now, $usual, $k) = @_;

    my %ratio;
    for my $kind (@STORMS) {
        my $value = $now->{$kind} // 0;
        next if $value < $k;
        my $base = $usual->{$kind} || $value;
        $ratio{$kind} = $value / $base;
    }
    my %order = map { $STORMS[$_] => $_ } 0 .. $#STORMS;
    return [sort { $ratio{$b} <=> $ratio{$a} || $order{$a} <=> $order{$b} } keys %ratio];
}

=head2 storm_need( $kind, $start, $piers )

Fixes the storm needs: half of the problem, 5% less per pier for the harbour
storm (at most 20% less).

=cut

sub storm_need {
    my ($class, $kind, $start, $piers) = @_;
    my $cut = 0.5 - ($kind eq 'harbour' ? min(0.2, 0.05 * ($piers // 0)) : 0);
    return max(1, ceil($start * $cut));
}

=head2 storm_progress( $fixes, $need, $dam )

In quarters. The dam (0..100) lowers what the storm needs by at most 20%.

=cut

sub storm_progress {
    my ($class, $fixes, $need, $dam) = @_;
    my $needed = $need * (1 - 0.2 * min(1, ($dam // 0) / 100));
    return 1 if $needed <= 0;
    return $class->quarter($fixes / $needed);
}

=head2 storm_outcome( $progress )

C<won>, C<partial> or C<passed>. A storm never takes anything away.

=cut

sub storm_outcome {
    my ($class, $progress) = @_;
    return 'won'     if $progress >= 1;
    return 'partial' if $progress >= 0.5;
    return 'passed';
}

=head2 shares( \%fixes, $k )

Each branch's part of the work against the storm, in whole percent, for the
coloured bar. A branch with fewer than C<$k> fixes shows as 0, so a small
count cannot be read from the bar.

=cut

sub shares {
    my ($class, $fixes, $k) = @_;
    my %shown = map { $_ => $fixes->{$_} } grep { $fixes->{$_} >= $k } keys %{$fixes};
    my $total = sum0(values %shown) or return {};
    return {map { $_ => int(100 * $shown{$_} / $total + 0.5) } keys %shown};
}

1;
