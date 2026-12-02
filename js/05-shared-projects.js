    // ==================== PRIVATE SPACE VS SHARED GROUP PROJECTS ====================
    function openCreateProjectModal() {
      if (!currentUserEmail) {
        showToast('กรุณาเข้าสู่ระบบด้วยอีเมลก่อนสร้างโปรเจกต์กลุ่ม', 'info');
        openAuthModal();
        return;
      }
      document.getElementById('input-new-project-name').value = '';
      document.getElementById('input-new-project-desc').value = '';
      document.getElementById('input-new-project-invites').value = '';
      openModal('modal-create-project');
    }

    async function createNewSharedProject() {
      if (!currentUserEmail) return showToast('กรุณาเข้าสู่ระบบด้วยอีเมลก่อน', 'error');
      const name = document.getElementById('input-new-project-name').value.trim();
      const desc = document.getElementById('input-new-project-desc').value.trim();
      const rawInvites = document.getElementById('input-new-project-invites').value.trim();

      if (!name) return showToast('กรุณากรอกชื่อโปรเจกต์', 'error');

      const projectId = 'proj_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const myEmail = currentUserEmail.trim().toLowerCase();
      const inviteEmails = rawInvites
        ? rawInvites.split(',').map(e => e.trim().toLowerCase()).filter(e => e && e.includes('@') && e !== myEmail)
        : [];

      const projectMeta = {
        id: projectId,
        name,
        description: desc || `พื้นที่ทำงานกลุ่มของ ${name}`,
        ownerEmail: myEmail,
        ownerName: myEmail.split('@')[0],
        members: [myEmail],
        coOwnerEmails: [],
        pendingEmails: inviteEmails,
        createdAt: Date.now()
      };

      const freshProjectState = JSON.parse(JSON.stringify(DEFAULT_STATE));
      freshProjectState.profile.name = `🌐 ${name}`;
      freshProjectState.profile.handle = `โปรเจกต์กลุ่ม • สมาชิก ${1 + inviteEmails.length} คน`;
      freshProjectState.profile.bio = desc || 'พื้นที่ทำงานร่วมกันสำหรับสมาชิกในโปรเจกต์นี้ ✨';

      if (firestoreDb) {
        try {
          await firestoreDb.collection('shared_projects').doc(projectId).set({
            ...projectMeta,
            payload: JSON.stringify(freshProjectState),
            updatedAt: new Date().toISOString()
          });

          for (const friendEmail of inviteEmails) {
            const inviteId = `${projectId}_to_${friendEmail}`.replace(/[^a-zA-Z0-9_@.-]/g, '_');
            await firestoreDb.collection('project_invites').doc(inviteId).set({
              projectId,
              projectName: name,
              fromEmail: myEmail,
              fromName: myEmail.split('@')[0],
              toEmail: friendEmail,
              status: 'pending',
              createdAt: Date.now()
            });
          }

          await firestoreDb.collection('shared_projects').doc(projectId).collection('messages').add({
            senderEmail: myEmail,
            senderName: myEmail.split('@')[0],
            text: `สร้างโปรเจกต์ "${name}" เรียบร้อยแล้ว`,
            createdAt: Date.now()
          });
        } catch (err) {
          console.error('Create project error:', err);
          showToast('เกิดข้อผิดพลาดในการสร้างโปรเจกต์: ' + err.message, 'error');
          return;
        }
      } else {
        const localProjects = JSON.parse(localStorage.getItem('haru_local_projects_v1') || '[]');
        localProjects.push({ ...projectMeta, payload: JSON.stringify(freshProjectState) });
        localStorage.setItem('haru_local_projects_v1', JSON.stringify(localProjects));
      }

      if (typeof sendAuditEvent === 'function') sendAuditEvent('project_created', { projectId, name, description: desc || '', invitedCount: inviteEmails.length });
      closeModal('modal-create-project');
      await switchToSharedProject(projectId);
      showToast(`สร้างโปรเจกต์ "${name}" เรียบร้อยแล้ว`, 'success');
    }

    async function switchToPrivateSpace() {
      if (activeSpaceType === 'project' && activeProjectId) {
        const isStillMember = (activeProjectMeta?.members || []).map(e => e.toLowerCase()).includes((currentUserEmail || '').toLowerCase());
        if (isStillMember) await updateMyProjectPresence(false, '', false);
      }
      stopProjectPresenceHeartbeat();

      activeSpaceType = 'private';
      activeProjectId = null;
      activeProjectMeta = null;
      activeProjectPresenceMap = {};

      if (chatUnsubscribe) {
        chatUnsubscribe();
        chatUnsubscribe = null;
      }
      if (presenceUnsubscribe) {
        presenceUnsubscribe();
        presenceUnsubscribe = null;
      }

      await loadStateFromDB();
      initCloudSyncIfConfigured();
      renderWorkspaceSwitcher();
      renderSubtleGroupChatNotice();
      renderAll();
      showToast('สลับมายังพื้นที่ส่วนตัวแล้ว', 'info');
    }

    async function switchToSharedProject(projectId) {
      if (!projectId) return switchToPrivateSpace();

      if (activeSpaceType === 'project' && activeProjectId && activeProjectId !== projectId) {
        await updateMyProjectPresence(false, '', false);
      }

      activeSpaceType = 'project';
      activeProjectId = projectId;
      activeProjectMeta = myJoinedProjects.find(p => p.id === projectId) || activeProjectMeta;
      currentFocusAction = 'กำลังดูหน้าโปรเจกต์';
      delete projectChatActivityNotices[projectId];

      await loadStateFromDB();
      initCloudSyncIfConfigured();
      startProjectPresenceHeartbeat(projectId);
      renderWorkspaceSwitcher();
      renderSubtleGroupChatNotice();
      renderAll();
      showToast('เข้าสู่โปรเจกต์กลุ่มแล้ว', 'success');
    }

    function openProjectMembersModal() {
      if (activeSpaceType !== 'project' || !activeProjectId) return;
      document.getElementById('modal-members-project-name').textContent = activeProjectMeta?.name || 'โปรเจกต์กลุ่ม';
      document.getElementById('input-add-project-member-email').value = '';
      renderProjectMembersModalList();
      openModal('modal-project-members');
    }

    async function inviteMemberToActiveProject() {
      if (activeSpaceType !== 'project' || !activeProjectId || !currentUserEmail) return;
      const friendEmail = document.getElementById('input-add-project-member-email').value.trim().toLowerCase();
      const myEmail = currentUserEmail.trim().toLowerCase();
      if (!canManageProjectMembers()) return showToast('เฉพาะเจ้าของหรือรองเจ้าของโปรเจกต์เท่านั้นที่จัดการสมาชิกได้', 'error');

      if (!friendEmail || !friendEmail.includes('@')) {
        return showToast('กรุณากรอกอีเมลสมาชิกให้ถูกต้อง', 'error');
      }
      if (friendEmail === myEmail) {
        return showToast('อีเมลของคุณอยู่ในโปรเจกต์นี้แล้ว', 'info');
      }

      if (firestoreDb) {
        try {
          const inviteId = `${activeProjectId}_to_${friendEmail}`.replace(/[^a-zA-Z0-9_@.-]/g, '_');
          await firestoreDb.collection('project_invites').doc(inviteId).set({
            projectId: activeProjectId,
            projectName: activeProjectMeta?.name || 'โปรเจกต์กลุ่ม',
            fromEmail: myEmail,
            fromName: myEmail.split('@')[0],
            toEmail: friendEmail,
            status: 'pending',
            createdAt: Date.now()
          });

          await firestoreDb.collection('shared_projects').doc(activeProjectId).update({
            pendingEmails: firebase.firestore.FieldValue.arrayUnion(friendEmail)
          });

          await firestoreDb.collection('shared_projects').doc(activeProjectId).collection('messages').add({
            senderEmail: myEmail,
            senderName: myEmail.split('@')[0],
            text: `📩 เชิญ ${friendEmail} เข้าร่วมโปรเจกต์นี้`,
            createdAt: Date.now()
          });
        } catch (err) {
          console.error('Invite member error:', err);
          return showToast('ไม่สามารถส่งคำเชิญได้: ' + err.message, 'error');
        }
      }

      document.getElementById('input-add-project-member-email').value = '';
      showToast(`ส่งคำเชิญถึง ${friendEmail} เรียบร้อยแล้ว`, 'success');
    }

    async function respondToProjectInvite(inviteId, projectId, decision) {
      if (!firestoreDb || !currentUserEmail) return;
      const myEmail = currentUserEmail.trim().toLowerCase();

      try {
        await firestoreDb.collection('project_invites').doc(inviteId).update({
          status: decision,
          respondedAt: Date.now()
        });

        if (decision === 'accepted') {
          await firestoreDb.collection('shared_projects').doc(projectId).update({
            members: firebase.firestore.FieldValue.arrayUnion(myEmail),
            pendingEmails: firebase.firestore.FieldValue.arrayRemove(myEmail)
          });

          await firestoreDb.collection('shared_projects').doc(projectId).collection('messages').add({
            senderEmail: myEmail,
            senderName: myEmail.split('@')[0],
            text: `👋 ${myEmail} เข้าร่วมโปรเจกต์แล้ว`,
            createdAt: Date.now()
          });

          closeModal('modal-inbox-invites');
          await switchToSharedProject(projectId);
          showToast('เข้าร่วมโปรเจกต์เรียบร้อยแล้ว', 'success');
        } else {
          await firestoreDb.collection('shared_projects').doc(projectId).update({
            pendingEmails: firebase.firestore.FieldValue.arrayRemove(myEmail)
          });
          showToast('ปฏิเสธคำเชิญแล้ว', 'info');
        }
      } catch (err) {
        console.error('Respond project invite error:', err);
        showToast('เกิดข้อผิดพลาด: ' + err.message, 'error');
      }
    }

    function openInboxInvitesModal() {
      renderInboxInvitesModalList();
      openModal('modal-inbox-invites');
    }

    function renderIncomingInvitesBanner() {
      const banner = document.getElementById('incoming-invites-banner');
      const badgeEl = document.getElementById('invite-badge-count');
      const pendingList = cloudIncomingInvites.filter(inv => inv.status === 'pending');

      if (badgeEl) {
        if (pendingList.length > 0) {
          badgeEl.textContent = pendingList.length;
          badgeEl.classList.remove('hidden');
        } else {
          badgeEl.classList.add('hidden');
        }
      }

      if (!banner) return;
      if (pendingList.length === 0) {
        banner.classList.add('hidden');
        banner.innerHTML = '';
        return;
      }

      banner.classList.remove('hidden');
      banner.innerHTML = `
        <div class="space-y-2">
          ${pendingList.map(inv => `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-white/95 p-2.5 rounded-xl border border-[#F7C6D9]">
              <div class="flex items-center gap-2 text-xs text-[#6B4C5E]">
                <span class="text-lg">💌</span>
                <div>
                  <span class="font-cute font-bold text-[#9E476B]">${escapeHtml(inv.fromName || inv.fromEmail)}</span>
                  <span>เชิญคุณเข้าร่วมโปรเจกต์:</span>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#E9F7EF] text-[#2E7D52] border border-[#73C7A1]">
                    🌐 ${escapeHtml(inv.projectName)}
                  </span>
                </div>
              </div>
              <div class="flex items-center gap-1.5">
                <button onclick="respondToProjectInvite('${inv.id}', '${inv.projectId}', 'accepted')" class="retro-btn bg-[#73C7A1] hover:bg-[#61B891] text-white border-[#4B9B76] px-3 py-1.5 rounded-xl text-xs font-bold">
                  ✅ เข้าร่วมโปรเจกต์
                </button>
                <button onclick="respondToProjectInvite('${inv.id}', '${inv.projectId}', 'declined')" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold">
                  ปฏิเสธ
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    function renderInboxInvitesModalList() {
      const container = document.getElementById('modal-inbox-invites-list');
      if (!container) return;
      const pendingList = cloudIncomingInvites.filter(inv => inv.status === 'pending');

      if (pendingList.length === 0) {
        container.innerHTML = `<div class="p-4 rounded-xl bg-[#F6FAFF] border border-[#DCE7F7] text-center text-[#8A9BB5]">ไม่มีคำเชิญเข้าร่วมโปรเจกต์ใหม่ในขณะนี้</div>`;
        return;
      }

      container.innerHTML = pendingList.map(inv => `
        <div class="p-3 rounded-xl bg-[#FFF0F6] border-2 border-[#F48FB1] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-cute font-bold text-sm text-[#9E476B]">🌐 ${escapeHtml(inv.projectName)}</div>
            <div class="text-[11px] text-[#6B4C5E]">เชิญโดย: ${escapeHtml(inv.fromEmail)}</div>
          </div>
          <div class="flex gap-1.5">
            <button onclick="respondToProjectInvite('${inv.id}', '${inv.projectId}', 'accepted')" class="px-3 py-1.5 rounded-xl bg-[#73C7A1] text-white font-bold text-xs">
              ✅ เข้าร่วม
            </button>
            <button onclick="respondToProjectInvite('${inv.id}', '${inv.projectId}', 'declined')" class="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-500 font-bold text-xs">
              ปฏิเสธ
            </button>
          </div>
        </div>
      `).join('');
    }

    // เจ้าของโปรเจกต์สามารถยุบโปรเจกต์ที่ไม่ใช้งานได้
    async function collapseSharedProject(projectId = activeProjectId) {
      if (!firestoreDb || !projectId || !currentUserEmail) return showToast('ต้องเชื่อมต่อ Cloud ก่อนจึงยุบโปรเจกต์ได้', 'error');
      const project = myJoinedProjects.find(p => p.id === projectId) || activeProjectMeta;
      const me = currentUserEmail.trim().toLowerCase();
      if (!project || (project.ownerEmail || '').toLowerCase() !== me) return showToast('เฉพาะเจ้าของโปรเจกต์เท่านั้นที่ยุบโปรเจกต์ได้', 'error');
      const name = project.name || 'โปรเจกต์นี้';
      if (!confirm(`ยืนยันยุบโปรเจกต์ “${name}” ใช่หรือไม่?\n\nระบบจะลบข้อมูลโปรเจกต์ ข้อความ สถานะออนไลน์ และคำเชิญที่เกี่ยวข้อง ไม่สามารถกู้คืนได้`)) return;
      try {
        const ref = firestoreDb.collection('shared_projects').doc(projectId);
        await firestoreDb.runTransaction(async tx => { const snap = await tx.get(ref); if (!snap.exists) throw new Error('ไม่พบโปรเจกต์'); if ((snap.data().ownerEmail || '').toLowerCase() !== me) throw new Error('ยืนยันสิทธิ์เจ้าของไม่สำเร็จ'); });
        for (const sub of ['messages', 'presence']) {
          const snap = await ref.collection(sub).get(); let batch = firestoreDb.batch(); let count = 0;
          for (const doc of snap.docs) { batch.delete(doc.ref); if (++count === 400) { await batch.commit(); batch = firestoreDb.batch(); count = 0; } }
          if (count) await batch.commit();
        }
        const invites = await firestoreDb.collection('project_invites').where('projectId', '==', projectId).get();
        let batch = firestoreDb.batch(), count = 0;
        for (const doc of invites.docs) { batch.delete(doc.ref); if (++count === 400) { await batch.commit(); batch = firestoreDb.batch(); count = 0; } }
        if (count) await batch.commit();
        if (activeProjectId === projectId) { activeProjectMeta = { ...(activeProjectMeta || {}), members: [] }; await switchToPrivateSpace(); }
        else { myJoinedProjects = myJoinedProjects.filter(p => p.id !== projectId); renderWorkspaceSwitcher(); }
        await ref.delete();
        showToast(`ยุบโปรเจกต์ “${name}” เรียบร้อยแล้ว`, 'success');
      } catch (err) { console.error('Collapse project error:', err); showToast('ยุบโปรเจกต์ไม่สำเร็จ: ' + err.message, 'error'); }
    }

    function getActiveProjectRole(email = currentUserEmail, meta = activeProjectMeta) {
      const normalized = (email || '').trim().toLowerCase();
      if (!meta || !normalized) return 'member';
      if ((meta.ownerEmail || '').toLowerCase() === normalized) return 'owner';
      if ((meta.coOwnerEmails || []).some(e => (e || '').toLowerCase() === normalized)) return 'co-owner';
      return 'member';
    }

    function canManageProjectMembers() {
      return ['owner', 'co-owner'].includes(getActiveProjectRole());
    }

    async function updateProjectMemberRole(email, action) {
      const target = (email || '').trim().toLowerCase();
      const myRole = getActiveProjectRole();
      if (!firestoreDb || !activeProjectId || myRole !== 'owner') return showToast('เฉพาะเจ้าของโปรเจกต์เท่านั้นที่แต่งตั้งหรือถอดถอนรองเจ้าของได้', 'error');
      if (!target || target === (activeProjectMeta?.ownerEmail || '').toLowerCase()) return;
      if (!(activeProjectMeta?.members || []).map(e => e.toLowerCase()).includes(target)) return showToast('ไม่พบสมาชิกคนนี้ในโปรเจกต์', 'error');
      try {
        const ref = firestoreDb.collection('shared_projects').doc(activeProjectId);
        await firestoreDb.runTransaction(async tx => {
          const snap = await tx.get(ref);
          if (!snap.exists) throw new Error('ไม่พบโปรเจกต์');
          const data = snap.data();
          if ((data.ownerEmail || '').toLowerCase() !== (currentUserEmail || '').toLowerCase()) throw new Error('สิทธิ์เจ้าของโปรเจกต์ไม่ถูกต้อง');
          const roles = (data.coOwnerEmails || []).map(e => e.toLowerCase());
          const next = action === 'promote' ? [...new Set([...roles, target])] : roles.filter(e => e !== target);
          tx.update(ref, { coOwnerEmails: next });
        });
        showToast(action === 'promote' ? 'แต่งตั้งรองเจ้าของเรียบร้อยแล้ว' : 'ถอดถอนรองเจ้าของเรียบร้อยแล้ว', 'success');
      } catch (err) {
        console.error('Update project role error:', err);
        showToast('เปลี่ยนยศไม่สำเร็จ: ' + err.message, 'error');
      }
    }

    async function removeProjectMember(email, leaveSelf = false) {
      if (!firestoreDb || !activeProjectId || !currentUserEmail) return showToast('ต้องเชื่อมต่อ Cloud ก่อนจึงจัดการสมาชิกได้', 'error');
      const target = (email || '').trim().toLowerCase();
      const me = currentUserEmail.trim().toLowerCase();
      const myRole = getActiveProjectRole();
      const targetRole = getActiveProjectRole(target);
      if (target === (activeProjectMeta?.ownerEmail || '').toLowerCase()) return showToast('ไม่สามารถนำเจ้าของโปรเจกต์ออกได้', 'error');
      if (leaveSelf) {
        if (target !== me) return;
      } else {
        if (!['owner', 'co-owner'].includes(myRole)) return showToast('คุณไม่มีสิทธิ์เตะสมาชิก', 'error');
        if (myRole === 'co-owner' && targetRole !== 'member') return showToast('รองเจ้าของสามารถเตะได้เฉพาะสมาชิกทั่วไป', 'error');
        if (target === me) return showToast('ใช้ปุ่มออกจากโปรเจกต์เพื่อออกด้วยตัวเอง', 'info');
      }
      const confirmText = leaveSelf ? 'คุณต้องการออกจากโปรเจกต์นี้ใช่หรือไม่?' : `ต้องการนำ ${target} ออกจากโปรเจกต์ใช่หรือไม่?`;
      if (!confirm(confirmText)) return;
      try {
        const ref = firestoreDb.collection('shared_projects').doc(activeProjectId);
        await firestoreDb.runTransaction(async tx => {
          const snap = await tx.get(ref);
          if (!snap.exists) throw new Error('ไม่พบโปรเจกต์');
          const data = snap.data();
          const owner = (data.ownerEmail || '').toLowerCase();
          if (target === owner) throw new Error('ไม่สามารถนำเจ้าของโปรเจกต์ออกได้');
          const roles = (data.coOwnerEmails || []).map(e => e.toLowerCase());
          const actualMyRole = owner === me ? 'owner' : roles.includes(me) ? 'co-owner' : 'member';
          const actualTargetRole = owner === target ? 'owner' : roles.includes(target) ? 'co-owner' : 'member';
          if (leaveSelf && target !== me) throw new Error('คำขอออกจากโปรเจกต์ไม่ถูกต้อง');
          if (!leaveSelf && !['owner', 'co-owner'].includes(actualMyRole)) throw new Error('ไม่มีสิทธิ์จัดการสมาชิก');
          if (!leaveSelf && actualMyRole === 'co-owner' && actualTargetRole !== 'member') throw new Error('รองเจ้าของเตะได้เฉพาะสมาชิกทั่วไป');
          tx.update(ref, {
            members: firebase.firestore.FieldValue.arrayRemove(target),
            coOwnerEmails: firebase.firestore.FieldValue.arrayRemove(target),
            pendingEmails: firebase.firestore.FieldValue.arrayRemove(target)
          });
        });
        await firestoreDb.collection('shared_projects').doc(activeProjectId).collection('presence').doc(target).delete().catch(() => {});
        if (leaveSelf) {
          await switchToPrivateSpace();
          showToast('คุณออกจากโปรเจกต์แล้ว', 'success');
        } else {
          showToast(`นำ ${target} ออกจากโปรเจกต์แล้ว`, 'success');
        }
      } catch (err) {
        console.error('Remove project member error:', err);
        showToast('ดำเนินการไม่สำเร็จ: ' + err.message, 'error');
      }
    }

    function renderProjectMembersModalList() {
      const container = document.getElementById('active-project-members-detail-list');
      if (!container || !activeProjectMeta) return;

      const members = activeProjectMeta.members || [];
      const pending = activeProjectMeta.pendingEmails || [];
      const myRole = getActiveProjectRole();
      const invitePanel = document.getElementById('project-invite-panel');
      if (invitePanel) invitePanel.classList.toggle('hidden', !canManageProjectMembers());

      let html = members.map(email => {
        const role = getActiveProjectRole(email);
        const isMe = email.toLowerCase() === (currentUserEmail || '').toLowerCase();
        const isOwner = role === 'owner';
        const isCoOwner = role === 'co-owner';
        let roleLabel = isOwner ? '👑 เจ้าของโปรเจกต์' : isCoOwner ? '⭐ รองเจ้าของ' : '✅ สมาชิกทั่วไป';
        let controls = '';
        if (!isOwner && myRole === 'owner') {
          controls += isCoOwner
            ? `<button onclick="updateProjectMemberRole('${escapeHtml(email)}','demote')" class="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-[10px] font-bold">ถอดรองเจ้าของ</button>`
            : `<button onclick="updateProjectMemberRole('${escapeHtml(email)}','promote')" class="px-2 py-1 rounded-lg bg-violet-100 text-violet-800 text-[10px] font-bold">แต่งตั้งรองเจ้าของ</button>`;
        }
        if (!isOwner && !isMe && (myRole === 'owner' || (myRole === 'co-owner' && role === 'member'))) {
          controls += `<button onclick="removeProjectMember('${escapeHtml(email)}')" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">เตะออก</button>`;
        }
        if (isMe && !isOwner) {
          controls += `<button onclick="removeProjectMember('${escapeHtml(email)}',true)" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold">ออกจากโปรเจกต์</button>`;
        }
        return `<div class="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-[#E9F7EF] border border-[#A3D9B8]">
          <div class="min-w-0"><div class="font-bold text-xs text-[#2E7D52] break-all">👤 ${escapeHtml(email)} ${isMe ? '(คุณ)' : ''}</div><span class="inline-block mt-1 px-2 py-0.5 rounded-full bg-white text-[#2E7D52] text-[10px] font-bold">${roleLabel}</span></div>
          <div class="flex flex-wrap gap-1">${controls}</div>
        </div>`;
      }).join('');

      html += pending.map(email => `<div class="flex items-center justify-between p-2 rounded-xl bg-[#FFF7D6] border border-[#E5CE7B]"><span class="font-bold text-xs text-[#6E5D28]">📩 ${escapeHtml(email)}</span><span class="px-2 py-0.5 rounded-full bg-white text-[#8C6D1F] text-[10px] font-bold">⏳ รอตอบรับ</span></div>`).join('');
      container.innerHTML = html || '<p class="text-xs text-slate-400">ยังไม่มีสมาชิก</p>';
    }

    function renderWorkspaceSwitcher() {
      const container = document.getElementById('workspace-switcher-container');
      const privateBtn = document.getElementById('btn-switch-private');
      const projectsEl = document.getElementById('shared-projects-pills');
      const lockBadge = document.getElementById('current-space-lock-badge');
      const hubSection = document.getElementById('shared-project-hub-section');

      if (!container) return;
      if (!currentUserEmail) {
        container.classList.add('hidden');
        if (hubSection) hubSection.classList.add('hidden');
        return;
      }
      container.classList.remove('hidden');

      const isPrivate = activeSpaceType === 'private';

      if (privateBtn) {
        privateBtn.className = isPrivate
          ? 'w-full px-3 py-2 rounded-xl text-xs font-cute font-bold flex items-center justify-between gap-2 transition-all bg-[#A78BFA] text-white border-2 border-[#7C3AED] shadow-2xs'
          : 'w-full px-3 py-2 rounded-xl text-xs font-cute font-bold flex items-center justify-between gap-2 transition-all bg-white text-[#5B3E9E] border-2 border-[#D4C9FF] hover:bg-[#EDE9FE]';
      }

      if (lockBadge) {
        if (isPrivate) {
          lockBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3EFFF] border-2 border-[#A78BFA] text-xs font-bold text-[#5B3E9E] shadow-2xs';
          lockBadge.innerHTML = `<span>🔒 พื้นที่ส่วนตัว (Private)</span>`;
        } else {
          lockBadge.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E9F7EF] border-2 border-[#73C7A1] text-xs font-bold text-[#2E7D52] shadow-2xs';
          lockBadge.innerHTML = `<span>🌐 โปรเจกต์กลุ่ม: ${escapeHtml(activeProjectMeta?.name || '')}</span>`;
        }
      }

      if (projectsEl) {
        if (myJoinedProjects.length === 0) {
          projectsEl.innerHTML = `<span class="text-[11px] text-[#559676] italic py-1">ยังไม่มีโปรเจกต์กลุ่ม คลิก "+ สร้างโปรเจกต์ใหม่" เพื่อเริ่มต้น</span>`;
        } else {
          projectsEl.innerHTML = myJoinedProjects.map(proj => {
            const isActive = activeSpaceType === 'project' && activeProjectId === proj.id;
            const memberCount = (proj.members || []).length;
            const hasUnread = !!projectChatActivityNotices[proj.id] && !isActive;
            return `
              <button onclick="switchToSharedProject('${proj.id}')" class="relative px-3 py-1.5 rounded-xl text-xs font-cute font-bold flex items-center gap-1.5 transition-all ${isActive ? 'bg-[#4B9B76] text-white border-2 border-[#2E7D52] shadow-2xs' : 'bg-white text-[#2E7D52] border-2 border-[#A3D9B8] hover:bg-[#E9F7EF]'}">
                <span>🌐 ${escapeHtml(proj.name)}</span>
                <span class="px-1.5 py-0.2 rounded-full text-[10px] ${isActive ? 'bg-white/25 text-white' : 'bg-[#E9F7EF] text-[#2E7D52]'}">👥 ${memberCount}</span>
                ${hasUnread ? `<span class="w-2 h-2 rounded-full bg-[#FF4D8D]" title="มีข้อความใหม่ในกลุ่ม"></span>` : ''}
              </button>
            `;
          }).join('');
        }
      }

      if (hubSection) {
        if (!isPrivate && activeProjectMeta) {
          hubSection.classList.remove('hidden');
          document.getElementById('active-project-title').textContent = activeProjectMeta.name;
          document.getElementById('active-project-owner').textContent = `เจ้าของโปรเจกต์: ${activeProjectMeta.ownerEmail} • บทบาทของคุณ: ${{owner:'เจ้าของโปรเจกต์','co-owner':'รองเจ้าของ',member:'สมาชิกทั่วไป'}[getActiveProjectRole()]}`;
          const collapseBtn = document.getElementById('btn-collapse-active-project');
          if (collapseBtn) collapseBtn.classList.toggle('hidden', getActiveProjectRole() !== 'owner');
          renderActiveProjectPresenceList();
        } else {
          hubSection.classList.add('hidden');
        }
      }
    }

    function renderProjectChatMessages() {
      const box = document.getElementById('project-chat-messages');
      if (!box) return;
      if (!activeProjectChatMessages.length) { box.innerHTML = `<div class="h-full flex items-center justify-center text-[11px] text-[#8A9BB5] italic">ยังไม่มีข้อความสนทนา พิมพ์ทักทายสมาชิกในโปรเจกต์ได้เลย 💬</div>`; return; }
      const myEmail = (currentUserEmail || '').toLowerCase(), myRole = getActiveProjectRole();
      box.innerHTML = activeProjectChatMessages.map(msg => {
        const sender = (msg.senderEmail || '').toLowerCase(), isMe = sender === myEmail;
        const canDelete = isMe || ['owner', 'co-owner'].includes(myRole);
        const timeStr = msg.createdAt ? getThailandTimeShort(new Date(msg.createdAt)) : '';
        const id = escapeHtml(msg.id || '');
        const controls = `${isMe ? `<button onclick="editProjectChatMessage('${id}')" class="text-[10px] font-bold text-blue-600 hover:underline">แก้ไข</button>` : ''}${canDelete ? `<button onclick="deleteProjectChatMessage('${id}')" class="text-[10px] font-bold text-rose-600 hover:underline">ลบ</button>` : ''}`;
        return `<div class="flex flex-col ${isMe ? 'items-end' : 'items-start'}"><div class="text-[10px] font-bold text-[#6E88AD] mb-0.5 px-1 flex items-center gap-2"><span>${isMe ? 'ฉัน' : escapeHtml(msg.senderName || msg.senderEmail)} • ${timeStr}${msg.editedAt ? ' • แก้ไขแล้ว' : ''}</span><span class="flex gap-2">${controls}</span></div><div class="max-w-[85%] px-3 py-1.5 rounded-2xl text-xs leading-relaxed shadow-2xs whitespace-pre-wrap break-words ${isMe ? 'bg-[#8BB8F8] text-white rounded-br-xs' : 'bg-white border border-[#DCE7F7] text-[#465369] rounded-bl-xs'}">${escapeHtml(msg.text)}</div></div>`;
      }).join('');
      box.scrollTop = box.scrollHeight;
    }

    async function editProjectChatMessage(messageId) {
      if (!firestoreDb || !activeProjectId || !messageId) return;
      const msg = activeProjectChatMessages.find(m => m.id === messageId), me = (currentUserEmail || '').toLowerCase();
      if (!msg || (msg.senderEmail || '').toLowerCase() !== me) return showToast('แก้ไขได้เฉพาะข้อความของตัวเอง', 'error');
      const value = prompt('แก้ไขข้อความ', msg.text || ''); if (value === null) return;
      const cleaned = value.trim(); if (!cleaned) return showToast('ข้อความไม่สามารถเว้นว่างได้', 'error');
      try {
        const ref = firestoreDb.collection('shared_projects').doc(activeProjectId).collection('messages').doc(messageId);
        await firestoreDb.runTransaction(async tx => { const snap = await tx.get(ref); if (!snap.exists) throw new Error('ไม่พบข้อความ'); if ((snap.data().senderEmail || '').toLowerCase() !== me) throw new Error('แก้ไขได้เฉพาะข้อความของตัวเอง'); tx.update(ref, { text: cleaned, editedAt: Date.now() }); });
        showToast('แก้ไขข้อความเรียบร้อยแล้ว', 'success');
      } catch (err) { showToast('แก้ไขข้อความไม่สำเร็จ: ' + err.message, 'error'); }
    }

    async function deleteProjectChatMessage(messageId) {
      if (!firestoreDb || !activeProjectId || !messageId) return;
      const msg = activeProjectChatMessages.find(m => m.id === messageId); if (!msg) return;
      const me = (currentUserEmail || '').toLowerCase(), isMine = (msg.senderEmail || '').toLowerCase() === me;
      if (!isMine && !['owner', 'co-owner'].includes(getActiveProjectRole())) return showToast('เจ้าของหรือรองเจ้าของเท่านั้นที่ลบข้อความของสมาชิกคนอื่นได้', 'error');
      if (!confirm('ต้องการลบข้อความนี้ใช่หรือไม่?')) return;
      try {
        const ref = firestoreDb.collection('shared_projects').doc(activeProjectId).collection('messages').doc(messageId);
        const projectRef = firestoreDb.collection('shared_projects').doc(activeProjectId);
        await firestoreDb.runTransaction(async tx => {
          const projectSnap = await tx.get(projectRef);
          const snap = await tx.get(ref);
          if (!snap.exists) return;
          if (!projectSnap.exists) throw new Error('ไม่พบโปรเจกต์');
          const projectData = projectSnap.data(), owner = (projectData.ownerEmail || '').toLowerCase();
          const coOwners = (projectData.coOwnerEmails || []).map(e => (e || '').toLowerCase());
          const actualRole = owner === me ? 'owner' : coOwners.includes(me) ? 'co-owner' : 'member';
          const sender = (snap.data().senderEmail || '').toLowerCase();
          if (sender !== me && !['owner', 'co-owner'].includes(actualRole)) throw new Error('ไม่มีสิทธิ์ลบข้อความนี้');
          tx.delete(ref);
        });
        showToast('ลบข้อความเรียบร้อยแล้ว', 'success');
      } catch (err) { showToast('ลบข้อความไม่สำเร็จ: ' + err.message, 'error'); }
    }

    async function sendProjectChatMessage(event) {
      event.preventDefault();
      if (activeSpaceType !== 'project' || !activeProjectId || !currentUserEmail) return;
      const input = document.getElementById('input-project-chat');
      const text = input.value.trim();
      if (!text) return;

      input.value = '';
      isCurrentlyTypingInProject = false;
      updateMyProjectPresence(true, currentFocusAction, false);
      const myEmail = currentUserEmail.trim().toLowerCase();

      if (firestoreDb) {
        try {
          await firestoreDb.collection('shared_projects').doc(activeProjectId).collection('messages').add({
            senderEmail: myEmail,
            senderName: myEmail.split('@')[0],
            text,
            createdAt: Date.now()
          });
        } catch (err) {
          console.error('Send chat error:', err);
          showToast('ส่งข้อความไม่สำเร็จ: ' + err.message, 'error');
        }
      }
    }
