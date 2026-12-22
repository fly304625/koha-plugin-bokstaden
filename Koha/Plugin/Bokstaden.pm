package Koha::Plugin::Bokstaden;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use base qw(Koha::Plugins::Base);

use C4::Context;
use Mojo::JSON qw(decode_json);

use Koha::Plugin::Bokstaden::Bundle;
use Koha::Plugin::Bokstaden::Config;
use Koha::Plugin::Bokstaden::Game;
use Koha::Plugin::Bokstaden::Metrics;
use Koha::Plugin::Bokstaden::Retention;
use Koha::Plugin::Bokstaden::Screens;
use Koha::Plugin::Bokstaden::Snapshot;
use Koha::Plugin::Bokstaden::Town;

our $VERSION         = '0.0.10';
our $MINIMUM_VERSION = '24.11.00.000';

# The Koha plugin API reads these package variables.
our $metadata = {    ## no critic (Variables::ProhibitPackageVars)
    name            => 'Bokstaden',
    author          => 'Serge and the Bokstaden contributors',
    date_authored   => '2026-12-16',
    date_updated    => '2026-12-22',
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

=head2 game

The town game on this instance's tables and Koha's live data.

=cut

sub game {
    my ($self) = @_;

    my $dbh = C4::Context->dbh;
    return Koha::Plugin::Bokstaden::Game->new(
        dbh     => $dbh,
        table   => sub { $self->get_qualified_table_name(@_) },
        metrics => Koha::Plugin::Bokstaden::Metrics->new(dbh => $dbh),
        config  => $self->config,
    );
}

=head2 town

Thanks between branch teams.

=cut

sub town {
    my ($self) = @_;
    my $config = $self->config;
    return Koha::Plugin::Bokstaden::Town->new(
        dbh         => C4::Context->dbh,
        table       => sub { $self->get_qualified_table_name(@_) },
        per_day     => $config->get('thanks_per_day'),
        per_session => $config->get('thanks_mode') eq 'session' ? 1 : 0,
    );
}

=head2 screens

Lobby screens and their links.

=cut

sub screens {
    my ($self) = @_;
    return Koha::Plugin::Bokstaden::Screens->new(
        dbh   => C4::Context->dbh,
        table => sub { $self->get_qualified_table_name(@_) },
    );
}

=head2 display_path

Where a lobby screen's page is served; its secret goes after C<#t=>.

=cut

sub display_path {
    my ($self) = @_;
    return '/api/v1/contrib/' . $self->api_namespace . '/static/assets/display.html';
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

Shows and saves the configuration and the lobby screens. Every change is a
POST with an C<op> that starts with C<cud->, so Koha checks its CSRF token:
C<cud-save> (settings), C<cud-screen-add>, C<cud-screen-update>,
C<cud-screen-new-link> and C<cud-screen-remove>. A new link is shown once,
on the page that answers the change, and is not kept anywhere.

=cut

sub configure {
    my ($self) = @_;

    my $cgi    = $self->{cgi};
    my $op     = $cgi->param('op') // q{};
    my $config = $self->config;
    my (@errors, @screen_errors, $new_link);

    my $branches = Koha::Plugin::Bokstaden::Metrics->new(dbh => C4::Context->dbh)->branches;
    my @themes   = Koha::Plugin::Bokstaden::Config->choices('default_theme');
    my $screens  = $self->screens;

    if ($op eq 'cud-save') {
        my %input = map { $_ => scalar $cgi->param($_) } Koha::Plugin::Bokstaden::Config->editable_keys;
        my ($new_config, $errors) = $config->with_changes(\%input);

        if (@{$errors}) {
            @errors = @{$errors};
        }
        else {
            $self->store_data($new_config->to_storable);
            $self->town->forget_all_marks if $new_config->get('thanks_mode') ne 'session';
            return $self->go_home;
        }
    }
    elsif ($op =~ /\Acud-screen-/xms) {
        my $known  = {branches => [map { $_->{code} } @{$branches}], themes => \@themes};
        my $result = _change_screen($screens, $op, $cgi, $known);
        $new_link      = $result->{link};
        @screen_errors = @{$result->{errors} // []};
    }

    my $base = C4::Context->preference('staffClientBaseURL') // q{};
    $base =~ s{/+\z}{}xms;

    my $template = $self->get_template({file => 'templates/configure.tt'});
    $template->param(
        config        => $config->to_hashref,
        errors        => \@errors,
        themes        => \@themes,
        thanks_modes  => [Koha::Plugin::Bokstaden::Config->choices('thanks_mode')],
        branches      => $branches,
        screens       => $screens->list,
        screen_errors => \@screen_errors,
        new_link      => $new_link ? $base . $self->display_path . '#t=' . $new_link : undef,
    );

    return $self->output_html($template->output);
}

# One change to the lobby screens. Returns { link => $new_secret } or { errors => [ field... ] }.
sub _change_screen {
    my ($screens, $op, $cgi, $known) = @_;

    my $id = $cgi->param('screen') // q{};
    $id = $id =~ /\A[0-9]{1,9}\z/xms ? 0 + $id : 0;
    my $missing = {errors => ['screen']};

    if ($op eq 'cud-screen-new-link') {
        my $token = $screens->new_link($id) or return $missing;
        return {link => $token};
    }
    if ($op eq 'cud-screen-remove') {
        return $screens->remove($id) ? {} : $missing;
    }

    my ($settings, $errors)
        = Koha::Plugin::Bokstaden::Screens->validate(
        {map { $_ => scalar $cgi->param($_) } qw(label branchcode theme rotate names)},
        %{$known});
    return {errors => $errors} if @{$errors};

    if ($op eq 'cud-screen-add') {
        my (undef, $token) = $screens->add($settings);
        return {link => $token};
    }
    if ($op eq 'cud-screen-update') {
        return $screens->update($id, $settings) ? {} : $missing;
    }
    return {errors => ['op']};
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

my @TABLES = qw(daily town audit thanks stock plot helper task storm season thanks_key thanks_mark screen);

# Tables of earlier versions: migrated by upgrade() and always dropped on uninstall.
my @LEGACY = qw(quest_state wallet decor);

# Personal-mode table: created only in phase 2, but always dropped on uninstall.
my $PERSONAL = 'player';

# Tables of the 0.0.1 previews, renamed by upgrade().
my @PREVIEW_TABLES = qw(daily quest_state town audit player);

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

        # 0.0.3: thanks received per branch and day. The sender is never stored.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('thanks') } (
            day        DATE         NOT NULL,
            branchcode VARCHAR(10)  NOT NULL,
            n          INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (day, branchcode)
        ) $TABLE_OPTIONS",

        # 0.0.4: resources of each branch team. Totals only.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('stock') } (
            branchcode  VARCHAR(10)  NOT NULL PRIMARY KEY,
            light       INT UNSIGNED NOT NULL DEFAULT 0,
            bricks      INT UNSIGNED NOT NULL DEFAULT 0,
            cargo       INT UNSIGNED NOT NULL DEFAULT 0,
            sparks      INT UNSIGNED NOT NULL DEFAULT 0,
            lamp_street TINYINT      NOT NULL DEFAULT 0,
            workshop_on DATE         NULL
        ) $TABLE_OPTIONS",

        # 0.0.4: the plots of a district: a building site (with what was paid) or a building.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('plot') } (
            branchcode VARCHAR(10)      NOT NULL,
            slot       TINYINT UNSIGNED NOT NULL,
            state      VARCHAR(8)       NOT NULL,
            item       VARCHAR(32)      NOT NULL,
            light      INT UNSIGNED     NOT NULL DEFAULT 0,
            bricks     INT UNSIGNED     NOT NULL DEFAULT 0,
            cargo      INT UNSIGNED     NOT NULL DEFAULT 0,
            sparks     INT UNSIGNED     NOT NULL DEFAULT 0,
            since      DATE             NOT NULL,
            PRIMARY KEY (branchcode, slot)
        ) $TABLE_OPTIONS",

        # 0.0.4: branches that helped build a shared site (the town hall).
        "CREATE TABLE IF NOT EXISTS ${\ $t->('helper') } (
            branchcode VARCHAR(10)      NOT NULL,
            slot       TINYINT UNSIGNED NOT NULL,
            helper     VARCHAR(10)      NOT NULL,
            PRIMARY KEY (branchcode, slot, helper)
        ) $TABLE_OPTIONS",

        # 0.0.4: today's tasks of each branch.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('task') } (
            day         DATE         NOT NULL,
            branchcode  VARCHAR(10)  NOT NULL,
            page        VARCHAR(16)  NOT NULL,
            start_value INT UNSIGNED NOT NULL,
            need        INT UNSIGNED NOT NULL,
            done        TINYINT      NOT NULL DEFAULT 0,
            PRIMARY KEY (day, branchcode, page)
        ) $TABLE_OPTIONS",

        # 0.0.4: the storm of each week (kind NULL: a calm week).
        "CREATE TABLE IF NOT EXISTS ${\ $t->('storm') } (
            week        DATE             NOT NULL PRIMARY KEY,
            kind        VARCHAR(16)      NULL,
            start_value INT UNSIGNED     NOT NULL DEFAULT 0,
            need        INT UNSIGNED     NOT NULL DEFAULT 0,
            dam         INT UNSIGNED     NOT NULL DEFAULT 0,
            choice      VARCHAR(64)      NOT NULL DEFAULT '',
            outcome     VARCHAR(8)       NULL,
            progress    TINYINT UNSIGNED NULL,
            reward      VARCHAR(32)      NULL,
            chapter     INT UNSIGNED     NULL
        ) $TABLE_OPTIONS",

        # 0.0.4: the season (one row).
        "CREATE TABLE IF NOT EXISTS ${\ $t->('season') } (
            id          TINYINT UNSIGNED NOT NULL PRIMARY KEY,
            number      INT UNSIGNED     NOT NULL,
            started     DATE             NOT NULL,
            city_level  INT UNSIGNED     NOT NULL DEFAULT 1,
            wins        INT UNSIGNED     NOT NULL DEFAULT 0,
            hall_branch VARCHAR(10)      NULL
        ) $TABLE_OPTIONS",

        # 0.0.4: the random key of the day for thanks marks; deleted when the day changes.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('thanks_key') } (
            day DATE     NOT NULL PRIMARY KEY,
            k   CHAR(64) NOT NULL
        ) $TABLE_OPTIONS",

        # 0.0.4: one mark per session and thanked branch, without the session or the branch.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('thanks_mark') } (
            day  DATE         NOT NULL,
            mark VARCHAR(100) NOT NULL,
            PRIMARY KEY (day, mark)
        ) $TABLE_OPTIONS",

        # 0.0.8: lobby screens. Only the digest of a screen's secret is stored, never the secret.
        "CREATE TABLE IF NOT EXISTS ${\ $t->('screen') } (
            id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            label        VARCHAR(64)  NOT NULL,
            token_digest VARCHAR(100) NOT NULL UNIQUE,
            branchcode   VARCHAR(10)  NULL,
            theme        VARCHAR(16)  NULL,
            rotate       TINYINT      NOT NULL DEFAULT 1,
            names        TINYINT      NOT NULL DEFAULT 1,
            created_on   DATE         NOT NULL,
            last_seen    DATETIME     NULL
        ) $TABLE_OPTIONS",
    );
}

