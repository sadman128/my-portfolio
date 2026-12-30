// Vercel Serverless Function — forwards contact form submissions to Discord
// Keeps DISCORD_WEBHOOK_URL strictly server-side (never exposed in client JS).
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return res.status(400).json({ error: 'Invalid JSON' }); }
  }

  const name    = String(body?.name || '').trim().slice(0, 100);
  const email   = String(body?.email || '').trim().slice(0, 160);
  const message = String(body?.message || '').trim().slice(0, 2000);
  const honey   = String(body?.website || '').trim();

  // Honeypot triggered — pretend success silently so bots don't adapt
  if (honey) return res.status(200).json({ ok: true });

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || !webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
    return res.status(503).json({ error: 'Contact service is not configured yet.' });
  }

  try {
    const discordRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Portfolio Contact',
        embeds: [{
          title: 'New Portfolio Message',
          color: 0x3b82f6,
          fields: [
            { name: 'Name', value: name, inline: true },
            { name: 'Email', value: email, inline: true },
            { name: 'Message', value: message }
          ],
          footer: { text: 'sadman128 portfolio' },
          timestamp: new Date().toISOString()
        }]
      })
    });

    if (!discordRes.ok) {
      return res.status(502).json({ error: 'Failed to deliver message.' });
    }
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: 'Upstream delivery failed.' });
  }
};
