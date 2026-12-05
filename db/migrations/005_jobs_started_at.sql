-- Colonne de suivi du démarrage des jobs pour la reprise des traitements bloqués.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS started_at TIMESTAMP WITH TIME ZONE;
CREATE INDEX IF NOT EXISTS jobs_status_attempts_idx ON jobs (status, attempts, id);
