import { useEffect } from 'react'
import { useRouter } from 'next/router'

export default function CitizenNotificationsRedirect() {
  const router = useRouter()
  useEffect(() => { router.replace('/citizen/dashboard') }, [router])
  return null
}
