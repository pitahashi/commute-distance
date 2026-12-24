import Head from 'next/head'
import StationDistance from '../StationDistance'

export default function Home() {
  return (
    <>
      <Head>
        <title>通勤ディスタンス</title>
      </Head>
      <StationDistance />
    </>
  )
}
