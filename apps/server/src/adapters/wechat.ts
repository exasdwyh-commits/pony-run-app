import type { UserLocal } from '@pony-run/shared';

export interface WeChatLoginResult {
  openid: string;
  unionid: string;
  nickname: string;
}

export interface MiniProgramMallJump {
  app_id: string;
  path: string;
  redeem_code: string;
  kol_coupon_code: string | null;
  postage_rmb: number;
  mall_notice: string;
}

export interface WeChatAdapter {
  loginWithCode(code: string): Promise<WeChatLoginResult>;
  buildSharePosterPayload(user: UserLocal, title: string): {
    scene: string;
    title: string;
    shareTargets: readonly ('wechat_session' | 'wechat_moments' | 'xiaohongshu' | 'instagram' | 'x')[];
  };
  buildMiniProgramMallJump(params: {
    redeemCode: string;
    itemId: string;
    postageRmb: number;
    kolCouponCode: string | null;
  }): MiniProgramMallJump;
}

export class MockWeChatAdapter implements WeChatAdapter {
  async loginWithCode(code: string): Promise<WeChatLoginResult> {
    const clean = code.trim() || 'demo_code';
    return {
      openid: `wx_openid_${clean}`,
      unionid: `wx_unionid_${clean}`,
      nickname: clean === 'koc' ? '苏小雅 · 轻食日记' : '林小满',
    };
  }

  buildSharePosterPayload(user: UserLocal, title: string) {
    return {
      scene: `pony_invite_${user.city_name}`,
      title,
      shareTargets: [
        'wechat_session',
        'wechat_moments',
        'xiaohongshu',
        'instagram',
        'x',
      ] as const,
    };
  }

  buildMiniProgramMallJump({
    redeemCode,
    itemId,
    postageRmb,
    kolCouponCode,
  }: {
    redeemCode: string;
    itemId: string;
    postageRmb: number;
    kolCouponCode: string | null;
  }): MiniProgramMallJump {
    const query = new URLSearchParams({
      redeemCode,
      itemId,
      postage: String(postageRmb),
      ...(kolCouponCode ? { coupon: kolCouponCode } : {}),
    }).toString();

    return {
      app_id: 'wx_pony_wellness_mall_01',
      path: `pages/redeem/index?${query}`,
      redeem_code: redeemCode,
      kol_coupon_code: kolCouponCode,
      postage_rmb: postageRmb,
      mall_notice:
        postageRmb > 0
          ? `已生成兑换凭证 ${redeemCode}，跳转独立微信小程序商城自付 ¥${postageRmb} 邮费即可发货（包裹卡已自动绑定正装复购专属满减券）`
          : `已生成兑换凭证 ${redeemCode}，跳转独立微信小程序商城确认收货地址`,
    };
  }
}
