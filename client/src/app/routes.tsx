import { Suspense, lazy, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { NotFoundPage, RouteErrorBoundary } from './components/RouteFallbacks'
import { AppLayout } from './layout/AppLayout'
import RequireAuth from './components/RequireAuth'
import RequireAdmin from './components/RequireAdmin'
import { AdminLayout } from '@features/adminShell/AdminLayout'
import { AdminHomePage, RequireCapability } from '@features/adminShell/AdminPages'
import { CommunicationsPage } from '@features/adminShell/CommunicationsPage'
import { PrivacyRequestsPage } from '@features/adminPrivacy/PrivacyRequestsPage'
import { SiteVisitsPage } from '@features/siteVisits/SiteVisitsPage'
import { RouteScroll } from './layout/RouteScroll'
import {
  loadAdminMembersDashboardPage,
  loadAuthPolicyPage,
  loadBlogPage,
  loadContactPage,
  loadDocumentPage,
  loadExecutiveDashboardPage,
  loadHomePage,
  loadHomeTopicPages,
  loadManifestPage,
  loadMobilizationPage,
  loadPoliticalOperationsPage,
  loadNewsDetailPage,
  loadNewsListPage,
  loadSigninPage,
  loadTerritorialOrganizationsPage,
  loadUserProfilePage,
  loadVolunteersAdminPage,
  loadCongressPage,
  loadArbitrationPage,
} from './routeModules'

const routeFallback = <div style={{ padding: 24 }}>Se încarcă...</div>

function renderRoute(element: ReactNode) {
  return (
    <Suspense fallback={routeFallback}>
      <RouteScroll />
      {element}
    </Suspense>
  )
}

const routeErrorElement = <RouteErrorBoundary />

function lazyNamed<TProps>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
): LazyExoticComponent<ComponentType<TProps>> {
  return lazy(async () => {
    const module = await loader()
    const component = module[exportName]

    if (typeof component !== 'function') {
      throw new Error(`Route export "${exportName}" is not a component.`)
    }

    return { default: component as ComponentType<TProps> }
  })
}

