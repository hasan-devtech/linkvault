const { Pool } = require("pg");
const pool = new Pool({
    connectionTimeoutMillis: 5000
});
pool.on("error", (error) => {
    console.error("[PostgreSQL] Unexpected idle client error", {
        name: error.name,
        code: error.code
    });
});

module.exports = pool;