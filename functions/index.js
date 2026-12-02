const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();
const discordWebhookUrl = defineSecret('DISCORD_WEBHOOK_URL');

// รับ 1 event ต่อการกดเข้าสู่ระบบหนึ่งครั้ง ทั้งสำเร็จและไม่สำเร็จ
exports.logLoginAttempt = onRequest(
  { region: 'asia-southeast1', cors: true, secrets: [discordWebhookUrl], timeoutSeconds: 20 },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

    const rawEmail = String(req.body?.email || '').trim().slice(0, 254);
    const email = rawEmail || '(ไม่ได้กรอกอีเมล)';
    const outcome = req.body?.outcome === 'success' ? 'success' : 'failed';
    const method = String(req.body?.method || 'email-password').slice(0, 40);
    const reason = String(req.body?.reason || '').slice(0, 300);
    const methodLabel = method === 'trusted-device' ? 'อุปกรณ์ที่ยืนยันแล้ว' :
      method === 'account-switch' ? 'สลับบัญชีที่บันทึกไว้' : 'อีเมลและรหัสผ่าน';
    const statusLabel = outcome === 'success' ? 'เข้าสู่ระบบสำเร็จ' : 'พยายามเข้าสู่ระบบ / ไม่สำเร็จ';

    // ไม่ปฏิเสธรูปแบบอีเมลที่ไม่ถูกต้อง เพราะต้องการเก็บทุกครั้งที่กดปุ่ม
    try {
      const statsRef = db.collection('login_statistics').doc('summary');
      const eventRef = db.collection('login_attempts').doc();
      const counts = await db.runTransaction(async (tx) => {
        const snap = await tx.get(statsRef);
        const data = snap.exists ? snap.data() : {};
        const total = Number(data.totalAttempts || 0) + 1;
        const successful = Number(data.successfulAttempts || 0) + (outcome === 'success' ? 1 : 0);
        const failed = Number(data.failedAttempts || 0) + (outcome === 'failed' ? 1 : 0);
        tx.set(statsRef, {
          totalAttempts: total,
          successfulAttempts: successful,
          failedAttempts: failed,
          lastAttemptAt: FieldValue.serverTimestamp()
        }, { merge: true });
        tx.set(db.collection('audit_events').doc(), {
          email: rawEmail,
          type: outcome === 'success' ? 'login_success' : 'login_failed',
          details: { method, reason },
          ip: String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim().slice(0, 80),
          device: String(req.headers['user-agent'] || '').slice(0, 500),
          createdAt: FieldValue.serverTimestamp()
        });
        tx.set(eventRef, {
          email: rawEmail,
          outcome,
          method,
          reason,
          ip: String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim().slice(0, 80),
          userAgent: String(req.headers['user-agent'] || '').slice(0, 500),
          createdAt: FieldValue.serverTimestamp()
        });
        return { total, successful, failed };
      });

      const webhook = discordWebhookUrl.value();
      if (!webhook) throw new Error('DISCORD_WEBHOOK_URL secret is empty');
      const discordResponse = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          allowed_mentions: { parse: [] },
          embeds: [{
            title: outcome === 'success' ? '🟢 HARU MEMO • เข้าสู่ระบบสำเร็จ' : '🟠 HARU MEMO • มีการกดเข้าสู่ระบบ',
            color: outcome === 'success' ? 0x73C7A1 : 0xF0B35A,
            fields: [
              { name: 'อีเมลที่กรอก', value: email.replace(/@/g, '@\u200b'), inline: false },
              { name: 'ผลการเข้าสู่ระบบ', value: statusLabel, inline: true },
              { name: 'วิธีเข้าสู่ระบบ', value: methodLabel, inline: true },
              { name: 'จำนวนครั้งที่กดทั้งหมด', value: String(counts.total), inline: true },
              { name: 'สำเร็จ / ไม่สำเร็จ', value: `${counts.successful} / ${counts.failed}`, inline: true }
            ],
            timestamp: new Date().toISOString(),
            footer: { text: 'HARU MEMO & GALLERY • Login Attempts' }
          }]
        })
      });

      if (!discordResponse.ok) {
        const detail = await discordResponse.text().catch(() => '');
        console.error('Discord webhook failed:', discordResponse.status, detail.slice(0, 500));
        return res.status(502).json({ ok: false, error: `Discord webhook returned ${discordResponse.status}` });
      }
      return res.status(200).json({ ok: true, counts });
    } catch (error) {
      console.error('Login attempt notification error:', error);
      return res.status(500).json({ ok: false, error: 'Could not send login notification' });
    }
  }
);


// บันทึกเหตุการณ์การใช้งานเว็บไซต์และระยะเวลา Session ลง Firestore
exports.logAuditEvent = onRequest(
  { region: 'asia-southeast1', cors: true, timeoutSeconds: 15 },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    try {
      const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
      const type = String(req.body?.type || '').slice(0, 40);
      const allowedTypes = ['session_start', 'session_end', 'project_created', 'project_opened'];
      if (!email || !email.includes('@') || !allowedTypes.includes(type)) {
        return res.status(400).json({ ok: false, error: 'Invalid event' });
      }
      const details = req.body?.details && typeof req.body.details === 'object' ? req.body.details : {};
      const safeDetails = {};
      for (const key of ['action', 'name', 'projectId', 'description', 'invitedCount', 'reason', 'method']) {
        if (details[key] !== undefined) safeDetails[key] = String(details[key]).slice(0, 500);
      }
      const duration = Number(req.body?.durationSeconds);
      await db.collection('audit_events').add({
        email, type, details: safeDetails,
        durationSeconds: Number.isFinite(duration) && duration >= 0 ? Math.min(Math.floor(duration), 86400 * 31) : null,
        sessionId: String(req.body?.sessionId || '').slice(0, 100),
        device: String(req.body?.device || req.headers['user-agent'] || '').slice(0, 500),
        ip: String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim().slice(0, 80),
        page: String(req.body?.page || '').slice(0, 200),
        createdAt: FieldValue.serverTimestamp()
      });
      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error('Audit event error:', error);
      return res.status(500).json({ ok: false });
    }
  }
);
