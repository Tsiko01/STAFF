import { lazy, Suspense } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router"

import { RequireAdmin, RequireStaff } from "@/components/auth/route-guards"
import { FullScreenLoader } from "@/components/common/full-screen-loader"
import { AppLayout } from "@/components/layout/app-layout"
import { Skeleton } from "@/components/ui/skeleton"
import { useT } from "@/lib/i18n"
import { MOTION_ENABLED, MOTION_TOGGLEABLE } from "@/lib/motion"
import { AuthCallbackPage } from "@/pages/auth-callback-page"
import { LoginPage } from "@/pages/login-page"
import { NotFoundPage } from "@/pages/not-found-page"

// Admin screens are only downloaded by administrators.
// Staff pages load on demand, so the sign-in screen downloads only what it needs.
const AboutPage = lazy(() => import("@/pages/about-page").then((m) => ({ default: m.AboutPage })))
const AnalyticsPage = lazy(() => import("@/pages/analytics-page").then((m) => ({ default: m.AnalyticsPage })))
const ClientsPage = lazy(() => import("@/pages/clients-page").then((m) => ({ default: m.ClientsPage })))
const FreeOffersPage = lazy(() => import("@/pages/free-offers-page").then((m) => ({ default: m.FreeOffersPage })))
const MessagesPage = lazy(() => import("@/pages/messages-page").then((m) => ({ default: m.MessagesPage })))
const PricingPage = lazy(() => import("@/pages/pricing-page").then((m) => ({ default: m.PricingPage })))
const InternshipPage = lazy(() => import("@/pages/internship-page").then((m) => ({ default: m.InternshipPage })))
const ProfilePage = lazy(() => import("@/pages/profile-page").then((m) => ({ default: m.ProfilePage })))
const AdminLayout = lazy(() => import("@/pages/admin/admin-layout").then((m) => ({ default: m.AdminLayout })))
const AdminTemplatesPage = lazy(() =>
  import("@/pages/admin/admin-templates-page").then((m) => ({ default: m.AdminTemplatesPage }))
)
const AdminPricingPage = lazy(() =>
  import("@/pages/admin/admin-pricing-page").then((m) => ({ default: m.AdminPricingPage }))
)
const AdminStaffPage = lazy(() =>
  import("@/pages/admin/admin-staff-page").then((m) => ({ default: m.AdminStaffPage }))
)
const AdminInternsPage = lazy(() =>
  import("@/pages/admin/admin-interns-page").then((m) => ({ default: m.AdminInternsPage }))
)
const AdminAnalyticsPage = lazy(() =>
  import("@/pages/admin/admin-analytics-page").then((m) => ({ default: m.AdminAnalyticsPage }))
)
const AdminVerificationPage = lazy(() =>
  import("@/pages/admin/admin-verification-page").then((m) => ({ default: m.AdminVerificationPage }))
)
const AdminEmployeePage = lazy(() =>
  import("@/pages/admin/admin-employee-page").then((m) => ({ default: m.AdminEmployeePage }))
)
const AdminEmailsPage = lazy(() =>
  import("@/pages/admin/admin-emails-page").then((m) => ({ default: m.AdminEmailsPage }))
)
const AdminAdsPage = lazy(() => import("@/pages/admin/admin-ads-page").then((m) => ({ default: m.AdminAdsPage })))
const AdminCompanyPage = lazy(() =>
  import("@/pages/admin/admin-company-page").then((m) => ({ default: m.AdminCompanyPage }))
)

// Motion preview (local development only, see src/lib/motion.ts).
const MotionLayer = lazy(() =>
  import("@/components/motion/motion-layer").then((m) => ({ default: m.MotionLayer }))
)
const MotionToggle = lazy(() =>
  import("@/components/motion/motion-toggle").then((m) => ({ default: m.MotionToggle }))
)
const DesignPreviewPage = lazy(() =>
  import("@/pages/design-preview-page").then((m) => ({ default: m.DesignPreviewPage }))
)

function AdminFallback() {
  const t = useT()
  return (
    <div className="space-y-6" aria-label={t("ადმინ-პანელი იტვირთება", "Loading admin panel")}>
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  )
}

export function App() {
  return (
    <BrowserRouter>
      {MOTION_ENABLED ? (
        <Suspense fallback={null}>
          <MotionLayer />
        </Suspense>
      ) : null}
      {MOTION_TOGGLEABLE ? (
        <Suspense fallback={null}>
          <MotionToggle />
        </Suspense>
      ) : null}
      <Suspense fallback={<FullScreenLoader />}>
        <Routes>
          {import.meta.env.DEV ? (
            // Dev-only design preview: the real layout with sample content, no sign-in needed.
            <Route path="preview" element={<AppLayout />}>
              <Route index element={<DesignPreviewPage />} />
            </Route>
          ) : null}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          <Route element={<RequireStaff />}>
            <Route element={<AppLayout />}>
              <Route index element={<AboutPage />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="pricing" element={<PricingPage />} />
              <Route path="free-offers" element={<FreeOffersPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="internship" element={<InternshipPage />} />

              <Route element={<RequireAdmin />}>
                <Route
                  path="admin"
                  element={
                    <Suspense fallback={<AdminFallback />}>
                      <AdminLayout />
                    </Suspense>
                  }
                >
                  <Route index element={<Navigate to="templates" replace />} />
                  <Route path="templates" element={<Suspense fallback={<AdminFallback />}><AdminTemplatesPage /></Suspense>} />
                  <Route path="pricing" element={<Suspense fallback={<AdminFallback />}><AdminPricingPage /></Suspense>} />
                  <Route path="staff" element={<Suspense fallback={<AdminFallback />}><AdminStaffPage /></Suspense>} />
                  <Route path="interns" element={<Suspense fallback={<AdminFallback />}><AdminInternsPage /></Suspense>} />
                  <Route path="company" element={<Suspense fallback={<AdminFallback />}><AdminCompanyPage /></Suspense>} />
                  <Route path="verification" element={<Suspense fallback={<AdminFallback />}><AdminVerificationPage /></Suspense>} />
                  <Route path="analytics" element={<Suspense fallback={<AdminFallback />}><AdminAnalyticsPage /></Suspense>} />
                  <Route path="emails" element={<Suspense fallback={<AdminFallback />}><AdminEmailsPage /></Suspense>} />
                  <Route path="analytics/:employeeId" element={<Suspense fallback={<AdminFallback />}><AdminEmployeePage /></Suspense>} />
                  <Route path="ads" element={<Suspense fallback={<AdminFallback />}><AdminAdsPage /></Suspense>} />
                </Route>
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
