import { cn } from "@/lib/utils"
import { forwardRef } from "react"

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

export const Card = forwardRef<HTMLDivElement, CardProps>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("rounded-xl border border-border bg-card text-card-foreground shadow", className)} {...props} />
))

Card.displayName = "Card"

