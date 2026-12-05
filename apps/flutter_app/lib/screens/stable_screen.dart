import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_client.dart';
import '../services/health_adapter.dart';

class StableScreen extends StatefulWidget {
  final ApiClient api;
  const StableScreen({super.key, required this.api});

  @override
  State<StableScreen> createState() => _StableScreenState();
}

class _StableScreenState extends State<StableScreen> {
  final MockHealthAdapter _health = MockHealthAdapter();
  Map<String, dynamic>? _overview;
  List<SkinSetModel> _skins = [];
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([
        widget.api.fetchStableOverview(),
        widget.api.fetchBootstrapMeta(),
      ]);
      if (!mounted) return;
      final metaSkins = (results[1]['skins'] as List<dynamic>? ?? [])
          .map((e) => SkinSetModel.fromJson(e as Map<String, dynamic>))
          .toList();
      setState(() {
        _overview = results[0];
        _skins = metaSkins;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    }
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _claimBox(String boxKey, String label) async {
    try {
      final res = await widget.api.claimBox(boxKey);
      final claimed = res['claimed'] as Map<String, dynamic>?;
      _snack(
        '已收取「$label」：+${claimed?['hay'] ?? 0} 草料 · +${claimed?['coins'] ?? 0} 风尚币',
      );
      await _load();
    } catch (e) {
      _snack(e.toString());
    }
  }

  Future<void> _renamePony(String currentName) async {
    final controller = TextEditingController(text: currentName);
    final nextName = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('给小马起个名字'),
        content: TextField(
          controller: controller,
          maxLength: 16,
          decoration: const InputDecoration(hintText: '输入 1–16 字小马昵称'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('取消'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, controller.text.trim()),
            child: const Text('保存'),
          ),
        ],
      ),
    );
    if (nextName == null || nextName.isEmpty) return;
    try {
      await widget.api.renamePony(nextName);
      _snack('小马已更名为「$nextName」');
      await _load();
    } catch (e) {
      _snack(e.toString());
    }
  }

  void _openWardrobe(PonyModel pony) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                '统一底马 · 纯外观衣橱（零竞技属性）',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 360,
                child: ListView.builder(
                  itemCount: _skins.length,
                  itemBuilder: (_, idx) {
                    final skin = _skins[idx];
                    final unlocked = pony.unlockedSkinIds.contains(skin.setId);
                    final costLabel = unlocked
                        ? '已解锁 · 点击穿戴'
                        : skin.unlockType == 'points'
                            ? '${skin.unlockCost} 积分'
                            : '${skin.unlockCost} 风尚币';
                    return ListTile(
                      leading: Icon(
                        unlocked ? Icons.check_circle : Icons.lock_outline,
                        color: unlocked
                            ? const Color(0xFF4C8B5C)
                            : const Color(0xFF8C7D70),
                      ),
                      title: Text(skin.name),
                      subtitle: Text(skin.subtitle),
                      trailing: FilledButton.tonal(
                        onPressed: () async {
                          try {
                            await widget.api.unlockSkinSet(skin.setId);
                            if (ctx.mounted) Navigator.pop(ctx);
                            _snack(unlocked
                                ? '已换上「${skin.name}」'
                                : '已解锁并换上「${skin.name}」');
                            await _load();
                          } catch (e) {
                            _snack(e.toString());
                          }
                        },
                        child: Text(costLabel),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('请先启动服务端: $_error'),
              const SizedBox(height: 12),
              FilledButton(onPressed: _load, child: const Text('重试连接')),
            ],
          ),
        ),
      );
    }
    if (_overview == null) {
      return const Center(child: CircularProgressIndicator());
    }

    final user =
        PublicUserProfile.fromJson(_overview!['user'] as Map<String, dynamic>);
    final pony = PonyModel.fromJson(_overview!['pony'] as Map<String, dynamic>);
    final today =
        DailyStepsModel.fromJson(_overview!['today'] as Map<String, dynamic>);
    final bubble = _overview!['emotionBubble'] as String? ?? '';
    final weekly = _overview!['weeklyProgress'] as Map<String, dynamic>? ?? {};
    final weeklySteps = (weekly['weekly_total_steps'] as num?)?.toInt() ?? 0;
    final goalSteps = (weekly['goal_steps'] as num?)?.toInt() ?? 35000;

    final tug = _overview!['teamTug'] as Map<String, dynamic>? ?? {};
    final myTeam = tug['myTeam'] != null
        ? TeamStandingModel.fromJson(tug['myTeam'] as Map<String, dynamic>)
        : null;
    final rivalTeam = tug['rivalTeam'] != null
        ? TeamStandingModel.fromJson(tug['rivalTeam'] as Map<String, dynamic>)
        : null;

    final boxes = [
      (key: 'morning', label: '早安收草', steps: 2000, bit: 1),
      (key: 'noon', label: '午间补给', steps: 5000, bit: 2),
      (key: 'evening', label: '晚霞丰收', steps: 8000, bit: 4),
    ];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (myTeam != null && rivalTeam != null)
            Card(
              color: const Color(0xFFFFFDF8),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '${myTeam.flagCode} ${myTeam.name} ${myTeam.totalSteps}步',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        Text(
                          '${rivalTeam.flagCode} ${rivalTeam.name} ${rivalTeam.totalSteps}步',
                          style: const TextStyle(color: Color(0xFF7A6D62)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    LinearProgressIndicator(
                      value: (myTeam.totalSteps + rivalTeam.totalSteps) > 0
                          ? myTeam.totalSteps /
                              (myTeam.totalSteps + rivalTeam.totalSteps)
                          : 0.5,
                      color: const Color(0xFFE06D44),
                      backgroundColor: const Color(0xFFE9DFD1),
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 12),
          Card(
            color: const Color(0xFFFFFDF8),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '🐎 ${pony.ponyName} 的晨光马厩',
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      IconButton(
                        tooltip: '修改小马名字',
                        onPressed: () => _renamePony(pony.ponyName),
                        icon: const Icon(Icons.edit_outlined, size: 18),
                      ),
                    ],
                  ),
                  Text('“$bubble”'),
                  const SizedBox(height: 12),
                  LinearProgressIndicator(
                    value: (today.effectiveSteps / 12000).clamp(0.0, 1.0),
                    color: const Color(0xFF4C8B5C),
                    backgroundColor: const Color(0xFFF5EFE3),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '今日有效：${today.effectiveSteps} / 12,000 步封顶（原始 ${today.rawSteps} 步）',
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '本周耐力：$weeklySteps / $goalSteps 步 · 草料 ${pony.hayCount} · 风尚币 ${pony.fashionCoins}',
                    style: const TextStyle(fontSize: 12, color: Color(0xFF6B5E53)),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      FilledButton(
                        onPressed: () async {
                          _health.addMockSteps(2500);
                          final steps = await _health.fetchTodaySteps();
                          await widget.api
                              .syncSteps(steps, source: _health.sourceName);
                          await _load();
                        },
                        child: const Text('同步步数 +2,500'),
                      ),
                      OutlinedButton(
                        onPressed: today.isRestDay || user.restDaysLeft <= 0
                            ? null
                            : () async {
                                try {
                                  final res = await widget.api.activateRestDay();
                                  _snack(res['message'] as String? ?? '休养日已启用');
                                  await _load();
                                } catch (e) {
                                  _snack(e.toString());
                                }
                              },
                        child: Text(
                          today.isRestDay
                              ? '休养保护中'
                              : '休养日 (${user.restDaysLeft})',
                        ),
                      ),
                      FilledButton.tonal(
                        onPressed: () => _openWardrobe(pony),
                        child: const Text('换装衣橱'),
                      ),
                      TextButton(
                        onPressed: () async {
                          try {
                            final res = await widget.api.claimRewardAd();
                            _snack(res['message'] as String? ?? '已领风尚币');
                            await _load();
                          } catch (e) {
                            _snack(e.toString());
                          }
                        },
                        child: const Text('激励领币 +60'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            '早中晚三段收割宝箱（2k / 5k / 8k 步）',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 8),
          Row(
            children: boxes.map((box) {
              final claimed = (today.boxesClaimedMask & box.bit) != 0;
              final ready = !claimed && today.rawSteps >= box.steps;
              return Expanded(
                child: Card(
                  color: claimed
                      ? const Color(0xFFF0EDE6)
                      : const Color(0xFFFFFDF8),
                  child: InkWell(
                    onTap: ready ? () => _claimBox(box.key, box.label) : null,
                    borderRadius: BorderRadius.circular(12),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        vertical: 12,
                        horizontal: 8,
                      ),
                      child: Column(
                        children: [
                          Text(
                            claimed ? '✅' : (ready ? '🎁' : '🔒'),
                            style: const TextStyle(fontSize: 22),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            box.label,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            '${box.steps} 步',
                            style: const TextStyle(fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }
}
