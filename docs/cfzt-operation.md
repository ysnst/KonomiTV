# Cloudflare Zero Trust 対応版の運用メモ

## 本家版と改造版の役割

この環境では、KonomiTV を次の2つに分けて扱う。

| 種類 | パス | 役割 |
| --- | --- | --- |
| 本家版 | `/home/sota/docker/KonomiTV` | v0.14.1 の本家クリーン版として維持する。通常の本番環境として扱い、エージェントは変更しない。 |
| Cloudflare Zero Trust 対応版 | `/home/sota/docker/KonomiTV-cfzt` | Cloudflare Zero Trust 対応を入れた自前ビルド版。変更、build、GitHub Fork との同期はこのディレクトリだけで行う。 |

本家版は比較用と復旧用の基準として残す。改造版で問題が起きた場合も、本家版のソースや Git 履歴を直接変更して戻そうとしない。

## 編集してよい場所

編集してよい場所は `/home/sota/docker/KonomiTV-cfzt` だけ。

編集しない場所:

- `/home/sota/docker/KonomiTV`
- `/home/sota/docker/KonomiTV/config.yaml`
- `/home/sota/docker/KonomiTV/server/data/`
- `/home/sota/docker/KonomiTV/server/logs/`

改造版でも、通常は次のファイルやディレクトリを変更しない。

- `/home/sota/docker/KonomiTV-cfzt/config.yaml`
- `/home/sota/docker/KonomiTV-cfzt/server/data/`
- `/home/sota/docker/KonomiTV-cfzt/server/logs/`

`docker-compose.yaml` は改造版用に Git 管理している。`container_name` は `KonomiTV-cfzt`、`image` は `konomitv:cfzt` とする。

## 起動と停止の担当

コンテナの停止、起動、再起動はユーザーが実施する。エージェントは次の操作を行わない。

- `docker compose up`
- `docker compose start`
- `docker compose restart`
- `docker stop`
- `docker kill`
- `docker rm`

エージェントが実行してよいのは、ユーザーが許可した `docker compose build` まで。

## 起動コマンド

改造版を起動するときは、ユーザーが次を実行する。

```bash
cd /home/sota/docker/KonomiTV-cfzt
docker compose up -d
```

本家版と改造版はいずれも `network_mode: host` を使う。KonomiTV は同じホストポートを使うため、本家版が起動中のまま改造版を起動するとポート競合する可能性が高い。

起動前に、ユーザーが本家版を停止するか、競合しない構成へ変更する必要がある。このリポジトリではポート変更や volume 変更は行っていない。

## Build 手順

改造版 image を build するときは、次を実行する。

```bash
cd /home/sota/docker/KonomiTV-cfzt
docker compose build
```

この操作は image `konomitv:cfzt` を作成または更新する。コンテナは起動しない。

## ロールバック方法

改造版から本家版へ戻す場合は、ユーザーが改造版コンテナを停止し、本家版を起動する。

```bash
cd /home/sota/docker/KonomiTV-cfzt
docker compose down

cd /home/sota/docker/KonomiTV
docker compose up -d
```

上記はユーザーが実行する手順であり、エージェントは実行しない。

改造版のソースだけを直前へ戻す場合は、Git で対象コミットを revert する。今回の履歴では、Cloudflare Zero Trust 対応と worker build 修正は分かれている。

```bash
cd /home/sota/docker/KonomiTV-cfzt
git log --oneline --decorate -5
git revert <戻したいコミット>
docker compose build
```

`server/data` には DB、サムネイル、JWT secret が含まれる。ロールバック時に `server/data` を削除しない。

## v0.14.2 以降への追従方法

この Fork では `origin` を `ysnst/KonomiTV`、`upstream` を本家 `tsukumijima/KonomiTV` とする。

追従時の基本手順:

```bash
cd /home/sota/docker/KonomiTV-cfzt
git fetch upstream --tags
git fetch origin
```

新しい本家リリースへ追従する場合は、現在の Cloudflare Zero Trust 対応差分を確認してから、新しい作業ブランチで rebase または cherry-pick する。

例:

```bash
git switch -c update/v0.14.2 v0.14.2
git cherry-pick <fix-build-workers-commit>
git cherry-pick <cloudflare-zero-trust-commit>
git cherry-pick <compose-commit>
git cherry-pick <operation-docs-commit>
```

衝突が出た場合は、Cloudflare Zero Trust 対応に必要な差分だけを残す。オフライン視聴、追っかけ再生、メタデータ再解析、MMTS、依存ライブラリ更新は混ぜない。

追従後は少なくとも次を確認する。

```bash
cd /home/sota/docker/KonomiTV-cfzt/client
yarn lint
yarn typecheck
yarn build

cd /home/sota/docker/KonomiTV-cfzt
docker compose build
```

## GitHub 運用方法

remote は次の構成にする。

```text
origin   https://github.com/ysnst/KonomiTV.git
upstream https://github.com/tsukumijima/KonomiTV.git
```

`master` は Fork 側で Cloudflare Zero Trust 対応版の管理ブランチとして使う。履歴は本家 `v0.14.1` を基点にし、Cloudflare Zero Trust 対応に必要なコミットだけを積む。

通常の確認コマンド:

```bash
git status --short --branch
git branch -vv
git remote -v
git log --oneline --graph --decorate -10
```

Fork へ反映する場合:

```bash
git push origin master
```

本家へ追従するときは、先に `git fetch upstream --tags` を実行し、本家の tag と release commit を確認してから作業する。
