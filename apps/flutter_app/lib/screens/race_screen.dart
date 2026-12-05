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
  List<ExchangeItemModel> _catalog = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await widget.api.fetchCurrentRace();
      final cat = await widget.api.fetchExchangeCatalog();
      if (!mounted) return;
      setState(() {
        _raceData = r;
        _catalog = cat;
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    if (_raceData == null) {
      return const Center(child: CircularProgressIndicator());
    }
    final race = _raceData!['race'] as Map<String, dynamic>;
    final points = (_raceData!['pointsBalance'] as num?)?.toInt() ?? 0;

    return ListView(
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
                  '${race['week_id']} 周赛 · 当前积分 $points',
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Text('本周累计：${race['weekly_total_steps']} / 35,000 步'),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () async {
                    await widget.api.settleWeeklyRace();
                    await _load();
                  },
                  child: const Text('周日自动结算 (+2,500 积分)'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        const Text(
          '三层积分兑换（正装不开放免费兑换）',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        const SizedBox(height: 8),
        ..._catalog.map(
          (item) => Card(
            color: const Color(0xFFFFFDF8),
            child: ListTile(
              title: Text(item.title),
              subtitle: Text(item.subtitle),
              trailing: Text('${item.costPoints}分'),
            ),
          ),
        ),
      ],
    );
  }
}
