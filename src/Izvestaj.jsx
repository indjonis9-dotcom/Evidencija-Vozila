import EmailForma from './EmailForma'

export default function Izvestaj({ smena, popis, ulaziIzlazi, korisnik, onZatvori }) {
  // Razdvoji ulaze i izlaze
  const ulazi = (ulaziIzlazi || []).filter(u => u.tip_unosa === 'ulaz')
  const izlazi = (ulaziIzlazi || []).filter(u => u.tip_unosa === 'izlaz')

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

  const pregledRedovi = Object.values(pregledPoFirmama)
    .map(red => ({
      ...red,
      mesecniBroj: red.mesečne.size,
      dnevniBroj: red.dnevne.size,
      putnickiBroj: red.putničke.size,
      prekoracenje: red.dozvoljeno !== null
        ? Math.max(0, red.mesečne.size - red.dozvoljeno)
        : 0,
    }))
    .filter(red => red.mesecniBroj > 0 || red.dnevniBroj > 0 || red.putnickiBroj > 0)
    .sort((a, b) => a.firma.localeCompare(b.firma, 'sr'))

  const tekstPoFirmama = pregledRedovi.map(red =>
    `${red.firma} | Mesečna: ${red.mesecniBroj}${red.dozvoljeno !== null ? '/' + red.dozvoljeno : ''} | Dnevna: ${red.dnevniBroj} | Putnička: ${red.putnickiBroj}${red.prekoracenje > 0 ? ' | PREKORAČENJE +' + red.prekoracenje : ''}`
  ).join('\n\n')

  const tekstPrekoracenja = pregledRedovi
    .filter(red => red.prekoracenje > 0)
    .map(red => `${red.firma}: ${red.mesecniBroj} vozila, dozvoljeno ${red.dozvoljeno}, prekoračenje +${red.prekoracenje}`)
    .join('\n') || 'Nema prekoračenja.'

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

  return (
    <div style={{ padding: 20, maxWidth: 800, margin: 'auto' }}>
      <div id="izvestaj-za-stampu">
        <h2>Izveštaj smene</h2>
        <p>
          <strong>Datum:</strong> {new Date(smena.vreme_pocetka).toLocaleDateString('sr-RS')}<br />
          <strong>Portir:</strong> {korisnik?.ime || '-'}<br />
          <strong>Početak smene:</strong> {new Date(smena.vreme_pocetka).toLocaleString('sr-RS')}<br />
          <strong>Kraj smene:</strong> {smena.vreme_kraja ? new Date(smena.vreme_kraja).toLocaleString('sr-RS') : '-'}
        </p>

        {/* PREGLED PO FIRMAMA */}
        <h3>🏢 Popis po firmama i tipovima</h3>
        {pregledRedovi.length === 0 ? (
          <p>Nema popisanih vozila.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20 }}>
            <thead>
              <tr style={{ backgroundColor: '#e0e7ff' }}>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Firma</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>Mesečna</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>Dnevna</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>Putnička</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>Dozvoljeno</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>Prekoračenje</th>
              </tr>
            </thead>
            <tbody>
              {pregledRedovi.map((red, i) => (
                <tr key={`${red.firma}-${i}`} style={{ backgroundColor: red.prekoracenje > 0 ? '#fef2f2' : 'white' }}>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}><strong>{red.firma}</strong></td>
                  <td style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>{red.mesecniBroj}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>{red.dnevniBroj}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>{red.putnickiBroj}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center' }}>{red.dozvoljeno ?? '-'}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6, textAlign: 'center', color: red.prekoracenje > 0 ? '#dc2626' : '#16a34a', fontWeight: 'bold' }}>
                    {red.prekoracenje > 0 ? `+${red.prekoracenje}` : 'OK'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {pregledRedovi.some(red => red.prekoracenje > 0) && (
          <p style={{ color: '#dc2626', fontWeight: 'bold', marginBottom: 20 }}>
            ⚠️ Prekoračenja:
            {' '}
            {pregledRedovi
              .filter(red => red.prekoracenje > 0)
              .map(red => `${red.firma}: +${red.prekoracenje}`)
              .join('; ')}
          </p>
        )}

        {/* POPIS */}
        <h3>📋 Popis ({popis?.length || 0})</h3>
        {(popis || []).length === 0 ? (
          <p>Nema popisanih vozila.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20 }}>
            <thead>
              <tr style={{ backgroundColor: '#eee' }}>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>#</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tablica</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tip</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Firma</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Kategorija</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Napomena</th>
              </tr>
            </thead>
            <tbody>
              {(popis || []).map((v, i) => (
                <tr key={v.id}>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{i + 1}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}><strong>{v.tablica}</strong></td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.tip_vozila}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.firme?.naziv || '-'}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.kategorija}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.napomena || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ULAZI */}
        <h3>⬅️ Ulazi ({ulazi.length})</h3>
        {ulazi.length === 0 ? (
          <p>Nema ulaza u ovoj smeni.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20 }}>
            <thead>
              <tr style={{ backgroundColor: '#e8f5e9' }}>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>#</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tablica</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tip</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Firma</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Vreme</th>
              </tr>
            </thead>
            <tbody>
              {ulazi.map((v, i) => (
                <tr key={v.id}>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{i + 1}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}><strong>{v.tablica}</strong></td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.tip_vozila}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.firme?.naziv || '-'}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{new Date(v.vreme).toLocaleTimeString('sr-RS')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* IZLAZI */}
        <h3>➡️ Izlazi ({izlazi.length})</h3>
        {izlazi.length === 0 ? (
          <p>Nema izlaza u ovoj smeni.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#ffebee' }}>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>#</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tablica</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tip</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Firma</th>
                <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Vreme</th>
              </tr>
            </thead>
            <tbody>
              {izlazi.map((v, i) => (
                <tr key={v.id}>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{i + 1}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}><strong>{v.tablica}</strong></td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.tip_vozila}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.firme?.naziv || '-'}</td>
                  <td style={{ border: '1px solid #ccc', padding: 6 }}>{new Date(v.vreme).toLocaleTimeString('sr-RS')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Dugmad */}
      <div style={{ marginTop: 30, display: 'flex', gap: 10, flexWrap: 'wrap' }} className="no-print">
        <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          🖨️ Štampaj
        </button>
        <button onClick={onZatvori} style={{ padding: '10px 20px' }}>
          Zatvori
        </button>
      </div>

      <EmailForma
        subject={`Izveštaj smene — ${new Date(smena.vreme_pocetka).toLocaleDateString('sr-RS')}`}
        datum={new Date(smena.vreme_pocetka).toLocaleDateString('sr-RS')}
        portir={korisnik?.ime || 'Nepoznat'}
        brojVozila={popis?.length || 0}
        sadrzaj={`Popis:\n${tekstPopis || '(nema popisanih vozila)'}\n\nPo firmama:\n${tekstPoFirmama || '(nema pregleda po firmama i tipovima)'}`}
        brojUlaza={ulazi.length}
        ulazi={tekstUlazi}
        brojIzlaza={izlazi.length}
        izlazi={tekstIzlazi}
        poFirmama={tekstPoFirmama}
        prekoracenja={tekstPrekoracenja}
      />
    </div>
  )
}