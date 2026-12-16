package Koha::Plugin::Bokstaden::Retention;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Retention - deletes data older than the configured limits

=head1 CLASS METHODS

=head2 purge( dbh =E<gt> $dbh, table =E<gt> \&qualify, config =E<gt> $config )

Returns a hashref with the number of deleted rows per table.

=cut

sub purge {
    my ($class, %args) = @_;

    my ($dbh, $t, $config) = @args{qw(dbh table config)};
    my $daily_days = $config->get('retention_daily_days');
    my %deleted;

    $deleted{daily}
        = $dbh->do('DELETE FROM ' . $t->('daily') . ' WHERE day < CURDATE() - INTERVAL ? DAY', undef, $daily_days) + 0;

    $deleted{quest_state}
        = $dbh->do('DELETE FROM ' . $t->('quest_state') . ' WHERE completed_on < CURDATE() - INTERVAL ? DAY',
        undef, $daily_days) + 0;

    $deleted{thanks}
        = $dbh->do('DELETE FROM ' . $t->('thanks') . ' WHERE day < CURDATE() - INTERVAL ? DAY', undef, $daily_days) + 0;

    $deleted{audit}
        = $dbh->do('DELETE FROM ' . $t->('audit') . ' WHERE happened_at < NOW() - INTERVAL ? DAY', undef, $daily_days)
        + 0;

    return \%deleted;
}

1;
