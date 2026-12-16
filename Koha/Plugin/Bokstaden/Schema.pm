package Koha::Plugin::Bokstaden::Schema;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Schema - plugin tables and migrations

=head1 DESCRIPTION

Table names always come from Koha's C<get_qualified_table_name>, passed in as
the C<table> callback. The personal-mode table is not created here: it is
created only when a library enables personal mode (phase 2).

Koha already puts the plugin name in front of every table
(C<koha_plugin_bokstaden_daily>), so the short names here carry no
prefix of their own. Version 0.0.1 previews used C<bokstaden_daily> and so on,
which gave C<..._bokstaden_bokstaden_daily>; L</migrate> renames those.

=cut

my @TABLES = qw(daily quest_state town audit);

# Personal-mode table: created only in phase 2, but always dropped on uninstall.
my $PERSONAL = 'player';

# Short names used by the 0.0.1 previews.
my $LEGACY_PREFIX = 'bokstaden_';

sub _ddl {
    my ($t) = @_;

    return (
        "CREATE TABLE IF NOT EXISTS ${\ $t->('daily') } (
            day        DATE        NOT NULL,
            branchcode VARCHAR(10) NOT NULL,
            metric     VARCHAR(32) NOT NULL,
            value      INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (day, branchcode, metric)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('quest_state') } (
            quest_id     VARCHAR(64) NOT NULL,
            branchcode   VARCHAR(10) NOT NULL,
            completed_on DATE        NOT NULL,
            coins        INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (quest_id, branchcode, completed_on)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('town') } (
            item        VARCHAR(64) NOT NULL PRIMARY KEY,
            unlocked_on DATE        NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('audit') } (
            id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            happened_at DATETIME     NOT NULL,
            staff_id    INT          NULL,
            action      VARCHAR(64)  NOT NULL,
            details     TEXT         NULL,
            KEY happened_at (happened_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
    );
}

=head1 CLASS METHODS

=head2 install( dbh =E<gt> $dbh, table =E<gt> \&qualify )

=cut

sub install {
    my ($class, %args) = @_;

    $class->migrate(%args);
    $args{dbh}->do($_) for _ddl($args{table});
    return 1;
}

=head2 upgrade( dbh =E<gt> $dbh, table =E<gt> \&qualify )

Idempotent: re-applies C<CREATE TABLE IF NOT EXISTS>. Column changes are added
here as numbered, idempotent steps when they are needed.

=cut

sub upgrade {
    my ($class, %args) = @_;
    return $class->install(%args);
}

=head2 migrate( dbh =E<gt> $dbh, table =E<gt> \&qualify )

Renames tables from the 0.0.1 previews (doubled prefix) to the current names,
keeping their data. Idempotent: a table is renamed only when the old one
exists and the new one does not. Returns the number of renamed tables.

=cut

sub migrate {
    my ($class, %args) = @_;
    my ($dbh,   $t)    = @args{qw(dbh table)};

    my $renamed = 0;
    for my $name (@TABLES, $PERSONAL) {
        my $old = $t->($LEGACY_PREFIX . $name);
        my $new = $t->($name);
        next if !_exists($dbh, $old) || _exists($dbh, $new);
        $dbh->do("ALTER TABLE $old RENAME TO $new");
        $renamed++;
    }
    return $renamed;
}

sub _exists {
    my ($dbh, $table) = @_;
    my $sth = $dbh->table_info(undef, undef, $table, 'TABLE');
    my $row = $sth->fetchrow_arrayref;
    $sth->finish;
    return $row ? 1 : 0;
}

=head2 uninstall( dbh =E<gt> $dbh, table =E<gt> \&qualify )

Drops every plugin table, including the personal-mode table and any table
left with a 0.0.1 preview name.

=cut

sub uninstall {
    my ($class, %args) = @_;

    for my $name (@TABLES, $PERSONAL) {
        $args{dbh}->do('DROP TABLE IF EXISTS ' . $args{table}->($_)) for $name, $LEGACY_PREFIX . $name;
    }
    return 1;
}

1;
