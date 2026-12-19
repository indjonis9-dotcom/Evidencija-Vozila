import EmailForma from './EmailForma'
import { izracunajUkupnoPrekoracenje, jePrekoracenjePotvrdjeno } from './prekoracenjeHelper'
import {
  Box,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'

export default function Izvestaj({ smena, popis, ulaziIzlazi, korisnik, onZatvori }) {
  // Razdvoji ulaze i izlaze
  const ulazi = (ulaziIzlazi || []).filter(u => u.tip_unosa === 'ulaz')
  const izlazi = (ulaziIzlazi || []).filter(u => u.tip_unosa === 'izlaz')
  const potvrdjenaPrekoracenja = (ulaziIzlazi || []).filter(jePrekoracenjePotvrdjeno)

  const pregledPoFirmama = {}
  for (const vozilo of (popis || [])) {
    const firmaNaziv = vozilo.firme?.naziv || 'Bez firme / Ostali'
    const firmaKljuc = vozilo.firma_id || firmaNaziv
    if (!pregledPoFirmama[firmaKljuc]) {
      pregledPoFirmama[firmaKljuc] = {
        firma: firmaNaziv,
        dozvoljeno: vozilo.firme?.broj_mesta ?? null,
        mesečne: new Set(),
        dnevne: new Set(),
        putničke: new Set(),
        potvrdjenaPrekoracenja: [],
      }
    }
    const kategorija = vozilo.kategorija || 'mesecni'
    const tip = vozilo.tip_vozila || ''
    if (tip === 'putnicko') {
      pregledPoFirmama[firmaKljuc].putničke.add(vozilo.tablica)
    } else if (kategorija === 'dnevni') {
      pregledPoFirmama[firmaKljuc].dnevne.add(vozilo.tablica)
    } else if (['kamion', 'kombi', 'autobus'].includes(tip) && kategorija === 'mesecni') {
      pregledPoFirmama[firmaKljuc].mesečne.add(vozilo.tablica)
    }
  }

  for (const unos of potvrdjenaPrekoracenja) {
    const firmaNaziv = unos.firme?.naziv || 'Bez firme / Ostali'
    const firmaKljuc = unos.firma_id || firmaNaziv
    if (!pregledPoFirmama[firmaKljuc]) {
      pregledPoFirmama[firmaKljuc] = {
        firma: firmaNaziv,
        dozvoljeno: unos.firme?.broj_mesta ?? null,
        mesečne: new Set(),
        dnevne: new Set(),
        putničke: new Set(),
        potvrdjenaPrekoracenja: [],
      }
    }
    pregledPoFirmama[firmaKljuc].potvrdjenaPrekoracenja.push(unos)
  }

  const pregledRedovi = Object.values(pregledPoFirmama)
    .map(red => {
      const prekoracenjePoPopisu = red.dozvoljeno !== null
        ? Math.max(0, red.mesečne.size - red.dozvoljeno)
        : 0
      const brojPotvrdjenihPrekoracenja = red.potvrdjenaPrekoracenja.length
      return {
        ...red,
        mesecniBroj: red.mesečne.size,
        dnevniBroj: red.dnevne.size,
        putnickiBroj: red.putničke.size,
        prekoracenjePoPopisu,
        brojPotvrdjenihPrekoracenja,
        prekoracenje: izracunajUkupnoPrekoracenje(prekoracenjePoPopisu, brojPotvrdjenihPrekoracenja),
      }
    })
    .filter(red => red.mesecniBroj > 0 || red.dnevniBroj > 0 || red.putnickiBroj > 0 || red.brojPotvrdjenihPrekoracenja > 0)
    .sort((a, b) => a.firma.localeCompare(b.firma, 'sr'))

  const tekstPoFirmama = pregledRedovi.map(red =>
    `${red.firma} | Mesečna: ${red.mesecniBroj}${red.dozvoljeno !== null ? '/' + red.dozvoljeno : ''} | Dnevna: ${red.dnevniBroj} | Putnička: ${red.putnickiBroj} | Ukupno prekoračenje: ${red.prekoracenje} (popis=${red.prekoracenjePoPopisu}, potvrde=${red.brojPotvrdjenihPrekoracenja})`
  ).join('\n\n')

  const tekstPrekoracenja = pregledRedovi
    .filter(red => red.prekoracenje > 0)
    .map(red => `${red.firma}: ukupno prekoračenje +${red.prekoracenje} (po popisu +${red.prekoracenjePoPopisu}, potvrde portira ${red.brojPotvrdjenihPrekoracenja})`)
    .join('\n') || 'Nema prekoračenja.'
  const tekstPotvrdjenihPrekoracenja = potvrdjenaPrekoracenja.map(unos =>
    `${new Date(unos.vreme).toLocaleString('sr-RS')}: ${unos.tablica} (${unos.firme?.naziv || 'Bez firme / Ostali'}), potvrdio ${unos.korisnici?.ime || 'portir'}`
  ).join('\n') || 'Nema prekoračenja potvrđenih tokom smene.'

  const handleStampa = () => {
    window.print()
  }

  const tekstPopis = (popis || []).map((v, i) =>
    `${i + 1}. ${v.tablica} | ${v.tip_vozila} | ${v.firme?.naziv || '-'} | ${v.kategorija}${v.napomena ? ' | ' + v.napomena : ''}`
  ).join('\n')

  const tekstUlazi = ulazi.map((v, i) =>
    `${i + 1}. ${v.tablica} | ${v.tip_vozila} | ${v.firme?.naziv || '-'} | ${new Date(v.vreme).toLocaleTimeString('sr-RS')}`
  ).join('\n')

  const tekstIzlazi = izlazi.map((v, i) =>
    `${i + 1}. ${v.tablica} | ${v.tip_vozila} | ${v.firme?.naziv || '-'} | ${new Date(v.vreme).toLocaleTimeString('sr-RS')}`
  ).join('\n')

  const renderTabela = (zaglavlja, redovi, kljuc, stilReda) => (
    <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
      <Table size="small">
        <TableHead>
          <TableRow sx={{ bgcolor: 'action.hover' }}>
            {zaglavlja.map((zaglavlje) => (
              <TableCell key={zaglavlje}>{zaglavlje}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {redovi.map((red, indeks) => (
            <TableRow key={kljuc(red, indeks)} hover sx={stilReda ? stilReda(red) : undefined}>
              {red.celije.map((celija, i) => (
                <TableCell key={i}>{celija}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto', p: { xs: 1.5, sm: 2.5 } }}>
      <Box id="izvestaj-za-stampu">
        <Typography component="h2" variant="h5" fontWeight={800} sx={{ mb: 1.5 }}>
          Izveštaj smene
        </Typography>
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography><strong>Datum:</strong> {new Date(smena.vreme_pocetka).toLocaleDateString('sr-RS')}</Typography>
          <Typography><strong>Portir:</strong> {korisnik?.ime || '-'}</Typography>
          <Typography><strong>Početak smene:</strong> {new Date(smena.vreme_pocetka).toLocaleString('sr-RS')}</Typography>
          <Typography><strong>Kraj smene:</strong> {smena.vreme_kraja ? new Date(smena.vreme_kraja).toLocaleString('sr-RS') : '-'}</Typography>
        </Paper>

        <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
          🏢 Pregled po firmama: popis i potvrde prekoračenja
        </Typography>
        {pregledRedovi.length === 0 ? (
          <Typography color="text.secondary" sx={{ mb: 2 }}>Nema popisanih vozila ni potvrđenih prekoračenja.</Typography>
        ) : (
          <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'primary.50' }}>
                  {['Firma', 'Mesečna', 'Dnevna', 'Putnička', 'Dozvoljeno', 'Po popisu', 'Potvrdio portir', 'Ukupno prekoračenje'].map((naslov) => (
                    <TableCell key={naslov} align={naslov === 'Firma' ? 'left' : 'center'}>{naslov}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {pregledRedovi.map((red, i) => (
                  <TableRow
                    key={`${red.firma}-${i}`}
                    sx={{
                      bgcolor: red.prekoracenje > 0
                        ? 'error.lighter'
                        : red.dnevniBroj > 0
                          ? 'success.lighter'
                          : undefined,
                      '&:hover': {
                        bgcolor: red.prekoracenje > 0
                          ? 'error.light'
                          : red.dnevniBroj > 0
                            ? 'success.lighter'
                            : undefined,
                      },
                    }}
                  >
                    <TableCell><strong>{red.firma}</strong></TableCell>
                    <TableCell align="center">{red.mesecniBroj}</TableCell>
                    <TableCell align="center" sx={{ fontWeight: red.dnevniBroj > 0 ? 700 : undefined }}>
                      {red.dnevniBroj}
                    </TableCell>
                    <TableCell align="center">{red.putnickiBroj}</TableCell>
                    <TableCell align="center">{red.dozvoljeno ?? '-'}</TableCell>
                    <TableCell align="center">{red.prekoracenjePoPopisu || '-'}</TableCell>
                    <TableCell align="center">{red.brojPotvrdjenihPrekoracenja || '-'}</TableCell>
                    <TableCell align="center" sx={{ color: red.prekoracenje > 0 ? 'error.main' : 'success.main', fontWeight: 700 }}>
                      {red.prekoracenje > 0 ? `+${red.prekoracenje}` : 'OK'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {pregledRedovi.some(red => red.prekoracenje > 0) && (
          <Typography color="error.main" fontWeight={700} sx={{ mb: 2 }}>
            ⚠️ Prekoračenja: {pregledRedovi.filter(red => red.prekoracenje > 0).map(red => `${red.firma}: +${red.prekoracenje}`).join('; ')}
          </Typography>
        )}

        {potvrdjenaPrekoracenja.length > 0 && (
          <>
            <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
              ⚠️ Prekoračenja potvrđena tokom smene ({potvrdjenaPrekoracenja.length})
            </Typography>
            {renderTabela(
              ['Vreme', 'Firma', 'Tablica', 'Tip vozila', 'Portir'],
              potvrdjenaPrekoracenja.map(unos => ({
                id: unos.id,
                celije: [
                  new Date(unos.vreme).toLocaleString('sr-RS'),
                  unos.firme?.naziv || 'Bez firme / Ostali',
                  <strong key="tablica">{unos.tablica}</strong>,
                  unos.tip_vozila,
                  unos.korisnici?.ime || '-',
                ],
              })),
              (red) => red.id,
            )}
          </>
        )}

        <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
          📋 Popis ({popis?.length || 0})
        </Typography>
        {(popis || []).length === 0 ? (
          <Typography color="text.secondary" sx={{ mb: 2 }}>Nema popisanih vozila.</Typography>
        ) : renderTabela(
          ['#', 'Tablica', 'Tip', 'Firma', 'Kategorija', 'Napomena'],
          (popis || []).map((v, i) => ({
            id: v.id,
            kategorija: v.kategorija,
            celije: [i + 1, <strong key="tablica">{v.tablica}</strong>, v.tip_vozila, v.firme?.naziv || '-', v.kategorija, v.napomena || '-'],
          })),
          (red) => red.id,
          (red) => red.kategorija === 'dnevni' ? { bgcolor: 'success.lighter' } : undefined,
        )}

        <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
          ⬅️ Ulazi ({ulazi.length})
        </Typography>
        {ulazi.length === 0 ? (
          <Typography color="text.secondary" sx={{ mb: 2 }}>Nema ulaza u ovoj smeni.</Typography>
        ) : renderTabela(
          ['#', 'Tablica', 'Tip', 'Firma', 'Vreme'],
          ulazi.map((v, i) => ({
            id: v.id,
            kategorija: v.kategorija,
            celije: [i + 1, <strong key="tablica">{v.tablica}</strong>, v.tip_vozila, v.firme?.naziv || '-', new Date(v.vreme).toLocaleTimeString('sr-RS')],
          })),
          (red) => red.id,
          (red) => red.kategorija === 'dnevni' ? { bgcolor: 'success.lighter' } : undefined,
        )}

        <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>
          ➡️ Izlazi ({izlazi.length})
        </Typography>
        {izlazi.length === 0 ? (
          <Typography color="text.secondary" sx={{ mb: 2 }}>Nema izlaza u ovoj smeni.</Typography>
        ) : renderTabela(
          ['#', 'Tablica', 'Tip', 'Firma', 'Vreme'],
          izlazi.map((v, i) => ({
            id: v.id,
            kategorija: v.kategorija,
            celije: [i + 1, <strong key="tablica">{v.tablica}</strong>, v.tip_vozila, v.firme?.naziv || '-', new Date(v.vreme).toLocaleTimeString('sr-RS')],
          })),
          (red) => red.id,
          (red) => red.kategorija === 'dnevni' ? { bgcolor: 'success.lighter' } : undefined,
        )}
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 2 }} className="no-print">
        <Button variant="contained" onClick={handleStampa}>🖨️ Štampaj</Button>
        <Button variant="outlined" onClick={onZatvori}>Zatvori</Button>
      </Stack>

      <EmailForma
        subject={`Izveštaj smene — ${new Date(smena.vreme_pocetka).toLocaleDateString('sr-RS')}`}
        datum={new Date(smena.vreme_pocetka).toLocaleDateString('sr-RS')}
        portir={korisnik?.ime || 'Nepoznat'}
        brojVozila={popis?.length || 0}
        sadrzaj={`Popis:\n${tekstPopis || '(nema popisanih vozila)'}\n\nPo firmama:\n${tekstPoFirmama || '(nema pregleda po firmama i tipovima)'}\n\nPrekoračenja potvrđena tokom smene:\n${tekstPotvrdjenihPrekoracenja}`}
        brojUlaza={ulazi.length}
        ulazi={tekstUlazi}
        brojIzlaza={izlazi.length}
        izlazi={tekstIzlazi}
        poFirmama={tekstPoFirmama}
        prekoracenja={`${tekstPrekoracenja}\n\nPotvrđena tokom smene:\n${tekstPotvrdjenihPrekoracenja}`}
      />
    </Box>
  )
}