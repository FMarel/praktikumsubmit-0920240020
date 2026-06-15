require("dotenv").config();

const express = require("express");
const path = require("path");
const multer = require("multer");

const db = require("./config/db");
const containerClient = require("./config/azureBlob");

const app = express();

// =======================
// Middleware
// =======================

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(express.static(path.join(__dirname, "public")));

// Upload langsung ke memory
const upload = multer({
    storage: multer.memoryStorage()
});

// =======================
// Homepage
// =======================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// =======================
// TEST DATABASE
// =======================

app.get("/test-db", async (req, res) => {

    try {

        const [rows] = await db.query("SELECT NOW() AS waktu");

        res.json({
            status: "success",
            message: "Database Connected!",
            serverTime: rows[0].waktu
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            status: "error",
            error: err.message
        });

    }

});

// =======================
// SUBMIT TUGAS
// =======================

app.post("/submit", upload.single("file"), async (req, res) => {

    try {

        const { nim, name, class: kelas, course } = req.body;

        if (!req.file) {
            return res.status(400).send("File belum dipilih.");
        }

        const file = req.file;

        // Nama file unik
        const blobName =
            Date.now() + "-" + file.originalname;

        const blockBlobClient =
            containerClient.getBlockBlobClient(blobName);

        // Upload ke Azure Blob
        await blockBlobClient.uploadData(file.buffer);

        const fileUrl = blockBlobClient.url;

        // Simpan ke MySQL
        await db.query(
            `
            INSERT INTO submissions
            (
                nim,
                name,
                class,
                course,
                file_url,
                status,
                submitted_at
            )
            VALUES
            (
                ?,
                ?,
                ?,
                ?,
                ?,
                'Submitted',
                NOW()
            )
            `,
            [
                nim,
                name,
                kelas,
                course,
                fileUrl
            ]
        );

        res.send(`
            <h2>✅ Data berhasil disimpan!</h2>

            <p>File berhasil diupload ke Azure Blob Storage.</p>

            <a href="/">
                Kembali
            </a>
        `);

    } catch (err) {

        console.error(err);

        res.status(500).send(`
            <h2>Terjadi Error</h2>

            <pre>${err.message}</pre>
        `);

    }

});

// =======================
// LIST DATA
// =======================

app.get("/task-list", async (req, res) => {

    try {

        const [rows] = await db.query(
            "SELECT * FROM submissions ORDER BY submitted_at DESC"
        );

        let html = `
        <h2>Daftar Tugas</h2>

        <table border="1" cellpadding="8">

        <tr>
            <th>ID</th>
            <th>NIM</th>
            <th>Nama</th>
            <th>Kelas</th>
            <th>Mata Kuliah</th>
            <th>Status</th>
            <th>File</th>
            <th>Waktu</th>
        </tr>
        `;

        rows.forEach(item => {

            html += `
            <tr>

                <td>${item.id}</td>

                <td>${item.nim}</td>

                <td>${item.name}</td>

                <td>${item.class}</td>

                <td>${item.course}</td>

                <td>${item.status}</td>

                <td>

                    <a href="${item.file_url}" target="_blank">

                        Lihat File

                    </a>

                </td>

                <td>${item.submitted_at}</td>

            </tr>
            `;

        });

        html += "</table>";

        res.send(html);

    } catch (err) {

        console.log(err);

        res.status(500).send(err.message);

    }

});

// =======================
// START SERVER
// =======================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

    console.log(`🚀 Server berjalan di http://localhost:${PORT}`);

});