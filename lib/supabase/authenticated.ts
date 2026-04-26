import { createClient } from '@supabase/supabase-js'

function getBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization')
  if (!header) return null
  const [scheme, token] = header.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null
  return token
}

export async function createAuthenticatedClient(request: Request) {
  const token = getBearerToken(request)
  if (!token) {
    return { error: 'Missing bearer token', supabase: null, user: null as null }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    return { error: 'Supabase env vars not configured', supabase: null, user: null as null }
  }

  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token)

  if (error || !user) {
    return { error: 'Unauthorized', supabase: null, user: null as null }
  }

  return { error: null as string | null, supabase, user }
}
