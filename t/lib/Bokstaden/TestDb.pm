package Bokstaden::TestDb;

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Test helpers: an in-memory SQLite database with the plugin's real table
# definitions, and a stand-in for the Koha metrics. Koha itself is stubbed, so
# these tests run without Koha.

use Modern::Perl;

use DBI;
use Exporter qw(import);

our @EXPORT_OK = qw(sqlite_db table);

BEGIN {

    package Koha::Plugins::Base;                  ## no critic (Modules::ProhibitMultiplePackages)
    sub new { return bless {}, shift }
    $INC{'Koha/Plugins/Base.pm'} //= __FILE__;    ## no critic (Variables::RequireLocalizedPunctuationVars)

    package C4::Context;                          ## no critic (Modules::ProhibitMultiplePackages)
    sub dbh {return}
    $INC{'C4/Context.pm'} //= __FILE__;           ## no critic (Variables::RequireLocalizedPunctuationVars)
}

sub table { return 't_' . shift }

# The plugin's own CREATE TABLE statements, made readable for SQLite.
sub sqlite_db {
    require Koha::Plugin::Bokstaden;

    my $dbh = DBI->connect('dbi:SQLite::memory:', q{}, q{}, {RaiseError => 1, AutoCommit => 1, PrintError => 0});

    # Bind numbers as numbers, as MariaDB compares them.
    $dbh->{sqlite_see_if_its_a_number} = 1;
    for my $sql (Koha::Plugin::Bokstaden->table_definitions(\&table)) {
        $sql =~ s/\)\s*ENGINE=.*\z/)/s;
        $sql =~ s/INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY/INTEGER PRIMARY KEY AUTOINCREMENT/;
        $sql =~ s/,\s*KEY \w+ \(\w+\)//;
        $dbh->do($sql);
    }
    return $dbh;
}

package Bokstaden::FakeMetrics;    ## no critic (Modules::ProhibitMultiplePackages)

# Branch aggregates as plain data; every call is remembered in {seen}.
sub new {
    my ($class, %data) = @_;
    return bless {
        branches => [],
        activity => {},
        holds    => {},
        overdues => {},
        pull     => {},
        transit  => {},
        fixes    => {},
        earnings => {},
        %data,
    }, $class;
}

sub branches { my ($self) = @_; return $self->{branches} }

for my $name (qw(activity holds_waiting overdues holds_to_pull in_transit fixes earnings)) {
    my %field = (holds_waiting => 'holds', holds_to_pull => 'pull', in_transit => 'transit');
    no strict 'refs';    ## no critic (TestingAndDebugging::ProhibitNoStrict)
    *{$name} = sub {
        my ($self, %args) = @_;
        push @{$self->{seen}{$name}}, \%args;
        return $self->{$field{$name} // $name};
    };
}

1;