=head2 table_definitions( \&qualify )

The C<CREATE TABLE> statements of every current table.

=cut

sub table_definitions {
    my ($class, $table) = @_;
    return _ddl($table);
}

=head2 table_names

Short names of every plugin table, the personal-mode table included.

=cut

sub table_names { return (@TABLES, $PERSONAL) }

=head2 install

Takes over an install of 0.0.6 or earlier, which used another class name
(L</adopt_earlier_install>), then creates the plugin tables and applies every
migration, as L</upgrade> does.

=cut

sub install {
    my ($self) = @_;

    $self->adopt_earlier_install(C4::Context->dbh, sub { $self->get_qualified_table_name(@_) });
    return $self->upgrade;
}

=head2 adopt_earlier_install( $dbh, \&qualify )

Versions up to 0.0.6 were published under a class name of the form
C<Koha::Plugin::Com::E<lt>nameE<gt>::Bokstaden>. Such an install is taken
over only when it is Bokstaden's own: its installed version is one of
0.0.1 to 0.0.6 and it has Bokstaden's C<daily> table, so another plugin that
happens to have the same last name is left alone. Its tables are renamed to this class's names with
their data, its settings are copied (Koha's own C<__...__> keys excepted),
and it is disabled, so that the two never serve the same routes. The old
plugin can then be uninstalled: its tables are already gone, so nothing is
lost. Idempotent: a table is renamed only when the old one exists and the new
one does not, and a setting is copied only when this class has none.
Returns the number of renamed tables.

=cut

my $EARLIER_CLASS = 'Koha::Plugin::Com::%::Bokstaden';

sub adopt_earlier_install {
    my ($self, $dbh, $table) = @_;

    my $own = ref $self || $self;
    my $classes
        = $dbh->selectcol_arrayref(
        'SELECT DISTINCT plugin_class FROM plugin_data WHERE plugin_class LIKE ? AND plugin_class <> ?',
        undef, $EARLIER_CLASS, $own);

    my $renamed = 0;
    for my $class (@{$classes}) {
        my $prefix = lc join q{_}, split /::/xms, $class;
        next if !_is_earlier_bokstaden($dbh, $class, $prefix);
        for my $name (@TABLES, @LEGACY, $PERSONAL, map {"bokstaden_$_"} @PREVIEW_TABLES) {
            my ($old, $new) = ("${prefix}_$name", $table->($name));
            next if !_table_exists($dbh, $old) || _table_exists($dbh, $new);
            $dbh->do("ALTER TABLE $old RENAME TO $new");
            $renamed++;
        }

        my $settings = $dbh->selectall_arrayref(
            q{SELECT plugin_key, plugin_value FROM plugin_data WHERE plugin_class = ? AND plugin_key NOT LIKE '!_!_%' ESCAPE '!'},
            undef, $class
        );
        for my $row (@{$settings}) {
            my ($key, $value) = @{$row};
            next if defined $self->retrieve_data($key);
            $self->store_data({$key => $value});
        }

        $dbh->do(q{UPDATE plugin_data SET plugin_value = '0' WHERE plugin_class = ? AND plugin_key = '__ENABLED__'},
            undef, $class);
    }
    return $renamed;
}

# An install of Bokstaden 0.0.1 to 0.0.6: its version, and its daily table
# under the 0.0.1 preview name or the later one.
sub _is_earlier_bokstaden {
    my ($dbh, $class, $prefix) = @_;

    my ($version)
        = $dbh->selectrow_array(
        q{SELECT plugin_value FROM plugin_data WHERE plugin_class = ? AND plugin_key = '__INSTALLED_VERSION__'},
        undef, $class);
    return 0 if ($version // q{}) !~ /\A0[.]0[.][1-6]\z/xms;
    return (_table_exists($dbh, "${prefix}_daily") || _table_exists($dbh, "${prefix}_bokstaden_daily")) ? 1 : 0;
}

=head2 upgrade

Applies the migrations, then creates any table that is still missing. Every
step is idempotent.

=over

=item 0.0.2: tables of the 0.0.1 previews are renamed (L</rename_preview_tables>).

=item 0.0.3: C<wallet>, C<decor> and C<thanks> are created.

=item 0.0.4: the town game's tables are created, decorations and coins move
into it (L</migrate_decorations>) and C<quest_state>, C<wallet> and C<decor>
are dropped.

=item 0.0.5: thanks are limited per receiving branch by default; the session
marks of 0.0.4 are deleted unless the library chose the C<session> mode
(L</forget_thanks_marks>).

=item 0.0.7: an install made under the class name of 0.0.6 and earlier is
taken over by L</install> (L</adopt_earlier_install>).

=item 0.0.8: the C<screen> table of lobby screens is created.

=back

=cut

sub upgrade {
    my ($self) = @_;

    my $dbh   = C4::Context->dbh;
    my $table = sub { $self->get_qualified_table_name(@_) };

    $self->rename_preview_tables($dbh, $table);
    $dbh->do($_) for _ddl($table);
    $self->migrate_decorations($dbh, $table);
    $self->forget_thanks_marks($dbh, $table);
    return 1;
}

=head2 forget_thanks_marks( $dbh, \&qualify )

0.0.4 to 0.0.5: thanks are limited per receiving branch only, unless the
library chose the C<session> mode. In that default case the session marks
and keys of 0.0.4 are deleted. Reads the stored setting directly, because
on upgrade the other modules may still be the previous version's.

=cut

sub forget_thanks_marks {
    my ($self, $dbh, $table) = @_;

    return if ($self->retrieve_data('thanks_mode') // q{}) eq 'session';
    for my $name (qw(thanks_key thanks_mark)) {
        $dbh->do('DELETE FROM ' . $table->($name)) if _table_exists($dbh, $table->($name));
    }
    return;
}

=head2 rename_preview_tables( $dbh, \&qualify )

Renames tables of the 0.0.1 previews (C<..._bokstaden_bokstaden_daily>) to
the current names (C<..._bokstaden_daily>), keeping their data. Idempotent: a
table is renamed only when the old one exists and the new one does not.
Returns the number of renamed tables.

=cut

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

=head2 migrate_decorations( $dbh, \&qualify )

0.0.3 to 0.0.4: every decoration becomes a building on the same plot (bench
and flowers become a reading garden), and every 10 team coins become one
spark. Then the old C<decor>, C<wallet> and C<quest_state> tables are dropped.
Idempotent: does nothing once they are gone.

=cut

my %DECOR_TO_BUILDING
    = (bench => 'garden', flowers => 'garden', fountain => 'fountain', gazebo => 'gazebo', statue => 'statue');

sub migrate_decorations {
    my ($self, $dbh, $table) = @_;

    my ($decor, $wallet, $plot, $stock) = map { $table->($_) } qw(decor wallet plot stock);
    if (_table_exists($dbh, $decor)) {
        my $rows = $dbh->selectall_arrayref("SELECT branchcode, slot, item, built_on FROM $decor");
        for my $row (@{$rows}) {
            my ($branch, $slot, $item, $day) = @{$row};
            next
                if $dbh->selectrow_array("SELECT COUNT(*) FROM $plot WHERE branchcode = ? AND slot = ?",
                undef, $branch, $slot);
            $dbh->do("INSERT INTO $plot (branchcode, slot, state, item, since) VALUES (?, ?, 'built', ?, ?)",
                undef, $branch, $slot, $DECOR_TO_BUILDING{$item} // 'garden', $day);
        }
    }
    if (_table_exists($dbh, $wallet)) {
        my $rows = $dbh->selectall_arrayref("SELECT branchcode, earned - spent FROM $wallet");
        for my $row (@{$rows}) {
            my ($branch, $coins) = @{$row};
            next if $dbh->selectrow_array("SELECT COUNT(*) FROM $stock WHERE branchcode = ?", undef, $branch);
            $dbh->do("INSERT INTO $stock (branchcode, sparks) VALUES (?, ?)", undef, $branch, int(($coins // 0) / 10));
        }
    }
    $dbh->do("DROP TABLE IF EXISTS $_") for map { $table->($_) } @LEGACY;
    return;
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

    for my $name (@TABLES, @LEGACY, $PERSONAL) {
        $dbh->do('DROP TABLE IF EXISTS ' . $table->($_)) for $name, "bokstaden_$name";
    }
    return;
}

=head2 cronjob_nightly

Stores yesterday's per-branch aggregates, moves the game to the new day
(income, tasks, the week's storm), forgets yesterday's thanks marks and
purges data older than the configured retention.

=cut

sub cronjob_nightly {
    my ($self) = @_;

    my $dbh    = C4::Context->dbh;
    my $table  = sub { $self->get_qualified_table_name(@_) };
    my $config = $self->config;

    Koha::Plugin::Bokstaden::Snapshot->store_yesterday(dbh => $dbh, table => $table);
    my $game = $self->game;
    $game->tick;
    my $town = $self->town;
    if   ($config->get('thanks_mode') eq 'session') { $town->forget_marks($game->today) }
    else                                            { $town->forget_all_marks }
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
