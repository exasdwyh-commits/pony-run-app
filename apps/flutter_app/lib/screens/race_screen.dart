import 'dart:async';
import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_client.dart';

class RaceScreen extends StatefulWidget {
  final ApiClient api;
  const RaceScreen({super.key, required this.api});

  @override
  State<RaceScreen> createState() => _RaceScreenState();
}

class _RaceScreenState extends State<RaceScreen> {
  Map<String, dynamic>? _raceData;
  Map<String, dynamic>? _squadBoard;
  List<ThemeBadgeModel> _badges = [];
  List<ExchangeItemModel> _catalog = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([
        widget.api.fetchCurrentRace(),
        widget.api.fetchSquadBoard(),
        widget.api.fetchBadges(),
        widget.api.fetchExchangeCatalog(),
      ]);
      if (!mounted) return;
      final badgeResp = results[2] as Map<String, dynamic>;
      final unlockedIds = ((badgeResp['unlockedIds'] as List<dynamic>?) ?? [])
          .map((e) => e.toString())
          .toSet();
      final badges = ((badgeResp['catalog'] as List<dynamic>?) ?? [])
          .map((e) {
            final map = e as Map<String, dynamic>;
            return ThemeBadgeModel.fromJson(
              map,
              unlockedOverride: unlockedIds.contains(map['badge_id']),
            );
          })
          .toList();
      setState(() {
        _raceData = results[0] as Map<String, dynamic>;
        _squadBoard = results[1] as Map<String, dynamic>;
        _badges = badges;
        _catalog = results[3] as List<ExchangeItemModel>;
      });
    } catch (_) {}
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _openReplay(String weekId) async {
    try {
      final replay = await widget.api.fetchReplay(weekId);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => _RaceReplayDialog(replay: replay),
      );
    } catch (e) {
      _snack(e.toString());
    }
  }

  Future<void> _handleRedeem(ExchangeItemModel item) async {
    bool postagePaid = item.postageRmb <= 0;
    if (item.postageRmb > 0) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('付邮领小样 · ¥${item.postageRmb.toStringAsFixed(1)}'),
          content: Text(
            '确认消耗 ${item.costPoints} 积分并自付 ¥${item.postageRmb.toStringAsFixed(1)} 邮费（防羊毛阀），兑换「${item.title}」并跳转独立微信小程序商城核销？',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('取消'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('确认付邮并生成核销单'),
            ),
          ],
        ),
      );
      if (ok != true) return;
      postagePaid = true;
    }

    try {
      final res = await widget.api.redeemItem(item.id, postagePaid);
      final code = res['redeemCode'] as String? ?? '';
      final mallJump = res['mallJump'] as Map<String, dynamic>?;
      if (!mounted) return;
      if (mallJump != null) {
        await showDialog<void>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('已生成独立商城核销单'),
            content: Text(
              '核销码：$code\n小程序路径：${mallJump['path'] ?? ''}\n博主专属满减券码：${mallJump['kol_coupon_code'] ?? '无'}',
            ),
            actions: [
              FilledButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('知道了'),
              ),
            ],
          ),
        );
      } else {
        _snack('兑换成功！核销码：$code');
      }
      await _load();
    } catch (e) {
      _snack(e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_raceData == null) {
      return const Center(child: CircularProgressIndicator());
    }
    final race = _raceData!['race'] as Map<String, dynamic>;
    final weekId = race['week_id'] as String? ?? '';
    final weeklySteps = (race['weekly_total_steps'] as num?)?.toInt() ?? 0;
    final settled = race['settled_at'] != null;
    final points = (_raceData!['pointsBalance'] as num?)?.toInt() ?? 0;

    final members = ((_squadBoard?['members'] as List<dynamic>?) ?? [])
        .map((e) => SquadMemberGapModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final templates =
        ((_squadBoard?['gentle_reminder_templates'] as List<dynamic>?) ?? []);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            color: const Color(0xFFFFFDF8),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$weekId 周赛 · 当前积分 $points',
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  LinearProgressIndicator(
                    value: (weeklySteps / 35000).clamp(0.0, 1.0),
                    color: const Color(0xFFE06D44),
                    backgroundColor: const Color(0xFFF5EFE3),
                  ),
                  const SizedBox(height: 6),
                  Text('本周累计：$weeklySteps / 35,000 步（日均 5,000 步完赛）'),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    children: [
                      FilledButton(
                        onPressed: settled
                            ? null
                            : () async {
                                try {
                                  await widget.api.settleWeeklyRace();
                                  _snack('周赛自动结算完成！');
                                  await _load();
                                } catch (e) {
                                  _snack(e.toString());
                                }
                              },
                        child: Text(
                          settled ? '本周已结算' : '周日自动结算 (+2,500 积分)',
                        ),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => _openReplay(weekId),
                        icon: const Icon(Icons.play_arrow_rounded),
                        label: const Text('24秒赛跑回放'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            '互督与反霸凌缺口看板（仅看步数缺口 · 严禁身材焦虑）',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 6),
          Card(
            color: const Color(0xFFFFFDF8),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  ...members.map(
                    (m) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('${m.flagCode} ${m.nickname} · ${m.cityName}'),
                          Text(
                            m.isQualified
                                ? '✅ 已完赛 (${m.weeklySteps}步)'
                                : '距目标差 ${m.gapToGoal} 步',
                            style: TextStyle(
                              color: m.isQualified
                                  ? const Color(0xFF4C8B5C)
                                  : const Color(0xFFE06D44),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (templates.isNotEmpty) ...[
                    const Divider(),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: templates.take(3).map((t) {
                        final map = t as Map<String, dynamic>;
                        return ActionChip(
                          label: Text(map['text'] as String? ?? ''),
                          onPressed: () async {
                            try {
                              await widget.api.sendGentleNudge(
                                map['id'] as String? ?? '',
                              );
                              _snack('已发出温柔互助提醒');
                            } catch (e) {
                              _snack(e.toString());
                            }
                          },
                        );
                      }).toList(),
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            'Keep 式主题挑战徽章',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 6),
          ..._badges.map(
            (b) => Card(
              color: const Color(0xFFFFFDF8),
              child: ListTile(
                leading: Text(b.emoji, style: const TextStyle(fontSize: 24)),
                title: Text(b.title),
                subtitle: Text('${b.subtitle} · 需 ${b.goalSteps} 步'),
                trailing: b.unlocked
                    ? const Chip(label: Text('已点亮'))
                    : FilledButton.tonal(
                        onPressed: () async {
                          try {
                            await widget.api.claimBadge(b.badgeId);
                            _snack('已点亮徽章「${b.title}」(+${b.rewardPoints}积分)');
                            await _load();
                          } catch (e) {
                            _snack(e.toString());
                          }
                        },
                        child: const Text('点亮'),
                      ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            '三层积分兑换（正装不开放免费兑换）',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 6),
          ..._catalog.map(
            (item) => Card(
              color: const Color(0xFFFFFDF8),
              child: ListTile(
                title: Text(item.title),
                subtitle: Text(
                  item.postageRmb > 0
                      ? '${item.subtitle} · 需付邮 ¥${item.postageRmb.toStringAsFixed(1)}'
                      : item.subtitle,
                ),
                trailing: FilledButton.tonal(
                  onPressed: () => _handleRedeem(item),
                  child: Text('${item.costPoints}分'),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RaceReplayDialog extends StatefulWidget {
  final RaceReplayModel replay;
  const _RaceReplayDialog({required this.replay});

  @override
  State<_RaceReplayDialog> createState() => _RaceReplayDialogState();
}

class _RaceReplayDialogState extends State<_RaceReplayDialog> {
  double _elapsed = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(milliseconds: 100), (t) {
      if (!mounted) return;
      setState(() {
        _elapsed = (_elapsed + 0.25).clamp(0, widget.replay.durationSec.toDouble());
      });
      if (_elapsed >= widget.replay.durationSec) {
        t.cancel();
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  double _progressFor(RaceParticipantModel p) {
    if (p.keyframes.isEmpty || p.finishTimeSec <= 0) return 0;
    final ratio = (_elapsed / p.finishTimeSec).clamp(0.0, 1.0);
    final idx = (ratio * (p.keyframes.length - 1)).floor();
    return p.keyframes[idx].clamp(0.0, 1.0);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(
        '${widget.replay.weekId} 周赛回放 (${_elapsed.toStringAsFixed(1)}s / ${widget.replay.durationSec}s)',
      ),
      content: SizedBox(
        width: 320,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: widget.replay.participants.map((p) {
            final progress = _progressFor(p);
            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 5),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${p.flagCode} ${p.nickname}${p.isSelf ? " (我)" : ""}',
                        style: TextStyle(
                          fontWeight:
                              p.isSelf ? FontWeight.bold : FontWeight.normal,
                        ),
                      ),
                      Text('#${p.finishRank}'),
                    ],
                  ),
                  const SizedBox(height: 4),
                  LinearProgressIndicator(
                    value: progress,
                    color: p.isSelf
                        ? const Color(0xFFE06D44)
                        : const Color(0xFF4C8B5C),
                  ),
                ],
              ),
            );
          }).toList(),
        ),
      ),
      actions: [
        FilledButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('关闭回放'),
        ),
      ],
    );
  }
}
