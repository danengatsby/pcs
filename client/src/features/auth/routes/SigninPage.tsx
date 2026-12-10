import { Navigate, useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import { LoginForm } from '../components/LoginForm'
import { AdminDirectLoginForm } from '../components/AdminDirectLoginForm'
import { useAuth } from '../context'
import { useAuthPolicy } from '../hooks/useAuthPolicy'
import { hasAdminAccess } from '../types'
import { hasAdminDirectLoginToken } from '@lib/adminDirectLogin'
import { AdminDirectLoginPage } from './AdminDirectLoginPage'

export function SigninPage(): JSX.Element {
  const { user, loading } = useAuth()
  const { data: policy } = useAuthPolicy()
  const [authenticating, setAuthenticating] = useState(false)
  const [directAccess] = useState(hasAdminDirectLoginToken)
  const [searchParams] = useSearchParams()
  const adminEntry = searchParams.get('acces') === 'admin'
  // The shared public entry is offered only when the server reports it as enabled.
  const publicAdminLoginEnabled = policy?.publicAdminLogin?.enabled === true

  if (loading && !authenticating) {
    return <div style={{ padding: 24 }}>Se încarcă...</div>
  }

  if (directAccess) return <AdminDirectLoginPage onAuthenticatingChange={setAuthenticating} />

  if (user && hasAdminAccess(user.role) && !authenticating) {
    return <Navigate to="/admin" replace />
  }

  return (
    <div className="signin-page">
      <section className="card contact-card signin-page__card">
        <h1>Autentificare</h1>
        {publicAdminLoginEnabled && adminEntry ? <AdminDirectLoginForm onAuthenticatingChange={setAuthenticating} /> : null}
        <LoginForm onAuthenticatingChange={setAuthenticating} showAdminEntry={adminEntry} />
      </section>
    </div>
  )
}
