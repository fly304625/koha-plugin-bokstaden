#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# What a lobby screen gets: a picture from an allow list, and 404 for everything that is not a screen.

use Modern::Perl;
use Test::More;
use FindBin qw($Bin);

use Koha::Plugin::Bokstaden::Display;

my $D = 'Koha::Plugin::Bokstaden::Display';

# A district of the staff town, as Service::World and Game build it.
my %staff_district = (
    code     => 'CPL',
    name     => 'Centerville',
    activity => {issue => {value => 42}, renew => {value => 7}, return => {value => 30}, localuse => {value => 0}},
    holds    => {waiting => {value => 17}, old => {value => 9}},
    overdues => {value => 23},
    pending  => {value => 6},
    transit  => {value => undef, below => 5},
    light    => 0.75,
    rust     => 0.5,
    thanks   => 3,
    stock    => {light => 40, bricks => 12, cargo => 3, sparks => 1},
    cap      => 60,
    tasks    => [{page => 'waiting', done => 0, progress => 0.25}],
    income   => {light => 10, bricks => 4, cargo => 2, small => 0},
    plots    => [
        {slot => 0, state => 'built', item => 'garden'},
        {slot => 1, state => 'site',  item => 'pier', paid => {light => 3, bricks => 0, cargo => 0, sparks => 0}},
        {slot => 2, state => 'empty'},
        {slot => 3, state => 'locked'},
    ],
    neighbour => 'MPL',
);
my %world = (
    schema_version => 2,
    generated_at   => '2026-12-19T08:00:00Z',
    mode           => 'team',
    k              => 5,
    day            => 4,
    season         => {number => 1,       week     => 2,   weeks => 12, city_level => 1,           wins   => 0},
    storm          => {kind   => 'lamps', progress => 0.5, dam   => 2,  shares     => {CPL => 60}, choice => []},
    districts      => [\%staff_district],
    you            => {branch => 'CPL'},
);
my %screen = (id => 1, label => 'Lobby', branchcode => 'CPL', theme => undef, rotate => 1, names => 0);

subtest 'picture: drawn quantities only' => sub {
    my $p = Koha::Plugin::Bokstaden::Display::picture(\%world, \%screen, refresh => 60, theme => 'sky');
    is_deeply(
        $p,
        {
            schema_version  => 1,
            generated_at    => '2026-12-19T08:00:00Z',
            refresh_seconds => 60,
            screen          => {branch => 'CPL', theme => 'sky', rotate => 1, names => 0},
            day             => 4,
            storm           => {kind => 'lamps', progress => 0.5},
            districts       => [{
                code       => 'CPL',
                name       => 'Centerville',
                light      => 0.75,
                boats      => 3,
                rusty      => 2,
                mist       => 0,
                dark_lamps => 3,
                lanterns   => 3,
                decor => [{slot => 0, item => 'garden'}, {slot => 1, item => 'site'}, {slot => 2, item => 'plot'},],
            }],
        },
        'exactly the allow list'
    );
    my $screen_theme
        = Koha::Plugin::Bokstaden::Display::picture(\%world, {%screen, theme => 'deep'}, refresh => 60, theme => 'sky');
    is($screen_theme->{screen}{theme}, 'deep', "the screen's own world wins over the default");
};

subtest 'harbour, lamps and lanterns' => sub {
    is_deeply([$D->can('harbour')->({value => undef, below => 5}, 0)], [0, 0, 1], 'suppressed: mist');
    is_deeply([$D->can('harbour')->({value => 0},   0)], [0, 0, 0], 'none: calm');
    is_deeply([$D->can('harbour')->({value => 4},   0)], [0, 0, 1], 'fewer than one boat: mist');
    is_deeply([$D->can('harbour')->({value => 100}, 1)], [6, 6, 0], 'at most six boats');
    is($D->can('dark_lamps')->({value => undef, below => 5}), 0, 'suppressed never darkens');
    is($D->can('dark_lamps')->({value => 0}),                 0, 'none');
    is($D->can('dark_lamps')->({value => 11}),                2, 'one per ten, rounded up');
    is($D->can('dark_lamps')->({value => 500}),               5, 'at most five');
    is($D->can('lanterns')->(40), 12, 'at most twelve lanterns');
};

subtest 'the rules match the staff town' => sub {
    my $file = "$Bin/../../frontend/src/townModel.ts";
    open my $fh, '<', $file or plan skip_all => "no $file";
    local $/ = undef;
    my $ts = <$fh>;
    close $fh or BAIL_OUT("Cannot close $file: $!");
    for my $name (qw(HOLDS_PER_CARRIER MAX_CARRIERS LAMPS OVERDUES_PER_DARK_LAMP MAX_LANTERNS)) {
        my ($value) = $ts =~ /\b(?:export\s+)?const\s+$name\s*=\s*(\d+);/ms;
        is($value, $D->can($name)->(), "$name is the same");
    }
};

# A stand-in for Screens.
package FakeScreens {    ## no critic (Modules::ProhibitMultiplePackages)
    sub new           { my ($class, %s)     = @_; return bless {screens => {%s}, seen => 0}, $class }
    sub find_by_token { my ($self,  $token) = @_; return defined $token ? $self->{screens}{$token} : undef }
    sub seen          { my ($self) = @_; $self->{seen}++; return 1 }
}

subtest 'respond' => sub {
    my $built   = 0;
    my $screens = FakeScreens->new(good => \%screen);
    my %args    = (
        enabled => 1,
        token   => 'good',
        screens => $screens,
        world   => sub { $built++; return \%world },
        refresh => 60,
        theme   => 'city',
    );

    my ($status, $body) = Koha::Plugin::Bokstaden::Display::respond(%args);
    is($status,                      200, 'a known screen gets the picture');
    is($body->{districts}[0]{boats}, 3,   'the picture');
    is($screens->{seen},             1,   'noted as seen');

    my @refusals = (
        ['display mode off' => {enabled => 0}],
        ['no token'         => {token   => undef}],
        ['unknown token'    => {token   => 'bad'}],
    );
    for my $case (@refusals) {
        my ($name, $change) = @{$case};
        $built = 0;
        my @answer = Koha::Plugin::Bokstaden::Display::respond(%args, %{$change});
        is_deeply(\@answer, [404, {error => 'not_found'}], "$name: the same 404");
        is($built, 0, "$name: the town is not built");
    }
};

done_testing;
