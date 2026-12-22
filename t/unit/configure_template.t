#!/usr/bin/perl

# SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
# SPDX-License-Identifier: GPL-3.0-or-later

use Modern::Perl;
use utf8;
use Carp           qw(croak);
use Cwd            qw(abs_path);
use File::Basename qw(dirname);
use Template;
use Template::Filters;
use Test::More;

binmode Test::More->builder->$_, ':encoding(UTF-8)' for qw(output failure_output todo_output);

# The page shows one language at a time: Koha's own, or English.

my $plugin_dir = abs_path(dirname(__FILE__) . '/../../Koha/Plugin/Bokstaden');

# Stand-ins for the two files that Koha provides.
my $tt = Template->new(
    ABSOLUTE => 1,
    ENCODING => 'UTF-8',
    BLOCKS   => {
        'wrapper-staff-tool-plugin.inc' =>
            '<title>[% plugin_title | html %]</title><link href="[% theme %].css">[% content %]',
        'csrf-token.inc' => q{},
    },
) or croak Template->error;

sub words {
    my ($lang) = @_;
    my $words;
    $tt->process(
        \qq{[% PROCESS "$plugin_dir/templates/i18n/$lang.inc"; keep(txt) %]},
        {keep => sub { $words = shift; return q{} }},
        \my $out
    ) or croak $tt->error;
    return $words;
}

sub page {
    my ($lang) = @_;
    my $screen
        = {id => 1, label => 'L1', branchcode => q{}, theme => 'sky', rotate => 1, names => 0, created_on => 'D'};
    my %vars = (
        LANG          => $lang,
        theme         => 'prog',
        PLUGIN_DIR    => $plugin_dir,
        CLASS         => 'C',
        METHOD        => 'configure',
        config        => {default_theme => 'city', thanks_mode => 'district', display_mode => 0},
        themes        => [qw(city dunes deep sky)],
        thanks_modes  => [qw(district session)],
        branches      => [{code => 'B1', name => 'B1'}],
        screens       => [$screen],
        screen_errors => ['label'],
        new_link      => 'https://koha.example/#t=1',
    );
    $tt->process("$plugin_dir/templates/configure.tt", \%vars, \my $html) or croak $tt->error;
    return $html;
}

# As the "html" filter writes it.
sub escaped { return Template::Filters::html_filter(shift) }

my %words = map { $_ => words($_) } qw(en sv uk);

for my $lang (qw(sv uk)) {
    is_deeply([sort keys %{$words{$lang}}], [sort keys %{$words{en}}],             "$lang has the same keys as en");
    is_deeply([grep { !length $words{$lang}{$_} } sort keys %{$words{$lang}}], [], "$lang has no empty text");
}

my %shown = (
    'en'    => 'en',
    'sv-SE' => 'sv',
    'uk-UA' => 'uk',
    'sv'    => 'sv',
    'de-DE' => 'en',
    'svx'   => 'en',
    '../sv' => 'en',
    q{}     => 'en',
);

for my $koha_lang (sort keys %shown) {
    my $lang = $shown{$koha_lang};
    my $html = page($koha_lang);

    like($html, qr/<div\ lang="$lang">/xms, "Koha in '$koha_lang': the page is marked as $lang");

    like($html, qr/<link\ href="prog[.]css">/xms, "Koha in '$koha_lang': Koha's own theme is left alone");

    my @missing = grep { index($html, escaped($words{$lang}{$_})) < 0 } sort keys %{$words{$lang}};
    is_deeply(\@missing, [], "Koha in '$koha_lang': every $lang text is on the page");

    # Whole texts between tags or in value="", so that a short word inside a longer one does not count.
    my %own = map { $_ => 1 } values %{$words{$lang}};
    my @foreign;
    for my $other (grep { $_ ne $lang } sort keys %words) {
        push @foreign, grep { !$own{$_} && $html =~ /[>"]\s*\Q${\escaped($_)}\E\s*[:<"]/xms } values %{$words{$other}};
    }
    is_deeply(\@foreign, [], "Koha in '$koha_lang': no text in another language");
}

done_testing;
