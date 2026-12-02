    // ==================== THAILAND TIMEZONE HELPERS (Asia/Bangkok, UTC+7) ====================
    function getThailandDateParts(date = new Date()) {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Bangkok',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
      const parts = {};
      formatter.formatToParts(date).forEach(p => {
        parts[p.type] = p.value;
      });
      if (parts.hour === '24') parts.hour = '00';
      return parts;
    }

    function getTodayISO() {
      const p = getThailandDateParts();
      return `${p.year}-${p.month}-${p.day}`;
    }

    function getThailandTimeShort(date = new Date()) {
      const p = getThailandDateParts(date);
      return `${p.hour}:${p.minute} น.`;
    }

    function getThailandTimeFull(date = new Date()) {
      const p = getThailandDateParts(date);
      return `${p.hour}:${p.minute}:${p.second} น.`;
    }

    function getThailandFullThaiDate(date = new Date()) {
      return new Intl.DateTimeFormat('th-TH', {
        timeZone: 'Asia/Bangkok',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(date);
    }

    function getThailandShortThaiDate(date = new Date()) {
      return new Intl.DateTimeFormat('th-TH', {
        timeZone: 'Asia/Bangkok',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }).format(date);
    }

    function getThailandCurrentMinutes() {
      const p = getThailandDateParts();
      return parseInt(p.hour, 10) * 60 + parseInt(p.minute, 10);
    }

    const TODAY_ISO = getTodayISO();

    const DEFAULT_STATE = {
      zoneMode: 'split',
      selectedCategory: 'all',
      selectedMediaCategory: 'all',
      pinnedOnly: false,
      calYear: new Date().getFullYear(),
      calMonth: new Date().getMonth(),
      selectedDate: TODAY_ISO,
      scheduleFilter: 'selected',
      stickyNotes: [],
      profile: {
        name: 'HARU MEMO & GALLERY',
        handle: '@harumemo • สมุดบันทึก คลังรูปภาพ ปฏิทิน และตารางงานประจำวัน',
        bio: 'จัดระเบียบโน้ต คลังรูปภาพ รายการหนังเรื่องโปรด ปฏิทิน และตารางงานของคุณ ✨',
        avatarUrl: ''
      },
      gallery: [],
      mediaList: [],
      notes: [
        {
          id: 'note-1',
          title: 'สมุดโน้ตบันทึกเริ่มต้น',
          category: 'dreams',
          content: 'พื้นที่สำหรับจดบันทึกข้อความ ไอเดียสำคัญ หรือแนบรูปภาพอ้างอิงของคุณ ✨',
          link: '',
          pinned: true,
          updatedAt: TODAY_ISO,
          images: [],
          checklist: []
        }
      ],
      dayMemos: {},
      tasks: []
    };

    let state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    let currentUserEmail = null;
    let activeSpaceType = 'private'; // 'private' | 'project'
    let activeProjectId = null;
    let activeProjectMeta = null;

    let dbInstance = null;
    let firestoreDb = null;
    let cloudUnsubscribe = null;
    let chatUnsubscribe = null;
    let presenceUnsubscribe = null;
    let myProjectsUnsubscribe = null;
    let invitesUnsubscribe = null;
    let isApplyingCloudSnapshot = false;

    let myJoinedProjects = [];
    let cloudIncomingInvites = [];
    let activeProjectChatMessages = [];
    let activeProjectPresenceMap = {};
    let projectChatActivityNotices = {};
    let projectActivityListeners = {};
    let presenceHeartbeatTimer = null;
    let typingClearTimer = null;
    let isCurrentlyTypingInProject = false;
    let currentFocusAction = 'กำลังดูหน้าโปรเจกต์';

    let editingNoteId = null;
    let editingTaskId = null;
    let editingMediaId = null;
    let editingStickyId = null;
    let tempNoteImages = [];
    let tempAvatarDataUrl = '';
    let tempMediaCoverUrl = '';
