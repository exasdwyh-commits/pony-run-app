import 'package:flutter_test/flutter_test.dart';
import 'package:pony_run/data/stickers.dart';
import 'package:pony_run/models/models.dart';

void main() {
  group('Pony Run Flutter Models & Multilingual Stickers (PRD v3.0)', () {
    test('provides exactly 16 preset stickers and renders across zh-CN/en/ja/ko', () {
      expect(kPresetStickers.length, 16);
      expect(renderStickerById('s01', locale: 'zh-CN'), contains('你的城市好美'));
      expect(renderStickerById('s01', locale: 'en'), contains('Your city looks lovely'));
      expect(renderStickerById('s01', locale: 'ja'), contains('素敵な街ですね'));
      expect(renderStickerById('s01', locale: 'ko'), contains('도시가 정말 예뻐요'));
    });

    test('deserializes PonyModel with zero-attribute 5-slot skin and unlocked list', () {
      final pony = PonyModel.fromJson({
        'pony_id': 'pony_01',
        'pony_name': '燕麦奶糖',
        'equipped_skin_json': {
          'coat': 'coat_oat',
          'mane': 'mane_chestnut',
          'saddle': 'saddle_terracotta',
          'accessory': 'acc_daisy',
          'background': 'bg_morning_meadow',
        },
        'weekly_stamina': 36200,
        'fashion_coins': 420,
        'hay_count': 18,
        'unlocked_skin_ids': ['set_01_morning_oat', 'set_02_sycamore_autumn'],
        'showcase_badge_ids': ['badge_first_35k'],
      });

      expect(pony.ponyName, '燕麦奶糖');
      expect(pony.equippedSkin.coat, 'coat_oat');
      expect(pony.unlockedSkinIds.length, 2);
      expect(pony.showcaseBadgeIds, contains('badge_first_35k'));
    });

    test('deserializes DailyStepsModel and RaceReplayModel accurately', () {
      final daily = DailyStepsModel.fromJson({
        'date': '2026-12-05',
        'raw_steps': 15000,
        'effective_steps': 12000,
        'excess_coins_awarded': 15,
        'boxes_claimed_mask': 7,
        'is_rest_day': false,
      });
      expect(daily.effectiveSteps, 12000);
      expect(daily.boxesClaimedMask, 7);

      final replay = RaceReplayModel.fromJson({
        'week_id': '2026-W49',
        'duration_sec': 24,
        'self_rank': 2,
        'team_contribution_steps': 36200,
        'earned_points': 2500,
        'participants': [
          {
            'nickname': '林小满',
            'city_name': 'Shanghai',
            'flag_code': '🇨🇳',
            'isSelf': true,
            'weeklySteps': 36200,
            'finishTimeSec': 19.4,
            'finishRank': 2,
            'keyframes': [0.0, 0.5, 1.0],
          },
        ],
      });
      expect(replay.durationSec, 24);
      expect(replay.participants.first.isSelf, isTrue);
      expect(replay.participants.first.keyframes.last, 1.0);
    });
  });
}
