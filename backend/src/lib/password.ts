import bcrypt from 'bcryptjs';

// RNF01: custo mínimo 10; 12 deixa cada tentativa de força bruta mais lenta.
export const BCRYPT_COST = 12;

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export function comparePassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}
