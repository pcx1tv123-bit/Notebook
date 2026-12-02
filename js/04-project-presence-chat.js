    // ==================== PROJECT LIVE PRESENCE & SUBTLE CHAT NOTICE ====================
    async function updateMyProjectPresence(isOnlineInProject, actionText = 'กำลังดูหน้าโปรเจกต์', isTyping = false) {
      if (!firestoreDb || !currentUserEmail || !activeProjectId) return;
      const myEmail = currentUserEmail.trim().toLowerCase();
      try {
        await firestoreDb.collection('shared_projects').doc(activeProjectId)
          .collection('presence').doc(myEmail).set({
            email: myEmail,
            displayName: myEmail.split('@')[0],
            inProject: !!isOnlineInProject,
            action: isOnlineInProject ? actionText : '',
            isTyping: isOnlineInProject ? !!isTyping : false,
            lastSeen: Date.now()
          }, { merge: true });
      } catch (err) {
        console.warn('Presence update warning:', err);
      }
    }

    function startProjectPresenceHeartbeat(projectId) {
      stopProjectPresenceHeartbeat();
      if (!projectId || !currentUserEmail) return;

      updateMyProjectPresence(true, currentFocusAction, false);
      presenceHeartbeatTimer = setInterval(() => {
        if (activeSpaceType === 'project' && activeProjectId === projectId && !document.hidden) {
          updateMyProjectPresence(true, currentFocusAction, isCurrentlyTypingInProject);
        }
      }, 15000);
    }

    function stopProjectPresenceHeartbeat() {
      if (presenceHeartbeatTimer) {
        clearInterval(presenceHeartbeatTimer);
        presenceHeartbeatTimer = null;
      }
      if (typingClearTimer) {
        clearTimeout(typingClearTimer);
        typingClearTimer = null;
      }
      isCurrentlyTypingInProject = false;
    }

    function setProjectUserAction(actionLabel) {
      currentFocusAction = actionLabel;
      if (activeSpaceType === 'project' && activeProjectId) {
        updateMyProjectPresence(true, currentFocusAction, isCurrentlyTypingInProject);
      }
    }

    function handleProjectChatTyping() {
      if (activeSpaceType !== 'project' || !activeProjectId || !currentUserEmail) return;
      if (!isCurrentlyTypingInProject) {
        isCurrentlyTypingInProject = true;
        updateMyProjectPresence(true, 'กำลังพิมพ์ข้อความ...', true);
      }
      if (typingClearTimer) clearTimeout(typingClearTimer);
      typingClearTimer = setTimeout(() => {
        isCurrentlyTypingInProject = false;
        if (activeSpaceType === 'project' && activeProjectId) {
          updateMyProjectPresence(true, currentFocusAction, false);
        }
      }, 3000);
    }

    function renderActiveProjectPresenceList() {
      const membersBadgesEl = document.getElementById('active-project-members-badges');
      const typingBar = document.getElementById('project-typing-indicator');
      const typingText = document.getElementById('project-typing-text');
      if (!membersBadgesEl || !activeProjectMeta) return;

      const members = activeProjectMeta.members || [];
      const pending = activeProjectMeta.pendingEmails || [];
      const myEmail = (currentUserEmail || '').trim().toLowerCase();
      const now = Date.now();
      const typingNames = [];

      let html = members.map(email => {
        const norm = email.trim().toLowerCase();
        const pData = activeProjectPresenceMap[norm];
        const isFresh = pData && pData.inProject && (now - (pData.lastSeen || 0) < 40000);
        const isTyping = isFresh && pData.isTyping;

        if (isTyping && norm !== myEmail) {
          typingNames.push(pData.displayName || norm.split('@')[0]);
        }

        let statusBadge = '';
        let rowStyle = 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]';

        if (isFresh) {
          rowStyle = 'bg-[#E9F7EF] border-[#73C7A1] text-[#2E7D52]';
          const statusLabel = isTyping
            ? '✍️ กำลังพิมพ์ข้อความ...'
            : `🟢 ออนไลน์ (${escapeHtml(pData.action || 'กำลังดูหน้าโปรเจกต์')})`;
          statusBadge = `<span class="text-[10px] font-bold text-[#2E7D52]">${statusLabel}</span>`;
        } else {
          statusBadge = `<span class="text-[10px] font-semibold text-[#94A3B8]">⚪ ไม่ได้อยู่ในหน้าโปรเจกต์</span>`;
        }

        const role = typeof getActiveProjectRole === 'function' ? getActiveProjectRole(norm) : 'member';
        const roleLabel = role === 'owner' ? '👑 เจ้าของโปรเจกต์' : role === 'co-owner' ? '⭐ รองเจ้าของ' : 'สมาชิก';
        return `
          <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${rowStyle}">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="w-2 h-2 rounded-full shrink-0 ${isFresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}"></span>
              <div class="min-w-0"><span class="text-[11px] font-bold truncate">${escapeHtml(email)} ${norm === myEmail ? '(คุณ)' : ''}</span><div class="text-[9px] font-bold">${roleLabel}</div></div>
            </div>
            <div class="shrink-0">${statusBadge}</div>
          </div>
        `;
      }).join('');

      html += pending.map(p => `
        <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#FFF7D6] border border-[#E5CE7B] text-[#8C6D1F]">
          <span class="text-[11px] font-bold truncate">⏳ ${escapeHtml(p)}</span>
          <span class="text-[10px] font-semibold">รอตอบรับคำเชิญ</span>
        </div>
      `).join('');

      membersBadgesEl.innerHTML = html;

      if (typingBar && typingText) {
        if (typingNames.length > 0) {
          typingText.textContent = `${typingNames.join(', ')} กำลังพิมพ์ข้อความ...`;
          typingBar.classList.remove('hidden');
        } else {
          typingBar.classList.add('hidden');
        }
      }
    }

    function syncBackgroundProjectActivityListeners() {
      if (!firestoreDb || !currentUserEmail) return;
      const myEmail = currentUserEmail.trim().toLowerCase();
      const activeIds = new Set(myJoinedProjects.map(p => p.id));

      Object.keys(projectActivityListeners).forEach(pid => {
        if (!activeIds.has(pid)) {
          projectActivityListeners[pid]();
          delete projectActivityListeners[pid];
          delete projectChatActivityNotices[pid];
        }
      });

      myJoinedProjects.forEach(proj => {
        if (projectActivityListeners[proj.id]) return;
        let isInitialLoad = true;
        projectActivityListeners[proj.id] = firestoreDb.collection('shared_projects').doc(proj.id)
          .collection('messages')
          .orderBy('createdAt', 'desc')
          .limit(1)
          .onSnapshot((snap) => {
            if (isInitialLoad) {
              isInitialLoad = false;
              return;
            }
            snap.docChanges().forEach(change => {
              if (change.type === 'added') {
                const msg = change.doc.data();
                const sender = (msg.senderEmail || '').trim().toLowerCase();
                if (sender && sender !== myEmail) {
                  // หากผู้ใช้กำลังอยู่พื้นที่ส่วนตัว หรือกำลังเปิดโปรเจกต์อื่น ให้แสดงแถบแจ้งเตือนเรียบๆ ไม่เด้ง popup รบกวน
                  if (activeSpaceType === 'private' || activeProjectId !== proj.id) {
                    projectChatActivityNotices[proj.id] = {
                      projectId: proj.id,
                      projectName: proj.name,
                      senderName: msg.senderName || sender.split('@')[0],
                      updatedAt: Date.now()
                    };
                    renderSubtleGroupChatNotice();
                    renderWorkspaceSwitcher();
                  }
                }
              }
            });
          });
      });
    }

    function renderSubtleGroupChatNotice() {
      const container = document.getElementById('subtle-group-chat-notice');
      if (!container) return;

      const notices = Object.values(projectChatActivityNotices).filter(
        n => activeSpaceType === 'private' || activeProjectId !== n.projectId
      );

      if (notices.length === 0) {
        container.classList.add('hidden');
        container.innerHTML = '';
        return;
      }

      notices.sort((a, b) => b.updatedAt - a.updatedAt);
      const latest = notices[0];

      container.classList.remove('hidden');
      container.innerHTML = `
        <div class="px-3.5 py-2 rounded-xl bg-[#F2F7FF] border border-[#B8D2F8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#3A5A8C]">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-[#5B8FD9]"></span>
            <span>💬 มีความเคลื่อนไหวและข้อความใหม่ในโปรเจกต์ <b>"${escapeHtml(latest.projectName)}"</b> (โดย ${escapeHtml(latest.senderName)})</span>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="switchToSharedProject('${latest.projectId}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EBF4FF] border border-[#8BB8F8] text-[#3A5A8C] font-bold text-[11px]">
              เปิดดูโปรเจกต์
            </button>
            <button onclick="dismissGroupChatNotice('${latest.projectId}')" class="text-[#8A9BB5] hover:text-[#465369] px-1 text-xs" title="ปิดการแจ้งเตือนนี้">
              ✕
            </button>
          </div>
        </div>
      `;
    }

    function dismissGroupChatNotice(projectId) {
      delete projectChatActivityNotices[projectId];
      renderSubtleGroupChatNotice();
      renderWorkspaceSwitcher();
    }
