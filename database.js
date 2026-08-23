const { Pool } = require('pg');

require("dotenv").config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
}
)


async function initializeDatabase() {
    await pool.query(
        `CREATE TABLE if not exists tasks(
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            done BOOLEAN NOT NULL DEFAULT FALSE)
        `);

    const count = await pool.query(
        "SELECT COUNT(*) as count FROM tasks"
    );

    if (parseInt(count.rows[0].count, 10) === 0) {
        await pool.query(`
            INSERT INTO tasks (title,done)
            VALUES
                ($1,$2),
                ($3,$4),
                ($5,$6)
            `,  
            [
                "Learn Node.js", false,
                "Build CRUD API", false, 
                "Push to Github", true
            ]);

        console.log("Database seeded with 3 tasks");
    }
}


module.exports = {
    pool,
    initializeDatabase
};
