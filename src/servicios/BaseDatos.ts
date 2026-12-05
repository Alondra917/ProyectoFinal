import * as SQLite from 'expo-sqlite';

// Versión del esquema, guardada en PRAGMA user_version (patrón de la documentación de expo-sqlite).
// 1: tabla de la v1 (Aplicaciones Móviles).
// 2: columnas del triaje y del reporte (v2, specs/02-data-model.md).
const VERSION_ESQUEMA = 2;

async function migrar(db: SQLite.SQLiteDatabase) {
  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = fila?.user_version ?? 0;
  if (version >= VERSION_ESQUEMA) return;

  if (version < 1) {
    // Las bases de la v1 tienen user_version = 0 pero ya tienen la tabla: por eso IF NOT EXISTS.
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS hallazgos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        foto TEXT NOT NULL,
        clase_predicha TEXT NOT NULL,
        confianza REAL NOT NULL,
        confiable INTEGER NOT NULL,
        fecha TEXT NOT NULL,
        latitud REAL,
        longitud REAL
      );
    `);
    version = 1;
  }

  if (version < 2) {
    // Los hallazgos de la v1 quedan con NULL y reporte = 'no_aplica'.
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        ALTER TABLE hallazgos ADD COLUMN estado_modelo TEXT;
        ALTER TABLE hallazgos ADD COLUMN confianza_estado REAL;
        ALTER TABLE hallazgos ADD COLUMN respuestas_triaje TEXT;
        ALTER TABLE hallazgos ADD COLUMN nivel_accion TEXT;
        ALTER TABLE hallazgos ADD COLUMN reporte TEXT NOT NULL DEFAULT 'no_aplica';
      `);
    });
    version = 2;
  }

  await db.execAsync(`PRAGMA user_version = ${VERSION_ESQUEMA}`);
}

let promesa: Promise<SQLite.SQLiteDatabase> | null = null;

export function obtenerBaseDatos(): Promise<SQLite.SQLiteDatabase> {
  if (!promesa) {
    promesa = (async () => {
      const db = await SQLite.openDatabaseAsync('hallazgos.db');
      await db.execAsync('PRAGMA journal_mode = WAL;');
      await migrar(db);
      return db;
    })();
    promesa.catch(() => {
      promesa = null;
    });
  }
  return promesa;
}
