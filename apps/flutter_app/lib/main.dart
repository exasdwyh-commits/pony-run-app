import 'package:flutter/material.dart';
import 'screens/plaza_screen.dart';
import 'screens/race_screen.dart';
import 'screens/space_screen.dart';
import 'screens/stable_screen.dart';
import 'services/api_client.dart';

void main() {
  runApp(const PonyRunApp());
}

class PonyRunApp extends StatelessWidget {
  const PonyRunApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '小马快跑',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: const Color(0xFFFAF6EE),
        colorScheme: const ColorScheme.light(
          primary: Color(0xFFE06D44),
          secondary: Color(0xFF4C8B5C),
          surface: Color(0xFFFFFDF8),
          onSurface: Color(0xFF2D2620),
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFFFAF6EE),
          foregroundColor: Color(0xFF2D2620),
          elevation: 0,
        ),
      ),
      home: const PonyHomeShell(),
    );
  }
}

class PonyHomeShell extends StatefulWidget {
  const PonyHomeShell({super.key});

  @override
  State<PonyHomeShell> createState() => _PonyHomeShellState();
}

class _PonyHomeShellState extends State<PonyHomeShell> {
  final ApiClient _api = ApiClient();
  int _tabIndex = 0;
  int _accountEpoch = 0;

  void _handleAccountChanged() {
    setState(() => _accountEpoch += 1);
  }

  @override
  Widget build(BuildContext context) {
    final screens = [
      StableScreen(key: ValueKey('stable_$_accountEpoch'), api: _api),
      PlazaScreen(key: ValueKey('plaza_$_accountEpoch'), api: _api),
      RaceScreen(key: ValueKey('race_$_accountEpoch'), api: _api),
      SpaceScreen(
        key: ValueKey('space_$_accountEpoch'),
        api: _api,
        onAccountChanged: _handleAccountChanged,
      ),
    ];

    return Scaffold(
      body: SafeArea(child: screens[_tabIndex]),
      // 严格 4 Tab 极简架构，严禁私信聊天室与长评论入口
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        backgroundColor: const Color(0xFFFFFDF8),
        indicatorColor: const Color(0xFFFDF1EA),
        onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home),
            label: '我的马厩',
          ),
          NavigationDestination(
            icon: Icon(Icons.explore_outlined),
            selectedIcon: Icon(Icons.explore),
            label: '世界广场',
          ),
          NavigationDestination(
            icon: Icon(Icons.emoji_events_outlined),
            selectedIcon: Icon(Icons.emoji_events),
            label: '周赛与奖牌',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: '我的空间',
          ),
        ],
      ),
    );
  }
}
