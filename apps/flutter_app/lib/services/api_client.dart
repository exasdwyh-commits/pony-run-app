import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import '../models/models.dart';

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

  Future<Map<String, dynamic>> _get(String path) async {
    final res = await http.get(Uri.parse('$baseUrl$path'), headers: _headers);
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(body['message'] ?? 'API GET error');
    }
    return body;
  }

  Future<Map<String, dynamic>> _post(
      String path, Map<String, dynamic> payload) async {
    final res = await http.post(
      Uri.parse('$baseUrl$path'),
      headers: _headers,
      body: jsonEncode(payload),
    );
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) {
      throw Exception(body['message'] ?? 'API POST error');
    }
    return body;
  }

  Future<Map<String, dynamic>> fetchStableOverview() => _get('/api/stable');

  Future<Map<String, dynamic>> syncSteps(int rawSteps,
          {String source = 'healthkit'}) =>
      _post('/api/steps/sync', {'rawSteps': rawSteps, 'source': source});

  Future<Map<String, dynamic>> claimBox(String boxKey) =>
      _post('/api/stable/claim-box', {'boxKey': boxKey});

  Future<Map<String, dynamic>> activateRestDay() =>
      _post('/api/stable/rest-day', {});

  Future<List<GlobalPostcardModel>> fetchPlazaFeed(
      {String tab = 'global', String viewerRegion = 'CN'}) async {
    final data =
        await _get('/api/plaza/feed?tab=$tab&viewerRegion=$viewerRegion');
    final items = (data['items'] as List<dynamic>? ?? []);
    return items
        .map((e) => GlobalPostcardModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> sendSticker(String postcardId, String stickerId) async {
    await _post(
        '/api/plaza/postcards/$postcardId/sticker', {'stickerId': stickerId});
  }

  Future<String> sendGrass(String postcardId) async {
    final res = await _post('/api/plaza/postcards/$postcardId/grass', {});
    return res['lightNotice'] as String? ?? '已送出青草';
  }

  Future<Map<String, dynamic>> fetchCurrentRace() => _get('/api/races/current');

  Future<Map<String, dynamic>> settleWeeklyRace() => _post('/api/races/settle', {});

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

  Future<Map<String, dynamic>> fetchSpaceProfile() => _get('/api/space/profile');

  Future<Map<String, dynamic>> fetchKocDashboard() => _get('/api/koc/dashboard');
}
