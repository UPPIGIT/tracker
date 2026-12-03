const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const SystemConfig = require('../models/SystemConfig');

// POST send email via configured SMTP (supports passwordless internal SMTP relays, authenticated SMTP, or test fallback)
router.post('/send', async (req, res) => {
  try {
    const { to, cc, subject, htmlBody } = req.body;
    if (!to || !subject || !htmlBody) {
      return res.status(400).json({ message: 'Recipient (To), Subject, and HTML body are required.' });
    }

    const config = await SystemConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    const emailCfg = config?.emailConfig || {};

    let transporter;
    let isTestAccount = false;

    const smtpHost = (emailCfg.smtpHost || '').trim();
    const smtpUser = (emailCfg.smtpUser || '').trim();
    const smtpPass = (emailCfg.smtpPass || '').trim();

    if (smtpHost) {
      const transportOptions = {
        host: smtpHost,
        port: Number(emailCfg.smtpPort) || 25,
        secure: Boolean(emailCfg.smtpSecure),
        tls: {
          rejectUnauthorized: false // helpful for internal corporate SMTP relays
        }
      };

      // Only attach auth if both username and password are provided; password is completely optional!
      if (smtpUser && smtpPass) {
        transportOptions.auth = {
          user: smtpUser,
          pass: smtpPass
        };
      }

      transporter = nodemailer.createTransport(transportOptions);
    } else {
      // Fallback to Ethereal test SMTP account if no smtpHost is set at all
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      isTestAccount = true;
    }

    const fromAddress = emailCfg.fromEmail || smtpUser || 'techlead@org.local';
    const info = await transporter.sendMail({
      from: `"${emailCfg.fromName || 'Tech Lead Status Hub'}" <${fromAddress}>`,
      to,
      cc: cc || undefined,
      subject,
      html: htmlBody
    });

    const previewUrl = isTestAccount ? nodemailer.getTestMessageUrl(info) : null;

    res.json({
      message: isTestAccount
        ? `Email dispatched via Test SMTP Server to: ${to}${cc ? ` (CC: ${cc})` : ''}.`
        : `Email sent successfully via ${smtpHost} to ${to}${cc ? ` (CC: ${cc})` : ''}!`,
      messageId: info.messageId,
      previewUrl
    });
  } catch (error) {
    res.status(500).json({
      message: `SMTP Send Error (${error.message}). If using an internal relay without password, verify SMTP Host & Port in Settings.`,
      error: error.message
    });
  }
});

module.exports = router;
