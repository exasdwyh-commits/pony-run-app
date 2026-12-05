class PresetSticker {
  final String id;
  final String emoji;
  final Map<String, String> labels;

  const PresetSticker({
    required this.id,
    required this.emoji,
    required this.labels,
  });

  String render(String locale) =>
      '$emoji ${labels[locale] ?? labels['zh-CN'] ?? id}';
}

const List<PresetSticker> kPresetStickers = [
  PresetSticker(id: 's01', emoji: '🌆', labels: {
    'zh-CN': '你的城市好美',
    'en': 'Your city looks lovely',
    'ja': '素敵な街ですね',
    'ko': '도시가 정말 예뻐요',
  }),
  PresetSticker(id: 's02', emoji: '✨', labels: {
    'zh-CN': '今天真自律',
    'en': 'So disciplined today!',
    'ja': '今日もコツコツ素敵！',
    'ko': '오늘도 꾸준하시네요!',
  }),
  PresetSticker(id: 's03', emoji: '💨', labels: {
    'zh-CN': '别跑太快！',
    'en': "Don't run too fast!",
    'ja': '速すぎですよ〜！',
    'ko': '너무 빠르세요!',
  }),
  PresetSticker(id: 's04', emoji: '🌿', labels: {
    'zh-CN': '给你加把草',
    'en': 'Fresh hay for your pony',
    'ja': 'お馬さんに牧草どうぞ',
    'ko': '조랑말에게 건초 한 줌!',
  }),
  PresetSticker(id: 's05', emoji: '🏁', labels: {
    'zh-CN': '下周再战',
    'en': 'See you next week!',
    'ja': '来週も一緒に走ろう',
    'ko': '다음 주에 또 겨뤄요',
  }),
  PresetSticker(id: 's06', emoji: '☀️', labels: {
    'zh-CN': '被你的认真生活治愈了',
    'en': 'Inspired by your mindful day',
    'ja': '丁寧な暮らしに癒やされました',
    'ko': '성실한 일상에 힐링돼요',
  }),
  PresetSticker(id: 's07', emoji: '🐎', labels: {
    'zh-CN': '这匹小马穿搭太可爱了',
    'en': 'Love your pony outfit!',
    'ja': 'お馬のコーデがかわいい！',
    'ko': '조랑말 코디가 너무 귀여워요',
  }),
  PresetSticker(id: 's08', emoji: '☕', labels: {
    'zh-CN': '散步配晚霞刚刚好',
    'en': 'Sunset walk vibes',
    'ja': 'お散歩日和ですね',
    'ko': '노을 산책 딱 좋아요',
  }),
  PresetSticker(id: 's09', emoji: '🤝', labels: {
    'zh-CN': '跨城同步一起走',
    'en': 'Walking together across miles',
    'ja': '遠くても一緒に歩こう',
    'ko': '멀리서도 함께 걸어요',
  }),
  PresetSticker(id: 's10', emoji: '🏆', labels: {
    'zh-CN': '稳稳向 35,000 步冲刺',
    'en': 'Steady toward 35k steps!',
    'ja': '35,000歩ゴールへ一直線！',
    'ko': '35,000보 완주 파이팅!',
  }),
  PresetSticker(id: 's11', emoji: '🌸', labels: {
    'zh-CN': '路边的风景好温柔',
    'en': 'Such a peaceful view',
    'ja': '道ばたの景色が優しいね',
    'ko': '길가 풍경이 참 포근해요',
  }),
  PresetSticker(id: 's12', emoji: '🧃', labels: {
    'zh-CN': '记得多喝水多拉伸',
    'en': 'Stay hydrated & stretch!',
    'ja': '水分補給とストレッチを忘れずに',
    'ko': '물 마시고 스트레칭 잊지 마세요',
  }),
  PresetSticker(id: 's13', emoji: '🌙', labels: {
    'zh-CN': '辛苦啦，今晚好好休息',
    'en': 'Great effort, rest well tonight',
    'ja': '今日もお疲れさまでした',
    'ko': '오늘도 수고 많으셨어요',
  }),
  PresetSticker(id: 's14', emoji: '📣', labels: {
    'zh-CN': '为我们战队打气！',
    'en': 'Cheering for our squad!',
    'ja': 'チームのみんなファイト！',
    'ko': '우리 팀 아자아자!',
  }),
  PresetSticker(id: 's15', emoji: '📸', labels: {
    'zh-CN': '这张明信片想收藏',
    'en': 'Postcard-worthy moment!',
    'ja': 'ポストカードにしたい一枚',
    'ko': '엽서로 간직하고 싶어요',
  }),
  PresetSticker(id: 's16', emoji: '🍀', labels: {
    'zh-CN': '祝你明天也元气满满',
    'en': 'Wishing you a bright tomorrow',
    'ja': '明日もいい一日になりますように',
    'ko': '내일도 활기찬 하루 되세요',
  }),
];

String renderStickerById(String id, {String locale = 'zh-CN'}) {
  for (final item in kPresetStickers) {
    if (item.id == id) return item.render(locale);
  }
  return id;
}
