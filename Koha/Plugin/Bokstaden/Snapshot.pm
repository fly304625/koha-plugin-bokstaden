package Koha::Plugin::Bokstaden::Snapshot;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Snapshot - nightly per-branch aggregates

=head1 DESCRIPTION

Copies yesterday's circulation counts per branch and type into
C<bokstaden_daily>. Only counts are stored. Re-running the job for the same
day overwrites the same rows (idempotent).

=head1 CLASS METHODS

=head2 store_yesterday( dbh =E<gt> $dbh, table =E<gt> \&qualify )

=cut

sub store_yesterday {
    my ($class, %args) = @_;

    my $daily = $args{table}->('bokstaden_daily');

    return $args{dbh}->do(
        qq{INSERT INTO $daily (day, branchcode, metric, value)
           SELECT DATE(datetime), branch, type, COUNT(*)
             FROM statistics
            WHERE datetime >= CURDATE() - INTERVAL 1 DAY
              AND datetime <  CURDATE()
              AND branch IS NOT NULL
              AND type IN ('issue', 'renew', 'return', 'localuse')
            GROUP BY DATE(datetime), branch, type
           ON DUPLICATE KEY UPDATE value = VALUES(value)}
    );
}

1;
