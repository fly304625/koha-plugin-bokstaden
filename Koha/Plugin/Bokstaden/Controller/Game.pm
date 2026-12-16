package Koha::Plugin::Bokstaden::Controller::Game;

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

=head1 NAME

Koha::Plugin::Bokstaden::Controller::Game - what a team can do in the town

=head1 DESCRIPTION

A staff member acts for the team of the branch they are logged in at: they
build in that district, with that team's resources. Nothing about the
person is stored.

Koha's REST API does not check CSRF tokens for cookie sessions, so every
change here checks it itself: a request that carries a Koha session cookie
must also send that session's token (from the staff page's
C<E<lt>meta name="csrf-token"E<gt>>) in the C<CSRF-TOKEN> header. Requests
without a session cookie (API clients with Basic or OAuth authentication)
cannot be forged by another site and are not affected.

=head1 METHODS

Every method answers C<201 {}> when the change was made, or an error with a
reason: C<400> (unknown item, plot or branch), C<403> (no branch, CSRF),
C<409> (the town does not allow it now: taken, not enough resources, already
used today) or C<429> (thanks limit).

=cut

my %STATUS = (
    item      => 400,
    slot      => 400,
    not_yours => 403,
    taken     => 409,
    resources => 409,
    used      => 409,
    done      => 409,
    full      => 409,
    no_storm  => 409,
    choice    => 409,
    again     => 429,
    limit     => 429,
);

=head2 build

POST /build C<{ slot, item }>

=cut

sub build {
    my $c = shift;
    return _act($c, sub { my ($game, $branch, $body) = @_; $game->build(branch => $branch, %{$body}) });
}

=head2 contribute

POST /contribute C<{ branch, slot }>: to the team's own site or a shared one.

=cut

sub contribute {
    my $c = shift;
    return _act(
        $c,
        sub {
            my ($game, $branch, $body) = @_;
            $game->contribute(from => $branch, owner => $body->{branch}, slot => $body->{slot});
        }
    );
}

=head2 lamp_street

POST /lamp-street

=cut

sub lamp_street {
    my $c = shift;
    return _act($c, sub { my ($game, $branch) = @_; $game->lamp_street(branch => $branch) });
}

=head2 convert

POST /convert (workshop)

=cut

sub convert {
    my $c = shift;
    return _act($c, sub { my ($game, $branch) = @_; $game->convert(branch => $branch) });
}

=head2 gift

POST /gift (bridge)

=cut

sub gift {
    my $c = shift;
    return _act($c, sub { my ($game, $branch) = @_; $game->gift(branch => $branch) });
}

=head2 dam

POST /dam

=cut

sub dam {
    my $c = shift;
    return _act($c, sub { my ($game, $branch) = @_; $game->dam(branch => $branch) });
}

=head2 choose_storm

POST /storm C<{ kind }> (lighthouse)

=cut

sub choose_storm {
    my $c = shift;
    return _act($c, sub { my ($game, $branch, $body) = @_; $game->choose_storm(kind => $body->{kind}) });
}

=head2 thank

POST /thanks C<{ to }>. Thanking your own branch is not allowed. One login
session may thank each branch once a day; the server keeps only an
unlinkable mark of that (L<Koha::Plugin::Bokstaden::Town>).

=cut

sub thank {
    my $c = shift->openapi->valid_input or return;

    return try {
        return _refuse($c, 'csrf') unless _csrf_ok($c);

        my $to = ($c->req->json // {})->{to} // q{};

        my %known = map { $_->{code} => 1 }
            @{Koha::Plugin::Bokstaden::Metrics->new(dbh => C4::Context->dbh)->branches};
        return $c->render(status => 400, openapi => {error => 'unknown_branch'}) unless $known{$to};

        my $own = Koha::Plugin::Bokstaden::Controller::World::current_branch($c) // q{};
        return $c->render(status => 400, openapi => {error => 'own_branch'}) if $to eq $own;

        my $result = Koha::Plugin::Bokstaden->new->town->thank(
            to      => $to,
            day     => strftime('%Y-%m-%d', localtime),
            session => scalar $c->cookie('CGISESSID'),
        );
        return _answer($c, $result);
    }
    catch {
        $c->unhandled_exception($_);
    };
}

sub _act {
    my ($c, $change) = @_;

    $c = $c->openapi->valid_input or return;
    return try {
        return _refuse($c, 'csrf') unless _csrf_ok($c);

        my $branch = Koha::Plugin::Bokstaden::Controller::World::current_branch($c)
            or return _refuse($c, 'no_branch');

        my $game = Koha::Plugin::Bokstaden->new->game;
        $game->tick;
        return _answer($c, $change->($game, $branch, $c->req->json // {}));
    }
    catch {
        $c->unhandled_exception($_);
    };
}

sub _answer {
    my ($c, $result) = @_;

    if (my $error = $result->{error}) {
        return $c->render(status => $STATUS{$error} // 400, openapi => {error => $error});
    }
    Koha::Plugin::Bokstaden::Controller::World::forget();
    return $c->render(status => 201, openapi => {});
}

sub _csrf_ok {
    my ($c) = @_;

    my $session = $c->cookie('CGISESSID');
    return 1 if !$session;

    my $token = $c->req->headers->header('CSRF-TOKEN');
    return 0 if !$token;
    return Koha::Token->new->check_csrf({session_id => $session, token => $token}) ? 1 : 0;
}

sub _refuse {
    my ($c, $reason) = @_;
    return $c->render(status => 403, openapi => {error => $reason});
}

1;
