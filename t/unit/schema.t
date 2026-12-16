#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Table renames from the 0.0.1 previews, against an in-memory SQLite database.

use Modern::Perl;
use Test::More;
use DBI;

BEGIN {
    eval { require DBD::SQLite; 1 } or plan skip_all => 'DBD::SQLite not installed';
}

use Koha::Plugin::Bokstaden::Schema;

my $class = 'Koha::Plugin::Bokstaden::Schema';
my $table = sub { 'koha_plugin_bokstaden_' . shift };

sub tables {
    my ($dbh) = @_;
    return [sort map { $_->[0] } @{$dbh->selectall_arrayref(q{SELECT name FROM sqlite_master WHERE type = 'table'})}];
}

my $dbh = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});

$dbh->do('CREATE TABLE koha_plugin_bokstaden_bokstaden_daily (day TEXT, value INT)');
$dbh->do(q{INSERT INTO koha_plugin_bokstaden_bokstaden_daily VALUES ('2026-12-15', 7)});
$dbh->do('CREATE TABLE koha_plugin_bokstaden_bokstaden_town (item TEXT)');
$dbh->do('CREATE TABLE koha_plugin_bokstaden_audit (id INT)');
$dbh->do('CREATE TABLE koha_plugin_bokstaden_bokstaden_audit (id INT)');

is($class->migrate(dbh => $dbh, table => $table), 2, 'two preview tables renamed');
is_deeply(
    tables($dbh),
    [qw(koha_plugin_bokstaden_audit koha_plugin_bokstaden_bokstaden_audit
        koha_plugin_bokstaden_daily koha_plugin_bokstaden_town)],
    'new names in place; an existing new table is never overwritten'
);
is($dbh->selectrow_array('SELECT value FROM koha_plugin_bokstaden_daily'), 7, 'data kept');
is($class->migrate(dbh => $dbh, table => $table),                                      0, 'second run changes nothing');

$class->uninstall(dbh => $dbh, table => $table);
is_deeply(tables($dbh), [], 'uninstall drops current and preview tables');

done_testing;
