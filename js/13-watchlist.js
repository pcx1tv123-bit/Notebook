    // ==================== ZONE 1C: MOVIE & ANIME WATCHLIST VAULT ====================
    function renderMediaCategoryPills() {
      const bar = document.getElementById('media-category-pills');
      if (!bar) return;
      const list = state.mediaList || [];
      const allBtn = `
        <button onclick="selectMediaCategory('all')" class="px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${state.selectedMediaCategory === 'all' ? 'bg-[#D97706] text-white' : 'bg-white text-[#9C6B14] border border-[#F5D68E]'}">
          🎬 ทั้งหมด (${list.length})
        </button>
      `;

      const catBtns = Object.values(MEDIA_CATEGORIES).map(cat => {
        const count = list.filter(m => m.category === cat.id).length;
        const active = state.selectedMediaCategory === cat.id;
        return `
          <button onclick="selectMediaCategory('${cat.id}')" class="px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${active ? 'bg-[#D97706] text-white' : 'bg-white text-[#465369] border border-[#F5D68E] hover:border-[#D49B27]'}">
            ${cat.icon} ${cat.label} (${count})
          </button>
        `;
      }).join('');

      bar.innerHTML = allBtn + catBtns;
    }

    function selectMediaCategory(catId) {
      state.selectedMediaCategory = (state.selectedMediaCategory === catId && catId !== 'all') ? 'all' : catId;
      renderMediaCategoryPills();
      renderMediaList();
    }

    function renderMediaList() {
      const container = document.getElementById('media-list-container');
      if (!container) return;
      const search = (document.getElementById('media-search').value || '').trim().toLowerCase();
      const statusFilter = document.getElementById('media-status-filter').value;
      const list = state.mediaList || [];

      const filtered = list.filter(item => {
        const matchCat = state.selectedMediaCategory === 'all' || item.category === state.selectedMediaCategory;
        const matchStatus = statusFilter === 'all' || item.status === statusFilter;
        const matchSearch = !search ||
          item.title.toLowerCase().includes(search) ||
          (item.note && item.note.toLowerCase().includes(search)) ||
          (item.episode && item.episode.toLowerCase().includes(search));
        return matchCat && matchStatus && matchSearch;
      });

      if (filtered.length === 0) {
        container.innerHTML = `
          <div class="border-2 border-dashed border-[#F5D68E] bg-white/80 rounded-2xl p-6 text-center">
            <p class="font-cute font-bold text-xs sm:text-sm text-[#9C6B14]">ยังไม่มีรายการในหมวดหมู่นี้</p>
            <p class="text-[11px] text-[#B88428] mt-1">กดปุ่ม "เพิ่มรายการ" เพื่อบันทึกรายชื่อหนังหรืออนิเมะ</p>
          </div>
        `;
        return;
      }

      const statusBadges = {
        watching: { label: '▶️ กำลังรับชม', cls: 'bg-sky-50 text-sky-600 border-sky-200' },
        plan: { label: '📌 รอดู', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
        completed: { label: '✅ รับชมจบแล้ว', cls: 'bg-emerald-50 text-emerald-600 border-emerald-200' }
      };

      container.innerHTML = filtered.map(item => {
        const cat = MEDIA_CATEGORIES[item.category] || MEDIA_CATEGORIES.anime;
        const st = statusBadges[item.status] || statusBadges.plan;
        const banner = LITLINK_BANNERS[cat.banner] || LITLINK_BANNERS.sakura;
        const stars = '⭐'.repeat(Number(item.rating) || 3);

        const rightBanner = item.coverUrl
          ? `<img src="${item.coverUrl}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover" />`
          : banner.svg;

        return `
          <div class="litlink-card group flex items-stretch min-h-[96px]">
            <div class="flex-1 p-3.5 flex flex-col justify-between min-w-0 bg-white">
              <div>
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-7 h-7 rounded-xl ${cat.badgeBg} text-white flex items-center justify-center shrink-0 text-sm shadow-2xs">
                      ${cat.icon}
                    </span>
                    <h3 class="font-cute font-bold text-sm text-[#465369] truncate group-hover:text-[#D97706] transition-colors" title="${escapeHtml(item.title)}">
                      ${escapeHtml(item.title)}
                    </h3>
                  </div>
                  <span class="text-[10px] shrink-0" title="คะแนน">${stars}</span>
                </div>

                <div class="flex items-center gap-1.5 flex-wrap mt-1.5">
                  <span class="px-2 py-0.5 rounded-md bg-[#FFF9EB] text-[#9C6B14] border border-[#F5D68E] text-[10px] font-bold">
                    ${cat.icon} ${cat.label}
                  </span>
                  <button onclick="cycleMediaStatus('${item.id}')" class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.cls} hover:opacity-80" title="เปลี่ยนสถานะ">
                    ${st.label}
                  </button>
                  ${item.episode ? `
                    <span class="px-2 py-0.5 rounded-md bg-[#F3EFFF] text-[#6B54B8] text-[10px] font-bold">
                      🎞️ ${escapeHtml(item.episode)}
                    </span>
                  ` : ''}
                </div>

                ${item.note ? `<p class="text-xs text-[#6C7D96] line-clamp-1 mt-1.5">${escapeHtml(item.note)}</p>` : ''}
              </div>

              <div class="mt-2.5 pt-2 border-t border-[#F8F3E6] flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div class="flex items-center gap-1.5">
                  ${item.link ? `
                    <a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-[#F6C453] hover:bg-[#EEB63B] text-white font-bold inline-flex items-center gap-1 shadow-2xs">
                      <i data-lucide="play" class="w-3 h-3 fill-white"></i>
                      <span>เปิดลิงก์</span>
                    </a>
                    <button onclick="copyMediaLink('${escapeHtml(item.link)}')" class="px-2 py-1 rounded-lg bg-[#FFF9EB] hover:bg-amber-100 text-[#9C6B14] border border-[#F5D68E] font-bold" title="คัดลอกลิงก์">
                      คัดลอกลิงก์
                    </button>
                  ` : `<span class="text-[10px] text-slate-400 italic">ไม่มีลิงก์แนบ</span>`}
                </div>

                <div class="flex items-center gap-1">
                  <button onclick="openMediaModal('${item.id}')" class="p-1 rounded-lg hover:bg-amber-50 text-[#9C6B14]" title="แก้ไข">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                  </button>
                  <button onclick="deleteMediaItem('${item.id}')" class="p-1 rounded-lg hover:bg-rose-50 text-slate-300 hover:text-rose-500" title="ลบ">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>
            </div>

            <div onclick="${item.coverUrl ? `openLightboxBySrc('${item.coverUrl}', '${escapeHtml(item.title)}')` : `openMediaModal('${item.id}')`}" class="w-24 sm:w-28 shrink-0 bg-gradient-to-r ${banner.bg} relative overflow-hidden cursor-pointer">
              ${rightBanner}
            </div>
          </div>
        `;
      }).join('');

      lucide.createIcons();
    }

    function openMediaModal(mediaId = null) {
      setProjectUserAction(mediaId ? 'กำลังแก้ไขรายการหนัง/อนิเมะ' : 'กำลังเพิ่มรายการหนัง/อนิเมะ');
      editingMediaId = mediaId;
      tempMediaCoverUrl = '';
      if (mediaId) {
        const item = (state.mediaList || []).find(m => m.id === mediaId);
        if (!item) return;
        document.getElementById('modal-media-title').textContent = '✏️ แก้ไขรายการหนัง / อนิเมะ';
        document.getElementById('input-media-title').value = item.title;
        document.getElementById('input-media-category').value = item.category;
        document.getElementById('input-media-status').value = item.status;
        document.getElementById('input-media-link').value = item.link || '';
        document.getElementById('input-media-episode').value = item.episode || '';
        document.getElementById('input-media-rating').value = item.rating || 3;
        document.getElementById('input-media-note').value = item.note || '';
        tempMediaCoverUrl = item.coverUrl || '';
      } else {
        document.getElementById('modal-media-title').textContent = '🎬 เพิ่มรายการหนัง / อนิเมะ';
        document.getElementById('input-media-title').value = '';
        document.getElementById('input-media-category').value = state.selectedMediaCategory !== 'all' ? state.selectedMediaCategory : 'anime';
        document.getElementById('input-media-status').value = 'watching';
        document.getElementById('input-media-link').value = '';
        document.getElementById('input-media-episode').value = '';
        document.getElementById('input-media-rating').value = 5;
        document.getElementById('input-media-note').value = '';
      }
      updateMediaCoverPreview();
      openModal('modal-media');
    }

    function handleMediaCoverUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      readFileAsDataURL(file, (dataUrl) => {
        tempMediaCoverUrl = dataUrl;
        updateMediaCoverPreview();
      });
      event.target.value = '';
    }

    function clearTempMediaCover() {
      tempMediaCoverUrl = '';
      updateMediaCoverPreview();
    }

    function updateMediaCoverPreview() {
      const box = document.getElementById('media-cover-preview');
      if (!box) return;
      if (tempMediaCoverUrl) {
        box.innerHTML = `<img src="${tempMediaCoverUrl}" class="w-full h-full object-cover" />`;
      } else {
        box.innerHTML = `🎬`;
      }
    }

    function saveMediaItem() {
      const title = document.getElementById('input-media-title').value.trim();
      const category = document.getElementById('input-media-category').value;
      const status = document.getElementById('input-media-status').value;
      const link = document.getElementById('input-media-link').value.trim();
      const episode = document.getElementById('input-media-episode').value.trim();
      const rating = Number(document.getElementById('input-media-rating').value) || 3;
      const note = document.getElementById('input-media-note').value.trim();

      if (!title) return showToast('กรุณากรอกชื่อเรื่อง', 'error');
      if (!state.mediaList) state.mediaList = [];

      if (editingMediaId) {
        const item = state.mediaList.find(m => m.id === editingMediaId);
        if (item) {
          Object.assign(item, {
            title, category, status, link, episode, rating, note,
            coverUrl: tempMediaCoverUrl,
            updatedAt: `${getTodayISO()} (${getThailandTimeShort()})`
          });
        }
      } else {
        state.mediaList.unshift({
          id: 'med-' + Date.now(),
          title,
          category,
          status,
          link,
          episode,
          rating,
          note,
          coverUrl: tempMediaCoverUrl,
          updatedAt: `${getTodayISO()} (${getThailandTimeShort()})`
        });
      }

      saveState();
      renderDesktopCategoryFolders();
      renderMediaCategoryPills();
      renderMediaList();
      closeModal('modal-media');
      showToast(`บันทึกรายการ "${title}" เรียบร้อยแล้ว`, 'success');
    }

    function cycleMediaStatus(mediaId) {
      const item = (state.mediaList || []).find(m => m.id === mediaId);
      if (!item) return;
      const order = ['watching', 'completed', 'plan'];
      const nextIdx = (order.indexOf(item.status) + 1) % order.length;
      item.status = order[nextIdx];
      saveState();
      renderMediaList();
      showToast('อัปเดตสถานะแล้ว', 'info');
    }

    function copyMediaLink(link) {
      const tempInput = document.createElement('input');
      tempInput.value = link;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
      showToast('คัดลอกลิงก์แล้ว', 'success');
    }

    function deleteMediaItem(mediaId) {
      state.mediaList = (state.mediaList || []).filter(m => m.id !== mediaId);
      saveState();
      renderDesktopCategoryFolders();
      renderMediaCategoryPills();
      renderMediaList();
      showToast('ลบรายการแล้ว', 'info');
    }
