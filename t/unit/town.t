#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Thanks between branch teams against an in-memory SQLite database.
# Session ids contain letters that are not hex digits, so a random HMAC can never contain one by chance.

use Modern::Perl;
use Test::More;
use FindBin qw($Bin);
use lib "$Bin/../lib";

BEGIN {
    eval { require DBD::SQLite; 1 } or plan skip_all => 'DBD::SQLite not installed';
}

use Bokstaden::TestDb qw(sqlite_db table);
use Koha::Plugin::Bokstaden::Town;

my $dbh  = sqlite_db();
my $town = Koha::Plugin::Bokstaden::Town->new(dbh => $dbh, table => \&table, per_session => 1);
my $day  = '2026-12-16';

sub marks { return $dbh->selectall_arrayref('SELECT day, mark FROM t_thanks_mark ORDER BY day, mark') }

subtest 'one thanks per session, branch and day' => sub {
    is_deeply($town->thank(to => 'MPL', day => $day, session => 'sess-one'), {ok => 1}, 'thanked');
    is_deeply(
        $town->thank(to => 'MPL', day => $day, session => 'sess-one'),
        {error => 'again'},
        'not twice from one session'
    );
    is_deeply($town->thank(to => 'FPL', day => $day, session => 'sess-one'), {ok => 1}, 'another branch is fine');
    is_deeply($town->thank(to => 'MPL', day => $day, session => 'sess-two'), {ok => 1}, 'another session is fine');
    is_deeply($town->thanks_since($day), {MPL => 2, FPL => 1}, 'totals');
};

subtest 'nothing about the sender is stored' => sub {
    my $rows = marks();
    is(scalar @{$rows}, 3, 'one mark per session and branch');
    for my $row (@{$rows}) {
        like($row->[1], qr/\Av1\.hmac-sha256:[0-9a-f]{64}\z/, 'a tagged HMAC');
        unlike($row->[1], qr/sess-one|sess-two|MPL|FPL/, 'no session id or branch code in it');
    }
    my @columns = map { $_->[1] } @{$dbh->selectall_arrayref('PRAGMA table_info(t_thanks_mark)')};
    is_deeply(\@columns, [qw(day mark)], 'only the day and the mark');
};

subtest 'the key and marks are forgotten the next day' => sub {
    my $key = $dbh->selectrow_array('SELECT k FROM t_thanks_key WHERE day = ?', undef, $day);
    like($key, qr/\A[0-9a-f]{64}\z/, 'random key of the day');

    is_deeply(
        $town->thank(to => 'MPL', day => '2026-12-17', session => 'sess-one'),
        {ok => 1},
        'a new day, a new thanks'
    );
    is($dbh->selectrow_array('SELECT COUNT(*) FROM t_thanks_key WHERE day < ?', undef, '2026-12-17'),
        0, 'old key deleted');
    is_deeply([map { $_->[0] } @{marks()}], ['2026-12-17'], 'old marks deleted');
    isnt($dbh->selectrow_array('SELECT k FROM t_thanks_key'), $key, 'a different key');
};

subtest 'daily limit' => sub {
    my $limit = Koha::Plugin::Bokstaden::Town->THANKS_PER_DAY;
    $town->thank(to => 'BIG', day => $day) for 1 .. $limit;
    is_deeply($town->thank(to => 'BIG', day => $day), {error => 'limit'},
        'API clients without a session hit the limit');
    is_deeply($town->thank(to => 'BIG', day => $day, session => 'new'), {error => 'limit'}, 'so do sessions');
    is($dbh->selectrow_array('SELECT COUNT(*) FROM t_thanks_mark WHERE day = ?', undef, $day),
        0, 'a refused thanks leaves no mark');
    is($town->thanks_since($day)->{BIG}, $limit, 'capped');
};

subtest 'default: per branch only, no marks at all' => sub {
    $town->forget_all_marks;
    is(
        $dbh->selectrow_array('SELECT COUNT(*) FROM t_thanks_mark')
            + $dbh->selectrow_array('SELECT COUNT(*) FROM t_thanks_key'),
        0,
        'forget_all_marks empties both tables'
    );

    my $plain = Koha::Plugin::Bokstaden::Town->new(dbh => $dbh, table => \&table, per_day => 3);
    my $day2  = '2026-12-18';
    is_deeply($plain->thank(to => 'MPL', day => $day2, session => 'sess-one'), {ok => 1}, 'thanked');
    is_deeply(
        $plain->thank(to => 'MPL', day => $day2, session => 'sess-one'),
        {ok => 1},
        'the server does not track sessions'
    );
    is_deeply($plain->thank(to => 'MPL', day => $day2), {ok => 1}, 'third thanks');
    is_deeply(
        $plain->thank(to => 'MPL', day => $day2, session => 'sess-two'),
        {error => 'limit'},
        'the configured limit'
    );
    is(
        $dbh->selectrow_array('SELECT COUNT(*) FROM t_thanks_mark')
            + $dbh->selectrow_array('SELECT COUNT(*) FROM t_thanks_key'),
        0,
        'no mark and no key were stored'
    );
    is($plain->thanks_since($day2)->{MPL}, 3, 'counted per branch');
};

done_testing;
