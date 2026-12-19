package Koha::Plugin::Bokstaden::Controller::Display;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use Mojo::Base 'Mojolicious::Controller';

use Try::Tiny;

use C4::Context;

use Koha::Plugin::Bokstaden;
use Koha::Plugin::Bokstaden::Controller::World;
use Koha::Plugin::Bokstaden::Display;
use Koha::Plugin::Bokstaden::Screens;

=head1 NAME

Koha::Plugin::Bokstaden::Controller::Display - GET /display, the town for a lobby screen

=head1 DESCRIPTION

The only route of the plugin that needs no staff login. The route declares no
Koha permission, so Koha lets it through without one, and this controller
checks the screen's own secret instead, sent in the C<X-Bokstaden-Display>
header (the standard C<Authorization> header belongs to Koha's own login
methods). Whoever is logged in to Koha in the same browser does not matter:
the answer is the same picture for every caller with the same secret.

The route answers GET and stores nothing from the caller: it writes the
screen's I<last seen> time, and when the town is not cached, building it
moves the game to today, as the first staff visit of the day does. The
answer comes from the same cache as C</world>, so any number of screens
cause at most one recomputation per interval.

=head1 METHODS

=head2 get

=cut

sub get {
    my $c = shift->openapi->valid_input or return;

    return try {
        my $plugin = Koha::Plugin::Bokstaden->new;
        my $config = $plugin->config;
        my ($status, $body) = Koha::Plugin::Bokstaden::Display::respond(
            enabled => $config->get('display_mode'),
            token   => scalar $c->req->headers->header('X-Bokstaden-Display'),
            screens => Koha::Plugin::Bokstaden::Screens->new(
                dbh   => C4::Context->dbh,
                table => sub { $plugin->get_qualified_table_name(@_) },
            ),
            world   => sub { Koha::Plugin::Bokstaden::Controller::World::cached_town($plugin) },
            refresh => $config->get('cache_seconds'),
            theme   => $config->get('default_theme'),
        );
        $c->res->headers->cache_control('no-store');
        $c->res->headers->header('Referrer-Policy' => 'no-referrer');
        return $c->render(status => $status, openapi => $body);
    }
    catch {
        $c->unhandled_exception($_);
    };
}

1;
