import { lazy, Suspense } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router"

import { RequireAdmin, RequireStaff } from "@/components/auth/route-guards"
import { FullScreenLoader } from "@/components/common/full-screen-loader"
import { AppLayout } from "@/components/layout/app-layout"
import { Skeleton } from "@/components/ui/skeleton"
import { useT } from "@/lib/i18n"
import { AboutPage } from "@/pages/about-page"
import { AnalyticsPage } from "@/pages/analytics-page"
import { AuthCallbackPage } from "@/pages/auth-callback-page"
import { LoginPage } from "@/pages/login-page"
import { MessagesPage } from "@/pages/messages-page"
import { NotFoundPage } from "@/pages/not-found-page"
import { PricingPage } from "@/pages/pricing-page"
import { InternshipPage } from "@/pages/internship-page"
import { ProfilePage } from "@/pages/profile-page"

// Admin screens are only downloaded by administrators.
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
const AdminCompanyPage = lazy(() =>
  import("@/pages/admin/admin-company-page").then((m) => ({ default: m.AdminCompanyPage }))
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
      <Suspense fallback={<FullScreenLoader />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          <Route element={<RequireStaff />}>
            <Route element={<AppLayout />}>
              <Route index element={<AboutPage />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="pricing" element={<PricingPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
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
                  <Route path="analytics" element={<Suspense fallback={<AdminFallback />}><AdminAnalyticsPage /></Suspense>} />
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
