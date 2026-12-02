    const DB_NAME = 'HaruMemoLinkDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'workspace';
    const FALLBACK_LS_KEY = 'haru_memo_gallery_fallback_v2';
    const AUTH_SESSION_KEY = 'haru_memo_active_email_v1';
    const SAVED_ACCOUNTS_KEY = 'haru_memo_saved_accounts_v1';
    const DEVICE_TOKEN_KEY = 'haru_memo_trusted_device_id_v1';
    const CLOUD_CONFIG_KEY = 'haru_memo_cloud_config_v1';

    // อีเมลผู้ดูแลระบบที่ได้รับสิทธิ์มองเห็นและตั้งค่า Cloud เท่านั้น
    const ADMIN_CLOUD_EMAIL = 'pcx1tv123@gmail.com';

    // ค่าเริ่มต้น Firebase Project สำหรับเชื่อมต่ออัตโนมัติ
    const DEFAULT_FIREBASE_CONFIG = {
      apiKey: "AIzaSyAKWMlNF4Q1xsdo_XN1bJUCC_olFD7SlY0",
      authDomain: "notebook-65c7c.firebaseapp.com",
      projectId: "notebook-65c7c",
      storageBucket: "notebook-65c7c.firebasestorage.app",
      messagingSenderId: "96302691658",
      appId: "1:96302691658:web:57e70bea0f5097581cfdb3",
      measurementId: "G-5W67T60P0V"
    };

    const CATEGORIES = {
      dreams: { id: 'dreams', label: 'ไอเดีย & แรงบันดาลใจ', short: 'Ideas', icon: '☁️', color: 'sky', badgeBg: 'bg-[#8BB8F8]', banner: 'sky' },
      diary: { id: 'diary', label: 'บันทึกทั่วไป', short: 'Diary', icon: '🌸', color: 'pink', badgeBg: 'bg-[#F9B8D0]', banner: 'sakura' },
      vault: { id: 'vault', label: 'ข้อมูลสำคัญ & ลิงก์', short: 'Vault', icon: '🔐', color: 'yellow', badgeBg: 'bg-[#F3C853]', banner: 'starlight' },
      study: { id: 'study', label: 'การเรียน & การทำงาน', short: 'Work', icon: '🌿', color: 'mint', badgeBg: 'bg-[#73C7A1]', banner: 'mint' }
    };

    const MEDIA_CATEGORIES = {
      anime: { id: 'anime', label: 'อนิเมะ', icon: '🌸', badgeBg: 'bg-[#F9B8D0]', banner: 'sakura' },
      movie: { id: 'movie', label: 'ภาพยนตร์', icon: '🍿', badgeBg: 'bg-[#F6C453]', banner: 'starlight' },
      series: { id: 'series', label: 'ซีรีส์', icon: '📺', badgeBg: 'bg-[#8BB8F8]', banner: 'sky' },
      cartoon: { id: 'cartoon', label: 'การ์ตูน / อื่นๆ', icon: '🧸', badgeBg: 'bg-[#A78BFA]', banner: 'lavender' }
    };

    const LITLINK_BANNERS = {
      sky: {
        bg: 'from-[#CFE4FF] via-[#DCEBFF] to-[#B7D6FF]',
        svg: `<svg viewBox="0 0 220 90" class="w-full h-full object-cover">
          <circle cx="175" cy="24" r="14" fill="#FFF7D6" opacity="0.9"/>
          <path d="M110 75 Q125 50 145 62 Q165 42 188 58 Q208 52 220 68 L220 90 L110 90 Z" fill="#FFFFFF" opacity="0.85"/>
          <text x="148" y="40" font-size="12" fill="#5B8FD9" opacity="0.85">✦ ☁️ ✦</text>
          <circle cx="152" cy="65" r="13" fill="#FFFFFF" stroke="#6E94C7" stroke-width="2"/>
          <circle cx="148" cy="64" r="1.8" fill="#465369"/><circle cx="156" cy="64" r="1.8" fill="#465369"/>
          <path d="M150 68 Q152 70 154 68" stroke="#465369" stroke-width="1.5" fill="none"/>
        </svg>`
      },
      sakura: {
        bg: 'from-[#FFD6E6] via-[#FFE4EF] to-[#FFC2DA]',
        svg: `<svg viewBox="0 0 220 90" class="w-full h-full object-cover">
          <circle cx="180" cy="28" r="18" fill="#FFFDF8" opacity="0.55"/>
          <path d="M120 90 Q145 55 175 68 Q195 50 220 65 L220 90 Z" fill="#FFFDF8" opacity="0.8"/>
          <text x="130" y="34" font-size="13" fill="#E57FA6">🌸 ♡ ✿</text>
          <rect x="142" y="48" width="28" height="20" rx="5" fill="#FFFFFF" stroke="#E57FA6" stroke-width="2"/>
          <path d="M142 50 L156 60 L170 50" fill="none" stroke="#E57FA6" stroke-width="2"/>
        </svg>`
      },
      starlight: {
        bg: 'from-[#FFF1C2] via-[#FFF6D6] to-[#FFE596]',
        svg: `<svg viewBox="0 0 220 90" class="w-full h-full object-cover">
          <circle cx="170" cy="45" r="24" fill="#FFFFFF" opacity="0.5"/>
          <text x="132" y="32" font-size="14" fill="#D4A024">⭐ ✨ 🌙</text>
          <path d="M158 28 L162 38 L173 38 L164 45 L167 55 L158 49 L149 55 L152 45 L143 38 L154 38 Z" fill="#FFFDF8" stroke="#D4A024" stroke-width="2"/>
          <path d="M115 90 Q150 65 185 75 Q205 68 220 76 L220 90 Z" fill="#FFFFFF" opacity="0.85"/>
        </svg>`
      },
      mint: {
        bg: 'from-[#CFF5E3] via-[#DFF9EC] to-[#B7ECD3]',
        svg: `<svg viewBox="0 0 220 90" class="w-full h-full object-cover">
          <circle cx="178" cy="26" r="16" fill="#FFF7D6" opacity="0.8"/>
          <path d="M155 72 L155 46" stroke="#4B9B76" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M155 54 Q140 44 143 34 Q154 36 155 54 Z" fill="#FFFFFF" stroke="#4B9B76" stroke-width="2"/>
          <path d="M155 49 Q170 39 167 29 Q156 31 155 49 Z" fill="#FFFFFF" stroke="#4B9B76" stroke-width="2"/>
          <text x="128" y="32" font-size="12" fill="#4B9B76">🌿 ✦ 🍀</text>
          <path d="M115 90 Q155 68 220 74 L220 90 Z" fill="#FFFFFF" opacity="0.8"/>
        </svg>`
      },
      lavender: {
        bg: 'from-[#E5DFFF] via-[#EFEBFF] to-[#D4C9FF]',
        svg: `<svg viewBox="0 0 220 90" class="w-full h-full object-cover">
          <circle cx="165" cy="42" r="22" fill="#FFFFFF" opacity="0.55"/>
          <text x="130" y="34" font-size="13" fill="#7D68C9">🔮 ✨ 💜</text>
          <path d="M162 24 C152 28 150 42 158 50 C166 58 178 55 182 47 C172 49 164 41 165 31 C165 28 164 25 162 24 Z" fill="#FFF7D6" stroke="#7D68C9" stroke-width="2"/>
          <path d="M120 90 Q160 66 220 75 L220 90 Z" fill="#FFFFFF" opacity="0.8"/>
        </svg>`
      }
    };

    const DEFAULT_BUNNY_SVG = `
      <svg viewBox="0 0 100 100" class="w-16 h-16 sm:w-20 sm:h-20">
        <ellipse cx="35" cy="24" rx="8" ry="18" fill="#FFFFFF" stroke="#6E94C7" stroke-width="3"/>
        <ellipse cx="35" cy="25" rx="4" ry="11" fill="#FFD1E3"/>
        <ellipse cx="65" cy="24" rx="8" ry="18" fill="#FFFFFF" stroke="#6E94C7" stroke-width="3"/>
        <ellipse cx="65" cy="25" rx="4" ry="11" fill="#FFD1E3"/>
        <circle cx="50" cy="54" r="27" fill="#FFFFFF" stroke="#6E94C7" stroke-width="3"/>
        <path d="M64 31 L74 26 L71 36 Z" fill="#F9B8D0" stroke="#6E94C7" stroke-width="2"/>
        <path d="M64 31 L56 23 L57 34 Z" fill="#F9B8D0" stroke="#6E94C7" stroke-width="2"/>
        <circle cx="64" cy="31" r="3" fill="#FFF7D6" stroke="#6E94C7" stroke-width="1.5"/>
        <circle cx="40" cy="53" r="3.2" fill="#465369"/>
        <circle cx="39" cy="52" r="1" fill="#FFFFFF"/>
        <circle cx="60" cy="53" r="3.2" fill="#465369"/>
        <circle cx="59" cy="52" r="1" fill="#FFFFFF"/>
        <ellipse cx="34" cy="59" rx="4.5" ry="2.5" fill="#FFB8D1" opacity="0.75"/>
        <ellipse cx="66" cy="59" rx="4.5" ry="2.5" fill="#FFB8D1" opacity="0.75"/>
        <path d="M46 59 Q50 63 54 59" fill="none" stroke="#465369" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="33" y="69" width="34" height="22" rx="4" fill="#FFF7D6" stroke="#6E94C7" stroke-width="2.5"/>
        <line x1="40" y1="75" x2="60" y2="75" stroke="#8BB8F8" stroke-width="2" stroke-linecap="round"/>
        <line x1="40" y1="81" x2="54" y2="81" stroke="#F9B8D0" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `;

    const THAI_MONTHS = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];

    const MOOD_EMOJIS = {
      happy: '😊',
      focused: '🔥',
      chill: '🌿',
      sleepy: '😴'
    };
