    // ==================== ZONE 1A: NOTES & KNOWLEDGE VAULT ====================
    function renderCategoryPills() {
      const bar = document.getElementById('category-pills-bar');
      const allBtn = `
        <button onclick="selectNoteCategory('all')" class="px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${state.selectedCategory === 'all' ? 'bg-[#5B8FD9] text-white' : 'bg-white text-[#5B8FD9] border border-[#DCE7F7]'}">
          ✨ ทั้งหมด (${state.notes.length})
        </button>
      `;

      const catBtns = Object.values(CATEGORIES).map(cat => {
        const count = state.notes.filter(n => n.category === cat.id).length;
        const active = state.selectedCategory === cat.id;
        return `
          <button onclick="selectNoteCategory('${cat.id}')" class="px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${active ? 'bg-[#5B8FD9] text-white' : 'bg-white text-[#465369] border border-[#DCE7F7] hover:border-[#8BB8F8]'}">
            ${cat.icon} ${cat.label} (${count})
          </button>
        `;
      }).join('');

      bar.innerHTML = allBtn + catBtns;
    }

    function selectNoteCategory(catId) {
      state.selectedCategory = (state.selectedCategory === catId && catId !== 'all') ? 'all' : catId;
      if (state.zoneMode !== 'split' && state.zoneMode !== 'notes') {
        setZoneMode('split');
      }
      renderCategoryPills();
      renderDesktopCategoryFolders();
      renderNotes();
    }

    function togglePinnedOnly() {
      state.pinnedOnly = !state.pinnedOnly;
      const btn = document.getElementById('btn-pin-filter');
      if (state.pinnedOnly) {
        btn.classList.add('bg-[#FFF7D6]', 'border-amber-400', 'text-amber-700');
      } else {
        btn.classList.remove('bg-[#FFF7D6]', 'border-amber-400', 'text-amber-700');
      }
      renderNotes();
    }

    function renderNotes() {
      const container = document.getElementById('notes-list-container');
      const search = (document.getElementById('notes-search').value || '').trim().toLowerCase();

      const filtered = state.notes
        .filter(note => {
          const matchCat = state.selectedCategory === 'all' || note.category === state.selectedCategory;
          const matchPin = !state.pinnedOnly || note.pinned;
          const matchSearch = !search ||
            note.title.toLowerCase().includes(search) ||
            (note.content && note.content.toLowerCase().includes(search)) ||
            (note.link && note.link.toLowerCase().includes(search));
          return matchCat && matchPin && matchSearch;
        })
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

      if (filtered.length === 0) {
        container.innerHTML = `
          <div class="border-2 border-dashed border-[#B8D2F8] bg-[#F6FAFF] rounded-2xl p-8 text-center">
            <p class="font-cute font-bold text-sm text-[#5B8FD9]">ไม่พบบันทึกในหมวดหมู่นี้</p>
            <p class="text-xs text-[#8A9BB5] mt-1">กดปุ่ม "สร้างโน้ตใหม่" ด้านบนเพื่อเริ่มต้น</p>
          </div>
        `;
        return;
      }

      container.innerHTML = filtered.map(note => {
        const cat = CATEGORIES[note.category] || CATEGORIES.dreams;
        const banner = LITLINK_BANNERS[cat.banner] || LITLINK_BANNERS.sky;
        const checklistTotal = (note.checklist || []).length;
        const checklistDone = (note.checklist || []).filter(c => c.done).length;
        const noteImages = note.images || [];
        const hasFirstImg = noteImages.length > 0;

        const rightBannerContent = hasFirstImg
          ? `<img src="${noteImages[0].dataUrl}" alt="Note Image" class="w-full h-full object-cover" />
             ${noteImages.length > 1 ? `<span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-bold">+${noteImages.length - 1}</span>` : ''}`
          : banner.svg;

        return `
          <div class="litlink-card group flex items-stretch min-h-[96px]">
            <div class="flex-1 p-3.5 flex flex-col justify-between min-w-0 bg-white">
              <div>
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0 cursor-pointer" onclick="openReadNoteModal('${note.id}')">
                    <span class="w-7 h-7 rounded-xl ${cat.badgeBg} text-white flex items-center justify-center shrink-0 text-sm shadow-2xs">
                      ${cat.icon}
                    </span>
                    <h3 class="font-cute font-bold text-sm sm:text-base text-[#465369] truncate group-hover:text-[#5B8FD9] transition-colors">
                      ${escapeHtml(note.title)}
                    </h3>
                  </div>

                  <button onclick="toggleNotePin('${note.id}')" class="p-1 rounded-lg hover:bg-amber-50 shrink-0" title="${note.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}">
                    <i data-lucide="pin" class="w-3.5 h-3.5 ${note.pinned ? 'text-amber-500 fill-amber-400' : 'text-slate-300'}"></i>
                  </button>
                </div>

                <p onclick="openReadNoteModal('${note.id}')" class="text-xs text-[#6C7D96] line-clamp-2 mt-1.5 leading-relaxed cursor-pointer">
                  ${escapeHtml(note.content || 'ไม่มีรายละเอียดเพิ่มเติม')}
                </p>
              </div>

              <div class="mt-2.5 pt-2 border-t border-[#F0F4FA] flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2 py-0.5 rounded-md bg-[#F2F7FF] text-[#5B8FD9] font-bold">
                    ${cat.label}
                  </span>
                  ${noteImages.length > 0 ? `
                    <span class="px-2 py-0.5 rounded-md bg-[#F3EFFF] text-[#6B54B8] font-bold">
                      🖼️ ${noteImages.length} รูป
                    </span>
                  ` : ''}
                  ${checklistTotal > 0 ? `
                    <span class="px-2 py-0.5 rounded-md bg-[#E9F7EF] text-[#2E7D52] font-bold">
                      ☑️ ${checklistDone}/${checklistTotal}
                    </span>
                  ` : ''}
                  ${note.link ? `
                    <a href="${escapeHtml(note.link)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-2 py-0.5 rounded-md bg-[#FFF0F6] text-[#C94A7C] font-bold hover:underline inline-flex items-center gap-0.5">
                      <i data-lucide="external-link" class="w-3 h-3"></i>
                      <span>ลิงก์</span>
                    </a>
                  ` : ''}
                </div>

                <div class="flex items-center gap-1">
                  <button onclick="openReadNoteModal('${note.id}')" class="px-2 py-0.5 rounded-lg bg-[#EBF4FF] hover:bg-[#DCEBFF] text-[#4A78BD] font-bold">
                    อ่านทั้งหมด
                  </button>
                  <button onclick="openNoteModal('${note.id}')" class="p-1 rounded-lg hover:bg-slate-100 text-[#6E88AD]" title="แก้ไข">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>
                  <button onclick="exportSingleNoteTxt('${note.id}')" class="p-1 rounded-lg hover:bg-blue-50 text-[#5B8FD9]" title="ส่งออก .txt">
                    <i data-lucide="download" class="w-3.5 h-3.5"></i>
                  </button>
                  <button onclick="deleteNote('${note.id}')" class="p-1 rounded-lg hover:bg-rose-50 text-slate-300 hover:text-rose-500" title="ลบ">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>
            </div>

            <div onclick="openReadNoteModal('${note.id}')" class="w-24 sm:w-32 shrink-0 bg-gradient-to-r ${banner.bg} relative overflow-hidden cursor-pointer">
              ${rightBannerContent}
            </div>
          </div>
        `;
      }).join('');

      lucide.createIcons();
    }

    function openNoteModal(noteId = null) {
      setProjectUserAction(noteId ? 'กำลังแก้ไขบันทึก' : 'กำลังเขียนบันทึกใหม่');
      editingNoteId = noteId;
      tempNoteImages = [];
      const checklistContainer = document.getElementById('note-checklist-inputs');
      checklistContainer.innerHTML = '';

      if (noteId) {
        const note = state.notes.find(n => n.id === noteId);
        if (!note) return;
        document.getElementById('modal-note-title').textContent = '✏️ แก้ไขบันทึก';
        document.getElementById('input-note-title').value = note.title;
        document.getElementById('input-note-category').value = note.category;
        document.getElementById('input-note-link').value = note.link || '';
        document.getElementById('input-note-content').value = note.content || '';
        document.getElementById('input-note-pinned').checked = !!note.pinned;
        tempNoteImages = JSON.parse(JSON.stringify(note.images || []));
        (note.checklist || []).forEach(item => addChecklistInputRow(item.text, item.done));
      } else {
        document.getElementById('modal-note-title').textContent = '📝 สร้างบันทึกใหม่';
        document.getElementById('input-note-title').value = '';
        document.getElementById('input-note-category').value = state.selectedCategory !== 'all' ? state.selectedCategory : 'dreams';
        document.getElementById('input-note-link').value = '';
        document.getElementById('input-note-content').value = '';
        document.getElementById('input-note-pinned').checked = false;
      }

      renderNoteModalImagesPreview();
      openModal('modal-note');
    }

    function handleNoteModalImageSelect(event) {
      const files = Array.from(event.target.files).filter(f => f.type.startsWith('image/'));
      if (files.length === 0) return;
      files.forEach(file => {
        readFileAsDataURL(file, (dataUrl) => {
          tempNoteImages.push({
            name: file.name || `NoteImg_${Date.now()}.png`,
            dataUrl
          });
          renderNoteModalImagesPreview();
        });
      });
      event.target.value = '';
    }

    function renderNoteModalImagesPreview() {
      const box = document.getElementById('note-modal-images-preview');
      if (tempNoteImages.length === 0) {
        box.innerHTML = `<p class="col-span-full text-[11px] text-[#8A9BB5]">ไม่มีรูปภาพแนบ</p>`;
        return;
      }
      box.innerHTML = tempNoteImages.map((img, idx) => `
        <div class="relative aspect-square rounded-lg overflow-hidden border border-[#A78BFA] bg-white">
          <img src="${img.dataUrl}" class="w-full h-full object-cover" />
          <button type="button" onclick="removeTempNoteImage(${idx})" class="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
            ✕
          </button>
        </div>
      `).join('');
    }

    function removeTempNoteImage(idx) {
      tempNoteImages.splice(idx, 1);
      renderNoteModalImagesPreview();
    }

    function addChecklistInputRow(text = '', done = false) {
      const container = document.getElementById('note-checklist-inputs');
      const row = document.createElement('div');
      row.className = 'flex items-center gap-1.5';
      row.innerHTML = `
        <input type="checkbox" class="chk-done rounded text-[#5B8FD9]" ${done ? 'checked' : ''} />
        <input type="text" value="${escapeHtml(text)}" placeholder="รายการ..." class="chk-text flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCE7F7] text-xs" />
        <button type="button" onclick="this.parentElement.remove()" class="text-slate-400 hover:text-rose-500 px-1">✕</button>
      `;
      container.appendChild(row);
    }

    function saveNote() {
      const title = document.getElementById('input-note-title').value.trim();
      const category = document.getElementById('input-note-category').value;
      const link = document.getElementById('input-note-link').value.trim();
      const content = document.getElementById('input-note-content').value;
      const pinned = document.getElementById('input-note-pinned').checked;

      if (!title) return showToast('กรุณากรอกหัวข้อบันทึก', 'error');

      const checklist = [];
      document.querySelectorAll('#note-checklist-inputs > div').forEach(row => {
        const txt = row.querySelector('.chk-text').value.trim();
        const isDone = row.querySelector('.chk-done').checked;
        if (txt) checklist.push({ text: txt, done: isDone });
      });

      if (editingNoteId) {
        const note = state.notes.find(n => n.id === editingNoteId);
        if (note) {
          note.title = title;
          note.category = category;
          note.link = link;
          note.content = content;
          note.pinned = pinned;
          note.images = tempNoteImages;
          note.checklist = checklist;
          note.updatedAt = `${getTodayISO()} (${getThailandTimeShort()})`;
        }
      } else {
        state.notes.unshift({
          id: 'note-' + Date.now(),
          title,
          category,
          link,
          content,
          pinned,
          images: tempNoteImages,
          checklist,
          updatedAt: `${getTodayISO()} (${getThailandTimeShort()})`
        });
      }

      saveState();
      renderCategoryPills();
      renderNotes();
      closeModal('modal-note');
      showToast('บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
    }

    function openReadNoteModal(noteId) {
      const note = state.notes.find(n => n.id === noteId);
      if (!note) return;
      const cat = CATEGORIES[note.category] || CATEGORIES.dreams;

      document.getElementById('read-note-category-badge').textContent = `${cat.icon} ${cat.label} • อัปเดต ${note.updatedAt}`;
      document.getElementById('read-note-export-btn').onclick = () => exportSingleNoteTxt(note.id);
      document.getElementById('read-note-edit-btn').onclick = () => {
        closeModal('modal-read-note');
        openNoteModal(note.id);
      };

      const imagesHtml = (note.images && note.images.length > 0) ? `
        <div class="bg-[#F6F2FF] p-3.5 rounded-2xl border-2 border-[#D4C9FF] space-y-2.5">
          <div class="flex items-center justify-between">
            <p class="font-cute font-bold text-xs text-[#5B3E9E]">🖼️ รูปภาพแนบ (${note.images.length} รูป)</p>
            <button onclick="downloadAllNoteImages('${note.id}')" class="px-2.5 py-1 rounded-lg bg-white border border-[#A78BFA] text-[#5B3E9E] text-[11px] font-bold hover:bg-purple-50">
              ⬇️ ดาวน์โหลดทั้งหมด
            </button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            ${note.images.map(img => `
              <div class="bg-white rounded-xl border border-[#D4C9FF] overflow-hidden flex flex-col">
                <img src="${img.dataUrl}" onclick="openLightboxBySrc('${img.dataUrl}', '${escapeHtml(img.name)}')" class="w-full h-28 object-cover cursor-pointer hover:opacity-90" />
                <button onclick="downloadImageToDevice('${img.dataUrl}', '${escapeHtml(img.name)}')" class="w-full py-1.5 bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#5B3E9E] text-[10px] font-bold flex items-center justify-center gap-1">
                  <i data-lucide="download" class="w-3 h-3"></i>
                  <span>ดาวน์โหลด</span>
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      const checklistHtml = (note.checklist && note.checklist.length > 0) ? `
        <div class="bg-[#F6FAFF] p-3.5 rounded-2xl border-2 border-[#DCE7F7] space-y-2">
          <p class="font-cute font-bold text-xs text-[#5B8FD9]">☑️ รายการย่อย (คลิกเพื่อทำเครื่องหมาย)</p>
          ${note.checklist.map((item, idx) => `
            <label onclick="toggleNoteChecklistItem('${note.id}', ${idx})" class="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-[#E6EFFB] cursor-pointer hover:border-[#8BB8F8]">
              <input type="checkbox" ${item.done ? 'checked' : ''} class="w-4 h-4 rounded text-[#5B8FD9] pointer-events-none" />
              <span class="text-xs sm:text-sm ${item.done ? 'line-through text-slate-400' : 'text-[#465369] font-medium'}">${escapeHtml(item.text)}</span>
            </label>
          `).join('')}
        </div>
      ` : '';

      document.getElementById('read-note-body').innerHTML = `
        <h2 class="font-cute font-bold text-xl text-[#3A5A8C]">${escapeHtml(note.title)}</h2>
        ${note.link ? `
          <a href="${escapeHtml(note.link)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF0F6] border border-[#F7C6D9] text-[#C94A7C] text-xs font-bold hover:underline">
            <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(note.link)}</span>
          </a>
        ` : ''}
        <div class="text-sm text-[#465369] leading-relaxed whitespace-pre-line bg-[#FFFDF8] p-4 rounded-2xl border border-[#DCE7F7]">
          ${escapeHtml(note.content || 'ไม่มีรายละเอียดเพิ่มเติม')}
        </div>
        ${imagesHtml}
        ${checklistHtml}
      `;

      openModal('modal-read-note');
      lucide.createIcons();
    }

    function downloadAllNoteImages(noteId) {
      const note = state.notes.find(n => n.id === noteId);
      if (!note || !note.images) return;
      note.images.forEach((img, i) => {
        setTimeout(() => downloadImageToDevice(img.dataUrl, img.name || `${note.title}_${i + 1}.png`), i * 250);
      });
    }

    function toggleNoteChecklistItem(noteId, index) {
      const note = state.notes.find(n => n.id === noteId);
      if (!note || !note.checklist[index]) return;
      note.checklist[index].done = !note.checklist[index].done;
      saveState();
      renderNotes();
      openReadNoteModal(noteId);
    }

    function toggleNotePin(noteId) {
      const note = state.notes.find(n => n.id === noteId);
      if (!note) return;
      note.pinned = !note.pinned;
      saveState();
      renderNotes();
      showToast(note.pinned ? 'ปักหมุดบันทึกไว้ด้านบนแล้ว' : 'ยกเลิกการปักหมุดแล้ว', 'info');
    }

    function deleteNote(noteId) {
      state.notes = state.notes.filter(n => n.id !== noteId);
      saveState();
      renderCategoryPills();
      renderNotes();
      showToast('ลบบันทึกแล้ว', 'info');
    }

    function exportSingleNoteTxt(noteId) {
      const note = state.notes.find(n => n.id === noteId);
      if (!note) return;
      const cat = CATEGORIES[note.category] || CATEGORIES.dreams;
      const chkText = (note.checklist || []).map(c => `${c.done ? '[x]' : '[ ]'} ${c.text}`).join('\n');
      const fullText = [
        `========================================`,
        `หัวข้อ: ${note.title}`,
        `หมวดหมู่: ${cat.label}`,
        `อัปเดตล่าสุด: ${note.updatedAt}`,
        note.link ? `ลิงก์อ้างอิง: ${note.link}` : '',
        `========================================`,
        ``,
        note.content || '',
        chkText ? `\n--- รายการย่อย ---\n${chkText}` : ''
      ].filter(Boolean).join('\n');

      downloadTextFile(`${note.title.replace(/[^a-zA-Z0-9ก-๙_-]/g, '_')}.txt`, fullText);
      showToast('ส่งออกไฟล์บันทึก (.txt) เรียบร้อยแล้ว', 'success');
    }
