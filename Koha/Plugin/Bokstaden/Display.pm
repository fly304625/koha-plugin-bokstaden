package Koha::Plugin::Bokstaden::Display;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use List::Util qw(min);
use POSIX      qw(ceil floor);

=head1 NAME

Koha::Plugin::Bokstaden::Display - what a lobby screen may see of the town

=head1 DESCRIPTION

A lobby screen shows a picture and no numbers. L</picture> builds its answer
from an allow list: from the town that the staff see it takes only what is
drawn (how many windows are lit, boats in the harbour, dark street lamps,
thanks lanterns, the buildings, the storm) and turns counts into those
drawn quantities. Counts, tasks, resources and anything about the viewer are
never copied.

The drawn quantities follow the staff town's rules, so that both show the
same picture; C<t/unit/display.t> checks that the numbers below match
C<frontend/src/townModel.ts>.

=cut

use constant {
    SCHEMA_VERSION         => 1,
    HOLDS_PER_CARRIER      => 5,
    MAX_CARRIERS           => 6,
    LAMPS                  => 5,
    OVERDUES_PER_DARK_LAMP => 10,
    MAX_LANTERNS           => 12,
};

=head1 FUNCTIONS

=head2 respond( %args )

The whole answer of C<GET /display>, as C<( $status, \%body )>.

    respond(
        enabled => $config->get('display_mode'),
        token   => $token_from_header,
        screens => $screens,           # Koha::Plugin::Bokstaden::Screens
        world   => sub { ... },        # the staff town, built or cached
        refresh => $seconds,
        theme   => $default_theme,
    );

Display mode switched off, a missing or malformed token, and a token of no
screen all get the same C<404>, so a caller learns nothing about which it
was. The town is only built once the token is known.

=cut

sub respond {
    my (%args) = @_;

    my @not_found = (404, {error => 'not_found'});
    return @not_found if !$args{enabled};

    my $screen = $args{screens}->find_by_token($args{token}) or return @not_found;
    $args{screens}->seen($screen);

    return (200, picture($args{world}->(), $screen, refresh => $args{refresh}, theme => $args{theme}));
}

=head2 picture( $world, $screen, refresh =E<gt> $seconds, theme =E<gt> $default )

=cut

sub picture {
    my ($world, $screen, %opts) = @_;

    my $storm = $world->{storm} // {};
    return {
        schema_version  => SCHEMA_VERSION,
        generated_at    => $world->{generated_at},
        refresh_seconds => 0 + $opts{refresh},
        screen          => {
            branch => $screen->{branchcode},
            theme  => $screen->{theme} // $opts{theme},
            rotate => $screen->{rotate} ? 1 : 0,
            names  => $screen->{names}  ? 1 : 0,
        },
        day       => 0 + ($world->{day} // 0),
        storm     => {kind => $storm->{kind}, progress => 0 + ($storm->{progress} // 0)},
        districts => [map { district($_) } @{$world->{districts} // []}],
    };
}

=head2 district( $district )

One district of the staff town, as drawn.

=cut

sub district {
    my ($d) = @_;

    my ($boats, $rusty, $mist) = harbour($d->{holds}{waiting}, $d->{rust});
    return {
        code       => q{} . $d->{code},
        name       => q{} . $d->{name},
        light      => 0 + $d->{light},
        boats      => $boats,
        rusty      => $rusty,
        mist       => $mist,
        dark_lamps => dark_lamps($d->{overdues}),
        lanterns   => lanterns($d->{thanks}),
        decor      => [map { _decoration($_) } @{$d->{plots} // []}],
    };
}

=head2 harbour( $waiting, $rust )

Boats for holds waiting (a suppressed count), how many of them are rusty,
and whether there is mist: some holds, too few to show a boat.

=cut

sub harbour {
    my ($waiting, $rust) = @_;

    my $value = $waiting->{value};
    return (0, 0, 1) if !defined $value;
    my $boats = min(MAX_CARRIERS, floor($value / HOLDS_PER_CARRIER));
    my $share = min(1,            $rust // 0);
    return ($boats, floor($share * $boats + 0.5), ($boats == 0 && $value > 0) ? 1 : 0);
}

=head2 dark_lamps( $overdues )

Dark street lamps for overdue items. A suppressed count never darkens a lamp.

=cut

sub dark_lamps {
    my ($overdues) = @_;
    my $value = $overdues->{value};
    return 0 if !$value;
    return min(LAMPS, ceil($value / OVERDUES_PER_DARK_LAMP));
}

=head2 lanterns( $thanks )

Lanterns for the thanks of the last seven days.

=cut

sub lanterns {
    my ($thanks) = @_;
    return min(MAX_LANTERNS, floor($thanks // 0));
}

sub _decoration {
    my ($plot) = @_;
    my $state  = $plot->{state} // q{};
    my $slot   = 0 + $plot->{slot};
    return {slot => $slot, item => $plot->{item}} if $state eq 'built';
    return {slot => $slot, item => 'site'}        if $state eq 'site';
    return {slot => $slot, item => 'plot'}        if $state eq 'empty';
    return;
}

1;
