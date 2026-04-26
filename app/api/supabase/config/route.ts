export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    return Response.json({ error: 'Supabase env vars not configured' }, { status: 500 })
  }

  return Response.json({ url, anonKey })
}
