import { Label } from "@/components/ui/label"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  optional,
  className,
  children,
}: {
  label: string
  htmlFor: string
  hint?: React.ReactNode
  error?: string
  optional?: boolean
  className?: string
  children: React.ReactNode
}) {
  const t = useT()
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="block text-[0.8rem] leading-snug font-semibold">
        {label}
        {optional ? <span className="ml-1 font-normal text-muted-foreground">({t("არასავალდებულო", "optional")})</span> : null}
      </Label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}
