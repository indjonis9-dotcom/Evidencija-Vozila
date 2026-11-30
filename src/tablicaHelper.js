export function ocistiTablicu(tekst) {
  if (!tekst) return ''
  return tekst
    .replace(/\s+/g, '')
    .replace(/-/g, '')
    .replace(/\./g, '')
    .toUpperCase()
}