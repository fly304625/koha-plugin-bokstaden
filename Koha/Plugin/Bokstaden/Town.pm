package Koha::Plugin::Bokstaden::Town;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Town - team coins, decorations and thanks

=head1 DESCRIPTION

Everything here belongs to a branch team, never to a person: no staff or
patron identifier is read or stored. Coins are earned when a quest is done
(once per quest, branch and day) and spent on cosmetic decorations in the
team's own district. Thanks are counted per receiving branch and day; who
sent them is not stored.

All SQL uses placeholders; table names come from Koha's
C<get_qualified_table_name>, passed in as the C<table> callback. The SQL is
plain enough to run on MariaDB/MySQL and on SQLite (tests).

=cut

# Decoration catalogue: id => cost in coins. Order is the display order.
my @CATALOG = ([bench => 20], [flowers => 30], [fountain => 60], [gazebo => 90], [statue => 120],);
my %COST    = map { @{$_} } @CATALOG;

# Plots per district for decorations.
use constant SLOTS => 6;

# Thanks one branch can receive per day (a guard against runaway clicking).
use constant THANKS_PER_DAY => 50;

=head1 CLASS METHODS

=head2 catalog

Returns C<[ { id, cost } ]> in display order.

=cut

sub catalog {
    return [map { {id => $_->[0], cost => $_->[1]} } @CATALOG];
}

=head2 new( dbh =E<gt> $dbh, table =E<gt> \&qualify )

=cut

sub new {
    my ($class, %args) = @_;
    for my $required (qw(dbh table)) {
        die "$required is required\n" unless $args{$required};
    }
    return bless {dbh => $args{dbh}, table => $args{table}}, $class;
}

=head1 METHODS

=head2 record_quests( $day, { $branch =E<gt> [ $quest, ... ] } )

Stores quests with status C<done> for C<$day> (C<YYYY-MM-DD>) and credits
their coins to the branch wallet. A quest counts once per branch and day, so
calling this again is harmless. Returns the number of new completions.

=cut

sub record_quests {
    my ($self, $day, $by_branch) = @_;

    my $dbh   = $self->{dbh};
    my $state = $self->_t('quest_state');
    my $new   = 0;

    for my $branch (sort keys %{$by_branch}) {
        for my $quest (grep { $_->{status} eq 'done' } @{$by_branch->{$branch}}) {
            my $coins = $quest->{reward}{coins} // 0;
            my $inserted
                = $self->_try_insert(
                "INSERT INTO $state (quest_id, branchcode, completed_on, coins) VALUES (?, ?, ?, ?)",
                $quest->{id}, $branch, $day, $coins);
            next unless $inserted;
            $self->_earn($branch, $coins);
            $new++;
        }
    }
    return $new;
}

=head2 balances

Returns C<{ $branch =E<gt> coins }> for every branch that has a wallet.

=cut

sub balances {
    my ($self) = @_;

    my $rows = $self->{dbh}->selectall_arrayref('SELECT branchcode, earned - spent FROM ' . $self->_t('wallet'));
    return {map { $_->[0] => $_->[1] } @{$rows}};
}

=head2 decorations

Returns C<{ $branch =E<gt> [ { slot, item } ] }>, ordered by slot.

=cut

sub decorations {
    my ($self) = @_;

    my $rows = $self->{dbh}
        ->selectall_arrayref('SELECT branchcode, slot, item FROM ' . $self->_t('decor') . ' ORDER BY branchcode, slot');

    my %decor;
    push @{$decor{$_->[0]}}, {slot => 0 + $_->[1], item => $_->[2]} for @{$rows};
    return \%decor;
}

=head2 build( branch =E<gt> $code, slot =E<gt> $n, item =E<gt> $id, day =E<gt> $day )

Builds a decoration on a free plot and pays for it from the branch wallet.
Returns C<{ ok =E<gt> 1, coins =E<gt> $balance }> or C<{ error =E<gt> $reason }>,
where the reason is C<item>, C<slot>, C<taken> or C<coins>.

=cut

