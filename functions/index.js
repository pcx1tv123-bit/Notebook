const crypto = require('node:crypto');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();
const discordWebhookUrl = defineSecret('DISCORD_WEBHOOK_URL');

// HARU ADMIN CENTER ใช้บัญชีผู้ดูแล Cloud เดิมที่กำหนดไว้ในหน้าเว็บ
const ADMIN_CENTER_EMAIL = 'pcx1tv123@gmail.com';
const ADMIN_CENTER_REGION = 'asia-southeast1';
const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const sendJson = (res, status, body) => res.status(status).set('Cache-Control', 'no-store').json(body);
const toIso = (value) => value && typeof value.toDate === 'function' ? value.toDate().toISOString() : (value || null);

// รับ 1 event ต่อการกดเข้าสู่ระบบหนึ่งครั้ง ทั้งสำเร็จและไม่สำเร็จ
exports.logLoginAttempt = onRequest(
  { region: ADMIN_CENTER_REGION, cors: true, secrets: [discordWebhookUrl], timeoutSeconds: 20 },
  async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

    const rawEmail = String(req.body?.email || '').trim().slice(0, 254);
    const email = rawEmail || '(ไม่ได้กรอกอีเมล)';
    const normalizedEmail = rawEmail.toLowerCase();
    const outcome = req.body?.outcome === 'success' ? 'success' : 'failed';
    const method = String(req.body?.method || 'email-password').slice(0, 40);
    const methodLabel = method === 'trusted-device' ? 'อุปกรณ์ที่ยืนยันแล้ว' :
      method === 'account-switch' ? 'สลับบัญชีที่บันทึกไว้' : 'อีเมลและรหัสผ่าน';
    const statusLabel = outcome === 'success' ? 'เข้าสู่ระบบสำเร็จ' : 'พยายามเข้าสู่ระบบ / ไม่สำเร็จ';

    try {
      const statsRef = db.collection('login_statistics').doc('summary');
      const accountRef = db.collection('login_account_statistics').doc(sha256(normalizedEmail || '__empty__'));
      const eventRef = db.collection('login_attempts').doc();
      const counts = await db.runTransaction(async (tx) => {
        // อ่านทุกเอกสารก่อนเริ่มเขียน เพื่อให้ transaction ทำงานถูกต้อง
        const [summarySnap, accountSnap] = await Promise.all([tx.get(statsRef), tx.get(accountRef)]);
        const data = summarySnap.exists ? summarySnap.data() : {};
        const accountData = accountSnap.exists ? accountSnap.data() : {};
        const total = Number(data.totalAttempts || 0) + 1;
        const successful = Number(data.successfulAttempts || 0) + (outcome === 'success' ? 1 : 0);
        const failed = Number(data.failedAttempts || 0) + (outcome === 'failed' ? 1 : 0);
        const accountTotal = Number(accountData.totalAttempts || 0) + 1;
        const accountSuccessful = Number(accountData.successfulAttempts || 0) + (outcome === 'success' ? 1 : 0);
        const accountFailed = Number(accountData.failedAttempts || 0) + (outcome === 'failed' ? 1 : 0);

        tx.set(statsRef, {
          totalAttempts: total,
          successfulAttempts: successful,
          failedAttempts: failed,
          lastAttemptAt: FieldValue.serverTimestamp()
        }, { merge: true });
        tx.set(accountRef, {
          email: normalizedEmail || '(ไม่ได้กรอกอีเมล)',
          totalAttempts: accountTotal,
          successfulAttempts: accountSuccessful,
          failedAttempts: accountFailed,
          lastOutcome: outcome,
          lastMethod: method,
          lastAttemptAt: FieldValue.serverTimestamp()
        }, { merge: true });
        tx.set(eventRef, {
          email: rawEmail,
          outcome,
          method,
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
        return sendJson(res, 502, { ok: false, error: `Discord webhook returned ${discordResponse.status}` });
      }
      return sendJson(res, 200, { ok: true, counts });
    } catch (error) {
      console.error('Login attempt notification error:', error);
      return sendJson(res, 500, { ok: false, error: 'Could not send login notification' });
    }
  }
);

// ยืนยันบัญชีผู้ดูแลจาก hash ที่เก็บใน registered_accounts แล้วออก Firebase custom token
// ไม่เชื่อ currentUserEmail/localStorage จาก browser เป็นหลักฐานสิทธิ์
exports.adminCenterLogin = onRequest(
  { region: ADMIN_CENTER_REGION, cors: true, timeoutSeconds: 15 },
  async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (email !== ADMIN_CENTER_EMAIL || !password || password.length > 256) {
        return sendJson(res, 401, { ok: false, error: 'บัญชีหรือรหัสผ่านไม่ถูกต้อง หรือไม่มีสิทธิ์เข้าใช้งาน' });
      }
      const accountSnap = await db.collection('registered_accounts').doc(email).get();
      if (!accountSnap.exists) return sendJson(res, 401, { ok: false, error: 'ไม่พบบัญชีผู้ดูแลในระบบ' });
      const storedHash = String(accountSnap.data()?.passwordHash || '');
      const suppliedHash = sha256(`${email}::${password}`);
      const storedBuffer = Buffer.from(storedHash, 'utf8');
      const suppliedBuffer = Buffer.from(suppliedHash, 'utf8');
      const valid = storedBuffer.length === suppliedBuffer.length && crypto.timingSafeEqual(storedBuffer, suppliedBuffer);
      if (!valid) return sendJson(res, 401, { ok: false, error: 'บัญชีหรือรหัสผ่านไม่ถูกต้อง หรือไม่มีสิทธิ์เข้าใช้งาน' });

      const uid = `haru_admin_${sha256(email).slice(0, 32)}`;
      const customToken = await getAuth().createCustomToken(uid, { adminCenter: true, adminCenterEmail: email });
      return sendJson(res, 200, { ok: true, customToken, email });
    } catch (error) {
      console.error('HARU Admin Center login error:', error);
      return sendJson(res, 500, { ok: false, error: 'ไม่สามารถยืนยันตัวตนผู้ดูแลได้' });
    }
  }
);

