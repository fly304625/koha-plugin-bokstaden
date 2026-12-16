package Koha::Plugin::Bokstaden::Town;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use base qw(Koha::Plugin::Bokstaden::Store);

use Koha::Plugin::Bokstaden::Crypto qw(generate_key pseudonym);

=head1 NAME

Koha::Plugin::Bokstaden::Town - thanks between branch teams

=head1 DESCRIPTION

Thanks are counted per receiving branch and day; who sent them is not stored.
A branch can receive at most C<per_day> thanks a day. The browser remembers
which branches it thanked today, so the button is offered once.

Only when the library chooses the C<session> mode does the server also allow
one thanks per login session and branch a day. To check that without keeping
who thanked whom, it stores a mark: the HMAC of the session id and the
receiving branch under a random key of the day. The key and the marks are
deleted when the day changes, after which a mark can no longer be linked to
any session. While the day lasts, someone with both the database and Koha's
session table could still link a mark to a session; the configuration page
says so next to the choice.

=cut

# Thanks one branch can receive per day when the configuration does not say.
use constant THANKS_PER_DAY => 20;

=head1 METHODS

=head2 new( dbh =E<gt> $dbh, table =E<gt> \&qualify, [ per_day =E<gt> $n ], [ per_session =E<gt> 0|1 ], [ random =E<gt> $path ] )

C<per_day> is the daily limit per receiving branch (default C<THANKS_PER_DAY>).
C<per_session> switches on the once-a-day check per login session.
C<random> is the random source for the key of the day (tests only).

=head2 thank( to =E<gt> $code, day =E<gt> $day, [ session =E<gt> $id ] )

Adds one thanks for branch C<$code> on C<$day>. Returns C<{ ok =E<gt> 1 }>
or C<{ error =E<gt> 'limit' }> (the branch has C<per_day> thanks today).
With C<per_session> also C<{ error =E<gt> 'again' }> (this session already
thanked that branch today); without a session (API clients) only the daily
limit applies.

=cut

sub thank {
    my ($self, %args) = @_;

    my ($to, $day, $session) = @args{qw(to day session)};
    return $self->txn(sub {
        my $mark;
        if ($self->{per_session} && defined $session && length $session) {
            $mark = pseudonym($self->_key_of($day), "$session\0$to");
            return {error => 'again'}
                unless $self->try_insert('INSERT INTO ' . $self->t('thanks_mark') . ' (day, mark) VALUES (?, ?)', $day,
                $mark);
        }
        return {ok => 1} if $self->_count($to, $day);

        # Over the limit: this thanks did not count, so it leaves no mark either.
        $self->{dbh}->do('DELETE FROM ' . $self->t('thanks_mark') . ' WHERE day = ? AND mark = ?', undef, $day, $mark)
            if $mark;
        return {error => 'limit'};
    });
}

=head2 thanks_since( $day )

Returns C<{ $branch =E<gt> n }>: thanks received on or after C<$day>.

=cut

sub thanks_since {
    my ($self, $day) = @_;

    my $rows
        = $self->{dbh}->selectall_arrayref(
        'SELECT branchcode, SUM(n) FROM ' . $self->t('thanks') . ' WHERE day >= ? GROUP BY branchcode',
        undef, $day);
    return {map { $_->[0] => 0 + $_->[1] } @{$rows}};
}

=head2 forget_marks( $today )

Deletes the keys and marks of earlier days. Run by L</thank> and nightly.

=head2 forget_all_marks

Deletes every key and mark. Used when the library does not use the
C<session> mode, so no mark outlives the switch.

=cut

sub forget_marks {
    my ($self, $today) = @_;
    $self->{dbh}->do('DELETE FROM ' . $self->t($_) . ' WHERE day < ?', undef, $today) for qw(thanks_key thanks_mark);
    return;
}

sub forget_all_marks {
    my ($self) = @_;
    $self->{dbh}->do('DELETE FROM ' . $self->t($_)) for qw(thanks_key thanks_mark);
    return;
}

# The random key of the day: created once, by whichever request comes first.
sub _key_of {
    my ($self, $day) = @_;

    my $keys = $self->t('thanks_key');
    my ($key) = $self->{dbh}->selectrow_array("SELECT k FROM $keys WHERE day = ?", undef, $day);
    return pack 'H*', $key if $key;

    $self->forget_marks($day);
    $self->try_insert("INSERT INTO $keys (day, k) VALUES (?, ?)",
        $day, unpack 'H*', generate_key($self->{random} // '/dev/urandom'));
    ($key) = $self->{dbh}->selectrow_array("SELECT k FROM $keys WHERE day = ?", undef, $day);
    return pack 'H*', $key;
}

sub _count {
    my ($self, $to, $day) = @_;

    my $dbh    = $self->{dbh};
    my $thanks = $self->t('thanks');

    for (1 .. 2) {
        my $updated = $dbh->do("UPDATE $thanks SET n = n + 1 WHERE day = ? AND branchcode = ? AND n < ?",
            undef, $day, $to, $self->{per_day} // THANKS_PER_DAY);
        return 1 if $updated && $updated > 0;

        my ($exists)
            = $dbh->selectrow_array("SELECT COUNT(*) FROM $thanks WHERE day = ? AND branchcode = ?", undef, $day, $to);
        return 0 if $exists;

        return 1 if $self->try_insert("INSERT INTO $thanks (day, branchcode, n) VALUES (?, ?, 1)", $day, $to);

        # Another request inserted the row first: update it on the second pass.
    }
    return 0;
}

1;
