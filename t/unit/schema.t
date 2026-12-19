#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Table renames from the 0.0.1 previews and from the earlier class name, and dropping tables, against an
# in-memory SQLite database. Koha's plugin base class is stubbed: only the
# table code of the main class is exercised.

use Modern::Perl;
use Test::More;
use Test::Exception;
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
is($plugin->rename_preview_tables($dbh, $table),                           0, 'second run changes nothing');

is_deeply(
    [$plugin->table_names],
    [qw(daily town audit thanks stock plot helper task storm season thanks_key thanks_mark screen player)],
    'every table, personal-mode table included'
);

subtest '0.0.3 decorations and coins move into the game' => sub {
    my $db = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});
    my $t  = sub { 't_' . shift };
    $db->do($_)
        for (
        'CREATE TABLE t_decor (branchcode TEXT, slot INT, item TEXT, built_on TEXT)',
        'CREATE TABLE t_wallet (branchcode TEXT, earned INT, spent INT)',
        'CREATE TABLE t_quest_state (quest_id TEXT)',
        q{INSERT INTO t_decor VALUES ('CPL', 0, 'bench', '2026-12-10'), ('CPL', 2, 'statue', '2026-12-11')},
        q{INSERT INTO t_wallet VALUES ('CPL', 130, 20), ('MPL', 5, 0)},
        );
    $db->do(
        'CREATE TABLE t_plot (branchcode TEXT, slot INT, state TEXT, item TEXT, since TEXT, PRIMARY KEY (branchcode, slot))'
    );
    $db->do('CREATE TABLE t_stock (branchcode TEXT PRIMARY KEY, sparks INT)');

    $plugin->migrate_decorations($db, $t);
    is_deeply(
        $db->selectall_arrayref('SELECT branchcode, slot, state, item FROM t_plot ORDER BY slot'),
        [['CPL', 0, 'built', 'garden'], ['CPL', 2, 'built', 'statue']],
        'decorations became buildings'
    );
    is_deeply(
        $db->selectall_arrayref('SELECT branchcode, sparks FROM t_stock ORDER BY branchcode'),
        [['CPL', 11], ['MPL', 0]],
        'ten coins make a spark'
    );
    is_deeply(tables($db), [qw(t_plot t_stock)], 'old tables dropped');
    $plugin->migrate_decorations($db, $t);
    is($db->selectrow_array('SELECT COUNT(*) FROM t_plot'), 2, 'a second run changes nothing');
};

subtest '0.0.5 forgets the session marks unless the library chose them' => sub {
    my $db   = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});
    my $t    = sub { 't_' . shift };
    my $fill = sub {
        $db->do($_)
            for (
            'CREATE TABLE IF NOT EXISTS t_thanks_key (day TEXT, k TEXT)',
            'CREATE TABLE IF NOT EXISTS t_thanks_mark (day TEXT, mark TEXT)',
            q{INSERT INTO t_thanks_key VALUES ('2026-12-16', 'aa')},
            q{INSERT INTO t_thanks_mark VALUES ('2026-12-16', 'v1.hmac-sha256:00')},
            );
    };
    my $count = sub {
        $db->selectrow_array('SELECT COUNT(*) FROM t_thanks_key')
            + $db->selectrow_array('SELECT COUNT(*) FROM t_thanks_mark');
    };

    my $mode;
    no warnings qw(redefine once);    ## no critic (TestingAndDebugging::ProhibitNoWarnings)
    local *Koha::Plugin::Bokstaden::retrieve_data = sub { return $mode };

    $fill->();
    $plugin->forget_thanks_marks($db, $t);
    is($count->(), 0, 'nothing chosen: per branch only, marks deleted');

    $mode = 'session';
    $fill->();
    $plugin->forget_thanks_marks($db, $t);
    is($count->(), 2, 'session mode chosen: marks kept');

    my $empty = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});
    $mode = undef;
    lives_ok { $plugin->forget_thanks_marks($empty, $t) } 'no tables yet: nothing to do';
};

