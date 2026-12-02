    // ==================== PROFILE & STICKY NOTES ====================
    function renderProfile() {
      const nameEl = document.getElementById('profile-display-name');
      const handleEl = document.getElementById('profile-display-handle');
      const bioEl = document.getElementById('profile-display-bio');
      const avatarContainer = document.getElementById('profile-avatar-container');

      if (nameEl) nameEl.textContent = state.profile.name;
      if (handleEl) handleEl.textContent = state.profile.handle;
      if (bioEl) bioEl.innerHTML = escapeHtml(state.profile.bio || '').replace(/\n/g, '<br/>');

      if (avatarContainer) {
        if (state.profile.avatarUrl) {
          avatarContainer.innerHTML = `<img src="${state.profile.avatarUrl}" alt="Profile Avatar" class="w-full h-full object-cover" />`;
        } else {
          avatarContainer.innerHTML = DEFAULT_BUNNY_SVG;
        }
      }
    }

    function openProfileModal() {
      tempAvatarDataUrl = state.profile.avatarUrl || '';
      document.getElementById('input-profile-name').value = state.profile.name;
      document.getElementById('input-profile-handle').value = state.profile.handle;
      document.getElementById('input-profile-bio').value = state.profile.bio;
      updateModalAvatarPreview();
      openModal('modal-profile');
    }

    function updateModalAvatarPreview() {
      const box = document.getElementById('modal-avatar-preview');
      if (tempAvatarDataUrl) {
        box.innerHTML = `<img src="${tempAvatarDataUrl}" class="w-full h-full object-cover" />`;
      } else {
        box.innerHTML = `<span class="text-2xl">🐰</span>`;
      }
    }

    function handleAvatarUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      readFileAsDataURL(file, (dataUrl) => {
        tempAvatarDataUrl = dataUrl;
        updateModalAvatarPreview();
      });
      event.target.value = '';
    }

    function resetProfileAvatar() {
      tempAvatarDataUrl = '';
      updateModalAvatarPreview();
    }

    function saveProfile() {
      const name = document.getElementById('input-profile-name').value.trim();
      const handle = document.getElementById('input-profile-handle').value.trim();
      const bio = document.getElementById('input-profile-bio').value.trim();
      if (!name) return showToast('กรุณากรอกชื่อสมุดบันทึก', 'error');

      state.profile = { name, handle, bio, avatarUrl: tempAvatarDataUrl };
      saveState();
      renderProfile();
      closeModal('modal-profile');
      showToast('บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว', 'success');
    }

    function saveStickyNote() {
      const val = document.getElementById('input-sticky-text').value.trim();
      const color = document.getElementById('input-sticky-color').value || 'yellow';
      const rotate = Number(document.getElementById('input-sticky-rotate').value) || 0;
      if (!val) return showToast('กรุณากรอกข้อความ', 'error');

      if (!Array.isArray(state.stickyNotes)) state.stickyNotes = [];

      if (editingStickyId) {
        const stk = state.stickyNotes.find(s => s.id === editingStickyId);
        if (stk) {
          stk.text = val;
          stk.color = color;
          stk.rotate = rotate;
        }
      } else {
        const offset = (state.stickyNotes.length % 6) * 24;
        const defaultX = Math.max(20, window.innerWidth - 210 - offset);
        const defaultY = Math.min(window.innerHeight - 170, 380 + offset);
        state.stickyNotes.push({
          id: 'stk-' + Date.now(),
          text: val,
          color,
          rotate,
          x: defaultX,
          y: defaultY
        });
      }

      saveState();
      renderStickyNotes();
      closeModal('modal-sticky');
      showToast('บันทึกโพสต์อิทเรียบร้อยแล้ว', 'success');
    }

    function openStickyModal(stickyId = null) {
      editingStickyId = stickyId;
      const delBtn = document.getElementById('btn-delete-sticky');

      if (stickyId) {
        const stk = (state.stickyNotes || []).find(s => s.id === stickyId);
        if (!stk) return;
        document.getElementById('modal-sticky-title').textContent = '✏️ แก้ไขโพสต์อิท';
        document.getElementById('input-sticky-text').value = stk.text;
        document.getElementById('input-sticky-color').value = stk.color || 'yellow';
        document.getElementById('input-sticky-rotate').value = String(stk.rotate ?? 2);
        delBtn.classList.remove('hidden');
      } else {
        document.getElementById('modal-sticky-title').textContent = '📌 เพิ่มโพสต์อิทใหม่';
        document.getElementById('input-sticky-text').value = '';
        document.getElementById('input-sticky-color').value = 'yellow';
        document.getElementById('input-sticky-rotate').value = '2';
        delBtn.classList.add('hidden');
      }
      openModal('modal-sticky');
    }

    function deleteCurrentSticky() {
      if (!editingStickyId) return;
      deleteStickyById(editingStickyId);
      closeModal('modal-sticky');
    }

    function deleteStickyById(id) {
      state.stickyNotes = (state.stickyNotes || []).filter(s => s.id !== id);
      saveState();
      renderStickyNotes();
      showToast('ลบโพสต์อิทแล้ว', 'info');
    }

    function resetStickyPositions() {
      if (!Array.isArray(state.stickyNotes)) return;
      state.stickyNotes.forEach((stk, idx) => {
        stk.x = Math.max(16, window.innerWidth - 195);
        stk.y = 430 + idx * 115;
      });
      saveState();
      renderStickyNotes();
      showToast('จัดเรียงโพสต์อิทเรียบร้อยแล้ว', 'info');
    }

    function renderStickyNotes() {
      const layer = document.getElementById('free-sticky-notes-layer');
      if (!layer) return;

      if (!Array.isArray(state.stickyNotes)) {
        state.stickyNotes = [];
      }

      const colorStyles = {
        yellow: 'bg-[#FFF7D6] border-[#E5CE7B] text-[#6E5D28]',
        pink: 'bg-[#FFE4EF] border-[#F2A6C4] text-[#8C3B5B]',
        blue: 'bg-[#E5F1FF] border-[#96BFF5] text-[#35527A]',
        mint: 'bg-[#E3F9EE] border-[#93D9B7] text-[#286947]',
        lavender: 'bg-[#EFEAFF] border-[#BEB0F5] text-[#523E8C]'
      };

      layer.innerHTML = state.stickyNotes.map((stk, idx) => {
        const styleCls = colorStyles[stk.color] || colorStyles.yellow;
        const posX = (typeof stk.x === 'number' && !isNaN(stk.x))
          ? Math.min(Math.max(8, stk.x), Math.max(8, window.innerWidth - 175))
          : Math.max(16, window.innerWidth - 195);
        const posY = (typeof stk.y === 'number' && !isNaN(stk.y))
          ? Math.min(Math.max(52, stk.y), Math.max(52, window.innerHeight - 140))
          : (430 + idx * 115);
        const rot = stk.rotate ?? 0;

        return `
          <div id="sticky-card-${stk.id}"
               style="left: ${posX}px; top: ${posY}px; transform: rotate(${rot}deg);"
               class="sticky-note group rounded-xl p-3 w-40 text-center cursor-grab ${styleCls}"
               title="ลากเพื่อย้ายตำแหน่ง">
            
            <div class="absolute -top-2.5 -right-2 hidden group-hover:flex items-center gap-1 z-20">
              <button type="button" onpointerdown="event.stopPropagation()" onclick="openStickyModal('${stk.id}')" class="w-5 h-5 rounded-full bg-white border border-[#6E94C7] text-[#3A5A8C] flex items-center justify-center shadow-xs hover:scale-110" title="แก้ไข">
                <i data-lucide="pencil" class="w-2.5 h-2.5"></i>
              </button>
              <button type="button" onpointerdown="event.stopPropagation()" onclick="deleteStickyById('${stk.id}')" class="w-5 h-5 rounded-full bg-rose-500 border border-white text-white flex items-center justify-center shadow-xs hover:scale-110" title="ลบ">
                <i data-lucide="x" class="w-2.5 h-2.5"></i>
              </button>
            </div>

            <p class="font-cute text-xs font-bold leading-snug whitespace-pre-line break-words pointer-events-none">${escapeHtml(stk.text)}</p>
          </div>
        `;
      }).join('');

      state.stickyNotes.forEach(stk => {
        const el = document.getElementById(`sticky-card-${stk.id}`);
        if (!el) return;

        let isDragging = false;
        let hasMoved = false;
        let startX = 0;
        let startY = 0;
        let origLeft = 0;
        let origTop = 0;

        el.addEventListener('pointerdown', (e) => {
          if (e.target.closest('button')) return;
          isDragging = true;
          hasMoved = false;
          startX = e.clientX;
          startY = e.clientY;
          origLeft = parseFloat(el.style.left) || 0;
          origTop = parseFloat(el.style.top) || 0;
          el.classList.add('dragging');
          el.setPointerCapture(e.pointerId);
        });

        el.addEventListener('pointermove', (e) => {
          if (!isDragging) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMoved = true;

          const newLeft = Math.min(Math.max(6, origLeft + dx), window.innerWidth - el.offsetWidth - 6);
          const newTop = Math.min(Math.max(48, origTop + dy), window.innerHeight - el.offsetHeight - 48);
          el.style.left = `${newLeft}px`;
          el.style.top = `${newTop}px`;
        });

        el.addEventListener('pointerup', (e) => {
          if (!isDragging) return;
          isDragging = false;
          el.classList.remove('dragging');
          try { el.releasePointerCapture(e.pointerId); } catch (_) {}

          if (hasMoved) {
            stk.x = parseFloat(el.style.left);
            stk.y = parseFloat(el.style.top);
            saveState();
          } else {
            openStickyModal(stk.id);
          }
        });
      });

      lucide.createIcons();
    }
