// Name rules shared by splits, split days and custom exercises.

/** A name as saved: trimmed of surrounding whitespace. Null when nothing is left (a blank name). */
export function validName(raw: string): string | null {
  const name = raw.trim()
  return name === '' ? null : name
}

/** The name a duplicated built-in exercise gets: "<name> (copy)". */
export function duplicateName(name: string): string {
  return `${name} (copy)`
}
