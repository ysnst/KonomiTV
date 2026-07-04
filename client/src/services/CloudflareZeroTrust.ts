
import APIClient from '@/services/APIClient';


export interface ICloudflareZeroTrustIdentity {
    id: string;
    name: string;
    email: string;
    groups: string[];
    idp: {
        id: string;
        type: string;
    };
    geo: {
        country: string;
    };
    user_uuid: string;
    account_id: string;
    iat: number;
    ip: string;
    auth_status: string;
    common_name: string;
    service_token_id: string;
    service_token_status: boolean;
    is_warp: boolean;
    is_gateway: boolean;
    version: number;
}


export type CloudflareZeroTrustIdentityState = ICloudflareZeroTrustIdentity | false | null;


class CloudflareZeroTrust {

    /**
     * Cloudflare Zero Trust のログイン済みユーザー情報を取得する
     * @returns ログイン済みならユーザー情報、未ログインなら false、Cloudflare 配下でなければ null
     */
    static async fetchIdentity(): Promise<CloudflareZeroTrustIdentityState> {

        // ローカル開発環境では Cloudflare Access が前段にいないため、判定自体を行わない
        if (location.hostname.endsWith('local.konomi.tv')) {
            return null;
        }

        // Cloudflare Access が提供する Identity API を現在の origin から直接取得する
        const response = await APIClient.get<unknown>('/cdn-cgi/access/get-identity', {
            baseURL: '',
        });

        // Cloudflare 配下でない場合やネットワーク到達不能時は、Zero Trust なしとして扱う
        if (response.type === 'error') {
            return null;
        }

        // Cloudflare 配下でない環境では、SPA fallback などにより HTML が返ることがある
        if (typeof response.data === 'string') {
            return response.data.includes('<!DOCTYPE html>') ? null : false;
        }

        // Cloudflare Access が未ログイン状態を JSON の err として返す場合は、未ログイン扱いにする
        if (
            typeof response.data === 'object' &&
            response.data !== null &&
            'err' in response.data
        ) {
            return false;
        }

        return response.data as ICloudflareZeroTrustIdentity;
    }
}

export default CloudflareZeroTrust;
