require("dotenv").config();

const mysql = require("mysql2/promise");

(async () => {
  try {
    const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  ssl: {
    minVersion: "TLSv1.2",
    rejectUnauthorized: false
      }
    });

    console.log("✅ BERHASIL CONNECT KE MYSQL!");

    const [rows] = await conn.query("SHOW DATABASES");

    console.log(rows);

    await conn.end();

  } catch (err) {
    console.log(err);
  }
})();