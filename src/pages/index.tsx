import Head from 'next/head'
import StationDistance from '../StationDistance'

export default function Home() {
  return (
    <>
      <Head>
        <title>駅間ディスタンス</title>
      </Head>
      <StationDistance />
    </>
  )
}
