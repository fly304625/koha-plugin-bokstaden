#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

# Runs inside koha-testing-docker against the Koha test database.

use Modern::Perl;
use Test::More;

use C4::Context;
use Koha::Database;
use t::lib::TestBuilder;

use Koha::Plugin::Bokstaden::Metrics;

my $schema  = Koha::Database->new->schema;
my $builder = t::lib::TestBuilder->new;

$schema->storage->txn_begin;

my $library = $builder->build_object({class => 'Koha::Libraries'});
my $code    = $library->branchcode;

for (1 .. 3) {
    $builder->build({
        source => 'Statistic', value => {branch => $code, type => 'issue', datetime => '2026-06-16 10:00:00'},
    });
}
$builder->build(
    {source => 'Statistic', value => {branch => $code, type => 'issue', datetime => '2026-06-15 10:00:00'}});

my $metrics  = Koha::Plugin::Bokstaden::Metrics->new(dbh => C4::Context->dbh);
my $activity = $metrics->activity(from => '2026-06-16 00:00:00', to => '2026-06-17 00:00:00');

is($activity->{$code}{issue}, 3, 'counts only events inside the window');
ok((grep { $_->{code} eq $code } @{$metrics->branches}), 'branch listed');

$schema->storage->txn_rollback;

done_testing;
