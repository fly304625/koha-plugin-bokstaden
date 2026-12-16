#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use Test::More;
use Test::Exception;

use Koha::Plugin::Bokstaden::Config;
use Koha::Plugin::Bokstaden::Service::World;
use FindBin qw($Bin);
use lib "$Bin/../lib";
use Bokstaden::TestDb;

{

    package FakeTown;    ## no critic (Modules::ProhibitMultiplePackages)
    sub new { return bless {}, shift }

    sub thanks_since {
        my ($self, $day) = @_;
        $self->{since} = $day;
        return {MPL => 3};
    }

    package FakeGame;    ## no critic (Modules::ProhibitMultiplePackages)
    sub new  { return bless {}, shift }
    sub tick { my ($self) = @_; $self->{ticked}++; return 1 }

    sub snapshot {
        return {
            season     => {number => 1, week => 2, weeks => 12, city_level => 1, wins => 1},
            day        => 1,
            storm      => {kind => 'lamps', progress => 0.25, dam => 10, shares => {CPL => 100}, choice => []},
            last_storm => undef,
            catalog  => [{id => 'workshop', kind => q{}, cost => {light => 0, bricks => 40, cargo => 0, sparks => 0}}],
            slots    => 6,
            branches =>
                {CPL => {stock => {light => 1, bricks => 2, cargo => 3, sparks => 4}, tasks => [], plots => []}},
        };
    }
}

local $ENV{TZ} = 'Europe/Stockholm';
POSIX::tzset();

my $metrics = Bokstaden::FakeMetrics->new(
    branches => [{code => 'CPL', name => 'Centerville'}, {code => 'MPL', name => 'Midway'}],
    activity => {CPL => {issue   => 40, return => 60, renew => 2}, MPL => {issue => 1}},
    holds    => {CPL => {waiting => 8,  old    => 6}},
    overdues => {CPL => 3, MPL => 12},
    pull     => {MPL => 7},
    transit  => {CPL => 2},
);

my $now     = 1_781_611_200;                                              # 2026-06-16 12:00:00 UTC (14:00 in Stockholm)
my $service = Koha::Plugin::Bokstaden::Service::World->new(
    metrics => $metrics,
    config  => Koha::Plugin::Bokstaden::Config->new({}),
    now     => sub {$now},
);
my $world = $service->build;

subtest 'envelope' => sub {
    is($world->{schema_version},      2,                      'schema version');
    is($world->{mode},                'team',                 'team mode');
    is($world->{k},                   5,                      'k exposed');
    is($world->{holds_days},          5,                      'when a hold is old');
    is($world->{generated_at},        '2026-06-16T12:00:00Z', 'UTC timestamp');
    is(scalar @{$world->{districts}}, 2,                      'one district per branch');
};

subtest 'queries are bounded by the local day' => sub {
    is_deeply(
        $metrics->{seen}{activity}[0],
        {from => '2026-06-16 00:00:00', to => '2026-06-17 00:00:00'},
        'activity window'
    );
    is($metrics->{seen}{holds_waiting}[0]{older_than}, '2026-06-11 14:00:00', 'holds older than 5 days');
    is($metrics->{seen}{overdues}[0]{now},             '2026-06-16 14:00:00', 'overdue cutoff is now');
};

my %d = map { $_->{code} => $_ } @{$world->{districts}};

subtest 'suppression' => sub {
    is_deeply($d{CPL}{activity}{issue}, {value => 40},                'large count shown');
    is_deeply($d{CPL}{activity}{renew}, {value => undef, below => 5}, 'small count hidden');
    is_deeply($d{MPL}{activity}{issue}, {value => undef, below => 5}, 'single checkout hidden');
    is_deeply($d{CPL}{overdues},        {value => undef, below => 5}, 'small overdue count hidden');
    is_deeply($d{MPL}{holds}{waiting},  {value => 0},                 'missing branch means zero');
    is_deeply($d{MPL}{pending},         {value => 7},                 'holds to pull');
    is_deeply($d{CPL}{transit},         {value => undef, below => 5}, 'few in transit hidden');
};

subtest 'levels' => sub {
    is($d{CPL}{light}, 1,    'busiest branch is fully lit');
    is($d{MPL}{light}, 0.25, 'tiny activity shows only the minimum level');
    is($d{CPL}{rust},  0.75, '6 of 8 holds are old');
    is($d{MPL}{rust},  0,    'no holds, no rust');
};

subtest 'without a game the town is empty and calm' => sub {
    is_deeply($d{CPL}{plots}, [], 'no plots');
    is_deeply($d{CPL}{tasks}, [], 'no tasks');
    is($d{CPL}{thanks},       0,     'no thanks');
    is($world->{storm}{kind}, undef, 'no storm');
    is_deeply($world->{catalog}, [], 'no catalogue');
};

subtest 'with a game and a town' => sub {
    my ($game, $town) = (FakeGame->new, FakeTown->new);
    my $w = Koha::Plugin::Bokstaden::Service::World->new(
        metrics => $metrics,
        config  => Koha::Plugin::Bokstaden::Config->new({}),
        game    => $game,
        town    => $town,
        now     => sub {$now},
    )->build;
    my %wd = map { $_->{code} => $_ } @{$w->{districts}};

    is($game->{ticked},         1,            'the game moved to today first');
    is($town->{since},          '2026-06-10', 'thanks of the last 7 days');
    is($wd{MPL}{thanks},        3,            'thanks');
    is($w->{storm}{kind},       'lamps',      'storm');
    is($w->{season}{week},      2,            'season');
    is($wd{CPL}{stock}{sparks}, 4,            'resources merged into the district');
    is_deeply($wd{MPL}{stock}, {light => 0, bricks => 0, cargo => 0, sparks => 0}, 'a branch new to the game');
};

subtest 'constructor checks' => sub {
    throws_ok { Koha::Plugin::Bokstaden::Service::World->new(config => 1) } qr/metrics is required/,
        'metrics required';
};

done_testing;
