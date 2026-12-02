require("dotenv").config();
const express = require("express");
const cors = require("cors");
const nodemailer = require("nodemailer");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// PostgreSQL Connection Pool
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || "portiflio",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
});

// Nodemailer Transporter (Gmail SMTP)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT) || 465,
  secure: process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE.toLowerCase() === "true"
    : Number(process.env.SMTP_PORT || 465) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Verify DB and SMTP on startup
(async () => {
  try {
    await pool.query("SELECT 1");
    console.log(`Connected to PostgreSQL database: ${process.env.DB_NAME || "portiflio"}`);
  } catch (err) {
    console.error("PostgreSQL connection error:", err.message);
  }

  try {
    await transporter.verify();
    console.log("SMTP mail transporter is ready");
  } catch (err) {
    console.warn("SMTP verification warning (check SMTP_PASS app password):", err.message);
  }
})();

// Health check route
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: process.env.DB_NAME || "portiflio" });
  } catch (err) {
    res.status(500).json({ status: "error", message: "Database unreachable" });
  }
});

// Contact form submission route
app.post("/api/contact", async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim() : "";
  const message = typeof req.body.message === "string" ? req.body.message.trim() : "";

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!name || !email || !message) {
    return res.status(400).json({
      success: false,
      error: "Name, email, and message are required.",
    });
  }

  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      error: "Please provide a valid email address.",
    });
  }

  if (name.length > 120) {
    return res.status(400).json({
      success: false,
      error: "Name must be 120 characters or fewer.",
    });
  }

  if (email.length > 180) {
    return res.status(400).json({
      success: false,
      error: "Email must be 180 characters or fewer.",
    });
  }

  if (message.length > 500) {
    return res.status(400).json({
      success: false,
      error: "Message must be 500 characters or fewer.",
    });
  }

  let savedRow;
  try {
    const insertQuery = `
      INSERT INTO contact_messages (sender_name, sender_email, message_text, email_sent)
      VALUES ($1, $2, $3, FALSE)
      RETURNING id, created_at
    `;
    const dbResult = await pool.query(insertQuery, [name, email, message]);
    savedRow = dbResult.rows[0];
  } catch (dbErr) {
    console.error("Database insert failed:", dbErr.message);
    return res.status(500).json({
      success: false,
      error: "Failed to save message to PostgreSQL.",
    });
  }

  try {
    const recipient = process.env.RECIPIENT_EMAIL || "shshaybeyene702@gmail.com";

    await transporter.sendMail({
      from: `"Portfolio Contact Form" <${process.env.SMTP_USER || "shshaybeyene702@gmail.com"}>`,
      to: recipient,
      replyTo: email,
      subject: `New Portfolio Message from ${name}`,
      text: [
        `You received a new message from your portfolio website:`,
        ``,
        `Message ID: ${savedRow.id}`,
        `Name: ${name}`,
        `Email: ${email}`,
        ``,
        `Message:`,
        message,
      ].join("\n"),
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
          <h2>New Portfolio Contact Message</h2>
          <p><strong>Message ID:</strong> #${savedRow.id}</p>
          <p><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
          <p><strong>Message:</strong></p>
          <blockquote style="margin: 12px 0; padding: 12px 16px; background: #f8fafc; border-left: 4px solid #0284c7;">
            ${escapeHtml(message).replace(/\n/g, "<br />")}
          </blockquote>
        </div>
      `,
    });

    await pool.query(
      "UPDATE contact_messages SET email_sent = TRUE WHERE id = $1",
      [savedRow.id]
    );

    return res.status(201).json({
      success: true,
      message: "Message saved and emailed to shshaybeyene702@gmail.com!",
      id: savedRow.id,
    });
  } catch (mailErr) {
    console.error("Email send failed:", mailErr.message);
    return res.status(502).json({
      success: false,
      error: "Message was saved to database, but email delivery failed. Check SMTP App Password.",
      id: savedRow.id,
    });
  }
});

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});