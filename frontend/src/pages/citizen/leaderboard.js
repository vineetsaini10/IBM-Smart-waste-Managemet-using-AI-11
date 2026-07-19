import { useEffect } from 'react'
import { useRouter } from 'next/router'

export default function CitizenLeaderboardRedirect() {
  const router = useRouter()
  useEffect(() => { router.replace('/citizen/dashboard') }, [router])
  return null
}
