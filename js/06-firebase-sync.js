    // ==================== CLOUD SYNC (FIREBASE FIRESTORE REALTIME) ====================
    function getCloudSettings() {
      try {
        const saved = JSON.parse(localStorage.getItem(CLOUD_CONFIG_KEY) || 'null');
        if (saved && saved.firebaseConfig && saved.firebaseConfig.projectId) {
          return saved;
        }
      } catch (_) {}
      return {
        roomId: '',
        firebaseConfig: DEFAULT_FIREBASE_CONFIG
      };
    }

    function listenForUserProjectsAndInvites() {
      if (!firestoreDb || !currentUserEmail) {
        myJoinedProjects = [];
        cloudIncomingInvites = [];
        renderIncomingInvitesBanner();
        renderWorkspaceSwitcher();
        return;
      }

      const myEmail = currentUserEmail.trim().toLowerCase();

      if (myProjectsUnsubscribe) myProjectsUnsubscribe();
      myProjectsUnsubscribe = firestoreDb.collection('shared_projects')
        .where('members', 'array-contains', myEmail)
        .onSnapshot((snapshot) => {
          const list = [];
          snapshot.forEach(doc => {
            list.push({ id: doc.id, ...doc.data() });
          });
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          myJoinedProjects = list;
          syncBackgroundProjectActivityListeners();

          if (activeSpaceType === 'project' && activeProjectId) {
            activeProjectMeta = list.find(p => p.id === activeProjectId) || activeProjectMeta;
          }
          renderWorkspaceSwitcher();
          renderProjectMembersModalList();
        }, (err) => {
          console.error('Listen joined projects error:', err);
        });

      if (invitesUnsubscribe) invitesUnsubscribe();
      invitesUnsubscribe = firestoreDb.collection('project_invites')
        .where('toEmail', '==', myEmail)
        .onSnapshot((snapshot) => {
          const list = [];
          snapshot.forEach(doc => {
            list.push({ id: doc.id, ...doc.data() });
          });
          cloudIncomingInvites = list;
          renderIncomingInvitesBanner();
          renderInboxInvitesModalList();
        }, (err) => {
          console.error('Listen project invites error:', err);
        });
    }

    function initCloudSyncIfConfigured() {
      const cfg = getCloudSettings();
      const badgeLabel = document.getElementById('db-sync-label');
      const badgeDot = document.getElementById('db-sync-dot');

      if (cfg && cfg.firebaseConfig && cfg.firebaseConfig.projectId) {
        const roomInput = document.getElementById('input-cloud-room');
        const cfgInput = document.getElementById('input-firebase-config');
        if (roomInput) roomInput.value = cfg.roomId || '';
        if (cfgInput) cfgInput.value = JSON.stringify(cfg.firebaseConfig, null, 2);

        try {
          if (!firebase.apps.length) {
            firebase.initializeApp(cfg.firebaseConfig);
          }
          firestoreDb = firebase.firestore();
          listenForUserProjectsAndInvites();

          if (cloudUnsubscribe) {
            cloudUnsubscribe();
            cloudUnsubscribe = null;
          }
          if (chatUnsubscribe) {
            chatUnsubscribe();
            chatUnsubscribe = null;
          }
          if (presenceUnsubscribe) {
            presenceUnsubscribe();
            presenceUnsubscribe = null;
          }

          if (activeSpaceType === 'project' && activeProjectId) {
            cloudUnsubscribe = firestoreDb.collection('shared_projects').doc(activeProjectId)
              .onSnapshot((docSnap) => {
                if (docSnap.exists) {
                  const data = docSnap.data();
                  activeProjectMeta = { id: docSnap.id, ...data };
                  const currentEmail = (currentUserEmail || '').trim().toLowerCase();
                  const stillMember = (data.members || []).some(email => (email || '').toLowerCase() === currentEmail);
                  if (currentEmail && !stillMember) {
                    showToast('คุณไม่ได้เป็นสมาชิกโปรเจกต์นี้แล้ว', 'info');
                    switchToPrivateSpace();
                    return;
                  }
                  renderProjectMembersModalList();
                  if (data && data.payload) {
                    isApplyingCloudSnapshot = true;
                    state = { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...JSON.parse(data.payload) };
                    renderAll();
                    renderWorkspaceSwitcher();
                    isApplyingCloudSnapshot = false;
                  }
                }
              });

            presenceUnsubscribe = firestoreDb.collection('shared_projects').doc(activeProjectId)
              .collection('presence')
              .onSnapshot((snap) => {
                const pMap = {};
                snap.forEach(d => {
                  pMap[d.id.toLowerCase()] = d.data();
                });
                activeProjectPresenceMap = pMap;
                renderActiveProjectPresenceList();
              });

            chatUnsubscribe = firestoreDb.collection('shared_projects').doc(activeProjectId)
              .collection('messages')
              .orderBy('createdAt', 'asc')
              .onSnapshot((snap) => {
                const msgs = [];
                snap.forEach(d => msgs.push({ id: d.id, ...d.data() }));
                activeProjectChatMessages = msgs;
                renderProjectChatMessages();
              });

            if (badgeLabel) badgeLabel.textContent = `ซิงก์โปรเจกต์กลุ่ม`;
            if (badgeDot) badgeDot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping';
          } else if (currentUserEmail) {
            const myEmail = currentUserEmail.trim().toLowerCase();
            cloudUnsubscribe = firestoreDb.collection('private_workspaces').doc(myEmail)
              .onSnapshot((docSnap) => {
                if (docSnap.exists) {
                  const data = docSnap.data();
                  if (data && data.payload) {
                    isApplyingCloudSnapshot = true;
                    state = { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...JSON.parse(data.payload) };
                    renderAll();
                    isApplyingCloudSnapshot = false;
                  }
                } else {
                  pushStateToCloud();
                }
              });

            if (badgeLabel) badgeLabel.textContent = `พื้นที่ส่วนตัว (${myEmail})`;
            if (badgeDot) badgeDot.className = 'w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse';
          } else {
            if (badgeLabel) badgeLabel.textContent = 'โหมดผู้เยี่ยมชม';
            if (badgeDot) badgeDot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400';
          }
        } catch (err) {
          console.error('Firebase Init Error:', err);
          if (badgeLabel) badgeLabel.textContent = 'ออฟไลน์ (Local)';
        }
      }
    }

    function pushStateToCloud() {
      if (!firestoreDb || isApplyingCloudSnapshot) return;
      try {
        if (activeSpaceType === 'project' && activeProjectId) {
          firestoreDb.collection('shared_projects').doc(activeProjectId).update({
            payload: JSON.stringify(state),
            updatedBy: currentUserEmail || 'guest',
            updatedAt: new Date().toISOString()
          });
        } else if (currentUserEmail) {
          const myEmail = currentUserEmail.trim().toLowerCase();
          firestoreDb.collection('private_workspaces').doc(myEmail).set({
            ownerEmail: myEmail,
            isPrivate: true,
            payload: JSON.stringify(state),
            updatedAt: new Date().toISOString()
          });
        }
      } catch (e) {
        console.error('Cloud push error:', e);
      }
    }

    function saveAndConnectCloud() {
      if (!isCloudAdmin()) return;
      const roomId = document.getElementById('input-cloud-room').value.trim();
      const rawCfg = document.getElementById('input-firebase-config').value.trim();
      if (!rawCfg) return showToast('กรุณาวาง Firebase Config (JSON)', 'error');

      try {
        const parsedCfg = JSON.parse(rawCfg);
        if (!parsedCfg.projectId) return showToast('ไม่พบ projectId ใน Firebase Config', 'error');

        localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify({
          roomId: roomId || currentUserEmail || 'team-haru-room',
          firebaseConfig: parsedCfg
        }));

        initCloudSyncIfConfigured();
        closeModal('modal-cloud');
        showToast('บันทึกการตั้งค่า Cloud เรียบร้อยแล้ว', 'success');
      } catch (e) {
        showToast('รูปแบบ JSON ของ Firebase Config ไม่ถูกต้อง', 'error');
      }
    }

    function disconnectCloudSync() {
      if (!isCloudAdmin()) return;
      localStorage.removeItem(CLOUD_CONFIG_KEY);
      document.getElementById('input-cloud-room').value = '';
      document.getElementById('input-firebase-config').value = '';
      initCloudSyncIfConfigured();
      closeModal('modal-cloud');
      showToast('รีเซ็ตการตั้งค่า Cloud เรียบร้อยแล้ว', 'info');
    }
