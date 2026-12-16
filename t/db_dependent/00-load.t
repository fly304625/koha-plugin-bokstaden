#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Runs inside koha-testing-docker: loads every module of the plugin
# against the real Koha libraries.

use Modern::Perl;
use Test::More;
use File::Find;
use FindBin qw($Bin);

my @modules;
find(
    {
        no_chdir => 1,
        wanted   => sub {
            my $m = $File::Find::name;
            return unless $m =~ s/[.]pm\z//;
            $m               =~ s{\A.*/(Koha/Plugin/)}{$1};
            $m               =~ s{/}{::}g;
            push @modules, $m;
        },
    },
    "$Bin/../../Koha"
);

use_ok($_) for sort @modules;

done_testing;
