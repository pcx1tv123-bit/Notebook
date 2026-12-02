// ==================== ADMIN CLOUD VISIBILITY & PERMISSION CHECK ====================
    // สิทธิ์ Cloud ผูกกับบัญชีที่เข้าสู่ระบบแล้วเท่านั้น ห้ามใช้ข้อความในช่อง Login เป็นตัวตัดสินสิทธิ์
    function isCloudAdmin(email = null) {
      const targetEmail = (email !== null ? email : (currentUserEmail || '')).trim().toLowerCase();
      const overlay = document.getElementById('login-screen-overlay');
      const isLoggedIn = !!currentUserEmail && (!overlay || overlay.classList.contains('hidden'));
      return isLoggedIn && targetEmail === ADMIN_CLOUD_EMAIL;
    }

    // คงฟังก์ชันเดิมไว้เพื่อรองรับ oninput เก่าที่อาจยังอยู่ใน cache แต่ไม่เปิดเผยปุ่มจากอีเมลที่พิมพ์
    function checkLoginEmailForAdmin() {
      const loginBtn = document.getElementById('login-cloud-setup-btn');
      if (loginBtn) loginBtn.classList.add('hidden');
    }

    function updateAdminCloudVisibility() {
      const allowed = isCloudAdmin();
      const toolbarBtn = document.getElementById('toolbar-cloud-btn');
      const startMenuBtn = document.getElementById('startmenu-cloud-btn');
      const auditBtn = document.getElementById('startmenu-audit-btn');
      const loginBtn = document.getElementById('login-cloud-setup-btn');
      const syncBadge = document.getElementById('db-sync-badge');

      if (toolbarBtn) toolbarBtn.classList.toggle('hidden', !allowed);
      if (startMenuBtn) startMenuBtn.classList.toggle('hidden', !allowed);
      if (auditBtn) auditBtn.classList.toggle('hidden', !allowed);
      if (loginBtn) loginBtn.classList.add('hidden');
      if (syncBadge) {
        if (allowed) {
          syncBadge.classList.add('cursor-pointer', 'hover:bg-white');
          syncBadge.title = 'ตั้งค่า Cloud (Admin)';
        } else {
          syncBadge.classList.remove('cursor-pointer', 'hover:bg-white');
          syncBadge.removeAttribute('title');
        }
      }
    }

    function openCloudSettingsIfAuthorized() {
      if (!isCloudAdmin()) {
        showToast('เมนูนี้สงวนสิทธิ์สำหรับบัญชีผู้ดูแลที่เข้าสู่ระบบแล้วเท่านั้น', 'error');
        return;
      }
      openModal('modal-cloud');
    }
    // ==================== END ADMIN CLOUD PERMISSION ====================
