    // ==================== BACKUP / EXPORT / MODAL HELPERS ====================
    function exportBackupJson() {
      downloadTextFile(`HaruMemo_Backup_${getTodayISO()}.json`, JSON.stringify(state, null, 2), 'application/json');
      showToast('ดาวน์โหลดไฟล์สำรอง (.json) เรียบร้อยแล้ว', 'success');
    }

    function exportAllNotesTxt() {
      const allTxt = state.notes.map(n => `=== ${n.title} (${n.updatedAt}) ===\n${n.content || ''}\n`).join('\n\n');
      downloadTextFile(`HaruMemo_AllNotes_${getTodayISO()}.txt`, allTxt || 'ไม่มีบันทึก');
      showToast('ส่งออกโน้ตทั้งหมด (.txt) เรียบร้อยแล้ว', 'success');
    }

    function importBackupJson(event) {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = JSON.parse(e.target.result);
          state = { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...imported };
          saveState();
          renderAll();
          closeModal('modal-backup');
          showToast('กู้คืนข้อมูลจากไฟล์สำรองเรียบร้อยแล้ว', 'success');
        } catch (err) {
          showToast('รูปแบบไฟล์สำรองไม่ถูกต้อง', 'error');
        }
      };
      reader.readAsText(file);
    }

    function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    function openModal(id) {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove('hidden');
        el.classList.add('flex');
        lucide.createIcons();
      }
    }

    function closeModal(id) {
      const el = document.getElementById(id);
      if (el) {
        el.classList.add('hidden');
        el.classList.remove('flex');
      }
      if (['modal-note', 'modal-media', 'modal-task'].includes(id)) {
        setProjectUserAction('กำลังดูหน้าโปรเจกต์');
      }
    }

    function showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      const toast = document.createElement('div');
      const styles = {
        success: 'bg-[#E9F7EF] border-[#73C7A1] text-[#2E7D52]',
        error: 'bg-[#FFF0F6] border-[#F9B8D0] text-[#9E476B]',
        info: 'bg-[#EBF4FF] border-[#8BB8F8] text-[#3A5A8C]'
      };
      toast.className = `pointer-events-auto px-4 py-2.5 rounded-2xl border-2 shadow-md font-cute font-bold text-xs flex items-center gap-2 transition-all ${styles[type] || styles.info}`;
      toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-6px)';
        setTimeout(() => toast.remove(), 250);
      }, 2800);
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }
  
