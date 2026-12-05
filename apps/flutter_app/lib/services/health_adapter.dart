import 'dart:io';
import 'package:health/health.dart';

abstract class HealthStepAdapter {
  Future<bool> requestPermissions();
  Future<int> fetchTodaySteps();
  String get sourceName;
}

/// 真机 Apple HealthKit (iOS) & Google Health Connect (Android) 采集适配层
class NativeHealthAdapter implements HealthStepAdapter {
  final Health _health = Health();

  @override
  String get sourceName => Platform.isIOS ? 'healthkit' : 'health_connect';

  @override
  Future<bool> requestPermissions() async {
    await _health.configure();
    return _health.requestAuthorization(
      [HealthDataType.STEPS],
      permissions: [HealthDataAccess.READ],
    );
  }

  @override
  Future<int> fetchTodaySteps() async {
    final now = DateTime.now();
    final midnight = DateTime(now.year, now.month, now.day);
    final steps = await _health.getTotalStepsInInterval(midnight, now);
    return steps ?? 0;
  }
}

/// 模拟器/桌面调试降级实现
class MockHealthAdapter implements HealthStepAdapter {
  int _mockSteps = 6500;

  @override
  String get sourceName => 'manual_demo';

  @override
  Future<bool> requestPermissions() async => true;

  @override
  Future<int> fetchTodaySteps() async => _mockSteps;

  void addMockSteps(int delta) {
    _mockSteps += delta;
  }
}
