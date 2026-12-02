    // ==================== DESKTOP FOLDERS, STATS & IMAGE GALLERY ====================
    function renderDesktopCategoryFolders() {
      const container = document.getElementById('desktop-category-folders');
      if (!container) return;

      const folderStyles = {
        sky: 'bg-[#DCEBFF] border-[#6E94C7]',
        pink: 'bg-[#FFD6E6] border-[#E57FA6]',
        yellow: 'bg-[#FFF1C2] border-[#D4A024]',
        mint: 'bg-[#CFF5E3] border-[#4B9B76]'
      };

      const noteFoldersHtml = Object.values(CATEGORIES).map(cat => {
        const count = state.notes.filter(n => n.category === cat.id).length;
        const active = state.selectedCategory === cat.id;
        return `
          <button onclick="selectNoteCategory('${cat.id}')" class="group flex flex-col items-center gap-1 p-1.5 rounded-2xl transition-all ${active ? 'ring-2 ring-[#5B8FD9] bg-white/85 scale-105' : 'hover:scale-105'}" title="หมวดหมู่ ${cat.label}">
            <div class="relative w-14 h-12 rounded-xl border-2 ${folderStyles[cat.color] || folderStyles.sky} flex items-center justify-center text-xl shadow-xs">
              <span>${cat.icon}</span>
              <span class="absolute -bottom-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-white border border-[#6E94C7] text-[10px] font-extrabold text-[#3A5A8C] flex items-center justify-center">
                ${count}
              </span>
            </div>
            <span class="px-2 py-0.5 rounded-full bg-white/90 border border-[#DCE7F7] font-cute font-bold text-[11px] text-[#3A5A8C] shadow-2xs">
              ${cat.short}
            </span>
          </button>
        `;
      }).join('');

      const mediaCount = (state.mediaList || []).length;
      const watchlistActive = state.zoneMode === 'watchlist';
      const watchlistFolderHtml = `
        <button onclick="restoreMainWindow(); setZoneMode('watchlist');" class="group flex flex-col items-center gap-1 p-1.5 rounded-2xl transition-all ${watchlistActive ? 'ring-2 ring-[#D97706] bg-white/85 scale-105' : 'hover:scale-105'}" title="รายการหนัง & อนิเมะ">
          <div class="relative w-14 h-12 rounded-xl border-2 bg-[#FFE7C7] border-[#E08A3C] flex items-center justify-center text-xl shadow-xs">
            <span>🎬</span>
            <span class="absolute -bottom-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-white border border-[#E08A3C] text-[10px] font-extrabold text-[#9C6B14] flex items-center justify-center">
              ${mediaCount}
            </span>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-white/90 border border-[#F5D68E] font-cute font-bold text-[11px] text-[#9C6B14] shadow-2xs">
            Watchlist
          </span>
        </button>
      `;

      container.innerHTML = noteFoldersHtml + watchlistFolderHtml;
    }

    function updateStats() {
      const allPending = (state.tasks || []).filter(t => !t.done).length;
      const elBadge = document.getElementById('taskbar-pending-badge');
      if (elBadge) elBadge.textContent = allPending;
    }

    function readFileAsDataURL(file, callback) {
      const reader = new FileReader();
      reader.onload = (e) => callback(e.target.result);
      reader.readAsDataURL(file);
    }

    function handleGalleryUpload(event) {
      const files = Array.from(event.target.files).filter(f => f.type.startsWith('image/'));
      if (files.length === 0) return;
      addFilesToGallery(files);
      event.target.value = '';
    }

    function handleGalleryDragOver(event) {
      event.preventDefault();
      document.getElementById('gallery-dropzone')?.classList.add('dropzone-active');
    }

    function handleGalleryDragLeave(event) {
      event.preventDefault();
      document.getElementById('gallery-dropzone')?.classList.remove('dropzone-active');
    }

    function handleGalleryDrop(event) {
      event.preventDefault();
      document.getElementById('gallery-dropzone')?.classList.remove('dropzone-active');
      const files = Array.from(event.dataTransfer.files).filter(f => f.type.startsWith('image/'));
      if (files.length > 0) addFilesToGallery(files);
    }

    function addFilesToGallery(files) {
      let processed = 0;
      files.forEach(file => {
        readFileAsDataURL(file, (dataUrl) => {
          state.gallery.unshift({
            id: 'img-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            name: file.name || `Image_${Date.now()}.png`,
            dataUrl,
            uploadedAt: `${getTodayISO()} (${getThailandTimeShort()})`
          });
          processed++;
          if (processed === files.length) {
            saveState();
            renderGallery();
            showToast(`อัปโหลด ${files.length} รูปภาพเรียบร้อยแล้ว`, 'success');
          }
        });
      });
    }

    function renderGallery() {
      const grid = document.getElementById('gallery-grid-container');
      if (!grid) return;

      if (!state.gallery || state.gallery.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full border-2 border-dashed border-[#D4C9FF] bg-white/80 rounded-xl p-6 text-center">
            <p class="font-cute font-bold text-xs text-[#6B54B8]">ยังไม่มีรูปภาพในคลัง</p>
            <p class="text-[11px] text-[#8A9BB5] mt-1">อัปโหลดหรือลากไฟล์รูปภาพมาวางเพื่อจัดเก็บ</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = state.gallery.map(img => `
        <div class="group bg-white rounded-xl border-2 border-[#E5DFFF] hover:border-[#A78BFA] overflow-hidden shadow-2xs flex flex-col transition-all">
          <div class="relative aspect-[4/3] bg-[#F6F2FF] overflow-hidden cursor-pointer" onclick="openLightboxBySrc('${img.dataUrl}', '${escapeHtml(img.name)}')">
            <img src="${img.dataUrl}" alt="${escapeHtml(img.name)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <div class="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors flex items-center justify-center">
              <span class="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded-full bg-white/90 text-[#5B3E9E] text-[10px] font-bold shadow-xs">
                🔍 ขยายรูปภาพ
              </span>
            </div>
          </div>
          <div class="p-2 flex items-center justify-between gap-1 bg-white">
            <span class="text-[10px] font-bold text-[#465369] truncate" title="${escapeHtml(img.name)}">${escapeHtml(img.name)}</span>
            <div class="flex items-center gap-0.5 shrink-0">
              <button onclick="downloadImageToDevice('${img.dataUrl}', '${escapeHtml(img.name)}')" class="p-1 rounded-md bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#5B3E9E]" title="ดาวน์โหลดรูปภาพ">
                <i data-lucide="download" class="w-3 h-3"></i>
              </button>
              <button onclick="deleteGalleryImage('${img.id}')" class="p-1 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-500" title="ลบรูปภาพ">
                <i data-lucide="trash-2" class="w-3 h-3"></i>
              </button>
            </div>
          </div>
        </div>
      `).join('');

      lucide.createIcons();
    }

    function openLightboxBySrc(src, title = 'แสดงภาพขนาดเต็ม') {
      document.getElementById('lightbox-img').src = src;
      document.getElementById('lightbox-title').textContent = `🖼️ ${title}`;
      document.getElementById('lightbox-download-btn').onclick = () => downloadImageToDevice(src, title.endsWith('.png') || title.endsWith('.jpg') ? title : `${title}.png`);
      openModal('modal-lightbox');
    }

    function downloadImageToDevice(dataUrl, filename = 'HaruMemo_Image.png') {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`กำลังดาวน์โหลด "${filename}"`, 'success');
    }

    function deleteGalleryImage(id) {
      state.gallery = state.gallery.filter(img => img.id !== id);
      saveState();
      renderGallery();
      showToast('ลบรูปภาพแล้ว', 'info');
    }

    function downloadAllGalleryImages() {
      if (state.gallery.length === 0) {
        return showToast('ไม่มีรูปภาพในคลังให้ดาวน์โหลด', 'info');
      }
      state.gallery.forEach((img, idx) => {
        setTimeout(() => {
          downloadImageToDevice(img.dataUrl, img.name || `Image_${idx + 1}.png`);
        }, idx * 250);
      });
    }
