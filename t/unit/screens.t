#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Lobby screens and their secret links, against an in-memory SQLite database.

use Modern::Perl;
use Test::More;
use FindBin qw($Bin);
use lib "$Bin/../lib";

BEGIN {
    eval { require DBD::SQLite; 1 } or plan skip_all => 'DBD::SQLite not installed';
}

use Bokstaden::TestDb qw(sqlite_db table);
use POSIX             qw(strftime);

use Koha::Plugin::Bokstaden::Crypto qw(token_digest);
use Koha::Plugin::Bokstaden::Screens;

my $class = 'Koha::Plugin::Bokstaden::Screens';
my $dbh   = sqlite_db();
my $time  = 1_766_000_000;
my $s     = $class->new(dbh => $dbh, table => \&table, now => sub {$time});
my %known = (branches => [qw(CPL MPL)], themes => [qw(city dunes deep sky)]);

my %lobby = (label => ' Lobby, central ', branchcode => 'CPL', theme => 'dunes', rotate => '1', names => '0');

subtest 'validate' => sub {
    my ($ok, $errors) = $class->validate(\%lobby, %known);
    is_deeply($errors, [], 'valid');
    is_deeply(
        $ok,
        {label => 'Lobby, central', branchcode => 'CPL', theme => 'dunes', rotate => 1, names => 0},
        'trimmed and typed'
    );

    ($ok) = $class->validate({%lobby, branchcode => q{}, theme => q{}}, %known);
    is($ok->{branchcode}, undef, 'empty branch: the whole town');
    is($ok->{theme},      undef, 'empty world: the library default');

    (undef, $errors)
        = $class->validate({label => "a\tb", branchcode => 'XXX', theme => 'dune', rotate => 'yes', names => q{}},
        %known);
    is_deeply($errors, [qw(label branchcode theme rotate names)], 'every bad field named');
    (undef, $errors) = $class->validate({%lobby, label => 'x' x 65}, %known);
    is_deeply($errors, ['label'], 'label too long');
    (undef, $errors) = $class->validate({%lobby, label => q{   }}, %known);
    is_deeply($errors, ['label'], 'blank label');
};

my ($settings) = $class->validate(\%lobby, %known);
my ($id, $token) = $s->add($settings);

subtest 'add keeps only the digest' => sub {
    ok($id, 'an id');
    like($token, qr/\A[A-Za-z0-9_-]{43}\z/, 'a 256-bit secret');
    my $row = $dbh->selectrow_hashref('SELECT * FROM t_screen WHERE id = ?', undef, $id);
    is($row->{token_digest}, token_digest($token), 'digest stored');
    my $dump = join q{|}, map { $_ // q{} } values %{$row};
    unlike($dump, qr/\Q$token\E/, 'the secret is stored nowhere in the row');
    is($row->{created_on}, strftime('%Y-%m-%d', localtime $time), 'created today');
    is_deeply($dbh->selectcol_arrayref('SELECT action FROM t_audit ORDER BY id'),
        ['screen_add'], 'audited, without who');
    is($dbh->selectrow_array('SELECT COUNT(*) FROM t_audit WHERE staff_id IS NOT NULL'), 0, 'no staff id');
};

subtest 'find_by_token' => sub {
    my $screen = $s->find_by_token($token);
    is($screen->{id},         $id,   'found');
    is($screen->{branchcode}, 'CPL', 'with its settings');
    ok(!exists $screen->{token_digest}, 'without the digest');
    is($s->find_by_token(undef),                undef, 'no token');
    is($s->find_by_token(q{}),                  undef, 'empty token');
    is($s->find_by_token('short'),              undef, 'malformed token');
    is($s->find_by_token($token . 'x'),         undef, 'too long');
    is($s->find_by_token('A' x 43),             undef, 'unknown token');
    is($s->find_by_token(token_digest($token)), undef, 'the digest itself is no key');
};

subtest 'update keeps the link' => sub {
    my ($new) = $class->validate({%lobby, label => 'Children', branchcode => q{}, rotate => 0}, %known);
    ok($s->update($id, $new), 'updated');
    my $screen = $s->find_by_token($token);
    is($screen->{label},      'Children', 'new label');
    is($screen->{branchcode}, undef,      'whole town');
    is($screen->{rotate},     0,          'still camera');
    ok(!$s->update(999, $new), 'no such screen');
};

subtest 'seen at most every ten minutes' => sub {
    my $screen = $s->find_by_token($token);
    is($s->seen($screen), 1, 'first time noted');
    $screen = $s->find_by_token($token);
    ok($screen->{last_seen}, 'last seen set');
    $time += 300;
    is($s->seen($screen), 0, 'five minutes later: not written again');
    $time += 400;
    is($s->seen($screen), 1, 'over ten minutes: noted again');
};

subtest 'a new link replaces the old one' => sub {
    my $fresh = $s->new_link($id);
    like($fresh, qr/\A[A-Za-z0-9_-]{43}\z/, 'new secret');
    is($s->find_by_token($token),       undef, 'the old link stops working');
    is($s->find_by_token($fresh)->{id}, $id,   'the new one works');
    is($s->new_link(999),               undef, 'no such screen');
    $token = $fresh;
};

subtest 'list' => sub {
    my $list = $s->list;
    is(scalar @{$list}, 1, 'one screen');
    is_deeply(
        [sort keys %{$list->[0]}],
        [sort qw(id label branchcode theme rotate names created_on last_seen)],
        'settings and times, no digest'
    );
};

subtest 'remove' => sub {
    ok($s->remove($id), 'removed');
    is($s->find_by_token($token), undef, 'the link stops working');
    ok(!$s->remove($id), 'already gone');
    is_deeply(
        $dbh->selectcol_arrayref('SELECT action FROM t_audit ORDER BY id'),
        [qw(screen_add screen_update screen_new_link screen_remove)],
        'every change audited'
    );
};

done_testing;
