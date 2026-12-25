import Head from 'next/head'

const home = 'https://commute-distance.arkor.app/'
const name = '通勤ディスタンス'
export type Question = { question: string; answer: string }

export function PageHead({ questions }: { questions?: Question[] }) {
  const url = questions ? home + 'faq/' : home
  const title = questions
    ? '駅間距離・範囲検索・始発駅のよくある質問｜' + name
    : '駅間の直線距離を測る・半径内の駅を探す｜' + name
  const description = questions
    ? '新宿駅から東京駅までの直線距離を例に、駅間距離の測り方、半径の指定方法、当駅始発の対象路線とデータの出典を紹介します。'
    : '全国の駅から2駅を選ぶと、駅間の直線距離がkmでわかります。駅を中心に半径0.5〜20kmの円を地図に描き、近い順に駅と路線を確認できます。東京都交通局の6路線では始発駅の絞り込みもできます。'
  const site = { '@type': 'WebSite', '@id': home + '#site', url: home, name, inLanguage: 'ja' }
  const page = questions
    ? {
        '@type': 'FAQPage',
        name: title,
        mainEntity: questions.map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      }
    : {
        '@type': 'WebApplication',
        name,
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'JPY' },
      }
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      site,
      { ...page, url, description, inLanguage: 'ja', isPartOf: { '@id': site['@id'] } },
    ],
  }
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:locale" content="ja_JP" />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={name} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={home + 'map.jpg'} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content="通勤ディスタンスで新宿駅と東京駅の直線距離を測った地図" />
      <meta name="twitter:card" content="summary_large_image" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
      />
    </Head>
  )
}
