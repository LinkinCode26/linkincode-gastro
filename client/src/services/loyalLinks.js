// [GastroLoyal] Código y link de la tarjeta
export const CODE_LENGTH = 10

export const normalizeCode = (s) =>
  String(s ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')

export const formatCode = (code) => `${code.slice(0, 5)}-${code.slice(5)}`

// El cliente abre su tarjeta en {tenant}.linkincode.com.ar/tarjeta/{código}
export const cardUrl = (code) => `${window.location.origin}/tarjeta/${code}`