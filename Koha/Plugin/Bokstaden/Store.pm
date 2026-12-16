package Koha::Plugin::Bokstaden::Store;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Store - shared database helpers of the plugin's own tables

=head1 DESCRIPTION

Base class for modules that write the plugin's tables. Table names come from
Koha's C<get_qualified_table_name>, passed in as the C<table> callback. The
SQL used through these helpers runs on MariaDB/MySQL and on SQLite (tests).

=head1 METHODS

=head2 new( dbh =E<gt> $dbh, table =E<gt> \&qualify, ... )

Other named arguments are kept as they are.

=cut

sub new {
    my ($class, %args) = @_;
    for my $required (qw(dbh table)) {
        die "$required is required\n" unless $args{$required};
    }
    return bless {%args}, $class;
}

=head2 t( $name )

Qualified name of a plugin table.

=cut

sub t {
    my ($self, $name) = @_;
    return $self->{table}->($name);
}

=head2 try_insert( $sql, @bind )

Runs an INSERT; returns false instead of dying when the row already exists.

=cut

sub try_insert {
    my ($self, $sql, @bind) = @_;

    my $dbh = $self->{dbh};
    local $dbh->{RaiseError} = 1;
    local $dbh->{PrintError} = 0;

    my $ok = eval { $dbh->do($sql, undef, @bind); 1 };
    return 1 if $ok;

    my $error = $@ // q{};
    return 0 if $error =~ /duplicate|unique constraint|UNIQUE/i;
    die $error;    ## no critic (ErrorHandling::RequireCarping)
}

=head2 txn( \&code )

Runs C<code> in a transaction and returns what it returns. Any error rolls
the transaction back and is raised again. Inside an outer transaction the
code simply runs.

=cut

sub txn {
    my ($self, $code) = @_;

    my $dbh = $self->{dbh};
    return $code->() if !$dbh->{AutoCommit};

    $dbh->begin_work;
    my @result;
    my $ok = eval { @result = $code->(); 1 };
    if (!$ok) {
        my $error = $@;
        $dbh->rollback;
        die $error;    ## no critic (ErrorHandling::RequireCarping)
    }
    $dbh->commit;
    return wantarray ? @result : $result[0];
}

=head2 audit( $action, $details )

Records what changed in the town. Never who changed it: C<staff_id> stays NULL.

=cut

sub audit {
    my ($self, $action, $details) = @_;

    $self->{dbh}
        ->do('INSERT INTO ' . $self->t('audit') . ' (happened_at, staff_id, action, details) VALUES (?, NULL, ?, ?)',
        undef, _now(), $action, $details);
    return;
}

sub _now {
    my @t = localtime;
    return sprintf '%04d-%02d-%02d %02d:%02d:%02d', $t[5] + 1900, $t[4] + 1, @t[3, 2, 1, 0];
}

1;
