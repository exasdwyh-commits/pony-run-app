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
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final data = await widget.api.fetchStableOverview();
      if (!mounted) return;
      setState(() {
        _overview = data;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    }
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

    final pony = PonyModel.fromJson(_overview!['pony'] as Map<String, dynamic>);
    final today =
        DailyStepsModel.fromJson(_overview!['today'] as Map<String, dynamic>);
    final bubble = _overview!['emotionBubble'] as String? ?? '';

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
                    '${pony.ponyName} 的晨光马厩',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text('“$bubble”'),
                  const SizedBox(height: 12),
                  LinearProgressIndicator(
                    value: (today.effectiveSteps / 12000).clamp(0.0, 1.0),
                    color: const Color(0xFF4C8B5C),
                    backgroundColor: const Color(0xFFF5EFE3),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '今日有效步数：${today.effectiveSteps} / 12,000 步封顶 · 草料 ${pony.hayCount} · 风尚币 ${pony.fashionCoins}',
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: FilledButton(
                          onPressed: () async {
                            _health.addMockSteps(2500);
                            final steps = await _health.fetchTodaySteps();
                            await widget.api
                                .syncSteps(steps, source: _health.sourceName);
                            await _load();
                          },
                          child: const Text('同步步数 +2,500'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton(
                        onPressed: () async {
                          await widget.api.activateRestDay();
                          await _load();
                        },
                        child: const Text('启用休养日'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
