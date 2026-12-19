package Koha::Plugin::Bokstaden::Config;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

=head1 NAME

Koha::Plugin::Bokstaden::Config - validated configuration with safe defaults

=head1 DESCRIPTION

Immutable value object. Settings are integers within a range, or one of a
fixed list of words. Unknown keys are ignored, invalid values fall back to
the defaults on load and are reported as errors on change.

=cut

# key => [ default, min, max ]; every setting is an integer.
my %SPEC = (
    personal_mode           => [0,   0,  1],
    k_threshold             => [5,   3,  50],
    retention_daily_days    => [400, 30, 1825],
    retention_personal_days => [90,  7,  365],
    holds_waiting_days      => [5,   1,  30],
    cache_seconds           => [60,  30, 600],
    thanks_per_day          => [20,  1,  500],

    # Lobby screens (Screens, Display): off until the library switches them on.
    display_mode => [0, 0, 1],
);

# key => [ default, allowed... ]; a setting that is one of a fixed list of words.
# thanks_mode: 'district' counts thanks per receiving branch only; 'session'
# also allows one thanks per login session and branch a day (see Town).
my %CHOICES = (default_theme => [qw(city city dunes deep sky)], thanks_mode => [qw(district district session)],);

# Values of earlier versions that still mean something: the 0.0.3 styles became worlds.
my %RENAMED = (default_theme => {cozy => 'city', winter => 'city', neon => 'city', desert => 'dunes'});

# Personal mode is switched on through its own attested flow (phase 2),
# never through the generic form.
my @EDITABLE
    = qw(default_theme k_threshold retention_daily_days retention_personal_days holds_waiting_days cache_seconds
    thanks_mode thanks_per_day display_mode);

=head1 CLASS METHODS

=head2 all_keys

All configuration keys.

=cut

sub all_keys {
    my @keys = sort(keys %SPEC, keys %CHOICES);
    return @keys;
}

=head2 editable_keys

Keys that the configuration form may change.

=cut

sub editable_keys { return @EDITABLE }

=head2 new( \%stored )

Builds a configuration from stored values; anything missing or invalid takes
the default.

=cut

sub new {
    my ($class, $stored) = @_;
    $stored //= {};

    my %values;
    for my $key (keys %SPEC) {
        my $value = $stored->{$key};
        $values{$key} = _valid($key, $value) ? 0 + $value : $SPEC{$key}[0];
    }
    for my $key (keys %CHOICES) {
        my $value = $stored->{$key};
        $value = $RENAMED{$key}{$value} // $value if defined $value && $RENAMED{$key};
        $values{$key} = _valid($key, $value) ? $value : $CHOICES{$key}[0];
    }

    return bless {values => \%values}, $class;
}

=head1 INSTANCE METHODS

=head2 get( $key )

=cut

sub get {
    my ($self, $key) = @_;
    die "Unknown configuration key '$key'\n" unless exists $SPEC{$key} || exists $CHOICES{$key};
    return $self->{values}{$key};
}

=head2 with_changes( \%input )

Returns C<( $new_config, \@errors )>. Only editable keys are considered.

=cut

sub with_changes {
    my ($self, $input) = @_;

    my %values = %{$self->{values}};
    my @errors;

    for my $key (@EDITABLE) {
        next unless defined $input->{$key} && length $input->{$key};
        if (_valid($key, $input->{$key})) {
            $values{$key} = $CHOICES{$key} ? $input->{$key} : 0 + $input->{$key};
        }
        elsif ($CHOICES{$key}) {
            my (undef, @allowed) = @{$CHOICES{$key}};
            push @errors, {key => $key, allowed => \@allowed};
        }
        else {
            my (undef, $min, $max) = @{$SPEC{$key}};
            push @errors, {key => $key, min => $min, max => $max};
        }
    }

    return ((ref $self)->new(\%values), \@errors);
}

=head2 choices( $key )

The allowed words of a choice setting, in display order; empty for integers.

=cut

sub choices {
    my ($class, $key) = @_;
    return () unless $CHOICES{$key};
    my (undef, @allowed) = @{$CHOICES{$key}};
    return @allowed;
}

=head2 to_hashref

=cut

sub to_hashref { my ($self) = @_; return {%{$self->{values}}} }

=head2 to_storable

Values as strings, ready for C<store_data>.

=cut

sub to_storable {
    my ($self) = @_;
    return {map { $_ => q{} . $self->{values}{$_} } keys %{$self->{values}}};
}

sub _valid {
    my ($key, $value) = @_;
    if (my $choice = $CHOICES{$key}) {
        return 0 unless defined $value;
        my (undef, @allowed) = @{$choice};
        return (grep { $_ eq $value } @allowed) ? 1 : 0;
    }
    return 0 unless defined $value && $value =~ /\A[0-9]{1,6}\z/;
    my (undef, $min, $max) = @{$SPEC{$key}};
    return $value >= $min && $value <= $max;
}

1;
