export function ocistiTablicu(tekst) {
  if (!tekst) return ''
  return tekst
    .replace(/\s+/g, '')      // ukloni sve razmake
    .replace(/-/g, '')        // ukloni crtice
    .replace(/\./g, '')       // ukloni tačke
    .toUpperCase()            // sve velika slova
}