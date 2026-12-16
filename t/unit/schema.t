#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Table renames from the 0.0.1 previews and dropping tables, against an
# in-memory SQLite database. Koha's plugin base class is stubbed: only the
# table code of the main class is exercised.

use Modern::Perl;
use Test::More;
use DBI;

BEGIN {
    eval { require DBD::SQLite; 1 } or plan skip_all => 'DBD::SQLite not installed';

    package Koha::Plugins::Base;                ## no critic (Modules::ProhibitMultiplePackages)
    sub new { return bless {}, shift }
    $INC{'Koha/Plugins/Base.pm'} = __FILE__;    ## no critic (Variables::RequireLocalizedPunctuationVars)

    package C4::Context;                        ## no critic (Modules::ProhibitMultiplePackages)
    sub dbh {return}
    $INC{'C4/Context.pm'} = __FILE__;           ## no critic (Variables::RequireLocalizedPunctuationVars)
}

use Koha::Plugin::Bokstaden;

my $plugin = 'Koha::Plugin::Bokstaden';
my $table  = sub { 'koha_plugin_bokstaden_' . shift };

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

is($plugin->rename_preview_tables($dbh, $table), 2, 'two preview tables renamed');
is_deeply(
    tables($dbh),
    [qw(koha_plugin_bokstaden_audit koha_plugin_bokstaden_bokstaden_audit
        koha_plugin_bokstaden_daily koha_plugin_bokstaden_town)],
    'new names in place; an existing new table is never overwritten'
);
is($dbh->selectrow_array('SELECT value FROM koha_plugin_bokstaden_daily'), 7, 'data kept');
is($plugin->rename_preview_tables($dbh, $table),                                       0, 'second run changes nothing');

is_deeply(
    [$plugin->table_names],
    [qw(daily quest_state town audit wallet decor thanks player)],
    'every table, personal-mode table included'
);

$dbh->do("CREATE TABLE koha_plugin_bokstaden_$_ (x INT)") for qw(wallet decor thanks);
$plugin->drop_tables($dbh, $table);
is_deeply(tables($dbh), [], 'drop_tables removes current and preview tables');

done_testing;
