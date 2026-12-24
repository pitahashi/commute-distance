# 通勤ディスタンス

Next.js の Pages Router と TypeScript で作った全国の駅を検索できる通勤地図です。Upwind でビルドし、検索と距離計算はブラウザ内で行います。Server Actions、API Routes、データベースは使用しません。

## 地図

[MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) で [OpenFreeMap](https://openfreemap.org/) の Liberty スタイルを表示します。インターネット接続と WebGL 2 が必要です。公開タイルの利用に API キーやアカウントは不要です。

- ブラウザから `https://tiles.openfreemap.org` にスタイル、ベクトルタイル、アイコン、文字のデータをリクエストします。配信元には IP アドレスや表示地域・ズームに対応するタイル番号が伝わります。検索語や検索条件は送信しません。
- 地名は日本語を優先し、鉄道路線は地図データを使います。検索できる駅、距離円、駅間の直線はアプリ側で重ねます。鉄道路線、駅名と駅の点、地名と施設名は右上のボタンで切り替えられます。
- 地図は日本列島を中心に移動・縮小を制限し、周辺の陸地を海色で覆います。表示範囲は海上に設けた目安で、国境を示すものではありません。広域では駅の点と市町村の丸印を省き、ズーム11から駅名、14から駅の位置を示す小さな点を表示します。
- `next.config.ts` で MapLibre の Worker を `public/` にコピーし、同一オリジンから配信します。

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
npm test
npm audit
npm run build
npm run check
npm run preview
```

- `npm run build` は `upwind build` を実行します。Next.js の静的サイトは `out/`、Upwind 用の成果物は `.arkor/` に生成されます。デプロイや課金操作は行いません。
- `npm run check` は Upwind の配信チェックを実行します。`npm run preview` でビルドしたサイトをローカルで確認できます。開発サーバーと同時に使う場合は `npm run preview -- --port 3100` のようにポートを変更します。
- 静的ホスティングの場合は `out/` の中身だけをサイトのルートで配信します。`.next/` には自動生成された内部設定や鍵が含まれるため公開しないでください。
- 本番 HTML は CSP で同一オリジンのスクリプトだけを許可します。インライン起動コードを避けるため Next.js の実験的設定 `turbopackSharedRuntime` を無効化しています。Next.js 更新時はブラウザテストで再確認してください。

## ブラウザテスト

TypeScript 版の Playwright で実際の OpenFreeMap タイル、駅検索・距離計算、スマートフォンのタッチ操作を確認します。事前に `npm run build` を実行します。

```sh
npx playwright install chromium
npm run test:e2e
```

テスト時は Upwind のプレビューがポート 3111 で自動起動します。既存のプレビューを使う場合は環境変数 `APP_URL` に接続先を指定します。インストール済みの Chromium を使う場合は `npx playwright install chromium` を省略し、`CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e` のように実行します。画面の記録は `test-results/` に保存されます。

## 使い方

- 範囲検索で起点駅を選び、半径を 0.5〜20 km で調整します。地図上で円の右端にある白い点をドラッグしても調整できます。
- 起点を除く登録駅を近い順に表示します。駅名を押すと路線ごとの始発情報が開きます。地図では重なる駅を間引いて表示します。
- 駅間距離では到着駅を入力するか、地図の駅を押します。上下の矢印で駅を入れ替えられます。
- スマートフォンでは画面下の駅数をタップすると一覧が開きます。地図は指1本で移動、2本の指または＋と−やホイールで拡大縮小できます。左上のボタンで地図を全画面にします。照準ボタンで検索範囲に戻ります。

## データと精度

- 駅・路線は国土交通省の[国土数値情報「鉄道」2025年度版](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html)（2025年12月31日時点）を加工しました。駅の線形から長さで重み付けした中心を求め、駅コードごとにまとめて同じグループの座標を平均しています。駅グループコード（N02_005g）で全国9,046駅を区別します。同じ駅名でも東京駅の京葉線など、グループが違う場合は別の候補です。路線名は運行上の名称と異なることがあります。
- 駅名で検索できます。`src/readings.json` は一部の駅のかな検索に使う補助辞書です。
- 始発は公共交通オープンデータセンター（ODPT）が配信する東京都交通局の[列車時刻表](https://ckan.odpt.org/dataset/r_train_timetable-toei)と[路線系統情報](https://ckan.odpt.org/dataset/r_route-toei)を加工しました。浅草線・三田線・新宿線・大江戸線・都電荒川線・日暮里・舎人ライナーの141駅が対象です。対象外の路線は「始発未確認」です。
- 始発は当駅から運行を開始する列車を指します。始発駅（odpt:originStation）に最初の出発駅が含まれ、出発時刻があり、前の列車からの継続がない場合に全方面を集計します。平日朝は7時以上9時未満です。平日・土曜・日祝のいずれかで1本以上あれば「始発あり」と表示します。取得日はダイヤ改正日とは異なります。臨時運行、当日の運休や遅延は反映しません。
- `src/map.ts` と `src/search.ts` は半径 6371.0088 km の球面上の大円距離を使用します。距離円は起点から指定距離にある128点を結んで描画します。リストの表示は小数第1位、駅間距離は第2位に丸めます。圏内の判定は丸める前の値で行います。鉄道の営業キロや徒歩距離は算出しません。

## データの更新

ビルドには加工済みの `src/rail.json` を使います。データを更新するときは次のコマンドで Node.js から TypeScript を直接実行します。API キーは不要です。

```sh
npm run data:update
npm test
npm run build
```

`scripts/update-data.ts` は国土数値情報の ZIP の SHA-256 を照合し、ODPT の公開 API を路線と曜日ごとに取得します。空の応答、1,000件の取得上限、未対応の駅がある場合は出力前に停止します。国土数値情報の年度を変更する際は配布元・利用条件・ハッシュ値と駅コード、かな辞書、出典表示を再確認してください。通常ビルドや閲覧時には時刻表を再取得しません。

## ライセンス

駅・路線と始発本数を収録した `src/rail.json` の原データはいずれも [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja) です。出典、ライセンス、加工した旨を表示してください。

アプリ本体は MIT です。商用利用・再配布の際は LICENSE の著作権表示と許諾文を保持してください。

地図には [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt)（BSD-3-Clause）を使います。背景地図のデータは [OpenStreetMap](https://www.openstreetmap.org/copyright)（ODbL）に由来します。地図上に OpenFreeMap、OpenMapTiles、OpenStreetMap のクレジットとリンクを表示しています。配信時にも出典表示を維持してください。

[Zen Kaku Gothic New](https://github.com/googlefonts/zen-kakugothic) は SIL Open Font License 1.1 です。Fontsource から日本語の標準・太字の WOFF2 とライセンス文をビルド時にコピーし、地図と画面で共通利用します。配信時は `zen-kaku-gothic-new-license.txt` を同梱してください。

Next.js と React は MIT、Upwind は MIT または Apache-2.0 です。開発用の fflate は MIT、TypeScript と Playwright は Apache-2.0 です。依存パッケージ全体では BSD、ISC、LGPL などのライセンスも含まれます。バージョンと配布条件は package-lock.json と各パッケージのライセンスを参照してください。

[Tabler Icons v3.34.1](https://github.com/tabler/tabler-icons/tree/v3.34.1/icons/outline) の SVG パスを `src/Icon.tsx` に同梱しています。地図の駅ピンには map-pin と train を組み合わせています。ファビコンにも train を使用しています。静的サイトにはライセンス文を `public/licenses.txt` として同梱しています。
