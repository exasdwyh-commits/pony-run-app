import type { UserLocal } from '@pony-run/shared';
import type { ServerConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';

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

function buildMallJumpPayload(
  mallAppId: string,
  {
    redeemCode,
    itemId,
    postageRmb,
    kolCouponCode,
  }: {
    redeemCode: string;
    itemId: string;
    postageRmb: number;
    kolCouponCode: string | null;
  },
): MiniProgramMallJump {
  const query = new URLSearchParams({
    redeemCode,
    itemId,
    postage: String(postageRmb),
    ...(kolCouponCode ? { coupon: kolCouponCode } : {}),
  }).toString();

  return {
    app_id: mallAppId,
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

export class MockWeChatAdapter implements WeChatAdapter {
  constructor(private readonly mallAppId = 'wx_pony_wellness_mall_01') {}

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

  buildMiniProgramMallJump(params: {
    redeemCode: string;
    itemId: string;
    postageRmb: number;
    kolCouponCode: string | null;
  }): MiniProgramMallJump {
    return buildMallJumpPayload(this.mallAppId, params);
  }
}

export class LiveWeChatAdapter implements WeChatAdapter {
  constructor(
    private readonly appId: string,
    private readonly appSecret: string,
    private readonly mallAppId: string,
  ) {}

  async loginWithCode(code: string): Promise<WeChatLoginResult> {
    const cleanCode = code.trim();
    if (!cleanCode) {
      throw new AppError('WECHAT_CODE_REQUIRED', '缺少微信授权 code', 400);
    }
    const url = new URL('https://api.weixin.qq.com/sns/oauth2/access_token');
    url.searchParams.set('appid', this.appId);
    url.searchParams.set('secret', this.appSecret);
    url.searchParams.set('code', cleanCode);
    url.searchParams.set('grant_type', 'authorization_code');

    const res = await fetch(url);
    const data = (await res.json()) as {
      openid?: string;
      unionid?: string;
      errcode?: number;
      errmsg?: string;
    };
    if (!res.ok || data.errcode || !data.openid) {
      throw new AppError(
        'WECHAT_OAUTH_FAILED',
        `微信授权登录失败：${data.errmsg ?? '未知错误'}`,
        502,
      );
    }

    return {
      openid: data.openid,
      unionid: data.unionid ?? data.openid,
      nickname: '微信跑友',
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

  buildMiniProgramMallJump(params: {
    redeemCode: string;
    itemId: string;
    postageRmb: number;
    kolCouponCode: string | null;
  }): MiniProgramMallJump {
    return buildMallJumpPayload(this.mallAppId, params);
  }
}

export function createWeChatAdapter(config: ServerConfig): WeChatAdapter {
  if (config.wechatAppId && config.wechatAppSecret) {
    return new LiveWeChatAdapter(
      config.wechatAppId,
      config.wechatAppSecret,
      config.wechatMallAppId,
    );
  }
  return new MockWeChatAdapter(config.wechatMallAppId);
}
