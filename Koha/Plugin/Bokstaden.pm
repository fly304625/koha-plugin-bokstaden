package Koha::Plugin::Bokstaden;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use base qw(Koha::Plugins::Base);

use C4::Context;
use Mojo::JSON qw(decode_json);

use Koha::Plugin::Bokstaden::Bundle;
use Koha::Plugin::Bokstaden::Config;
use Koha::Plugin::Bokstaden::Schema;
use Koha::Plugin::Bokstaden::Retention;
use Koha::Plugin::Bokstaden::Snapshot;

our $VERSION         = '0.0.2';
our $MINIMUM_VERSION = '24.11.00.000';

# The Koha plugin API reads these package variables.
our $metadata = {    ## no critic (Variables::ProhibitPackageVars)
    name            => 'Bokstaden',
    author          => 'Serge and the Bokstaden contributors',
    date_authored   => '2026-12-16',
    date_updated    => '2026-12-16',
    minimum_version => $MINIMUM_VERSION,
    maximum_version => undef,
    version         => $VERSION,
    description     => 'A privacy-first game layer for Koha: the library as a town the staff build together.',
    namespace       => 'bokstaden',
};

=head1 NAME

Koha::Plugin::Bokstaden - a game layer for Koha

=head1 DESCRIPTION

Plugin entry point. This class only wires Koha hooks to the modules that do
the work; it contains no business logic.

=head1 METHODS

=head2 new

Standard Koha plugin constructor.

=cut

sub new {
    my ($class, $args) = @_;

    $args->{metadata} = $metadata;
    $args->{metadata}->{class} = $class;

    return $class->SUPER::new($args);
}

=head2 config

Returns the validated configuration object for this instance.

=cut

sub config {
    my ($self) = @_;

    my %stored = map { $_ => scalar $self->retrieve_data($_) } Koha::Plugin::Bokstaden::Config->all_keys;

    return Koha::Plugin::Bokstaden::Config->new(\%stored);
}

=head2 tool

Renders the staff page that loads the bundled frontend.

=cut

sub tool {
    my ($self) = @_;

    my $template = $self->get_template({file => 'templates/tool.tt'});
    $template->param(
        api_base => '/api/v1/contrib/' . $self->api_namespace,

        # Koha serves static_routes under /contrib/<namespace>/static + the file's path in the bundle.
        static_base   => '/api/v1/contrib/' . $self->api_namespace . '/static/assets',
        version       => $VERSION,
        default_theme => $self->config->get('default_theme'),
        bundle        => Koha::Plugin::Bokstaden::Bundle->parse($self->mbf_read('bundle.json')),
    );

    return $self->output_html($template->output);
}

=head2 configure

Shows and saves the configuration. Saving requires POST with C<op=cud-save>
and a valid CSRF token (enforced by Koha).

=cut

sub configure {
    my ($self) = @_;

    my $cgi    = $self->{cgi};
    my $op     = $cgi->param('op') // q{};
    my $config = $self->config;
    my @errors;

    if ($op eq 'cud-save') {
        my %input = map { $_ => scalar $cgi->param($_) } Koha::Plugin::Bokstaden::Config->editable_keys;
        my ($new_config, $errors) = $config->with_changes(\%input);

        if (@{$errors}) {
            @errors = @{$errors};
        }
        else {
            $self->store_data($new_config->to_storable);
            return $self->go_home;
        }
    }

    my $template = $self->get_template({file => 'templates/configure.tt'});
    $template->param(
        config => $config->to_hashref,
        errors => \@errors,
        themes => [Koha::Plugin::Bokstaden::Config->choices('default_theme')],
    );

    return $self->output_html($template->output);
}

=head2 install

Creates the plugin tables.

=cut

sub install {
    my ($self) = @_;

    return Koha::Plugin::Bokstaden::Schema->install(
        dbh   => C4::Context->dbh,
        table => sub { $self->get_qualified_table_name(@_) },
    );
}

=head2 upgrade

Applies schema migrations between versions.

=cut

sub upgrade {
    my ($self) = @_;

    my $dbh   = C4::Context->dbh;
    my $table = sub { $self->get_qualified_table_name(@_) };

    $self->rename_preview_tables($dbh, $table);

    # On an upload through the staff interface Koha reloads only this class, so
    # Schema may still be the module of the previous version. The 0.0.1 preview
    # Schema does not know the short names and would create its old tables
    # again; the rename above already gave us every table, so skip it then.
    my $schema = 'Koha::Plugin::Bokstaden::Schema';
    return 1 unless $schema->can('table_names');

    return $schema->upgrade(dbh => $dbh, table => $table);
}

=head2 rename_preview_tables( $dbh, \&qualify )

Renames tables of the 0.0.1 previews (C<..._bokstaden_bokstaden_daily>) to
the current names (C<..._bokstaden_daily>), keeping their data. Idempotent: a
table is renamed only when the old one exists and the new one does not.
Returns the number of renamed tables.

This lives in the main class on purpose: it must be the new version's code
when Koha upgrades the plugin from an upload.

=cut

my @PREVIEW_TABLES = qw(daily quest_state town audit player);

sub rename_preview_tables {
    my ($self, $dbh, $table) = @_;

    my $exists = sub {
        my ($name) = @_;
        my $sth    = $dbh->table_info(undef, undef, $name, 'TABLE');
        my $row    = $sth->fetchrow_arrayref;
        $sth->finish;
        return $row ? 1 : 0;
    };

    my $renamed = 0;
    for my $name (@PREVIEW_TABLES) {
        my $old = $table->("bokstaden_$name");
        my $new = $table->($name);
        next if !$exists->($old) || $exists->($new);
        $dbh->do("ALTER TABLE $old RENAME TO $new");
        $renamed++;
    }
    return $renamed;
}

=head2 uninstall

Drops all plugin tables. Nothing is left behind.

=cut

sub uninstall {
    my ($self) = @_;

    return Koha::Plugin::Bokstaden::Schema->uninstall(
        dbh   => C4::Context->dbh,
        table => sub { $self->get_qualified_table_name(@_) },
    );
}

=head2 cronjob_nightly

Stores yesterday's per-branch aggregates and purges data older than the
configured retention.

=cut

sub cronjob_nightly {
    my ($self) = @_;

    my $dbh    = C4::Context->dbh;
    my $table  = sub { $self->get_qualified_table_name(@_) };
    my $config = $self->config;

    Koha::Plugin::Bokstaden::Snapshot->store_yesterday(dbh => $dbh, table => $table);
    Koha::Plugin::Bokstaden::Retention->purge(dbh => $dbh, table => $table, config => $config);

    return;
}

=head2 api_routes

=cut

sub api_routes {
    my ($self) = @_;

    return decode_json($self->mbf_read('openapi.json'));
}

=head2 api_namespace

=cut

sub api_namespace {
    return 'bokstaden';
}

=head2 static_routes

The static route specification is generated at build time from the files in
C<assets/> (see C<scripts/gen-staticapi.mjs>).

=cut

sub static_routes {
    my ($self) = @_;

    return decode_json($self->mbf_read('staticapi.json'));
}

1;
