/**
 * Blacklist de tokens em memória (invalida JWT no logout).
 * MVP: em memória. Produção multi-instância: migrar para Redis.
 */
const blacklist = new Set<string>();

export function blacklistToken(token: string): void {
  blacklist.add(token);
}

export function isTokenBlacklisted(token: string): boolean {
  return blacklist.has(token);
}
