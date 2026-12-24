# 通勤ディスタンス

Next.js の Pages Router と TypeScript で作った首都圏の通勤地図です。Upwind でビルドし、検索と距離計算はブラウザ内で行います。Server Actions、API Routes、データベースは使用しません。

## 地図

[MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) で [OpenFreeMap](https://openfreemap.org/) の Liberty スタイルを表示します。インターネット接続と WebGL 2 が必要です。公開タイルの利用に API キーやアカウントは不要です。

- ブラウザから `https://tiles.openfreemap.org` にスタイル、ベクトルタイル、アイコン、文字のデータをリクエストします。配信元には IP アドレスや表示地域・ズームに対応するタイル番号が伝わります。検索語や共有条件は送信しません。
- 地名は日本語を優先し、鉄道路線は地図データを使います。検索できる駅、距離円、駅間の直線はアプリ側で重ねます。駅名・鉄道路線・地名と施設名は右上のボタンで切り替えられます。
- `next.config.mjs` で MapLibre の Worker を `public/` にコピーし、同一オリジンから配信します。

## 開発

Node.js 24.10 以上と npm を使います。

```sh
npm ci
npm run dev
```

開発サーバーは http://localhost:3000 で起動します。開発中の `/__upwind` にはローカル環境の情報が表示されるため、開発サーバーは外部公開しないでください。

## ビルドと確認

```sh
npm run typecheck
npm audit
npm run build
npm run check
npm run preview
```

- `npm run build` は `upwind build` を実行します。Next.js の静的サイトは `out/`、Upwind 用の成果物は `.arkor/` に生成されます。デプロイや課金操作は行いません。
- `npm run check` は Upwind の配信チェックを実行します。`npm run preview` でビルドしたサイトをローカルで確認できます。開発サーバーと同時に使う場合は `npm run preview -- --port 3100` のようにポートを変更します。
- 静的ホスティングの場合は `out/` の中身だけをサイトのルートで配信します。`.next/` には自動生成された内部設定や鍵が含まれるため公開しないでください。
- 本番 HTML は CSP で同一オリジンのスクリプトだけを許可します。インライン起動コードを避けるため Next.js の実験的設定 `turbopackSharedRuntime` を無効化しています。Next.js 更新時はブラウザテストで再確認してください。
- URL の # 以降に共有条件を格納します。リンクの受取人は駅名と条件を読み取れます。

## ブラウザテスト

Python 版 Playwright と Chromium（/usr/bin/chromium）を使用します。別の端末で `npm run preview` を起動してから次を実行します。ポート変更時は環境変数 `APP_URL` に接続先を指定します。テストでは実際の OpenFreeMap タイルの取得も確認します。

```sh
python3 check.py
python3 touch.py
```

## 使い方

- 範囲検索で起点駅を選び、半径を 0.5〜20 km で調整します。地図上で円の右端にある白い点をドラッグしても調整できます。
- 起点を除く登録駅を近い順に表示します。駅名を押すと路線ごとの始発情報が開きます。地図では重なる駅を間引いて表示します。
- 駅間距離では到着駅を入力するか、地図の駅を押します。上下の矢印で駅を入れ替えられます。
- スマートフォンでは画面下の駅数をタップすると一覧が開きます。地図は指1本で移動、2本の指または＋と−やホイールで拡大縮小できます。左上のボタンで地図を全画面にします。照準ボタンで検索範囲に戻ります。

## データと精度

- `src/stations.ts` に首都圏の一部 276 駅を手入力しています。北緯 35 度、東経 139 度からの差分を 0.0001 度単位で記載しています。路線は抜粋で、全経由駅、全列車の停車駅や直通運転を表していません。
- line 関数の第4引数は始発列車があると想定した駅名のリストです。当駅から運転を開始する列車を指します。ダイヤ未照合のサンプルで、未確認の駅は絞り込み対象外です。実運用前には座標、路線、方向や曜日ごとの始発設定を確認してください。
- `src/map.ts` と `src/search.ts` は半径 6371.0088 km の球面上の大円距離を使用します。距離円は起点から指定距離にある128点を結んで描画します。リストの表示は小数第1位、駅間距離は第2位に丸めます。圏内の判定は丸める前の値で行います。鉄道の営業キロや徒歩距離は算出しません。

## ライセンス

アプリ本体と同梱サンプルは MIT です。商用利用・再配布の際は LICENSE の著作権表示と許諾文を保持してください。

地図には [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt)（BSD-3-Clause）を使います。背景地図のデータは [OpenStreetMap](https://www.openstreetmap.org/copyright)（ODbL）に由来します。地図上に OpenFreeMap、OpenMapTiles、OpenStreetMap のクレジットとリンクを表示しています。配信時にも出典表示を維持してください。

Next.js と React は MIT、Upwind は MIT または Apache-2.0 です。TypeScript は Apache-2.0 です。依存パッケージ全体では BSD、ISC、LGPL などのライセンスも含まれます。バージョンと配布条件は package-lock.json と各パッケージのライセンスを参照してください。

[Tabler Icons v3.34.1](https://github.com/tabler/tabler-icons/tree/v3.34.1/icons/outline) の SVG パスを `src/Icon.tsx` に同梱しています。地図の駅ピンには map-pin と train を組み合わせています。ファビコンにも train を使用しています。静的サイトにはライセンス文を `public/licenses.txt` として同梱しています。
