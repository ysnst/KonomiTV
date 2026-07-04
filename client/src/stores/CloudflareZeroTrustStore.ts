
import { defineStore } from 'pinia';

import CloudflareZeroTrust, { CloudflareZeroTrustIdentityState } from '@/services/CloudflareZeroTrust';
import useSettingsStore from '@/stores/SettingsStore';
import Utils from '@/utils';


/**
 * Cloudflare Zero Trust の検出状態と Identity 情報を共有するストア
 */
const useCloudflareZeroTrustStore = defineStore('cloudflare_zero_trust', {
    state: () => ({
        // null: Cloudflare 配下ではない / 未判定, false: Cloudflare 配下だが未ログイン, object: ログイン済み
        identity_info: null as CloudflareZeroTrustIdentityState,

        // 最終更新日時 (UNIX タイムスタンプ、秒単位)
        last_updated_at: 0,
    }),
    getters: {
        is_cloudflare_zero_trust(): boolean {
            const settings_store = useSettingsStore();
            return settings_store.settings.is_cloudflare_zero_trust === true;
        },
        is_logged_in(): boolean {
            return typeof this.identity_info === 'object' && this.identity_info !== null;
        },
    },
    actions: {

        /**
         * Cloudflare Zero Trust のユーザー情報を取得する
         * @param force キャッシュを使わず強制的に再取得するか
         * @returns Cloudflare 配下でなければ null、未ログインなら false、ログイン済みならユーザー情報
         */
        async fetchIdentity(force: boolean = false): Promise<CloudflareZeroTrustIdentityState> {

            // 直近の判定結果があれば短時間は再利用する
            if (force === false && this.last_updated_at > 0 && Utils.time() - this.last_updated_at <= 5) {
                console.debug('[CFZT] store.fetchIdentity cache hit', {
                    force: force,
                    identity_info: this.identity_info,
                    last_updated_at: this.last_updated_at,
                    settings_is_cloudflare_zero_trust: useSettingsStore().settings.is_cloudflare_zero_trust,
                });
                return this.identity_info;
            }

            console.debug('[CFZT] store.fetchIdentity started', {
                force: force,
                previous_identity_info: this.identity_info,
                previous_last_updated_at: this.last_updated_at,
            });

            const settings_store = useSettingsStore();
            const identity_info = await CloudflareZeroTrust.fetchIdentity();

            // null 以外なら Cloudflare Access が前段にいると判断する
            settings_store.settings.is_cloudflare_zero_trust = identity_info !== null;
            this.identity_info = identity_info;
            this.last_updated_at = Utils.time();

            console.debug('[CFZT] store.fetchIdentity completed', {
                identity_info: this.identity_info,
                is_cloudflare_zero_trust: this.is_cloudflare_zero_trust,
                is_logged_in: this.is_logged_in,
                settings_is_cloudflare_zero_trust: settings_store.settings.is_cloudflare_zero_trust,
                last_updated_at: this.last_updated_at,
            });

            return this.identity_info;
        },
    }
});

export default useCloudflareZeroTrustStore;
