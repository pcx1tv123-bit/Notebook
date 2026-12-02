    // ==================== WINDOW CONTROLS & ZONE SWITCHING ====================
    function minimizeMainWindow() {
      document.getElementById('main-os-window').classList.add('hidden');
      document.getElementById('minimized-desktop-hint').classList.remove('hidden');
      showToast('ย่อหน้าต่างลงในทาสก์บาร์แล้ว', 'info');
    }

    function restoreMainWindow() {
      document.getElementById('main-os-window').classList.remove('hidden');
      document.getElementById('minimized-desktop-hint').classList.add('hidden');
    }

    function toggleFullWidthWindow() {
      const wrapper = document.getElementById('desktop-wrapper');
      wrapper.classList.toggle('max-w-[1440px]');
      wrapper.classList.toggle('max-w-full');
    }

    function toggleStartMenu() {
      document.getElementById('start-menu-popup').classList.toggle('hidden');
      lucide.createIcons();
    }

    function setZoneMode(mode) {
      state.zoneMode = mode;
      saveState();

      const leftCol = document.getElementById('zone-left-column');
      const notesZone = document.getElementById('zone-notes');
      const galleryZone = document.getElementById('zone-gallery');
      const watchlistZone = document.getElementById('zone-watchlist');
      const rightCol = document.getElementById('zone-right-column');
      const calZone = document.getElementById('zone-calendar');
      const schedZone = document.getElementById('zone-schedule');

      ['split', 'notes', 'gallery', 'watchlist', 'calendar', 'schedule'].forEach(m => {
        const btn = document.getElementById(`tab-zone-${m}`);
        if (!btn) return;
        if (m === mode) {
          btn.className = 'zone-btn px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border-2 border-[#6E94C7] bg-[#8BB8F8] text-white shadow-2xs flex items-center gap-1.5 transition-all';
        } else {
          btn.className = 'zone-btn px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border-2 border-[#DCE7F7] bg-white text-[#465369] hover:border-[#8BB8F8] flex items-center gap-1.5 transition-all';
        }
      });

      if (mode === 'split') {
        leftCol.classList.remove('hidden', 'lg:col-span-12');
        leftCol.classList.add('lg:col-span-6');
        notesZone.classList.remove('hidden');
        galleryZone.classList.remove('hidden');
        watchlistZone.classList.remove('hidden');

        rightCol.classList.remove('hidden', 'lg:col-span-12');
        rightCol.classList.add('lg:col-span-6');
        calZone.classList.remove('hidden');
        schedZone.classList.remove('hidden');
      } else if (mode === 'notes') {
        leftCol.classList.remove('hidden', 'lg:col-span-6');
        leftCol.classList.add('lg:col-span-12');
        notesZone.classList.remove('hidden');
        galleryZone.classList.add('hidden');
        watchlistZone.classList.add('hidden');
        rightCol.classList.add('hidden');
      } else if (mode === 'gallery') {
        leftCol.classList.remove('hidden', 'lg:col-span-6');
        leftCol.classList.add('lg:col-span-12');
        notesZone.classList.add('hidden');
        galleryZone.classList.remove('hidden');
        watchlistZone.classList.add('hidden');
        rightCol.classList.add('hidden');
      } else if (mode === 'watchlist') {
        leftCol.classList.remove('hidden', 'lg:col-span-6');
        leftCol.classList.add('lg:col-span-12');
        notesZone.classList.add('hidden');
        galleryZone.classList.add('hidden');
        watchlistZone.classList.remove('hidden');
        rightCol.classList.add('hidden');
      } else if (mode === 'calendar') {
        leftCol.classList.add('hidden');
        rightCol.classList.remove('hidden', 'lg:col-span-6');
        rightCol.classList.add('lg:col-span-12');
        calZone.classList.remove('hidden');
        schedZone.classList.add('hidden');
      } else if (mode === 'schedule') {
        leftCol.classList.add('hidden');
        rightCol.classList.remove('hidden', 'lg:col-span-6');
        rightCol.classList.add('lg:col-span-12');
        calZone.classList.add('hidden');
        schedZone.classList.remove('hidden');
      }
    }
