package Koha::Plugin::Bokstaden::Screens;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use base qw(Koha::Plugin::Bokstaden::Store);

use POSIX qw(strftime);

use Koha::Plugin::Bokstaden::Crypto qw(random_token token_digest);

=head1 NAME

Koha::Plugin::Bokstaden::Screens - lobby screens and their secret links

=head1 DESCRIPTION

A lobby screen shows the town without a staff login. Each screen has its own
secret: 32 random bytes, handed out once as part of the screen's link and
never stored. The table keeps only its digest
(L<Koha::Plugin::Bokstaden::Crypto/token_digest>), so the database alone
gives no working link. A screen stops working as soon as it is removed or
gets a new link.

Each screen has its own settings: a label for the staff, the district the
camera stays on (or the whole town), the world (or the library's default),
whether the camera turns slowly, and whether district names are shown.

=head1 METHODS

=head2 new( dbh =E<gt> $dbh, table =E<gt> \&qualify, [ now =E<gt> sub { time } ] )

=cut

sub new {
    my ($class, %args) = @_;
    return $class->SUPER::new(now => sub {time}, %args);
}

=head2 validate( \%input, branches =E<gt> \@codes, themes =E<gt> \@ids )

Checks a screen's settings from the form. Returns C<( \%settings, \@errors )>;
each error names the field. An empty branch or world means "the whole town"
and "the library's default".

=cut

my $LABEL_MAX = 64;

sub validate {
    my ($class, $input, %known) = @_;

    my (%settings, @errors);

    my $label = $input->{label} // q{};
    $label =~ s/\A\s+|\s+\z//gxms;
    if (length $label && length $label <= $LABEL_MAX && $label !~ /[[:cntrl:]]/xms) { $settings{label} = $label }
    else                                                                            { push @errors, 'label' }

    my $branch = $input->{branchcode} // q{};
    if    ($branch eq q{}) { $settings{branchcode} = undef }
    elsif (grep { $_ eq $branch } @{$known{branches} // []}) {
        $settings{branchcode} = $branch;
    }
    else { push @errors, 'branchcode' }

    my $theme = $input->{theme} // q{};
    if    ($theme eq q{}) { $settings{theme} = undef }
    elsif (grep { $_ eq $theme } @{$known{themes} // []}) {
        $settings{theme} = $theme;
    }
    else { push @errors, 'theme' }

    for my $flag (qw(rotate names)) {
        my $value = $input->{$flag} // q{};
        if ($value =~ /\A[01]\z/xms) { $settings{$flag} = 0 + $value }
        else                         { push @errors, $flag }
    }

    return (\%settings, \@errors);
}

=head2 add( \%settings )

Adds a screen with settings from L</validate>. Returns C<( $id, $token )>:
the token is the screen's secret and is not kept anywhere, so it must be
shown to the staff member now.

=cut

my @SETTINGS = qw(label branchcode theme rotate names);

sub add {
    my ($self, $settings) = @_;

    my $token = random_token();
    my $id    = $self->txn(sub {
        $self->{dbh}->do(
            'INSERT INTO '
                . $self->t('screen')
                . ' (label, token_digest, branchcode, theme, rotate, names, created_on) VALUES (?, ?, ?, ?, ?, ?, ?)',
            undef,
            $settings->{label},
            token_digest($token),
            @{$settings}{qw(branchcode theme rotate names)},
            $self->_day,
        );
        my $new = $self->{dbh}->last_insert_id(undef, undef, $self->t('screen'), 'id');
        $self->audit('screen_add', "screen $new");
        return $new;
    });
    return ($id, $token);
}

=head2 update( $id, \%settings )

Changes a screen's settings; its link stays the same. Returns false when
there is no such screen.

=cut

sub update {
    my ($self, $id, $settings) = @_;

    return $self->txn(sub {
        my $rows
            = $self->{dbh}
            ->do('UPDATE ' . $self->t('screen') . ' SET ' . join(', ', map {"$_ = ?"} @SETTINGS) . ' WHERE id = ?',
            undef, (map { $settings->{$_} } @SETTINGS), $id);
        return 0 if $rows < 1;
        $self->audit('screen_update', "screen $id");
        return 1;
    });
}

=head2 new_link( $id )

Gives a screen a new secret; the old link stops working at once. Returns the
new token, or undef when there is no such screen.

=cut

sub new_link {
    my ($self, $id) = @_;

    my $token = random_token();
    return $self->txn(sub {
        my $rows = $self->{dbh}->do('UPDATE ' . $self->t('screen') . ' SET token_digest = ? WHERE id = ?',
            undef, token_digest($token), $id);
        return if $rows < 1;
        $self->audit('screen_new_link', "screen $id");
        return $token;
    });
}

=head2 remove( $id )

Removes a screen; its link stops working at once. Returns false when there
is no such screen.

=cut

sub remove {
    my ($self, $id) = @_;

    return $self->txn(sub {
        my $rows = $self->{dbh}->do('DELETE FROM ' . $self->t('screen') . ' WHERE id = ?', undef, $id);
        return 0 if $rows < 1;
        $self->audit('screen_remove', "screen $id");
        return 1;
    });
}

=head2 list

Every screen with its settings and when it last asked for the town, without
the digest.

=cut

sub list {
    my ($self) = @_;

    return $self->{dbh}->selectall_arrayref(
        'SELECT id, ' . join(', ', @SETTINGS) . ', created_on, last_seen FROM ' . $self->t('screen') . ' ORDER BY id',
        {Slice => {}});
}

=head2 find_by_token( $token )

The screen whose secret this is, or undef. A token that is not 43 URL-safe
characters is refused without a database query. The lookup is by digest, so
its timing tells nothing about any stored secret.

=cut

sub find_by_token {
    my ($self, $token) = @_;

    return if !defined $token || $token !~ /\A[A-Za-z0-9_-]{43}\z/xms;
    return $self->{dbh}->selectrow_hashref(
        'SELECT id, ' . join(', ', @SETTINGS) . ', last_seen FROM ' . $self->t('screen') . ' WHERE token_digest = ?',
        undef, token_digest($token));
}

=head2 seen( $screen )

Notes that the screen asked for the town, at most once every ten minutes, so
that the staff can tell whether a screen is still on.

=cut

my $SEEN_EVERY = 600;

sub seen {
    my ($self, $screen) = @_;

    my $now       = $self->{now}->();
    my $last_seen = $screen->{last_seen};
    return 0 if defined $last_seen && $last_seen ge _datetime($now - $SEEN_EVERY);

    $self->{dbh}
        ->do('UPDATE ' . $self->t('screen') . ' SET last_seen = ? WHERE id = ?', undef, _datetime($now), $screen->{id});
    return 1;
}

sub _day {
    my ($self) = @_;
    return strftime('%Y-%m-%d', localtime $self->{now}->());
}

sub _datetime {
    my ($time) = @_;
    return strftime('%Y-%m-%d %H:%M:%S', localtime $time);
}

1;
