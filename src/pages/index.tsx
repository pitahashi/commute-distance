import Head from 'next/head'
import Commute from '../Commute'

export default function Home() {
  return (
    <>
      <Head>
        <title>通勤ディスタンス</title>
      </Head>
      <Commute />
    </>
  )
}
