    // ==================== FULLSCREEN LOGIN SCREEN HANDLERS ====================
    function showLoginScreen() {
      const overlay = document.getElementById('login-screen-overlay');
      const bunnyBox = document.getElementById('login-bunny-logo');
      if (bunnyBox) bunnyBox.innerHTML = DEFAULT_BUNNY_SVG;
      updateAdminCloudVisibility();
      renderLoginScreenSavedAccounts();
      if (overlay) overlay.classList.remove('hidden');
      lucide.createIcons();
    }

    function hideLoginScreen() {
      const overlay = document.getElementById('login-screen-overlay');
      if (overlay) overlay.classList.add('hidden');
      updateAdminCloudVisibility();
    }

    function renderLoginScreenSavedAccounts() {
      const wrapper = document.getElementById('login-screen-saved-accounts');
      const listEl = document.getElementById('login-screen-accounts-list');
      if (!wrapper || !listEl) return;

      const accounts = getSavedAccounts();
      const currentDev = getOrCreateDeviceId();
      if (accounts.length === 0) {
        wrapper.classList.add('hidden');
        return;
      }

      wrapper.classList.remove('hidden');
      listEl.innerHTML = accounts.map(acc => {
        const isTrusted = !!acc.passHash && (!acc.deviceId || acc.deviceId === currentDev);
        return `
          <div class="w-full p-2 rounded-xl bg-white hover:bg-[#EBF4FF] border-2 border-[#DCE7F7] hover:border-[#8BB8F8] flex items-center justify-between gap-2 transition-all">
            <button type="button" onclick="quickLoginFromScreen('${escapeHtml(acc.email)}')" class="flex-1 flex items-center gap-2 min-w-0 text-left">
              <span class="w-7 h-7 rounded-lg ${isTrusted ? 'bg-[#73C7A1]' : 'bg-[#8BB8F8]'} text-white flex items-center justify-center text-xs shrink-0">${isTrusted ? '🔐' : '🐰'}</span>
              <div class="min-w-0">
                <div class="font-bold text-xs text-[#3A5A8C] truncate">${escapeHtml(acc.displayName || acc.email)}</div>
                <div class="text-[10px] text-[#6E88AD] truncate">${escapeHtml(acc.email)} • ${isTrusted ? 'จำกับเครื่องนี้แล้ว' : 'ยืนยันรหัสผ่าน'}</div>
              </div>
            </button>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" onclick="quickLoginFromScreen('${escapeHtml(acc.email)}')" class="px-2 py-1 rounded-lg bg-[#EBF4FF] text-[#5B8FD9] font-bold text-[10px]">เข้าใช้งาน →</button>
              <button type="button" onclick="forgetSavedAccountOnDevice('${escapeHtml(acc.email)}')" class="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500" title="ลบออกจากเครื่องนี้">✕</button>
            </div>
          </div>
        `;
      }).join('');
    }

    // ส่งแจ้งเตือนทุกครั้งที่กดเข้าสู่ระบบ (ทั้งสำเร็จและไม่สำเร็จ)
    async function notifyLoginAttempt(email, outcome, method = 'email-password') {
      const endpoint = 'https://asia-southeast1-notebook-65c7c.cloudfunctions.net/logLoginAttempt';
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: String(email || '').trim().toLowerCase(), outcome, method, reason: window.__lastLoginFailureReason || '' })
        });
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          console.error('Discord login notification failed:', response.status, detail);
          showToast('เข้าสู่ระบบได้ตามปกติ แต่ส่งแจ้งเตือน Discord ไม่สำเร็จ กรุณาตรวจสอบการ Deploy Function', 'warning');
          return false;
        }
        return true;
      } catch (error) {
        console.error('Discord login notification request failed:', error);
        showToast('ติดต่อระบบแจ้งเตือน Discord ไม่ได้ กรุณาตรวจสอบ Cloud Function', 'warning');
        return false;
      }
    }

    async function handleMainLoginSubmit(event) {
      event.preventDefault();
      const email = document.getElementById('login-input-email').value.trim().toLowerCase();
      const password = document.getElementById('login-input-password').value;
      const rememberOnDevice = document.getElementById('login-remember-check')?.checked ?? true;

      const submitBtn = document.getElementById('login-submit-btn');
      if (submitBtn) submitBtn.disabled = true;

      const authResult = await verifyOrRegisterEmailAccount(email, password);
      window.__lastLoginFailureReason = authResult.ok ? '' : (authResult.error || 'ยืนยันตัวตนไม่สำเร็จ');
      await notifyLoginAttempt(email, authResult.ok ? 'success' : 'failed', 'email-password');
      await sendAuditEvent(authResult.ok ? 'login_success' : 'login_failed', { method:'email-password', reason: authResult.ok ? '' : authResult.error });
      window.__lastLoginFailureReason = '';
      if (submitBtn) submitBtn.disabled = false;

      if (!authResult.ok) {
        return showToast(authResult.error, 'error');
      }
      localStorage.setItem(AUTH_SESSION_KEY, email);
      currentUserEmail = email;
      activeSpaceType = 'private';
      activeProjectId = null;
      await loadStateFromDB();
      registerSavedAccount(email, state.profile.name, authResult.passHash, rememberOnDevice);
      saveState();

      updateAccountUI();
      initCloudSyncIfConfigured();
      renderAll();
      hideLoginScreen();
      startAuditSession();
      showToast(authResult.isNew
        ? `ลงทะเบียนและเข้าสู่ระบบด้วย ${email} เรียบร้อยแล้ว`
        : `ยืนยันตัวตนเข้าสู่ระบบ ${email} เรียบร้อยแล้ว`, 'success');
    }

    async function quickLoginFromScreen(email) {
      const normalized = email.trim().toLowerCase();
      const savedAcc = getSavedAccounts().find(a => a.email === normalized);
      const currentDev = getOrCreateDeviceId();

      // หากบัญชีนี้ยังไม่เคยยืนยันรหัสผ่านกับเครื่องนี้ ให้กรอกรหัสผ่านก่อนเข้าใช้งาน
      if (!savedAcc || !savedAcc.passHash || (savedAcc.deviceId && savedAcc.deviceId !== currentDev)) {
        document.getElementById('login-input-email').value = normalized;
        document.getElementById('login-input-password').focus();
        showToast('กรุณากรอกรหัสผ่านของอีเมลนี้เพื่อยืนยันตัวตน', 'info');
        return;
      }

      // แจ้งทุกครั้งที่กด Quick Login; endpoint จะบันทึกผลสำเร็จแยกจากการกรอกรหัสผ่าน
      await notifyLoginAttempt(normalized, 'success', 'trusted-device');
      await sendAuditEvent('login_success', { method:'trusted-device' });
      localStorage.setItem(AUTH_SESSION_KEY, normalized);
      currentUserEmail = normalized;
      activeSpaceType = 'private';
      activeProjectId = null;
      await loadStateFromDB();
      registerSavedAccount(normalized, state.profile.name, savedAcc.passHash, true);
      updateAccountUI();
      initCloudSyncIfConfigured();
      renderAll();
      hideLoginScreen();
      startAuditSession();
      showToast(`เข้าสู่ระบบด้วย ${normalized} เรียบร้อยแล้ว`, 'success');
    }

    async function enterAsGuestMode() {
      localStorage.removeItem(AUTH_SESSION_KEY);
      currentUserEmail = null;
      activeSpaceType = 'private';
      activeProjectId = null;
      await loadStateFromDB();
      updateAccountUI();
      initCloudSyncIfConfigured();
      renderAll();
      hideLoginScreen();
      showToast('เข้าใช้งานในโหมดผู้เยี่ยมชม (Guest)', 'info');
    }

    async function resetDemoData() {
      state = createFreshStateForEmail(currentUserEmail);
      saveState();
      renderAll();
      closeModal('modal-backup');
      showToast('รีเซ็ตข้อมูลเรียบร้อยแล้ว', 'success');
    }
