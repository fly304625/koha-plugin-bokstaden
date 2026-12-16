#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use Test::Exception;

use Koha::Plugin::Bokstaden::Config;
use Koha::Plugin::Bokstaden::Service::World;

{

    package FakeMetrics;
    sub new { my ($class, %data) = @_; return bless {%data}, $class }
    sub branches { my ($self) = @_; return $self->{branches} }

    sub activity {
        my ($self, %args) = @_;
        $self->{seen}{activity} = \%args;
        return $self->{activity};
    }

    sub holds_waiting {
        my ($self, %args) = @_;
        $self->{seen}{holds} = \%args;
        return $self->{holds};
    }

    sub overdues {
        my ($self, %args) = @_;
        $self->{seen}{overdues} = \%args;
        return $self->{overdues};
    }
}

local $ENV{TZ} = 'Europe/Stockholm';
POSIX::tzset();

my $metrics = FakeMetrics->new(
    branches => [{code => 'CPL', name => 'Centerville'}, {code => 'MPL', name => 'Midway'}],
    activity => {CPL => {issue   => 40, return => 60, renew => 2}, MPL => {issue => 1}},
    holds    => {CPL => {waiting => 8,  old    => 6}},
    overdues => {CPL => 3, MPL => 12},
);

my $now     = 1_781_611_200;                                              # 2026-06-16 12:00:00 UTC (14:00 in Stockholm)
my $service = Koha::Plugin::Bokstaden::Service::World->new(
    metrics => $metrics,
    config  => Koha::Plugin::Bokstaden::Config->new({}),
    now     => sub {$now},
);
my $world = $service->build;

subtest 'envelope' => sub {
    is($world->{schema_version},      1,                      'schema version');
    is($world->{mode},                'team',                 'team mode');
    is($world->{k},                   5,                      'k exposed');
    is($world->{generated_at},        '2026-06-16T12:00:00Z', 'UTC timestamp');
    is(scalar @{$world->{districts}}, 2,                      'one district per branch');
};

subtest 'queries are bounded by the local day' => sub {
    is_deeply(
        $metrics->{seen}{activity},
        {from => '2026-06-16 00:00:00', to => '2026-06-17 00:00:00'},
        'activity window'
    );
    is($metrics->{seen}{holds}{older_than}, '2026-06-11 14:00:00', 'holds older than 5 days');
    is($metrics->{seen}{overdues}{now},     '2026-06-16 14:00:00', 'overdue cutoff is now');
};

my %d = map { $_->{code} => $_ } @{$world->{districts}};

subtest 'suppression' => sub {
    is_deeply($d{CPL}{activity}{issue}, {value => 40},                'large count shown');
    is_deeply($d{CPL}{activity}{renew}, {value => undef, below => 5}, 'small count hidden');
    is_deeply($d{MPL}{activity}{issue}, {value => undef, below => 5}, 'single checkout hidden');
    is_deeply($d{CPL}{overdues},        {value => undef, below => 5}, 'small overdue count hidden');
    is_deeply($d{MPL}{holds}{waiting},  {value => 0},                 'missing branch means zero');
};

subtest 'levels' => sub {
    is($d{CPL}{light}, 1,    'busiest branch is fully lit');
    is($d{MPL}{light}, 0.25, 'tiny activity shows only the minimum level');
    is($d{CPL}{rust},  0.75, '6 of 8 holds are old');
    is($d{MPL}{rust},  0,    'no holds, no rust');
};

subtest 'quests are evaluated on raw values but expose only status' => sub {
    my %q = map { $_->{id} => $_ } @{$d{CPL}{quests}};
    is($q{'holds.waiting.long'}{status}, 'open', 'old holds remain');
    is($q{'overdues.down'}{status},      'open', 'overdues remain');
    is($q{'town.awake'}{status},         'done', 'branch is active');
    ok(!exists $q{'overdues.down'}{value}, 'no raw value in quest output');
};

subtest 'constructor checks' => sub {
    throws_ok { Koha::Plugin::Bokstaden::Service::World->new(config => 1) } qr/metrics is required/,
        'metrics required';
};

done_testing;
