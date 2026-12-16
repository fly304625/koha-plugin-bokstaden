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

use constant CACHE_KEY => 'bokstaden:world:v1';

=head1 NAME

Koha::Plugin::Bokstaden::Controller::World - GET /world

=head1 METHODS

=head2 get

Returns the current town. Results are cached for C<cache_seconds> so that
any number of open browsers cause at most one recomputation per interval.

=cut

sub get {
    my $c = shift->openapi->valid_input or return;

    return try {
        my $cache = Koha::Caches->get_instance;
        my $world = $cache->get_from_cache(CACHE_KEY);

        unless ($world) {
            my $config = Koha::Plugin::Bokstaden->new->config;
            $world = Koha::Plugin::Bokstaden::Service::World->new(
                metrics => Koha::Plugin::Bokstaden::Metrics->new(dbh => C4::Context->dbh),
                config  => $config,
            )->build;
            $cache->set_in_cache(CACHE_KEY, $world, {expiry => $config->get('cache_seconds')});
        }

        return $c->render(status => 200, openapi => $world);
    }
    catch {
        $c->unhandled_exception($_);
    };
}

1;
