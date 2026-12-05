import emailjs from '@emailjs/browser'

const SERVICE_ID = 'service_dwa4e2l'
const TEMPLATE_ID = 'template_ylx64zh'
const PUBLIC_KEY = 'g65RsfyWa79puX1Ea'

export async function posaljiEmail({
  toEmail,
  subject,
  datum,
  portir,
  brojVozila,
  sadrzaj,
  brojUlaza,
  ulazi,
  brojIzlaza,
  izlazi,
  poFirmama,
  prekoracenja
}) {
  if (!toEmail || !toEmail.trim()) {
    throw new Error('Email adresa je obavezna.')
  }

  const parametri = {
    to_email: toEmail.trim(),
    subject: subject || 'Izveštaj',
    datum: datum || new Date().toLocaleDateString('sr-RS'),
    portir: portir || 'Admin',
    broj_vozila: brojVozila ?? '-',
    lista: sadrzaj || '(nema podataka)',
    broj_ulaza: brojUlaza ?? '-',
    ulazi: ulazi || '(nema ulaza)',
    broj_izlaza: brojIzlaza ?? '-',
    izlazi: izlazi || '(nema izlaza)',
    po_firmama: poFirmama || '(nema pregleda po firmama)',
    prekoracenja: prekoracenja || 'Nema prekoračenja.',
  }

  const rezultat = await emailjs.send(SERVICE_ID, TEMPLATE_ID, parametri, PUBLIC_KEY)
  if (rezultat.status !== 200) {
    throw new Error('Email nije poslat: ' + JSON.stringify(rezultat))
  }
  return rezultat
}
