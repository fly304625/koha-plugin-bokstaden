package Koha::Plugin::Bokstaden::Bundle;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;

use Mojo::JSON qw(decode_json);

=head1 NAME

Koha::Plugin::Bokstaden::Bundle - names of the built frontend files

=head1 DESCRIPTION

The frontend build puts a content hash in every file name (C<app-1a2b3c.js>),
so a new version always gets new URLs and no query string is needed. The build
writes the entry names to C<bundle.json>; this module reads and checks them.

=head1 CLASS METHODS

=head2 parse( $json )

Returns C<{ js =E<gt> ..., css =E<gt> ... }>. Dies unless both names are plain
file names of the expected form.

=cut

my %PATTERN = (js => qr/\Aapp-[A-Za-z0-9_-]+[.]js\z/, css => qr/\Aapp-[A-Za-z0-9_-]+[.]css\z/,);

sub parse {
    my ($class, $json) = @_;

    my $data = decode_json($json);
    die "bundle.json: expected an object\n" unless ref $data eq 'HASH';

    my %bundle;
    for my $kind (sort keys %PATTERN) {
        my $name = $data->{$kind};
        my $ok   = defined $name && !ref $name && $name =~ $PATTERN{$kind};
        die "bundle.json: invalid $kind file name\n" if !$ok;
        $bundle{$kind} = $name;
    }

    return \%bundle;
}

1;
