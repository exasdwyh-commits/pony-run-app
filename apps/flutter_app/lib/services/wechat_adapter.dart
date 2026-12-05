import 'dart:async';
import 'dart:io';
import 'package:fluwx/fluwx.dart';

abstract class WeChatBridge {
  Future<void> registerApp({required String appId, required String universalLink});
  Future<String?> loginWithWeChat();
  Future<bool> sharePosterToMoments({required String imagePath, required String title});
  Future<bool> openMiniProgramMall({
    required String userName,
    required String path,
  });
}

/// 微信开放平台正式 SDK 适配层（仅用于登录、海报分享与跳独立小程序商城核销）
class FluwxWeChatAdapter implements WeChatBridge {
  final Fluwx _fluwx = Fluwx();

  @override
  Future<void> registerApp({
    required String appId,
    required String universalLink,
  }) async {
    await _fluwx.registerApi(
      appId: appId,
      doOnAndroid: true,
      doOnIOS: true,
      universalLink: universalLink,
    );
  }

  @override
  Future<String?> loginWithWeChat() async {
    final completer = Completer<String?>();
    late final FluwxCancelable cancelable;
    cancelable = _fluwx.addSubscriber((response) {
      if (response is WeChatAuthResponse && !completer.isCompleted) {
        completer.complete(response.isSuccessful ? response.code : null);
        cancelable.cancel();
      }
    });

    final launched = await _fluwx.authBy(
      which: NormalAuth(scope: 'snsapi_userinfo', state: 'pony_run_login'),
    );
    if (!launched && !completer.isCompleted) {
      cancelable.cancel();
      return null;
    }

    return completer.future.timeout(
      const Duration(seconds: 60),
      onTimeout: () {
        cancelable.cancel();
        return null;
      },
    );
  }

  @override
  Future<bool> sharePosterToMoments({
    required String imagePath,
    required String title,
  }) async {
    return _fluwx.share(
      WeChatShareImageModel(
        WeChatImage.file(File(imagePath)),
        title: title,
        scene: WeChatScene.timeline,
      ),
    );
  }

  @override
  Future<bool> openMiniProgramMall({
    required String userName,
    required String path,
  }) async {
    return _fluwx.open(
      target: MiniProgram(
        username: userName,
        path: path,
      ),
    );
  }
}

class MockWeChatBridge implements WeChatBridge {
  @override
  Future<void> registerApp({
    required String appId,
    required String universalLink,
  }) async {}

  @override
  Future<String?> loginWithWeChat() async => 'mom';

  @override
  Future<bool> sharePosterToMoments({
    required String imagePath,
    required String title,
  }) async =>
      true;

  @override
  Future<bool> openMiniProgramMall({
    required String userName,
    required String path,
  }) async =>
      true;
}
