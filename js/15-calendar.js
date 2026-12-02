    // ==================== ZONE 2A: WRITABLE CALENDAR + DAY PHOTO ====================
    function renderCalendar() {
      const year = state.calYear;
      const month = state.calMonth;
      document.getElementById('calendar-month-label').textContent = `${THAI_MONTHS[month]} ${year + 543}`;

      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const grid = document.getElementById('calendar-days-grid');

      let html = '';
      for (let i = 0; i < firstDay; i++) {
        html += `<div class="h-12 sm:h-14 rounded-xl bg-[#FFF9FB]/60"></div>`;
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isSelected = state.selectedDate === iso;
        const isToday = TODAY_ISO === iso;
        const memo = state.dayMemos[iso];
        const hasMemo = memo && ((memo.text && memo.text.trim().length > 0) || memo.photoUrl);
        const dayTasks = state.tasks.filter(t => t.date === iso);

        html += `
          <button onclick="selectCalendarDate('${iso}')" class="cal-day h-12 sm:h-14 rounded-xl p-1 flex flex-col justify-between items-center border-2 text-xs relative ${
            isSelected
              ? 'bg-[#FFE3EE] border-[#E57FA6] text-[#9E476B] font-extrabold shadow-2xs'
              : isToday
              ? 'bg-[#EBF4FF] border-[#8BB8F8] text-[#3A5A8C] font-bold'
              : 'bg-white border-transparent hover:border-[#FAD8E6] text-[#465369]'
          }">
            <div class="w-full flex items-center justify-between px-0.5">
              <span class="text-[11px] sm:text-xs">${d}</span>
              ${memo && memo.mood ? `<span class="text-[11px]">${MOOD_EMOJIS[memo.mood] || ''}</span>` : ''}
            </div>
            <div class="flex items-center gap-1">
              ${hasMemo ? `<span class="w-2 h-2 rounded-full bg-[#FF7AA8]" title="มีบันทึกประจำวัน"></span>` : ''}
              ${memo && memo.photoUrl ? `<span class="w-2 h-2 rounded-full bg-[#A78BFA]" title="มีรูปภาพแนบ"></span>` : ''}
              ${dayTasks.length > 0 ? `<span class="px-1 rounded bg-[#73C7A1] text-white text-[9px] font-bold leading-tight">${dayTasks.length}</span>` : ''}
            </div>
          </button>
        `;
      }

      grid.innerHTML = html;
    }

    function changeMonth(delta) {
      state.calMonth += delta;
      if (state.calMonth > 11) {
        state.calMonth = 0;
        state.calYear++;
      } else if (state.calMonth < 0) {
        state.calMonth = 11;
        state.calYear--;
      }
      renderCalendar();
    }

    function jumpToTodayCalendar() {
      const todayThaiParts = getThailandDateParts();
      state.calYear = parseInt(todayThaiParts.year, 10);
      state.calMonth = parseInt(todayThaiParts.month, 10) - 1;
      selectCalendarDate(getTodayISO());
    }

    function selectCalendarDate(iso) {
      state.selectedDate = iso;
      saveState();
      renderCalendar();
      loadSelectedDayMemo();
      renderSchedule();
    }

    function loadSelectedDayMemo() {
      const iso = state.selectedDate;
      const [y, m, d] = iso.split('-').map(Number);
      document.getElementById('selected-date-badge').textContent = `📅 ${d} ${THAI_MONTHS[m - 1]} ${y + 543}`;

      const memo = state.dayMemos[iso] || { text: '', mood: '', photoUrl: '' };
      document.getElementById('day-memo-textarea').value = memo.text || '';

      document.querySelectorAll('.mood-btn').forEach(btn => {
        if (btn.dataset.mood === memo.mood) {
          btn.classList.add('bg-[#FFE3EE]', 'border-[#E57FA6]', 'scale-110');
        } else {
          btn.classList.remove('bg-[#FFE3EE]', 'border-[#E57FA6]', 'scale-110');
        }
      });

      const photoBox = document.getElementById('day-photo-box');
      const photoImg = document.getElementById('day-photo-preview');
      if (memo.photoUrl) {
        photoImg.src = memo.photoUrl;
        photoBox.classList.remove('hidden');
      } else {
        photoImg.src = '';
        photoBox.classList.add('hidden');
      }
    }

    function autoSaveDayMemo() {
      setProjectUserAction('กำลังเขียนบันทึกในปฏิทิน');
      const text = document.getElementById('day-memo-textarea').value;
      const existing = state.dayMemos[state.selectedDate] || {};
      state.dayMemos[state.selectedDate] = { ...existing, text };
      saveState();
      renderCalendar();
      const statusEl = document.getElementById('day-memo-status');
      statusEl.textContent = `บันทึกอัตโนมัติแล้ว (${getThailandTimeShort()})`;
    }

    function handleDayPhotoUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      readFileAsDataURL(file, (dataUrl) => {
        const existing = state.dayMemos[state.selectedDate] || {};
        state.dayMemos[state.selectedDate] = { ...existing, photoUrl: dataUrl };
        saveState();
        loadSelectedDayMemo();
        renderCalendar();
        showToast('แนบรูปภาพประจำวันเรียบร้อยแล้ว', 'success');
      });
      event.target.value = '';
    }

    function downloadDayPhoto() {
      const memo = state.dayMemos[state.selectedDate];
      if (memo && memo.photoUrl) {
        downloadImageToDevice(memo.photoUrl, `HaruMemo_${state.selectedDate}.png`);
      }
    }

    function removeDayPhoto() {
      const existing = state.dayMemos[state.selectedDate] || {};
      delete existing.photoUrl;
      state.dayMemos[state.selectedDate] = existing;
      saveState();
      loadSelectedDayMemo();
      renderCalendar();
      showToast('ลบรูปภาพประจำวันแล้ว', 'info');
    }

    function setDayMood(mood) {
      const existing = state.dayMemos[state.selectedDate] || {};
      const nextMood = existing.mood === mood ? '' : mood;
      state.dayMemos[state.selectedDate] = { ...existing, mood: nextMood };
      saveState();
      loadSelectedDayMemo();
      renderCalendar();
    }

    function clearDayMemo() {
      delete state.dayMemos[state.selectedDate];
      saveState();
      loadSelectedDayMemo();
      renderCalendar();
      showToast('ล้างบันทึกของวันที่เลือกแล้ว', 'info');
    }
