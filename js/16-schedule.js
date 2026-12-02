    // ==================== ZONE 2B: SCHEDULE & TASK PLANNER ====================
    function setScheduleFilter(filter) {
      state.scheduleFilter = filter;
      const btnSel = document.getElementById('sched-filter-selected');
      const btnAll = document.getElementById('sched-filter-all');

      if (filter === 'selected') {
        btnSel.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-[#73C7A1] text-white';
        btnAll.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F3FBF7] text-[#2E7D52] border border-[#B7ECD3]';
      } else {
        btnAll.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-[#73C7A1] text-white';
        btnSel.className = 'px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F3FBF7] text-[#2E7D52] border border-[#B7ECD3]';
      }
      renderSchedule();
    }

    function renderSchedule() {
      const container = document.getElementById('schedule-list-container');
      const items = state.tasks
        .filter(t => state.scheduleFilter === 'all' || t.date === state.selectedDate)
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

      const doneCount = items.filter(t => t.done).length;
      const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
      document.getElementById('schedule-progress-text').textContent = `สำเร็จ ${doneCount} / ${items.length} งาน (${pct}%)`;
      document.getElementById('schedule-progress-bar').style.width = `${pct}%`;

      if (items.length === 0) {
        container.innerHTML = `
          <div class="border-2 border-dashed border-[#B7ECD3] bg-white rounded-2xl p-6 text-center">
            <p class="font-cute font-bold text-xs sm:text-sm text-[#2E7D52]">ยังไม่มีรายการตารางงานในช่วงนี้</p>
            <p class="text-[11px] text-[#6E88AD] mt-1">กดปุ่ม "เพิ่มตารางงาน" เพื่อวางแผนกิจกรรมของคุณ</p>
          </div>
        `;
        return;
      }

      const periodBadges = {
        morning: { label: '🌅 เช้า', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
        afternoon: { label: '☀️ บ่าย', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
        evening: { label: '🌙 เย็น/ค่ำ', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' }
      };

      const priorityBadges = {
        high: { label: '🔥 สำคัญมาก', cls: 'bg-rose-50 text-rose-600' },
        normal: { label: '✨ ปกติ', cls: 'bg-emerald-50 text-emerald-600' },
        chill: { label: '🌿 ทั่วไป', cls: 'bg-slate-100 text-slate-600' }
      };

      const thaiNowStr = getTodayISO();
      const thaiNowMinutes = getThailandCurrentMinutes();

      container.innerHTML = items.map(task => {
        const p = periodBadges[task.period] || periodBadges.morning;
        const prio = priorityBadges[task.priority] || priorityBadges.normal;

        let isHappeningNow = false;
        if (!task.done && task.date === thaiNowStr && task.startTime && task.endTime) {
          const [sh, sm] = task.startTime.split(':').map(Number);
          const [eh, em] = task.endTime.split(':').map(Number);
          const startMin = sh * 60 + sm;
          const endMin = eh * 60 + em;
          if (thaiNowMinutes >= startMin && thaiNowMinutes <= endMin) {
            isHappeningNow = true;
          }
        }

        return `
          <div class="bg-white rounded-2xl border-2 ${isHappeningNow ? 'border-[#5B8FD9] ring-2 ring-[#8BB8F8]/40' : task.done ? 'border-[#D5F0E2] opacity-75' : 'border-[#B7ECD3]'} p-3 flex items-start justify-between gap-2.5 shadow-2xs transition-all">
            <div class="flex items-start gap-2.5 min-w-0">
              <button onclick="toggleTaskDone('${task.id}')" class="mt-0.5 w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                task.done ? 'bg-[#73C7A1] border-[#4B9B76] text-white' : 'bg-white border-[#73C7A1] hover:bg-[#E9F7EF]'
              }">
                ${task.done ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
              </button>

              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${isHappeningNow ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#5B8FD9] text-white animate-pulse">● กำลังดำเนินการ</span>` : ''}
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.cls}">${p.label}</span>
                  <span class="text-xs font-extrabold text-[#2E7D52]">${task.startTime} - ${task.endTime} น.</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${prio.cls}">${prio.label}</span>
                </div>
                <p class="font-bold text-xs sm:text-sm text-[#465369] mt-1 ${task.done ? 'line-through text-slate-400' : ''}">
                  ${escapeHtml(task.title)}
                </p>
                ${task.note ? `<p class="text-[11px] text-[#6E88AD] mt-0.5">📍 ${escapeHtml(task.note)}</p>` : ''}
                ${state.scheduleFilter === 'all' ? `<p class="text-[10px] text-[#4B9B76] font-bold mt-0.5">📅 ${task.date}</p>` : ''}
              </div>
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <button onclick="openTaskModal(null, '${task.id}')" class="p-1 rounded-lg hover:bg-emerald-50 text-[#4B9B76]" title="แก้ไข">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button onclick="deleteTask('${task.id}')" class="p-1 rounded-lg hover:bg-rose-50 text-slate-300 hover:text-rose-500" title="ลบ">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');

      lucide.createIcons();
    }

    function openTaskModal(defaultDate = null, taskId = null) {
      setProjectUserAction(taskId ? 'กำลังแก้ไขตารางงาน' : 'กำลังเพิ่มตารางงาน');
      editingTaskId = taskId;
      if (taskId) {
        const t = state.tasks.find(item => item.id === taskId);
        if (!t) return;
        document.getElementById('modal-task-title').textContent = '✏️ แก้ไขตารางงาน';
        document.getElementById('input-task-title').value = t.title;
        document.getElementById('input-task-date').value = t.date;
        document.getElementById('input-task-priority').value = t.priority;
        document.getElementById('input-task-period').value = t.period;
        document.getElementById('input-task-start').value = t.startTime;
        document.getElementById('input-task-end').value = t.endTime;
        document.getElementById('input-task-note').value = t.note || '';
      } else {
        document.getElementById('modal-task-title').textContent = '⏰ เพิ่มตารางงาน';
        document.getElementById('input-task-title').value = '';
        document.getElementById('input-task-date').value = defaultDate || state.selectedDate || TODAY_ISO;
        document.getElementById('input-task-priority').value = 'normal';
        document.getElementById('input-task-period').value = 'morning';
        document.getElementById('input-task-start').value = '09:00';
        document.getElementById('input-task-end').value = '10:30';
        document.getElementById('input-task-note').value = '';
      }
      openModal('modal-task');
    }

    function saveTask() {
      const title = document.getElementById('input-task-title').value.trim();
      const date = document.getElementById('input-task-date').value || state.selectedDate;
      const priority = document.getElementById('input-task-priority').value;
      const period = document.getElementById('input-task-period').value;
      const startTime = document.getElementById('input-task-start').value || '09:00';
      const endTime = document.getElementById('input-task-end').value || '10:00';
      const note = document.getElementById('input-task-note').value.trim();

      if (!title) return showToast('กรุณากรอกชื่องานหรือกิจกรรม', 'error');

      if (editingTaskId) {
        const t = state.tasks.find(item => item.id === editingTaskId);
        if (t) Object.assign(t, { title, date, priority, period, startTime, endTime, note });
      } else {
        state.tasks.push({
          id: 'task-' + Date.now(),
          date,
          period,
          startTime,
          endTime,
          title,
          priority,
          done: false,
          note
        });
      }

      state.selectedDate = date;
      saveState();
      renderCalendar();
      loadSelectedDayMemo();
      renderSchedule();
      closeModal('modal-task');
      showToast('บันทึกตารางงานเรียบร้อยแล้ว', 'success');
    }

    function toggleTaskDone(taskId) {
      const t = state.tasks.find(item => item.id === taskId);
      if (!t) return;
      t.done = !t.done;
      saveState();
      renderSchedule();
    }

    function deleteTask(taskId) {
      state.tasks = state.tasks.filter(item => item.id !== taskId);
      saveState();
      renderCalendar();
      renderSchedule();
      showToast('ลบตารางงานแล้ว', 'info');
    }
