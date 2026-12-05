import type { ComponentProps } from "react"

// The mark of AI Slaves: the tile of the landing page.
export function YutaLogo(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect width="24" height="24" rx="6.5" fill="#0b0b0f" />
      <path
        fill="#fafafa"
        d="M5.4 3.6h3.1l3.5 6.1 3.5-6.1h3.1L12 15.2v5.2H8.9v-5.2z"
      />
    </svg>
  )
}