sub build {
    my ($self, %args) = @_;

    my ($branch, $slot, $item, $day) = @args{qw(branch slot item day)};
    my $cost = $COST{$item // q{}};
    return {error => 'item'} unless defined $cost;
    my $slot_ok = defined $slot && $slot =~ /\A[0-9]+\z/ && $slot < SLOTS;
    return {error => 'slot'} if !$slot_ok;

    my $dbh    = $self->{dbh};
    my $decor  = $self->_t('decor');
    my $wallet = $self->_t('wallet');

    my ($taken)
        = $dbh->selectrow_array("SELECT COUNT(*) FROM $decor WHERE branchcode = ? AND slot = ?", undef, $branch, $slot);
    return {error => 'taken'} if $taken;

    # Pay first, in one statement, so two builds can never overspend.
    my $paid = $dbh->do("UPDATE $wallet SET spent = spent + ? WHERE branchcode = ? AND earned >= spent + ?",
        undef, $cost, $branch, $cost);
    return {error => 'coins'} if !$paid || $paid == 0;

    my $built = $self->_try_insert("INSERT INTO $decor (branchcode, slot, item, built_on) VALUES (?, ?, ?, ?)",
        $branch, $slot, $item, $day);
    if (!$built) {
        $dbh->do("UPDATE $wallet SET spent = spent - ? WHERE branchcode = ?", undef, $cost, $branch);
        return {error => 'taken'};
    }

    $self->_audit('decor.build', "$branch $slot $item");
    return {ok => 1, coins => $self->balances->{$branch} // 0};
}

=head2 remove( branch =E<gt> $code, slot =E<gt> $n )

Clears a plot. Coins are not refunded. Returns true if something was removed.

=cut

sub remove {
    my ($self, %args) = @_;

    my $removed = $self->{dbh}->do('DELETE FROM ' . $self->_t('decor') . ' WHERE branchcode = ? AND slot = ?',
        undef, $args{branch}, $args{slot});
    return 0 if !$removed || $removed == 0;

    $self->_audit('decor.remove', "$args{branch} $args{slot}");
    return 1;
}

=head2 thank( to =E<gt> $code, day =E<gt> $day )

Adds one thanks for branch C<$code> on C<$day>. Returns true, or false when
the branch already has C<THANKS_PER_DAY> thanks that day.

=cut

sub thank {
    my ($self, %args) = @_;

    my ($to, $day) = @args{qw(to day)};
    my $dbh    = $self->{dbh};
    my $thanks = $self->_t('thanks');

    for (1 .. 2) {
        my $updated = $dbh->do("UPDATE $thanks SET n = n + 1 WHERE day = ? AND branchcode = ? AND n < ?",
            undef, $day, $to, THANKS_PER_DAY);
        return 1 if $updated && $updated > 0;

        my ($exists)
            = $dbh->selectrow_array("SELECT COUNT(*) FROM $thanks WHERE day = ? AND branchcode = ?", undef, $day, $to);
        return 0 if $exists;

        return 1 if $self->_try_insert("INSERT INTO $thanks (day, branchcode, n) VALUES (?, ?, 1)", $day, $to);

        # Another request inserted the row first: update it on the second pass.
    }
    return 0;
}

=head2 thanks_since( $day )

Returns C<{ $branch =E<gt> n }>: thanks received on or after C<$day>.

=cut

sub thanks_since {
    my ($self, $day) = @_;

    my $rows
        = $self->{dbh}->selectall_arrayref(
        'SELECT branchcode, SUM(n) FROM ' . $self->_t('thanks') . ' WHERE day >= ? GROUP BY branchcode',
        undef, $day);
    return {map { $_->[0] => 0 + $_->[1] } @{$rows}};
}

sub _earn {
    my ($self, $branch, $coins) = @_;

    my $dbh    = $self->{dbh};
    my $wallet = $self->_t('wallet');

    for (1 .. 2) {
        my $updated = $dbh->do("UPDATE $wallet SET earned = earned + ? WHERE branchcode = ?", undef, $coins, $branch);
        return if $updated && $updated > 0;
        return
            if $self->_try_insert("INSERT INTO $wallet (branchcode, earned, spent) VALUES (?, ?, 0)", $branch, $coins);
    }
    die "Could not credit coins to branch $branch\n";
}

# Runs an INSERT; returns false instead of dying when the row already exists.
sub _try_insert {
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

sub _audit {
    my ($self, $action, $details) = @_;

    # No staff identifier: the audit trail records what changed in the town, not who changed it.
    $self->{dbh}
        ->do('INSERT INTO ' . $self->_t('audit') . ' (happened_at, staff_id, action, details) VALUES (?, NULL, ?, ?)',
        undef, _now(), $action, $details);
    return;
}

sub _now {
    my @t = localtime;
    return sprintf '%04d-%02d-%02d %02d:%02d:%02d', $t[5] + 1900, $t[4] + 1, @t[3, 2, 1, 0];
}

sub _t {
    my ($self, $name) = @_;
    return $self->{table}->($name);
}

1;
