import { useEffect } from 'react'
import { useRouter } from 'next/router'

export default function CitizenMapRedirect() {
  const router = useRouter()
  useEffect(() => { router.replace('/citizen/dashboard') }, [router])
  return null
}
