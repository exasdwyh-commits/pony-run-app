import * as THREE from 'three';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PONY_SKIN_SETS, PRESET_STICKERS } from '@pony-run/shared';
import { PonyCanvas } from '../src/components/PonyCanvas';
import { PonyStage3D } from '../src/components/PonyStage3D';
import { PolaroidCard } from '../src/components/PolaroidCard';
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
});
