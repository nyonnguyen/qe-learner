import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Board-theme buttons (docs/DESIGN.md §60). Variant NAMES are unchanged from the
// shadcn set — ~40 call sites pass `variant="default" | "outline" | "secondary" |
// "ghost" | "destructive" | "link"` — but each one now renders in the lab
// palette: `default` is signal cyan with its own glow, `secondary` is a raised
// panel, `destructive` is a fault-tinted outline rather than a filled red block.
// `power` (amber) is the extra CTA tone the board palette carries for
// "energise this" actions.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-board active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-40 aria-invalid:border-fault aria-invalid:ring-2 aria-invalid:ring-fault/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-signal text-board shadow-[0_0_24px_-8px_rgba(34,211,238,0.8)] hover:bg-signal/85",
        power:
          "bg-power text-board shadow-[0_0_24px_-8px_rgba(245,158,11,0.8)] hover:bg-power/85",
        outline:
          "border-hairline bg-panel/60 text-ink hover:border-signal/60 hover:bg-panel-hi/70 aria-expanded:border-signal/60 aria-expanded:bg-panel-hi/70",
        secondary:
          "border-hairline bg-panel-hi/80 text-ink hover:bg-panel-hi aria-expanded:bg-panel-hi",
        ghost:
          "text-ink-dim hover:bg-panel-hi/60 hover:text-ink aria-expanded:bg-panel-hi/60 aria-expanded:text-ink",
        destructive:
          "border-fault/50 bg-fault/10 text-fault hover:bg-fault/20 focus-visible:ring-fault",
        link: "text-signal underline-offset-4 hover:underline",
      },
      // Heights are one step taller than the previous shadcn defaults (h-8 →
      // h-9 for `default`): the old scale read cramped against a dark board, and
      // sde-learner's equivalent control is h-10. Every size key is kept so no
      // call site has to change.
      size: {
        default:
          "h-9 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-7 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 px-5 text-base has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-9",
        "icon-xs":
          "size-7 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-8 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
