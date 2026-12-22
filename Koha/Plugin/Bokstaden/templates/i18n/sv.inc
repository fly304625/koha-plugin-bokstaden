[%#
    SPDX-FileCopyrightText: 2026 Serge and the Bokstaden contributors
    SPDX-License-Identifier: GPL-3.0-or-later

    Words of configure.tt. Swedish.
    Every file here has the same keys (t/unit/configure_template.t).
%]
[% txt = {
    page_title => 'Bokstaden: inställningar',
    team_mode => 'Lagläget är aktivt: endast summor per filial används. Inga uppgifter om enskilda anställda lagras.',
    save => 'Spara',

    theme_city => 'Staden',
    theme_dunes => 'Karavanen över dynerna',
    theme_deep => 'Undervattensexpeditionen',
    theme_sky => 'Himmelsöarna',

    default_theme => 'Standardvärld',
    default_theme_hint => 'Varje anställd kan välja en annan värld i sin egen webbläsare; reglerna är desamma i alla världar.',
    thanks_mode => 'Gräns för tack',
    thanks_mode_district => 'Bara per filial (rekommenderas)',
    thanks_mode_session => 'Ett per inloggning och filial om dagen',
    thanks_mode_hint_district => 'Bara per filial: servern räknar bara hur många tack en filial fått i dag och sparar inget om vem som tackade; webbläsaren minns vilka filialer den tackat.',
    thanks_mode_hint_session => 'Ett per inloggning: hindrar också samma inloggning från att tacka en filial två gånger. För det sparar servern dagen ut ett nyckelat märke av sessionen och den tackade filialen. Under den dagen kan den som har åtkomst till databasen och Kohas sessionstabell ta reda på vilka filialer en session tackade. Märkena raderas när dagen byts.',
    thanks_per_day => 'Tack en filial kan få per dag',
    k_threshold => 'Dölj antal under',
    holds_waiting_days => 'Reservation är "gammal" efter (dagar)',
    retention_daily_days => 'Spara dagliga summor (dagar)',
    retention_personal_days => 'Spara personliga räknare (dagar)',
    cache_seconds => 'Uppdateringsintervall (sekunder)',

    screens => 'Skärmar i entrén',
    off => 'Av',
    on => 'På',
    display_mode_hint => 'En skärm i entrén visar staden utan inloggning, via sin egen hemliga länk (nedan). Den visar bara en bild: inga siffror, inga titlar, inga låntagare.',
    screens_off => 'Skärmar i entrén är avstängda: länkarna visar inget förrän du slår på dem ovan.',
    new_link => 'Öppna länken i skärmens webbläsare. Den visas bara nu: kopiera den innan du lämnar sidan.',
    new_link_hint => 'Den som har länken ser skärmens bild. Om den läcker, skapa en ny länk eller ta bort skärmen.',
    check => 'Kontrollera',

    name => 'Namn',
    name_hint => 'Bara för personalen; skärmen visar det inte.',
    camera_on => 'Kameran på',
    whole_town => 'Hela staden',
    world => 'Värld',
    library_default => 'Bibliotekets standard',
    camera => 'Kamera',
    camera_turns => 'Vrids långsamt',
    camera_still => 'Står still',
    district_names => 'Distriktsnamn',
    shown => 'Visas',
    hidden => 'Dolda',

    added => 'Tillagd',
    last_seen => 'Senast sedd',
    never => 'aldrig',
    make_new_link => 'Ny länk (den gamla slutar fungera)',
    remove => 'Ta bort',
    add_screen => 'Lägg till en skärm',
    add_and_show => 'Lägg till och visa länken',
} %]
