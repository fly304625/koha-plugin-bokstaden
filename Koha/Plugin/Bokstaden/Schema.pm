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

=cut

my @TABLES = qw(bokstaden_daily bokstaden_quest_state bokstaden_town bokstaden_audit);

sub _ddl {
    my ($t) = @_;

    return (
        "CREATE TABLE IF NOT EXISTS ${\ $t->('bokstaden_daily') } (
            day        DATE        NOT NULL,
            branchcode VARCHAR(10) NOT NULL,
            metric     VARCHAR(32) NOT NULL,
            value      INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (day, branchcode, metric)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('bokstaden_quest_state') } (
            quest_id     VARCHAR(64) NOT NULL,
            branchcode   VARCHAR(10) NOT NULL,
            completed_on DATE        NOT NULL,
            coins        INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (quest_id, branchcode, completed_on)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('bokstaden_town') } (
            item        VARCHAR(64) NOT NULL PRIMARY KEY,
            unlocked_on DATE        NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS ${\ $t->('bokstaden_audit') } (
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

=head2 uninstall( dbh =E<gt> $dbh, table =E<gt> \&qualify )

Drops every plugin table, including the personal-mode table if it exists.

=cut

sub uninstall {
    my ($class, %args) = @_;

    $args{dbh}->do('DROP TABLE IF EXISTS ' . $args{table}->($_)) for @TABLES, 'bokstaden_player';
    return 1;
}

1;
