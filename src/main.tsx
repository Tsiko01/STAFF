import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { App } from "@/App"
import { isSchemaMissing } from "@/lib/format"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthProvider } from "@/providers/auth-provider"

import "@/lib/theme"
import "@/lib/motion"
import "./index.css"
import "./styles/motion.css"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        // Don't retry permission errors; do retry transient failures.
        const code = (error as { code?: string } | null)?.code
        if (code === "42501" || code === "PGRST301") return false
        // A table / function the database doesn't have yet won't appear on retry.
        if (isSchemaMissing(error)) return false
        return failureCount < 2
      },
    },
  },
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider delayDuration={200}>
          <App />
          <Toaster position="bottom-right" richColors={false} closeButton />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>
)
