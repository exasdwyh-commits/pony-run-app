import 'package:flutter/material.dart';
import '../data/stickers.dart';
import '../models/models.dart';
import '../services/api_client.dart';

class PlazaScreen extends StatefulWidget {
  final ApiClient api;
  const PlazaScreen({super.key, required this.api});

  @override
  State<PlazaScreen> createState() => _PlazaScreenState();
}

class _PlazaScreenState extends State<PlazaScreen> {
  String _tab = 'global';
  List<GlobalPostcardModel> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await widget.api.fetchPlazaFeed(tab: _tab);
      if (!mounted) return;
      setState(() {
        _items = list;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'global', label: Text('全球')),
              ButtonSegment(value: 'city', label: Text('同城')),
              ButtonSegment(value: 'buddy', label: Text('搭子')),
              ButtonSegment(value: 'kol', label: Text('跑团')),
            ],
            selected: {_tab},
            onSelectionChanged: (s) {
              _tab = s.first;
              _load();
            },
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _items.length,
                  itemBuilder: (context, index) {
                    final pc = _items[index];
                    return Card(
                      color: const Color(0xFFFFFDF8),
                      margin: const EdgeInsets.only(bottom: 12),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${pc.flagCode} ${pc.authorNickname} · ${pc.cityName}',
                              style: const TextStyle(fontWeight: FontWeight.bold),
                            ),
                            const SizedBox(height: 6),
                            Text('今日步数：${pc.stepsCount} 步'),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 6,
                              children: pc.stickerCounts.entries
                                  .map(
                                    (e) => Chip(
                                      label: Text(
                                        '${renderStickerById(e.key)} ×${e.value}',
                                      ),
                                    ),
                                  )
                                  .toList(),
                            ),
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                OutlinedButton(
                                  onPressed: () async {
                                    await widget.api
                                        .sendSticker(pc.postcardId, 's01');
                                    await _load();
                                  },
                                  child: const Text('送贴纸 ✨'),
                                ),
                                const SizedBox(width: 8),
                                FilledButton.tonal(
                                  onPressed: () async {
                                    final notice =
                                        await widget.api.sendGrass(pc.postcardId);
                                    if (!mounted) return;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text(notice)),
                                    );
                                    await _load();
                                  },
                                  child: Text('送草料 (${pc.grassCount})'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}
