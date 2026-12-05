import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_client.dart';

class SpaceScreen extends StatefulWidget {
  final ApiClient api;
  const SpaceScreen({super.key, required this.api});

  @override
  State<SpaceScreen> createState() => _SpaceScreenState();
}

class _SpaceScreenState extends State<SpaceScreen> {
  Map<String, dynamic>? _space;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final data = await widget.api.fetchSpaceProfile();
      if (!mounted) return;
      setState(() => _space = data);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    if (_space == null) {
      return const Center(child: CircularProgressIndicator());
    }
    final user =
        PublicUserProfile.fromJson(_space!['user'] as Map<String, dynamic>);
    final postcards = (_space!['myPostcards'] as List<dynamic>? ?? []);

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
                  '${user.flagCode} ${user.nickname}',
                  style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 4),
                Text('城市：${user.cityName} · 连续打卡 ${user.streakDays} 天'),
                const SizedBox(height: 4),
                Text('当前可用积分：${user.pointsBalance} · 历史明信片：${postcards.length} 张'),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
