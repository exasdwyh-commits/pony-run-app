class EquippedSkin {
  final String coat;
  final String mane;
  final String saddle;
  final String accessory;
  final String background;

  const EquippedSkin({
    required this.coat,
    required this.mane,
    required this.saddle,
    required this.accessory,
    required this.background,
  });

  factory EquippedSkin.fromJson(Map<String, dynamic> json) => EquippedSkin(
        coat: json['coat'] as String? ?? 'coat_oat',
        mane: json['mane'] as String? ?? 'mane_chestnut',
        saddle: json['saddle'] as String? ?? 'saddle_terracotta',
        accessory: json['accessory'] as String? ?? 'acc_daisy',
        background: json['background'] as String? ?? 'bg_morning_meadow',
      );

  Map<String, dynamic> toJson() => {
        'coat': coat,
        'mane': mane,
        'saddle': saddle,
        'accessory': accessory,
        'background': background,
      };
}

class PublicUserProfile {
  final String userId;
  final String uidHash;
  final String regionCode;
  final String nickname;
  final String cityName;
  final String flagCode;
  final String teamCode;
  final int streakDays;
  final int restDaysLeft;
  final String? crossBorderConsentAt;
  final bool thursdayNudgeEnabled;
  final bool isKoc;
  final int pointsBalance;

  const PublicUserProfile({
    required this.userId,
    required this.uidHash,
    required this.regionCode,
    required this.nickname,
    required this.cityName,
    required this.flagCode,
    required this.teamCode,
    required this.streakDays,
    required this.restDaysLeft,
    required this.crossBorderConsentAt,
    required this.thursdayNudgeEnabled,
    required this.isKoc,
    required this.pointsBalance,
  });

  factory PublicUserProfile.fromJson(Map<String, dynamic> json) =>
      PublicUserProfile(
        userId: json['user_id'] as String,
        uidHash: json['uid_hash'] as String? ?? '',
        regionCode: json['region_code'] as String? ?? 'CN',
        nickname: json['nickname'] as String,
        cityName: json['city_name'] as String,
        flagCode: json['flag_code'] as String? ?? '🇨🇳',
        teamCode: json['team_code'] as String? ?? 'CN-SH',
        streakDays: (json['streak_days'] as num?)?.toInt() ?? 0,
        restDaysLeft: (json['rest_days_left'] as num?)?.toInt() ?? 0,
        crossBorderConsentAt: json['cross_border_consent_at'] as String?,
        thursdayNudgeEnabled: json['thursday_nudge_enabled'] as bool? ?? false,
        isKoc: json['is_koc'] as bool? ?? false,
        pointsBalance: (json['points_balance'] as num?)?.toInt() ?? 0,
      );
}

class PonyModel {
  final String ponyId;
  final String ponyName;
  final EquippedSkin equippedSkin;
  final int weeklyStamina;
  final int fashionCoins;
  final int hayCount;
  final List<String> showcaseBadgeIds;

  const PonyModel({
    required this.ponyId,
    required this.ponyName,
    required this.equippedSkin,
    required this.weeklyStamina,
    required this.fashionCoins,
    required this.hayCount,
    required this.showcaseBadgeIds,
  });

  factory PonyModel.fromJson(Map<String, dynamic> json) => PonyModel(
        ponyId: json['pony_id'] as String,
        ponyName: json['pony_name'] as String,
        equippedSkin: EquippedSkin.fromJson(
          (json['equipped_skin_json'] as Map<String, dynamic>?) ?? {},
        ),
        weeklyStamina: (json['weekly_stamina'] as num?)?.toInt() ?? 0,
        fashionCoins: (json['fashion_coins'] as num?)?.toInt() ?? 0,
        hayCount: (json['hay_count'] as num?)?.toInt() ?? 0,
        showcaseBadgeIds: ((json['showcase_badge_ids'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList(),
      );
}

class DailyStepsModel {
  final String date;
  final int rawSteps;
  final int effectiveSteps;
  final int excessCoinsAwarded;
  final int boxesClaimedMask;
  final bool isRestDay;

  const DailyStepsModel({
    required this.date,
    required this.rawSteps,
    required this.effectiveSteps,
    required this.excessCoinsAwarded,
    required this.boxesClaimedMask,
    required this.isRestDay,
  });

  factory DailyStepsModel.fromJson(Map<String, dynamic> json) => DailyStepsModel(
        date: json['date'] as String,
        rawSteps: (json['raw_steps'] as num?)?.toInt() ?? 0,
        effectiveSteps: (json['effective_steps'] as num?)?.toInt() ?? 0,
        excessCoinsAwarded: (json['excess_coins_awarded'] as num?)?.toInt() ?? 0,
        boxesClaimedMask: (json['boxes_claimed_mask'] as num?)?.toInt() ?? 0,
        isRestDay: json['is_rest_day'] as bool? ?? false,
      );
}

class GlobalPostcardModel {
  final String postcardId;
  final String authorNickname;
  final String flagCode;
  final String cityName;
  final int stepsCount;
  final String imageUrl;
  final String captionTemplateId;
  final Map<String, int> stickerCounts;
  final int grassCount;

  const GlobalPostcardModel({
    required this.postcardId,
    required this.authorNickname,
    required this.flagCode,
    required this.cityName,
    required this.stepsCount,
    required this.imageUrl,
    required this.captionTemplateId,
    required this.stickerCounts,
    required this.grassCount,
  });

  factory GlobalPostcardModel.fromJson(Map<String, dynamic> json) {
    final rawStickers =
        (json['sticker_counts_json'] as Map<String, dynamic>?) ?? {};
    return GlobalPostcardModel(
      postcardId: json['postcard_id'] as String,
      authorNickname: json['author_nickname'] as String,
      flagCode: json['flag_code'] as String? ?? '🇨🇳',
      cityName: json['city_name'] as String,
      stepsCount: (json['steps_count'] as num?)?.toInt() ?? 0,
      imageUrl: json['image_url'] as String? ?? '',
      captionTemplateId: json['caption_template_id'] as String? ?? 'cap_commute',
      stickerCounts: rawStickers
          .map((key, value) => MapEntry(key, (value as num).toInt())),
      grassCount: (json['grass_count'] as num?)?.toInt() ?? 0,
    );
  }
}

class ExchangeItemModel {
  final String id;
  final String tier;
  final String title;
  final String subtitle;
  final int costPoints;
  final double postageRmb;

  const ExchangeItemModel({
    required this.id,
    required this.tier,
    required this.title,
    required this.subtitle,
    required this.costPoints,
    required this.postageRmb,
  });

  factory ExchangeItemModel.fromJson(Map<String, dynamic> json) =>
      ExchangeItemModel(
        id: json['id'] as String,
        tier: json['tier'] as String,
        title: json['title'] as String,
        subtitle: json['subtitle'] as String,
        costPoints: (json['cost_points'] as num).toInt(),
        postageRmb: (json['postage_rmb'] as num?)?.toDouble() ?? 0.0,
      );
}
