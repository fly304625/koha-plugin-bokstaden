#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Runs inside koha-testing-docker: the plugin's REST routes as Koha serves
# them. Who may call which route, the CSRF check on every change, and the
# lobby screen route that answers the same 404 to everything but a valid
# secret. Installs the plugin (its tables stay, as after a normal install).
# No transaction: Koha's session store commits, so the test removes what it
# made itself.

use Modern::Perl;
use Test::More;
use Test::Mojo;

use C4::Auth;
use C4::Context;
use Koha::Plugins;
use Koha::Token;
use Mojo::JSON qw(decode_json);
use t::lib::Mocks;
use t::lib::TestBuilder;

plan skip_all => 'Koha plugins are not enabled' unless C4::Context->config('enable_plugins');

use Koha::Plugin::Bokstaden;

my $builder = t::lib::TestBuilder->new;

Koha::Plugins->new->InstallPlugins;
my $plugin = Koha::Plugin::Bokstaden->new;
$plugin->enable;

my $t    = Test::Mojo->new('Koha::REST::V1');
my $base = '/api/v1/contrib/' . $plugin->api_namespace;

my $spec  = decode_json($plugin->mbf_read('openapi.json'));
my @posts = sort grep { $spec->{$_}{post} } keys %{$spec};

# A valid body for each change, so that the request reaches the CSRF check.
my %body = (
    '/build'      => {slot   => 0,         item => 'garden'},
    '/contribute' => {branch => 'NO-SUCH', slot => 0},
    '/storm'      => {kind   => 'harbour'},
    '/thanks'     => {to     => 'NO-SUCH'},
);

my $library = $builder->build_object({class => 'Koha::Libraries'});
my $staff   = $builder->build_object({class => 'Koha::Patrons', value => {flags => 4, branchcode => $library->id}});
my $patron  = $builder->build_object({class => 'Koha::Patrons', value => {flags => 0, branchcode => $library->id}});

my $password = 'Bokstaden-test-1';
$staff->set_password({password => $password, skip_validation => 1});
my $userid = $staff->userid;

sub session_of {
    my ($who) = @_;
    my $session = C4::Auth::get_session(q{});
    $session->param('number',    $who->borrowernumber);
    $session->param('id',        $who->userid);
    $session->param('ip',        '127.0.0.1');
    $session->param('lasttime',  time);
    $session->param('branch',    $who->branchcode);
    $session->param('interface', 'intranet');
    $session->flush;
    return $session->id;
}

sub request {
    my ($method, $path, %opt) = @_;
    my @args = ($method => "$base$path" => $opt{headers} // {});
    push @args, json => $opt{json} if $opt{json};
    my $tx = $t->ua->build_tx(@args);
    $tx->req->cookies({name => 'CGISESSID', value => $opt{session}}) if $opt{session};
    $tx->req->env({REMOTE_ADDR => '127.0.0.1'});
    return $t->request_ok($tx);
}

my $session = session_of($staff);
my $token   = Koha::Token->new->generate_csrf({session_id => $session});

subtest 'staff routes need a login with the catalogue permission' => sub {
    request(GET  => '/world')->status_is(401);
    request(GET  => '/world', session => session_of($patron))->status_is(403);
    request(GET  => '/world', session => $session)->status_is(200)->json_has('/districts');
    request(POST => $_,       json    => $body{$_})->status_is(401, "POST $_ without a login") for @posts;
};

subtest 'every change with a session cookie needs that session\'s CSRF token' => sub {
    my $other = Koha::Token->new->generate_csrf({session_id => session_of($staff)});
    for my $path (@posts) {
        request(POST => $path, session => $session, json => $body{$path})->status_is(403, "POST $path without a token")
            ->json_is('/error' => 'csrf');
        request(POST => $path, session => $session, headers => {'CSRF-TOKEN' => 'bogus'}, json => $body{$path})
            ->status_is(403, "POST $path with a bogus token")->json_is('/error' => 'csrf');
        request(POST => $path, session => $session, headers => {'CSRF-TOKEN' => $other}, json => $body{$path})
            ->status_is(403, "POST $path with another session's token")->json_is('/error' => 'csrf');
    }

    # A valid token passes the check; the unknown branch keeps the town unchanged.
    request(POST => '/thanks', session => $session, headers => {'CSRF-TOKEN' => $token}, json => {to => 'NO-SUCH'})
        ->status_is(400)->json_is('/error' => 'unknown_branch');
};

subtest 'Basic authentication cannot be forged by another site and needs no token' => sub {
    t::lib::Mocks::mock_preference('RESTBasicAuth', 1);
    $t->post_ok("//$userid:$password@" . "$base/thanks" => json => {to => 'NO-SUCH'})->status_is(400)
        ->json_is('/error' => 'unknown_branch');
};

subtest 'lobby screens: one 404 for everything but a valid secret' => sub {
    my $screens = $plugin->screens;
    my ($id, $secret)
        = $screens->add({label => 'Test screen', branchcode => undef, theme => undef, rotate => 1, names => 1});
    my $unknown = 'A' x 43;

    my @refused = (
        ['no secret',               {}],
        ['a malformed secret',      {'X-Bokstaden-Display' => 'short'}],
        ['an unknown secret',       {'X-Bokstaden-Display' => $unknown}],
        ['a staff session instead', {}, $session],
    );

    $plugin->store_data({display_mode => 0});
    request(GET => '/display', headers => {'X-Bokstaden-Display' => $secret})
        ->status_is(404, 'switched off: a valid secret gets 404')->json_is({error => 'not_found'});

    $plugin->store_data({display_mode => 1});
    for my $case (@refused) {
        my ($name, $headers, $cookie) = @{$case};
        request(GET => '/display', headers => $headers, session => $cookie)->status_is(404, "$name gets 404")
            ->json_is({error => 'not_found'});
    }

    request(GET => '/display', headers => {'X-Bokstaden-Display' => $secret})
        ->status_is(200, 'a valid secret gets the picture')->header_is('Cache-Control' => 'no-store')
        ->header_is('Referrer-Policy' => 'no-referrer')->json_is('/schema_version' => 1);
    ok(!$t->tx->res->headers->header('Set-Cookie'), 'no cookie is set');
    is_deeply(
        [sort keys %{$t->tx->res->json}],
        [sort qw(schema_version generated_at refresh_seconds screen day storm districts)],
        'only the fields of the picture'
    );

    for my $method (qw(POST PUT DELETE)) {
        my $tx = $t->ua->build_tx($method => "$base/display" => {'X-Bokstaden-Display' => $secret});
        $t->request_ok($tx);
        isnt($t->tx->res->code, 200, "$method /display is not served");
    }

    $screens->remove($id);
    $plugin->store_data({display_mode => 0});
};

$_->delete for $staff, $patron, $library;

done_testing;
