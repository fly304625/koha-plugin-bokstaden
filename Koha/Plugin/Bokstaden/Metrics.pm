package Koha::Plugin::Bokstaden::Metrics;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Metrics - read-only aggregate queries against Koha

=head1 DESCRIPTION

Each method returns counts per branch code and nothing else: no patron,
staff, item or title identifiers ever leave these queries. All values are
bound with placeholders; dates are passed in as C<YYYY-MM-DD HH:MM:SS>
strings computed by the caller, so tests control the clock.

=head1 METHODS

=head2 new( dbh =E<gt> $dbh )

=cut

sub new {
    my ($class, %args) = @_;
    die "dbh is required\n" unless $args{dbh};
    return bless {dbh => $args{dbh}}, $class;
}

=head2 branches

Returns an arrayref of C<{ code, name }> ordered by name.

=cut

sub branches {
    my ($self) = @_;

    my $rows = $self->{dbh}->selectall_arrayref(
        'SELECT branchcode, branchname FROM branches ORDER BY branchname, branchcode',
        {Slice => {}},
    );

    return [map { {code => $_->{branchcode}, name => $_->{branchname}} } @{$rows}];
}

=head2 activity( from =E<gt> $from, to =E<gt> $to )

Circulation events per branch and type in C<[from, to)>.
Returns C<{ $branch =E<gt> { issue =E<gt> n, renew =E<gt> n, return =E<gt> n, localuse =E<gt> n } }>.

=cut

sub activity {
    my ($self, %args) = @_;

    my $rows = $self->{dbh}->selectall_arrayref(
        q{SELECT branch, type, COUNT(*) AS n
            FROM statistics
           WHERE datetime >= ? AND datetime < ?
             AND type IN ('issue', 'renew', 'return', 'localuse')
           GROUP BY branch, type}, {Slice => {}}, $args{from}, $args{to},
    );

    my %result;
    for my $row (@{$rows}) {
        next unless defined $row->{branch};
        $result{$row->{branch}}{$row->{type}} = 0 + $row->{n};
    }
    return \%result;
}

=head2 holds_waiting( older_than =E<gt> $timestamp )

Holds waiting on the shelf per pickup branch, and how many of them have been
waiting since before C<older_than>.
Returns C<{ $branch =E<gt> { waiting =E<gt> n, old =E<gt> n } }>.

=cut

sub holds_waiting {
    my ($self, %args) = @_;

    my $rows = $self->{dbh}->selectall_arrayref(
        q{SELECT branchcode,
                 COUNT(*) AS waiting,
                 SUM(CASE WHEN waitingdate < ? THEN 1 ELSE 0 END) AS old
            FROM reserves
           WHERE found = 'W'
           GROUP BY branchcode}, {Slice => {}}, $args{older_than},
    );

    return {map { $_->{branchcode} => {waiting => 0 + $_->{waiting}, old => 0 + ($_->{old} // 0)} }
            grep { defined $_->{branchcode} } @{$rows}};
}

=head2 overdues( now =E<gt> $timestamp )

Overdue checkouts per checkout branch.
Returns C<{ $branch =E<gt> n }>.

=cut

sub overdues {
    my ($self, %args) = @_;

    my $rows = $self->{dbh}->selectall_arrayref(
        q{SELECT branchcode, COUNT(*) AS n
            FROM issues
           WHERE date_due < ?
           GROUP BY branchcode}, {Slice => {}}, $args{now},
    );

    return {map { $_->{branchcode} => 0 + $_->{n} } grep { defined $_->{branchcode} } @{$rows}};
}

1;
