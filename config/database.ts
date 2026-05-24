/**
 * Config source: https://git.io/JesV9
 *
 * Feel free to let us know via PR, if you find something broken in this config
 * file.
 */

import Env from '@ioc:Adonis/Core/Env'
import { DatabaseConfig } from '@ioc:Adonis/Lucid/Database'

const databaseConfig: DatabaseConfig = {
  /*
  |--------------------------------------------------------------------------
  | Connection
  |--------------------------------------------------------------------------
  */
  connection: Env.get('DB_CONNECTION', 'pg'),

  connections: {
    /*
    |--------------------------------------------------------------------------
    | PostgreSQL
    |--------------------------------------------------------------------------
    |
    | npm i pg
    |
    */
    pg: {
      client: 'pg',
      connection: {
        host: Env.get('PG_HOST', 'localhost'),
        port: Number(Env.get('PG_PORT', '5432')),
        user: Env.get('PG_USER', 'postgres'),
        password: Env.get('PG_PASSWORD', ''),
        database: Env.get('PG_DB_NAME', 'padel_db'),
      },
      healthCheck: false,
      debug: false,
    },

    /*
    |--------------------------------------------------------------------------
    | SQLite (legacy)
    |--------------------------------------------------------------------------
    */
    sqlite: {
      client: 'sqlite',
      connection: {
        filename: Env.get('DIR', '') + Env.get('DB_SQLITE_FILE', '/db.sqlite'),
      },
      useNullAsDefault: true,
      healthCheck: false,
      debug: false,
    },
  },
}

export default databaseConfig
