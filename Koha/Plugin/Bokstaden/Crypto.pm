package Koha::Plugin::Bokstaden::Crypto;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use Digest::SHA  qw(hmac_sha256_hex sha256_hex);
use MIME::Base64 qw(encode_base64url);
use Exporter     qw(import);

our @EXPORT_OK = qw(generate_key pseudonym parse_tagged random_token token_digest);

=head1 NAME

Koha::Plugin::Bokstaden::Crypto - the only place where algorithms are chosen

=head1 DESCRIPTION

Crypto-agile helpers (see docs/adr/0002). Every value is tagged with a
version and algorithm, for example C<v1.hmac-sha256:3f9a...>, so the
algorithm can change later without ambiguity.

HMAC-SHA-256 with a 256-bit key keeps at least 128-bit security against
quantum attackers (Grover), so no post-quantum replacement is needed here.

=cut

use constant {KEY_BYTES => 32, CURRENT_VERSION => 'v1', CURRENT_ALG => 'hmac-sha256', DIGEST_ALG => 'sha256'};

=head1 FUNCTIONS

=head2 generate_key( [ $random_source ] )

Returns 32 random bytes from the operating system CSPRNG.

=cut

sub generate_key {
    my ($source) = @_;
    $source //= '/dev/urandom';

    open my $fh, '<:raw', $source or die "Cannot open random source: $!\n";
    my $read = read $fh, my $key, KEY_BYTES;
    close $fh or die "Cannot close random source: $!\n";

    die "Short read from random source\n" unless defined $read && $read == KEY_BYTES;
    return $key;
}

=head2 pseudonym( $key, $identifier )

Returns the tagged HMAC of a staff identifier.

=cut

sub pseudonym {
    my ($key, $identifier) = @_;

    die "Key must be at least " . KEY_BYTES . " bytes\n" if !defined $key        || length $key < KEY_BYTES;
    die "Identifier is required\n"                       if !defined $identifier || !length $identifier;

    return CURRENT_VERSION . q{.} . CURRENT_ALG . q{:} . hmac_sha256_hex(q{} . $identifier, $key);
}

=head2 random_token( [ $random_source ] )

Returns a new secret for a link: 32 random bytes as 43 characters of
URL-safe Base64 (C<A-Z a-z 0-9 - _>).

=cut

sub random_token {
    my ($source) = @_;
    return encode_base64url(generate_key($source));
}

=head2 token_digest( $token )

Returns the tagged SHA-256 digest of a link secret, for example
C<v1.sha256:3f9a...>. Only the digest is stored: the secret has 256 random
bits, so the digest cannot be reversed by guessing, and no key is needed.

=cut

sub token_digest {
    my ($token) = @_;

    die "Token is required\n" if !defined $token || !length $token;
    return CURRENT_VERSION . q{.} . DIGEST_ALG . q{:} . sha256_hex(q{} . $token);
}

=head2 parse_tagged( $value )

Returns C<( $version, $algorithm, $payload )> or dies on malformed input.

=cut

sub parse_tagged {
    my ($value) = @_;

    my ($version, $algorithm, $payload) = ($value // q{}) =~ /\A(v[0-9]+)\.([a-z0-9-]+):([0-9a-f]+)\z/
        or die "Malformed tagged value\n";

    return ($version, $algorithm, $payload);
}

1;
