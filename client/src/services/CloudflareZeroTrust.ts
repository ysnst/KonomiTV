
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
     * Cloudflare Zero Trust 調査用のログを出力する
     * 原因切り分け後に、このメソッドと呼び出し箇所を削除する
     */
    private static debugLog(message: string, context: Record<string, unknown> = {}): void {
        console.debug(`[CFZT] ${message}`, context);
    }

    /**
     * Cloudflare Zero Trust のログイン済みユーザー情報を取得する
     * @returns ログイン済みならユーザー情報、未ログインなら false、Cloudflare 配下でなければ null
     */
    static async fetchIdentity(): Promise<CloudflareZeroTrustIdentityState> {

        CloudflareZeroTrust.debugLog('fetchIdentity started', {
            href: location.href,
            hostname: location.hostname,
            is_standalone: window.matchMedia('(display-mode: standalone)').matches,
            is_ios_standalone: (window.navigator as Navigator & {standalone?: boolean}).standalone === true,
        });

        // ローカル開発環境では Cloudflare Access が前段にいないため、判定自体を行わない
        if (location.hostname.endsWith('local.konomi.tv')) {
            CloudflareZeroTrust.debugLog('fetchIdentity skipped on local.konomi.tv');
            return null;
        }

        // Cloudflare Access が提供する Identity API を現在の origin から直接取得する
        const response = await APIClient.get<unknown>('/cdn-cgi/access/get-identity', {
            baseURL: '',
        });

        CloudflareZeroTrust.debugLog('identity API response received', {
            type: response.type,
            status: response.status,
            data_type: typeof response.data,
            error_code: response.type === 'error' ? response.error.code : undefined,
            error_message: response.type === 'error' ? response.error.message : undefined,
            response_url: response.type === 'error' ? response.error.request?.responseURL : undefined,
        });

        // Cloudflare 配下でない環境では、SPA fallback などにより HTML が返ることがある
        if (typeof response.data === 'string') {
            const is_html = response.data.includes('<!DOCTYPE html>');
            CloudflareZeroTrust.debugLog('fetchIdentity received string response', {is_html: is_html});
            if (is_html === true) {
                return null;
            }
        }

        // Cloudflare Access が未ログイン状態を JSON の err として返す場合は、未ログイン扱いにする
        if (
            typeof response.data === 'object' &&
            response.data !== null &&
            'err' in response.data
        ) {
            CloudflareZeroTrust.debugLog('fetchIdentity result: Cloudflare Access login required', {
                error: response.data,
            });
            return false;
        }

        // HonomiTV と同じく、HTTP 400 でも body に err がなければ identity object として扱う
        CloudflareZeroTrust.debugLog('fetchIdentity result: logged in', {
            email: (response.data as Partial<ICloudflareZeroTrustIdentity>).email,
            auth_status: (response.data as Partial<ICloudflareZeroTrustIdentity>).auth_status,
        });
        return response.data as ICloudflareZeroTrustIdentity;
    }
}

export default CloudflareZeroTrust;
