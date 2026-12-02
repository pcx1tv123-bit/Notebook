// ==================== SETTINGS & AUDIT DASHBOARD ====================
const AUDIT_ENDPOINT = 'https://asia-southeast1-notebook-65c7c.cloudfunctions.net/logAuditEvent';
let auditEventsCache = [];
let auditSessionStartedAt = null;
let auditSessionId = null;
const AUDIT_SESSION_KEY = 'haru_audit_session_v1';

function isAuditAdmin() { return !!currentUserEmail && currentUserEmail.trim().toLowerCase() === ADMIN_CLOUD_EMAIL; }
function auditDeviceInfo() { return `${navigator.userAgent || 'Unknown'}${navigator.platform ? ' • '+navigator.platform : ''}`.slice(0,500); }
async function sendAuditEvent(type, details = {}, durationSeconds = null) {
  if (!currentUserEmail) return false;
  try {
    const response = await fetch(AUDIT_ENDPOINT, { method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ email:currentUserEmail, type, details, durationSeconds, sessionId:auditSessionId, device:auditDeviceInfo(), page:location.pathname }) });
    return response.ok;
  } catch (e) { console.warn('Audit event could not be sent', e); return false; }
}
function startAuditSession() {
  if (!currentUserEmail) return;
  auditSessionStartedAt = Date.now();
  auditSessionId = 'sess_' + auditSessionStartedAt + '_' + Math.random().toString(36).slice(2,9);
  sessionStorage.setItem(AUDIT_SESSION_KEY, JSON.stringify({ startedAt:auditSessionStartedAt, sessionId:auditSessionId, email:currentUserEmail }));
  sendAuditEvent('session_start', { action:'เข้าสู่เว็บไซต์' });
}
function endAuditSession() {
  if (!auditSessionStartedAt || !currentUserEmail) return;
  const seconds = Math.max(0, Math.floor((Date.now()-auditSessionStartedAt)/1000));
  const body = JSON.stringify({ email:currentUserEmail, type:'session_end', details:{ action:'ออกจากเว็บไซต์' }, durationSeconds:seconds, sessionId:auditSessionId, device:auditDeviceInfo(), page:location.pathname });
  try { if (navigator.sendBeacon) navigator.sendBeacon(AUDIT_ENDPOINT, new Blob([body],{type:'application/json'})); else sendAuditEvent('session_end',{action:'ออกจากเว็บไซต์'},seconds); } catch (_) {}
  auditSessionStartedAt = null;
  sessionStorage.removeItem(AUDIT_SESSION_KEY);
}
function openSettingsDashboard() {
  if (!isAuditAdmin()) return showToast('บัญชีนี้ไม่มีสิทธิ์เปิดหน้าตั้งค่า', 'error');
  document.getElementById('settings-dashboard').classList.remove('hidden');
  document.getElementById('audit-admin-email').textContent = currentUserEmail;
  loadAuditDashboard();
}
function closeSettingsDashboard() { document.getElementById('settings-dashboard').classList.add('hidden'); }
function switchAuditTab(tab, button) {
  ['logs','access','settings'].forEach(k=>document.getElementById('audit-tab-'+k).classList.toggle('hidden',k!==tab));
  document.querySelectorAll('.audit-tab').forEach(b=>b.className='audit-tab px-4 py-2 rounded-xl bg-slate-100');
  if(button) button.className='audit-tab px-4 py-2 rounded-xl bg-indigo-600 text-white';
  if(tab==='access') loadAllowedAuditEmails();
  if(tab==='settings') loadAuditSettings();
}
function auditDate(value) { const d=value?.toDate ? value.toDate() : value instanceof Date ? value : new Date(value||0); return isNaN(d.getTime())?'—':d.toLocaleString('th-TH',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}); }
function escapeAudit(s) { return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
async function loadAuditDashboard() {
  if(!isAuditAdmin()||!firestoreDb) return showToast('ต้องเข้าสู่ระบบ Admin และเชื่อมต่อ Firebase ก่อน', 'error');
  try {
    const snap=await firestoreDb.collection('audit_events').orderBy('createdAt','desc').limit(500).get();
    auditEventsCache=snap.docs.map(d=>({id:d.id,...d.data()}));
    const success=auditEventsCache.filter(x=>x.type==='login_success').length;
    const failed=auditEventsCache.filter(x=>x.type==='login_failed').length;
    const projects=auditEventsCache.filter(x=>x.type==='project_created').length;
    const seconds=auditEventsCache.filter(x=>x.type==='session_end').reduce((a,x)=>a+Number(x.durationSeconds||0),0);
    document.getElementById('audit-stat-cards').innerHTML=[['เข้าสู่ระบบสำเร็จ',success],['เข้าสู่ระบบไม่สำเร็จ',failed],['สร้าง Project',projects],['เวลาใช้งานรวม',seconds.toLocaleString()+' วินาที']].map(([a,b])=>`<div class="rounded-2xl bg-slate-50 border p-4"><div class="text-xs text-slate-500">${a}</div><div class="text-xl font-bold mt-1">${b}</div></div>`).join('');
    renderAuditEvents();
  } catch(e) { console.error(e); showToast('อ่านประวัติไม่ได้ ตรวจสอบ Firestore Rules: '+e.message,'error'); }
}
function renderAuditEvents() {
  const email=(document.getElementById('audit-filter-email')?.value||'').trim().toLowerCase();
  const type=document.getElementById('audit-filter-type')?.value||'';
  const rows=auditEventsCache.filter(x=>(!email||String(x.email||'').toLowerCase().includes(email))&&(!type||x.type===type));
  const labels={login_success:'เข้าสู่ระบบสำเร็จ',login_failed:'เข้าสู่ระบบไม่สำเร็จ',session_start:'เข้าเว็บไซต์',session_end:'ออกจากเว็บไซต์',project_created:'สร้าง Project',project_opened:'เปิด Project'};
  document.getElementById('audit-events-body').innerHTML=rows.length?rows.map(x=>`<tr class="border-t hover:bg-slate-50"><td class="p-3 whitespace-nowrap">${auditDate(x.createdAt)}</td><td class="p-3">${escapeAudit(x.email||'—')}</td><td class="p-3">${escapeAudit(labels[x.type]||x.type||'—')}</td><td class="p-3">${escapeAudit(x.details?.reason||x.details?.name||x.details?.action||x.details?.method||'—')}</td><td class="p-3 tabular-nums">${x.durationSeconds==null?'—':Number(x.durationSeconds).toLocaleString()}</td><td class="p-3 max-w-[220px] truncate" title="${escapeAudit(x.ip||x.device||'')}">${escapeAudit(x.ip||x.device||'—')}</td></tr>`).join(''):'<tr><td colspan="6" class="p-5 text-center text-slate-400">ไม่พบประวัติตามเงื่อนไข</td></tr>';
}
async function loadAllowedAuditEmails(){try{const doc=await firestoreDb.collection('site_settings').doc('access').get();const emails=doc.exists?(doc.data().allowedEmails||[]):[];document.getElementById('audit-access-list').innerHTML=emails.map(e=>`<div class="flex justify-between items-center gap-2 border rounded-xl p-3"><span>${escapeAudit(e)}</span><button onclick="removeAllowedAuditEmail('${encodeURIComponent(e)}')" class="text-rose-600">ลบ</button></div>`).join('')||'<p class="text-slate-400">ยังไม่มีรายการ</p>';}catch(e){showToast('โหลดรายการอีเมลไม่สำเร็จ: '+e.message,'error');}}
async function addAllowedAuditEmail(){const input=document.getElementById('audit-new-email');const email=input.value.trim().toLowerCase();if(!email.includes('@'))return showToast('กรุณากรอกอีเมลให้ถูกต้อง','error');const ref=firestoreDb.collection('site_settings').doc('access');await ref.set({allowedEmails:firebase.firestore.FieldValue.arrayUnion(email),updatedAt:Date.now(),updatedBy:currentUserEmail},{merge:true});input.value='';loadAllowedAuditEmails();}
async function removeAllowedAuditEmail(encoded){const email=decodeURIComponent(encoded);await firestoreDb.collection('site_settings').doc('access').set({allowedEmails:firebase.firestore.FieldValue.arrayRemove(email),updatedAt:Date.now(),updatedBy:currentUserEmail},{merge:true});loadAllowedAuditEmails();}
async function loadAuditSettings(){try{const d=await firestoreDb.collection('site_settings').doc('audit').get();const x=d.exists?d.data():{};document.getElementById('audit-setting-log-projects').checked=x.logProjects!==false;document.getElementById('audit-setting-log-sessions').checked=x.logSessions!==false;}catch(e){console.warn(e);}}
async function saveAuditSettings(){await firestoreDb.collection('site_settings').doc('audit').set({logProjects:document.getElementById('audit-setting-log-projects').checked,logSessions:document.getElementById('audit-setting-log-sessions').checked,updatedAt:Date.now(),updatedBy:currentUserEmail},{merge:true});showToast('บันทึกการตั้งค่าแล้ว','success');}
window.addEventListener('pagehide',endAuditSession);

