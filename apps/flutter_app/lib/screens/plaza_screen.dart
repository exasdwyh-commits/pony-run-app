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
  String _locale = 'zh-CN';
  List<GlobalPostcardModel> _items = [];
  Set<String> _followedHashes = {};
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final raw = await widget.api.fetchPlazaFeedRaw(tab: _tab);
      if (!mounted) return;
      final items = (raw['items'] as List<dynamic>? ?? [])
          .map((e) => GlobalPostcardModel.fromJson(e as Map<String, dynamic>))
          .toList();
      final followed = ((raw['followedHashes'] as List<dynamic>?) ?? [])
          .map((e) => e.toString())
          .toSet();
      setState(() {
        _items = items;
        _followedHashes = followed;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  void _openStickerPicker(GlobalPostcardModel pc) {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '选择预设贴纸夸夸（仅传 ID · 按母语渲染）',
                style: Theme.of(ctx).textTheme.titleMedium,
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: kPresetStickers
                    .map(
                      (s) => ActionChip(
                        label: Text(s.render(_locale)),
                        onPressed: () async {
                          Navigator.pop(ctx);
                          try {
                            await widget.api.sendSticker(pc.postcardId, s.id);
                            await _load();
                          } catch (e) {
                            _snack(e.toString());
                          }
                        },
                      ),
                    )
                    .toList(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openComposer() async {
    final overview = await widget.api.fetchStableOverview();
    if (!mounted) return;
    final today =
        DailyStepsModel.fromJson(overview['today'] as Map<String, dynamic>);
    final pony = PonyModel.fromJson(overview['pony'] as Map<String, dynamic>);
    String selectedScene = '/assets/scenes/shanghai_sycamore.jpg';
    String selectedCaption = 'cap_commute';

    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  '发布 Ins 风格步数明信片（仅城市级标签 · 零 GPS）',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                Text('将叠加今日步数：${today.rawSteps} 步 · 当前小马穿搭快照'),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: selectedScene,
                  decoration: const InputDecoration(labelText: '选择生活场景照'),
                  items: const [
                    DropdownMenuItem(
                      value: '/assets/scenes/shanghai_sycamore.jpg',
                      child: Text('上海梧桐绿道'),
                    ),
                    DropdownMenuItem(
                      value: '/assets/scenes/chengdu_tea.jpg',
                      child: Text('成都元气早茶'),
                    ),
                    DropdownMenuItem(
                      value: '/assets/scenes/hangzhou_lake.jpg',
                      child: Text('西湖晨雾步道'),
                    ),
                  ],
                  onChanged: (v) {
                    if (v != null) setModalState(() => selectedScene = v);
                  },
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  value: selectedCaption,
                  decoration: const InputDecoration(labelText: '生活状态模板'),
                  items: const [
                    DropdownMenuItem(
                      value: 'cap_commute',
                      child: Text('通勤路上的小确幸'),
                    ),
                    DropdownMenuItem(
                      value: 'cap_sunset',
                      child: Text('散步配晚霞刚刚好'),
                    ),
                    DropdownMenuItem(
                      value: 'cap_morning',
                      child: Text('早起打卡认真生活'),
                    ),
                  ],
                  onChanged: (v) {
                    if (v != null) setModalState(() => selectedCaption = v);
                  },
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: () => Navigator.pop(ctx, true),
                    child: const Text('发布明信片'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (confirmed != true) return;
    await _submitPostcard(
      stepsCount: today.rawSteps,
      imageUrl: selectedScene,
      captionTemplateId: selectedCaption,
      skin: pony.equippedSkin,
    );
  }

  Future<void> _submitPostcard({
    required int stepsCount,
    required String imageUrl,
    required String captionTemplateId,
    required EquippedSkin skin,
  }) async {
    try {
      final res = await widget.api.createPostcard(
        stepsCount: stepsCount,
        imageUrl: imageUrl,
        captionTemplateId: captionTemplateId,
        skinSnapshot: skin,
      );
      _snack(res['auditNotice'] as String? ?? '步数明信片已发布');
      await _load();
    } on ApiException catch (e) {
      if (e.statusCode == 428 && mounted) {
        final agreed = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('首次公开明信片 · 跨境隐私单独同意'),
            content: const Text(
              '公开明信片仅同步昵称、城市级标签、小马穿搭与今日步数，绝不传输手机号、微信 OpenID、体重或精确 GPS 经纬度。是否同意公开？',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('暂不公开'),
              ),
              FilledButton(
                onPressed: () => Navigator.pop(ctx, true),
                child: const Text('同意并发布'),
              ),
            ],
          ),
        );
        if (agreed == true) {
          await widget.api.giveCrossBorderConsent();
          await _submitPostcard(
            stepsCount: stepsCount,
            imageUrl: imageUrl,
            captionTemplateId: captionTemplateId,
            skin: skin,
          );
        }
      } else {
        _snack(e.message);
      }
    } catch (e) {
      _snack(e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openComposer,
        icon: const Icon(Icons.photo_camera_outlined),
        label: const Text('发明信片'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: Row(
              children: [
                Expanded(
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
                const SizedBox(width: 8),
                DropdownButton<String>(
                  value: _locale,
                  underline: const SizedBox.shrink(),
                  items: const [
                    DropdownMenuItem(value: 'zh-CN', child: Text('中')),
                    DropdownMenuItem(value: 'en', child: Text('EN')),
                    DropdownMenuItem(value: 'ja', child: Text('日')),
                    DropdownMenuItem(value: 'ko', child: Text('한')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _locale = v);
                  },
                ),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : RefreshIndicator(
                    onRefresh: _load,
                    child: ListView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 88),
                      itemCount: _items.length,
                      itemBuilder: (context, index) {
                        final pc = _items[index];
                        final isFollowed =
                            _followedHashes.contains(pc.authorUidHash);
                        return Card(
                          color: const Color(0xFFFFFDF8),
                          margin: const EdgeInsets.only(bottom: 12),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      '${pc.flagCode} ${pc.authorNickname} · ${pc.cityName}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                    TextButton.icon(
                                      onPressed: isFollowed
                                          ? null
                                          : () async {
                                              await widget.api.addRelation(
                                                pc.authorUidHash,
                                              );
                                              _snack(
                                                '已与 ${pc.authorNickname} 结成互督搭子',
                                              );
                                              await _load();
                                            },
                                      icon: Icon(
                                        isFollowed
                                            ? Icons.check
                                            : Icons.person_add_alt_1,
                                        size: 16,
                                      ),
                                      label: Text(isFollowed ? '已关注' : '加搭子'),
                                    ),
                                  ],
                                ),
                                Text('今日步数：${pc.stepsCount} 步'),
                                const SizedBox(height: 8),
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 4,
                                  children: pc.stickerCounts.entries
                                      .map(
                                        (e) => Chip(
                                          visualDensity: VisualDensity.compact,
                                          label: Text(
                                            '${renderStickerById(e.key, locale: _locale)} ×${e.value}',
                                          ),
                                        ),
                                      )
                                      .toList(),
                                ),
                                const SizedBox(height: 8),
                                Row(
                                  children: [
                                    OutlinedButton(
                                      onPressed: () => _openStickerPicker(pc),
                                      child: const Text('选贴纸夸夸 ✨'),
                                    ),
                                    const SizedBox(width: 8),
                                    FilledButton.tonal(
                                      onPressed: () async {
                                        final notice = await widget.api
                                            .sendGrass(pc.postcardId);
                                        _snack(notice);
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
          ),
        ],
      ),
    );
  }
}
