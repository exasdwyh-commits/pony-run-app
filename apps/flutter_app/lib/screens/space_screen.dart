import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_client.dart';

class SpaceScreen extends StatefulWidget {
  final ApiClient api;
  final VoidCallback? onAccountChanged;

  const SpaceScreen({
    super.key,
    required this.api,
    this.onAccountChanged,
  });

  @override
  State<SpaceScreen> createState() => _SpaceScreenState();
}

class _SpaceScreenState extends State<SpaceScreen> {
  Map<String, dynamic>? _space;
  Map<String, dynamic>? _koc;
  Map<String, dynamic>? _compliance;
  final TextEditingController _inviteCodeCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _inviteCodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final profile = await widget.api.fetchSpaceProfile();
      final compliance = await widget.api.fetchComplianceStatus();
      Map<String, dynamic>? koc;
      final userMap = profile['user'] as Map<String, dynamic>;
      if (userMap['is_koc'] == true) {
        koc = await widget.api.fetchKocDashboard();
      }
      if (!mounted) return;
      setState(() {
        _space = profile;
        _koc = koc;
        _compliance = compliance;
      });
    } catch (_) {}
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _switchAccount(String userId) async {
    widget.api.userId = userId;
    widget.onAccountChanged?.call();
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    if (_space == null) {
      return const Center(child: CircularProgressIndicator());
    }
    final user =
        PublicUserProfile.fromJson(_space!['user'] as Map<String, dynamic>);
    final postcards = ((_space!['myPostcards'] as List<dynamic>?) ?? [])
        .map((e) => GlobalPostcardModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final badges = ((_space!['badges'] as List<dynamic>?) ?? [])
        .map((e) => ThemeBadgeModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final boundSquad = _space!['boundSquad'] as Map<String, dynamic>?;
    final singleZoneMode = _compliance?['single_zone_mode'] as bool? ?? false;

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
                    '${user.flagCode} ${user.nickname}${user.isKoc ? " · 认证 KOC 团长" : ""}',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text('城市：${user.cityName} · 连续打卡 ${user.streakDays} 天'),
                  const SizedBox(height: 4),
                  Text(
                    '可用积分：${user.pointsBalance} · 历史明信片：${postcards.length} 张',
                  ),
                  if (boundSquad != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      '所属跑团：${boundSquad['squad_name']}（团码 ${boundSquad['invite_code']}）',
                      style: const TextStyle(color: Color(0xFF4C8B5C)),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('宝妈用户 · 上海'),
                        selected: user.userId == 'u_cn_mom_01',
                        onSelected: (_) => _switchAccount('u_cn_mom_01'),
                      ),
                      ChoiceChip(
                        label: const Text('认证 KOC 团长 · 成都'),
                        selected: user.userId == 'u_cn_koc_01',
                        onSelected: (_) => _switchAccount('u_cn_koc_01'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            '动态徽章图鉴墙',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: badges
                .map(
                  (b) => Chip(
                    avatar: Text(b.emoji),
                    label: Text(b.unlocked ? b.title : '${b.title} (未点亮)'),
                    backgroundColor: b.unlocked
                        ? const Color(0xFFFDF1EA)
                        : const Color(0xFFF0EDE6),
                  ),
                )
                .toList(),
          ),
          const SizedBox(height: 12),
          if (user.isKoc && _koc != null)
            _buildKocWorkbench(_koc!)
          else
            Card(
              color: const Color(0xFFFFFDF8),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      '加入博主跑团（绑定专属团码）',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _inviteCodeCtrl,
                            decoration: const InputDecoration(
                              hintText: '输入团码如 XY21RUN',
                              isDense: true,
                              border: OutlineInputBorder(),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        FilledButton(
                          onPressed: () async {
                            final code = _inviteCodeCtrl.text.trim();
                            if (code.isEmpty) return;
                            try {
                              await widget.api.joinSquad(code);
                              _snack('已成功加入跑团！');
                              await _load();
                            } catch (e) {
                              _snack(e.toString());
                            }
                          },
                          child: const Text('加入'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 12),
          const Text(
            '步数生活明信片九宫格档案',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
          ),
          const SizedBox(height: 8),
          if (postcards.isEmpty)
            const Text('暂无已发布的步数明信片，去世界广场拍一张吧！')
          else
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 0.9,
              ),
              itemCount: postcards.length,
              itemBuilder: (_, idx) {
                final pc = postcards[idx];
                return Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFDF8),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFE7DEC9)),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(pc.flagCode, style: const TextStyle(fontSize: 20)),
                      const SizedBox(height: 4),
                      Text(
                        '${pc.stepsCount}步',
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 13,
                        ),
                      ),
                      Text(
                        pc.cityName,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 11),
                      ),
                    ],
                  ),
                );
              },
            ),
          const SizedBox(height: 12),
          Card(
            color: const Color(0xFFFFFDF8),
            child: SwitchListTile(
              title: const Text('双区合规总开关：单区隔离模式'),
              subtitle: const Text('开启后仅展示境内数据并暂停跨境明信片同步'),
              value: singleZoneMode,
              onChanged: (val) async {
                try {
                  await widget.api.toggleSingleZoneMode(val);
                  await _load();
                } catch (e) {
                  _snack(e.toString());
                }
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildKocWorkbench(Map<String, dynamic> koc) {
    final attr = koc['attribution'] as Map<String, dynamic>? ?? {};
    return Card(
      color: const Color(0xFFFFFDF8),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'KOC 团长工作台 · ${attr['squad_name'] ?? ''}',
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
            ),
            const SizedBox(height: 6),
            Text(
              '专属团码：${attr['invite_code']} · 商城券码：${attr['mall_coupon_code']}',
            ),
            Text(
              '周完赛率：${koc['weekly_completion_rate']}% · 小样申领：${attr['sample_claimed_count']} 人 · 正装复购：${attr['fullsize_orders_count']} 单',
            ),
            Text(
              '累计结算：¥${attr['settled_amount']}（含 35% 正装复购分佣 + 阶梯返点）',
              style: const TextStyle(
                color: Color(0xFFE06D44),
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            FilledButton.tonal(
              onPressed: () async {
                try {
                  final res =
                      await widget.api.simulateRepurchase(orderAmountRmb: 399);
                  _snack(
                    '模拟粉丝复购 ¥399 成功，新增 35% 分佣 ¥${res['baseCommission']}',
                  );
                  await _load();
                } catch (e) {
                  _snack(e.toString());
                }
              },
              child: const Text('模拟粉丝正装复购 ¥399'),
            ),
          ],
        ),
      ),
    );
  }
}
