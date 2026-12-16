package Koha::Plugin::Bokstaden::Privacy;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use Exporter qw(import);
our @EXPORT_OK = qw(suppress_count light_level);

=head1 NAME

Koha::Plugin::Bokstaden::Privacy - small-number suppression and coarse levels

=head1 DESCRIPTION

Every number that leaves the server goes through this module. Raw values
stay on the server; quests are evaluated before suppression.

=head1 FUNCTIONS

=head2 suppress_count( $count, $k )

Returns C<{ value =E<gt> $count }> when the count is 0 or at least C<$k>,
otherwise C<{ value =E<gt> undef, below =E<gt> $k }>. Zero is safe to show:
it reveals nothing about any person.

=cut

sub suppress_count {
    my ($count, $k) = @_;

    die "k must be a positive integer\n" unless defined $k && $k =~ /\A[1-9][0-9]*\z/;
    $count //= 0;
    die "count must be a non-negative integer\n" unless $count =~ /\A[0-9]+\z/;

    return $count == 0 || $count >= $k ? {value => 0 + $count} : {value => undef, below => 0 + $k};
}

=head2 light_level( $value, $max, $k )

Maps a raw count to one of five levels (0, 0.25, 0.5, 0.75, 1) relative to
C<$max>. Any positive count below C<$k> is shown as the lowest non-zero level,
so tiny branches cannot be told apart by brightness.

=cut

sub light_level {
    my ($value, $max, $k) = @_;

    return 0    if !$value || !$max;
    return 0.25 if $value < $k;

    my $ratio = $value / $max;
    $ratio = 1 if $ratio > 1;

    my $level = int($ratio * 4 + 0.5) / 4;
    return $level < 0.25 ? 0.25 : $level;
}

1;
