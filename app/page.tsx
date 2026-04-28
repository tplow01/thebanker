import HomeClient from '@/components/HomeClient'

interface Props {
  searchParams: Promise<{ code?: string }>
}

export default async function Home({ searchParams }: Props) {
  const { code } = await searchParams
  return (
    <div style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh' }}>
      <HomeClient initialCode={code} />
    </div>
  )
}
