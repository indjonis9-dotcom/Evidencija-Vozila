# React + Vite

## Dnevna vozila

Pre korišćenja ekrana „Dnevna vozila“, primeniti SQL migraciju
`supabase/migrations/20261207111500_dnevna_vozila_status.sql` u Supabase SQL Editor-u.
Migracija pravi tabelu statusa, sinhronizuje je sa ulazima, izlazima i popisom i popunjava
početna stanja iz postojeće evidencije.

Administratorsko uklanjanje vozila kao greške zahteva i migraciju
`supabase/migrations/20261207114200_admin_remove_daily_vehicle_as_error.sql`.
Naknadno dodavanje propuštenog dnevnog vozila zahteva migraciju
`supabase/migrations/20261207114900_add_missed_daily_vehicle.sql`.

Ograničenje kreiranja mesečnih firmi na aktivne administratore zahteva migraciju
`supabase/migrations/20261215154500_restrict_monthly_firm_creation_to_admins.sql`.
Brzo dodavanje firme iz pretrage i forma za neadministratore kreiraju dnevnu firmu.

Evidencija naplate dnevnih vozila zahteva migraciju
`supabase/migrations/20261215152500_evidencija_naplata_dnevnih_vozila.sql`.
Pre korišćenja ekrana naplate, primeniti je u Supabase SQL Editor-u. Naplate
ostaju zabeležene nezavisno od dnevnog statusa vozila; kada je naplata povezana
sa dnevnim vozilom, njen iznos se automatski dodaje ukupno plaćenom iznosu.
Naplate se prikazuju i u dnevnom i mesečnom administratorskom izveštaju.

Dnevna smena se može preuzeti od 06:00 (zvanično 07:00–19:00), a noćna od
18:00 (zvanično 19:00–07:00).
Automatsko završavanje dnevnih smena u 20:00 i noćnih u 08:00 (vreme Beograda)
zahteva migraciju
`supabase/migrations/20261208160000_auto_zavrsi_smene.sql`. Migracija koristi
Supabase `pg_cron` i proverava otvorene smene svakog minuta. Nova smena se ne
otvara automatski; portir je preuzima u aplikaciji.

Migracija `supabase/migrations/20261215110000_one_active_shift_per_guard.sql`
sprečava da jedan portir istovremeno ima više smena u statusu `u_toku`. Ako dnevna
smena još nije završena u 18:00, aplikacija nastavlja dnevnu smenu i ne kreira noćnu.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
