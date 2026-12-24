const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export async function fetchApprovedComments() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return []

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/portfolio_comments?select=name,role,message,year,status&status=eq.approved&order=created_at.desc`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
  )
  if (!response.ok) throw new Error('Komentar Supabase tidak dapat dimuat.')
  return response.json()
}

export async function submitComment(comment) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false

  const response = await fetch(`${SUPABASE_URL}/rest/v1/portfolio_comments`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ ...comment, status: 'approved' }),
  })
  if (!response.ok) throw new Error('Komentar Supabase tidak dapat dikirim.')
  return true
}
