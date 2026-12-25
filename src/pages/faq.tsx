import type { InferGetStaticPropsType } from 'next'
import { PageHead } from '../PageHead'
import { Sources } from '../Sources'
import { distance } from '../search'
import { stations, timetableUpdated } from '../stations'

export function getStaticProps() {
  const shinjuku = stations.get('003700')!
  const tokyo = stations.get('003766')!
  return {
    props: { km: distance(shinjuku, tokyo).toFixed(2), updated: timetableUpdated },
  }
}

export default function Faq({ km, updated }: InferGetStaticPropsType<typeof getStaticProps>) {
  const questions = [
    {
      question: '駅から駅までの距離を調べるには？',
      answer: '「駅間距離」で起点駅と到着駅を選ぶと、2駅を結ぶ線が地図に表示され、直線距離をkm単位で確認できます。同名の駅は路線名で見分けられます。',
    },
    {
      question: '新宿駅から東京駅までの直線距離は何km？',
      answer: `新宿駅から東京駅（東海道新幹線・丸ノ内線など）までの直線距離は約${km}kmです。京葉線の東京駅は別の候補として表示され、距離も異なります。`,
    },
    {
      question: '表示される距離は電車が走る距離と同じですか？',
      answer: '駅間距離は、各駅の代表地点の緯度・経度から地球を球とみなして計算した地表上の最短距離です。線路に沿った営業キロ、徒歩の道のり、乗車時間は表示していません。',
    },
    {
      question: '駅から半径5km以内の駅を探すには？',
      answer: '「範囲検索」で起点駅を選び、「5 km」を押すと、地図上の円に含まれる駅が起点駅に近い順に並びます。半径は0.5〜20kmの間で0.5kmずつ変更できます。',
    },
    {
      question: '「始発駅のみ」で探せるのはどの路線ですか？',
      answer: '東京都交通局の浅草線、三田線、新宿線、大江戸線、東京さくらトラム（都電荒川線）、日暮里・舎人ライナーの6路線です。ここでいう始発駅は、その駅から運行を始める列車がある駅です。対象外の路線で始発列車があるかどうかは判定していません。',
    },
  ]
  return (
    <>
      <PageHead questions={questions} />
      <main className="faq">
        <a href="/">通勤ディスタンスの地図を開く</a>
        <h1>よくある質問</h1>
        {questions.map(({ question, answer }) => (
          <section key={question}>
            <h2>{question}</h2>
            <p>{answer}</p>
          </section>
        ))}
        <footer>
          <Sources updated={updated} />
        </footer>
      </main>
    </>
  )
}
