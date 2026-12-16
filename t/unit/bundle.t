#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use Test::Exception;

use Koha::Plugin::Bokstaden::Bundle;

my $class = 'Koha::Plugin::Bokstaden::Bundle';

is_deeply(
    $class->parse('{"js":"app-Ab_1-x.js","css":"app-Zz9.css"}'),
    {js => 'app-Ab_1-x.js', css => 'app-Zz9.css'},
    'hashed names accepted'
);

throws_ok { $class->parse('[]') } qr/expected an object/,                              'not an object';
throws_ok { $class->parse('{"js":"app-1.js"}') } qr/invalid css/,                      'missing css';
throws_ok { $class->parse('{"js":"../app-1.js","css":"app-1.css"}') } qr/invalid js/,  'no paths';
throws_ok { $class->parse('{"js":"app-1.js?v=1","css":"app-1.css"}') } qr/invalid js/, 'no query string';
throws_ok { $class->parse('{"js":"app.js","css":"app-1.css"}') } qr/invalid js/,       'hash required';
throws_ok { $class->parse('{"js":["app-1.js"],"css":"app-1.css"}') } qr/invalid js/,   'no references';

done_testing;
