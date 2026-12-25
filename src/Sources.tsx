export function Sources({ updated }: { updated: string }) {
  return (
    <>
      <h2 id="dialog-title">データ出典</h2>
      <b>駅・路線</b>
      <p>
        国土交通省「
        <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html">
          国土数値情報（鉄道）
        </a>
        」（2025年12月31日時点）を加工
      </p>
      <b>始発情報（東京都交通局の6路線）</b>
      <p>
        公共交通オープンデータセンター配信の
        <a href="https://ckan.odpt.org/dataset/r_train_timetable-toei">列車時刻表</a>と
        <a href="https://ckan.odpt.org/dataset/r_route-toei">路線系統情報</a>
        （{updated}取得）から当駅始発の本数を集計
      </p>
      <a href="https://creativecommons.org/licenses/by/4.0/deed.ja">CC BY 4.0</a>
    </>
  )
}
