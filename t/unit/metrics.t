#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Exercises the metric SQL against an in-memory SQLite database with the
# relevant subset of Koha's columns. The real schema is covered by
# t/db_dependent/metrics.t inside koha-testing-docker.

use Modern::Perl;
use Test::More;

BEGIN {
    eval { require DBD::SQLite; 1 } or plan skip_all => 'DBD::SQLite not installed';
}

use DBI;
use Koha::Plugin::Bokstaden::Metrics;

my $dbh = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1});
$dbh->do($_)
    for (
    'CREATE TABLE branches (branchcode TEXT PRIMARY KEY, branchname TEXT)',
    'CREATE TABLE statistics (datetime TEXT, branch TEXT, type TEXT, borrowernumber INT)',
    'CREATE TABLE reserves (branchcode TEXT, found TEXT, waitingdate TEXT, borrowernumber INT)',
    'CREATE TABLE issues (branchcode TEXT, date_due TEXT, borrowernumber INT)',
    );

$dbh->do(q{INSERT INTO branches VALUES ('MPL', 'Midway'), ('CPL', 'Centerville')});
$dbh->do(
    q{INSERT INTO statistics VALUES
      ('2026-06-16 09:00:00', 'CPL', 'issue',    1),
      ('2026-06-16 10:00:00', 'CPL', 'issue',    2),
      ('2026-06-16 11:00:00', 'CPL', 'return',   3),
      ('2026-06-16 11:30:00', 'CPL', 'payment',  4),
      ('2026-06-15 23:59:59', 'CPL', 'issue',    5),
      ('2026-06-16 12:00:00', NULL,  'issue',    6)}
);
$dbh->do(
    q{INSERT INTO reserves VALUES
      ('CPL', 'W', '2026-06-01', 1),
      ('CPL', 'W', '2026-06-15', 2),
      ('CPL', NULL, NULL, 3),
      ('MPL', 'T', NULL, 4)}
);
$dbh->do(
    q{INSERT INTO issues VALUES
      ('CPL', '2026-06-01 23:59:00', 1),
      ('CPL', '2026-07-01 23:59:00', 2),
      ('MPL', '2026-05-01 23:59:00', 3)}
);

my $m = Koha::Plugin::Bokstaden::Metrics->new(dbh => $dbh);

is_deeply(
    $m->branches,
    [{code => 'CPL', name => 'Centerville'}, {code => 'MPL', name => 'Midway'}],
    'branches ordered by name'
);

is_deeply(
    $m->activity(from => '2026-06-16 00:00:00', to => '2026-06-17 00:00:00'),
    {CPL => {issue => 2, return => 1}},
    'only circulation types inside the window, NULL branch skipped'
);

is_deeply(
    $m->holds_waiting(older_than => '2026-06-11 00:00:00'),
    {CPL => {waiting => 2, old => 1}},
    'waiting holds and old ones'
);

is_deeply($m->overdues(now => '2026-06-16 12:00:00'), {CPL => 1, MPL => 1}, 'overdues per branch');

subtest 'no identifiers leak from any metric' => sub {
    my @all = (
        $m->activity(from => '2026-01-01 00:00:00', to => '2027-01-01 00:00:00'),
        $m->holds_waiting(older_than => '2026-06-11 00:00:00'),
        $m->overdues(now => '2026-06-16 12:00:00'),
    );
    my $dump = join q{,}, map { _flatten($_) } @all;
    unlike($dump, qr/borrowernumber/, 'no borrowernumber keys');
};

sub _flatten {
    my ($data) = @_;
    return $data unless ref $data eq 'HASH';
    my @parts = map { ($_, _flatten($data->{$_})) } sort keys %{$data};
    return join q{,}, @parts;
}

done_testing;
