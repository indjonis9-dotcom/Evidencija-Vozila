import { supabase } from './supabaseClient.js'

const formatterVremenaSmene = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Belgrade',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// Nađi korisnika po auth_id
export async function nadjiKorisnika(authId) {
  const { data, error } = await supabase
    .from('korisnici')
    .select('id, ime, uloga')
    .eq('auth_id', authId)
    .maybeSingle()

  if (error) throw error
  return data
}

// Odredi koja je smena aktivna na osnovu trenutnog vremena
export function odrediAktivnuSmenu(sada = new Date()) {
  const delovi = Object.fromEntries(
    formatterVremenaSmene.formatToParts(sada).map(({ type, value }) => [type, value]),
  )
  const vreme = Number(delovi.hour) + Number(delovi.minute) / 60
  const datumDanas = `${delovi.year}-${delovi.month}-${delovi.day}`

  // Dnevna: preuzimanje od 06:00, zvanični termin 07:00–19:00.
  if (vreme >= 6 && vreme < 18) {
    return { tip: 'dnevna', datum: datumDanas }
  }

  // Noćna: preuzimanje od 18:00, zvanični termin 19:00–07:00.
  if (vreme >= 18) {
    return { tip: 'nocna', datum: datumDanas }
  }

  const juce = new Date(Date.UTC(Number(delovi.year), Number(delovi.month) - 1, Number(delovi.day) - 1))
  return { tip: 'nocna', datum: juce.toISOString().slice(0, 10) }
}

export async function nadjiAktivnuSmenu(portirId) {
  const { data, error } = await supabase
    .from('smene')
    .select('id, vreme_pocetka, status, tip_smene, datum')
    .eq('portir_id', portirId)
    .eq('status', 'u_toku')
    .order('vreme_pocetka', { ascending: false })
    .limit(1)

  if (error) throw error
  return data?.[0] || null
}

export function daLiMozeDaSeKreiraNovaSmena(aktivneSmene) {
  return !aktivneSmene?.[0]
}

// Nađi ili kreiraj smenu, ponovo otvarajući završenu smenu u tekućem terminu
export async function nadjiIliKreirajSmenu(portirId) {
  const aktivna = odrediAktivnuSmenu()
  if (!aktivna) {
    throw new Error('Trenutno nije vreme ni za jednu smenu.')
  }

  // Jedan portir ne može istovremeno imati više aktivnih smena.
  // Ako postojeći u_toku zapis pripada drugoj smeni po tipu ili terminu,
  // korisnika prebacujemo na taj zapis umesto da kreiramo novu smenu.
  const { data: aktivneSmene, error: errAktivne } = await supabase
    .from('smene')
    .select('id, vreme_pocetka, status, tip_smene, datum')
    .eq('portir_id', portirId)
    .eq('status', 'u_toku')
    .order('vreme_pocetka', { ascending: false })
    .limit(1)

  if (errAktivne) throw errAktivne
  if (!daLiMozeDaSeKreiraNovaSmena(aktivneSmene)) {
    return aktivneSmene[0]
  }

  // Proveri da li ta smena već postoji za tog portira i taj datum
  const { data: postojeca, error: errPretraga } = await supabase
    .from('smene')
    .select('id, vreme_pocetka, status, tip_smene, datum')
    .eq('portir_id', portirId)
    .eq('datum', aktivna.datum)
    .eq('tip_smene', aktivna.tip)
    .maybeSingle()

  if (errPretraga) throw errPretraga

  if (postojeca) {
    if (postojeca.status === 'zavrsena') {
      // Ako je završena, ali smo još uvek u vremenskom okviru — ponovo otvori
      const { data: ponovoOtvorena, error: errOtvori } = await supabase
        .from('smene')
        .update({
          status: 'u_toku',
          vreme_kraja: null
        })
        .eq('id', postojeca.id)
        .select()
        .single()

      if (errOtvori) throw errOtvori
      return ponovoOtvorena
    }
    return postojeca
  }

  // Kreiraj novu smenu
  const { data, error } = await supabase
    .from('smene')
    .insert({
      portir_id: portirId,
      datum: aktivna.datum,
      tip_smene: aktivna.tip,
      status: 'u_toku'
    })
    .select()
    .single()

  if (error) throw error
  return data
}

// Završi smenu
export async function zavrsiSmenu(smenaId) {
  const { error } = await supabase
    .from('smene')
    .update({
      status: 'zavrsena',
      vreme_kraja: new Date().toISOString()
    })
    .eq('id', smenaId)

  if (error) throw error
}