import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import migrations from '../../../drizzle/migrations';
import { db } from '../db';
import { runSeed } from '../seed/runSeed';

type DbState = { ready: boolean; error: Error | null };

/** Runs pending migrations, then the (idempotent) seed. `ready` once the DB is usable. */
export function useDatabaseReady(): DbState {
  const [state, setState] = useState<DbState>({ ready: false, error: null });

  useEffect(() => {
    // Same as drizzle's useMigrations, plus the seed in the same chain.
    migrate(db, migrations)
      .then(() => {
        runSeed(db);
        setState({ ready: true, error: null });
      })
      .catch((e: unknown) => {
        setState({ ready: false, error: e instanceof Error ? e : new Error(String(e)) });
      });
  }, []);

  return state;
}
