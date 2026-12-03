import { cn } from "@/lib/utils"

type Block = { type: "p"; text: string } | { type: "ul"; items: string[] }

const BULLET = /^\s*[-•*]\s+/

/** Parses admin-entered text: blank lines split paragraphs, "- " lines become bullets. */
function parseRichText(content: string): Block[] {
  const blocks: Block[] = []
  let paragraph: string[] = []

  const flush = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join("\n") })
    paragraph = []
  }

  for (const line of content.split(/\r?\n/)) {
    if (BULLET.test(line)) {
      flush()
      const item = line.replace(BULLET, "").trim()
      const last = blocks[blocks.length - 1]
      if (last?.type === "ul") last.items.push(item)
      else blocks.push({ type: "ul", items: [item] })
    } else if (!line.trim()) {
      flush()
    } else {
      paragraph.push(line)
    }
  }
  flush()
  return blocks
}

export function RichText({
  content,
  className,
  bulletClassName,
}: {
  content: string
  className?: string
  bulletClassName?: string
}) {
  const blocks = parseRichText(content)
  return (
    <div className={cn("space-y-3 text-sm leading-relaxed text-muted-foreground", className)}>
      {blocks.map((block, i) =>
        block.type === "p" ? (
          <p key={i} className="whitespace-pre-line">
            {block.text}
          </p>
        ) : (
          <ul key={i} className="space-y-2">
            {block.items.map((item, j) => (
              <li key={j} className="flex gap-2.5">
                <span
                  className={cn("mt-[0.55em] size-1.5 shrink-0 rounded-full bg-lumen", bulletClassName)}
                  aria-hidden="true"
                />
                <span className="text-foreground/85">{item}</span>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  )
}
