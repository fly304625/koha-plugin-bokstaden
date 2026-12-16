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

=head2 holds_to_pull

Holds the holds queue asks each branch to pull from its shelves.
Returns C<{ $branch =E<gt> n }>.

=cut

sub holds_to_pull {
    my ($self) = @_;
    return $self->_per_branch(
        q{SELECT holdingbranch AS branchcode, COUNT(*) AS n
            FROM tmp_holdsqueue
           GROUP BY holdingbranch}
    );
}

=head2 in_transit

Items sent to each branch and not yet received.
Returns C<{ $branch =E<gt> n }>.

=cut

sub in_transit {
    my ($self) = @_;
    return $self->_per_branch(
        q{SELECT tobranch AS branchcode, COUNT(*) AS n
            FROM branchtransfers
           WHERE datesent IS NOT NULL AND datearrived IS NULL AND datecancelled IS NULL
           GROUP BY tobranch}
    );
}

=head2 fixes( from =E<gt> $from, to =E<gt> $to, waited_days =E<gt> $n )

Real fixes per branch in C<[from, to)>, the only things that move tasks and
storms forward:

=over

=item C<waiting>: holds a patron picked up after waiting at least C<$n> days
(a cancelled hold does not count);

=item C<overdue>: overdue items that came back (a changed due date does not count);

=item C<transfers>: transfers received.

=back

Returns C<{ $branch =E<gt> { waiting, overdue, transfers } }>.

=cut

sub fixes {
    my ($self, %args) = @_;

    my @range = @args{qw(from to)};
    my %result;
    my %sql = (
        waiting => [
            q{SELECT branchcode, COUNT(*) AS n
                FROM old_reserves
               WHERE found = 'F' AND timestamp >= ? AND timestamp < ?
                 AND waitingdate IS NOT NULL AND DATEDIFF(timestamp, waitingdate) >= ?
               GROUP BY branchcode}, @range, $args{waited_days},
        ],
        overdue => [
            q{SELECT branchcode, COUNT(*) AS n
                FROM old_issues
               WHERE returndate >= ? AND returndate < ? AND date_due < returndate
               GROUP BY branchcode}, @range,
        ],
        transfers => [
            q{SELECT tobranch AS branchcode, COUNT(*) AS n
                FROM branchtransfers
               WHERE datearrived >= ? AND datearrived < ?
               GROUP BY tobranch}, @range,
        ],
    );
    for my $page (sort keys %sql) {
        my ($query, @bind) = @{$sql{$page}};
        my $counts = $self->_per_branch($query, @bind);
        $result{$_}{$page} = $counts->{$_} for keys %{$counts};
    }
    return \%result;
}

=head2 earnings( from =E<gt> $from, to =E<gt> $to )

What a branch's day earns, per branch in C<[from, to)>:

=over

=item C<light>: checkouts (renewals are not checkouts; an item checked out and back in the same day does not count);

=item C<bricks>: check-ins (again without same-day out-and-back);

=item C<cargo>: holds patrons picked up.

=back

Returns C<{ $branch =E<gt> { light, bricks, cargo } }>.

=cut

sub earnings {
    my ($self, %args) = @_;

    my @range = @args{qw(from to)};
    my %result;
    my %sql = (
        light => q{SELECT s.branch AS branchcode, COUNT(*) AS n
                     FROM statistics s
                    WHERE s.type = 'issue' AND s.datetime >= ? AND s.datetime < ?
                      AND NOT EXISTS (
                          SELECT 1 FROM statistics r
                           WHERE r.type = 'return' AND r.itemnumber = s.itemnumber
                             AND r.datetime >= s.datetime AND DATE(r.datetime) = DATE(s.datetime))
                    GROUP BY s.branch},
        bricks => q{SELECT s.branch AS branchcode, COUNT(*) AS n
                      FROM statistics s
                     WHERE s.type = 'return' AND s.datetime >= ? AND s.datetime < ?
                       AND NOT EXISTS (
                           SELECT 1 FROM statistics i
                            WHERE i.type = 'issue' AND i.itemnumber = s.itemnumber
                              AND i.datetime <= s.datetime AND DATE(i.datetime) = DATE(s.datetime))
                     GROUP BY s.branch},
        cargo => q{SELECT branchcode, COUNT(*) AS n
                     FROM old_reserves
                    WHERE found = 'F' AND timestamp >= ? AND timestamp < ?
                    GROUP BY branchcode},
    );
    for my $resource (sort keys %sql) {
        my $counts = $self->_per_branch($sql{$resource}, @range);
        $result{$_}{$resource} = $counts->{$_} for keys %{$counts};
    }
    return \%result;
}

sub _per_branch {
    my ($self, $sql, @bind) = @_;
    my $rows = $self->{dbh}->selectall_arrayref($sql, {Slice => {}}, @bind);
    return {map { $_->{branchcode} => 0 + $_->{n} } grep { defined $_->{branchcode} } @{$rows}};
}

1;
