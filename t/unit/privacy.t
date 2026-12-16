#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use Test::Exception;

use Koha::Plugin::Bokstaden::Privacy qw(suppress_count light_level);

subtest 'suppress_count edge cases' => sub {
    is_deeply(suppress_count(0, 5),     {value => 0},                 '0 is shown');
    is_deeply(suppress_count(1, 5),     {value => undef, below => 5}, '1 is hidden');
    is_deeply(suppress_count(4, 5),     {value => undef, below => 5}, 'k-1 is hidden');
    is_deeply(suppress_count(5, 5),     {value => 5},                 'k is shown');
    is_deeply(suppress_count(undef, 5), {value => 0},                 'undef treated as 0');
};

subtest 'suppress_count rejects bad input' => sub {
    throws_ok { suppress_count(-1, 5) } qr/non-negative integer/, 'negative count';
    throws_ok { suppress_count(3,  0) } qr/positive integer/,     'k = 0';
};

subtest 'light_level is coarse and hides small counts' => sub {
    is(light_level(0,   100,  5), 0,    'no activity');
    is(light_level(1,   100,  5), 0.25, 'small count shows the minimum level');
    is(light_level(4,   4,    5), 0.25, 'even when it is the maximum');
    is(light_level(50,  100,  5), 0.5,  'half');
    is(light_level(100, 100,  5), 1,    'full');
    is(light_level(6,   1000, 5), 0.25, 'never below minimum when active');
};

done_testing;