const HomePage = lazyNamed(loadHomePage, 'HomePage')
const NewsCommunicationPage = lazyNamed(loadHomeTopicPages, 'NewsCommunicationPage')
const TransparencyPage = lazyNamed(loadHomeTopicPages, 'TransparencyPage')
const BlogPage = lazyNamed(loadBlogPage, 'BlogPage')
const NewsListPage = lazyNamed(loadNewsListPage, 'NewsListPage')
const NewsDetailPage = lazyNamed(loadNewsDetailPage, 'NewsDetailPage')
const AuthPolicyPage = lazyNamed(loadAuthPolicyPage, 'AuthPolicyPage')
const SigninPage = lazyNamed(loadSigninPage, 'SigninPage')
const AdminActivationPage = lazyNamed(() => import('@features/auth/routes/AdminActivationPage'), 'AdminActivationPage')
const AdminDirectLoginPage = lazyNamed(() => import('@features/auth/routes/AdminDirectLoginPage'), 'AdminDirectLoginPage')
const PasswordResetPages = lazyNamed(() => import('@features/auth/routes/PasswordResetPage'), 'PasswordResetRequestPage')
const PasswordResetCompletePage = lazyNamed(() => import('@features/auth/routes/PasswordResetPage'), 'PasswordResetCompletePage')
const UserProfilePage = lazyNamed(loadUserProfilePage, 'UserProfilePage')
const ContactPage = lazyNamed(loadContactPage, 'ContactPage')
const MembershipPage = lazyNamed(loadContactPage, 'MembershipPage')
const ExecutiveDashboardPage = lazyNamed(loadExecutiveDashboardPage, 'ExecutiveDashboardPage')
const TerritorialOrganizationsPage = lazyNamed(loadTerritorialOrganizationsPage, 'TerritorialOrganizationsPage')
const AdminMembersDashboardPage = lazyNamed(loadAdminMembersDashboardPage, 'AdminMembersDashboardPage')
const VolunteersAdminPage = lazyNamed(loadVolunteersAdminPage, 'VolunteersAdminPage')
const DocumentPage = lazyNamed(loadDocumentPage, 'DocumentPage')
const ManifestPage = lazyNamed(loadManifestPage, 'ManifestPage')
const MobilizationPage = lazyNamed(loadMobilizationPage, 'MobilizationPage')
const PoliticalOperationsPage = lazyNamed(loadPoliticalOperationsPage, 'PoliticalOperationsPage')
const CongressPage = lazyNamed(loadCongressPage, 'CongressPage')
const ArbitrationPage = lazyNamed(loadArbitrationPage, 'ArbitrationPage')
const NewsAdminPage = lazyNamed(() => import('@features/adminShell/NewsAdminPage'), 'NewsAdminPage')
const TreasuryPage = lazyNamed(() => import('@features/adminRecords/TreasuryPage'), 'TreasuryPage')
const ParliamentaryPage = lazyNamed(() => import('@features/adminRecords/ParliamentaryPage'), 'ParliamentaryPage')

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: routeErrorElement,
    children: [
      { path: '/', element: renderRoute(<HomePage />) },
      { path: '/initiative/stiri-si-comunicare', element: renderRoute(<NewsCommunicationPage />) },
      { path: '/initiative/voluntariat', element: renderRoute(<MobilizationPage />) },
      { path: '/mobilizare', element: renderRoute(<MobilizationPage />) },
      { path: '/initiative/transparenta', element: renderRoute(<TransparencyPage />) },
      { path: '/news', element: renderRoute(<NewsListPage />) },
      { path: '/news/:id', element: renderRoute(<NewsDetailPage />) },
      { path: '/blog', element: renderRoute(<BlogPage />) },
      { path: '/blog/:id', element: renderRoute(<BlogPage />) },
      { path: '/documente/:documentSlug', element: renderRoute(<DocumentPage />) },
      { path: '/auth/policy', element: renderRoute(<AuthPolicyPage />) },
      { path: '/auth/signin', element: renderRoute(<SigninPage />) },
      { path: '/auth/password-reset', element: renderRoute(<PasswordResetPages />) },
      { path: '/auth/password-reset/complete', element: renderRoute(<PasswordResetCompletePage />) },
      { path: '/auth/activate', element: renderRoute(<AdminActivationPage />) },
      { path: '/auth/direct', element: renderRoute(<AdminDirectLoginPage />) },
      {
        path: '/profil',
        element: renderRoute(
          <RequireAuth>
            <UserProfilePage />
          </RequireAuth>
        ),
      },
      {
        path: '/admin',
        element: <RequireAdmin><AdminLayout /></RequireAdmin>,
        children: [
          { index: true, element: <AdminHomePage /> },
          { path: 'news', element: <RequireCapability capability="content.write">{renderRoute(<NewsAdminPage />)}</RequireCapability> },
          { path: 'treasury', element: <RequireCapability capability="finance.read">{renderRoute(<TreasuryPage />)}</RequireCapability> },
          { path: 'parliamentary', element: <RequireCapability capability="parliamentary.read">{renderRoute(<ParliamentaryPage />)}</RequireCapability> },
          { path: 'dashboard', element: <RequireCapability capability="executive.read">{renderRoute(<ExecutiveDashboardPage />)}</RequireCapability> },
          { path: 'mobilization', element: <RequireCapability capability="mobilization.read">{renderRoute(<PoliticalOperationsPage />)}</RequireCapability> },
          { path: 'communications', element: <RequireCapability capability="communication.preview"><CommunicationsPage /></RequireCapability> },
          { path: 'organizations', element: <RequireCapability capability="organization.read">{renderRoute(<TerritorialOrganizationsPage />)}</RequireCapability> },
          { path: 'members', element: <RequireCapability capability="membership.read">{renderRoute(<AdminMembersDashboardPage />)}</RequireCapability> },
          { path: 'volunteers', element: <RequireCapability capability="recruitment.read">{renderRoute(<VolunteersAdminPage />)}</RequireCapability> },
          { path: 'congresses', element: <RequireCapability capability="congress.read">{renderRoute(<CongressPage />)}</RequireCapability> },
          { path: 'arbitration', element: <RequireCapability capability="arbitration.read">{renderRoute(<ArbitrationPage />)}</RequireCapability> },
          { path: 'privacy-requests', element: <RequireCapability capability="privacy.requests">{renderRoute(<PrivacyRequestsPage />)}</RequireCapability> },
          { path: 'site-visits', element: <RequireCapability capability="site.visits.read">{renderRoute(<SiteVisitsPage />)}</RequireCapability> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '/manifest', element: renderRoute(<ManifestPage />) },
      { path: '/aderare', element: renderRoute(<MembershipPage />) },
      { path: '/contact', element: renderRoute(<ContactPage />) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
