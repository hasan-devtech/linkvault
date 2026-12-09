
const pool = require("../db");

async function insertLink(originalUrl, shortCode) {
    const result = await pool.query(
        `
        INSERT INTO public.links (original_url, short_code)
        VALUES ($1, $2)
        ON CONFLICT (short_code) DO NOTHING
        RETURNING id, original_url, short_code, created_at
        `,
        [originalUrl, shortCode]
    );
    return result.rows[0] ?? null;
}

async function findByShortCode(shortCode) {
    const result = await pool.query(
        `
        SELECT id, original_url, short_code, created_at
        FROM public.links
        WHERE short_code = $1
        `,
        [shortCode]
    );  
    return result.rows[0] ?? null;
}

module.exports = {
    insertLink,
    findByShortCode
};
