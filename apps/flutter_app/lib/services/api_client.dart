import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import '../models/models.dart';

class ApiException implements Exception {
  final int statusCode;
  final String errorCode;
  final String message;

  const ApiException({
    required this.statusCode,
    required this.errorCode,
    required this.message,
  });

  @override
  String toString() => message;
}

class ApiClient {
  final String baseUrl;
  String userId;

  ApiClient({
    this.baseUrl = ApiConfig.baseUrl,
    this.userId = ApiConfig.defaultDemoUserId,
  });

  Map<String, String> get _headers => {
        'content-type': 'application/json',
        'x-user-id': userId,
      };

  Map<String, dynamic> _parseResponse(http.Response res) {
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw ApiException(
        statusCode: res.statusCode,
        errorCode: body['error'] as String? ?? 'API_ERROR',
        message: body['message'] as String? ?? '请求失败 (${res.statusCode})',
      );
    }
    return body;
  }

  Future<Map<String, dynamic>> _get(String path) async {
    final res = await http.get(Uri.parse('$baseUrl$path'), headers: _headers);
    return _parseResponse(res);
  }

  Future<Map<String, dynamic>> _post(
      String path, Map<String, dynamic> payload) async {
    final res = await http.post(
      Uri.parse('$baseUrl$path'),
      headers: _headers,
      body: jsonEncode(payload),
    );
    return _parseResponse(res);
  }

  Future<Map<String, dynamic>> _patch(
      String path, Map<String, dynamic> payload) async {
    final res = await http.patch(
      Uri.parse('$baseUrl$path'),
      headers: _headers,
      body: jsonEncode(payload),
    );
    return _parseResponse(res);
  }

  // Bootstrap & Account
  Future<Map<String, dynamic>> fetchBootstrapMeta() =>
      _get('/api/bootstrap/meta');

  Future<Map<String, dynamic>> giveCrossBorderConsent() =>
      _post('/api/me/consent', {});

  Future<Map<String, dynamic>> updatePreferences({
    required bool thursdayNudgeEnabled,
  }) =>
      _patch('/api/me/preferences', {
        'thursday_nudge_enabled': thursdayNudgeEnabled,
      });

  // Tab 1: Stable & Pony
  Future<Map<String, dynamic>> fetchStableOverview() => _get('/api/stable');

  Future<Map<String, dynamic>> syncSteps(int rawSteps,
          {String source = 'healthkit'}) =>
      _post('/api/steps/sync', {'rawSteps': rawSteps, 'source': source});

  Future<Map<String, dynamic>> claimBox(String boxKey) =>
      _post('/api/stable/claim-box', {'boxKey': boxKey});

  Future<Map<String, dynamic>> activateRestDay() =>
      _post('/api/stable/rest-day', {});

  Future<Map<String, dynamic>> unlockSkinSet(String setId) =>
      _post('/api/pony/unlock-skin', {'setId': setId});

  Future<Map<String, dynamic>> renamePony(String ponyName) =>
      _patch('/api/pony/name', {'ponyName': ponyName});

  Future<Map<String, dynamic>> claimRewardAd() =>
      _post('/api/stable/reward-ad', {});

  // Tab 2: World Plaza
  Future<Map<String, dynamic>> fetchPlazaFeedRaw({
    String tab = 'global',
    String viewerRegion = 'CN',
  }) =>
      _get('/api/plaza/feed?tab=$tab&viewerRegion=$viewerRegion');

  Future<List<GlobalPostcardModel>> fetchPlazaFeed({
    String tab = 'global',
    String viewerRegion = 'CN',
  }) async {
    final data =
        await fetchPlazaFeedRaw(tab: tab, viewerRegion: viewerRegion);
    final items = (data['items'] as List<dynamic>? ?? []);
    return items
        .map((e) => GlobalPostcardModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> createPostcard({
    required int stepsCount,
    required String imageUrl,
    required String captionTemplateId,
    required EquippedSkin skinSnapshot,
  }) =>
      _post('/api/plaza/postcards', {
        'steps_count': stepsCount,
        'image_url': imageUrl,
        'caption_template_id': captionTemplateId,
        'pony_skin_snapshot': skinSnapshot.toJson(),
      });

  Future<void> sendSticker(String postcardId, String stickerId) async {
    await _post(
        '/api/plaza/postcards/$postcardId/sticker', {'stickerId': stickerId});
  }

  Future<String> sendGrass(String postcardId) async {
    final res = await _post('/api/plaza/postcards/$postcardId/grass', {});
    return res['lightNotice'] as String? ?? '已送出青草';
  }

  Future<Map<String, dynamic>> addRelation(
    String targetUidHash, {
    String relationType = 'buddy',
  }) =>
      _post('/api/plaza/relations', {
        'target_uid_hash': targetUidHash,
        'relation_type': relationType,
      });

  // Tab 3: Weekly Race, Squad Board, Badges, Exchange
  Future<Map<String, dynamic>> fetchCurrentRace() => _get('/api/races/current');

  Future<Map<String, dynamic>> settleWeeklyRace() =>
      _post('/api/races/settle', {});

  Future<RaceReplayModel> fetchReplay(String weekId) async {
    final data = await _get('/api/races/replay/$weekId');
    return RaceReplayModel.fromJson(data);
  }

  Future<Map<String, dynamic>> fetchSquadBoard() =>
      _get('/api/races/squad-board');

  Future<Map<String, dynamic>> sendGentleNudge(String message) =>
      _post('/api/races/nudge', {'message': message});

  Future<Map<String, dynamic>> fetchBadges() => _get('/api/races/badges');

  Future<Map<String, dynamic>> claimBadge(String badgeId) =>
      _post('/api/races/badges/$badgeId/claim', {});

  Future<List<ExchangeItemModel>> fetchExchangeCatalog() async {
    final data = await _get('/api/exchange/catalog');
    final items = (data['items'] as List<dynamic>? ?? []);
    return items
        .map((e) => ExchangeItemModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> redeemItem(String itemId, bool postagePaid) =>
      _post('/api/exchange/redeem', {
        'itemId': itemId,
        'postagePaid': postagePaid,
      });

  // Tab 4: Personal Space, KOC Workbench & Compliance
  Future<Map<String, dynamic>> fetchSpaceProfile() =>
      _get('/api/space/profile');

  Future<Map<String, dynamic>> fetchKocDashboard() =>
      _get('/api/koc/dashboard');

  Future<Map<String, dynamic>> joinSquad(String inviteCode) =>
      _post('/api/koc/join-squad', {'invite_code': inviteCode});

  Future<Map<String, dynamic>> simulateRepurchase({
    double orderAmountRmb = 399,
    String buyerNickname = '试吃转化粉丝',
  }) =>
      _post('/api/koc/simulate-repurchase', {
        'order_amount_rmb': orderAmountRmb,
        'buyer_nickname': buyerNickname,
      });

  Future<Map<String, dynamic>> fetchComplianceStatus() =>
      _get('/api/compliance/status');

  Future<Map<String, dynamic>> toggleSingleZoneMode(bool enabled) =>
      _post('/api/compliance/single-zone-toggle', {'enabled': enabled});
}
