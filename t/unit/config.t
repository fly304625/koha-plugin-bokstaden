#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use Test::Exception;

use Koha::Plugin::Bokstaden::Config;

my $class = 'Koha::Plugin::Bokstaden::Config';

subtest 'defaults are safe' => sub {
    my $c = $class->new({});
    is($c->get('personal_mode'),        0,   'personal mode off');
    is($c->get('k_threshold'),          5,   'k = 5');
    is($c->get('retention_daily_days'), 400, 'daily retention 400 days');
    is($c->get('cache_seconds'),        60,  'cache 60 s');
    is($c->get('display_mode'),         0,   'lobby screens off');
};

subtest 'invalid stored values fall back to defaults' => sub {
    my $c = $class->new({k_threshold => 'abc', cache_seconds => 5, holds_waiting_days => '7'});
    is($c->get('k_threshold'),        5,  'non-numeric ignored');
    is($c->get('cache_seconds'),      60, 'below minimum ignored');
    is($c->get('holds_waiting_days'), 7,  'valid value kept');
};

subtest 'with_changes validates and never touches personal mode' => sub {
    my $c = $class->new({});
    my ($new, $errors) = $c->with_changes({k_threshold => 10, cache_seconds => 1, personal_mode => 1});
    is($new->get('k_threshold'),   10, 'valid change applied');
    is($new->get('cache_seconds'), 60, 'invalid change rejected');
    is($new->get('personal_mode'), 0,  'personal mode not editable through the form');
    is_deeply($errors, [{key => 'cache_seconds', min => 30, max => 600}], 'error reported');
    is($c->get('k_threshold'), 5, 'original object unchanged');
};

subtest 'thanks are limited per branch by default' => sub {
    my $c = $class->new({});
    is($c->get('thanks_mode'),    'district', 'per branch only, no session marks');
    is($c->get('thanks_per_day'), 20,         '20 a day');
    is_deeply([$class->choices('thanks_mode')], [qw(district session)], 'two modes');

    my ($new, $errors) = $c->with_changes({thanks_mode => 'session', thanks_per_day => 5});
    is($new->get('thanks_mode'),    'session', 'session mode can be chosen');
    is($new->get('thanks_per_day'), 5,         'limit can be changed');
    is_deeply($errors, [], 'no errors');

    (undef, $errors) = $c->with_changes({thanks_mode => 'person', thanks_per_day => 0});
    is_deeply(
        $errors,
        [{key => 'thanks_mode', allowed => [qw(district session)]}, {key => 'thanks_per_day', min => 1, max => 500}],
        'unknown mode and zero limit refused'
    );
};

subtest 'default world is one of the four worlds' => sub {
    is($class->new({})->get('default_theme'), 'city', 'the town by default');
    is($class->new({default_theme => 'deep'})->get('default_theme'),     'deep', 'stored world kept');
    is($class->new({default_theme => '<script>'})->get('default_theme'), 'city', 'unknown world ignored');
    is($class->new({default_theme => 'desert'})->get('default_theme'), 'dunes',  '0.0.3 desert style became the dunes');
    is($class->new({default_theme => 'neon'})->get('default_theme'),   'city',   'other 0.0.3 styles became the town');
    is_deeply([$class->choices('default_theme')], [qw(city dunes deep sky)], 'choices in order');
    is_deeply([$class->choices('k_threshold')],   [],                        'integers have no choices');

    my $c = $class->new({});
    my ($new, $errors) = $c->with_changes({default_theme => 'sky'});
    is($new->get('default_theme'), 'sky', 'valid world applied');
    is_deeply($errors, [], 'no errors');

    ($new, $errors) = $c->with_changes({default_theme => 'jungle'});
    is($new->get('default_theme'), 'city', 'invalid world rejected');
    is_deeply($errors, [{key => 'default_theme', allowed => [qw(city dunes deep sky)]}], 'error lists allowed styles');
};

subtest 'unknown key dies' => sub {
    throws_ok { $class->new({})->get('nope') } qr/Unknown configuration key/, 'dies';
};

subtest 'to_storable returns strings for every key' => sub {
    my $s = $class->new({})->to_storable;
    is_deeply([sort keys %{$s}], [$class->all_keys], 'all keys');
    ok(!ref $s->{k_threshold}, 'scalar');
};

done_testing;
