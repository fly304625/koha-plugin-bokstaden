package Koha::Plugin::Bokstaden;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use base qw(Koha::Plugins::Base);

use C4::Context;
use Mojo::JSON qw(decode_json);

use Koha::Plugin::Bokstaden::Bundle;
use Koha::Plugin::Bokstaden::Config;
use Koha::Plugin::Bokstaden::Retention;
use Koha::Plugin::Bokstaden::Snapshot;

our $VERSION         = '0.0.3';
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

=head1 TABLES

Koha puts the plugin name in front of every table
(C<koha_plugin_bokstaden_daily>), so the short names here carry no
prefix of their own.

The table definitions and every migration live in this main class on purpose:
when a new version is uploaded through the staff interface, Koha reloads only
this class before calling C<upgrade>, so code in other modules may still be
the previous version's.

=cut

my @TABLES = qw(daily quest_state town audit wallet decor thanks);

# Personal-mode table: created only in phase 2, but always dropped on uninstall.
my $PERSONAL = 'player';

my $TABLE_OPTIONS = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

sub _ddl {
    my ($t) = @_;

    return (
        "CREATE TABLE IF NOT EXISTS ${\ $t->('daily') } (
            day        DATE        NOT NULL,
            branchcode VARCHAR(10) NOT NULL,
            metric     VARCHAR(32) NOT NULL,
            value      INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (day, branchcode, metric)
        ) $TABLE_OPTIONS",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('quest_state') } (
            quest_id     VARCHAR(64) NOT NULL,
            branchcode   VARCHAR(10) NOT NULL,
            completed_on DATE        NOT NULL,
            coins        INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (quest_id, branchcode, completed_on)
        ) $TABLE_OPTIONS",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('town') } (
            item        VARCHAR(64) NOT NULL PRIMARY KEY,
            unlocked_on DATE        NOT NULL
        ) $TABLE_OPTIONS",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('audit') } (
            id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            happened_at DATETIME     NOT NULL,
            staff_id    INT          NULL,
            action      VARCHAR(64)  NOT NULL,
            details     TEXT         NULL,
            KEY happened_at (happened_at)
        ) $TABLE_OPTIONS",

        # 0.0.3: team coins per branch. Totals only, so retention never changes a balance.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('wallet') } (
            branchcode VARCHAR(10)  NOT NULL PRIMARY KEY,
            earned     INT UNSIGNED NOT NULL DEFAULT 0,
            spent      INT UNSIGNED NOT NULL DEFAULT 0
        ) $TABLE_OPTIONS",

        # 0.0.3: cosmetic decorations on the plots of a district.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('decor') } (
            branchcode VARCHAR(10)      NOT NULL,
            slot       TINYINT UNSIGNED NOT NULL,
            item       VARCHAR(32)      NOT NULL,
            built_on   DATE             NOT NULL,
            PRIMARY KEY (branchcode, slot)
        ) $TABLE_OPTIONS",

        # 0.0.3: thanks received per branch and day. The sender is never stored.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('thanks') } (
            day        DATE         NOT NULL,
            branchcode VARCHAR(10)  NOT NULL,
            n          INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (day, branchcode)
        ) $TABLE_OPTIONS",
    );
}

=head2 table_names

Short names of every plugin table, the personal-mode table included.

=cut

sub table_names { return (@TABLES, $PERSONAL) }

=head2 install

Creates the plugin tables.

=cut

sub install {
    my ($self) = @_;

    my $dbh = C4::Context->dbh;
    $dbh->do($_) for _ddl(sub { $self->get_qualified_table_name(@_) });
    return 1;
}

=head2 upgrade

Applies the migrations, then creates any table that is still missing. Every
step is idempotent.

=over

=item 0.0.2: tables of the 0.0.1 previews are renamed (L</rename_preview_tables>).

=item 0.0.3: C<wallet>, C<decor> and C<thanks> are created.

=back

=cut

sub upgrade {
    my ($self) = @_;

    my $dbh   = C4::Context->dbh;
    my $table = sub { $self->get_qualified_table_name(@_) };

    $self->rename_preview_tables($dbh, $table);
    $dbh->do($_) for _ddl($table);
    return 1;
}

=head2 rename_preview_tables( $dbh, \&qualify )

Renames tables of the 0.0.1 previews (C<..._bokstaden_bokstaden_daily>) to
the current names (C<..._bokstaden_daily>), keeping their data. Idempotent: a
table is renamed only when the old one exists and the new one does not.
Returns the number of renamed tables.

=cut

my @PREVIEW_TABLES = qw(daily quest_state town audit player);

sub rename_preview_tables {
    my ($self, $dbh, $table) = @_;

    my $renamed = 0;
    for my $name (@PREVIEW_TABLES) {
        my $old = $table->("bokstaden_$name");
        my $new = $table->($name);
        next if !_table_exists($dbh, $old) || _table_exists($dbh, $new);
        $dbh->do("ALTER TABLE $old RENAME TO $new");
        $renamed++;
    }
    return $renamed;
}

sub _table_exists {
    my ($dbh, $name) = @_;
    my $sth = $dbh->table_info(undef, undef, $name, 'TABLE');
    my $row = $sth->fetchrow_arrayref;
    $sth->finish;
    return $row ? 1 : 0;
}

=head2 uninstall

Drops all plugin tables, the personal-mode table and any table left with a
0.0.1 preview name. Nothing is left behind.

=cut

sub uninstall {
    my ($self) = @_;

    $self->drop_tables(C4::Context->dbh, sub { $self->get_qualified_table_name(@_) });
    return 1;
}

=head2 drop_tables( $dbh, \&qualify )

=cut

sub drop_tables {
    my ($self, $dbh, $table) = @_;

    for my $name (@TABLES, $PERSONAL) {
        $dbh->do('DROP TABLE IF EXISTS ' . $table->($_)) for $name, "bokstaden_$name";
    }
    return;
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
