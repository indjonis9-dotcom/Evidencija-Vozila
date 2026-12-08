export function ocistiTablicu(tekst) {
  if (!tekst) return ''
  return tekst
    .replace(/\s+/g, '')
    .replace(/-/g, '')
    .replace(/\./g, '')
    .toUpperCase()
}

export function kljucZaPoredjenjeTablice(tekst) {
  return ocistiTablicu(tekst)
    .normalize('NFC')
    .replace(/[ČĆ]/g, 'C')
    .replace(/Ž/g, 'Z')
    .replace(/Đ/g, 'D')
}
