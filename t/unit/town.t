#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Team coins, decorations and thanks against an in-memory SQLite database.

use Modern::Perl;
use Test::More;
use Test::Exception;
use DBI;

BEGIN {
    eval { require DBD::SQLite; 1 } or plan skip_all => 'DBD::SQLite not installed';
}

use Koha::Plugin::Bokstaden::Town;

my $dbh = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});
$dbh->do($_)
    for (
    'CREATE TABLE t_quest_state (quest_id TEXT, branchcode TEXT, completed_on TEXT, coins INT,
        PRIMARY KEY (quest_id, branchcode, completed_on))',
    'CREATE TABLE t_wallet (branchcode TEXT PRIMARY KEY, earned INT NOT NULL DEFAULT 0, spent INT NOT NULL DEFAULT 0)',
    'CREATE TABLE t_decor (branchcode TEXT, slot INT, item TEXT, built_on TEXT, PRIMARY KEY (branchcode, slot))',
    'CREATE TABLE t_thanks (day TEXT, branchcode TEXT, n INT, PRIMARY KEY (day, branchcode))',
    'CREATE TABLE t_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, happened_at TEXT, staff_id INT, action TEXT, details TEXT)',
    );

my $town = Koha::Plugin::Bokstaden::Town->new(dbh => $dbh, table => sub { 't_' . shift });

sub quest { my ($id, $status, $coins) = @_; return {id => $id, status => $status, reward => {coins => $coins}} }

subtest 'catalogue' => sub {
    is_deeply(
        Koha::Plugin::Bokstaden::Town->catalog,
        [
            {id => 'bench',    cost => 20},
            {id => 'flowers',  cost => 30},
            {id => 'fountain', cost => 60},
            {id => 'gazebo',   cost => 90},
            {id => 'statue',   cost => 120},
        ],
        'items and costs in display order'
    );
    is(Koha::Plugin::Bokstaden::Town->SLOTS, 6, 'six plots');
    throws_ok { Koha::Plugin::Bokstaden::Town->new(dbh => $dbh) } qr/table is required/, 'table required';
};

subtest 'coins are earned once per quest, branch and day' => sub {
    my $quests = {CPL => [quest('a', 'done', 50), quest('b', 'open', 30), quest('c', 'done', 10)], MPL => []};
    is($town->record_quests('2026-12-16', $quests), 2, 'two completions');
    is($town->record_quests('2026-12-16', $quests), 0, 'repeated call adds nothing');
    is_deeply($town->balances, {CPL => 60}, 'balance');
    is($town->record_quests('2026-12-17', {CPL => [quest('a', 'done', 50)]}), 1, 'next day counts again');
    is_deeply($town->balances, {CPL => 110}, 'balance grows');
};

subtest 'building' => sub {
    my %args = (branch => 'CPL', day => '2026-12-17');
    is_deeply($town->build(%args, slot => 0,  item => 'castle'),   {error => 'item'},         'unknown item');
    is_deeply($town->build(%args, slot => 6,  item => 'bench'),    {error => 'slot'},         'slot out of range');
    is_deeply($town->build(%args, slot => -1, item => 'bench'),    {error => 'slot'},         'negative slot');
    is_deeply($town->build(%args, slot => 0,  item => 'statue'),   {error => 'coins'},        'too expensive');
    is_deeply($town->build(%args, slot => 0,  item => 'fountain'), {ok    => 1, coins => 50}, 'built and paid');
    is_deeply($town->build(%args, slot => 0,  item => 'bench'),    {error => 'taken'},        'plot taken');
    is_deeply(
        $town->build(branch => 'MPL', day => '2026-12-17', slot => 0, item => 'bench'),
        {error => 'coins'},
        'branch without wallet cannot build'
    );
    is_deeply($town->build(%args, slot => 3, item => 'flowers'), {ok => 1, coins => 20}, 'second decoration');
    is_deeply(
        $town->decorations,
        {CPL => [{slot => 0, item => 'fountain'}, {slot => 3, item => 'flowers'}]},
        'decorations by slot'
    );

    ok($town->remove(branch  => 'CPL', slot => 3), 'removed');
    ok(!$town->remove(branch => 'CPL', slot => 3), 'nothing left to remove');
    is_deeply($town->balances, {CPL => 20}, 'no refund');

    my $audit = $dbh->selectall_arrayref('SELECT staff_id, action, details FROM t_audit ORDER BY id');
    is_deeply(
        $audit,
        [
            [undef, 'decor.build',  'CPL 0 fountain'],
            [undef, 'decor.build',  'CPL 3 flowers'],
            [undef, 'decor.remove', 'CPL 3']
        ],
        'audit trail without staff identifiers'
    );
};

subtest 'thanks' => sub {
    ok($town->thank(to => 'MPL', day => '2026-12-16'), 'first thanks');
    ok($town->thank(to => 'MPL', day => '2026-12-16'), 'second thanks');
    ok($town->thank(to => 'MPL', day => '2026-12-17'), 'next day');
    ok($town->thank(to => 'CPL', day => '2026-12-10'), 'old thanks');
    is_deeply($town->thanks_since('2026-12-11'), {MPL => 3}, 'thanks since a day');

    $dbh->do(q{UPDATE t_thanks SET n = 50 WHERE branchcode = 'MPL' AND day = '2026-12-17'});
    ok(!$town->thank(to => 'MPL', day => '2026-12-17'), 'daily limit');
};

done_testing;
