/* 全局设定：地图尺寸、速度、场景资料。新增建筑物只要在 PLACES 加一项。 */
(function () {
  const OLW = window.OLW = window.OLW || {};
  const T = 16;
  OLW.Config = {
    T, COLS: 52, ROWS: 44, W: 52 * T, H: 44 * T,
    SPEED: 88,
    VIEW: 300, // 数字越大，看到的地图范围越大
    STORE_KEY: 'our-little-world/v1',
    SPAWN: { x: 416, y: 436 },
  };

  /* x, y 是建筑物底部中心点；at 是互动点；label 是提示框的位置 */
  OLW.PLACES = [
    { id: 'home', tex: 'house', x: 160, y: 192, name: '温馨小屋', type: 'diary',
      line: '木地板暖暖的，桌上放着一本翻开的日记。', open: '翻开日记', add: '写今天的日记' },
    { id: 'church', tex: 'church', x: 416, y: 192, name: '婚礼教堂', type: 'marriage',
      line: '钟声轻轻响着，彩色玻璃的光落在长椅上。', open: '重温回忆', add: '记下一段回忆' },
    { id: 'post', tex: 'post', x: 240, y: 336, name: '邮局', type: 'letter',
      line: '有些话说不出口，就写成信吧。', open: '打开信箱', add: '写一封信' },
    { id: 'station', tex: 'station', x: 656, y: 192, name: '火车站', type: 'travel',
      line: '小火车冒着白烟。下一站，想去哪里？', open: '看旅行记录', add: '记录一趟旅行' },
    { id: 'garden', tex: 'heartStone', x: 208, y: 552, name: '秘密花园', type: 'anniv', solid: 14,
      line: '石碑上的爱心，每天都在数着你们的日子。', open: '看相爱天数', add: '新增纪念日' },
    { id: 'cafe', tex: 'cafe', x: 576, y: 336, name: '咖啡馆', type: 'cafe',
      line: '咖啡刚煮好，今天有什么小事想聊聊？', open: '看生活随笔', add: '写一篇随笔' },
    { id: 'lake', x: 536, y: 541, name: '湖畔', at: { x: 536, y: 541 }, reach: 26,
      line: '风从湖面吹过来，天鹅慢慢游着。' },
  ];

  /* 每种记录的栏位 */
  const MOODS = ['开心', '平静', '感动', '想念', '疲惫'];
  OLW.TYPES = {
    diary: { title: '爱情日记', unit: '篇日记', empty: '日记本还是空白的。', fields: [{ k: 'mood', label: '心情', options: MOODS }], body: '今天发生了什么？' },
    marriage: { title: '求婚与结婚回忆', unit: '段回忆', empty: '还没有写下回忆。', fields: [{ k: 'kind', label: '类别', options: ['求婚', '结婚', '其他'] }, { k: 'place', label: '地点' }], body: '那一刻是什么样子？' },
    letter: { title: '私人情书', unit: '封信', empty: '信箱里还没有信。', fields: [{ k: 'to', label: '写给' }, { k: 'from', label: '署名' }], body: '见字如面……' },
    travel: { title: '旅行记录', unit: '趟旅行', empty: '还没有盖过车票。', fields: [{ k: 'place', label: '目的地' }], body: '路上看到了什么？' },
    cafe: { title: '日常生活随笔', unit: '篇随笔', empty: '桌上还没有随笔。', fields: [{ k: 'mood', label: '心情', options: MOODS }], body: '一件小事也很好。' },
    anniv: { title: '纪念日', unit: '个纪念日', empty: '还没有纪念日。', fields: [], body: '想记住的话（可以不写）' },
  };
})();
