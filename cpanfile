# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Perl modules the plugin uses. None is shipped in the .kpz: Koha and its
# installation provide them all. scripts/sbom-add-perl.mjs adds the runtime
# ones to the release SBOM.

requires 'Digest::SHA';
requires 'List::Util';
requires 'MIME::Base64';
requires 'Modern::Perl';
requires 'Mojolicious';
requires 'Try::Tiny';

on 'test' => sub {
    requires 'DBD::SQLite';
    requires 'Template';
    requires 'Test::Exception';
    requires 'Test::More';
};
