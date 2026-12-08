import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { izracunajCenu } from './dnevnaVozilaHelper'
import FormaUlazIzlaz from './FormaUlazIzlaz'

const formatDinara = (iznos) => `${new Intl.NumberFormat('sr-RS').format(iznos)} din`

function uLokalniDatumVreme(vrednost) {
  const datum = vrednost ? new Date(vrednost) : new Date()
  return new Date(datum.getTime() - datum.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function prikaziDatumVreme(vrednost) {
  return vrednost ? new Date(vrednost).toLocaleString('sr-RS') : 'Nije uneto'
}

export default function DnevnaVozila({ smenaId, portirId, uloga, jeAdmin, onZatvori }) {
  const [vozila, setVozila] = useState([])
  const [ucitavam, setUcitavam] = useState(true)
  const [greska, setGreska] = useState(null)
  const [poruka, setPoruka] = useState('')
  const [trenutnoVreme, setTrenutnoVreme] = useState(0)
  const [cuvamId, setCuvamId] = useState(null)
  const [vremeIzmene, setVremeIzmene] = useState(null)
  const [prikaziDodavanje, setPrikaziDodavanje] = useState(false)
  const mozeDodatiDnevno = ['admin', 'portir'].includes(uloga)

  const preuzmiVozila = useCallback(async () => {
    const { data, error } = await supabase
      .from('dnevna_vozila_status')
      .select('*, firme(naziv)')
      .eq('prisutan', true)
      .order('vreme_poslednjeg_unosa', { ascending: true })

    if (error) throw error
    return data || []
  }, [])

  const osveziVozila = useCallback(async () => {
    setUcitavam(true)
    setGreska(null)
    try {
      setVozila(await preuzmiVozila())
      setTrenutnoVreme(Date.now())
    } catch (error) {
      setGreska(`Greška pri učitavanju dnevnih vozila: ${error.message}`)
    } finally {
      setUcitavam(false)
    }
  }, [preuzmiVozila])

  useEffect(() => {
    let aktivan = true
    const ucitaj = () => {
      preuzmiVozila()
        .then((data) => {
          if (!aktivan) return
          setVozila(data)
          setTrenutnoVreme(Date.now())
          setGreska(null)
        })
        .catch((error) => {
          if (aktivan) setGreska(`Greška pri učitavanju dnevnih vozila: ${error.message}`)
        })
        .finally(() => {
          if (aktivan) setUcitavam(false)
        })
    }

    ucitaj()
    const timer = setInterval(() => {
      setTrenutnoVreme(Date.now())
      ucitaj()
    }, 60_000)
    return () => {
      aktivan = false
      clearInterval(timer)
    }
  }, [preuzmiVozila])

  const sacuvajVremeUlaska = async (e, vozilo) => {
    e.preventDefault()
    if (!vremeIzmene?.vrednost) {
      setGreska('Unesite vreme ulaska.')
      return
    }

    const datum = new Date(vremeIzmene.vrednost)
    if (Number.isNaN(datum.getTime()) || datum.getTime() > Date.now()) {
      setGreska('Vreme ulaska nije ispravno ili je u budućnosti.')
      return
    }

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase
        .from('dnevna_vozila_status')
        .update({ vreme_ulaska: datum.toISOString() })
        .eq('id', vozilo.id)

      if (error) throw error
      setVremeIzmene(null)
      setPoruka(`Vreme ulaska za ${vozilo.tablica} je sačuvano.`)
      setTrenutnoVreme(Date.now())
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri čuvanju vremena ulaska: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  const evidentirajUplatu = async (vozilo) => {
    const iznosZaNaplatu = Math.max(
      0,
      izracunajCenu(vozilo.vreme_ulaska, Date.now()) - (vozilo.iznos_placen || 0),
    )
    if (iznosZaNaplatu === 0) {
      await osveziVozila()
      return
    }

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase
        .from('dnevna_vozila_status')
        .update({
          iznos_placen: vozilo.iznos_placen + iznosZaNaplatu,
          vreme_placanja: new Date().toISOString(),
        })
        .eq('id', vozilo.id)

      if (error) throw error
      setPoruka(`Uplata za ${vozilo.tablica} je sačuvana.`)
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri evidentiranju uplate: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  const evidentirajIzlaz = async (vozilo) => {
    const iznosZaNaplatu = vozilo.vreme_ulaska
      ? Math.max(0, izracunajCenu(vozilo.vreme_ulaska, Date.now()) - (vozilo.iznos_placen || 0))
      : 0
    const napomenaZaPotvrdu = iznosZaNaplatu > 0
      ? ` Ostaje za naplatu ${formatDinara(iznosZaNaplatu)}.`
      : ''
    if (!confirm(`Evidentirati izlaz vozila ${vozilo.tablica}?${napomenaZaPotvrdu}`)) return

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase.from('evidencija').insert({
        smena_id: smenaId || null,
        portir_id: portirId || null,
        tablica: vozilo.tablica,
        firma_id: vozilo.firma_id || null,
        tip_vozila: vozilo.tip_vozila,
        kategorija: 'dnevni',
        tip_unosa: 'izlaz',
        napomena: 'Izlaz evidentiran iz dnevnih vozila',
      })

      if (error) throw error
      setPoruka(`Izlaz za ${vozilo.tablica} je evidentiran.`)
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri evidentiranju izlaza: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  const ukloniKaoGresku = async (vozilo) => {
    if (!jeAdmin) return
    if (!confirm(`Ukloniti ${vozilo.tablica} sa aktivne liste kao grešku? Istorijski unos ostaje sačuvan.`)) return

    setCuvamId(vozilo.id)
    setGreska(null)
    setPoruka('')
    try {
      const { error } = await supabase.rpc('oznaci_dnevno_vozilo_greskom', {
        p_status_id: vozilo.id,
      })

      if (error) throw error
      setPoruka(`${vozilo.tablica} je uklonjeno sa aktivne liste kao greška. Istorija je sačuvana.`)
      await osveziVozila()
    } catch (error) {
      setGreska(`Greška pri uklanjanju vozila: ${error.message}`)
    } finally {
      setCuvamId(null)
    }
  }

  return (
    <main style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Dnevna vozila</h2>
          <p style={{ margin: '5px 0 0', color: '#666' }}>Trenutno prisutna vozila dnevnog plaćanja</p>
        </div>
        <button type="button" onClick={onZatvori} style={{ padding: '8px 12px' }}>← Nazad</button>
      </div>

      {greska && <p role="alert" style={{ color: '#b91c1c', background: '#fef2f2', padding: 10, borderRadius: 6 }}>{greska}</p>}
      {poruka && <p role="status" style={{ color: '#166534', background: '#f0fdf4', padding: 10, borderRadius: 6 }}>{poruka}</p>}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Prisutna vozila ({vozila.length})</h3>
        <button type="button" onClick={osveziVozila} disabled={ucitavam} style={{ padding: '8px 12px' }}>
          {ucitavam ? 'Osvežavam...' : 'Osveži'}
        </button>
      </div>

      {mozeDodatiDnevno && (
        <button
          type="button"
          onClick={() => setPrikaziDodavanje(!prikaziDodavanje)}
          style={{ width: '100%', padding: 12, marginBottom: 12, color: '#166534', background: '#f0fdf4', border: '1px solid #22c55e', borderRadius: 6, fontWeight: 'bold' }}
        >
          {prikaziDodavanje ? 'Otkaži naknadni unos' : '➕ Dodaj propušteno dnevno vozilo'}
        </button>
      )}

      {mozeDodatiDnevno && prikaziDodavanje && (
        <FormaUlazIzlaz
          smenaId={smenaId}
          portirId={portirId}
          tipUnosa="ulaz"
          naknadniDnevniUlaz
          onSacuvano={() => {
            setPrikaziDodavanje(false)
            setPoruka('Naknadni ulaz dnevnog vozila je evidentiran.')
            setTrenutnoVreme(Date.now())
            osveziVozila()
          }}
          onOtkazi={() => setPrikaziDodavanje(false)}
        />
      )}

      {ucitavam && vozila.length === 0 && <p>Učitavam vozila...</p>}
      {!ucitavam && !greska && vozila.length === 0 && (
        <p style={{ padding: 16, background: '#f9fafb', borderRadius: 8, color: '#555' }}>
          Nema prisutnih vozila dnevnog plaćanja.
        </p>
      )}

      <div style={{ display: 'grid', gap: 12 }}>
        {vozila.map((vozilo) => {
          const iznosZaNaplatu = vozilo.vreme_ulaska
            ? Math.max(0, izracunajCenu(vozilo.vreme_ulaska, trenutnoVreme) - (vozilo.iznos_placen || 0))
            : null
          const status = iznosZaNaplatu === null ? 'vreme-nedostaje' : iznosZaNaplatu > 0 ? 'neplaceno' : 'placeno'
          const boje = status === 'placeno'
            ? { pozadina: '#f0fdf4', ivica: '#22c55e', tekst: '#166534' }
            : status === 'neplaceno'
              ? { pozadina: '#fef2f2', ivica: '#ef4444', tekst: '#991b1b' }
              : { pozadina: '#fffbeb', ivica: '#f59e0b', tekst: '#92400e' }

          return (
            <article
              key={vozilo.id}
              style={{ padding: 14, borderRadius: 8, border: `1px solid ${boje.ivica}`, borderLeft: `6px solid ${boje.ivica}`, background: boje.pozadina }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <strong style={{ fontSize: 20 }}>{vozilo.tablica}</strong>
                  <div style={{ marginTop: 4 }}>{vozilo.firme?.naziv || 'Firma nije navedena'} — {vozilo.tip_vozila}</div>
                </div>
                <strong style={{ color: boje.tekst, alignSelf: 'center' }}>
                  {status === 'placeno' ? 'PLAĆENO' : status === 'neplaceno' ? `ZA NAPLATU: ${formatDinara(iznosZaNaplatu)}` : 'UNESITE VREME ULAZA'}
                </strong>
              </div>

              <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.6 }}>
                <div>Vreme ulaska: <strong>{prikaziDatumVreme(vozilo.vreme_ulaska)}</strong></div>
                <div>Poslednji unos: {prikaziDatumVreme(vozilo.vreme_poslednjeg_unosa)} ({vozilo.tip_unosa})</div>
                {vozilo.vreme_ulaska && <div>Ukupno po obračunu: {formatDinara(izracunajCenu(vozilo.vreme_ulaska, trenutnoVreme))}</div>}
                <div>Do sada plaćeno: {formatDinara(vozilo.iznos_placen || 0)}</div>
                {vozilo.vreme_placanja && <div>Poslednja uplata: {prikaziDatumVreme(vozilo.vreme_placanja)}</div>}
              </div>

              {status === 'placeno' && (
                <p style={{ color: '#92400e', margin: '8px 0 0', fontWeight: 600 }}>
                  Vozilo je plaćeno, ali je i dalje evidentirano kao prisutno — proverite da li je izašlo.
                </p>
              )}
              {status === 'neplaceno' && vozilo.iznos_placen > 0 && (
                <p style={{ color: '#991b1b', margin: '8px 0 0', fontWeight: 600 }}>
                  Potrebna je doplata od {formatDinara(iznosZaNaplatu)}.
                </p>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                {!vozilo.vreme_ulaska && vremeIzmene?.id !== vozilo.id && (
                  <button
                    type="button"
                    onClick={() => setVremeIzmene({ id: vozilo.id, vrednost: '' })}
                    style={{ padding: '9px 12px' }}
                  >
                    Unesi vreme ulaza
                  </button>
                )}
                {vremeIzmene?.id === vozilo.id && (
                  <form onSubmit={(e) => sacuvajVremeUlaska(e, vozilo)} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      type="datetime-local"
                      value={vremeIzmene.vrednost}
                      max={trenutnoVreme ? uLokalniDatumVreme(new Date(trenutnoVreme)) : undefined}
                      onChange={(e) => setVremeIzmene({ ...vremeIzmene, vrednost: e.target.value })}
                      required
                      style={{ padding: 8, maxWidth: '100%' }}
                    />
                    <button type="submit" disabled={cuvamId === vozilo.id} style={{ padding: '8px 12px' }}>
                      Sačuvaj vreme
                    </button>
                    <button type="button" onClick={() => setVremeIzmene(null)} style={{ padding: '8px 12px' }}>Otkaži</button>
                  </form>
                )}
                {iznosZaNaplatu > 0 && (
                  <button
                    type="button"
                    onClick={() => evidentirajUplatu(vozilo)}
                    disabled={cuvamId === vozilo.id}
                    style={{ padding: '9px 12px', background: '#16a34a', color: 'white', border: 0, borderRadius: 6 }}
                  >
                    Evidentiraj uplatu · {formatDinara(iznosZaNaplatu)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => evidentirajIzlaz(vozilo)}
                  disabled={cuvamId === vozilo.id}
                  style={{ padding: '9px 12px', background: '#dc2626', color: 'white', border: 0, borderRadius: 6 }}
                >
                  {cuvamId === vozilo.id ? 'Čuvam...' : 'Evidentiraj izlaz'}
                </button>
                {jeAdmin && (
                  <button
                    type="button"
                    onClick={() => ukloniKaoGresku(vozilo)}
                    disabled={cuvamId === vozilo.id}
                    style={{ padding: '9px 12px', color: '#991b1b', background: 'white', border: '1px solid #ef4444', borderRadius: 6 }}
                  >
                    Ukloni kao grešku
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </main>
  )
}
