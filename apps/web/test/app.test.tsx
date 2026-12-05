import * as THREE from 'three';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PONY_SKIN_SETS, PRESET_STICKERS } from '@pony-run/shared';
import { PonyCanvas } from '../src/components/PonyCanvas';
import { PonyStage3D } from '../src/components/PonyStage3D';
import { PolaroidCard } from '../src/components/PolaroidCard';
import { SpaceTab } from '../src/tabs/SpaceTab';
import { resolveAtmosphere } from '../src/three/atmosphere';
import { applySkinToPony } from '../src/three/ponyModel';
import { createWaterShaderMaterial } from '../src/three/waterShader';

describe('《小马快跑》Web UI 与 3D 渲染管线核心测试', () => {
  it('renders unified PonyCanvas SVG and falls back cleanly in PonyStage3D without WebGL', () => {
    const { container } = render(<PonyCanvas skin={PONY_SKIN_SETS[0]!.slots} />);
    expect(container.querySelector('svg[aria-label="小马形象"]')).toBeInTheDocument();

    const fallback = render(<PonyStage3D skin={PONY_SKIN_SETS[0]!.slots} actionMode="Idle" />);
    expect(fallback.container.querySelector('svg[aria-label="小马形象"]')).toBeInTheDocument();
  });

  it('applies 5-slot zero-attribute skin colors and toggles only matching 3D accessory', () => {
    const group = new THREE.Group();
    const accDaisy = new THREE.Group();
    accDaisy.name = 'Acc_acc_daisy';
    const accHat = new THREE.Group();
    accHat.name = 'Acc_acc_straw_hat';

    const coatMat = new THREE.MeshStandardMaterial({ name: 'Mat_Coat', color: '#000000' });
    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), coatMat);

    group.add(accDaisy, accHat, bodyMesh);

    const matchaSet = PONY_SKIN_SETS[3]!;
    const res = applySkinToPony(group, matchaSet.slots);

    expect(res.visibleAccessories).toEqual(['Acc_acc_straw_hat']);
    expect(accHat.visible).toBe(true);
    expect(accDaisy.visible).toBe(false);
    expect(`#${coatMat.color.getHexString()}`.toLowerCase()).toBe(matchaSet.palette.coat.toLowerCase());
  });

  it('builds Beer-Lambert water shader and resolves warm/cool atmosphere presets', () => {
    const waterMat = createWaterShaderMaterial();
    expect(waterMat.fragmentShader).toContain('exp(-vDepth * 2.55)');
    expect(waterMat.uniforms.uTime?.value).toBe(0);

    const starry = resolveAtmosphere('bg_starry_camp');
    expect(starry.lanternIntensity).toBeGreaterThan(4);
    expect(starry.skyHex).toBe('#233248');
  });

  it('renders PolaroidCard in multiple locales and sends preset sticker IDs only', () => {
    const onSendSticker = vi.fn();
    const onSendGrass = vi.fn();

    render(
      <PolaroidCard
        postcard={{
          postcard_id: 'pc_test_01',
          author_uid_hash: 'hash_tokyo',
          author_nickname: 'Mika',
          region_code: 'GLOBAL',
          flag_code: '🇯🇵',
          city_name: 'Tokyo',
          pony_skin_snapshot: PONY_SKIN_SETS[2]!.slots,
          steps_count: 10_280,
          image_url: '/assets/scenes/tokyo_sakura.jpg',
          caption_template_id: 'cap_park',
          audit_status_cn: 'approved',
          audit_status_global: 'approved',
          sticker_counts_json: { s01: 4 },
          grass_count: 7,
          created_at: '2026-12-01T10:00:00.000Z',
        }}
        locale="en"
        isFollowed={false}
        isSelf={false}
        onSendSticker={onSendSticker}
        onSendGrass={onSendGrass}
        onToggleBuddy={vi.fn()}
        onSharePoster={vi.fn()}
      />,
    );

    expect(screen.getByText(/Your city looks lovely/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('贴纸夸夸'));
    const targetLabel = `${PRESET_STICKERS[4]!.emoji} ${PRESET_STICKERS[4]!.labels.en}`;
    fireEvent.click(screen.getByText(targetLabel));
    expect(onSendSticker).toHaveBeenCalledWith('pc_test_01', 's05');

    fireEvent.click(screen.getByText(/送草料/));
    expect(onSendGrass).toHaveBeenCalledWith('pc_test_01');
  });

  it('filters and expands points ledger entries in SpaceTab', () => {
    render(
      <SpaceTab
        user={{
          user_id: 'u_cn_mom_01',
          uid_hash: 'hash_mom',
          region_code: 'CN',
          nickname: '林小满',
          city_name: 'Shanghai',
          flag_code: '🇨🇳',
          team_code: 'CN-SH',
          inviter_kol_id: null,
          streak_days: 12,
          rest_days_left: 1,
          cross_border_consent_at: null,
          thursday_nudge_enabled: false,
          is_koc: false,
          points_balance: 3200,
        }}
        pony={{
          pony_id: 'pony_01',
          user_id: 'u_cn_mom_01',
          pony_name: '燕麦奶糖',
          equipped_skin_json: PONY_SKIN_SETS[0]!.slots,
          unlocked_skin_ids: ['set_01_morning_oat'],
          weekly_stamina: 36200,
          fashion_coins: 300,
          hay_count: 15,
          showcase_badge_ids: ['badge_first_35k'],
        }}
        badges={[
          { badge_id: 'badge_first_35k', title: '首次完赛', gradient: ['#E06D44', '#F3B562'], icon: '🏅', unlocked: true },
        ]}
        myPostcards={[]}
        pointsLedger={[
          { ledger_id: 'l1', user_id: 'u_cn_mom_01', delta_points: 2500, source_type: 'weekly_race', redeem_code: null, description: '周赛完赛奖励', created_at: '2026-12-01T00:00:00.000Z' },
          { ledger_id: 'l2', user_id: 'u_cn_mom_01', delta_points: -2500, source_type: 'exchange_sample', redeem_code: 'PR-TEST-01', description: '兑换 AKK 试吃小样', created_at: '2026-12-02T00:00:00.000Z' },
        ]}
        boundSquad={null}
        kocDashboard={null}
        complianceStatus={null}
        onJoinSquad={vi.fn()}
        onCreateSquad={vi.fn()}
        onSimulateRepurchase={vi.fn()}
        onToggleSingleZone={vi.fn()}
        onSharePostcardPoster={vi.fn()}
        onCopyText={vi.fn()}
      />,
    );

    expect(screen.getByText('周赛完赛奖励')).toBeInTheDocument();
    expect(screen.getByText(/核销码 PR-TEST-01/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '兑换' }));
    expect(screen.queryByText('周赛完赛奖励')).not.toBeInTheDocument();
    expect(screen.getByText('兑换 AKK 试吃小样')).toBeInTheDocument();
  });
});
