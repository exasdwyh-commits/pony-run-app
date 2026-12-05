class ApiConfig {
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://127.0.0.1:3001',
  );

  static const String defaultDemoUserId = 'u_cn_mom_01';
  static const int dailyEffectiveStepCap = 12000;
  static const int weeklyRaceGoalSteps = 35000;
}
