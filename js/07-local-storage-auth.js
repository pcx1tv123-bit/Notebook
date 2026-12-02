    // ==================== INDEXEDDB & EMAIL ACCOUNT SCOPED PERSISTENCE ====================
    function getStorageKeyForAccount(email) {
      if (activeSpaceType === 'project' && activeProjectId) {
        return 'appState_project_' + activeProjectId;
      }
      if (!email) return 'appState_guest';
      return 'appState_private_' + email.trim().toLowerCase();
    }

    function getFallbackLsKeyForAccount(email) {
      if (activeSpaceType === 'project' && activeProjectId) {
        return FALLBACK_LS_KEY + '_project_' + activeProjectId;
      }
      if (!email) return FALLBACK_LS_KEY;
      return FALLBACK_LS_KEY + '_private_' + email.trim().toLowerCase();
    }

    function getSavedAccounts() {
      try {
        return JSON.parse(localStorage.getItem(SAVED_ACCOUNTS_KEY) || '[]');
      } catch (_) {
        return [];
      }
    }

    function getOrCreateDeviceId() {
      let devId = localStorage.getItem(DEVICE_TOKEN_KEY);
      if (!devId) {
        devId = 'dev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(DEVICE_TOKEN_KEY, devId);
      }
      return devId;
    }

    async function hashAccountPassword(email, password) {
      const normalized = `${email.trim().toLowerCase()}::${password}`;
      if (window.crypto && window.crypto.subtle) {
        const msgBuffer = new TextEncoder().encode(normalized);
        const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      }
      return btoa(unescape(encodeURIComponent(normalized)));
    }

    function togglePasswordVisibility(inputId, btnEl) {
      const input = document.getElementById(inputId);
      if (!input) return;
      if (input.type === 'password') {
        input.type = 'text';
        btnEl.innerHTML = `<i data-lucide="eye-off" class="w-4 h-4"></i>`;
      } else {
        input.type = 'password';
        btnEl.innerHTML = `<i data-lucide="eye" class="w-4 h-4"></i>`;
      }
      lucide.createIcons();
    }

    async function verifyOrRegisterEmailAccount(email, plainPassword) {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !normalized.includes('@')) {
        return { ok: false, error: 'กรุณากรอกรูปแบบอีเมลให้ถูกต้อง' };
      }
      if (!plainPassword || plainPassword.length < 4) {
        return { ok: false, error: 'กรุณากรอกรหัสผ่านอย่างน้อย 4 ตัวอักษร' };
      }

      const passHash = await hashAccountPassword(normalized, plainPassword);
      const deviceId = getOrCreateDeviceId();

      // ตรวจสอบบัญชีจาก Cloud (Firebase Firestore) เป็นหลัก เพื่อป้องกันการสวมรอยอีเมลจากเครื่องอื่น
      if (firestoreDb) {
        try {
          const accRef = firestoreDb.collection('registered_accounts').doc(normalized);
          const accSnap = await accRef.get();

          if (accSnap.exists) {
            const data = accSnap.data();
            if (data.passwordHash && data.passwordHash !== passHash) {
              return {
                ok: false,
                error: 'รหัสผ่านไม่ถูกต้อง! อีเมลนี้ถูกลงทะเบียนไว้แล้ว ไม่สามารถเข้าใช้งานโดยไม่มีรหัสผ่านได้'
              };
            }
            await accRef.set({
              lastLoginAt: Date.now(),
              trustedDevices: firebase.firestore.FieldValue.arrayUnion(deviceId)
            }, { merge: true });
            return { ok: true, isNew: false, passHash, deviceId };
          } else {
            await accRef.set({
              email: normalized,
              passwordHash: passHash,
              trustedDevices: [deviceId],
              createdAt: Date.now(),
              lastLoginAt: Date.now()
            });
            return { ok: true, isNew: true, passHash, deviceId };
          }
        } catch (err) {
          console.warn('Cloud account check fallback:', err);
        }
      }

      // ตรวจสอบจากฐานข้อมูลในเครื่องกรณีใช้งานออฟไลน์
      const localAccounts = getSavedAccounts();
      const existingLocal = localAccounts.find(a => a.email === normalized);
      if (existingLocal && existingLocal.passHash && existingLocal.passHash !== passHash) {
        return { ok: false, error: 'รหัสผ่านสำหรับอีเมลนี้ไม่ถูกต้อง' };
      }
      return { ok: true, isNew: !existingLocal, passHash, deviceId };
    }

    function registerSavedAccount(email, displayName, passHash = '', rememberOnDevice = true) {
      const normalized = email.trim().toLowerCase();
      let accounts = getSavedAccounts();
      if (!rememberOnDevice) {
        accounts = accounts.filter(a => a.email !== normalized);
        localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
        return;
      }

      const deviceId = getOrCreateDeviceId();
      const existing = accounts.find(a => a.email === normalized);
      if (existing) {
        if (displayName) existing.displayName = displayName;
        if (passHash) existing.passHash = passHash;
        existing.deviceId = deviceId;
        existing.lastLogin = `${getTodayISO()} ${getThailandTimeShort()}`;
      } else {
        accounts.unshift({
          email: normalized,
          displayName: displayName || normalized.split('@')[0],
          passHash: passHash || '',
          deviceId,
          lastLogin: `${getTodayISO()} ${getThailandTimeShort()}`
        });
      }
      localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
    }

    function forgetSavedAccountOnDevice(email) {
      const normalized = email.trim().toLowerCase();
      const accounts = getSavedAccounts().filter(a => a.email !== normalized);
      localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
      renderSavedAccountsList();
      renderLoginScreenSavedAccounts();
      showToast(`ลบบัญชี ${normalized} ออกจากรายการจดจำในเครื่องนี้แล้ว`, 'info');
    }

    function openIndexedDB() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
          reject('IndexedDB not supported');
          return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(event.target.error);
      });
    }

    async function loadStateFromDB() {
      currentUserEmail = localStorage.getItem(AUTH_SESSION_KEY) || null;
      const dbKey = getStorageKeyForAccount(currentUserEmail);
      const lsKey = getFallbackLsKeyForAccount(currentUserEmail);

      try {
        if (!dbInstance) dbInstance = await openIndexedDB();
        return new Promise((resolve) => {
          const tx = dbInstance.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(dbKey);
          req.onsuccess = () => {
            if (req.result) {
              state = { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...req.result };
            } else {
              const fallback = localStorage.getItem(lsKey);
              if (fallback) {
                state = { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...JSON.parse(fallback) };
              } else {
                state = createFreshStateForEmail(activeSpaceType === 'private' ? currentUserEmail : null);
              }
            }
            resolve();
          };
          req.onerror = () => {
            state = createFreshStateForEmail(activeSpaceType === 'private' ? currentUserEmail : null);
            resolve();
          };
        });
      } catch (e) {
        const fallback = localStorage.getItem(lsKey);
        if (fallback) {
          state = { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...JSON.parse(fallback) };
        } else {
          state = createFreshStateForEmail(activeSpaceType === 'private' ? currentUserEmail : null);
        }
      }
    }

    function createFreshStateForEmail(email, customName = '') {
      const fresh = JSON.parse(JSON.stringify(DEFAULT_STATE));
      if (email) {
        const shortUser = customName || email.split('@')[0];
        fresh.profile.name = `สมุดบันทึกของ ${shortUser}`;
        fresh.profile.handle = `${email} • พื้นที่ส่วนตัว`;
      }
      return fresh;
    }

    function saveState() {
      updateStats();
      const dbKey = getStorageKeyForAccount(currentUserEmail);
      const lsKey = getFallbackLsKeyForAccount(currentUserEmail);
      try {
        if (dbInstance) {
          const tx = dbInstance.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put(state, dbKey);
        } else {
          localStorage.setItem(lsKey, JSON.stringify(state));
        }
        pushStateToCloud();
      } catch (e) {
        console.error('Save error:', e);
        showToast('พื้นที่จัดเก็บเต็ม กรุณาลบรูปบางส่วนออก', 'error');
      }
    }

    function updateAccountUI() {
      const toolbarLabel = document.getElementById('toolbar-account-label');
      const profileEmailText = document.getElementById('profile-email-text');
      const statusMsg = document.getElementById('window-status-msg');

      updateAdminCloudVisibility();

      if (currentUserEmail) {
        if (toolbarLabel) toolbarLabel.textContent = currentUserEmail;
        if (profileEmailText) profileEmailText.textContent = `บัญชี: ${currentUserEmail}`;
        if (statusMsg) {
          statusMsg.textContent = activeSpaceType === 'private'
            ? `พื้นที่ส่วนตัวของ ${currentUserEmail} • บันทึกอัตโนมัติ`
            : `โปรเจกต์กลุ่ม: ${activeProjectMeta?.name || ''} • ซิงก์ข้อมูลร่วมกัน`;
        }
      } else {
        if (toolbarLabel) toolbarLabel.textContent = 'เข้าสู่ระบบ';
        if (profileEmailText) profileEmailText.textContent = 'ผู้เยี่ยมชม (Guest) • คลิกเพื่อเข้าสู่ระบบ';
        if (statusMsg) statusMsg.textContent = 'ระบบพร้อมใช้งาน • เข้าสู่ระบบด้วยอีเมลเพื่อซิงก์ข้อมูลข้ามอุปกรณ์';
      }
      renderWorkspaceSwitcher();
    }

    function openAuthModal() {
      const displayEl = document.getElementById('auth-current-email-display');
      const logoutBtn = document.getElementById('btn-logout-email');
      if (currentUserEmail) {
        displayEl.textContent = `📧 ${currentUserEmail}`;
        logoutBtn.classList.remove('hidden');
      } else {
        displayEl.textContent = 'ผู้เยี่ยมชม (Guest)';
        logoutBtn.classList.add('hidden');
      }
      document.getElementById('input-auth-email').value = '';
      document.getElementById('input-auth-password').value = '';
      document.getElementById('input-auth-displayname').value = '';
      renderSavedAccountsList();
      openModal('modal-auth');
    }

    function renderSavedAccountsList() {
      const container = document.getElementById('saved-accounts-list');
      const accounts = getSavedAccounts();
      const currentDev = getOrCreateDeviceId();
      if (accounts.length === 0) {
        container.innerHTML = `<p class="text-[11px] text-[#8A9BB5] italic">ยังไม่มีบัญชีอีเมลที่จดจำไว้ในเครื่องนี้</p>`;
        return;
      }

      container.innerHTML = accounts.map(acc => {
        const isCurrent = currentUserEmail === acc.email;
        const isVerifiedDevice = !!acc.passHash && (!acc.deviceId || acc.deviceId === currentDev);
        return `
          <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl border-2 ${isCurrent ? 'bg-[#EBF4FF] border-[#5B8FD9]' : 'bg-[#FFFDF8] border-[#DCE7F7] hover:border-[#8BB8F8]'}">
            <button type="button" onclick="switchToEmailAccount('${escapeHtml(acc.email)}')" class="flex-1 text-left min-w-0">
              <div class="font-bold text-xs text-[#3A5A8C] truncate flex items-center gap-1">
                <span>${isVerifiedDevice ? '🔐' : '📧'} ${escapeHtml(acc.email)}</span>
              </div>
              <div class="text-[10px] text-[#6E88AD]">${escapeHtml(acc.displayName || '')} • ${isVerifiedDevice ? 'จดจำกับเครื่องนี้แล้ว' : 'ต้องยืนยันรหัสผ่าน'}</div>
            </button>
            <div class="flex items-center gap-1 shrink-0">
              ${isCurrent
                ? `<span class="px-2 py-0.5 rounded-full bg-[#5B8FD9] text-white text-[10px] font-bold">ใช้งานอยู่</span>`
                : `<button type="button" onclick="switchToEmailAccount('${escapeHtml(acc.email)}')" class="px-2.5 py-1 rounded-lg bg-white border border-[#8BB8F8] text-[#3A5A8C] text-[11px] font-bold hover:bg-blue-50">สลับบัญชี</button>`
              }
              <button type="button" onclick="forgetSavedAccountOnDevice('${escapeHtml(acc.email)}')" class="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500" title="ลบบัญชีออกจากเครื่องนี้">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');
      lucide.createIcons();
    }

    async function loginWithEmail() {
      const emailInput = document.getElementById('input-auth-email').value.trim().toLowerCase();
      const passwordInput = document.getElementById('input-auth-password').value;
      const displayName = document.getElementById('input-auth-displayname').value.trim();
      const rememberDevice = document.getElementById('input-auth-remember')?.checked ?? true;

      const authResult = await verifyOrRegisterEmailAccount(emailInput, passwordInput);
      await notifyLoginAttempt(emailInput, authResult.ok ? 'success' : 'failed', 'email-password');
      if (!authResult.ok) {
        return showToast(authResult.error, 'error');
      }

      if (activeSpaceType === 'project' && activeProjectId) {
        await updateMyProjectPresence(false, '', false);
      }
      stopProjectPresenceHeartbeat();

      localStorage.setItem(AUTH_SESSION_KEY, emailInput);
      currentUserEmail = emailInput;
      activeSpaceType = 'private';
      activeProjectId = null;
      await loadStateFromDB();

      if (displayName) {
        state.profile.name = displayName;
        state.profile.handle = `${emailInput} • พื้นที่ส่วนตัว`;
      }
      registerSavedAccount(emailInput, state.profile.name, authResult.passHash, rememberDevice);
      saveState();

      updateAccountUI();
      initCloudSyncIfConfigured();
      renderAll();
      closeModal('modal-auth');
      showToast(authResult.isNew
        ? `ลงทะเบียนและผูกบัญชี ${emailInput} เรียบร้อยแล้ว`
        : `ยืนยันตัวตนและเข้าสู่ระบบ ${emailInput} เรียบร้อยแล้ว`, 'success');
    }

    async function switchToEmailAccount(email) {
      const normalized = email.trim().toLowerCase();
      const savedAcc = getSavedAccounts().find(a => a.email === normalized);
      const currentDev = getOrCreateDeviceId();

      // หากบัญชีนี้ยังไม่เคยยืนยันรหัสผ่านกับเครื่องนี้ ให้กรอกรหัสผ่านก่อนสลับบัญชี
      if (!savedAcc || !savedAcc.passHash || (savedAcc.deviceId && savedAcc.deviceId !== currentDev)) {
        document.getElementById('input-auth-email').value = normalized;
        document.getElementById('input-auth-password').focus();
        showToast('กรุณากรอกรหัสผ่านเพื่อยืนยันสิทธิ์เจ้าของอีเมลนี้', 'info');
        return;
      }

      await notifyLoginAttempt(normalized, 'success', 'account-switch');
      if (activeSpaceType === 'project' && activeProjectId) {
        await updateMyProjectPresence(false, '', false);
      }
      stopProjectPresenceHeartbeat();

      localStorage.setItem(AUTH_SESSION_KEY, normalized);
      currentUserEmail = normalized;
      activeSpaceType = 'private';
      activeProjectId = null;
      await loadStateFromDB();
      registerSavedAccount(normalized, state.profile.name, savedAcc.passHash, true);
      updateAccountUI();
      initCloudSyncIfConfigured();
      renderAll();
      closeModal('modal-auth');
      updateAdminCloudVisibility();
      showToast(`สลับไปยังบัญชี ${normalized} แล้ว`, 'success');
    }

    async function logoutEmailAccount() {
      if (activeSpaceType === 'project' && activeProjectId) {
        await updateMyProjectPresence(false, '', false);
      }
      stopProjectPresenceHeartbeat();

      localStorage.removeItem(AUTH_SESSION_KEY);
      currentUserEmail = null;
      activeSpaceType = 'private';
      activeProjectId = null;
      await loadStateFromDB();
      updateAccountUI();
      renderAll();
      closeModal('modal-auth');
      showLoginScreen();
      showToast('ออกจากระบบแล้ว', 'info');
    }
