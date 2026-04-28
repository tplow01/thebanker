import { fetchCompetitorForm } from '@/lib/sportradar'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const homeId = searchParams.get('homeId')
  const awayId = searchParams.get('awayId')

  if (!homeId || !awayId) {
    return Response.json({ error: 'Missing homeId or awayId' }, { status: 400 })
  }

  const [homeForm, awayForm] = await Promise.all([
    fetchCompetitorForm(homeId),
    fetchCompetitorForm(awayId),
  ])

  return Response.json({ homeForm, awayForm })
}
