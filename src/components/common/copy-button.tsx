import { useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }
  // Fallback for non-HTTPS origins and older browsers.
  const textarea = document.createElement("textarea")
  textarea.value = text
  textarea.setAttribute("readonly", "")
  textarea.style.position = "fixed"
  textarea.style.opacity = "0"
  document.body.appendChild(textarea)
  textarea.select()
  const ok = document.execCommand("copy")
  textarea.remove()
  if (!ok) throw new Error("Copy failed")
}

export function CopyButton({
  text,
  label,
  successMessage,
  className,
  size = "sm",
  variant = "default",
}: {
  text: string
  label?: string
  successMessage?: string
  className?: string
  size?: React.ComponentProps<typeof Button>["size"]
  variant?: React.ComponentProps<typeof Button>["variant"]
}) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const handleCopy = async () => {
    try {
      await copyText(text)
      setCopied(true)
      toast.success(successMessage ?? t("შეტყობინება დაკოპირდა", "Message copied"))
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error(t("ავტომატურად კოპირება ვერ მოხერხდა", "Couldn't copy automatically"), {
        description: t("მონიშნეთ ტექსტი და დააკოპირეთ ხელით.", "Select the text and copy it manually."),
      })
    }
  }

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      onClick={handleCopy}
      className={cn("min-w-[5.5rem]", className)}
      aria-live="polite"
    >
      {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
      {copied ? t("დაკოპირდა", "Copied") : (label ?? t("კოპირება", "Copy"))}
    </Button>
  )
}
