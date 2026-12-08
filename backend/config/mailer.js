const nodemailer = require("nodemailer");

const isConfigured = () => Boolean(process.env.SMTP_HOST);

async function sendOtpEmail({ email, code, purpose }) {
  if (isConfigured()) {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      throw Object.assign(new Error("SMTP_HOST is set, but SMTP_USER or SMTP_PASS is missing."), { status: 503 });
    }

    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });

    const labels = { register: "verify your account", reset: "reset your password", "email-change": "verify your new email" };
    const configuredFrom = process.env.SMTP_FROM?.trim();
    const from = !configuredFrom || /example\.com|your-verified-sender/i.test(configuredFrom)
      ? `THREADS <${process.env.SMTP_USER}>`
      : configuredFrom;
    try {
      await transporter.sendMail({
        from,
        to: email,
        subject: "Your THREADS verification code",
        text: `Your code to ${labels[purpose] || "continue"} is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:32px auto;color:#171717"><p style="font-size:12px;letter-spacing:2px;font-weight:bold">THREADS</p><h2>Your verification code</h2><p>Use this code to ${labels[purpose] || "continue"}:</p><p style="font-size:30px;font-weight:bold;letter-spacing:8px;padding:14px 0">${code}</p><p style="color:#666">This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`
      });
    } catch (error) {
      console.error("OTP email delivery failed:", error.message);
      throw Object.assign(new Error("Unable to send email. Check your SMTP settings and try again."), { status: 503 });
    }
    return;
  }

  if (process.env.OTP_WEBHOOK_URL) {
    const response = await fetch(process.env.OTP_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.OTP_WEBHOOK_TOKEN ? { authorization: `Bearer ${process.env.OTP_WEBHOOK_TOKEN}` } : {})
      },
      body: JSON.stringify({ email, code, purpose })
    });
    if (!response.ok) throw Object.assign(new Error(`OTP mail webhook returned HTTP ${response.status}.`), { status: 503 });
    return;
  }

  throw Object.assign(new Error("Email delivery is not configured. Add SMTP settings or OTP_WEBHOOK_URL to backend/.env, then restart the app."), { status: 503 });
}

module.exports = { sendOtpEmail, isConfigured };
