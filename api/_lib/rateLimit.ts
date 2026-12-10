import type { Pool } from 'pg';

/**
 * Compte une requête pour la clé donnée dans la fenêtre courante.
 * Renvoie true si la requête est autorisée, false si la limite est dépassée.
 */
export async function requeteAutorisee(
  pool: Pool,
  cle: string,
  maximum: number,
  fenetreSecondes: number
): Promise<boolean> {
  const debutFenetre = new Date(Math.floor(Date.now() / (fenetreSecondes * 1000)) * fenetreSecondes * 1000);
  const r = await pool.query<{ compteur: number }>(
    `INSERT INTO rate_limits (cle, fenetre, compteur) VALUES ($1, $2, 1)
     ON CONFLICT (cle) DO UPDATE SET
       compteur = CASE WHEN rate_limits.fenetre = EXCLUDED.fenetre THEN rate_limits.compteur + 1 ELSE 1 END,
       fenetre = EXCLUDED.fenetre
     RETURNING compteur`,
    [cle, debutFenetre]
  );
  return r.rows[0].compteur <= maximum;
}
