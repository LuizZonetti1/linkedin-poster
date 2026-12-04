declare global {
  namespace Express {
    interface Request {
      /** Preenchido pelo ensureAuthenticated a partir do JWT. Só existe em rotas protegidas. */
      user: { id: string };
    }
  }
}

export {};
