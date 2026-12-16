#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use JSON::PP qw(decode_json);
use FindBin  qw($Bin);

my $file = "$Bin/../../Koha/Plugin/Bokstaden/openapi.json";
my $spec = decode_json(read_file($file));

sub read_file {
    my ($path) = @_;
    open my $fh, '<:raw', $path or BAIL_OUT("Cannot read $path: $!");
    local $/ = undef;
    my $content = <$fh>;
    close $fh or BAIL_OUT("Cannot close $path: $!");
    return $content;
}

my @operations;
for my $path (sort keys %{$spec}) {
    for my $method (sort keys %{$spec->{$path}}) {
        push @operations, [$path, $method, $spec->{$path}{$method}];
    }
}

ok(@operations, 'spec has operations');

for my $op (@operations) {
    my ($path, $method, $def) = @{$op};
    ok($def->{'x-koha-authorization'}{permissions}, "$method $path declares permissions");
    like(
        $def->{'x-mojo-to'},
        qr/\ABokstaden::Controller::\w+#\w+\z/,
        "$method $path routes to a plugin controller"
    );
    ok($def->{operationId} =~ /\Abokstaden/, "$method $path has a namespaced operationId");
}

done_testing;
