package Koha::Plugin::Bokstaden::Controller::World;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use Mojo::Base 'Mojolicious::Controller';

use Try::Tiny;

use C4::Context;
use Koha::Caches;

use Koha::Plugin::Bokstaden;
use Koha::Plugin::Bokstaden::Metrics;
use Koha::Plugin::Bokstaden::Service::World;

use constant CACHE_KEY => 'bokstaden:world:v2';

=head1 NAME

Koha::Plugin::Bokstaden::Controller::World - GET /world

=head1 METHODS

=head2 get

Returns the current town. Results are cached for C<cache_seconds> so that
any number of open browsers cause at most one recomputation per interval.
The cached town is the same for everyone; only C<you> (the branch the staff
member is logged in at, which decides where they may build) is added per
request. Building the town also moves the game to today and pays for tasks
that real work in Koha has just completed.

=cut

sub get {
    my $c = shift->openapi->valid_input or return;

    return try {
        return $c->render(status => 200, openapi => {%{cached_town()}, you => {branch => current_branch($c)}});
    }
    catch {
        $c->unhandled_exception($_);
    };
}

=head2 cached_town( [ $plugin ] )

The town as everyone sees it, from the cache or built now and cached for
C<cache_seconds>. Lobby screens (L<Koha::Plugin::Bokstaden::Controller::Display>)
share it.

=cut

sub cached_town {
    my ($plugin) = @_;

    my $cache = Koha::Caches->get_instance;
    my $world = $cache->get_from_cache(CACHE_KEY);
    return $world if $world;

    $plugin //= Koha::Plugin::Bokstaden->new;
    my $config = $plugin->config;
    $world = Koha::Plugin::Bokstaden::Service::World->new(
        metrics => Koha::Plugin::Bokstaden::Metrics->new(dbh => C4::Context->dbh),
        config  => $config,
        game    => $plugin->game,
        town    => $plugin->town,
    )->build;
    $cache->set_in_cache(CACHE_KEY, $world, {expiry => $config->get('cache_seconds')});
    return $world;
}

=head2 current_branch( $c )

The branch the staff member is logged in at, or undef. Not a person: only the
branch code is used.

=cut

sub current_branch {
    my ($c) = @_;

    my $env    = C4::Context->userenv;
    my $branch = $env && $env->{branch};
    if (!$branch) {
        my $user = $c->stash('koha.user');
        $branch = $user && $user->branchcode;
    }
    return $branch || undef;
}

=head2 forget

Drops the cached town, so the next request shows a change at once.

=cut

sub forget {
    Koha::Caches->get_instance->clear_from_cache(CACHE_KEY);
    return;
}

1;