// แลก trusted-device verifier จากเซสชันหลักเป็น Firebase custom token โดยไม่ต้องกรอกรหัสผ่านซ้ำ
// อนุญาตเฉพาะอีเมล Admin ที่กำหนด และตรวจ hash เทียบกับ Firestore ฝั่งเซิร์ฟเวอร์
exports.adminCenterSession = onRequest(
  { region: ADMIN_CENTER_REGION, cors: true, timeoutSeconds: 15 },
  async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const passHash = String(req.body?.passHash || '').trim().toLowerCase();
      const deviceId = String(req.body?.deviceId || '').trim();
      if (email !== ADMIN_CENTER_EMAIL || !/^[a-f0-9]{64}$/.test(passHash) || !deviceId || deviceId.length > 160) {
        return sendJson(res, 401, { ok: false, error: 'ไม่พบเซสชันผู้ดูแลที่ได้รับอนุญาต กรุณาเข้าสู่ระบบใหม่' });
      }
      const accountSnap = await db.collection('registered_accounts').doc(email).get();
      if (!accountSnap.exists) return sendJson(res, 401, { ok: false, error: 'ไม่พบบัญชีผู้ดูแลในระบบ' });
      const account = accountSnap.data() || {};
      const storedHash = String(account.passwordHash || '').toLowerCase();
      const storedBuffer = Buffer.from(storedHash, 'utf8');
      const suppliedBuffer = Buffer.from(passHash, 'utf8');
      const validHash = storedBuffer.length === suppliedBuffer.length && storedBuffer.length === 64 && crypto.timingSafeEqual(storedBuffer, suppliedBuffer);
      const trustedDevices = Array.isArray(account.trustedDevices) ? account.trustedDevices : [];
      if (!validHash || !trustedDevices.includes(deviceId)) {
        return sendJson(res, 401, { ok: false, error: 'เซสชันนี้ไม่ได้รับการยืนยัน กรุณาเข้าสู่ระบบบัญชีผู้ดูแลอีกครั้ง' });
      }
      const uid = `haru_admin_${sha256(email).slice(0, 32)}`;
      const customToken = await getAuth().createCustomToken(uid, { adminCenter: true, adminCenterEmail: email });
      return sendJson(res, 200, { ok: true, customToken, email });
    } catch (error) {
      console.error('HARU Admin Center session exchange error:', error);
      return sendJson(res, 500, { ok: false, error: 'ไม่สามารถเชื่อมต่อเซสชันผู้ดูแลได้' });
    }
  }
);

// API สำหรับหน้า Admin Center ตรวจ Firebase ID token และสิทธิ์ทุกครั้งก่อนส่งข้อมูล
exports.adminCenterData = onRequest(
  { region: ADMIN_CENTER_REGION, cors: true, timeoutSeconds: 20 },
  async (req, res) => {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    try {
      const authHeader = String(req.headers.authorization || '');
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      if (!match) return sendJson(res, 401, { ok: false, error: 'ต้องเข้าสู่ระบบผู้ดูแลก่อน' });
      const decoded = await getAuth().verifyIdToken(match[1]);
      if (decoded.adminCenter !== true || String(decoded.adminCenterEmail || '').toLowerCase() !== ADMIN_CENTER_EMAIL) {
        return sendJson(res, 403, { ok: false, error: 'ไม่มีสิทธิ์เข้าถึงข้อมูลผู้ดูแล' });
      }

      const [summarySnap, accountsSnap, eventsSnap] = await Promise.all([
        db.collection('login_statistics').doc('summary').get(),
        db.collection('login_account_statistics').orderBy('lastAttemptAt', 'desc').limit(500).get(),
        db.collection('login_attempts').orderBy('createdAt', 'desc').limit(500).get()
      ]);
      const summary = summarySnap.exists ? summarySnap.data() : {};
      const accounts = accountsSnap.docs.map((doc) => {
        const d = doc.data();
        return {
          email: d.email || '(ไม่ได้กรอกอีเมล)',
          totalAttempts: Number(d.totalAttempts || 0),
          successfulAttempts: Number(d.successfulAttempts || 0),
          failedAttempts: Number(d.failedAttempts || 0),
          lastOutcome: d.lastOutcome || '',
          lastMethod: d.lastMethod || '',
          lastAttemptAt: toIso(d.lastAttemptAt)
        };
      });
      const events = eventsSnap.docs.map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          email: d.email || '',
          outcome: d.outcome || 'failed',
          method: d.method || 'email-password',
          createdAt: toIso(d.createdAt)
        };
      });
      return sendJson(res, 200, {
        ok: true,
        generatedAt: new Date().toISOString(),
        summary: {
          totalAttempts: Number(summary.totalAttempts || 0),
          successfulAttempts: Number(summary.successfulAttempts || 0),
          failedAttempts: Number(summary.failedAttempts || 0),
          lastAttemptAt: toIso(summary.lastAttemptAt)
        },
        accounts,
        events
      });
    } catch (error) {
      console.error('HARU Admin Center data error:', error);
      const status = error?.code === 'auth/id-token-expired' || error?.code === 'auth/argument-error' ? 401 : 500;
      return sendJson(res, status, { ok: false, error: status === 401 ? 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' : 'โหลดข้อมูลผู้ดูแลไม่สำเร็จ' });
    }
  }
);
