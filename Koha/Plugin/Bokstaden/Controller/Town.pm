package Koha::Plugin::Bokstaden::Controller::Town;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use Mojo::Base 'Mojolicious::Controller';

use POSIX qw(strftime);
use Try::Tiny;

use C4::Context;
use Koha::Token;

use Koha::Plugin::Bokstaden;
use Koha::Plugin::Bokstaden::Controller::World;
use Koha::Plugin::Bokstaden::Metrics;
use Koha::Plugin::Bokstaden::Town;

=head1 NAME

Koha::Plugin::Bokstaden::Controller::Town - decorations and thanks

=head1 DESCRIPTION

A staff member acts for the team of the branch they are logged in at: they
can decorate only that district, with that team's coins. Nothing about the
person is stored.

Koha's REST API does not check CSRF tokens for cookie sessions, so every
change here checks it itself: a request that carries a Koha session cookie
must also send that session's token (from the staff page's
C<E<lt>meta name="csrf-token"E<gt>>) in the C<CSRF-TOKEN> header. Requests
without a session cookie (API clients with Basic or OAuth authentication)
cannot be forged by another site and are not affected.

=head1 METHODS

=head2 build_decor

POST /decor

=cut

my %BUILD_STATUS = (item => 400, slot => 400, taken => 409, coins => 409);

sub build_decor {
    my $c = shift->openapi->valid_input or return;

    return try {
        return _refuse_csrf($c) unless _csrf_ok($c);

        my $branch = Koha::Plugin::Bokstaden::Controller::World::current_branch($c)
            or return $c->render(status => 403, openapi => {error => 'no_branch'});

        my $body   = $c->req->json // {};
        my $result = _town()->build(branch => $branch, slot => $body->{slot}, item => $body->{item}, day => _today());

        if ($result->{error}) {
            return $c->render(status => $BUILD_STATUS{$result->{error}} // 400, openapi => {error => $result->{error}});
        }

        Koha::Plugin::Bokstaden::Controller::World::forget();
        return $c->render(status => 201, openapi => {coins => 0 + $result->{coins}});
    }
    catch {
        $c->unhandled_exception($_);
    };
}

=head2 remove_decor

DELETE /decor/{slot}

=cut

sub remove_decor {
    my $c = shift->openapi->valid_input or return;

    return try {
        return _refuse_csrf($c) unless _csrf_ok($c);

        my $branch = Koha::Plugin::Bokstaden::Controller::World::current_branch($c)
            or return $c->render(status => 403, openapi => {error => 'no_branch'});

        _town()->remove(branch => $branch, slot => $c->param('slot'))
            or return $c->render(status => 404, openapi => {error => 'empty'});

        Koha::Plugin::Bokstaden::Controller::World::forget();
        return $c->render(status => 204, openapi => q{});
    }
    catch {
        $c->unhandled_exception($_);
    };
}

=head2 thank

POST /thanks. Thanking your own branch is not allowed.

=cut

sub thank {
    my $c = shift->openapi->valid_input or return;

    return try {
        return _refuse_csrf($c) unless _csrf_ok($c);

        my $to = ($c->req->json // {})->{to} // q{};

        my %known = map { $_->{code} => 1 }
            @{Koha::Plugin::Bokstaden::Metrics->new(dbh => C4::Context->dbh)->branches};
        return $c->render(status => 400, openapi => {error => 'unknown_branch'}) unless $known{$to};

        my $own = Koha::Plugin::Bokstaden::Controller::World::current_branch($c) // q{};
        return $c->render(status => 400, openapi => {error => 'own_branch'}) if $to eq $own;

        _town()->thank(to => $to, day => _today()) or return $c->render(status => 429, openapi => {error => 'limit'});

        Koha::Plugin::Bokstaden::Controller::World::forget();
        return $c->render(status => 201, openapi => {});
    }
    catch {
        $c->unhandled_exception($_);
    };
}

sub _csrf_ok {
    my ($c) = @_;

    my $session = $c->cookie('CGISESSID');
    return 1 if !$session;

    my $token = $c->req->headers->header('CSRF-TOKEN');
    return 0 if !$token;
    return Koha::Token->new->check_csrf({session_id => $session, token => $token}) ? 1 : 0;
}

sub _refuse_csrf {
    my ($c) = @_;
    return $c->render(status => 403, openapi => {error => 'csrf'});
}

sub _town {
    my $plugin = Koha::Plugin::Bokstaden->new;
    return Koha::Plugin::Bokstaden::Town->new(
        dbh   => C4::Context->dbh,
        table => sub { $plugin->get_qualified_table_name(@_) },
    );
}

sub _today { return strftime('%Y-%m-%d', localtime) }

1;
