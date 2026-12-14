// Auto-extracted pure Three.js 3D Q-Character Engine from 3d_q.html
import * as THREE from 'three'
import { jellyPose, JELLY_DURATION } from './jelly'
import { applyAnimeStyle, candyHairHex, candyHex, createAnimeKit, mergeRigMeshes, normalizeConfig } from './qCharAnime.js'

    // 1. 角色預設陣容：林館長 + 15 位具不同身高體型的展館遊客
    // =========================================================================
    const DEFAULT_PRESETS = [
      {
        id: 'curator', name: '林館長', role: '館長', bodyType: 'tall',
        skinColor: '#f7d3b4', eyeStyle: 'cool', mouthStyle: 'smile', blush: false, freckles: false, mustache: true,
        hairStyle: 'parted', hairColor: '#3b322d', hatStyle: 'curator_cap', hatColor: '#1b365d', glasses: 'round',
        outfitStyle: 'aquarium_curator', shirtColor: '#152e54', pantsColor: '#0f203d', accentColor: '#f5c542', shoeColor: '#1c1917',
        accessory: 'lanyard', prop: 'clipboard'
      },
      {
        id: 'visitor_01', name: '攝影旅人・阿凱', role: '遊客 01', bodyType: 'standard',
        skinColor: '#f2c6a0', eyeStyle: 'sparkle', mouthStyle: 'open', blush: true, freckles: true, mustache: false,
        hairStyle: 'short', hairColor: '#2c221e', hatStyle: 'baseball', hatColor: '#d97706', glasses: 'none',
        outfitStyle: 'trench', shirtColor: '#c27835', pantsColor: '#334155', accentColor: '#fef3c7', shoeColor: '#78350f',
        accessory: 'camera', prop: 'none'
      },
      {
        id: 'visitor_02', name: '文青畫家・小茉', role: '遊客 02', bodyType: 'standard',
        skinColor: '#fde2ce', eyeStyle: 'sparkle', mouthStyle: 'smile', blush: true, freckles: false, mustache: false,
        hairStyle: 'bob', hairColor: '#4a2c2a', hatStyle: 'beret', hatColor: '#be123c', glasses: 'round',
        outfitStyle: 'dress', shirtColor: '#fff1f2', pantsColor: '#9f1239', accentColor: '#fb7185', shoeColor: '#57534e',
        accessory: 'scarf', prop: 'guidebook'
      },
      {
        id: 'visitor_03', name: '元氣學生・晴晴', role: '遊客 03', bodyType: 'child',
        skinColor: '#fbd8bc', eyeStyle: 'happy', mouthStyle: 'cat', blush: true, freckles: true, mustache: false,
        hairStyle: 'bun', hairColor: '#3b2417', hatStyle: 'whale_hood', hatColor: '#0284c7', glasses: 'none',
        outfitStyle: 'beach_dress', shirtColor: '#38bdf8', pantsColor: '#0284c7', accentColor: '#fde047', shoeColor: '#0369a1',
        accessory: 'backpack', prop: 'whale_plush'
      },
      {
        id: 'visitor_04', name: '登山客・大樹', role: '遊客 04', bodyType: 'chubby',
        skinColor: '#dfb089', eyeStyle: 'dot', mouthStyle: 'smile', blush: false, freckles: false, mustache: false,
        hairStyle: 'short', hairColor: '#27272a', hatStyle: 'bucket', hatColor: '#3f6212', glasses: 'none',
        outfitStyle: 'hoodie', shirtColor: '#166534', pantsColor: '#57534e', accentColor: '#bef264', shoeColor: '#44403c',
        accessory: 'backpack', prop: 'coffee'
      },
      {
        id: 'visitor_05', name: '時尚部落客・米娜', role: '遊客 05', bodyType: 'tall',
        skinColor: '#f9d7be', eyeStyle: 'wink', mouthStyle: 'smile', blush: true, freckles: false, mustache: false,
        hairStyle: 'ponytail', hairColor: '#9a3412', hatStyle: 'shell_clip', hatColor: '#f472b6', glasses: 'shades',
        outfitStyle: 'beach_dress', shirtColor: '#0ea5e9', pantsColor: '#0369a1', accentColor: '#fef08a', shoeColor: '#f8fafc',
        accessory: 'crossbody', prop: 'sea_salt_drink'
      },
      {
        id: 'visitor_06', name: '退休教授・陳伯', role: '遊客 06', bodyType: 'chubby',
        skinColor: '#ecc3a1', eyeStyle: 'happy', mouthStyle: 'smile', blush: false, freckles: false, mustache: true,
        hairStyle: 'parted', hairColor: '#94a3b8', hatStyle: 'beret', hatColor: '#475569', glasses: 'round',
        outfitStyle: 'suit', shirtColor: '#6b655f', pantsColor: '#44403c', accentColor: '#0284c7', shoeColor: '#292524',
        accessory: 'none', prop: 'guidebook'
      },
      {
        id: 'visitor_07', name: '科技工程師・阿宇', role: '遊客 07', bodyType: 'tall',
        skinColor: '#f5cfa9', eyeStyle: 'dot', mouthStyle: 'calm', blush: false, freckles: false, mustache: false,
        hairStyle: 'short', hairColor: '#18181b', hatStyle: 'none', hatColor: '#3b82f6', glasses: 'square',
        outfitStyle: 'hoodie', shirtColor: '#2563eb', pantsColor: '#1e293b', accentColor: '#38bdf8', shoeColor: '#e2e8f0',
        accessory: 'backpack', prop: 'coffee'
      },
      {
        id: 'visitor_08', name: '甜點師・可可', role: '遊客 08', bodyType: 'standard',
        skinColor: '#fce1cc', eyeStyle: 'sparkle', mouthStyle: 'open', blush: true, freckles: true, mustache: false,
        hairStyle: 'curly', hairColor: '#7c2d12', hatStyle: 'jelly_hood', hatColor: '#c084fc', glasses: 'none',
        outfitStyle: 'beach_dress', shirtColor: '#f472b6', pantsColor: '#a855f7', accentColor: '#fef08a', shoeColor: '#7e22ce',
        accessory: 'none', prop: 'sea_salt_drink'
      },
      {
        id: 'visitor_09', name: '滑板少年・小傑', role: '遊客 09', bodyType: 'standard',
        skinColor: '#e8b992', eyeStyle: 'cool', mouthStyle: 'open', blush: false, freckles: false, mustache: false,
        hairStyle: 'curly', hairColor: '#1e293b', hatStyle: 'baseball', hatColor: '#dc2626', glasses: 'none',
        outfitStyle: 'hoodie', shirtColor: '#1e293b', pantsColor: '#475569', accentColor: '#22d3ee', shoeColor: '#dc2626',
        accessory: 'crossbody', prop: 'none'
      },
      {
        id: 'visitor_10', name: '植物學家・青嵐', role: '遊客 10', bodyType: 'standard',
        skinColor: '#f4ccb0', eyeStyle: 'dot', mouthStyle: 'smile', blush: true, freckles: false, mustache: false,
        hairStyle: 'ponytail', hairColor: '#1e3a2f', hatStyle: 'bucket', hatColor: '#d6d3d1', glasses: 'round',
        outfitStyle: 'overalls', shirtColor: '#f8fafc', pantsColor: '#0f766e', accentColor: '#34d399', shoeColor: '#57534e',
        accessory: 'camera', prop: 'guidebook'
      },
      {
        id: 'visitor_11', name: '音樂女孩・小音', role: '遊客 11', bodyType: 'standard',
        skinColor: '#fde2ce', eyeStyle: 'happy', mouthStyle: 'cat', blush: true, freckles: false, mustache: false,
        hairStyle: 'bob', hairColor: '#581c87', hatStyle: 'beanie', hatColor: '#9333ea', glasses: 'none',
        outfitStyle: 'casual', shirtColor: '#a855f7', pantsColor: '#3b0764', accentColor: '#f0abfc', shoeColor: '#1e1b4b',
        accessory: 'scarf', prop: 'none'
      },
      {
        id: 'visitor_12', name: '咖啡師・阿哲', role: '遊客 12', bodyType: 'tall',
        skinColor: '#e6b891', eyeStyle: 'cool', mouthStyle: 'calm', blush: false, freckles: false, mustache: false,
        hairStyle: 'parted', hairColor: '#3f2718', hatStyle: 'none', hatColor: '#78350f', glasses: 'square',
        outfitStyle: 'overalls', shirtColor: '#fef3c7', pantsColor: '#451a03', accentColor: '#d97706', shoeColor: '#292524',
        accessory: 'none', prop: 'coffee'
      },
      {
        id: 'visitor_13', name: '小探險家・樂樂', role: '遊客 13', bodyType: 'child',
        skinColor: '#f7d2b4', eyeStyle: 'sparkle', mouthStyle: 'open', blush: true, freckles: true, mustache: false,
        hairStyle: 'short', hairColor: '#5c3a21', hatStyle: 'penguin_hood', hatColor: '#1e293b', glasses: 'none',
        outfitStyle: 'overalls', shirtColor: '#38bdf8', pantsColor: '#1e3a5f', accentColor: '#fde047', shoeColor: '#ea580c',
        accessory: 'backpack', prop: 'whale_plush'
      },
      {
        id: 'visitor_14', name: '優雅旅人・雅婷', role: '遊客 14', bodyType: 'standard',
        skinColor: '#fce0ca', eyeStyle: 'sparkle', mouthStyle: 'smile', blush: true, freckles: false, mustache: false,
        hairStyle: 'bun', hairColor: '#292524', hatStyle: 'beret', hatColor: '#0d9488', glasses: 'none',
        outfitStyle: 'dress', shirtColor: '#0d9488', pantsColor: '#115e59', accentColor: '#fef9c3', shoeColor: '#44403c',
        accessory: 'camera', prop: 'none'
      },
      {
        id: 'visitor_15', name: '街頭潮人・阿龍', role: '遊客 15', bodyType: 'standard',
        skinColor: '#d6a076', eyeStyle: 'wink', mouthStyle: 'smirk', blush: false, freckles: false, mustache: false,
        hairStyle: 'curly', hairColor: '#713f12', hatStyle: 'headphones', hatColor: '#ea580c', glasses: 'shades',
        outfitStyle: 'trench', shirtColor: '#374151', pantsColor: '#1f2937', accentColor: '#facc15', shoeColor: '#f8fafc',
        accessory: 'crossbody', prop: 'smartphone', mood: 'music'
      },
      // --- 4 位展館專業人員 ---
      {
        id: 'staff_01', name: '策展人・蘇菲', role: '館方・策展', bodyType: 'tall',
        skinColor: '#fce0ca', eyeStyle: 'sparkle', mouthStyle: 'smile', blush: true, freckles: false, mustache: false,
        hairStyle: 'bob', hairColor: '#292524', hatStyle: 'none', hatColor: '#1e3a5f', glasses: 'round',
        outfitStyle: 'trench', shirtColor: '#334155', pantsColor: '#0f172a', accentColor: '#f59e0b', shoeColor: '#1e1b4b',
        accessory: 'lanyard', prop: 'guidebook', mood: 'idea'
      },
      {
        id: 'staff_02', name: '飼育員・老周', role: '館方・飼育', bodyType: 'chubby',
        skinColor: '#ecc3a1', eyeStyle: 'cool', mouthStyle: 'smile', blush: false, freckles: false, mustache: true,
        hairStyle: 'parted', hairColor: '#64748b', hatStyle: 'sailor_hat', hatColor: '#f8fafc', glasses: 'round',
        outfitStyle: 'keeper_apron', shirtColor: '#0284c7', pantsColor: '#eab308', accentColor: '#facc15', shoeColor: '#ca8a04',
        accessory: 'lanyard', prop: 'fish_net', mood: 'none'
      },
      {
        id: 'staff_03', name: '潛水員・小安', role: '館方・潛水', bodyType: 'standard',
        skinColor: '#fbd8bc', eyeStyle: 'happy', mouthStyle: 'open', blush: true, freckles: false, mustache: false,
        hairStyle: 'ponytail', hairColor: '#451a03', hatStyle: 'dive_goggles', hatColor: '#38bdf8', glasses: 'none',
        outfitStyle: 'diver_suit', shirtColor: '#0f172a', pantsColor: '#0284c7', accentColor: '#facc15', shoeColor: '#0f172a',
        accessory: 'none', prop: 'feed_box', mood: 'sparkle'
      },
      {
        id: 'staff_04', name: '志工阿姨・梅姐', role: '館方・志工', bodyType: 'standard',
        skinColor: '#f4ccb0', eyeStyle: 'happy', mouthStyle: 'smile', blush: true, freckles: false, mustache: false,
        hairStyle: 'bun', hairColor: '#3f3f46', hatStyle: 'none', hatColor: '#be123c', glasses: 'round',
        outfitStyle: 'sweater', shirtColor: '#be123c', pantsColor: '#334155', accentColor: '#fecdd3', shoeColor: '#44403c',
        accessory: 'lanyard', prop: 'umbrella', mood: 'heart'
      }
    ];

    // 補足第 21～50 位共 30 位各行各業精緻遊客（確保 50 人絕不撞造型）
    (function appendExtra30Visitors() {
      const personas = [
        ['建築師・子軒', 'tall', 'parted', 'none', 'square', 'trench', 'art_tube', 'coffee', 'idea'],
        ['插畫家・小莓', 'standard', 'bob', 'beret', 'none', 'dress', 'tote_bag', 'palette', 'heart'],
        ['鐵道迷・阿豪', 'standard', 'short', 'baseball', 'square', 'casual', 'camera', 'smartphone', 'sparkle'],
        ['小學生・豆豆', 'child', 'short', 'bucket', 'none', 'overalls', 'backpack', 'none', 'question'],
        ['小提琴手・語彤', 'tall', 'ponytail', 'none', 'none', 'dress', 'capelet', 'none', 'music'],
        ['歷史老師・林師', 'chubby', 'parted', 'none', 'round', 'sweater', 'crossbody', 'magnifying', 'none'],
        ['動漫迷・小楓', 'standard', 'curly', 'cat_ears', 'none', 'hoodie', 'backpack', 'smartphone', 'sparkle'],
        ['花藝師・芊芊', 'standard', 'bun', 'straw_hat', 'none', 'dress', 'tote_bag', 'none', 'heart'],
        ['古著控・阿哲', 'tall', 'parted', 'beret', 'round', 'kimono', 'crossbody', 'camera', 'none'],
        ['DJ・黑豹', 'standard', 'curly', 'headphones', 'shades', 'hoodie', 'none', 'smartphone', 'music'],
        ['背包客・Leo', 'tall', 'short', 'bucket', 'none', 'casual', 'backpack', 'umbrella', 'none'],
        ['書法家・墨白', 'standard', 'ponytail', 'none', 'round', 'kimono', 'art_tube', 'none', 'idea'],
        ['甜點控・布丁', 'child', 'bun', 'cat_ears', 'none', 'dress', 'crossbody', 'coffee', 'heart'],
        ['建築系・阿廷', 'standard', 'short', 'beanie', 'square', 'sweater', 'art_tube', 'guidebook', 'question'],
        ['旅拍師・Nina', 'standard', 'bob', 'straw_hat', 'shades', 'trench', 'camera', 'smartphone', 'sparkle'],
        ['退休艦長・王伯', 'chubby', 'parted', 'curator_cap', 'none', 'suit', 'scarf', 'umbrella', 'none'],
        ['茶道師・靜香', 'standard', 'bun', 'none', 'none', 'kimono', 'tote_bag', 'none', 'none'],
        ['滑板妹・小米', 'standard', 'ponytail', 'baseball', 'none', 'hoodie', 'crossbody', 'smartphone', 'music'],
        ['天文迷・星宇', 'child', 'curly', 'beanie', 'round', 'sweater', 'backpack', 'magnifying', 'sparkle'],
        ['時尚編輯・Vivi', 'tall', 'bob', 'beret', 'shades', 'trench', 'tote_bag', 'coffee', 'none'],
        ['陶藝家・阿土', 'chubby', 'short', 'bucket', 'none', 'overalls', 'scarf', 'none', 'idea'],
        ['美大生・小畫', 'standard', 'ponytail', 'beret', 'round', 'overalls', 'art_tube', 'palette', 'heart'],
        ['部落客・阿呆', 'standard', 'short', 'headphones', 'none', 'casual', 'camera', 'smartphone', 'question'],
        ['芭蕾女孩・琳琳', 'child', 'bun', 'none', 'none', 'dress', 'capelet', 'none', 'music'],
        ['收藏家・張董', 'chubby', 'parted', 'none', 'round', 'suit', 'capelet', 'magnifying', 'none'],
        ['露營客・阿森', 'tall', 'curly', 'bucket', 'none', 'hoodie', 'backpack', 'coffee', 'none'],
        ['漫畫家・小墨', 'standard', 'bob', 'beanie', 'square', 'sweater', 'tote_bag', 'palette', 'idea'],
        ['觀光客・Ken', 'tall', 'short', 'straw_hat', 'shades', 'casual', 'camera', 'guidebook', 'sparkle'],
        ['貓奴女孩・喵喵', 'standard', 'curly', 'cat_ears', 'round', 'sweater', 'crossbody', 'smartphone', 'heart'],
        ['夜班保全・阿義', 'tall', 'short', 'curator_cap', 'none', 'suit', 'lanyard', 'coffee', 'none']
      ];
      const skins = ['#fde2ce', '#f7d3b4', '#f2c6a0', '#ecc3a1', '#dfb089', '#d6a076'];
      const hairs = ['#1e1b18', '#3b2417', '#5c3a21', '#7c2d12', '#9a3412', '#475569', '#581c87', '#1e3a2f'];
      const shirts = ['#1d4ed8', '#be123c', '#0f766e', '#b45309', '#6d28d9', '#0369a1', '#15803d', '#c2410c', '#334155', '#db2777'];
      const pants = ['#1e293b', '#334155', '#44403c', '#1e3a5f', '#3f3f46', '#115e59', '#4c1d95', '#78350f'];
      const accents = ['#facc15', '#fb7185', '#38bdf8', '#34d399', '#f97316', '#f8fafc', '#c084fc', '#fde047'];
      const shoes = ['#292524', '#78350f', '#dc2626', '#1e1b4b', '#e2e8f0', '#334155'];
      const eyes = ['sparkle', 'dot', 'happy', 'wink', 'cool', 'star', 'sleepy', 'surprised'];
      const mouths = ['smile', 'open', 'cat', 'calm', 'o_mouth', 'smirk'];

      personas.forEach((p, idx) => {
        const vNum = idx + 16;
        DEFAULT_PRESETS.push({
          id: `visitor_${String(vNum).padStart(2, '0')}`,
          name: p[0],
          role: `遊客 ${String(vNum).padStart(2, '0')}`,
          bodyType: p[1],
          skinColor: skins[(idx * 5 + 1) % skins.length],
          eyeStyle: eyes[(idx * 3 + 2) % eyes.length],
          mouthStyle: mouths[(idx * 2 + 1) % mouths.length],
          blush: idx % 2 === 0,
          freckles: idx % 5 === 0,
          mustache: idx === 15 || idx === 24,
          hairStyle: p[2],
          hairColor: hairs[(idx * 3 + 1) % hairs.length],
          hatStyle: p[3],
          hatColor: shirts[(idx * 7 + 3) % shirts.length],
          glasses: p[4],
          outfitStyle: p[5],
          shirtColor: shirts[idx % shirts.length],
          pantsColor: pants[(idx * 3) % pants.length],
          accentColor: accents[(idx * 5) % accents.length],
          shoeColor: shoes[(idx * 2) % shoes.length],
          accessory: p[6],
          prop: p[7],
          mood: p[8]
        });
      });
    })();

    let presets = JSON.parse(JSON.stringify(DEFAULT_PRESETS));
    let activeIndex = 0;
    let currentAnimName = 'idle';
    let currentLod = 'high';
    let isGroupMode = false;
    let isDuoMode = false;
    let duoPartnerIdx = 1;
    let duoPartnerAnim = 'admire';
    let rosterFilter = 'all';
    let rosterSearchQuery = '';
    let selectedIds = new Set(presets.map((p) => p.id));
    let customLogoDataUrl = null;
    let customLogoTexture = null;
    let manualPoseEnabled = false;
    let savedCustomPose = null;
    const poseJoints = [
      { id: 'headPivot', axis: 'y', label: '頭部左右轉', min: -1.0, max: 1.0, val: 0 },
      { id: 'headPivot', axis: 'x', label: '頭部點頭抬頭', min: -0.6, max: 0.6, val: 0 },
      { id: 'leftArmPivot', axis: 'x', label: '左肩前後擺', min: -2.2, max: 1.2, val: 0 },
      { id: 'leftArmPivot', axis: 'z', label: '左肩向外舉', min: -2.6, max: 0.2, val: -0.1 },
      { id: 'leftElbowPivot', axis: 'x', label: '左手肘彎曲', min: -2.0, max: 0.1, val: -0.2 },
      { id: 'rightArmPivot', axis: 'x', label: '右肩前後擺', min: -2.2, max: 1.2, val: 0 },
      { id: 'rightArmPivot', axis: 'z', label: '右肩向外舉', min: -0.2, max: 2.6, val: 0.1 },
      { id: 'rightElbowPivot', axis: 'x', label: '右手肘彎曲', min: -2.0, max: 0.1, val: -0.2 },
      { id: 'leftLegPivot', axis: 'x', label: '左大腿前後抬', min: -1.6, max: 1.0, val: 0 },
      { id: 'leftKneePivot', axis: 'x', label: '左膝蓋彎曲', min: 0, max: 1.6, val: 0 },
      { id: 'rightLegPivot', axis: 'x', label: '右大腿前後抬', min: -1.6, max: 1.0, val: 0 },
      { id: 'rightKneePivot', axis: 'x', label: '右膝蓋彎曲', min: 0, max: 1.6, val: 0 }
    ];

    // 可愛Q版：四種體型保留，但差距縮小（大頭身由 Q_HEAD 統一放大）
    const BODY_SPECS = {
      standard: { scaleY: 1.0,  scaleXZ: 1.0,  headScale: 1.0,  torsoX: 1.0  },
      child:    { scaleY: 0.88, scaleXZ: 0.92, headScale: 1.06, torsoX: 0.97 },
      tall:     { scaleY: 1.05, scaleXZ: 0.97, headScale: 0.97, torsoX: 0.97 },
      chubby:   { scaleY: 0.97, scaleXZ: 1.05, headScale: 1.01, torsoX: 1.12 }
    };

    // =========================================================================
    // 2. 雕塑級幾何工具（支援 LOD 面數切換 + 真立體百褶裙 + 彎曲髮束）
    // =========================================================================
    /** 大頭身：頭放大的倍數（頭身比約 1:2） */
    const Q_HEAD = 1.3;
    /** 腿縮短後，身體（臀部）要往下移的距離；所有站姿動畫的 bodyGroup 高度都減掉它 */
    const Q_LEG_DROP = 0.1;
    const Q_BODY_Y = 0.56 - Q_LEG_DROP;

    function seg(highVal, gameVal) {
      return currentLod === 'game' ? Math.max(4, Math.round(gameVal * 0.62)) : highVal;
    }

    function createCapsuleGeometry(radius, length, capSub = 8, radSeg = 18) {
      const cSub = seg(capSub, Math.max(4, Math.floor(capSub * 0.5)));
      const rSeg = seg(radSeg, Math.max(7, Math.floor(radSeg * 0.55)));
      const points = [];
      const halfLen = length / 2;
      for (let i = 0; i <= cSub; i++) {
        const theta = (i / cSub) * (Math.PI / 2);
        points.push(new THREE.Vector2(Math.sin(theta) * radius, -halfLen - Math.cos(theta) * radius));
      }
      for (let i = 0; i <= cSub; i++) {
        const theta = (i / cSub) * (Math.PI / 2);
        points.push(new THREE.Vector2(Math.cos(theta) * radius, halfLen + Math.sin(theta) * radius));
      }
      return new THREE.LatheGeometry(points, rSeg);
    }

    function createChibiHeadGeometry(radius = 0.325) {
      const geo = new THREE.SphereGeometry(radius, seg(36, 28), seg(28, 20)); // 頭最顯眼：遊戲內也保持圓滑
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const ny = y / radius;
        const cheekFactor = Math.exp(-Math.pow((ny + 0.25) / 0.42, 2));
        x *= 1.04 + 0.065 * cheekFactor;
        z *= 1.00 + 0.04 * cheekFactor;
        if (ny < -0.65) y *= 0.94;
        y *= 0.95;
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createChibiTorsoGeometry() {
      const pts = [
        new THREE.Vector2(0.001, -0.22),
        new THREE.Vector2(0.14, -0.215),
        new THREE.Vector2(0.225, -0.16),
        new THREE.Vector2(0.242, -0.04),
        new THREE.Vector2(0.232, 0.10),
        new THREE.Vector2(0.205, 0.23),
        new THREE.Vector2(0.15, 0.305),
        new THREE.Vector2(0.085, 0.33),
        new THREE.Vector2(0.001, 0.335)
      ];
      return new THREE.LatheGeometry(pts, seg(28, 14));
    }

    // 真正立體波浪褶皺的百褶裙幾何
    function createPleatedSkirtGeometry(topR = 0.205, botR = 0.345, height = 0.29, pleats = 16) {
      const radialSegs = seg(64, 32);
      const geo = new THREE.CylinderGeometry(topR, botR, height, radialSegs, 4, false);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.05) {
          const angle = Math.atan2(z, x);
          const t = (height / 2 - y) / height; // 0 at waist, 1 at hem
          const ripple = Math.sin(angle * pleats) * 0.017 * t;
          const scale = (r + ripple) / r;
          pos.setXYZ(i, x * scale, y, z * scale);
        }
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createHairStrand(pointsArr, rStart, rEnd, tubularSegs = 14, radialSegs = 8) {
      const tSeg = seg(tubularSegs, Math.max(6, Math.floor(tubularSegs * 0.55)));
      const rSeg = seg(radialSegs, 5);
      const curve = new THREE.CatmullRomCurve3(pointsArr.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      const geo = new THREE.TubeGeometry(curve, tSeg, 1, rSeg, false);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i <= tSeg; i++) {
        const t = i / tSeg;
        const center = curve.getPointAt(t);
        const r = rStart * (1 - t) + rEnd * t;
        const bulge = Math.sin(t * Math.PI) * 0.18 + 0.85;
        const finalR = Math.max(0.004, r * bulge);
        for (let j = 0; j <= rSeg; j++) {
          const idx = i * (rSeg + 1) + j;
          v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(finalR).add(center);
          pos.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      geo.computeVertexNormals();
      return geo;
    }

    function shadeHex(hex, percent) {
      const num = parseInt(hex.replace('#', ''), 16);
      const r = Math.min(255, Math.max(0, (num >> 16) + percent));
      const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + percent));
      const b = Math.min(255, Math.max(0, (num & 0x0000ff) + percent));
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    // =========================================================================
    // 3. 程式化貼圖與凹凸法線系統（含布料微織紋、髮絲槽紋與高解臉部）
    // =========================================================================
    const textureCache = new Map();

    function createFabricBumpTexture() {
      const key = 'global_fabric_bump';
      if (textureCache.has(key)) return textureCache.get(key);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 4) {
        for (let x = 0; x < 128; x += 4) {
          const checker = ((x + y) / 4) % 2 === 0;
          ctx.fillStyle = checker ? '#a8a8a8' : '#585858';
          ctx.fillRect(x, y, 2, 2);
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      textureCache.set(key, tex);
      return tex;
    }

    function createHairBumpTexture() {
      const key = 'global_hair_bump';
      if (textureCache.has(key)) return textureCache.get(key);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 128, 128);
      for (let x = 0; x < 128; x += 3) {
        ctx.fillStyle = x % 6 === 0 ? '#b8b8b8' : '#4a4a4a';
        ctx.fillRect(x, 0, 1.5, 128);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      textureCache.set(key, tex);
      return tex;
    }

    function createFabricTexture(baseHex, pattern = 'none', accentHex = '#ffffff') {
      const key = `fab_${baseHex}_${pattern}_${accentHex}`;
      if (textureCache.has(key)) return textureCache.get(key);
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, baseHex);
      g.addColorStop(0.5, baseHex);
      g.addColorStop(1, baseHex);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      if (pattern === 'stripes') {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.45;
        for (let y = 0; y < 128; y += 16) ctx.fillRect(0, y, 128, 6);
        ctx.globalAlpha = 1;
      } else if (pattern === 'plaid') {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.28;
        for (let i = 0; i < 128; i += 24) {
          ctx.fillRect(0, i, 128, 6);
          ctx.fillRect(i, 0, 6, 128);
        }
        ctx.globalAlpha = 1;
      } else if (pattern === 'dots') {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.55;
        for (let y = 10; y < 128; y += 22) {
          for (let x = 10; x < 128; x += 22) {
            ctx.beginPath();
            ctx.arc(x + ((y / 22) % 2 ? 10 : 0), y, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      } else if (pattern === 'stars') {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.7;
        [[26, 26], [88, 34], [52, 76], [104, 96], [20, 104]].forEach(([sx, sy]) => {
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const r = k % 2 === 0 ? 7 : 3;
            const a = (k * Math.PI) / 5 - Math.PI / 2;
            const px = sx + Math.cos(a) * r, py = sy + Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      if (pattern === 'none') tex.userData.flatColor = baseHex;
      textureCache.set(key, tex);
      return tex;
    }

    function createHairTexture(baseHex) {
      const key = `hair_${baseHex}`;
      if (textureCache.has(key)) return textureCache.get(key);
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      // 動畫髮色：平塗＋一道天使光環
      ctx.fillStyle = shadeHex(baseHex, 8);
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = shadeHex(baseHex, 62);
      ctx.beginPath();
      ctx.moveTo(0, 70);
      for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, 70 + ((x / 16) % 2 ? 9 : -3));
      for (let x = 256; x >= 0; x -= 16) ctx.lineTo(x, 84 + ((x / 16) % 2 ? 4 : -2));
      ctx.fill();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      textureCache.set(key, tex);
      return tex;
    }

    function createBadgeTexture(accentHex) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 128, 160);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 0, 128, 36);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(22, 48, 84, 58);
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(64, 70, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(64, 108, 22, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(24, 120, 80, 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(34, 137, 60, 7);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const anime = createAnimeKit({ seg, shadeHex });

    function createChibiCharacter(config) {
      const root = createChibiBase(normalizeConfig(config));
      // 遊戲內也描邊：和 Q 版道具同一條深藍墨線
      applyAnimeStyle(root, true);
      mergeRigMeshes(root);
      return root;
    }

    // =========================================================================
    // 4. 旗艦 10 關節 3D Q 版角色建構器（含體型、凹凸紋、眨眼眼皮、手肘膝蓋）
    // =========================================================================
    function createChibiBase(rawCfg) {
      // 可愛Q版：衣服、帽子、鞋子換成糖果色，髮色柔和化；膚色不動，腮紅預設開啟
      const cfg = {
        ...rawCfg,
        shirtColor: candyHex(rawCfg.shirtColor || '#7cc4f0'),
        pantsColor: candyHex(rawCfg.pantsColor || '#5b7fa6'),
        accentColor: candyHex(rawCfg.accentColor || '#ffd166'),
        hatColor: candyHex(rawCfg.hatColor || rawCfg.accentColor || '#ff9fb2'),
        shoeColor: candyHex(rawCfg.shoeColor || '#8c6a54'),
        hairColor: candyHairHex(rawCfg.hairColor || '#5a3825'),
        blush: rawCfg.blush !== false,
      };
      const root = new THREE.Group();
      root.name = cfg.id;

      const bSpec = BODY_SPECS[cfg.bodyType || 'standard'] || BODY_SPECS.standard;
      root.scale.set(bSpec.scaleXZ, bSpec.scaleY, bSpec.scaleXZ);

      const fabBump = createFabricBumpTexture();
      const hairBump = createHairBumpTexture();

      const mat = (color, roughness = 0.72, metalness = 0.05) =>
        new THREE.MeshStandardMaterial({ color, roughness, metalness });

      const fabricMat = (color, roughness = 0.84) =>
        new THREE.MeshStandardMaterial({
          map: createFabricTexture(color),
          bumpMap: fabBump,
          bumpScale: 0.008,
          roughness,
          metalness: 0.04
        });

      const skinMat = mat(cfg.skinColor, 0.70, 0.02);
      const innerEarMat = mat(shadeHex(cfg.skinColor, -22), 0.78, 0.02);
      const noseMat = mat(shadeHex(cfg.skinColor, -12), 0.66, 0.02);
      for (const m of [skinMat, innerEarMat, noseMat]) m.userData.keepColor = true;
      const shirtMat = new THREE.MeshStandardMaterial({
        map: createFabricTexture(cfg.shirtColor, cfg.pattern || 'none', cfg.accentColor || '#ffffff'),
        bumpMap: fabBump,
        bumpScale: 0.008,
        roughness: 0.82,
        metalness: 0.04
      });
      const shirtDarkMat = fabricMat(shadeHex(cfg.shirtColor, -18), 0.84);
      const pantsMat = fabricMat(cfg.pantsColor, 0.85);
      const accentMat = mat(cfg.accentColor, 0.55, 0.12);
      const hairMat = new THREE.MeshStandardMaterial({
        map: createHairTexture(cfg.hairColor),
        bumpMap: hairBump,
        bumpScale: 0.006,
        roughness: 0.52,
        metalness: 0.10
      });
      const hatMat = fabricMat(cfg.hatColor, 0.80);
      const shoeMat = mat(cfg.shoeColor, 0.38, 0.18);
      const whiteMat = mat('#f8fafc', 0.65, 0.04);
      const goldMat = mat('#f4c430', 0.22, 0.85);
      const leatherMat = mat('#4a2e1b', 0.42, 0.16);

      const bodyGroup = new THREE.Group();
      bodyGroup.name = 'bodyGroup';
      bodyGroup.position.set(0, Q_BODY_Y, 0);
      root.add(bodyGroup);

      // 雕塑圓潤微梯形身體（隨體型調整寬度）
      const torso = new THREE.Mesh(createChibiTorsoGeometry(), shirtMat);
      torso.position.y = 0.06;
      torso.scale.set(bSpec.torsoX, 1.0, 0.90 * bSpec.torsoX);
      torso.castShadow = true;
      torso.receiveShadow = true;
      bodyGroup.add(torso);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.10, 0.11, seg(18, 10)), skinMat);
      neck.position.set(0, 0.38, 0);
      bodyGroup.add(neck);
      // 若使用者上傳自訂館徽 PNG，自動印製於胸口徽章位置
      if (customLogoTexture) {
        const logoPatch = new THREE.Mesh(
          new THREE.PlaneGeometry(0.11, 0.11),
          new THREE.MeshStandardMaterial({ map: customLogoTexture, transparent: true, roughness: 0.45 })
        );
        logoPatch.position.set(-0.085, 0.21, 0.228 * bSpec.torsoX);
        logoPatch.rotation.y = -0.26;
        bodyGroup.add(logoPatch);
      }

      // --- 服裝剪裁系統 ---
      if (cfg.outfitStyle === 'suit') {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.028, 8, seg(22, 12)), whiteMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0.355, 0.01);
        bodyGroup.add(collar);

        const shirtFront = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.24, 10), whiteMat);
        shirtFront.scale.set(1.1, 1.0, 0.45);
        shirtFront.position.set(0, 0.22, 0.185 * bSpec.torsoX);
        bodyGroup.add(shirtFront);

        [-1, 1].forEach((side) => {
          const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.22, 0.035), shirtDarkMat);
          lapel.position.set(side * 0.072, 0.215, 0.195 * bSpec.torsoX);
          lapel.rotation.z = side * 0.26;
          lapel.rotation.y = -side * 0.22;
          bodyGroup.add(lapel);
        });

        const pocketSq = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.04, 4), whiteMat);
        pocketSq.position.set(-0.115, 0.225, 0.195 * bSpec.torsoX);
        pocketSq.rotation.z = 0.25;
        bodyGroup.add(pocketSq);

        const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), accentMat);
        bowCenter.position.set(0, 0.325, 0.205 * bSpec.torsoX);
        bodyGroup.add(bowCenter);
        [-1, 1].forEach((side) => {
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.068, 8), accentMat);
          wing.scale.set(0.65, 1.0, 1.0);
          wing.rotation.z = side * (Math.PI / 2);
          wing.position.set(side * 0.036, 0.325, 0.205 * bSpec.torsoX);
          bodyGroup.add(wing);
        });

        [0.145, 0.065].forEach((by) => {
          const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.014, 10), goldMat);
          btn.rotation.x = Math.PI / 2;
          btn.position.set(0, by, 0.218 * bSpec.torsoX);
          bodyGroup.add(btn);
        });

        const hem = new THREE.Mesh(new THREE.TorusGeometry(0.215 * bSpec.torsoX, 0.018, 8, seg(24, 14)), shirtDarkMat);
        hem.rotation.x = Math.PI / 2;
        hem.scale.set(1.0, 0.9, 1.0);
        hem.position.set(0, -0.055, 0);
        bodyGroup.add(hem);
      } else if (cfg.outfitStyle === 'trench') {
        // 開襟風衣／牛仔外套（內搭淺色 T 恤＋左右獨立開襟門片＋腰帶扣）
        const innerTee = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.34, 12), whiteMat);
        innerTee.scale.set(1.0, 1.0, 0.45);
        innerTee.position.set(0, 0.14, 0.17 * bSpec.torsoX);
        bodyGroup.add(innerTee);

        [-1, 1].forEach((side) => {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.045), shirtDarkMat);
          panel.position.set(side * 0.105 * bSpec.torsoX, 0.12, 0.185 * bSpec.torsoX);
          panel.rotation.y = -side * 0.32;
          panel.castShadow = true;
          bodyGroup.add(panel);

          const collarFlap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.03), shirtMat);
          collarFlap.position.set(side * 0.095, 0.30, 0.18 * bSpec.torsoX);
          collarFlap.rotation.z = side * 0.35;
          collarFlap.rotation.y = -side * 0.25;
          bodyGroup.add(collarFlap);
        });

        const coatHem = new THREE.Mesh(new THREE.CylinderGeometry(0.23 * bSpec.torsoX, 0.275 * bSpec.torsoX, 0.18, seg(24, 14), 1, false, 0.35, Math.PI * 1.78), shirtMat);
        coatHem.position.set(0, -0.09, 0);
        coatHem.castShadow = true;
        bodyGroup.add(coatHem);

        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.225 * bSpec.torsoX, 0.022, 8, seg(24, 14)), accentMat);
        belt.rotation.x = Math.PI / 2;
        belt.scale.set(1.0, 0.9, 1.0);
        belt.position.set(0, 0.01, 0);
        bodyGroup.add(belt);
      } else if (cfg.outfitStyle === 'dress') {
        [-1, 1].forEach((side) => {
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), whiteMat);
          petal.scale.set(1.15, 0.28, 0.95);
          petal.position.set(side * 0.075, 0.34, 0.085);
          petal.rotation.y = side * 0.4;
          bodyGroup.add(petal);
        });

        // 真正立體波浪百褶裙
        const skirt = new THREE.Mesh(createPleatedSkirtGeometry(0.205 * bSpec.torsoX, 0.345 * bSpec.torsoX, 0.29, 16), pantsMat);
        skirt.position.set(0, -0.06, 0);
        skirt.castShadow = true;
        bodyGroup.add(skirt);

        const laceTrim = new THREE.Mesh(new THREE.TorusGeometry(0.342 * bSpec.torsoX, 0.016, 8, seg(32, 16)), whiteMat);
        laceTrim.rotation.x = Math.PI / 2;
        laceTrim.position.set(0, -0.20, 0);
        bodyGroup.add(laceTrim);

        const sash = new THREE.Mesh(new THREE.TorusGeometry(0.212 * bSpec.torsoX, 0.026, 8, seg(26, 14)), accentMat);
        sash.rotation.x = Math.PI / 2;
        sash.position.set(0, 0.07, 0);
        bodyGroup.add(sash);

        [-1, 1].forEach((side) => {
          const ribbon = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.08, 8), accentMat);
          ribbon.rotation.z = side * (Math.PI / 2);
          ribbon.position.set(side * 0.042, 0.07, -0.22 * bSpec.torsoX);
          bodyGroup.add(ribbon);
        });
      } else if (cfg.outfitStyle === 'overalls') {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 8, seg(20, 12)), whiteMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0.35, 0);
        bodyGroup.add(collar);

        const bib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.23, 0.055), pantsMat);
        bib.position.set(0, 0.13, 0.185 * bSpec.torsoX);
        bodyGroup.add(bib);

        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.095, 0.03), mat(shadeHex(cfg.pantsColor, 18), 0.8));
        pocket.position.set(0, 0.13, 0.218 * bSpec.torsoX);
        bodyGroup.add(pocket);

        [-0.092, 0.092].forEach((sx) => {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.26, 0.27 * bSpec.torsoX), pantsMat);
          strap.position.set(sx, 0.245, 0.02);
          bodyGroup.add(strap);
          const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 8), goldMat);
          stud.rotation.x = Math.PI / 2;
          stud.position.set(sx, 0.215, 0.218 * bSpec.torsoX);
          bodyGroup.add(stud);
        });
      } else if (cfg.outfitStyle === 'hoodie') {
        const hood = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.068, 10, seg(22, 12)), shirtDarkMat);
        hood.rotation.x = Math.PI / 2.35;
        hood.position.set(0, 0.35, -0.065);
        bodyGroup.add(hood);

        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.115, 0.055), shirtDarkMat);
        pouch.position.set(0, 0.04, 0.195 * bSpec.torsoX);
        bodyGroup.add(pouch);

        [-0.048, 0.048].forEach((dx) => {
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.145, 6), accentMat);
          cord.position.set(dx, 0.24, 0.205 * bSpec.torsoX);
          bodyGroup.add(cord);
          const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 6), goldMat);
          aglet.position.set(dx, 0.165, 0.205 * bSpec.torsoX);
          bodyGroup.add(aglet);
        });

        const ribHem = new THREE.Mesh(new THREE.TorusGeometry(0.218 * bSpec.torsoX, 0.026, 8, seg(24, 14)), shirtDarkMat);
        ribHem.rotation.x = Math.PI / 2;
        ribHem.scale.set(1.0, 0.9, 1.0);
        ribHem.position.set(0, -0.055, 0);
        bodyGroup.add(ribHem);
      } else if (cfg.outfitStyle === 'aquarium_curator') {
        // 館長海軍藍金釦制服（水手領白條紋＋雙排金釦＋金色肩章＋胸章）
        const sailorCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.22 * bSpec.torsoX, 0.11, seg(22, 12)), shirtDarkMat);
        sailorCollar.position.set(0, 0.31, -0.02);
        bodyGroup.add(sailorCollar);
        const whiteTrim = new THREE.Mesh(new THREE.TorusGeometry(0.195 * bSpec.torsoX, 0.011, 8, seg(22, 12)), whiteMat);
        whiteTrim.rotation.x = Math.PI / 2;
        whiteTrim.position.set(0, 0.275, -0.01);
        bodyGroup.add(whiteTrim);
        // 雙肩金色肩章
        [-1, 1].forEach((side) => {
          const ep = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.055), goldMat);
          ep.position.set(side * 0.185 * bSpec.torsoX, 0.315, 0);
          ep.rotation.z = -side * 0.22;
          bodyGroup.add(ep);
        });
        // 雙排金屬鈕扣
        [-0.055, 0.055].forEach((bx) => {
          [0.19, 0.10, 0.01].forEach((by) => {
            const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 10), goldMat);
            btn.rotation.x = Math.PI / 2;
            btn.position.set(bx, by, 0.215 * bSpec.torsoX);
            bodyGroup.add(btn);
          });
        });
        // 胸口白條紋口袋與金色海錨徽章
        const anchor = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), goldMat);
        anchor.position.set(-0.11, 0.22, 0.205 * bSpec.torsoX);
        bodyGroup.add(anchor);
      } else if (cfg.outfitStyle === 'keeper_apron') {
        // 飼育員防水圍裙（亮面防水圍裙＋雙肩帶＋大口袋）
        const apronMat = mat(cfg.pantsColor || '#eab308', 0.32, 0.08);
        const apronFront = new THREE.Mesh(new THREE.CylinderGeometry(0.21 * bSpec.torsoX, 0.255 * bSpec.torsoX, 0.44, seg(22, 12), 1, false, -1.1, 2.2), apronMat);
        apronFront.position.set(0, 0.04, 0.015);
        bodyGroup.add(apronFront);
        const bigPocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.035), mat(shadeHex(cfg.pantsColor || '#eab308', -18), 0.35));
        bigPocket.position.set(0, 0.04, 0.225 * bSpec.torsoX);
        bodyGroup.add(bigPocket);
        const neckLoop = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.014, 6, 18), apronMat);
        neckLoop.rotation.x = Math.PI / 2.1;
        neckLoop.position.set(0, 0.33, 0.02);
        bodyGroup.add(neckLoop);
      } else if (cfg.outfitStyle === 'diver_suit') {
        // 潛水員防寒衣（流線亮色肩條＋背上 3D 小氧氣瓶與壓力錶！）
        const stripeMat = mat(cfg.accentColor || '#facc15', 0.4, 0.1);
        const chestZip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.34, 0.02), stripeMat);
        chestZip.position.set(0, 0.14, 0.21 * bSpec.torsoX);
        bodyGroup.add(chestZip);
        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.22 * bSpec.torsoX, 0.026, 8, seg(22, 12)), mat('#1e293b', 0.5));
        belt.rotation.x = Math.PI / 2;
        belt.position.set(0, -0.04, 0);
        bodyGroup.add(belt);
        // 背後小氧氣瓶
        const tank = new THREE.Mesh(createCapsuleGeometry(0.075, 0.22, 6, 14), stripeMat);
        tank.position.set(0, 0.16, -0.27 * bSpec.torsoX);
        tank.castShadow = true;
        bodyGroup.add(tank);
        const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.05, 10), mat('#94a3b8', 0.25, 0.8));
        valve.position.set(0, 0.35, -0.27 * bSpec.torsoX);
        bodyGroup.add(valve);
        const gauge = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.014, 6, 14), mat('#0f172a', 0.4));
        gauge.rotation.x = Math.PI / 2;
        gauge.position.set(0, 0.20, -0.27 * bSpec.torsoX);
        bodyGroup.add(gauge);
      } else if (cfg.outfitStyle === 'beach_dress') {
        // 海濱度假洋裝（荷葉雙肩帶＋立體海浪百褶裙＋腰間貝殼裝飾）
        const skirt = new THREE.Mesh(createPleatedSkirtGeometry(0.205 * bSpec.torsoX, 0.36 * bSpec.torsoX, 0.30, 18), pantsMat);
        skirt.position.set(0, -0.06, 0);
        skirt.castShadow = true;
        bodyGroup.add(skirt);
        const waveTrim = new THREE.Mesh(new THREE.TorusGeometry(0.355 * bSpec.torsoX, 0.018, 8, seg(30, 16)), whiteMat);
        waveTrim.rotation.x = Math.PI / 2;
        waveTrim.position.set(0, -0.205, 0);
        bodyGroup.add(waveTrim);
        const sash = new THREE.Mesh(new THREE.TorusGeometry(0.214 * bSpec.torsoX, 0.024, 8, seg(24, 14)), accentMat);
        sash.rotation.x = Math.PI / 2;
        sash.position.set(0, 0.07, 0);
        bodyGroup.add(sash);
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), whiteMat);
        shell.scale.set(1.2, 0.9, 0.45);
        shell.position.set(0.08, 0.07, 0.22 * bSpec.torsoX);
        bodyGroup.add(shell);
      } else if (cfg.outfitStyle === 'kimono') {
        // 日式文青羽織（交叉和服領＋寬版腰帶 Obi＋腰帶結）
        [-1, 1].forEach((side) => {
          const collarStrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.30, 0.03), accentMat);
          collarStrip.position.set(side * 0.055, 0.22, 0.19 * bSpec.torsoX);
          collarStrip.rotation.z = side * 0.34;
          bodyGroup.add(collarStrip);
        });
        const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.238 * bSpec.torsoX, 0.242 * bSpec.torsoX, 0.11, seg(24, 14)), accentMat);
        obi.scale.set(1.0, 1.0, 0.90);
        obi.position.set(0, 0.01, 0);
        bodyGroup.add(obi);
        const obiKnot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.075), accentMat);
        obiKnot.position.set(0, 0.01, -0.23 * bSpec.torsoX);
        bodyGroup.add(obiKnot);
      } else if (cfg.outfitStyle === 'sweater') {
        // 學院風 V 領針織毛衣＋內搭白襯衫翻領＋領帶
        const vCollar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.032, 8, seg(22, 12)), whiteMat);
        vCollar.rotation.x = Math.PI / 2;
        vCollar.position.set(0, 0.35, 0.01);
        bodyGroup.add(vCollar);
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.17, 0.025), accentMat);
        tie.position.set(0, 0.22, 0.20 * bSpec.torsoX);
        bodyGroup.add(tie);
        const ribHem = new THREE.Mesh(new THREE.TorusGeometry(0.22 * bSpec.torsoX, 0.028, 8, seg(24, 14)), shirtDarkMat);
        ribHem.rotation.x = Math.PI / 2;
        ribHem.scale.set(1.0, 0.9, 1.0);
        ribHem.position.set(0, -0.055, 0);
        bodyGroup.add(ribHem);
      } else {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 8, seg(22, 12)), whiteMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0.35, 0);
        bodyGroup.add(collar);

        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.228 * bSpec.torsoX, 0.236 * bSpec.torsoX, 0.075, seg(24, 14)), accentMat);
        stripe.scale.set(1.0, 1.0, 0.90);
        stripe.position.set(0, 0.145, 0);
        bodyGroup.add(stripe);

        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.025), shirtDarkMat);
        pocket.position.set(-0.095, 0.21, 0.198 * bSpec.torsoX);
        pocket.rotation.y = -0.35;
        bodyGroup.add(pocket);

        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.218 * bSpec.torsoX, 0.025, 8, seg(24, 14)), leatherMat);
        belt.rotation.x = Math.PI / 2;
        belt.scale.set(1.0, 0.9, 1.0);
        belt.position.set(0, -0.05, 0);
        bodyGroup.add(belt);

        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.032), goldMat);
        buckle.position.set(0, -0.05, 0.205 * bSpec.torsoX);
        bodyGroup.add(buckle);
      }

      if (cfg.outfitStyle !== 'dress' && cfg.outfitStyle !== 'beach_dress') {
        const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.218 * bSpec.torsoX, seg(20, 12), seg(14, 10)), pantsMat);
        pelvis.scale.set(1.02, 0.62, 0.90);
        pelvis.position.set(0, -0.09, 0);
        bodyGroup.add(pelvis);
      }

      // 懷裡抱著的小鯨魚玩偶（精品店限定紀念品！）
      if (cfg.prop === 'whale_plush') {
        const plushG = new THREE.Group();
        plushG.name = 'whalePlush';
        plushG.position.set(0, 0.08, 0.285 * bSpec.torsoX);
        plushG.rotation.y = 0.25;
        const pBlue = mat('#38bdf8', 0.85, 0.02);
        const wBody = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), pBlue);
        wBody.scale.set(1.35, 0.92, 0.92);
        wBody.castShadow = true;
        plushG.add(wBody);
        const wBelly = new THREE.Mesh(new THREE.SphereGeometry(0.10, 14, 10), whiteMat);
        wBelly.scale.set(1.25, 0.65, 0.85);
        wBelly.position.set(0, -0.045, 0.015);
        plushG.add(wBelly);
        const wTail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 8), pBlue);
        wTail.rotation.z = Math.PI / 2;
        wTail.position.set(-0.17, 0.02, 0);
        plushG.add(wTail);
        [-0.04, 0.04].forEach((ez) => {
          const we = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), mat('#0f172a', 0.2));
          we.position.set(0.11, 0.02, ez * 1.4 + 0.03);
          plushG.add(we);
        });
        bodyGroup.add(plushG);
      }

      // --- 隨身配件 ---
      if (cfg.accessory === 'lanyard') {
        const cord = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.009, 6, 18), accentMat);
        cord.rotation.x = Math.PI / 2.05;
        cord.position.set(0, 0.335, 0.01);
        bodyGroup.add(cord);

        const clip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.028, 8), goldMat);
        clip.position.set(0.11, 0.215, 0.212 * bSpec.torsoX);
        bodyGroup.add(clip);

        const badgeMat = new THREE.MeshStandardMaterial({ map: createBadgeTexture(cfg.accentColor), roughness: 0.42 });
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.115, 0.014), badgeMat);
        badge.position.set(0.11, 0.145, 0.215 * bSpec.torsoX);
        badge.rotation.y = 0.28;
        badge.rotation.z = -0.05;
        bodyGroup.add(badge);
      } else if (cfg.accessory === 'backpack') {
        const pack = new THREE.Mesh(createCapsuleGeometry(0.14, 0.14, 6, 16), accentMat);
        pack.scale.set(1.12, 0.95, 0.65);
        pack.position.set(0, 0.15, -0.255 * bSpec.torsoX);
        pack.castShadow = true;
        bodyGroup.add(pack);

        const subPocket = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.065), mat(shadeHex(cfg.accentColor, -20), 0.72));
        subPocket.position.set(0, 0.075, -0.34 * bSpec.torsoX);
        bodyGroup.add(subPocket);

        const zip = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.015, 0.018), goldMat);
        zip.position.set(0, 0.125, -0.375 * bSpec.torsoX);
        bodyGroup.add(zip);

        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 12, Math.PI), mat(shadeHex(cfg.accentColor, -28)));
        handle.position.set(0, 0.32, -0.25 * bSpec.torsoX);
        bodyGroup.add(handle);

        [-0.145, 0.145].forEach((sx) => {
          const strap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 16), mat(shadeHex(cfg.accentColor, -25)));
          strap.rotation.y = Math.PI / 2;
          strap.scale.set(0.85, 1.08, 0.65);
          strap.position.set(sx * bSpec.torsoX, 0.18, -0.06);
          bodyGroup.add(strap);
        });

        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10), mat('#38bdf8', 0.2, 0.15));
        bottle.position.set(0.18, 0.11, -0.25 * bSpec.torsoX);
        bodyGroup.add(bottle);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.025, 8), whiteMat);
        cap.position.set(0.18, 0.175, -0.25 * bSpec.torsoX);
        bodyGroup.add(cap);
      } else if (cfg.accessory === 'camera') {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 18), leatherMat);
        strap.rotation.x = Math.PI / 2.2;
        strap.position.set(0, 0.285, 0.04);
        bodyGroup.add(strap);

        const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.055), mat('#1f2937', 0.42, 0.3));
        camBody.position.set(0, 0.13, 0.245 * bSpec.torsoX);
        bodyGroup.add(camBody);

        const camTop = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.028, 0.058), mat('#cbd5e1', 0.24, 0.78));
        camTop.position.set(0, 0.175, 0.245 * bSpec.torsoX);
        bodyGroup.add(camTop);

        const shutter = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 8), goldMat);
        shutter.position.set(-0.045, 0.195, 0.245 * bSpec.torsoX);
        bodyGroup.add(shutter);

        const lensOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.045, 14), mat('#94a3b8', 0.25, 0.78));
        lensOuter.rotation.x = Math.PI / 2;
        lensOuter.position.set(0.008, 0.125, 0.28 * bSpec.torsoX);
        bodyGroup.add(lensOuter);

        const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.048, 12), mat('#090d16', 0.06, 0.92));
        lensGlass.rotation.x = Math.PI / 2;
        lensGlass.position.set(0.008, 0.125, 0.284 * bSpec.torsoX);
        bodyGroup.add(lensGlass);
      } else if (cfg.accessory === 'scarf') {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.052, 10, seg(24, 14)), fabricMat(cfg.accentColor, 0.88));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.345, 0);
        bodyGroup.add(ring);

        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.23, 0.036), fabricMat(cfg.accentColor, 0.88));
        tail.position.set(0.11, 0.20, 0.21 * bSpec.torsoX);
        tail.rotation.z = 0.15;
        bodyGroup.add(tail);

        [-0.03, 0, 0.03].forEach((fx) => {
          const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.045, 6), whiteMat);
          fringe.position.set(0.13 + fx, 0.075, 0.21 * bSpec.torsoX);
          bodyGroup.add(fringe);
        });
      } else if (cfg.accessory === 'crossbody') {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24 * bSpec.torsoX, 0.015, 6, 22), leatherMat);
        strap.rotation.y = Math.PI / 2.2;
        strap.rotation.z = 0.65;
        strap.scale.set(0.95, 1.12, 0.82);
        strap.position.set(0.02, 0.14, 0);
        bodyGroup.add(strap);

        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.075), leatherMat);
        bag.position.set(0.22 * bSpec.torsoX, -0.02, 0.08);
        bag.rotation.y = 0.55;
        bag.castShadow = true;
        bodyGroup.add(bag);

        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, 0.018), goldMat);
        clasp.position.set(0.255 * bSpec.torsoX, -0.01, 0.105);
        clasp.rotation.y = 0.55;
        bodyGroup.add(clasp);
      } else if (cfg.accessory === 'art_tube') {
        // 建築師／畫家斜背圓筒畫筒
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.52, 14), mat('#1e293b', 0.45, 0.2));
        tube.position.set(-0.04, 0.18, -0.25 * bSpec.torsoX);
        tube.rotation.z = -0.58;
        tube.castShadow = true;
        bodyGroup.add(tube);
        const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.06, 14), accentMat);
        capTop.position.set(0.11, 0.39, -0.25 * bSpec.torsoX);
        capTop.rotation.z = -0.58;
        bodyGroup.add(capTop);
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.235 * bSpec.torsoX, 0.013, 6, 20), leatherMat);
        strap.rotation.y = Math.PI / 2.2;
        strap.rotation.z = -0.62;
        strap.position.set(0, 0.15, 0);
        bodyGroup.add(strap);
      } else if (cfg.accessory === 'tote_bag') {
        // 側肩帆布托特包
        const tote = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.22, 0.22), fabricMat('#f5f0e6', 0.88));
        tote.position.set(0.26 * bSpec.torsoX, -0.02, -0.02);
        tote.castShadow = true;
        bodyGroup.add(tote);
        const toteBand = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.055, 0.225), accentMat);
        toteBand.position.set(0.26 * bSpec.torsoX, 0.02, -0.02);
        bodyGroup.add(toteBand);
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI), leatherMat);
        handle.rotation.y = Math.PI / 2;
        handle.position.set(0.26 * bSpec.torsoX, 0.11, -0.02);
        bodyGroup.add(handle);
      } else if (cfg.accessory === 'capelet') {
        // 文青雙色小斗篷
        const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.32 * bSpec.torsoX, 0.24, seg(26, 14), 1, true), fabricMat(cfg.accentColor, 0.84));
        cape.material.side = THREE.DoubleSide;
        cape.position.set(0, 0.25, 0);
        cape.castShadow = true;
        bodyGroup.add(cape);
        const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), goldMat);
        clasp.position.set(0, 0.34, 0.175 * bSpec.torsoX);
        bodyGroup.add(clasp);
      }

      // --- 頭部 Pivot（含動態眨眼眼皮蓋片） ---
      const headPivot = new THREE.Group();
      headPivot.name = 'headPivot';
      headPivot.position.set(0, 0.36, 0);
      headPivot.scale.setScalar(bSpec.headScale * Q_HEAD);
      bodyGroup.add(headPivot);

      const faceTex = anime.createFaceTexture(cfg);
      const headMesh = new THREE.Mesh(
        createChibiHeadGeometry(0.325),
        new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.70, metalness: 0.02 })
      );
      headMesh.position.set(0, 0.295, 0);
      headMesh.rotation.y = -Math.PI / 2;
      headMesh.castShadow = true;
      headMesh.receiveShadow = true;
      headPivot.add(headMesh);

      // 自動眨眼眼皮（平滑貼合眼部弧面，平時縮放 Y=0.01，眨眼瞬間展開覆蓋眼睛）
      [-1, 1].forEach((side) => {
        const lid = anime.createEyelid(side, skinMat);
        lid.name = side === -1 ? 'leftEyelid' : 'rightEyelid';
        headPivot.add(lid);
      });

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.030, 12, 12), noseMat);
      nose.scale.set(0.5, 0.38, 0.5);
      nose.position.set(0, 0.214, 0.348);
      nose.userData.noOutline = true;
      headPivot.add(nose);

      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), skinMat);
        ear.scale.set(0.55, 1.0, 0.85);
        ear.position.set(side * 0.345, 0.265, 0.0);
        headPivot.add(ear);

        const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), innerEarMat);
        innerEar.scale.set(0.45, 0.85, 0.7);
        innerEar.position.set(side * 0.352, 0.262, 0.015);
        headPivot.add(innerEar);
      });

      // --- 動畫風髮型 ---
      const hairGroup = new THREE.Group();
      hairGroup.name = 'hairGroup';
      headPivot.add(hairGroup);
      anime.buildHair(cfg, hairGroup, hairMat, accentMat);

      // --- 精品 3D 帽子 ---
      const hatGroup = new THREE.Group();
      hatGroup.name = 'hatGroup';
      headPivot.add(hatGroup);

      if (cfg.hatStyle === 'curator_cap') {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.295, 0.165, seg(28, 16)), hatMat);
        crown.position.set(0, 0.675, -0.01);
        crown.rotation.x = -0.08;
        crown.castShadow = true;
        hatGroup.add(crown);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.058, seg(28, 16)), mat('#0f172a', 0.32, 0.25));
        band.position.set(0, 0.595, -0.01);
        band.rotation.x = -0.08;
        hatGroup.add(band);
        const goldCord = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.012, 8, seg(26, 14), Math.PI), goldMat);
        goldCord.rotation.x = Math.PI / 2 - 0.08;
        goldCord.position.set(0, 0.578, 0.01);
        hatGroup.add(goldCord);
        const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.315, 0.024, seg(22, 12), 1, false, -0.92, 1.84), mat('#0b1120', 0.12, 0.55));
        visor.position.set(0, 0.568, 0.175);
        visor.rotation.x = 0.20;
        hatGroup.add(visor);
        const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 12), goldMat);
        emblem.scale.set(1.15, 1.0, 0.45);
        emblem.position.set(0, 0.665, 0.31);
        hatGroup.add(emblem);
        [-1, 1].forEach((side) => {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.014), goldMat);
          wing.position.set(side * 0.055, 0.668, 0.302);
          wing.rotation.z = side * 0.25;
          hatGroup.add(wing);
        });
      } else if (cfg.hatStyle === 'baseball') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.358, seg(26, 14), seg(16, 10), 0, Math.PI * 2, 0, Math.PI * 0.46), hatMat);
        dome.scale.set(1.06, 0.92, 1.05);
        dome.position.set(0, 0.36, 0);
        dome.castShadow = true;
        hatGroup.add(dome);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.024, seg(20, 12), 1, false, -0.95, 1.9), fabricMat(shadeHex(cfg.hatColor, -18)));
        brim.position.set(0, 0.50, 0.175);
        brim.rotation.x = 0.14;
        hatGroup.add(brim);
        const topBtn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), accentMat);
        topBtn.position.set(0, 0.69, 0);
        hatGroup.add(topBtn);
      } else if (cfg.hatStyle === 'bucket') {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.325, 0.175, seg(26, 14)), hatMat);
        crown.position.set(0, 0.63, 0);
        crown.castShadow = true;
        hatGroup.add(crown);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.455, 0.078, seg(28, 14), 1, true), hatMat);
        brim.material.side = THREE.DoubleSide;
        brim.position.set(0, 0.53, 0);
        hatGroup.add(brim);
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.018, 8, seg(26, 14)), accentMat);
        ribbon.rotation.x = Math.PI / 2;
        ribbon.position.set(0, 0.565, 0);
        hatGroup.add(ribbon);
      } else if (cfg.hatStyle === 'beret') {
        const disc = new THREE.Mesh(new THREE.SphereGeometry(0.355, seg(26, 14), seg(16, 10)), hatMat);
        disc.scale.set(1.08, 0.38, 1.05);
        disc.position.set(0.05, 0.635, -0.02);
        disc.rotation.z = -0.18;
        disc.castShadow = true;
        hatGroup.add(disc);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.075, 8), hatMat);
        stem.position.set(0.08, 0.775, -0.02);
        stem.rotation.z = -0.25;
        hatGroup.add(stem);
      } else if (cfg.hatStyle === 'beanie') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.358, seg(26, 14), seg(16, 10), 0, Math.PI * 2, 0, Math.PI * 0.48), hatMat);
        dome.scale.set(1.05, 0.98, 1.04);
        dome.position.set(0, 0.36, 0);
        dome.castShadow = true;
        hatGroup.add(dome);
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.338, 0.048, 10, seg(26, 14)), fabricMat(shadeHex(cfg.hatColor, -15)));
        cuff.rotation.x = Math.PI / 2;
        cuff.position.set(0, 0.51, 0);
        hatGroup.add(cuff);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), accentMat);
        pom.position.set(0, 0.735, -0.02);
        hatGroup.add(pom);
      } else if (cfg.hatStyle === 'headphones') {
        // 頭戴式復古耳機（金屬頭樑＋雙側大耳罩）
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.375, 0.026, 10, seg(26, 14), Math.PI), hatMat);
        band.position.set(0, 0.31, 0);
        band.castShadow = true;
        hatGroup.add(band);
        [-1, 1].forEach((side) => {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.068, 16), hatMat);
          cup.rotation.z = Math.PI / 2;
          cup.position.set(side * 0.38, 0.27, 0);
          cup.castShadow = true;
          hatGroup.add(cup);
          const pad = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.024, 8, 16), mat('#1e293b', 0.65));
          pad.rotation.y = Math.PI / 2;
          pad.position.set(side * 0.35, 0.27, 0);
          hatGroup.add(pad);
        });
      } else if (cfg.hatStyle === 'straw_hat') {
        // 夏日草編遮陽帽
        const strawMat = fabricMat('#e7c888', 0.88);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.15, seg(26, 14)), strawMat);
        crown.position.set(0, 0.62, 0);
        crown.castShadow = true;
        hatGroup.add(crown);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 0.045, seg(32, 16), 1, true), strawMat);
        brim.material.side = THREE.DoubleSide;
        brim.position.set(0, 0.54, 0);
        hatGroup.add(brim);
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.318, 0.022, 8, seg(26, 14)), accentMat);
        ribbon.rotation.x = Math.PI / 2;
        ribbon.position.set(0, 0.565, 0);
        hatGroup.add(ribbon);
      } else if (cfg.hatStyle === 'cat_ears') {
        // 可愛貓耳髮箍
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.018, 8, seg(24, 14), Math.PI), hatMat);
        band.position.set(0, 0.32, 0.02);
        hatGroup.add(band);
        [-1, 1].forEach((side) => {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.17, 4), hatMat);
          ear.position.set(side * 0.22, 0.66, 0.03);
          ear.rotation.z = -side * 0.32;
          ear.castShadow = true;
          hatGroup.add(ear);
          const inner = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.11, 4), mat('#fda4af', 0.7));
          inner.position.set(side * 0.215, 0.65, 0.055);
          inner.rotation.z = -side * 0.32;
          hatGroup.add(inner);
        });
      } else if (cfg.hatStyle === 'sailor_hat') {
        // 經典白色水手帽（上翻圓筒帽沿＋海軍藍緞帶）
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, seg(24, 14), seg(14, 10), 0, Math.PI * 2, 0, Math.PI * 0.45), whiteMat);
        dome.position.set(0, 0.40, 0);
        dome.castShadow = true;
        hatGroup.add(dome);
        const brim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.055, 10, seg(26, 14)), whiteMat);
        brim.rotation.x = Math.PI / 2;
        brim.position.set(0, 0.56, 0);
        hatGroup.add(brim);
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.016, 8, seg(26, 14)), mat('#1e3a8a', 0.5));
        ribbon.rotation.x = Math.PI / 2;
        ribbon.position.set(0, 0.525, 0);
        hatGroup.add(ribbon);
      } else if (cfg.hatStyle === 'whale_hood') {
        // Q 版藍鯨造型頭套（藍鯨圓頂＋小胸鰭＋頭頂雙水柱！）
        const whaleMat = mat(cfg.hatColor || '#0284c7', 0.65, 0.05);
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.385, seg(26, 14), seg(18, 12), 0, Math.PI * 2, 0, Math.PI * 0.56), whaleMat);
        hood.scale.set(1.08, 0.98, 1.12);
        hood.position.set(0, 0.34, -0.02);
        hood.rotation.x = -0.32;
        hood.castShadow = true;
        hatGroup.add(hood);
        [-1, 1].forEach((side) => {
          const fin = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), whaleMat);
          fin.scale.set(1.2, 0.4, 0.7);
          fin.position.set(side * 0.39, 0.48, 0.02);
          fin.rotation.z = side * 0.45;
          hatGroup.add(fin);
          const wEye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), mat('#0f172a', 0.2));
          wEye.position.set(side * 0.16, 0.59, 0.31);
          hatGroup.add(wEye);
        });
        // 頭頂可愛小噴水柱
        [-1, 1].forEach((side) => {
          const spout = new THREE.Mesh(createHairStrand([[0, 0.68, 0.02], [side * 0.05, 0.79, 0.02], [side * 0.12, 0.75, 0.02]], 0.026, 0.012), mat('#7dd3fc', 0.25, 0.1));
          hatGroup.add(spout);
        });
      } else if (cfg.hatStyle === 'jelly_hood') {
        // Q 版夢幻水母頭套（半透明果凍傘帽＋垂墜小觸手！）
        const jellyMat = new THREE.MeshStandardMaterial({ color: cfg.hatColor || '#c084fc', roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.84 });
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.41, seg(26, 14), seg(16, 10), 0, Math.PI * 2, 0, Math.PI * 0.50), jellyMat);
        bell.scale.set(1.06, 0.82, 1.06);
        bell.position.set(0, 0.44, 0);
        bell.castShadow = true;
        hatGroup.add(bell);
        const frill = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.032, 8, seg(28, 14)), jellyMat);
        frill.rotation.x = Math.PI / 2;
        frill.position.set(0, 0.45, 0);
        hatGroup.add(frill);
        for (let t = 0; t < 6; t++) {
          const ang = (t / 6) * Math.PI * 2 + 0.5;
          if (Math.sin(ang) > 0.55) continue; // 不遮臉
          const tx = Math.cos(ang) * 0.36, tz = Math.sin(ang) * 0.36;
          const tentacle = new THREE.Mesh(createCapsuleGeometry(0.022, 0.22, 4, 8), jellyMat);
          tentacle.position.set(tx, 0.30, tz);
          hatGroup.add(tentacle);
        }
      } else if (cfg.hatStyle === 'penguin_hood') {
        // Q 版企鵝造型頭套（深藍黑頭套＋白臉頰邊＋橘黃小鳥喙！）
        const pMat = mat('#1e293b', 0.68);
        const hood = new THREE.Mesh(new THREE.SphereGeometry(0.38, seg(26, 14), seg(18, 12), 0, Math.PI * 2, 0, Math.PI * 0.56), pMat);
        hood.scale.set(1.06, 0.98, 1.08);
        hood.position.set(0, 0.34, -0.02);
        hood.rotation.x = -0.34;
        hood.castShadow = true;
        hatGroup.add(hood);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.095, 8), mat('#f97316', 0.45));
        beak.rotation.x = Math.PI / 2.2;
        beak.position.set(0, 0.58, 0.34);
        hatGroup.add(beak);
        [-1, 1].forEach((side) => {
          const pEye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), whiteMat);
          pEye.position.set(side * 0.11, 0.62, 0.31);
          hatGroup.add(pEye);
        });
      } else if (cfg.hatStyle === 'shell_clip') {
        // 側邊貝殼＋海星髮夾
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mat('#f59e0b', 0.4, 0.2));
        star.scale.set(1.1, 1.1, 0.35);
        star.position.set(0.24, 0.52, 0.22);
        star.rotation.set(-0.3, 0.55, 0.2);
        hatGroup.add(star);
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mat('#fbcfe8', 0.35, 0.15));
        shell.scale.set(1.15, 0.9, 0.45);
        shell.position.set(0.15, 0.56, 0.27);
        shell.rotation.set(-0.35, 0.35, -0.2);
        hatGroup.add(shell);
      } else if (cfg.hatStyle === 'dive_goggles') {
        // 戴在額頭上的潛水蛙鏡（雙透明框＋矽膠頭帶）
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.024, 8, seg(26, 14)), mat('#0f172a', 0.55));
        strap.rotation.x = Math.PI / 2 - 0.18;
        strap.position.set(0, 0.50, -0.01);
        hatGroup.add(strap);
        const maskFrame = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.125, 0.065), mat(cfg.hatColor || '#38bdf8', 0.35, 0.15));
        maskFrame.position.set(0, 0.535, 0.32);
        maskFrame.rotation.x = -0.28;
        hatGroup.add(maskFrame);
        const maskLens = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.088, 0.072), new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.55 }));
        maskLens.position.set(0, 0.535, 0.325);
        maskLens.rotation.x = -0.28;
        hatGroup.add(maskLens);
      }

      // --- 頭頂 3D 漂浮情緒標記（人物表現亮點） ---
      if (cfg.mood && cfg.mood !== 'none') {
        const moodGroup = new THREE.Group();
        moodGroup.name = 'moodPivot';
        moodGroup.position.set(0.24, 0.86, 0.08);
        if (cfg.mood === 'heart') {
          const hMat = mat('#f43f5e', 0.3, 0.15);
          [-0.04, 0.04].forEach((hx) => {
            const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), hMat);
            lobe.position.set(hx, 0.03, 0);
            moodGroup.add(lobe);
          });
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.11, 10), hMat);
          tip.rotation.x = Math.PI;
          tip.position.set(0, -0.025, 0);
          moodGroup.add(tip);
        } else if (cfg.mood === 'sparkle') {
          const sMat = mat('#fde047', 0.2, 0.6);
          const v = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), sMat);
          v.scale.set(0.45, 1.3, 0.45);
          moodGroup.add(v);
          const h = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), sMat);
          h.scale.set(1.3, 0.45, 0.45);
          moodGroup.add(h);
        } else if (cfg.mood === 'music') {
          const mMat = mat('#38bdf8', 0.25, 0.3);
          const noteHead = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), mMat);
          noteHead.scale.set(1.2, 0.9, 0.7);
          noteHead.position.set(-0.02, -0.03, 0);
          moodGroup.add(noteHead);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), mMat);
          stem.position.set(0.02, 0.04, 0);
          moodGroup.add(stem);
          const flag = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.028, 0.018), mMat);
          flag.position.set(0.05, 0.10, 0);
          flag.rotation.z = -0.3;
          moodGroup.add(flag);
        } else if (cfg.mood === 'idea') {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), mat('#facc15', 0.18, 0.2));
          bulb.position.y = 0.03;
          moodGroup.add(bulb);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.045, 10), mat('#94a3b8', 0.3, 0.7));
          base.position.y = -0.05;
          moodGroup.add(base);
        } else if (cfg.mood === 'question') {
          const qMat = mat('#a855f7', 0.3, 0.2);
          const hook = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.018, 8, 16, Math.PI * 1.45), qMat);
          hook.position.set(0, 0.045, 0);
          hook.rotation.z = -0.35;
          moodGroup.add(hook);
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), qMat);
          dot.position.set(0, -0.055, 0);
          moodGroup.add(dot);
        }
        headPivot.add(moodGroup);
      }

      // --- 3D 眼鏡（含鏡腳與反射鏡片） ---
      if (cfg.glasses && cfg.glasses !== 'none') {
        const gGroup = new THREE.Group();
        gGroup.position.set(0, 0.248, 0);
        const frameMat = cfg.glasses === 'round' ? goldMat : mat('#1e293b', 0.24, 0.55);
        const lensMat = cfg.glasses === 'shades'
          ? new THREE.MeshStandardMaterial({ color: '#0b1120', roughness: 0.08, metalness: 0.82 })
          : new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.08 });

        [-1, 1].forEach((side) => {
          // 每個鏡片各自順著臉的弧度轉向外側
          const eye = new THREE.Group();
          eye.position.set(side * 0.152, 0, 0.34);
          eye.rotation.y = side * 0.42;
          gGroup.add(eye);
          if (cfg.glasses === 'round') {
            eye.add(new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.0062, 6, seg(32, 30)), frameMat));
            eye.add(new THREE.Mesh(new THREE.CircleGeometry(0.094, seg(24, 24)), lensMat));
          } else {
            [[0, 0.07, 0.19, 0.012], [0, -0.07, 0.19, 0.012], [-0.089, 0, 0.012, 0.15], [0.089, 0, 0.012, 0.15]].forEach(([ox, oy, bw, bh]) => {
              const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.012), frameMat);
              bar.position.set(ox, oy, 0);
              eye.add(bar);
            });
            eye.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.006), lensMat));
          }
          const temple = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.011, 0.3), frameMat);
          temple.position.set(side * 0.298, 0.012, 0.155);
          temple.rotation.y = -side * 0.34;
          gGroup.add(temple);
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.008, 0.008), frameMat);
        bridge.position.set(0, 0.016, 0.38);
        gGroup.add(bridge);
        headPivot.add(gGroup);
      }

      // --- 10 關節四肢系統（上臂->手肘->前臂；大腿->膝蓋->小腿） ---
      const makeArm = (armName, elbowName, side) => {
        const armPivot = new THREE.Group();
        armPivot.name = armName;
        armPivot.position.set(side * 0.285 * bSpec.torsoX, 0.275, 0);

        // 上臂
        const upperArm = new THREE.Mesh(anime.createLimbGeometry(0.072, 0.059, 0.115), shirtMat);
        upperArm.castShadow = true;
        armPivot.add(upperArm);

        // 手肘關節 Pivot（自然彎折不漏縫）
        const elbowPivot = new THREE.Group();
        elbowPivot.name = elbowName;
        elbowPivot.position.set(0, -0.115, 0);
        armPivot.add(elbowPivot);

        const forearm = new THREE.Mesh(anime.createLimbGeometry(0.059, 0.052, 0.088), shirtMat);
        forearm.castShadow = true;
        elbowPivot.add(forearm);

        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.013, 8, 16), whiteMat);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.082;
        elbowPivot.add(cuff);

        if (side === -1 && (cfg.outfitStyle === 'suit' || cfg.outfitStyle === 'casual' || cfg.outfitStyle === 'trench')) {
          const watchBand = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.009, 6, 14), leatherMat);
          watchBand.rotation.x = Math.PI / 2;
          watchBand.position.y = -0.10;
          elbowPivot.add(watchBand);
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.012, 10), goldMat);
          dial.rotation.z = Math.PI / 2;
          dial.position.set(-0.062, -0.10, 0);
          elbowPivot.add(dial);
        }

        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, seg(16, 10), seg(14, 10)), skinMat);
        hand.position.y = -0.135;
        hand.castShadow = true;
        elbowPivot.add(hand);

        // Q版圓球手：不做拇指

        // 左手持物道具（精準掛載於前臂手掌端）
        if (side === -1 && cfg.prop === 'guidebook') {
          const book = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.165, 0.125), accentMat);
          book.position.set(-0.042, -0.155, 0.045);
          book.rotation.x = 0.25;
          book.castShadow = true;
          elbowPivot.add(book);
          const pages = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.155, 0.118), whiteMat);
          pages.position.set(-0.042, -0.155, 0.052);
          pages.rotation.x = 0.25;
          elbowPivot.add(pages);
        } else if (side === -1 && cfg.prop === 'coffee') {
          const cupGroup = new THREE.Group();
          cupGroup.position.set(-0.02, -0.145, 0.072);
          cupGroup.rotation.x = 0.15;
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.033, 0.122, 14), whiteMat);
          cup.castShadow = true;
          cupGroup.add(cup);
          const sleeveWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.046, 14), mat('#c28e5c', 0.85));
          cupGroup.add(sleeveWrap);
          const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.047, 0.022, 14), mat('#1f2937', 0.35));
          lid.position.y = 0.068;
          cupGroup.add(lid);
          elbowPivot.add(cupGroup);
        } else if (side === -1 && cfg.prop === 'smartphone') {
          const phone = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.125, 0.012), mat('#1e293b', 0.22, 0.55));
          phone.position.set(-0.02, -0.145, 0.068);
          phone.rotation.x = -0.35;
          elbowPivot.add(phone);
          const screen = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.108, 0.014), mat('#38bdf8', 0.1, 0.2));
          screen.position.set(-0.02, -0.145, 0.068);
          screen.rotation.x = -0.35;
          elbowPivot.add(screen);
        } else if (side === -1 && cfg.prop === 'palette') {
          const pal = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 16), mat('#deb887', 0.72));
          pal.scale.set(1.15, 1, 0.85);
          pal.position.set(-0.04, -0.155, 0.065);
          pal.rotation.x = 0.55;
          elbowPivot.add(pal);
          [['#ef4444', -0.05, 0.04], ['#facc15', 0.0, 0.06], ['#3b82f6', 0.05, 0.03], ['#22c55e', 0.04, -0.03]].forEach(([c, px, pz]) => {
            const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), mat(c, 0.4));
            dot.position.set(-0.04 + px, -0.145 + pz * 0.5, 0.065 + pz);
            elbowPivot.add(dot);
          });
        } else if (side === -1 && cfg.prop === 'magnifying') {
          const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.12, 10), leatherMat);
          handle.position.set(-0.02, -0.155, 0.065);
          handle.rotation.x = 0.6;
          elbowPivot.add(handle);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 18), goldMat);
          rim.position.set(-0.02, -0.085, 0.13);
          rim.rotation.x = -0.3;
          elbowPivot.add(rim);
          const glass = new THREE.Mesh(new THREE.CircleGeometry(0.062, 16), new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.05, transparent: true, opacity: 0.35 }));
          glass.position.set(-0.02, -0.085, 0.13);
          glass.rotation.x = -0.3;
          elbowPivot.add(glass);
        } else if (side === -1 && cfg.prop === 'umbrella') {
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), mat('#334155', 0.4));
          shaft.position.set(-0.03, -0.24, 0.05);
          shaft.rotation.x = 0.25;
          elbowPivot.add(shaft);
          const folded = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.26, 10), accentMat);
          folded.rotation.x = Math.PI + 0.25;
          folded.position.set(-0.03, -0.27, 0.06);
          elbowPivot.add(folded);
        } else if (side === 1 && cfg.prop === 'fish_net') {
          // 館長小撈網（右手持握）
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.42, 8), mat('#0284c7', 0.4));
          pole.position.set(0.02, -0.18, 0.18);
          pole.rotation.x = Math.PI / 2.6;
          elbowPivot.add(pole);
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 8, 18), mat('#facc15', 0.35));
          hoop.position.set(0.02, -0.10, 0.44);
          hoop.rotation.x = Math.PI / 2.2;
          elbowPivot.add(hoop);
          const meshBag = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.7, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
          meshBag.rotation.x = Math.PI;
          meshBag.position.set(0.02, -0.10, 0.44);
          elbowPivot.add(meshBag);
        } else if (side === -1 && cfg.prop === 'feed_box') {
          // 館長飼料盒（左手）
          const box = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.052, 0.115, 14), mat('#0284c7', 0.45));
          box.position.set(-0.02, -0.15, 0.075);
          box.rotation.x = 0.2;
          elbowPivot.add(box);
          const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.059, 0.026, 14), mat('#f97316', 0.4));
          lid.position.set(-0.02, -0.085, 0.088);
          lid.rotation.x = 0.2;
          elbowPivot.add(lid);
        } else if (side === -1 && cfg.prop === 'clipboard') {
          // 館長巡館紀錄板（木質寫字板＋白紙＋金屬夾）
          const board = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.19, 0.014), leatherMat);
          board.position.set(-0.03, -0.15, 0.085);
          board.rotation.set(-0.55, 0.2, 0.1);
          elbowPivot.add(board);
          const paper = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.16, 0.016), whiteMat);
          paper.position.set(-0.03, -0.15, 0.086);
          paper.rotation.set(-0.55, 0.2, 0.1);
          elbowPivot.add(paper);
          const clip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.022), goldMat);
          clip.position.set(-0.02, -0.075, 0.125);
          clip.rotation.set(-0.55, 0.2, 0.1);
          elbowPivot.add(clip);
        } else if (side === 1 && cfg.prop === 'mini_camera') {
          // 遊客手持迷你相機（右手）
          const cam = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075, 0.045), mat('#334155', 0.35, 0.3));
          cam.position.set(0.02, -0.14, 0.075);
          elbowPivot.add(cam);
          const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.035, 14), mat('#0f172a', 0.1, 0.8));
          lens.rotation.x = Math.PI / 2;
          lens.position.set(0.02, -0.14, 0.105);
          elbowPivot.add(lens);
        } else if (side === 1 && cfg.prop === 'sea_salt_drink') {
          // 遊客海鹽飲料杯（漸層海洋藍＋透明圓蓋＋吸管，配合 drink 動作！）
          const cupG = new THREE.Group();
          cupG.position.set(0.02, -0.14, 0.078);
          const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.115, 14), mat('#38bdf8', 0.18, 0.1));
          cupG.add(drink);
          const cream = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.044, 0.026, 14), whiteMat);
          cream.position.y = 0.052;
          cupG.add(cream);
          const domeLid = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.45 }));
          domeLid.position.y = 0.062;
          cupG.add(domeLid);
          const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 6), mat('#f43f5e', 0.4));
          straw.position.set(0.01, 0.10, 0);
          straw.rotation.z = -0.18;
          cupG.add(straw);
          elbowPivot.add(cupG);
        }

        armPivot.rotation.z = side * 0.2;
        bodyGroup.add(armPivot);
      };

      makeArm('leftArmPivot', 'leftElbowPivot', -1);
      makeArm('rightArmPivot', 'rightElbowPivot', 1);

      const makeLeg = (legName, kneeName, side) => {
        const legPivot = new THREE.Group();
        legPivot.name = legName;
        legPivot.position.set(side * 0.115 * bSpec.torsoX, -0.12, 0);

        const legMat = (cfg.outfitStyle === 'dress' || cfg.outfitStyle === 'beach_dress') ? skinMat : pantsMat;

        // 大腿
        // Q版短腿：大腿、小腿變短變圓
        const thigh = new THREE.Mesh(anime.createLimbGeometry(0.094, 0.082, 0.11), legMat);
        thigh.castShadow = true;
        legPivot.add(thigh);

        // 膝蓋關節 Pivot（坐下時小腿自然垂直下垂！）
        const kneePivot = new THREE.Group();
        kneePivot.name = kneeName;
        kneePivot.position.set(0, -0.11, 0);
        legPivot.add(kneePivot);

        const calf = new THREE.Mesh(anime.createLimbGeometry(0.082, 0.076, 0.085), legMat);
        calf.castShadow = true;
        kneePivot.add(calf);

        if (cfg.outfitStyle === 'overalls' || cfg.outfitStyle === 'casual') {
          const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.015, 6, 14), mat(shadeHex(cfg.pantsColor, 18), 0.85));
          cuff.rotation.x = Math.PI / 2;
          cuff.position.y = -0.06;
          kneePivot.add(cuff);
        }

        const isRainBoot = cfg.outfitStyle === 'keeper_apron';
        const sock = new THREE.Mesh(
          new THREE.CylinderGeometry(isRainBoot ? 0.09 : 0.08, isRainBoot ? 0.088 : 0.082, isRainBoot ? 0.11 : 0.05, 14),
          isRainBoot ? mat(cfg.shoeColor || '#ca8a04', 0.22, 0.12) : whiteMat
        );
        sock.position.y = isRainBoot ? -0.1 : -0.09;
        kneePivot.add(sock);

        // 圓胖鞋
        const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.1, seg(18, 12), seg(14, 10)), shoeMat);
        shoe.scale.set(1.0, 0.78, 1.32);
        shoe.position.set(0, -0.155, 0.036);
        shoe.castShadow = true;
        kneePivot.add(shoe);

        const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.1, 0.034, seg(18, 12)), whiteMat);
        sole.scale.set(1.0, 1, 1.3);
        sole.position.set(0, -0.212, 0.036);
        kneePivot.add(sole);

        if (cfg.outfitStyle === 'suit' || cfg.outfitStyle === 'dress' || cfg.outfitStyle === 'trench') {
          const loaferBar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.014, 0.022), goldMat);
          loaferBar.position.set(0, -0.11, 0.1);
          loaferBar.rotation.x = 0.35;
          kneePivot.add(loaferBar);
        } else {
          [0.068, 0.105].forEach((lz, i) => {
            const lace = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.012, 0.015), whiteMat);
            lace.position.set(0, -0.11 - i * 0.014, lz + 0.006);
            lace.rotation.x = 0.35;
            kneePivot.add(lace);
          });
        }

        bodyGroup.add(legPivot);
      };

      makeLeg('leftLegPivot', 'leftKneePivot', -1);
      makeLeg('rightLegPivot', 'rightKneePivot', 1);

      return root;
    }

    // =========================================================================
    // 5. 八段展館標準動畫（支援 10 關節自然彎曲＋自動眨眼軌道）
    // =========================================================================
    function quatTrack(nodeName, times, eulerTriples) {
      const values = [];
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      for (const [rx, ry, rz] of eulerTriples) {
        e.set(rx, ry, rz, 'XYZ');
        q.setFromEuler(e);
        values.push(q.x, q.y, q.z, q.w);
      }
      return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
    }

    function blinkTracks(duration) {
      const b1 = Math.max(0.4, duration * 0.65);
      const t = [0, b1, b1 + 0.07, b1 + 0.15, duration];
      const vals = [1, 0.01, 1,  1, 0.01, 1,  1, 1, 1,  1, 0.01, 1,  1, 0.01, 1];
      return [
        new THREE.VectorKeyframeTrack('leftEyelid.scale', t, vals),
        new THREE.VectorKeyframeTrack('rightEyelid.scale', t, vals)
      ];
    }

    function createDefaultAnimations() {
      // 1. 待機 Idle (2.4s，含自然眨眼與微彎手肘)
      const idleT = [0, 0.6, 1.2, 1.8, 2.4];
      const idleClip = new THREE.AnimationClip('idle', 2.4, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', idleT, [
          0, 0.56, 0,  0, 0.582, 0,  0, 0.56, 0,  0, 0.582, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', idleT, [[0,0,0], [0.03,0.06,0.02], [0,0,0], [0.03,-0.06,-0.02], [0,0,0]]),
        quatTrack('leftArmPivot', idleT, [[0,0,-0.22], [0,0,-0.27], [0,0,-0.22], [0,0,-0.27], [0,0,-0.22]]),
        quatTrack('rightArmPivot', idleT, [[0,0,0.22], [0,0,0.27], [0,0,0.22], [0,0,0.27], [0,0,0.22]]),
        quatTrack('leftElbowPivot', [0, 2.4], [[-0.18,0,0], [-0.18,0,0]]),
        quatTrack('rightElbowPivot', [0, 2.4], [[-0.18,0,0], [-0.18,0,0]]),
        quatTrack('leftLegPivot', [0, 2.4], [[0,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', [0, 2.4], [[0,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', [0, 2.4], [[0,0,0], [0,0,0]]),
        quatTrack('rightKneePivot', [0, 2.4], [[0,0,0], [0,0,0]]),
        ...blinkTracks(2.4)
      ]);

      // 2. 走路 Walk (0.8s，含膝蓋自然彎曲與手肘擺動)
      const walkT = [0, 0.2, 0.4, 0.6, 0.8];
      const walkClip = new THREE.AnimationClip('walk', 0.8, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', walkT, [
          0, 0.56, 0,  0, 0.612, 0,  0, 0.56, 0,  0, 0.612, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', walkT, [[0,0,0], [0.03,0,0.04], [0,0,0], [0.03,0,-0.04], [0,0,0]]),
        quatTrack('leftLegPivot', walkT, [[0,0,0], [-0.58,0,0], [0,0,0], [0.48,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', walkT, [[0,0,0], [0.48,0,0], [0,0,0], [-0.58,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', walkT, [[0.08,0,0], [0.12,0,0], [0.35,0,0], [0.42,0,0], [0.08,0,0]]),
        quatTrack('rightKneePivot', walkT, [[0.35,0,0], [0.42,0,0], [0.08,0,0], [0.12,0,0], [0.35,0,0]]),
        quatTrack('leftArmPivot', walkT, [[0,0,-0.1], [0.46,0,-0.1], [0,0,-0.1], [-0.48,0,-0.1], [0,0,-0.1]]),
        quatTrack('rightArmPivot', walkT, [[0,0,0.1], [-0.48,0,0.1], [0,0,0.1], [0.46,0,0.1], [0,0,0.1]]),
        quatTrack('leftElbowPivot', walkT, [[-0.25,0,0], [-0.15,0,0], [-0.25,0,0], [-0.45,0,0], [-0.25,0,0]]),
        quatTrack('rightElbowPivot', walkT, [[-0.25,0,0], [-0.45,0,0], [-0.25,0,0], [-0.15,0,0], [-0.25,0,0]])
      ]);

      // 3. 坐下 Sit (1.6s，大腿前平＋膝蓋 90° 自然垂腿！)
      const sitT = [0, 0.8, 1.6];
      const sitClip = new THREE.AnimationClip('sit', 1.6, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', sitT, [
          0, 0.43, 0.02,  0, 0.442, 0.02,  0, 0.43, 0.02
        ]),
        quatTrack('leftLegPivot', sitT, [[-1.46, 0.08, 0], [-1.46, 0.08, 0], [-1.46, 0.08, 0]]),
        quatTrack('rightLegPivot', sitT, [[-1.46, -0.08, 0], [-1.46, -0.08, 0], [-1.46, -0.08, 0]]),
        quatTrack('leftKneePivot', sitT, [[1.38, 0, 0], [1.38, 0, 0], [1.38, 0, 0]]),
        quatTrack('rightKneePivot', sitT, [[1.38, 0, 0], [1.38, 0, 0], [1.38, 0, 0]]),
        quatTrack('leftArmPivot', sitT, [[-0.38, 0, -0.10], [-0.35, 0, -0.10], [-0.38, 0, -0.10]]),
        quatTrack('rightArmPivot', sitT, [[-0.38, 0, 0.10], [-0.35, 0, 0.10], [-0.38, 0, 0.10]]),
        quatTrack('leftElbowPivot', sitT, [[-0.55, 0, 0], [-0.55, 0, 0], [-0.55, 0, 0]]),
        quatTrack('rightElbowPivot', sitT, [[-0.55, 0, 0], [-0.55, 0, 0], [-0.55, 0, 0]]),
        quatTrack('headPivot', sitT, [[0.03, 0, 0], [0.06, 0.06, 0.02], [0.03, 0, 0]]),
        ...blinkTracks(1.6)
      ]);

      // 4. 揮手 Wave (0.9s，舉臂＋手肘靈活揮動)
      const waveT = [0, 0.225, 0.45, 0.675, 0.9];
      const waveClip = new THREE.AnimationClip('wave', 0.9, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', waveT, [
          0, 0.56, 0,  0, 0.585, 0,  0, 0.56, 0,  0, 0.585, 0,  0, 0.56, 0
        ]),
        quatTrack('rightArmPivot', waveT, [[0,0,2.25], [0,0,2.55], [0,0,2.25], [0,0,2.55], [0,0,2.25]]),
        quatTrack('rightElbowPivot', waveT, [[0,0,-0.25], [0,0,0.35], [0,0,-0.25], [0,0,0.35], [0,0,-0.25]]),
        quatTrack('leftArmPivot', waveT, [[0,0,-0.14], [0,0,-0.20], [0,0,-0.14], [0,0,-0.20], [0,0,-0.14]]),
        quatTrack('leftElbowPivot', [0, 0.9], [[-0.2,0,0], [-0.2,0,0]]),
        quatTrack('headPivot', waveT, [[0,0,-0.06], [0,0.06,-0.12], [0,0,-0.06], [0,-0.05,-0.10], [0,0,-0.06]]),
        quatTrack('leftLegPivot', [0, 0.9], [[0,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', [0, 0.9], [[0,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', [0, 0.9], [[0,0,0], [0,0,0]]),
        quatTrack('rightKneePivot', [0, 0.9], [[0,0,0], [0,0,0]])
      ]);

      // 5. 聊天 Talk (1.6s，雙肘彎曲自然比劃＋點頭＋眨眼)
      const talkT = [0, 0.4, 0.8, 1.2, 1.6];
      const talkClip = new THREE.AnimationClip('talk', 1.6, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', talkT, [
          0, 0.56, 0,  0, 0.578, 0,  0, 0.56, 0,  0, 0.578, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', talkT, [[0.02,0.08,0.04], [0.14,0.04,0.02], [0.02,-0.08,-0.04], [0.12,-0.04,-0.02], [0.02,0.08,0.04]]),
        quatTrack('rightArmPivot', talkT, [[-0.45,0,0.22], [-0.68,-0.15,0.34], [-0.38,0,0.18], [-0.62,0.12,0.30], [-0.45,0,0.22]]),
        quatTrack('rightElbowPivot', talkT, [[-0.75,0,0], [-1.05,0,0], [-0.65,0,0], [-0.95,0,0], [-0.75,0,0]]),
        quatTrack('leftArmPivot', talkT, [[-0.35,0,-0.16], [-0.52,0.1,-0.22], [-0.68,0.12,-0.28], [-0.42,0,-0.18], [-0.35,0,-0.16]]),
        quatTrack('leftElbowPivot', talkT, [[-0.65,0,0], [-0.85,0,0], [-1.05,0,0], [-0.72,0,0], [-0.65,0,0]]),
        quatTrack('leftLegPivot', [0, 1.6], [[0,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', [0, 1.6], [[0,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', [0, 1.6], [[0,0,0], [0,0,0]]),
        quatTrack('rightKneePivot', [0, 1.6], [[0,0,0], [0,0,0]]),
        ...blinkTracks(1.6)
      ]);

      // 6. 拍照 Photo (1.8s，雙手舉至胸前微彎捧相機對焦)
      const photoT = [0, 0.6, 1.0, 1.4, 1.8];
      const photoClip = new THREE.AnimationClip('photo', 1.8, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', photoT, [
          0, 0.56, 0,  0, 0.552, 0.02,  0, 0.552, 0.02,  0, 0.56, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', photoT, [[0.06,0,0], [0.10,0.04,-0.08], [0.10,0.04,-0.08], [0.06,0,0], [0.06,0,0]]),
        quatTrack('leftArmPivot', photoT, [[-0.85,0.28,-0.15], [-1.02,0.34,-0.12], [-1.02,0.34,-0.12], [-0.85,0.28,-0.15], [-0.85,0.28,-0.15]]),
        quatTrack('rightArmPivot', photoT, [[-0.85,-0.28,0.15], [-1.02,-0.34,0.12], [-1.02,-0.34,0.12], [-0.85,-0.28,0.15], [-0.85,-0.28,0.15]]),
        quatTrack('leftElbowPivot', photoT, [[-0.95,0,0], [-1.18,0,0], [-1.18,0,0], [-0.95,0,0], [-0.95,0,0]]),
        quatTrack('rightElbowPivot', photoT, [[-0.95,0,0], [-1.18,0,0], [-1.18,0,0], [-0.95,0,0], [-0.95,0,0]]),
        quatTrack('leftLegPivot', [0, 1.8], [[0,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', [0, 1.8], [[0,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', [0, 1.8], [[0,0,0], [0,0,0]]),
        quatTrack('rightKneePivot', [0, 1.8], [[0,0,0], [0,0,0]])
      ]);

      // 7. 看展 Admire (2.2s，右手托下巴沉思＋左右細看點頭)
      const admT = [0, 0.55, 1.1, 1.65, 2.2];
      const admireClip = new THREE.AnimationClip('admire', 2.2, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', admT, [
          0, 0.56, 0,  0, 0.572, 0,  0, 0.56, 0,  0, 0.572, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', admT, [[-0.08,0.16,0.03], [-0.02,0.18,0.04], [-0.10,-0.16,-0.03], [-0.02,-0.14,-0.02], [-0.08,0.16,0.03]]),
        quatTrack('rightArmPivot', admT, [[-0.92,-0.28,0.12], [-0.95,-0.28,0.12], [-0.92,-0.28,0.12], [-0.95,-0.28,0.12], [-0.92,-0.28,0.12]]),
        quatTrack('rightElbowPivot', admT, [[-1.35,0,0], [-1.38,0,0], [-1.35,0,0], [-1.38,0,0], [-1.35,0,0]]),
        quatTrack('leftArmPivot', admT, [[0.22,0,-0.12], [0.22,0,-0.12], [0.22,0,-0.12], [0.22,0,-0.12], [0.22,0,-0.12]]),
        quatTrack('leftElbowPivot', admT, [[-0.55,0,0], [-0.55,0,0], [-0.55,0,0], [-0.55,0,0], [-0.55,0,0]]),
        quatTrack('leftLegPivot', [0, 2.2], [[0,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', [0, 2.2], [[0,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', [0, 2.2], [[0,0,0], [0,0,0]]),
        quatTrack('rightKneePivot', [0, 2.2], [[0,0,0], [0,0,0]]),
        ...blinkTracks(2.2)
      ]);

      // 8. 導覽 Guide (2.0s，右手優雅抬起介紹展品＋微笑轉頭對觀眾說明)
      const guideT = [0, 0.5, 1.0, 1.5, 2.0];
      const guideClip = new THREE.AnimationClip('guide', 2.0, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', guideT, [
          0, 0.56, 0,  0, 0.58, 0,  0, 0.56, 0,  0, 0.58, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', guideT, [[0.02,-0.18,0], [0.06,0.16,0.03], [0.02,0.18,0.02], [0.06,-0.14,-0.02], [0.02,-0.18,0]]),
        quatTrack('rightArmPivot', guideT, [[-0.45,0,0.85], [-0.62,0,1.12], [-0.55,0,1.05], [-0.48,0,0.88], [-0.45,0,0.85]]),
        quatTrack('rightElbowPivot', guideT, [[-0.32,0,0], [-0.18,0,0], [-0.22,0,0], [-0.30,0,0], [-0.32,0,0]]),
        quatTrack('leftArmPivot', guideT, [[-0.55,0.15,-0.12], [-0.58,0.15,-0.12], [-0.55,0.15,-0.12], [-0.58,0.15,-0.12], [-0.55,0.15,-0.12]]),
        quatTrack('leftElbowPivot', guideT, [[-0.82,0,0], [-0.85,0,0], [-0.82,0,0], [-0.85,0,0], [-0.82,0,0]]),
        quatTrack('leftLegPivot', [0, 2.0], [[0,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', [0, 2.0], [[0,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', [0, 2.0], [[0,0,0], [0,0,0]]),
        quatTrack('rightKneePivot', [0, 2.0], [[0,0,0], [0,0,0]]),
        ...blinkTracks(2.0)
      ]);

      // 9. 歡呼雀躍 Cheer (0.9s，雙手高舉搖擺＋開心彈跳)
      const chT = [0, 0.225, 0.45, 0.675, 0.9];
      const cheerClip = new THREE.AnimationClip('cheer', 0.9, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', chT, [
          0, 0.56, 0,  0, 0.72, 0,  0, 0.56, 0,  0, 0.72, 0,  0, 0.56, 0
        ]),
        quatTrack('leftArmPivot', chT, [[0,0,-2.45], [0,0,-2.78], [0,0,-2.45], [0,0,-2.78], [0,0,-2.45]]),
        quatTrack('rightArmPivot', chT, [[0,0,2.45], [0,0,2.78], [0,0,2.45], [0,0,2.78], [0,0,2.45]]),
        quatTrack('leftElbowPivot', chT, [[0,0,0.2], [0,0,-0.2], [0,0,0.2], [0,0,-0.2], [0,0,0.2]]),
        quatTrack('rightElbowPivot', chT, [[0,0,-0.2], [0,0,0.2], [0,0,-0.2], [0,0,0.2], [0,0,-0.2]]),
        quatTrack('headPivot', chT, [[-0.08,0,-0.08], [-0.14,0,0.08], [-0.08,0,-0.08], [-0.14,0,0.08], [-0.08,0,-0.08]]),
        quatTrack('leftLegPivot', chT, [[0,0,0], [-0.28,0,0], [0,0,0], [-0.28,0,0], [0,0,0]]),
        quatTrack('rightLegPivot', chT, [[0,0,0], [-0.28,0,0], [0,0,0], [-0.28,0,0], [0,0,0]]),
        quatTrack('leftKneePivot', chT, [[0,0,0], [0.55,0,0], [0,0,0], [0.55,0,0], [0,0,0]]),
        quatTrack('rightKneePivot', chT, [[0,0,0], [0.55,0,0], [0,0,0], [0.55,0,0], [0,0,0]])
      ]);

      // 10. 慵懶打盹 Doze (2.4s，閉眼垂頭緩慢點頭打瞌睡)
      const dzT = [0, 0.9, 1.5, 1.85, 2.4];
      const dozeClip = new THREE.AnimationClip('doze', 2.4, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', dzT, [
          0, 0.56, 0,  0, 0.545, 0,  0, 0.54, 0,  0, 0.565, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', dzT, [[0.18,0,0.06], [0.36,0,0.12], [0.42,0,0.14], [0.12,0,0.02], [0.18,0,0.06]]),
        quatTrack('leftArmPivot', [0, 2.4], [[0.08,0,-0.06], [0.08,0,-0.06]]),
        quatTrack('rightArmPivot', [0, 2.4], [[0.08,0,0.06], [0.08,0,0.06]]),
        quatTrack('leftElbowPivot', [0, 2.4], [[-0.25,0,0], [-0.25,0,0]]),
        quatTrack('rightElbowPivot', [0, 2.4], [[-0.25,0,0], [-0.25,0,0]]),
        new THREE.VectorKeyframeTrack('leftEyelid.scale', [0, 2.4], [1, 1, 1,  1, 1, 1]),
        new THREE.VectorKeyframeTrack('rightEyelid.scale', [0, 2.4], [1, 1, 1,  1, 1, 1])
      ]);

      // 11. 撒飼料 Feed (1.4s，右手輕揮撒餌、左手微托飼料盒)
      const fdT = [0, 0.35, 0.7, 1.05, 1.4];
      const feedClip = new THREE.AnimationClip('feed', 1.4, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', fdT, [
          0, 0.56, 0,  0, 0.575, 0.02,  0, 0.56, 0,  0, 0.575, 0.02,  0, 0.56, 0
        ]),
        quatTrack('headPivot', fdT, [[0.14,0,0], [0.22,0.06,0.03], [0.16,0,0], [0.22,-0.06,-0.03], [0.14,0,0]]),
        quatTrack('rightArmPivot', fdT, [[-0.55,-0.15,0.22], [-1.15,0.18,0.45], [-0.52,-0.15,0.20], [-1.12,0.16,0.42], [-0.55,-0.15,0.22]]),
        quatTrack('rightElbowPivot', fdT, [[-0.85,0,0], [-0.25,0,0], [-0.88,0,0], [-0.28,0,0], [-0.85,0,0]]),
        quatTrack('leftArmPivot', [0, 1.4], [[-0.62,0.25,-0.15], [-0.62,0.25,-0.15]]),
        quatTrack('leftElbowPivot', [0, 1.4], [[-0.95,0,0], [-0.95,0,0]]),
        ...blinkTracks(1.4)
      ]);

      // 12. 輕摸 Pet (1.6s，微前傾伸出右手溫柔輕撫觸摸池／玩偶)
      const ptT = [0, 0.4, 0.8, 1.2, 1.6];
      const petClip = new THREE.AnimationClip('pet', 1.6, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', ptT, [
          0, 0.53, 0.04,  0, 0.52, 0.06,  0, 0.53, 0.04,  0, 0.52, 0.06,  0, 0.53, 0.04
        ]),
        quatTrack('headPivot', ptT, [[0.24,0,0.04], [0.28,0.05,0.06], [0.24,0,-0.04], [0.28,-0.05,-0.06], [0.24,0,0.04]]),
        quatTrack('rightArmPivot', ptT, [[-0.95,-0.12,0.12], [-1.08,-0.18,0.18], [-0.92,-0.08,0.10], [-1.08,-0.18,0.18], [-0.95,-0.12,0.12]]),
        quatTrack('rightElbowPivot', ptT, [[-0.35,0,0], [-0.55,0,0], [-0.32,0,0], [-0.55,0,0], [-0.35,0,0]]),
        quatTrack('leftArmPivot', [0, 1.6], [[-0.35,0,-0.15], [-0.35,0,-0.15]]),
        quatTrack('leftElbowPivot', [0, 1.6], [[-0.55,0,0], [-0.55,0,0]]),
        ...blinkTracks(1.6)
      ]);

      // 13. 喝飲料 Drink (2.2s，右手舉海鹽飲料杯至嘴邊輕啜再放下)
      const drT = [0, 0.6, 1.2, 1.7, 2.2];
      const drinkClip = new THREE.AnimationClip('drink', 2.2, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', drT, [
          0, 0.56, 0,  0, 0.57, 0,  0, 0.575, 0,  0, 0.565, 0,  0, 0.56, 0
        ]),
        quatTrack('headPivot', drT, [[0.02,0,0], [-0.08,0,0], [-0.14,0,0], [0.02,0,0], [0.02,0,0]]),
        quatTrack('rightArmPivot', drT, [[-0.45,-0.15,0.12], [-1.15,-0.32,0.18], [-1.20,-0.34,0.18], [-0.55,-0.18,0.14], [-0.45,-0.15,0.12]]),
        quatTrack('rightElbowPivot', drT, [[-0.65,0,0], [-1.25,0,0], [-1.32,0,0], [-0.75,0,0], [-0.65,0,0]]),
        quatTrack('leftArmPivot', [0, 2.2], [[0,0,-0.12], [0,0,-0.12]]),
        quatTrack('leftElbowPivot', [0, 2.2], [[-0.22,0,0], [-0.22,0,0]]),
        ...blinkTracks(2.2)
      ]);

      // 14. 仰望 LookUp (2.6s，抬頭看海底隧道與大型水母缸，微張手驚嘆)
      const luT = [0, 0.65, 1.3, 1.95, 2.6];
      const lookUpClip = new THREE.AnimationClip('look_up', 2.6, [
        new THREE.VectorKeyframeTrack('bodyGroup.position', luT, [
          0, 0.56, 0,  0, 0.585, -0.02,  0, 0.585, -0.02,  0, 0.575, -0.01,  0, 0.56, 0
        ]),
        quatTrack('headPivot', luT, [[-0.38,-0.18,0], [-0.46,0.18,0.04], [-0.44,0.22,0.04], [-0.42,-0.16,-0.04], [-0.38,-0.18,0]]),
        quatTrack('leftArmPivot', luT, [[-0.25,0,-0.22], [-0.38,0,-0.32], [-0.38,0,-0.32], [-0.28,0,-0.25], [-0.25,0,-0.22]]),
        quatTrack('rightArmPivot', luT, [[-0.25,0,0.22], [-0.38,0,0.32], [-0.38,0,0.32], [-0.28,0,0.25], [-0.25,0,0.22]]),
        quatTrack('leftElbowPivot', [0, 2.6], [[-0.52,0,0], [-0.52,0,0]]),
        quatTrack('rightElbowPivot', [0, 2.6], [[-0.52,0,0], [-0.52,0,0]]),
        ...blinkTracks(2.6)
      ]);

      const clips = [idleClip, walkClip, sitClip, waveClip, talkClip, photoClip, admireClip, guideClip, cheerClip, dozeClip, feedClip, petClip, drinkClip, lookUpClip];
      // Q版短腿：站姿動畫的身體高度一起下移（坐姿維持原高度，坐在椅子上的位置不變，只是小腿懸空）
      for (const clip of clips) {
        if (clip.name === 'sit') continue;
        for (const track of clip.tracks) {
          if (track.name !== 'bodyGroup.position') continue;
          for (let i = 1; i < track.values.length; i += 3) track.values[i] -= Q_LEG_DROP;
        }
      }
      if (savedCustomPose) {
        const byNode = {};
        savedCustomPose.forEach((j) => {
          if (!byNode[j.id]) byNode[j.id] = [0, 0, 0];
          const idx = j.axis === 'x' ? 0 : j.axis === 'y' ? 1 : 2;
          byNode[j.id][idx] = j.val;
        });
        const customTracks = Object.entries(byNode).map(([nodeName, euler]) => quatTrack(nodeName, [0, 1.0], [euler, euler]));
        clips.push(new THREE.AnimationClip('custom_pose', 1.0, customTracks));
      }
      return clips;
    }

    // =========================================================================

    // 9. 商店解鎖目錄 (free / shop) 與標準化引擎對接介面 window.QCharEngine
    // =========================================================================
    const QCHAR_CATALOG = {
      hair: [
        { id: 'parted', label: '紳士旁分髮束', unlock: 'free' },
        { id: 'short', label: '蓬鬆層次短髮', unlock: 'free' },
        { id: 'bob', label: '內彎鮑伯頭', unlock: 'free' },
        { id: 'bun', label: '緞帶雙丸子頭', unlock: 'shop' },
        { id: 'ponytail', label: '活力高馬尾', unlock: 'free' },
        { id: 'curly', label: '雲朵捲捲頭', unlock: 'shop' }
      ],
      hat: [
        { id: 'none', label: '不戴帽子', unlock: 'free' },
        { id: 'curator_cap', label: '館長金徽大盤帽', unlock: 'free' },
        { id: 'sailor_hat', label: '經典水手帽', unlock: 'free' },
        { id: 'dive_goggles', label: '額頭潛水蛙鏡', unlock: 'free' },
        { id: 'baseball', label: '運動鴨舌帽', unlock: 'free' },
        { id: 'bucket', label: '戶外漁夫帽', unlock: 'free' },
        { id: 'beret', label: '文青貝雷帽', unlock: 'shop' },
        { id: 'beanie', label: '球球毛帽', unlock: 'free' },
        { id: 'headphones', label: '復古頭戴耳機', unlock: 'shop' },
        { id: 'straw_hat', label: '夏日草編遮陽帽', unlock: 'shop' },
        { id: 'cat_ears', label: '可愛貓耳髮箍', unlock: 'shop' },
        { id: 'whale_hood', label: 'Q 版藍鯨頭套', unlock: 'shop' },
        { id: 'jelly_hood', label: '夢幻水母頭套', unlock: 'shop' },
        { id: 'penguin_hood', label: '企鵝造型頭套', unlock: 'shop' },
        { id: 'shell_clip', label: '貝殼海星髮夾', unlock: 'shop' }
      ],
      outfit: [
        { id: 'aquarium_curator', label: '館長海軍藍金釦制服', unlock: 'free' },
        { id: 'keeper_apron', label: '飼育員防水圍裙＋雨鞋', unlock: 'free' },
        { id: 'diver_suit', label: '潛水員防寒衣＋氧氣瓶', unlock: 'shop' },
        { id: 'beach_dress', label: '海濱度假洋裝', unlock: 'shop' },
        { id: 'suit', label: '西裝領結＋口袋巾', unlock: 'free' },
        { id: 'trench', label: '開襟風衣外套', unlock: 'shop' },
        { id: 'dress', label: '立體百褶連身裙', unlock: 'free' },
        { id: 'casual', label: '休閒襯衫＋皮帶', unlock: 'free' },
        { id: 'hoodie', label: '連帽衛衣＋抽繩', unlock: 'free' },
        { id: 'overalls', label: '吊帶工作裝', unlock: 'free' },
        { id: 'kimono', label: '日式文青羽織', unlock: 'shop' },
        { id: 'sweater', label: '學院風 V 領毛衣', unlock: 'shop' }
      ],
      prop: [
        { id: 'none', label: '空手', unlock: 'free' },
        { id: 'fish_net', label: '館長小撈網', unlock: 'free' },
        { id: 'feed_box', label: '魚飼料盒', unlock: 'free' },
        { id: 'clipboard', label: '巡館紀錄板', unlock: 'free' },
        { id: 'mini_camera', label: '手持迷你相機', unlock: 'free' },
        { id: 'sea_salt_drink', label: '海鹽飲料杯', unlock: 'shop' },
        { id: 'whale_plush', label: '懷抱小鯨魚玩偶', unlock: 'shop' },
        { id: 'guidebook', label: '導覽手冊', unlock: 'free' },
        { id: 'coffee', label: '外帶拿鐵咖啡杯', unlock: 'shop' },
        { id: 'smartphone', label: '智慧型手機', unlock: 'free' },
        { id: 'palette', label: '畫家調色盤', unlock: 'shop' },
        { id: 'magnifying', label: '金框放大鏡', unlock: 'shop' },
        { id: 'umbrella', label: '摺疊晴雨傘', unlock: 'free' }
      ]
    };

    /**
     * Q彈：走路落地壓扁到 0.9、彈起拉長到 1.08；站著時輕微呼吸；被點到時 jelly poke。
     * 整隻角色以腳底為中心縮放並保持體積（變矮就變寬），所以不影響骨架動畫。
     */
    function qSquash(rig, dt) {
      const root = rig.root;
      let sy = 1;
      const walk = rig.actions.walk;
      const ww = walk && walk.isRunning() ? walk.getEffectiveWeight() : 0;
      if (ww > 0) {
        // 走路片段 0.8 秒兩步：0、0.4 秒落地，0.2、0.6 秒在最高點
        const s = Math.cos((walk.time / 0.4) * Math.PI * 2);
        const step = s > 0 ? 1 - 0.1 * Math.pow(s, 3) : 1 + 0.08 * s * s;
        sy *= 1 + (step - 1) * ww;
      }
      rig._breathe += dt;
      if (ww < 1) sy *= 1 + 0.014 * Math.sin(rig._breathe * 2.6) * (1 - ww);
      if (rig._pokeT >= 0) {
        rig._pokeT += dt;
        if (rig._pokeT >= JELLY_DURATION.poke) rig._pokeT = -1;
        else sy *= jellyPose('poke', rig._pokeT).sy;
      }
      const sxz = 1 / Math.sqrt(sy);
      root.scale.set(sxz, sy, sxz);
    }

    export const QCharEngine = {
      PRESETS: DEFAULT_PRESETS,
      CATALOG: QCHAR_CATALOG,

      /**
       * 標準角色建構介面：腳底精準貼齊 y = 0、正面朝 +Z、標準身高約 1.55m
       * @returns {{ root: THREE.Group, joints: Object, mixer: THREE.AnimationMixer, actions: Object, dispose: Function }}
       */
      build(THREE_REF, config, lod = 'high') {
        const prevLod = currentLod;
        currentLod = lod === 'game' ? 'game' : 'high';
        const wrapper = new (THREE_REF || THREE).Group();
        wrapper.name = config.id || 'chibi_character';
        const charRoot = createChibiCharacter(config);
        // 校準標準成人身高至 1.55m（原基準高約 1.58m -> 微調 0.98x）
        charRoot.scale.multiplyScalar(0.98);
        wrapper.add(charRoot);
        currentLod = prevLod;

        const jointNames = [
          'bodyGroup', 'headPivot',
          'leftArmPivot', 'leftElbowPivot', 'rightArmPivot', 'rightElbowPivot',
          'leftLegPivot', 'leftKneePivot', 'rightLegPivot', 'rightKneePivot',
          'leftEyelid', 'rightEyelid'
        ];
        const joints = {};
        jointNames.forEach((n) => { joints[n] = charRoot.getObjectByName(n) || null; });

        const mixer = new (THREE_REF || THREE).AnimationMixer(charRoot);
        const actions = {};
        createDefaultAnimations().forEach((clip) => {
          actions[clip.name] = mixer.clipAction(clip);
        });

        return {
          root: wrapper,
          joints,
          mixer,
          actions,
          _currentAction: null,
          _blinkTimer: 2.5 + Math.random() * 2.0,
          _pokeT: -1,
          _breathe: Math.random() * 10,
          /** 被點到時 Q 彈一下（和道具的 jelly poke 同一條曲線） */
          poke() { this._pokeT = 0; },
          dispose() {
            wrapper.traverse((c) => {
              if (c.geometry) c.geometry.dispose();
              if (c.material && !c.material.userData.shared) {
                if (c.material.map?.userData.rigOwned) c.material.map.dispose();
                c.material.dispose();
              }
            });
          }
        };
      },

      /**
       * 動作驅動＋每 3～5 秒自動自然眨眼 (0.12s)
       */
      animate(rig, actionName = 'idle', time = 0, dt = 0.016) {
        if (!rig || !rig.mixer) return;
        if (rig._currentAction !== actionName && rig.actions[actionName]) {
          Object.values(rig.actions).forEach((a) => a.fadeOut(0.18));
          rig.actions[actionName].reset().fadeIn(0.18).play();
          rig._currentAction = actionName;
        }
        rig.mixer.update(dt);
        qSquash(rig, dt);

        // 獨立自然自動眨眼（每 3～5 秒眨眼 0.12 秒）
        if (actionName !== 'doze' && rig.joints && rig.joints.leftEyelid && rig.joints.rightEyelid) {
          rig._blinkTimer -= dt;
          if (rig._blinkTimer <= 0) {
            const p = -rig._blinkTimer / 0.12;
            const sy = p < 0.5 ? (p * 2) * 0.95 : (1 - (p - 0.5) * 2) * 0.95;
            rig.joints.leftEyelid.scale.y = Math.max(0.01, sy);
            rig.joints.rightEyelid.scale.y = Math.max(0.01, sy);
            if (p >= 1) {
              rig.joints.leftEyelid.scale.y = 0.01;
              rig.joints.rightEyelid.scale.y = 0.01;
              rig._blinkTimer = 3.0 + Math.random() * 2.0;
            }
          }
        }
      },


}
