#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use Test::Exception;

use Koha::Plugin::Bokstaden::Quests;

my $class = 'Koha::Plugin::Bokstaden::Quests';

subtest 'built_in returns independent copies' => sub {
    my $a = $class->built_in;
    $a->[0]{goal}{value} = 99;
    is($class->built_in->[0]{goal}{value}, 0, 'definitions cannot be mutated by callers');
    ok((grep { exists $_->{sql} } @{$class->built_in}) == 0, 'no quest carries SQL');
};

subtest 'at_most' => sub {
    my $q = {id => 'x', goal => {type => 'at_most', value => 0}, reward => {coins => 1}};
    is($class->evaluate($q, 0)->{status}, 'done', '0 is done');
    is($class->evaluate($q, 3)->{status}, 'open', '3 is open');
};

subtest 'at_least progress is coarse' => sub {
    my $q = {id => 'y', goal => {type => 'at_least', value => 8}, reward => {coins => 1}};
    is($class->evaluate($q, 3)->{progress},  0.25,   '3/8 rounds down to a quarter');
    is($class->evaluate($q, 20)->{progress}, 1,      'capped at 1');
    is($class->evaluate($q, 8)->{status},    'done', 'goal reached');
};

subtest 'unknown goal type dies' => sub {
    throws_ok { $class->evaluate({id => 'z', goal => {type => 'magic', value => 1}, reward => {}}, 1) }
    qr/Unknown goal type/, 'dies';
};

done_testing;
