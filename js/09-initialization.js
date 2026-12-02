    // ==================== INITIALIZATION ====================
    window.onload = async function () {
      await loadStateFromDB();
      updateAccountUI();
      initCloudSyncIfConfigured();
      updateClock();
      setInterval(updateClock, 1000);
      setZoneMode(state.zoneMode || 'split');
      renderAll();

      if (!currentUserEmail) {
        showLoginScreen();
      } else {
        hideLoginScreen();
      }
      lucide.createIcons();

      // จัดการสถานะออนไลน์ในโปรเจกต์เมื่อปิดแท็บหรือสลับหน้าต่างเบราว์เซอร์
      window.addEventListener('beforeunload', () => {
        if (activeSpaceType === 'project' && activeProjectId) {
          updateMyProjectPresence(false, '', false);
        }
      });
      document.addEventListener('visibilitychange', () => {
        if (activeSpaceType === 'project' && activeProjectId) {
          if (document.hidden) {
            updateMyProjectPresence(false, '', false);
          } else {
            updateMyProjectPresence(true, currentFocusAction, isCurrentlyTypingInProject);
          }
        }
      });
    };

    function updateClock() {
      const now = new Date();
      const timeFull = getThailandTimeFull(now);
      const shortDate = getThailandShortThaiDate(now);
      const fullThaiDate = getThailandFullThaiDate(now);

      const taskbarTimeEl = document.getElementById('taskbar-time');
      const taskbarDateEl = document.getElementById('taskbar-date');
      const headerTimeEl = document.getElementById('header-thai-time');
      const headerDateEl = document.getElementById('header-thai-date');
      const schedBadgeEl = document.getElementById('schedule-thai-clock-badge');
      const loginClockEl = document.getElementById('login-screen-clock');

      if (taskbarTimeEl) taskbarTimeEl.textContent = timeFull;
      if (taskbarDateEl) taskbarDateEl.textContent = shortDate;
      if (headerTimeEl) headerTimeEl.textContent = timeFull;
      if (headerDateEl) headerDateEl.textContent = fullThaiDate;
      if (schedBadgeEl) schedBadgeEl.textContent = `🇹🇭 ${timeFull}`;
      if (loginClockEl) loginClockEl.textContent = timeFull;
    }

    function renderAll() {
      renderProfile();
      renderStickyNotes();
      renderDesktopCategoryFolders();
      renderCategoryPills();
      renderNotes();
      renderGallery();
      renderMediaCategoryPills();
      renderMediaList();
      renderCalendar();
      loadSelectedDayMemo();
      renderSchedule();
      updateStats();
      lucide.createIcons();
    }
