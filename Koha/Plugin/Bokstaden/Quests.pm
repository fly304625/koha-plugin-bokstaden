package Koha::Plugin::Bokstaden::Quests;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Quests - built-in quests and their evaluation

=head1 DESCRIPTION

A quest selects a metric and a goal; it never contains SQL. Evaluation uses
raw values on the server and returns only a status and a coarse progress
ratio, so no small count is revealed through a quest.

=cut

my @BUILT_IN = (
    {
        id     => 'holds.waiting.long',
        metric => 'holds_waiting_old',
        goal   => {type  => 'at_most', value => 0},
        reward => {coins => 30},
    },
    {id => 'overdues.down', metric => 'overdues', goal => {type => 'at_most', value => 0}, reward => {coins => 50},},
    {
        id     => 'town.awake',
        metric => 'activity_total',
        goal   => {type  => 'at_least', value => 1},
        reward => {coins => 10},
    },
);

=head1 CLASS METHODS

=head2 built_in

Returns a deep copy of the built-in quest definitions.

=cut

sub built_in {
    my @copies = map { _clone($_) } @BUILT_IN;
    return \@copies;
}

sub _clone {
    my ($quest) = @_;
    return {%{$quest}, goal => {%{$quest->{goal}}}, reward => {%{$quest->{reward}}}};
}

=head2 evaluate( $quest, $raw_value )

Returns C<{ id, status =E<gt> 'done'|'open', progress =E<gt> 0..1, reward }>.
Progress is rounded to quarters.

=cut

sub evaluate {
    my ($class, $quest, $raw) = @_;

    $raw //= 0;
    my $goal = $quest->{goal};
    my ($done, $progress);

    if ($goal->{type} eq 'at_most') {
        $done     = $raw <= $goal->{value};
        $progress = $done ? 1 : 0;
    }
    elsif ($goal->{type} eq 'at_least') {
        $done     = $raw >= $goal->{value};
        $progress = $goal->{value} > 0 ? $raw / $goal->{value} : 1;
    }
    else {
        die "Unknown goal type '$goal->{type}'\n";
    }

    $progress = 1 if $progress > 1;
    $progress = int($progress * 4) / 4;

    return {
        id       => $quest->{id},
        status   => $done ? 'done' : 'open',
        progress => $progress,
        reward   => {%{$quest->{reward}}},
    };
}

1;
