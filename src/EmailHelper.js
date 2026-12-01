import emailjs from '@emailjs/browser'

const SERVICE_ID = 'service_dwa4e2l'
const TEMPLATE_ID = 'template_ylx64zh'
const PUBLIC_KEY = 'g65RsfyWa79puX1Ea'

export async function posaljiEmail({ toEmail, subject, sadrzaj }) {
  if (!toEmail || !toEmail.trim()) {
    throw new Error('Email adresa je obavezna.')
  }

  const parametri = {
    to_email: toEmail.trim(),
    datum: new Date().toLocaleDateString('sr-RS'),
    portir: 'Admin',
    broj_vozila: '',
    lista: sadrzaj,
    subject: subject || 'Izveštaj',
  }

  const rezultat = await emailjs.send(SERVICE_ID, TEMPLATE_ID, parametri, PUBLIC_KEY)
  if (rezultat.status !== 200) {
    throw new Error('Email nije poslat: ' + JSON.stringify(rezultat))
  }
  return rezultat
}