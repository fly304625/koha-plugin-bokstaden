#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use Test::Exception;

use Koha::Plugin::Bokstaden::Crypto qw(generate_key pseudonym parse_tagged random_token token_digest);

subtest 'generate_key' => sub {
    my $a = generate_key();
    my $b = generate_key();
    is(length $a, 32, '32 bytes');
    isnt($a, $b, 'two keys differ');
    throws_ok { generate_key('/nonexistent/random') } qr/Cannot open random source/, 'missing source dies';
};

subtest 'pseudonym is tagged, stable and keyed' => sub {
    my $key = 'k' x 32;
    my $p   = pseudonym($key, 42);
    like($p, qr/\Av1\.hmac-sha256:[0-9a-f]{64}\z/, 'format');
    is(pseudonym($key, 42), $p, 'deterministic');
    isnt(pseudonym('x' x 32, 42), $p, 'depends on key');
    isnt(pseudonym($key,     43), $p, 'depends on identifier');
};

subtest 'pseudonym input checks' => sub {
    throws_ok { pseudonym('short',  1) } qr/at least 32 bytes/,        'short key';
    throws_ok { pseudonym('k' x 32, q{}) } qr/Identifier is required/, 'empty identifier';
};

subtest 'random_token and token_digest' => sub {
    my $a = random_token();
    like($a, qr/\A[A-Za-z0-9_-]{43}\z/, '43 URL-safe characters');
    isnt(random_token(), $a, 'two tokens differ');

    my $d = token_digest($a);
    like($d, qr/\Av1\.sha256:[0-9a-f]{64}\z/, 'tagged digest');
    is(token_digest($a), $d, 'deterministic');
    isnt(token_digest(random_token()), $d, 'depends on the token');
    unlike($d, qr/\Q$a\E/, 'the token is not in its digest');
    throws_ok { token_digest(q{}) } qr/Token is required/, 'empty token';
    is((parse_tagged($d))[1], 'sha256', 'parse_tagged reads it');
};

subtest 'parse_tagged' => sub {
    my ($v, $alg, $payload) = parse_tagged('v1.hmac-sha256:abc123');
    is($v,       'v1',          'version');
    is($alg,     'hmac-sha256', 'algorithm');
    is($payload, 'abc123',      'payload');
    throws_ok { parse_tagged('plainhex') } qr/Malformed/, 'untagged value rejected';
};

done_testing;