subtest '0.0.7 takes over an install under the earlier class name' => sub {
    my $db = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});
    my $t  = sub { 'koha_plugin_bokstaden_' . shift };
    $db->do($_)
        for (
        'CREATE TABLE plugin_data (plugin_class TEXT, plugin_key TEXT, plugin_value TEXT)',
        q{INSERT INTO plugin_data VALUES ('Koha::Plugin::Com::Example::Bokstaden', 'default_theme', 'winter'),
            ('Koha::Plugin::Com::Example::Bokstaden', 'k_threshold', '7'),
            ('Koha::Plugin::Com::Example::Bokstaden', '__ENABLED__', '1'),
            ('Koha::Plugin::Com::Example::Bokstaden', '__INSTALLED_VERSION__', '0.0.6'),
            ('Koha::Plugin::Com::Other::Unrelated', 'x', '1'),
            ('Koha::Plugin::Com::Foreign::Bokstaden', '__ENABLED__', '1'),
            ('Koha::Plugin::Com::Foreign::Bokstaden', '__INSTALLED_VERSION__', '2.1.0'),
            ('Koha::Plugin::Com::Foreign::Bokstaden', 'colour', 'red')},
        'CREATE TABLE koha_plugin_com_foreign_bokstaden_daily (x INT)',
        'CREATE TABLE koha_plugin_com_example_bokstaden_daily (day TEXT, value INT)',
        q{INSERT INTO koha_plugin_com_example_bokstaden_daily VALUES ('2026-12-16', 9)},
        'CREATE TABLE koha_plugin_com_example_bokstaden_stock (branchcode TEXT)',
        'CREATE TABLE koha_plugin_bokstaden_stock (branchcode TEXT)',
        );

    my %stored = (k_threshold => '5');
    no warnings qw(redefine once);    ## no critic (TestingAndDebugging::ProhibitNoWarnings)
    local *Koha::Plugin::Bokstaden::retrieve_data = sub { return $stored{$_[1]} };
    local *Koha::Plugin::Bokstaden::store_data    = sub { %stored = (%stored, %{$_[1]}); return };

    is($plugin->adopt_earlier_install($db, $t),                               1, 'one table renamed');
    is($db->selectrow_array('SELECT value FROM koha_plugin_bokstaden_daily'), 9, 'data kept');
    ok(scalar(grep { $_ eq 'koha_plugin_com_example_bokstaden_stock' } @{tables($db)}),
        'an existing new table is never overwritten');
    is_deeply(
        \%stored,
        {k_threshold => '5', default_theme => 'winter'},
        'settings copied, own settings and Koha keys untouched'
    );
    is(
        $db->selectrow_array(
            q{SELECT plugin_value FROM plugin_data WHERE plugin_class = 'Koha::Plugin::Com::Example::Bokstaden' AND plugin_key = '__ENABLED__'}
        ),
        '0',
        'the earlier install is disabled'
    );
    is(
        $db->selectrow_array(
            q{SELECT plugin_value FROM plugin_data WHERE plugin_class = 'Koha::Plugin::Com::Foreign::Bokstaden' AND plugin_key = '__ENABLED__'}
        ),
        '1',
        'another plugin with the same last name stays enabled'
    );
    ok(scalar(grep { $_ eq 'koha_plugin_com_foreign_bokstaden_daily' } @{tables($db)}), 'and keeps its tables');
    is($plugin->adopt_earlier_install($db, $t), 0, 'second run renames nothing');

    my $fresh = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});
    $fresh->do('CREATE TABLE plugin_data (plugin_class TEXT, plugin_key TEXT, plugin_value TEXT)');
    is($plugin->adopt_earlier_install($fresh, $t), 0, 'nothing earlier: nothing to do');
};

$dbh->do("CREATE TABLE koha_plugin_bokstaden_$_ (x INT)") for qw(wallet decor thanks stock);
$plugin->drop_tables($dbh, $table);
is_deeply(tables($dbh), [], 'drop_tables removes current and preview tables');

done_testing;
