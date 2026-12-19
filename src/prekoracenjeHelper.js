const oznakaPotvrdePrekoracenja = 'PREKORAČENJE POTVRĐENO'

export function jePrekoracenjePotvrdjeno(unos) {
  return unos?.prekoracenje_potvrdjeno === true ||
    (typeof unos?.napomena === 'string' && unos.napomena.includes(oznakaPotvrdePrekoracenja))
}
